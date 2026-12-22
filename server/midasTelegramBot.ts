import type { Express, Request, Response } from 'express';

export const MIDAS_SIGNAL_ROOM_NAME = 'MIDAS MARKET';
export const MIDAS_SIGNAL_ROOM_TAGLINE = 'IL VALORE DELLA STRATEGIA';
export const MIDAS_MIN_DEPOSIT_RECOMMENDED_EUR = 300;
export const MIDAS_BONUS_DEPOSIT_EUR = 500;
export const MIDAS_BONUS_PCT = 100;

export const OFFICIAL_PU_PRIME_URL =
  'https://www.puprime.partners/forex-trading-account/?affid=MTQ3MTI3NA==';
export const OFFICIAL_SITE_URL = 'https://apm-trading-lab.ai.studio/';
export const OFFICIAL_SOCIAL_HANDLE = '@apmtradinglab';
export const MIDAS_INSTAGRAM_HANDLE = OFFICIAL_SOCIAL_HANDLE;
export const MIDAS_INSTAGRAM_URL = 'https://www.instagram.com/apmtradinglab/';
export const MIDAS_TIKTOK_URL = 'https://www.tiktok.com/@apmtradinglab';
export const MIDAS_X_URL = 'https://x.com/apmtradinglab';
export const MIDAS_YOUTUBE_URL = 'https://www.youtube.com/@apmtradinglab';

const DEFAULT_MIDAS_INVITE_URL = 'https://t.me/+gHbG0a1hBI05NDU0';
const MAX_JOIN_REQUESTS = 300;

export type MidasJoinRequestStatus =
  | 'awaiting_proof'
  | 'pending_review'
  | 'approved'
  | 'rejected';

export interface MidasTelegramUser {
  chatId: string;
  username?: string;
  firstName?: string;
  lastName?: string;
}

export interface MidasJoinRequest {
  chatId: string;
  username?: string;
  firstName?: string;
  lastName?: string;
  status: MidasJoinRequestStatus;
  proofNote?: string;
  hasPhoto?: boolean;
  submittedAtIso: string;
  updatedAtIso: string;
}

export function getMidasInviteUrl(): string {
  const fromEnv = (process.env.MIDAS_TELEGRAM_INVITE_URL || '').trim();
  if (/^https:\/\/t\.me\//i.test(fromEnv)) {
    return fromEnv;
  }
  return DEFAULT_MIDAS_INVITE_URL;
}

/**
 * Ensures automated trading signals/closes/reports from the bot are NEVER
 * broadcast into the MIDAS MARKET private signal room.
 * The bot is strictly for user onboarding, deposit instructions, and invite delivery.
 */
export function isBlockedMidasSignalTarget(rawTarget: string | undefined | null): boolean {
  const clean = (rawTarget || '').trim().toLowerCase();
  if (!clean) return false;
  if (clean.includes('ghbg0a1hbi05ndu0')) return true;
  if (clean.includes('midasmarket') || clean.includes('midas_market')) return true;
  const invite = getMidasInviteUrl().toLowerCase();
  if (invite && clean.includes(invite)) return true;
  const inviteHash = invite.replace(/^https?:\/\/t\.me\/\+?/i, '').trim();
  if (inviteHash.length >= 6 && clean.includes(inviteHash)) return true;
  return false;
}

export function normalizeOwnerChatId(raw: string | undefined | null): string {
  const clean = (raw || '').trim();
  if (/^-?\d{5,20}$/.test(clean)) {
    return clean;
  }
  return '';
}

export function escapeTelegramHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function buildMidasBotDeepLink(botUsername: string): string {
  const clean = (botUsername || '')
    .trim()
    .replace(/^@+/, '')
    .replace(/[^A-Za-z0-9_]/g, '');
  const resolved = clean || 'APMTradingLabBot';
  return `https://t.me/${resolved}?start=midas`;
}

