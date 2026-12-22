import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import type { Express, Request, Response } from 'express';
import express from 'express';
import type {
  BotAccessStatus,
  BotScreenshotVerificationResponse,
  BotVerificationChecks,
  BotVerificationVerdict,
} from '../src/types/trading.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

export const ALLOWED_IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
]);

export const MAX_SCREENSHOT_BYTES = 4 * 1024 * 1024; // 4 MB decoded
export const MIN_REQUIRED_DEPOSIT = 0;
export const BOT_DOWNLOAD_TEMP_LOCKED = true;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX_CALLS = 10;

interface CertCache {
  certs: Record<string, string>;
  expiresAtMs: number;
}

let certCache: CertCache = { certs: {}, expiresAtMs: 0 };
const userRateBucket = new Map<string, number[]>();

class VerifyHttpError extends Error {
  public readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

function decodeBase64Url(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
  return Buffer.from(padded, 'base64');
}

function extractBearerToken(header: string | undefined): string {
  if (!header) return '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : '';
}

function readFirebaseProjectId(): string {
  const envId = String(process.env.FIREBASE_PROJECT_ID ?? '').trim();
  if (envId) return envId;
  const candidates = [
    path.resolve(__dirname, '../firebase-applet-config.json'),
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
  ];
  for (const filePath of candidates) {
    try {
      if (!fs.existsSync(filePath)) continue;
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as {
        projectId?: string;
      };
      if (parsed?.projectId && typeof parsed.projectId === 'string') {
        return parsed.projectId.trim();
      }
    } catch {
      // try next path
    }
  }
  return '';
}

async function getGoogleSecureTokenCerts(): Promise<Record<string, string>> {
  const nowMs = Date.now();
  if (nowMs < certCache.expiresAtMs && Object.keys(certCache.certs).length > 0) {
    return certCache.certs;
  }

  const res = await fetch(FIREBASE_CERTS_URL, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new VerifyHttpError(502, 'Impossibile verificare le chiavi di autenticazione Firebase.');
  }
  const certs = (await res.json()) as Record<string, string>;
  const cc = res.headers.get('cache-control') ?? '';
  const match = cc.match(/max-age=(\d+)/i);
  const maxAgeMs = match ? Math.max(60, Number(match[1])) * 1000 : 3_600_000;
  certCache = { certs, expiresAtMs: nowMs + maxAgeMs };
  return certs;
}

export async function verifyAuthenticatedFirebaseUser(
  authHeader: string | undefined
): Promise<{ uid: string; email: string }> {
  const token = extractBearerToken(authHeader);
  if (!token) {
    throw new VerifyHttpError(401, 'Accesso richiesto: effettua il login con Google prima di caricare lo screenshot.');
  }

  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new VerifyHttpError(401, 'Token di autenticazione non valido.');
  }

