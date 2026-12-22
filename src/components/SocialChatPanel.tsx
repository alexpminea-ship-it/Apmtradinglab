import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Lock,
  MessageSquare,
  Search,
  Send,
  UserPlus,
} from 'lucide-react';
import { tMarket } from '../i18n/translations';
import {
  ensureDirectChatThread,
  sendDirectChatMessage,
  subscribeChatMessages,
  subscribeMyChatThreads,
} from '../services/socialService';
import type {
  AppLanguage,
  SocialChatMessage,
  SocialChatThread,
  SocialTraderProfile,
  UserProfileData,
} from '../types/trading';
import { TraderAvatar } from './TraderAvatar';

interface SocialChatPanelProps {
  authUser: User | null;
  userProfile: UserProfileData | null;
  traders: SocialTraderProfile[];
  initialTargetTrader: SocialTraderProfile | null;
  onClearInitialTarget: () => void;
  lang: AppLanguage;
  onGoToAccount: () => void;
}

function formatMessageTime(iso: string, lang: AppLanguage): string {
  if (!iso) return '';
  try {
    const locale = lang === 'en' ? 'en-US' : lang === 'es' ? 'es-ES' : 'it-IT';
    return new Date(iso).toLocaleTimeString(locale, {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const SocialChatPanel: React.FC<SocialChatPanelProps> = ({
  authUser,
  userProfile,
  traders,
  initialTargetTrader,
  onClearInitialTarget,
  lang,
  onGoToAccount,
}) => {
  const [threads, setThreads] = useState<SocialChatThread[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<SocialChatMessage[]>([]);
  const [messageText, setMessageText] = useState('');
  const [traderSearch, setTraderSearch] = useState('');
  const [openingChat, setOpeningChat] = useState(false);
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState('');

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const isVerifiedAccount = Boolean(authUser && authUser.emailVerified && userProfile);
  const myUid = authUser?.uid ?? '';

  // Subscribe to all chat threads involving the current verified user
  useEffect(() => {
    if (!isVerifiedAccount || !myUid) {
      setThreads([]);
      setActiveChatId(null);
      return;
    }

    const unsubscribe = subscribeMyChatThreads(
      myUid,
      (nextThreads) => {
        setThreads(nextThreads);
        setActiveChatId((prev) => {
          if (prev && nextThreads.some((t) => t.id === prev)) return prev;
          return nextThreads[0]?.id ?? null;
        });
      },
      (err) => {
        setChatError(err.message || 'Errore sincronizzazione conversazioni.');
      }
    );

    return () => unsubscribe();
  }, [isVerifiedAccount, myUid]);

  // Open chat directly when triggered from a Trader Profile / Leaderboard row
  useEffect(() => {
    if (!initialTargetTrader || !isVerifiedAccount || !authUser || !userProfile) {
      return;
    }
    if (initialTargetTrader.uid === authUser.uid) {
      onClearInitialTarget();
      return;
    }

    let cancelled = false;
    setOpeningChat(true);
    setChatError('');

    void ensureDirectChatThread({
      myUid: authUser.uid,
      myName: userProfile.displayName,
      myPhotoUrl: userProfile.photoUrl,
      targetUid: initialTargetTrader.uid,
      targetName: initialTargetTrader.displayName,
      targetPhotoUrl: initialTargetTrader.photoUrl,
    })
      .then((thread) => {
        if (cancelled) return;
        setThreads((prev) => [thread, ...prev.filter((t) => t.id !== thread.id)]);
        setActiveChatId(thread.id);
        onClearInitialTarget();
      })
      .catch((err) => {
        if (cancelled) return;
        setChatError(err instanceof Error ? err.message : 'Impossibile avviare la chat.');
      })
      .finally(() => {
        if (!cancelled) setOpeningChat(false);
      });

    return () => {
      cancelled = true;
    };
  }, [initialTargetTrader, isVerifiedAccount, authUser, userProfile, onClearInitialTarget]);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeChatId) ?? null,
    [threads, activeChatId]
  );

  // Subscribe to messages for the active thread
  useEffect(() => {
    if (!isVerifiedAccount || !myUid || !activeChatId) {
      setMessages([]);
      return;
    }

    const unsubscribe = subscribeChatMessages(
      activeChatId,
      myUid,
      (nextMsgs) => {
        setMessages(nextMsgs);
      },
      (err) => {
        setChatError(err.message || 'Errore caricamento messaggi.');
      }
    );

    return () => unsubscribe();
  }, [isVerifiedAccount, myUid, activeChatId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length, activeChatId]);

  const otherTraders = useMemo(() => {
    const q = traderSearch.trim().toLowerCase();
    return traders
      .filter((t) => t.uid !== myUid)
      .filter((t) =>
        !q
          ? true
          : t.displayName.toLowerCase().includes(q) ||
            t.preferredMarket.toLowerCase().includes(q)
      );
  }, [traders, myUid, traderSearch]);

  const getCounterpart = (thread: SocialChatThread) => {
    const amA = thread.participantAUid === myUid;
    return {
      uid: amA ? thread.participantBUid : thread.participantAUid,
      name: amA ? thread.participantBName : thread.participantAName,
      photo: amA ? thread.participantBPhoto : thread.participantAPhoto,
    };
  };

  const handleStartChatWithTrader = async (trader: SocialTraderProfile) => {
    if (!authUser || !userProfile || !isVerifiedAccount) {
      onGoToAccount();
      return;
    }
    setOpeningChat(true);
    setChatError('');
    try {
      const thread = await ensureDirectChatThread({
        myUid: authUser.uid,
        myName: userProfile.displayName,
        myPhotoUrl: userProfile.photoUrl,
        targetUid: trader.uid,
        targetName: trader.displayName,
        targetPhotoUrl: trader.photoUrl,
      });
      setThreads((prev) => [thread, ...prev.filter((t) => t.id !== thread.id)]);
      setActiveChatId(thread.id);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Errore apertura chat.');
    } finally {
      setOpeningChat(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUser || !userProfile || !activeThread || !isVerifiedAccount) return;
    const clean = messageText.trim();
    if (!clean) return;

    setSending(true);
    setChatError('');
    try {
      await sendDirectChatMessage({
        chatId: activeThread.id,
        participants: activeThread.participants,
        senderUid: authUser.uid,
        senderName: userProfile.displayName,
        text: clean,
      });
      setMessageText('');
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Errore invio messaggio.');
    } finally {
      setSending(false);
    }
  };

  if (!isVerifiedAccount) {
    return (
      <div className="obsidian-panel rounded-2xl p-8 sm:p-10 text-center space-y-4 border border-[#59F6DB]/25">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#59F6DB]/15 border border-[#59F6DB]/30 text-[#59F6DB]">
          <Lock className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="space-y-1.5 max-w-md mx-auto">
          <h3 className="text-base font-bold text-[#F1F6FF]">
            {lang === 'en'
              ? 'Private Direct Chat Between Profiles'
              : 'Chat Privata 1-a-1 tra Profili Verificati'}
          </h3>
          <p className="text-xs text-[#8EA2BF] leading-relaxed">
            {lang === 'en'
              ? 'Sign in with Google and complete your profile to send private messages to other demo traders.'
              : 'Accedi con il tuo account Google e completa il profilo per scrivere in privato agli altri trader della community.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToAccount}
          className="min-h-[42px] px-5 py-2.5 rounded-xl gold-metallic-btn text-xs font-bold inline-flex items-center gap-2"
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          <span>{lang === 'en' ? 'Sign In / Complete Profile' : 'Accedi / Completa Profilo'}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Left Sidebar: Existing Threads + Start New DM */}
      <div className="lg:col-span-4 obsidian-panel rounded-2xl p-4 border border-[#59F6DB]/20 flex flex-col gap-4 max-h-[640px]">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#59F6DB]/15">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#59F6DB]">
            <MessageSquare className="h-4 w-4" aria-hidden="true" />
            <span>{lang === 'en' ? 'Conversations' : 'Conversazioni Private'}</span>
          </div>
          <span className="font-mono text-[11px] tabular-nums text-[#8EA2BF]">
            {threads.length}
          </span>
        </div>

        {/* Active Conversation List */}
        {threads.length > 0 && (
          <div className="space-y-1.5 overflow-y-auto max-h-56 pr-1">
            {threads.map((thread) => {
              const other = getCounterpart(thread);
              const selected = thread.id === activeChatId;
              return (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => setActiveChatId(thread.id)}
                  className={`w-full text-left p-2.5 rounded-xl border transition-colors flex items-center gap-2.5 ${
                    selected
                      ? 'bg-[#59F6DB]/15 border-[#59F6DB]/50'
                      : 'bg-[#080E1B] border-white/[0.06] hover:border-[#59F6DB]/30'
                  }`}
                >
                  <TraderAvatar name={other.name} photoUrl={other.photo} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-semibold text-[#F1F6FF] truncate">
                        {other.name}
                      </span>
                      <span className="text-[10px] font-mono text-[#8EA2BF] shrink-0">
                        {formatMessageTime(thread.lastMessageAtIso, lang)}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#8EA2BF] truncate mt-0.5">
                      {thread.lastMessageText
                        ? thread.lastSenderUid === myUid
                          ? `Tu: ${thread.lastMessageText}`
                          : thread.lastMessageText
                        : 'Chat avviata · scrivi un messaggio'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Start New Chat from Verified Public Traders */}
        <div className="pt-2 border-t border-[#59F6DB]/15 flex-1 flex flex-col min-h-0 space-y-2.5">
          <div className="text-[11px] font-semibold text-[#8EA2BF]">
            {lang === 'en' ? 'Start chat with a trader' : 'Nuova Chat con un Trader'}
          </div>
          <div className="relative">
            <Search
              className="h-3.5 w-3.5 text-[#8EA2BF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={traderSearch}
              onChange={(e) => setTraderSearch(e.target.value)}
              placeholder="Cerca trader..."
              className="w-full min-h-[36px] pl-8 pr-3 rounded-lg bg-[#060A14] border border-[#59F6DB]/20 text-xs text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
            />
          </div>

          <div className="space-y-1.5 overflow-y-auto flex-1 pr-1">
            {otherTraders.length === 0 ? (
              <p className="text-[11px] text-[#8EA2BF] py-2">
                Nessun altro trader pubblico trovato.
              </p>
            ) : (
              otherTraders.map((trader) => (
                <div
                  key={trader.uid}
                  className="p-2 rounded-xl bg-[#080E1B] border border-white/[0.06] flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <TraderAvatar name={trader.displayName} photoUrl={trader.photoUrl} size="xs" />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#F1F6FF] truncate">
                        {trader.displayName}
                      </div>
                      <div className="text-[10px] font-mono text-[#8EA2BF] truncate">
                        {trader.tradingScore} pt · {tMarket(trader.preferredMarket, lang)}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={openingChat}
                    onClick={() => void handleStartChatWithTrader(trader)}
                    className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#59F6DB]/15 hover:bg-[#59F6DB]/25 border border-[#59F6DB]/40 text-[11px] font-semibold text-[#59F6DB] shrink-0"
                  >
                    Chat
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Right Panel: Active Thread Messages */}
      <div className="lg:col-span-8 obsidian-panel rounded-2xl border border-[#59F6DB]/20 flex flex-col h-[540px] lg:h-[640px] overflow-hidden">
        {chatError && (
          <div
            role="alert"
            className="mx-4 mt-4 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 px-3 py-2 text-xs text-[#FF8AA3]"
          >
            {chatError}
          </div>
        )}

        {activeThread ? (
          <>
            {/* Thread Header */}
            {(() => {
              const counterpart = getCounterpart(activeThread);
              return (
                <div className="px-4 py-3 border-b border-[#59F6DB]/15 bg-[#080E1B]/70 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <TraderAvatar
                      name={counterpart.name}
                      photoUrl={counterpart.photo}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#F1F6FF] truncate">
                        {counterpart.name}
                      </div>
                      <div className="text-[11px] text-[#8EA2BF]">
                        Chat privata diretta · Solo partecipanti
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Messages Scroll Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center text-xs text-[#8EA2BF] space-y-1.5">
                  <MessageSquare className="h-6 w-6 text-[#59F6DB]/50" aria-hidden="true" />
                  <p>Nessun messaggio ancora. Inizia la conversazione con un commento su un setup demo!</p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isMine = msg.senderUid === myUid;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[82%] sm:max-w-[70%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed border ${
                          isMine
                            ? 'bg-[#59F6DB]/20 border-[#59F6DB]/45 text-[#F1F6FF]'
                            : 'bg-[#080E1B] border-white/10 text-[#E5E5E0]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3 mb-1 text-[10px] text-[#8EA2BF]">
                          <span className="font-semibold text-[#59F6DB]">
                            {isMine ? 'Tu' : msg.senderName}
                          </span>
                          <span className="font-mono tabular-nums">
                            {formatMessageTime(msg.createdAtIso, lang)}
                          </span>
                        </div>
                        <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Message Input Form */}
            <form
              onSubmit={(e) => void handleSendMessage(e)}
              className="p-3 sm:p-4 border-t border-[#59F6DB]/15 bg-[#080E1B]/70 flex items-center gap-2"
            >
              <input
                type="text"
                maxLength={1000}
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                placeholder="Scrivi un messaggio privato..."
                className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-[#060A14] border border-[#59F6DB]/25 text-xs text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
              />
              <button
                type="submit"
                disabled={sending || !messageText.trim()}
                className="min-h-[42px] px-4 rounded-xl gold-metallic-btn text-xs font-bold inline-flex items-center gap-1.5 shrink-0 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{sending ? 'Invio...' : 'Invia'}</span>
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-2">
            <MessageSquare className="h-8 w-8 text-[#59F6DB]/40" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-[#F1F6FF]">
              {openingChat ? 'Apertura chat privata...' : 'Seleziona una conversazione o un trader'}
            </h3>
            <p className="text-xs text-[#8EA2BF] max-w-sm">
              Scegli un profilo dalla colonna a sinistra oppure clicca "Messaggio" su qualsiasi trader in Classifica o nel Feed.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