export function buildMidasWelcomeMessage(firstName?: string): string {
  const greetingName = firstName?.trim()
    ? `, <b>${escapeTelegramHtml(firstName.trim().slice(0, 40))}</b>`
    : '';
  return [
    `<b>${MIDAS_SIGNAL_ROOM_NAME}</b> — <i>${MIDAS_SIGNAL_ROOM_TAGLINE}</i>`,
    ``,
    `Ciao${greetingName}! Benvenuto nella procedura ufficiale di accesso alla Sala Segnali privata <b>${MIDAS_SIGNAL_ROOM_NAME}</b>.`,
    ``,
    `<b>Come entrare nella sala:</b>`,
    `1️⃣ <b>Registrati su PU Prime</b> tramite il link affiliato ufficiale presente sul sito.`,
    `2️⃣ <b>Effettua un deposito</b> di almeno <b>€${MIDAS_MIN_DEPOSIT_RECOMMENDED_EUR} consigliato</b>.`,
    `🔥 Con un deposito di <b>€${MIDAS_BONUS_DEPOSIT_EUR}</b> ottieni il <b>${MIDAS_BONUS_PCT}% di bonus sul deposito</b>.`,
    `3️⃣ <b>Conferma apertura conto e deposito</b> premendo il pulsante qui sotto (potrai inviare lo screenshot o l’ID/email del conto).`,
    ``,
    `Una volta verificati apertura conto e deposito, questo bot ti invierà subito il <b>link privato della sala ${MIDAS_SIGNAL_ROOM_NAME}</b>.`,
  ].join('\n');
}

export function buildMidasAskProofMessage(): string {
  return [
    `<b>Conferma apertura conto e deposito</b>`,
    ``,
    `Perfetto! Per completare la verifica e ricevere il link privato di <b>${MIDAS_SIGNAL_ROOM_NAME}</b>, rispondi a questo messaggio inviando:`,
    `• Uno <b>screenshot</b> dell’apertura conto e del deposito effettuato su PU Prime, <b>oppure</b>`,
    `• L’<b>email/ID conto</b> PU Prime e l’importo depositato (min. €${MIDAS_MIN_DEPOSIT_RECOMMENDED_EUR} consigliato · €${MIDAS_BONUS_DEPOSIT_EUR} per bonus ${MIDAS_BONUS_PCT}%).`,
    ``,
    `Appena ricevuto, il team controllerà la richiesta e ti invierà il link di accesso alla sala.`,
  ].join('\n');
}

export function buildMidasPendingReviewMessage(): string {
  return [
    `✅ <b>Richiesta ricevuta!</b>`,
    ``,
    `Abbiamo registrato la tua conferma per la sala privata <b>${MIDAS_SIGNAL_ROOM_NAME}</b>.`,
    `Non appena verifichiamo apertura conto PU Prime e deposito, riceverai direttamente qui il link privato di ingresso.`,
  ].join('\n');
}

export function buildMidasApprovedInviteMessage(inviteUrl: string): string {
  const safeUrl = escapeTelegramHtml(inviteUrl);
  return [
    `🎉 <b>Accesso approvato — ${MIDAS_SIGNAL_ROOM_NAME}</b>`,
    ``,
    `La tua apertura conto PU Prime e il deposito sono stati confermati.`,
    `Ecco il link privato per entrare nella sala segnali <b>${MIDAS_SIGNAL_ROOM_NAME}</b>:`,
    ``,
    `👉 ${safeUrl}`,
    ``,
    `<i>${MIDAS_SIGNAL_ROOM_TAGLINE}</i>`,
  ].join('\n');
}

export function buildMidasRejectedMessage(): string {
  return [
    `<b>Verifica non completata — ${MIDAS_SIGNAL_ROOM_NAME}</b>`,
    ``,
    `Al momento non siamo riusciti a confermare apertura conto tramite il link affiliato ufficiale PU Prime o il deposito (min. <b>€${MIDAS_MIN_DEPOSIT_RECOMMENDED_EUR} consigliato</b> · <b>€${MIDAS_BONUS_DEPOSIT_EUR}</b> per bonus <b>${MIDAS_BONUS_PCT}%</b>).`,
    ``,
    `Verifica i passaggi dal pulsante qui sotto e invia di nuovo la conferma o lo screenshot quando sei pronto.`,
  ].join('\n');
}

