import type { AppLanguage, AppSection } from '../types/trading';
import {
  computeCrownSummaryFromLedger,
  CROWN_CREDIT_RULES,
  type PointsLedgerRecord,
} from './crownCredits';

export type NotificationCategory = 'referral' | 'account' | 'platform';

export type NotificationTone = 'gold' | 'green' | 'amber' | 'neutral';

export type NotificationActionType = 'navigate' | 'open_invite';

export interface AppNotificationItem {
  id: string;
  category: NotificationCategory;
  tone: NotificationTone;
  title: string;
  description: string;
  badgeText?: string;
  actionLabel: string;
  actionType: NotificationActionType;
  targetSection?: AppSection;
  timestampIso?: string;
  priority: number;
  isTip?: boolean;
}

export interface BuildNotificationsInput {
  lang: AppLanguage;
  isAuthenticated: boolean;
  hasUserProfile: boolean;
  emailVerified: boolean;
  hasJoinedWaitlist: boolean;
  isOwner: boolean;
  isDelegatedViewer: boolean;
  strategiesCount: number;
  journalCount: number;
  checklistCompletedCount: number;
  ledgerEntries: PointsLedgerRecord[];
  ownerLiveAlerts?: AppNotificationItem[];
}

const READ_STORAGE_PREFIX = 'apm_notifications_read_v1:';

function pick(lang: AppLanguage, it: string, en: string, es: string): string {
  if (lang === 'en') return en;
  if (lang === 'es') return es;
  return it;
}

export function getNotificationsStorageKey(userUid?: string | null): string {
  const safe = userUid && userUid.trim() ? userUid.trim().slice(0, 64) : 'guest';
  return `${READ_STORAGE_PREFIX}${safe}`;
}

export function readNotificationReadIds(userUid?: string | null): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(getNotificationsStorageKey(userUid));
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((v): v is string => typeof v === 'string').slice(-200));
  } catch {
    return new Set();
  }
}

