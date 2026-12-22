import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bell,
  BookOpen,
  Bot,
  Building2,
  CheckCheck,
  Crown,
  Gift,
  LineChart,
  MessageSquare,
  Rocket,
  ShieldAlert,
  UserCheck,
  UserPlus,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { AppLanguage, AppSection } from '../types/trading';
import type { PointsLedgerRecord } from '../utils/crownCredits';
import { fetchUserPointsLedger } from '../services/referralService';
import { subscribeOwnerLiveAlerts } from '../services/ownerAlertsService';
import {
  buildAppNotifications,
  countActionableBadgeNotifications,
  readNotificationReadIds,
  saveNotificationReadIds,
  type AppNotificationItem,
  type NotificationCategory,
} from '../utils/notifications';
import {
  attachAudioUnlockListeners,
  playNotificationSound,
  readNotificationSoundEnabled,
  saveNotificationSoundEnabled,
  shouldPlayNotificationSound,
} from '../utils/notificationSound';

interface NotificationsBellProps {
  lang: AppLanguage;
  userUid: string | null;
  isAuthenticated: boolean;
  hasUserProfile: boolean;
  emailVerified: boolean;
  hasJoinedWaitlist: boolean;
  isOwner: boolean;
  isDelegatedViewer: boolean;
  strategiesCount: number;
  journalCount: number;
  checklistCompletedCount: number;
  onNavigateToSection: (section: AppSection) => void;
  onOpenInviteModal: () => void;
}

type FilterKey = 'all' | 'unread' | NotificationCategory;