export function buildMidasOwnerReviewMessage(req: MidasJoinRequest): string {
  const handle = req.username ? `@${escapeTelegramHtml(req.username)}` : 'nessun username';
  const name = [req.firstName, req.lastName].filter(Boolean).join(' ').trim() || 'Utente Telegram';
  const proof = req.proofNote
    ? escapeTelegramHtml(req.proofNote.slice(0, 320))
    : req.hasPhoto
      ? 'Screenshot inviato'
      : 'Conferma inviata';
  return [
    `<b>Nuova richiesta Sala ${MIDAS_SIGNAL_ROOM_NAME}</b>`,
    ``,
    `Utente: <b>${escapeTelegramHtml(name)}</b> (${handle})`,
    `Chat ID: <code>${escapeTelegramHtml(req.chatId)}</code>`,
    `Dettaglio: ${proof}`,
    `Screenshot: ${req.hasPhoto ? 'Sì' : 'No'}`,
    ``,
    `Premi <b>Approva</b> per inviare automaticamente il link privato della sala.`,
  ].join('\n');
}

export function buildMidasWelcomeKeyboard() {
  return {
    inline_keyboard: [
      [{ text: '1️⃣ Apri conto PU Prime (Link ufficiale)', url: OFFICIAL_PU_PRIME_URL }],
      [{ text: `📸 Instagram (${MIDAS_INSTAGRAM_HANDLE})`, url: MIDAS_INSTAGRAM_URL }],
      [
        { text: `🎵 TikTok`, url: MIDAS_TIKTOK_URL },
        { text: `𝕏 X`, url: MIDAS_X_URL },
        { text: `▶️ YouTube`, url: MIDAS_YOUTUBE_URL },
      ],
      [{ text: '🌐 Apri APM Trading Lab', url: OFFICIAL_SITE_URL }],
      [{ text: '✅ Ho aperto il conto e depositato', callback_data: 'midas:confirm' }],
    ],
  };
}

export function isMidasTriggerCommand(text: string): boolean {
  const clean = (text || '').trim().toLowerCase();
  if (!clean) return false;
  return (
    clean === '/start' ||
    clean.startsWith('/start ') ||
    clean === '/midas' ||
    clean === '/sala' ||
    clean === '/segnali'
  );
}

export function looksLikeMidasProofText(text: string): boolean {
  const clean = (text || '').trim().toLowerCase();
  if (!clean || clean.startsWith('/')) return false;
  return (
    clean.includes('deposit') ||
    clean.includes('versat') ||
    clean.includes('fatto') ||
    clean.includes('aperto') ||
    clean.includes('conto') ||
    clean.includes('pu prime') ||
    clean.includes('puprime') ||
    clean.includes('@') ||
    /\b(300|350|400|450|500|600|750|1000)\b/.test(clean)
  );
}

export function upsertAwaitingProof(
  store: Map<string, MidasJoinRequest>,
  user: MidasTelegramUser,
  nowIso = new Date().toISOString()
): MidasJoinRequest {
  const existing = store.get(user.chatId);
  const next: MidasJoinRequest = {
    chatId: user.chatId,
    username: user.username || existing?.username,
    firstName: user.firstName || existing?.firstName,
    lastName: user.lastName || existing?.lastName,
    status: existing?.status === 'approved' ? 'approved' : 'awaiting_proof',
    proofNote: existing?.proofNote,
    hasPhoto: existing?.hasPhoto,
    submittedAtIso: existing?.submittedAtIso || nowIso,
    updatedAtIso: nowIso,
  };
  store.set(user.chatId, next);
  trimStore(store);
  return next;
}