  const [encodedHeader, encodedPayload, encodedSig] = parts;
  let header: { alg?: string; kid?: string };
  let payload: {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  };
  try {
    header = JSON.parse(decodeBase64Url(encodedHeader).toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    payload = JSON.parse(decodeBase64Url(encodedPayload).toString('utf8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
    };
  } catch {
    throw new VerifyHttpError(401, 'Token JWT malformato.');
  }

  if (header.alg !== 'RS256' || !header.kid) {
    throw new VerifyHttpError(401, 'Intestazione JWT non valida.');
  }

  const projectId = readFirebaseProjectId();
  if (!projectId) {
    throw new VerifyHttpError(500, 'Configurazione Firebase lato server incompleta.');
  }

  const certs = await getGoogleSecureTokenCerts();
  const pem = certs[header.kid];
  if (!pem) {
    throw new VerifyHttpError(401, 'Chiave di firma token sconosciuta.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${encodedHeader}.${encodedPayload}`);
  verifier.end();
  if (!verifier.verify(pem, decodeBase64Url(encodedSig))) {
    throw new VerifyHttpError(401, 'Firma del token non valida.');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (
    payload.aud !== projectId ||
    payload.iss !== `https://securetoken.google.com/${projectId}` ||
    !payload.sub ||
    typeof payload.exp !== 'number' ||
    nowSec >= payload.exp ||
    (typeof payload.iat === 'number' && payload.iat > nowSec + 120)
  ) {
    throw new VerifyHttpError(401, 'Sessione scaduta: ricarica la pagina o riaccedi con Google.');
  }

  if (!payload.email_verified || !payload.email) {
    throw new VerifyHttpError(403, 'È necessario un account Google verificato.');
  }

  return {
    uid: payload.sub,
    email: payload.email.trim().toLowerCase(),
  };
}

export function validateScreenshotPayload(input: {
  imageBase64?: unknown;
  mimeType?: unknown;
  brokerAccountId?: unknown;
  declaredDepositEur?: unknown;
}): {
  cleanBase64: string;
  mimeType: string;
  brokerAccountId: string;
  declaredDepositEur: number;
} {
  const rawMime = typeof input.mimeType === 'string' ? input.mimeType.trim().toLowerCase() : '';
  if (!ALLOWED_IMAGE_MIMES.has(rawMime)) {
    throw new VerifyHttpError(
      400,
      'Formato immagine non supportato. Carica uno screenshot PNG, JPG o WebP.'
    );
  }

  const rawBase64 = typeof input.imageBase64 === 'string' ? input.imageBase64.trim() : '';
  const stripped = rawBase64.replace(/^data:image\/[a-z0-9.+-]+;base64,/i, '').replace(/\s+/g, '');
  if (!stripped || stripped.length < 100) {
    throw new VerifyHttpError(400, 'Screenshot vuoto o non leggibile.');
  }
  if (!/^[A-Za-z0-9+/=]+$/.test(stripped)) {
    throw new VerifyHttpError(400, 'Codifica immagine base64 non valida.');
  }

  const estimatedBytes = Math.floor((stripped.length * 3) / 4);
  if (estimatedBytes > MAX_SCREENSHOT_BYTES) {
    throw new VerifyHttpError(
      413,
      'Immagine troppo pesante (massimo 4 MB). Riduci o ritaglia lo screenshot e riprova.'
    );
  }

  const brokerAccountId =
    typeof input.brokerAccountId === 'string'
      ? input.brokerAccountId.trim().replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 40)
      : '';

  const numericDeposit = Number(input.declaredDepositEur ?? MIN_REQUIRED_DEPOSIT);
  const declaredDepositEur =
    Number.isFinite(numericDeposit) && numericDeposit >= 0 && numericDeposit <= 10_000_000
      ? Math.round(numericDeposit * 100) / 100
      : MIN_REQUIRED_DEPOSIT;

  return {
    cleanBase64: stripped,
    mimeType: rawMime,
    brokerAccountId,
    declaredDepositEur,
  };
}

export interface RawAiObservation {
  brokerDetected: boolean;
  accountOpened: boolean;
  depositConfirmed: boolean;
  detectedAmount: number;
  detectedCurrency: string;
  detectedAccountRef: string;
  isLikelyFakeOrUnrelated: boolean;
  confidencePct: number;
  summaryIt: string;
}

export function evaluateVerificationVerdict(
  obs: RawAiObservation,
  minDeposit: number = MIN_REQUIRED_DEPOSIT
): {
  verdict: BotVerificationVerdict;
  status: BotAccessStatus;
  confidencePct: number;
  summaryIt: string;
  checks: BotVerificationChecks;
} {
  const confidencePct = Math.max(
    0,
    Math.min(100, Math.round(Number.isFinite(obs.confidencePct) ? obs.confidencePct : 0))
  );
  const detectedAmount =
    Number.isFinite(obs.detectedAmount) && obs.detectedAmount >= 0
      ? Math.round(obs.detectedAmount * 100) / 100
      : 0;
  const detectedCurrency = String(obs.detectedCurrency || 'EUR')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, 6) || 'EUR';
  const detectedAccountRef = String(obs.detectedAccountRef || '')
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, '')
    .slice(0, 40);

  const checks: BotVerificationChecks = {
    brokerDetected: Boolean(obs.brokerDetected),
    accountOpened: Boolean(obs.accountOpened),
    depositConfirmed: Boolean(obs.depositConfirmed),
    detectedAmount,
    detectedCurrency,
    detectedAccountRef,
    isLikelyFakeOrUnrelated: Boolean(obs.isLikelyFakeOrUnrelated),
  };

  let verdict: BotVerificationVerdict = 'NEEDS_REVIEW';
  let status: BotAccessStatus = 'pending_review';
  let fallbackSummary =
    'Lo screenshot mostra elementi parziali: la richiesta di registrazione è stata inoltrata alla revisione manuale del fondatore. Il download del Bot è momentaneamente bloccato.';

  if (checks.isLikelyFakeOrUnrelated) {
    verdict = 'REJECTED';
    status = 'rejected';
    fallbackSummary =
      'Lo screenshot non sembra appartenere al portale PU Prime o non contiene una conferma valida di registrazione.';
  } else if (checks.brokerDetected && checks.accountOpened && confidencePct >= 75) {
    if (BOT_DOWNLOAD_TEMP_LOCKED) {
      verdict = 'NEEDS_REVIEW';
      status = 'pending_review';
      fallbackSummary =
        'Iscrizione PU Prime confermata senza vincolo di deposito. Il download del Bot MT5 è momentaneamente bloccato in attesa del rilascio ufficiale: il tuo account è stato inserito in lista prioritaria.';
    } else if (minDeposit <= 0 || (checks.depositConfirmed && checks.detectedAmount >= minDeposit)) {
      verdict = 'AUTO_VERIFIED';
      status = 'verified';
      fallbackSummary =
        'Confermato automaticamente dal Bot AI: iscrizione PU Prime rilevata correttamente. Download del Bot sbloccato.';
    }
  } else if (!checks.brokerDetected && confidencePct >= 60) {
    verdict = 'REJECTED';
    status = 'rejected';
    fallbackSummary =
      'Broker PU Prime non rilevato nello screenshot. Carica una schermata del portale PU Prime (puprime.com / puprime.partners) o della conferma email di registrazione.';
  }

  const rawSummary = typeof obs.summaryIt === 'string' ? obs.summaryIt.trim() : '';
  const summaryIt =
    rawSummary.length >= 12 ? rawSummary.slice(0, 380) : fallbackSummary;

  return {
    verdict,
    status,
    confidencePct,
    summaryIt,
    checks,
  };
}

const VERIFICATION_JSON_SCHEMA = {
  type: 'object',
  properties: {
    brokerDetected: {
      type: 'boolean',
      description:
        'True se nello screenshot compare chiaramente PU Prime, puprime, puprime.com, puprime.partners o il portale clienti/MT4/MT5 di PU Prime.',
    },
    accountOpened: {
      type: 'boolean',
      description:
        'True se risulta un conto reale/client portal aperto o attivo (non semplice pagina di marketing o conto demo puro).',
    },
    depositConfirmed: {
      type: 'boolean',
      description:
        'True se è visibile un deposito confermato, ricevuta di versamento completato o saldo reale accreditato sul conto.',
    },
    detectedAmount: {
      type: 'number',
      description:
        'Importo numerico del deposito o saldo reale visibile nello screenshot (0 se non leggibile).',
    },
    detectedCurrency: {
      type: 'string',
      description: 'Valuta rilevata (es. EUR, USD, GBP). Usa EUR se non specificata.',
    },
    detectedAccountRef: {
      type: 'string',
      description:
        'Numero conto trading, ID cliente o riferimento deposito parziale se visibile (stringa vuota se assente).',
    },
    isLikelyFakeOrUnrelated: {
      type: 'boolean',
      description:
        'True se l immagine è chiaramente estranea al trading/broker, palesemente manipolata, o un conto DEMO spacciato per deposito reale.',
    },
    confidencePct: {
      type: 'number',
      description: 'Livello di confidenza da 0 a 100 sulla leggibilità e autenticità visiva dello screenshot.',
    },
    summaryIt: {
      type: 'string',
      description:
        'Spiegazione breve e chiara in italiano (max 2 frasi) di ciò che il bot ha rilevato nello screenshot e cosa manca eventualmente.',
    },
  },
  required: [
    'brokerDetected',
    'accountOpened',
    'depositConfirmed',
    'detectedAmount',
    'detectedCurrency',
    'detectedAccountRef',
    'isLikelyFakeOrUnrelated',
    'confidencePct',
    'summaryIt',
  ],
};

function cleanGeminiApiKey(raw: string | undefined): string {
  const trimmed = String(raw ?? '')
    .trim()
    .replace(/^["']+/, '')
    .replace(/["']+$/, '')
    .trim();
  if (!trimmed || /^MY_[A-Z0-9_]+$/.test(trimmed)) return '';
  return trimmed;
}

function checkRateLimit(uid: string): void {
  const now = Date.now();
  const prev = (userRateBucket.get(uid) ?? []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS
  );
  if (prev.length >= RATE_LIMIT_MAX_CALLS) {
    throw new VerifyHttpError(
      429,
      'Hai effettuato troppe verifiche ravvicinate. Attendi qualche minuto prima di caricare un nuovo screenshot.'
    );
  }
  prev.push(now);
  userRateBucket.set(uid, prev);
}

async function inspectScreenshotWithGemini(params: {
  cleanBase64: string;
  mimeType: string;
  brokerAccountId: string;
  declaredDepositEur: number;
}): Promise<RawAiObservation> {
  const apiKey = cleanGeminiApiKey(process.env.GEMINI_API_KEY);
  if (!apiKey) {
    throw new VerifyHttpError(
      503,
      'Servizio Bot AI temporaneamente non configurato lato server (GEMINI_API_KEY mancante).'
    );
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });

  const systemInstruction = [
    'Sei il Bot di Verifica Iscrizione Affiliata di APM Trading Lab.',
    'Il tuo compito è analizzare lo screenshot caricato da un utente per verificare se si è registrato sul broker PU Prime (puprime.partners / puprime.com). Non è richiesto alcun deposito minimo.',
    'Regole rigorose:',
    '1. Imposta brokerDetected=true SOLO se vedi riferimenti chiari a PU Prime / puprime / puprime.partners / puprime.com / portale clienti o server MT4/MT5 di PU Prime.',
    '2. Imposta accountOpened=true se appare un portale clienti, email di benvenuto o conferma di registrazione sul broker.',
    '3. Imposta depositConfirmed=true solo se per caso compare un deposito o saldo, ma la sua assenza NON è motivo di rifiuto.',
    '4. Estrai detectedAmount come numero se visibile (altrimenti 0).',
    '5. Non inventare dati non leggibili: se l immagine è sfocata o estranea al broker, imposta isLikelyFakeOrUnrelated=true se estranea oppure abbassa confidencePct sotto 70.',
    'Rispondi ESCLUSIVAMENTE nel formato JSON richiesto.',
  ].join('\n');

  const userPrompt = [
    'Analizza questo screenshot caricato per registrare la priorità di accesso al Bot APM Trading Lab (momentaneamente bloccato in attesa del rilascio).',
    params.brokerAccountId
      ? `ID conto dichiarato dall utente: ${params.brokerAccountId}.`
      : 'Nessun ID conto dichiarato manualmente.',
    'Verifica solo: (a) Broker PU Prime visibile, (b) Iscrizione/conto aperto. Nessun deposito minimo richiesto.',
  ].join(' ');

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    store: false,
    system_instruction: systemInstruction,
    input: [
      { type: 'text', text: userPrompt },
      {
        type: 'image',
        data: params.cleanBase64,
        mime_type: params.mimeType,
      },
    ],
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: VERIFICATION_JSON_SCHEMA,
    },
  });

  const rawText = interaction.output_text?.trim() ?? '';
  if (!rawText) {
    throw new VerifyHttpError(
      502,
      'Il Bot AI non ha restituito una risposta leggibile. Riprova tra pochi secondi.'
    );
  }

  let parsed: Partial<RawAiObservation>;
  try {
    parsed = JSON.parse(rawText) as Partial<RawAiObservation>;
  } catch {
    throw new VerifyHttpError(
      502,
      'Risposta strutturata del Bot AI non valida. Riprova a caricare uno screenshot più nitido.'
    );
  }

  return {
    brokerDetected: Boolean(parsed.brokerDetected),
    accountOpened: Boolean(parsed.accountOpened),
    depositConfirmed: Boolean(parsed.depositConfirmed),
    detectedAmount: Number(parsed.detectedAmount ?? 0),
    detectedCurrency: String(parsed.detectedCurrency ?? 'EUR'),
    detectedAccountRef: String(parsed.detectedAccountRef ?? ''),
    isLikelyFakeOrUnrelated: Boolean(parsed.isLikelyFakeOrUnrelated),
    confidencePct: Number(parsed.confidencePct ?? 0),
    summaryIt: String(parsed.summaryIt ?? ''),
  };
}

export function registerBotAccessRoutes(app: Express): void {
  app.post(
    '/api/bot-access/verify-screenshot',
    express.json({ limit: '6mb' }),
    async (req: Request, res: Response) => {
      try {
        const user = await verifyAuthenticatedFirebaseUser(req.headers.authorization);
        checkRateLimit(user.uid);

        const validated = validateScreenshotPayload(
          (req.body ?? {}) as Record<string, unknown>
        );

        const observation = await inspectScreenshotWithGemini(validated);
        const evaluation = evaluateVerificationVerdict(observation, MIN_REQUIRED_DEPOSIT);

        const response: BotScreenshotVerificationResponse = {
          verdict: evaluation.verdict,
          status: evaluation.status,
          confidencePct: evaluation.confidencePct,
          summaryIt: evaluation.summaryIt,
          checks: evaluation.checks,
          verifiedAtIso: new Date().toISOString(),
        };

        res.setHeader('Cache-Control', 'no-store');
        res.status(200).json(response);
      } catch (err) {
        if (err instanceof VerifyHttpError) {
          res.status(err.statusCode).json({ error: err.message });
          return;
        }
        console.error('[bot-access/verify-screenshot] Error:', err);
        res.status(502).json({
          error:
            'Errore durante la verifica automatica dello screenshot con il Bot AI. Riprova tra qualche istante.',
        });
      }
    }
  );
}