function formatShortTime(iso: string | undefined, lang: AppLanguage): string {
  if (!iso || iso.startsWith('1970-')) return '';
  try {
    const d = new Date(iso);
    const diffMin = Math.max(0, Math.floor((Date.now() - d.getTime()) / 60_000));
    if (diffMin < 1) return lang === 'en' ? 'now' : lang === 'es' ? 'ahora' : 'ora';
    if (diffMin < 60) return `${diffMin}m`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h`;
    const locale = lang === 'en' ? 'en-US' : lang === 'es' ? 'es-ES' : 'it-IT';
    return d.toLocaleDateString(locale, { day: '2-digit', month: '2-digit' });
  } catch {
    return '';
  }
}

function renderItemIcon(item: AppNotificationItem) {
  const baseClass = 'h-4 w-4 shrink-0';
  if (item.id.startsWith('owner_evt_reg_')) return <UserPlus className={`${baseClass} text-[#57EDC4]`} aria-hidden="true" />;
  if (item.id.startsWith('owner_evt_wl_')) return <Rocket className={`${baseClass} text-[#59F6DB]`} aria-hidden="true" />;
  if (item.id.startsWith('owner_evt_fb_')) return <MessageSquare className={`${baseClass} text-[#FCD34D]`} aria-hidden="true" />;
  if (item.id.startsWith('owner_evt_broker_')) return <Building2 className={`${baseClass} text-[#59F6DB]`} aria-hidden="true" />;
  if (item.id.startsWith('owner_evt_strat_')) return <LineChart className={`${baseClass} text-[#59F6DB]`} aria-hidden="true" />;
  if (item.id.startsWith('owner_evt_ref_')) return <Gift className={`${baseClass} text-[#57EDC4]`} aria-hidden="true" />;
  if (item.id === 'owner_panel_shortcut') return <Crown className={`${baseClass} text-[#59F6DB]`} aria-hidden="true" />;
  if (item.id === 'platform_broker_puprime') return <Building2 className={`${baseClass} text-[#59F6DB]`} aria-hidden="true" />;
  if (item.id === 'platform_bot_preview_telegram') return <Bot className={`${baseClass} text-[#57EDC4]`} aria-hidden="true" />;
  if (item.id === 'platform_waitlist_join') return <Rocket className={`${baseClass} text-[#59F6DB]`} aria-hidden="true" />;
  if (item.id === 'platform_academy_checklist') return <BookOpen className={`${baseClass} text-[#59F6DB]`} aria-hidden="true" />;
  if (item.id === 'platform_strategy_builder' || item.id === 'platform_trading_journal') {
    return <LineChart className={`${baseClass} text-[#59F6DB]`} aria-hidden="true" />;
  }
  if (item.category === 'referral') {
    return item.tone === 'amber'
      ? <ShieldAlert className={`${baseClass} text-[#FCD34D]`} aria-hidden="true" />
      : <Gift className={`${baseClass} text-[#59F6DB]`} aria-hidden="true" />;
  }
  return item.tone === 'amber'
    ? <ShieldAlert className={`${baseClass} text-[#FCD34D]`} aria-hidden="true" />
    : <UserCheck className={`${baseClass} text-[#59F6DB]`} aria-hidden="true" />;
}

export const NotificationsBell: React.FC<NotificationsBellProps> = ({
  lang,
  userUid,
  isAuthenticated,
  hasUserProfile,
  emailVerified,
  hasJoinedWaitlist,
  isOwner,
  isDelegatedViewer,
  strategiesCount,
  journalCount,
  checklistCompletedCount,
  onNavigateToSection,
  onOpenInviteModal,
}) => {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<FilterKey>('all');
  const [ledgerEntries, setLedgerEntries] = useState<PointsLedgerRecord[]>([]);
  const [ownerLiveAlerts, setOwnerLiveAlerts] = useState<AppNotificationItem[]>([]);
  const [liveToast, setLiveToast] = useState<AppNotificationItem | null>(null);
  const [readIds, setReadIds] = useState<Set<string>>(() => readNotificationReadIds(userUid));
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() =>
    readNotificationSoundEnabled(userUid, isOwner)
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const soundEnabledRef = useRef(soundEnabled);
  const knownLedgerIdsRef = useRef<Set<string>>(new Set());
  const ledgerHydratedRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    attachAudioUnlockListeners();
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Sync read IDs & audio preference when switching accounts/owner role
  useEffect(() => {
    setReadIds(readNotificationReadIds(userUid));
    setSoundEnabled(readNotificationSoundEnabled(userUid, isOwner));
    ledgerHydratedRef.current = false;
    knownLedgerIdsRef.current = new Set();
  }, [userUid, isOwner]);

  // One-shot ledger fetch per signed-in account (zero polling)
  useEffect(() => {
    let cancelled = false;
    if (!userUid) {
      setLedgerEntries([]);
      return;
    }
    fetchUserPointsLedger(userUid)
      .then((rows) => {
        if (cancelled) return;
        const incomingIds = rows.map((r) => r.id);
        if (
          shouldPlayNotificationSound({
            soundEnabled: soundEnabledRef.current,
            initialHydrated: ledgerHydratedRef.current,
            incomingIds,
            knownIds: knownLedgerIdsRef.current,
          })
        ) {
          playNotificationSound('chime');
        }
        knownLedgerIdsRef.current = new Set(incomingIds);
        ledgerHydratedRef.current = true;
        setLedgerEntries(rows);
      })
      .catch(() => {
        // Silent fallback when offline or guest
      });
    return () => {
      cancelled = true;
    };
  }, [userUid]);

  // Owner-only real-time alerts (new registered user, waitlist, PU Prime click, feedback, referral)
  useEffect(() => {
    if (!isOwner || !isAuthenticated || !userUid) {
      setOwnerLiveAlerts([]);
      return;
    }
    const unsub = subscribeOwnerLiveAlerts({
      lang,
      onAlertsUpdate: (alerts) => {
        setOwnerLiveAlerts(alerts);
      },
      onNewLiveAlert: (alert) => {
        if (soundEnabledRef.current) {
          playNotificationSound('owner_alert');
        }
        setLiveToast(alert);
        if (toastTimerRef.current !== null) {
          window.clearTimeout(toastTimerRef.current);
        }
        toastTimerRef.current = window.setTimeout(() => {
          setLiveToast(null);
        }, 6500);
      },
    });
    return () => {
      unsub();
    };
  }, [isOwner, isAuthenticated, userUid, lang]);

  // Close on click outside or Escape
  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const notifications = useMemo(
    () =>
      buildAppNotifications({
        lang,
        isAuthenticated,
        hasUserProfile,
        emailVerified,
        hasJoinedWaitlist,
        isOwner,
        isDelegatedViewer,
        strategiesCount,
        journalCount,
        checklistCompletedCount,
        ledgerEntries,
        ownerLiveAlerts,
      }),
    [
      lang,
      isAuthenticated,
      hasUserProfile,
      emailVerified,
      hasJoinedWaitlist,
      isOwner,
      isDelegatedViewer,
      strategiesCount,
      journalCount,
      checklistCompletedCount,
      ledgerEntries,
      ownerLiveAlerts,
    ]
  );

  const unreadCount = useMemo(
    () => countActionableBadgeNotifications(notifications, readIds),
    [notifications, readIds]
  );

  const unreadActionableIds = useMemo(
    () => new Set(notifications.filter((n) => !n.isTip && !readIds.has(n.id)).map((n) => n.id)),
    [notifications, readIds]
  );

  const visibleItems = useMemo(() => {
    if (filter === 'all') return notifications;
    if (filter === 'unread') return notifications.filter((item) => !readIds.has(item.id));
    return notifications.filter((item) => item.category === filter);
  }, [notifications, filter, readIds]);

  const markRead = (id: string) => {
    setReadIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      saveNotificationReadIds(userUid, next);
      return next;
    });
  };

  const handleMarkAllRead = () => {
    setReadIds(() => {
      const next = new Set(notifications.map((n) => n.id));
      saveNotificationReadIds(userUid, next);
      return next;
    });
  };

  const handleSelectItem = (item: AppNotificationItem) => {
    markRead(item.id);
    setOpen(false);
    if (item.actionType === 'open_invite') {
      onOpenInviteModal();
    } else if (item.targetSection) {
      onNavigateToSection(item.targetSection);
    }
  };

  const handleToggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      saveNotificationSoundEnabled(userUid, next);
      if (next) {
        playNotificationSound('test');
      }
      return next;
    });
  };

  const copy =
    lang === 'en'
      ? {
          ariaOpen: 'Notifications and alerts',
          title: 'Notifications & Alerts',
          titleShort: 'Alerts',
          markAll: 'Mark read',
          closeAria: 'Close',
          soundOnAria: 'Disable notification sounds',
          soundOffAria: 'Enable notification sounds',
          soundOnTitle: 'Sound alerts ON',
          soundOffTitle: 'Sound alerts OFF',
          all: 'All',
          unread: 'Unread',
          referral: 'Referral',
          account: 'Account',
          platform: 'Tips',
          tipBadge: 'TIP',
          empty: 'No notifications in this category.',
          footerNote: isOwner
            ? 'Owner live alerts active · click speaker to mute/test.'
            : 'Educational alerts only · optional audio chime.',
        }
      : lang === 'es'
        ? {
            ariaOpen: 'Notificaciones y avisos',
            title: 'Notificaciones y Avisos',
            titleShort: 'Avisos',
            markAll: 'Leídas',
            closeAria: 'Cerrar',
            soundOnAria: 'Desactivar sonidos de notificaciones',
            soundOffAria: 'Activar sonidos de notificaciones',
            soundOnTitle: 'Audio activado',
            soundOffTitle: 'Audio desactivado',
            all: 'Todas',
            unread: 'Sin leer',
            referral: 'Referidos',
            account: 'Cuenta',
            platform: 'Guía',
            tipBadge: 'GUÍA',
            empty: 'No hay notificaciones en esta categoría.',
            footerNote: isOwner
              ? 'Alertas Owner en vivo activas · pulsa el altavoz para audio.'
              : 'Avisos educativos · sonido opcional.',
          }
        : {
            ariaOpen: 'Notifiche e avvisi',
            title: 'Notifiche & Avvisi',
            titleShort: 'Notifiche',
            markAll: 'Segna lette',
            closeAria: 'Chiudi',
            soundOnAria: 'Disattiva suoni notifiche',
            soundOffAria: 'Attiva suoni notifiche',
            soundOnTitle: 'Suoni notifiche attivi',
            soundOffTitle: 'Suoni notifiche disattivati',
            all: 'Tutte',
            unread: 'Non lette',
            referral: 'Referral',
            account: 'Account',
            platform: 'Guide',
            tipBadge: 'GUIDA',
            empty: 'Nessuna notifica in questa categoria.',
            footerNote: isOwner
              ? 'Avvisi live Owner attivi · usa l’icona audio per silenziare o testare.'
              : 'Avvisi educativi · opzione audio facoltativa.',
          };

  const filterTabs: Array<{ key: FilterKey; label: string }> = [
    { key: 'all', label: copy.all },
    {
      key: 'unread',
      label: unreadActionableIds.size > 0 ? `${copy.unread} (${unreadActionableIds.size})` : copy.unread,
    },
    { key: 'account', label: copy.account },
    { key: 'referral', label: copy.referral },
    { key: 'platform', label: copy.platform },
  ];

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={
          unreadCount > 0
            ? `${copy.ariaOpen} (${unreadCount})`
            : copy.ariaOpen
        }
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`relative min-h-[36px] min-w-[36px] rounded-lg border flex items-center justify-center transition-colors shrink-0 ${
          open
            ? 'bg-[#59F6DB]/15 border-[#59F6DB]/60 text-[#59F6DB]'
            : 'bg-[#0E1728] border-white/[0.08] hover:border-[#59F6DB]/50 text-[#D4D7DE] hover:text-white'
        }`}
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#59F6DB] text-[#060B15] text-[9px] font-mono font-bold leading-4 text-center shadow-[0_0_8px_rgba(212,175,55,0.55)]"
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={copy.title}
          className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-[60px] sm:top-[calc(100%+8px)] w-auto sm:w-[400px] max-h-[78vh] flex flex-col rounded-2xl bg-[#0E1728] border border-[#59F6DB]/30 shadow-[0_24px_64px_rgba(0,0,0,0.85)] z-[80] overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between gap-2 bg-[#080E1B]">
            <div className="flex items-center gap-2 min-w-0">
              <Bell className="h-4 w-4 text-[#59F6DB] shrink-0" aria-hidden="true" />
              <span className="text-sm font-semibold text-[#F1F6FF] truncate">
                <span className="hidden sm:inline">{copy.title}</span>
                <span className="sm:hidden">{copy.titleShort}</span>
              </span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-[#59F6DB]/15 border border-[#59F6DB]/35 text-[10px] font-mono font-bold text-[#59F6DB]">
                  {unreadCount}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleToggleSound}
                aria-pressed={soundEnabled}
                aria-label={soundEnabled ? copy.soundOnAria : copy.soundOffAria}
                title={soundEnabled ? copy.soundOnTitle : copy.soundOffTitle}
                className={`min-h-[30px] min-w-[30px] rounded-lg border inline-flex items-center justify-center transition-colors ${
                  soundEnabled
                    ? 'bg-[#59F6DB]/15 border-[#59F6DB]/45 text-[#59F6DB]'
                    : 'bg-transparent border-transparent text-[#A3B4CD] hover:text-[#F1F6FF] hover:bg-white/[0.06]'
                }`}
              >
                {soundEnabled ? (
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="min-h-[30px] px-2 rounded-lg text-[11px] font-medium text-[#59F6DB] hover:bg-[#59F6DB]/10 inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                >
                  <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{copy.markAll}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={copy.closeAria}
                className="min-h-[30px] min-w-[30px] rounded-lg text-[#A3B4CD] hover:text-[#F1F6FF] hover:bg-white/[0.06] inline-flex items-center justify-center transition-colors"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Category Filter Tabs */}
          <div className="px-3 py-2 border-b border-white/[0.06] bg-[#080E1B]/70 flex flex-wrap items-center gap-1.5">
            {filterTabs.map((tab) => {
              const active = filter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(tab.key)}
                  className={`min-h-[28px] px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#59F6DB]/20 border border-[#59F6DB]/50 text-[#59F6DB]'
                      : 'bg-white/[0.03] border border-transparent text-[#A3B4CD] hover:text-[#F1F6FF]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Notification List */}
          <div className="flex-1 overflow-y-auto divide-y divide-white/[0.06]">
            {visibleItems.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-[#A3B4CD]">
                {copy.empty}
              </div>
            ) : (
              visibleItems.map((item) => {
                const isUnread = !readIds.has(item.id);
                const timeLabel = formatShortTime(item.timestampIso, lang);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectItem(item)}
                    className={`w-full text-left px-4 py-3 flex items-start gap-3 transition-colors hover:bg-white/[0.04] ${
                      isUnread ? 'bg-[#59F6DB]/[0.04]' : ''
                    }`}
                  >
                    <div
                      className={`mt-0.5 h-8 w-8 rounded-lg border flex items-center justify-center shrink-0 ${
                        item.tone === 'green'
                          ? 'bg-[#22C55E]/10 border-[#22C55E]/30'
                          : item.tone === 'amber'
                            ? 'bg-[#F59E0B]/10 border-[#F59E0B]/30'
                            : item.tone === 'gold'
                              ? 'bg-[#59F6DB]/12 border-[#59F6DB]/30'
                              : 'bg-white/[0.04] border-white/[0.08]'
                      }`}
                    >
                      {renderItemIcon(item)}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {isUnread && (
                            <span
                              className="h-1.5 w-1.5 rounded-full bg-[#59F6DB] shrink-0"
                              aria-hidden="true"
                            />
                          )}
                          <span className="text-xs font-semibold text-[#F1F6FF] leading-snug break-words">
                            {item.title}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {item.badgeText ? (
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold border ${
                                item.tone === 'green'
                                  ? 'bg-[#22C55E]/12 border-[#22C55E]/30 text-[#57EDC4]'
                                  : item.tone === 'amber'
                                    ? 'bg-[#F59E0B]/12 border-[#F59E0B]/30 text-[#FCD34D]'
                                    : 'bg-[#59F6DB]/12 border-[#59F6DB]/30 text-[#59F6DB]'
                              }`}
                            >
                              {item.badgeText}
                            </span>
                          ) : item.isTip ? (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-mono border bg-white/[0.04] border-white/[0.1] text-[#A3B4CD]">
                              {copy.tipBadge}
                            </span>
                          ) : null}
                          {timeLabel && (
                            <span className="text-[10px] font-mono text-[#A3B4CD]">
                              {timeLabel}
                            </span>
                          )}
                        </div>
                      </div>

                      <p className="text-[11px] text-[#A3B4CD] leading-relaxed">
                        {item.description}
                      </p>

                      <div className="inline-flex items-center gap-1 text-[11px] font-medium text-[#59F6DB] pt-0.5">
                        <span>{item.actionLabel}</span>
                        <ArrowRight className="h-3 w-3" aria-hidden="true" />
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Footer Note */}
          <div className="px-4 py-2 border-t border-white/[0.06] bg-[#080E1B] text-[10px] text-[#A3B4CD] text-center">
            {copy.footerNote}
          </div>
        </div>
      )}
      {liveToast && !open && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 top-[62px] w-[calc(100vw-2rem)] sm:w-[340px] rounded-xl bg-[#0E1728]/95 border border-[#59F6DB]/50 shadow-[0_18px_44px_rgba(0,0,0,0.85)] p-3 flex items-start gap-2.5 z-[85] backdrop-blur-sm"
        >
          <div className="mt-0.5 h-8 w-8 rounded-lg bg-[#59F6DB]/15 border border-[#59F6DB]/40 flex items-center justify-center shrink-0">
            {renderItemIcon(liveToast)}
          </div>
          <button
            type="button"
            onClick={() => {
              const target = liveToast;
              setLiveToast(null);
              handleSelectItem(target);
            }}
            className="min-w-0 flex-1 text-left"
          >
            <div className="text-xs font-semibold text-[#F1F6FF] leading-snug">
              {liveToast.title}
            </div>
            <div className="text-[11px] text-[#A3B4CD] leading-snug line-clamp-2 mt-0.5">
              {liveToast.description}
            </div>
          </button>
          <button
            type="button"
            onClick={() => setLiveToast(null)}
            aria-label={copy.closeAria}
            className="min-h-[26px] min-w-[26px] rounded-md text-[#A3B4CD] hover:text-white hover:bg-white/[0.08] inline-flex items-center justify-center shrink-0"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
};