export function submitProofForReview(
  store: Map<string, MidasJoinRequest>,
  user: MidasTelegramUser,
  proofNote: string,
  hasPhoto: boolean,
  nowIso = new Date().toISOString()
): MidasJoinRequest {
  const existing = store.get(user.chatId);
  const cleanNote = (proofNote || '').trim().slice(0, 500);
  const next: MidasJoinRequest = {
    chatId: user.chatId,
    username: user.username || existing?.username,
    firstName: user.firstName || existing?.firstName,
    lastName: user.lastName || existing?.lastName,
    status: 'pending_review',
    proofNote: cleanNote || existing?.proofNote || (hasPhoto ? 'Screenshot inviato' : ''),
    hasPhoto: Boolean(hasPhoto || existing?.hasPhoto),
    submittedAtIso: existing?.submittedAtIso || nowIso,
    updatedAtIso: nowIso,
  };
  store.set(user.chatId, next);
  trimStore(store);
  return next;
}

export function transitionRequestStatus(
  store: Map<string, MidasJoinRequest>,
  chatId: string,
  status: 'approved' | 'rejected',
  nowIso = new Date().toISOString()
): MidasJoinRequest | null {
  const existing = store.get(chatId);
  if (!existing) {
    const created: MidasJoinRequest = {
      chatId,
      status,
      submittedAtIso: nowIso,
      updatedAtIso: nowIso,
    };
    store.set(chatId, created);
    trimStore(store);
    return created;
  }
  const updated: MidasJoinRequest = {
    ...existing,
    status,
    updatedAtIso: nowIso,
  };
  store.set(chatId, updated);
  return updated;
}

function trimStore(store: Map<string, MidasJoinRequest>): void {
  if (store.size <= MAX_JOIN_REQUESTS) return;
  const oldestKey = store.keys().next().value;
  if (oldestKey) {
    store.delete(oldestKey);
  }
}

export function listSortedRequests(store: Map<string, MidasJoinRequest>): MidasJoinRequest[] {
  return Array.from(store.values()).sort((a, b) =>
    b.updatedAtIso.localeCompare(a.updatedAtIso)
  );
}

interface TelegramUpdate {
  update_id: number;
  message?: {
    message_id: number;
    text?: string;
    caption?: string;
    photo?: Array<{ file_id: string }>;
    chat?: { id: number; type?: string; username?: string; first_name?: string; last_name?: string };
    from?: { id: number; username?: string; first_name?: string; last_name?: string };
  };
  callback_query?: {
    id: string;
    data?: string;
    from?: { id: number; username?: string; first_name?: string; last_name?: string };
    message?: { chat?: { id: number; type?: string } };
  };
}

const joinRequestsStore = new Map<string, MidasJoinRequest>();
let runtimeOwnerChatId = normalizeOwnerChatId(process.env.MIDAS_OWNER_CHAT_ID);
let cachedBotUsername = 'APMTradingLabBot';
let cachedBotConnected = false;
let lastIdentityRefreshMs = 0;
let pollingStarted = false;
let pollingActive = false;
let lastPollError = '';
let lastUpdateOffset = 0;

function getEffectiveOwnerChatId(): string {
  return runtimeOwnerChatId || normalizeOwnerChatId(process.env.MIDAS_OWNER_CHAT_ID);
}

async function telegramApiCall<T = unknown>(
  token: string,
  method: string,
  payload?: Record<string, unknown>,
  timeoutMs = 10000
): Promise<{ ok: boolean; result?: T; description?: string; error_code?: number }> {
  const resp = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: payload ? 'POST' : 'GET',
    headers: payload ? { 'Content-Type': 'application/json' } : undefined,
    body: payload ? JSON.stringify(payload) : undefined,
    signal: AbortSignal.timeout(timeoutMs),
  });
  return (await resp.json()) as {
    ok: boolean;
    result?: T;
    description?: string;
    error_code?: number;
  };
}

async function sendMidasHtmlMessage(
  token: string,
  chatId: string,
  text: string,
  replyMarkup?: Record<string, unknown>
): Promise<{ ok: boolean; description?: string }> {
  return telegramApiCall(token, 'sendMessage', {
    chat_id: chatId,
    text,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
    ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
  });
}