export function saveNotificationReadIds(userUid: string | null | undefined, ids: Set<string>): void {
  if (typeof window === 'undefined') return;
  try {
    const list = Array.from(ids).slice(-200);
    window.localStorage.setItem(getNotificationsStorageKey(userUid), JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
}

export function countUnreadNotifications(
  items: AppNotificationItem[],
  readIds: Set<string>
): number {
  let count = 0;
  for (const item of items) {
    if (!readIds.has(item.id)) count += 1;
  }
  return count;
}

/**
 * Counts only genuinely actionable/live unread alerts for the header bell badge,
 * excluding static quick-start tips so visitors and the Owner never suffer alert fatigue.
 */
export function countActionableBadgeNotifications(
  items: AppNotificationItem[],
  readIds: Set<string>
): number {
  let count = 0;
  for (const item of items) {
    if (item.isTip) continue;
    if (!readIds.has(item.id)) count += 1;
  }
  return count;
}

export function formatLedgerNotificationLabel(
  entry: PointsLedgerRecord,
  lang: AppLanguage
): string {
  if (entry.reason === 'admin_reversal') {
    return pick(
      lang,
      'Rettifica amministrativa Crown Credits',
      'Administrative Crown Credits adjustment',
      'Ajuste administrativo de Crown Credits'
    );
  }
  if (entry.reason === 'admin_grant') {
    return pick(
      lang,
      'Sblocco Crown Credits (Bonus Admin)',
      'Crown Credits unlocked (Admin Bonus)',
      'Crown Credits desbloqueados (Bonus Admin)'
    );
  }
  const rule = CROWN_CREDIT_RULES[entry.reason];
  if (!rule) return entry.reason;
  return lang === 'en' ? rule.labelEn : rule.labelIt;
}

export function buildAppNotifications(
  input: BuildNotificationsInput
): AppNotificationItem[] {
  const { lang } = input;
  const items: AppNotificationItem[] = [];
  const crown = computeCrownSummaryFromLedger(input.ledgerEntries);

  // 0) Owner real-time updates (only populated for verified owner account)
  if (input.isOwner && input.ownerLiveAlerts && input.ownerLiveAlerts.length > 0) {
    items.push(...input.ownerLiveAlerts);
  }

  // 1) Owner / Delegated quick alert
  if (input.isOwner || input.isDelegatedViewer) {
    items.push({
      id: 'owner_panel_shortcut',
      category: 'account',
      tone: 'gold',
      title: pick(
        lang,
        'Pannello Owner attivo',
        'Owner Panel active',
        'Panel Owner activo'
      ),
      description: pick(
        lang,
        'Controlla visitatori live, origine traffico, waitlist e verifiche affiliazione PU Prime.',
        'Monitor live visitors, traffic sources, waitlist, and PU Prime verifications.',
        'Revisa visitantes en vivo, fuentes de tráfico, waitlist y verificaciones PU Prime.'
      ),
      badgeText: input.isOwner ? 'OWNER' : 'READ-ONLY',
      actionLabel: pick(lang, 'Apri Owner', 'Open Owner', 'Abrir Owner'),
      actionType: 'navigate',
      targetSection: 'owner',
      priority: 95,
    });
  }

  // 2) Account & Security notifications
  if (!input.isAuthenticated) {
    items.push({
      id: 'account_signin_prompt',
      category: 'account',
      tone: 'gold',
      title: pick(
        lang,
        'Accedi con Google per salvare i tuoi dati',
        'Sign in with Google to save your progress',
        'Inicia sesión con Google para guardar tu progreso'
      ),
      description: pick(
        lang,
        'Sincronizza strategie, journal, profilo trader, Crown Credits e il tuo link referral personale.',
        'Sync strategies, journal, trader profile, Crown Credits, and your personal referral link.',
        'Sincroniza estrategias, diario, perfil trader, Crown Credits y tu enlace referral personal.'
      ),
      badgeText: pick(lang, 'Account', 'Account', 'Cuenta'),
      actionLabel: pick(lang, 'Accedi ora', 'Sign in', 'Entrar'),
      actionType: 'navigate',
      targetSection: 'account',
      priority: 98,
    });
  } else {
    if (!input.hasUserProfile) {
      items.push({
        id: 'account_complete_profile',
        category: 'account',
        tone: 'amber',
        title: pick(
          lang,
          'Completa il tuo profilo trader',
          'Complete your trader profile',
          'Completa tu perfil trader'
        ),
        description: pick(
          lang,
          'Imposta livello ed esperienza per personalizzare la piattaforma e sbloccare i tuoi Crown Credits profilo.',
          'Set your experience level and focus market to personalize the lab and unlock profile Crown Credits.',
          'Define tu experiencia y mercado principal para personalizar la plataforma y desbloquear Crown Credits.'
        ),
        badgeText: '+100 CC',
        actionLabel: pick(lang, 'Completa profilo', 'Complete profile', 'Completar perfil'),
        actionType: 'navigate',
        targetSection: 'account',
        priority: 92,
      });
    }

    if (!input.emailVerified) {
      items.push({
        id: 'account_verify_email',
        category: 'account',
        tone: 'amber',
        title: pick(
          lang,
          'Verifica la tua email',
          'Verify your email address',
          'Verifica tu correo'
        ),
        description: pick(
          lang,
          'Un’email verificata protegge l’account e attiva le ricompense referral (+50 Crown Credits per gli inviti verificati).',
          'A verified email secures your account and enables referral milestones (+50 Crown Credits when verified).',
          'Un correo verificado protege tu cuenta y habilita los hitos de referidos (+50 Crown Credits).'
        ),
        badgeText: pick(lang, 'Sicurezza', 'Security', 'Seguridad'),
        actionLabel: pick(lang, 'Apri account', 'Open account', 'Abrir cuenta'),
        actionType: 'navigate',
        targetSection: 'account',
        priority: 90,
      });
    }
  }

  // 3) Real Referral & Crown Credits ledger activity (most recent up to 5)
  const recentLedger = [...input.ledgerEntries]
    .sort((a, b) => Date.parse(b.created_at_iso) - Date.parse(a.created_at_iso))
    .slice(0, 5);

  for (const entry of recentLedger) {
    const label = formatLedgerNotificationLabel(entry, lang);
    const isPending = entry.status === 'pending_review';
    const isRevoked = entry.status === 'revoked';
    const sign = entry.delta > 0 ? '+' : '';
    const refPart = entry.ref_label_masked ? ` · ${entry.ref_label_masked}` : '';

    items.push({
      id: `ledger_${entry.id}_${entry.status}`,
      category: 'referral',
      tone: isRevoked ? 'neutral' : isPending ? 'amber' : 'green',
      title: isPending
        ? pick(
            lang,
            `In revisione: ${label}`,
            `Pending review: ${label}`,
            `En revisión: ${label}`
          )
        : label,
      description: isPending
        ? pick(
            lang,
            `Accredito di ${sign}${entry.delta} Crown Credits in verifica anti-abuso${refPart}.`,
            `${sign}${entry.delta} Crown Credits awaiting anti-abuse verification${refPart}.`,
            `${sign}${entry.delta} Crown Credits en verificación anti-abuso${refPart}.`
          )
        : isRevoked
          ? pick(
              lang,
              `Movimento di ${sign}${entry.delta} Crown Credits revocato${refPart}.`,
              `${sign}${entry.delta} Crown Credits entry revoked${refPart}.`,
              `Movimiento de ${sign}${entry.delta} Crown Credits revocado${refPart}.`
            )
          : pick(
              lang,
              `Hai ricevuto ${sign}${entry.delta} Crown Credits sul tuo ledger educativo${refPart}.`,
              `You earned ${sign}${entry.delta} Crown Credits on your educational ledger${refPart}.`,
              `Recibiste ${sign}${entry.delta} Crown Credits en tu historial educativo${refPart}.`
            ),
      badgeText: `${sign}${entry.delta} CC`,
      actionLabel: pick(lang, 'Vedi referral', 'View referral', 'Ver referidos'),
      actionType: 'navigate',
      targetSection: 'referral',
      timestampIso: entry.created_at_iso,
      priority: isPending ? 88 : 85,
    });
  }

  // 4) Tier / Next Premium Unlock + Invite CTA
  if (input.isAuthenticated && crown.nextPremiumItem) {
    items.push({
      id: `tier_next_${crown.nextPremiumItem.id}`,
      category: 'referral',
      tone: 'gold',
      title: pick(
        lang,
        `Livello ${crown.level} · Prossimo sblocco vicino`,
        `${crown.level} Rank · Next unlock ahead`,
        `Nivel ${crown.level} · Próximo desbloqueo`
      ),
      description: pick(
        lang,
        `Ti mancano ${crown.creditsToNextPremium} Crown Credits per sbloccare "${crown.nextPremiumItem.titleEn}". Nessun pagamento richiesto.`,
        `${crown.creditsToNextPremium} Crown Credits left to unlock "${crown.nextPremiumItem.titleEn}". Educational rewards only.`,
        `Faltan ${crown.creditsToNextPremium} Crown Credits para desbloquear "${crown.nextPremiumItem.titleEn}".`
      ),
      badgeText: `${crown.totalCredits} CC`,
      actionLabel: pick(lang, 'Apri Premium', 'View Premium', 'Ver Premium'),
      actionType: 'navigate',
      targetSection: 'premium',
      priority: 72,
      isTip: true,
    });
  }

  items.push({
    id: 'referral_invite_friends_cta',
    category: 'referral',
    tone: 'gold',
    title: pick(
      lang,
      'Invita amici e guadagna Crown Credits',
      'Invite friends for Crown Credits',
      'Invita amigos y gana Crown Credits'
    ),
    description: pick(
      lang,
      'Condividi il tuo link personale: +100 CC a te e +50 CC di benvenuto al tuo amico dopo registrazione gratuita. Zero denaro o depositi richiesti.',
      'Share your personal link: +100 CC for you and +50 CC welcome for your friend after free signup. No cash or deposit required.',
      'Comparte tu enlace: +100 CC para ti y +50 CC de bienvenida para tu amigo tras registro gratuito. Sin depósitos.'
    ),
    badgeText: '+100 CC',
    actionLabel: pick(lang, 'Invita ora', 'Invite now', 'Invitar ahora'),
    actionType: 'open_invite',
    priority: 78,
    isTip: true,
  });

  // 5) Helpful Platform Features ("Cose che puoi fare sul sito")
  if (!input.hasJoinedWaitlist) {
    items.push({
      id: 'platform_waitlist_join',
      category: 'platform',
      tone: 'gold',
      title: pick(
        lang,
        'Unisciti alla Lista d’Attesa Lancio',
        'Join the Official Launch Waitlist',
        'Únete a la Lista de Espera'
      ),
      description: pick(
        lang,
        'Ottieni priorità sulle nuove funzioni, anteprime e aggiornamenti ufficiali del laboratorio.',
        'Get priority access to new tools, previews, and official lab updates.',
        'Obtén prioridad en nuevas funciones y actualizaciones oficiales del laboratorio.'
      ),
      badgeText: pick(lang, 'VIP', 'VIP', 'VIP'),
      actionLabel: pick(lang, 'Apri Waitlist', 'Open Waitlist', 'Abrir Waitlist'),
      actionType: 'navigate',
      targetSection: 'waitlist',
      priority: 68,
      isTip: true,
    });
  }

  if (input.checklistCompletedCount === 0) {
    items.push({
      id: 'platform_academy_checklist',
      category: 'platform',
      tone: 'neutral',
      title: pick(
        lang,
        'Completa Academy & Checklist pre-trade',
        'Complete Academy & Pre-Trade Checklist',
        'Completa Academia y Checklist pre-trade'
      ),
      description: pick(
        lang,
        'Studia le lezioni base e salva la checklist operativa per guadagnare Crown Credits personali separati.',
        'Study core lessons and complete the discipline checklist to earn separate personal Crown Credits.',
        'Estudia las lecciones base y completa la checklist para sumar Crown Credits personales.'
      ),
      badgeText: '+100 CC',
      actionLabel: pick(lang, 'Vai in Academy', 'Open Academy', 'Ir a Academia'),
      actionType: 'navigate',
      targetSection: 'academy',
      priority: 64,
      isTip: true,
    });
  }

  if (input.strategiesCount === 0) {
    items.push({
      id: 'platform_strategy_builder',
      category: 'platform',
      tone: 'neutral',
      title: pick(
        lang,
        'Crea una strategia e testa il Backtest',
        'Build a Strategy & Run Backtest',
        'Crea una estrategia y haz Backtest'
      ),
      description: pick(
        lang,
        'Definisci regole di ingresso, invalidazione e rischio nello Strategy Builder con Bar Replay.',
        'Define entry, invalidation, and risk rules in Strategy Builder with Bar Replay.',
        'Define reglas de entrada, invalidación y riesgo en Strategy Builder con Bar Replay.'
      ),
      actionLabel: pick(lang, 'Apri Strategie', 'Open Strategies', 'Abrir Estrategias'),
      actionType: 'navigate',
      targetSection: 'strategia',
      priority: 58,
      isTip: true,
    });
  }

  if (input.journalCount === 0) {
    items.push({
      id: 'platform_trading_journal',
      category: 'platform',
      tone: 'neutral',
      title: pick(
        lang,
        'Registra il primo trade nel Journal demo',
        'Log Your First Demo Trade',
        'Registra tu primera operación demo'
      ),
      description: pick(
        lang,
        'Tieni traccia di esecuzione, R:R, psicologia ed errori per migliorare con dati reali.',
        'Track execution, R:R, mindset, and lessons to improve with structured records.',
        'Registra ejecución, R:R, psicología y errores para mejorar con datos.'
      ),
      actionLabel: pick(lang, 'Apri Journal', 'Open Journal', 'Abrir Diario'),
      actionType: 'navigate',
      targetSection: 'journal',
      priority: 54,
      isTip: true,
    });
  }

  items.push({
    id: 'platform_bot_preview_telegram',
    category: 'platform',
    tone: 'gold',
    title: pick(
      lang,
      'Sala Segnali Ufficiale: MIDAS MARKET',
      'Official Signal Room: MIDAS MARKET',
      'Sala de Señales Oficial: MIDAS MARKET'
    ),
    description: pick(
      lang,
      'Avvia il Bot MIDAS MARKET su Telegram per ricevere le istruzioni complete e richiedere il link privato della sala.',
      'Start the MIDAS MARKET Bot on Telegram to receive full access instructions and request your private room link.',
      'Inicia el Bot MIDAS MARKET en Telegram para recibir las instrucciones completas y solicitar el enlace privado de la sala.'
    ),
    actionLabel: pick(lang, 'Apri Anteprima', 'Open Preview', 'Abrir Vista Previa'),
    actionType: 'navigate',
    targetSection: 'bot_preview',
    priority: 52,
    isTip: true,
  });

  items.push({
    id: 'platform_broker_puprime',
    category: 'platform',
    tone: 'neutral',
    title: pick(
      lang,
      'Link Broker Affiliato: PU Prime',
      'Affiliate Broker Partner: PU Prime',
      'Bróker Afiliado: PU Prime'
    ),
    description: pick(
      lang,
      'Il download del Bot MT5 è momentaneamente bloccato. Puoi registrarti tramite il link ufficiale PU Prime per restare in lista prioritaria.',
      'The MT5 Bot download is temporarily locked. Register via the official PU Prime link to reserve priority access.',
      'La descarga del Bot MT5 está bloqueada temporalmente. Regístrate con el enlace oficial de PU Prime para acceso prioritario.'
    ),
    actionLabel: pick(lang, 'Vai a Broker', 'Open Broker', 'Ir a Broker'),
    actionType: 'navigate',
    targetSection: 'broker',
    priority: 44,
    isTip: true,
  });

  return items.sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    const ta = a.timestampIso ? Date.parse(a.timestampIso) : 0;
    const tb = b.timestampIso ? Date.parse(b.timestampIso) : 0;
    return tb - ta;
  });
}