async function notifyOwnerOfRequest(token: string, req: MidasJoinRequest): Promise<void> {
  const ownerChatId = getEffectiveOwnerChatId();
  if (!ownerChatId) return;
  try {
    await sendMidasHtmlMessage(token, ownerChatId, buildMidasOwnerReviewMessage(req), {
      inline_keyboard: [
        [
          { text: '✅ Approva e invia link MIDAS', callback_data: `midas:approve:${req.chatId}` },
          { text: '❌ Rifiuta', callback_data: `midas:reject:${req.chatId}` },
        ],
      ],
    });
  } catch {
    // Non-fatal; request remains visible in Owner Panel queue
  }
}

async function handleIncomingUpdate(token: string, update: TelegramUpdate): Promise<void> {
  if (update.callback_query) {
    const cb = update.callback_query;
    const data = (cb.data || '').trim();
    const fromId = cb.from?.id ? String(cb.from.id) : '';
    const chatId = cb.message?.chat?.id ? String(cb.message.chat.id) : fromId;

    await telegramApiCall(token, 'answerCallbackQuery', {
      callback_query_id: cb.id,
    }).catch(() => undefined);

    if (data === 'midas:confirm' && chatId) {
      upsertAwaitingProof(joinRequestsStore, {
        chatId,
        username: cb.from?.username,
        firstName: cb.from?.first_name,
        lastName: cb.from?.last_name,
      });
      await sendMidasHtmlMessage(token, chatId, buildMidasAskProofMessage());
      return;
    }

    if (data.startsWith('midas:approve:') || data.startsWith('midas:reject:')) {
      const ownerChatId = getEffectiveOwnerChatId();
      if (!ownerChatId || fromId !== ownerChatId) {
        return;
      }
      const isApprove = data.startsWith('midas:approve:');
      const targetChatId = data.slice(isApprove ? 'midas:approve:'.length : 'midas:reject:'.length).trim();
      if (!/^-?\d{5,20}$/.test(targetChatId)) return;

      if (isApprove) {
        transitionRequestStatus(joinRequestsStore, targetChatId, 'approved');
        const sent = await sendMidasHtmlMessage(
          token,
          targetChatId,
          buildMidasApprovedInviteMessage(getMidasInviteUrl())
        );
        if (chatId) {
          await sendMidasHtmlMessage(
            token,
            chatId,
            sent.ok
              ? `✅ Link privato <b>${MIDAS_SIGNAL_ROOM_NAME}</b> inviato all’utente <code>${escapeTelegramHtml(targetChatId)}</code>.`
              : `⚠️ Errore invio link a <code>${escapeTelegramHtml(targetChatId)}</code>: ${escapeTelegramHtml(sent.description || 'sconosciuto')}`
          );
        }
      } else {
        transitionRequestStatus(joinRequestsStore, targetChatId, 'rejected');
        await sendMidasHtmlMessage(
          token,
          targetChatId,
          buildMidasRejectedMessage(),
          buildMidasWelcomeKeyboard()
        );
        if (chatId) {
          await sendMidasHtmlMessage(
            token,
            chatId,
            `❌ Richiesta rifiutata per <code>${escapeTelegramHtml(targetChatId)}</code>.`
          );
        }
      }
      return;
    }
    return;
  }

  const msg = update.message;
  if (!msg?.chat?.id || msg.chat.type !== 'private') {
    return;
  }
  const chatId = String(msg.chat.id);
  const text = (msg.text || msg.caption || '').trim();
  const hasPhoto = Array.isArray(msg.photo) && msg.photo.length > 0;
  const user: MidasTelegramUser = {
    chatId,
    username: msg.from?.username || msg.chat.username,
    firstName: msg.from?.first_name || msg.chat.first_name,
    lastName: msg.from?.last_name || msg.chat.last_name,
  };

  if (isMidasTriggerCommand(text)) {
    await sendMidasHtmlMessage(
      token,
      chatId,
      buildMidasWelcomeMessage(user.firstName),
      buildMidasWelcomeKeyboard()
    );
    return;
  }

  const existing = joinRequestsStore.get(chatId);
  const shouldCaptureProof =
    existing?.status === 'awaiting_proof' ||
    hasPhoto ||
    looksLikeMidasProofText(text);

  if (shouldCaptureProof) {
    const updated = submitProofForReview(joinRequestsStore, user, text, hasPhoto);
    await sendMidasHtmlMessage(token, chatId, buildMidasPendingReviewMessage());
    await notifyOwnerOfRequest(token, updated);
    return;
  }

  await sendMidasHtmlMessage(
    token,
    chatId,
    buildMidasWelcomeMessage(user.firstName),
    buildMidasWelcomeKeyboard()
  );
}

async function refreshBotIdentity(token: string): Promise<void> {
  lastIdentityRefreshMs = Date.now();
  try {
    const data = await telegramApiCall<{ username?: string }>(token, 'getMe', undefined, 6000);
    if (data.ok && data.result?.username) {
      cachedBotUsername = data.result.username;
      cachedBotConnected = true;
    } else {
      cachedBotConnected = false;
    }
  } catch {
    cachedBotConnected = false;
  }
}

function startMidasPollingLoop(getToken: () => string): void {
  if (pollingStarted) return;
  pollingStarted = true;
  pollingActive = true;

  const loop = async () => {
    const token = getToken();
    await refreshBotIdentity(token);

    while (pollingActive) {
      try {
        const currentToken = getToken();
        const url = `https://api.telegram.org/bot${currentToken}/getUpdates?timeout=15&offset=${lastUpdateOffset}&allowed_updates=${encodeURIComponent(
          JSON.stringify(['message', 'callback_query'])
        )}`;
        const resp = await fetch(url, { signal: AbortSignal.timeout(22000) });
        const data = (await resp.json()) as {
          ok: boolean;
          result?: TelegramUpdate[];
          description?: string;
          error_code?: number;
        };

        if (!data.ok) {
          lastPollError = data.description || 'Polling non riuscito';
          if (data.error_code === 409) {
            // Another instance/webhook is polling; back off cleanly without spamming logs
            await new Promise((r) => setTimeout(r, 60000));
            continue;
          }
          await new Promise((r) => setTimeout(r, 10000));
          continue;
        }

        lastPollError = '';
        cachedBotConnected = true;
        if (Array.isArray(data.result)) {
          for (const upd of data.result) {
            if (typeof upd.update_id === 'number' && upd.update_id >= lastUpdateOffset) {
              lastUpdateOffset = upd.update_id + 1;
            }
            await handleIncomingUpdate(currentToken, upd).catch(() => undefined);
          }
        }
      } catch (err: unknown) {
        lastPollError = err instanceof Error ? err.message : String(err);
        await new Promise((r) => setTimeout(r, 8000));
      }
    }
  };

  void loop();
}

export function registerMidasBotRoutes(app: Express, getToken: () => string): void {
  // Public info for the Signal Room modal — NEVER leaks bot token or private invite URL
  app.get('/api/telegram/midas-info', async (_req: Request, res: Response) => {
    const token = getToken();
    if (!cachedBotConnected || Date.now() - lastIdentityRefreshMs > 30_000) {
      await refreshBotIdentity(token);
    }
    res.json({
      roomName: MIDAS_SIGNAL_ROOM_NAME,
      tagline: MIDAS_SIGNAL_ROOM_TAGLINE,
      botDisplayName: MIDAS_SIGNAL_ROOM_NAME,
      botConnected: cachedBotConnected,
      botUsername: cachedBotUsername,
      botDeepLink: buildMidasBotDeepLink(cachedBotUsername),
      brokerAffiliateUrl: OFFICIAL_PU_PRIME_URL,
      instagramHandle: MIDAS_INSTAGRAM_HANDLE,
      instagramUrl: MIDAS_INSTAGRAM_URL,
      tiktokUrl: MIDAS_TIKTOK_URL,
      xUrl: MIDAS_X_URL,
      youtubeUrl: MIDAS_YOUTUBE_URL,
      siteUrl: OFFICIAL_SITE_URL,
      pollingActive,
      lastPollError,
    });
  });

  // Owner queue of MIDAS MARKET Telegram onboarding requests
  app.get('/api/telegram/midas-requests', (_req: Request, res: Response) => {
    const ownerChatId = getEffectiveOwnerChatId();
    res.json({
      success: true,
      roomName: MIDAS_SIGNAL_ROOM_NAME,
      botUsername: cachedBotUsername,
      botDeepLink: buildMidasBotDeepLink(cachedBotUsername),
      ownerChatId,
      hasOwnerChatId: Boolean(ownerChatId),
      pollingActive,
      lastPollError,
      requests: listSortedRequests(joinRequestsStore),
    });
  });

  // Runtime update for owner notification Telegram chat ID
  app.post('/api/telegram/midas-config', (req: Request, res: Response) => {
    const rawOwnerChatId = typeof req.body?.ownerChatId === 'string' ? req.body.ownerChatId : '';
    const cleaned = normalizeOwnerChatId(rawOwnerChatId);
    if (rawOwnerChatId.trim() && !cleaned) {
      res.status(400).json({
        success: false,
        error: 'Inserisci un Chat ID numerico valido (es. 123456789).',
      });
      return;
    }
    runtimeOwnerChatId = cleaned;
    res.json({
      success: true,
      ownerChatId: getEffectiveOwnerChatId(),
      hasOwnerChatId: Boolean(getEffectiveOwnerChatId()),
    });
  });

  // Approve request and send the private MIDAS MARKET invite link directly via Telegram Bot
  app.post('/api/telegram/midas-requests/:chatId/approve', async (req: Request, res: Response) => {
    const chatId = String(req.params.chatId || '').trim();
    if (!/^-?\d{5,20}$/.test(chatId)) {
      res.status(400).json({ success: false, error: 'Chat ID non valido.' });
      return;
    }
    const token = getToken();
    const inviteUrl = getMidasInviteUrl();
    const sent = await sendMidasHtmlMessage(
      token,
      chatId,
      buildMidasApprovedInviteMessage(inviteUrl)
    );
    if (!sent.ok) {
      res.status(400).json({
        success: false,
        error: sent.description || 'Impossibile inviare il link su Telegram.',
      });
      return;
    }
    const updated = transitionRequestStatus(joinRequestsStore, chatId, 'approved');
    res.json({ success: true, request: updated });
  });

  // Reject request and notify user politely
  app.post('/api/telegram/midas-requests/:chatId/reject', async (req: Request, res: Response) => {
    const chatId = String(req.params.chatId || '').trim();
    if (!/^-?\d{5,20}$/.test(chatId)) {
      res.status(400).json({ success: false, error: 'Chat ID non valido.' });
      return;
    }
    const token = getToken();
    await sendMidasHtmlMessage(
      token,
      chatId,
      buildMidasRejectedMessage(),
      buildMidasWelcomeKeyboard()
    ).catch(() => undefined);
    const updated = transitionRequestStatus(joinRequestsStore, chatId, 'rejected');
    res.json({ success: true, request: updated });
  });

  // Optional test-send welcome message to a specific chat ID
  app.post('/api/telegram/midas-send-welcome', async (req: Request, res: Response) => {
    const chatId = normalizeOwnerChatId(String(req.body?.chatId || ''));
    if (!chatId) {
      res.status(400).json({ success: false, error: 'Chat ID numerico richiesto.' });
      return;
    }
    const token = getToken();
    const sent = await sendMidasHtmlMessage(
      token,
      chatId,
      buildMidasWelcomeMessage(),
      buildMidasWelcomeKeyboard()
    );
    if (!sent.ok) {
      res.status(400).json({
        success: false,
        error: sent.description || 'Invio messaggio di benvenuto fallito.',
      });
      return;
    }
    res.json({ success: true });
  });

  // Start long-polling only inside registerMidasBotRoutes (never on module import)
  startMidasPollingLoop(getToken);
}
