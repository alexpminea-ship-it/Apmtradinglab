import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  Timestamp,
} from 'firebase/firestore';
import { db } from '../firebase';
import { BOT_MIN_DEPOSIT_EUR, OFFICIAL_BROKER_AFFILIATE_URL } from '../data/marketData';
import type {
  BotAccessRequestRecord,
  BotAccessStatus,
  BotScreenshotVerificationResponse,
  BotVerificationChecks,
  BotVerificationVerdict,
} from '../types/trading';

const COLLECTION = 'bot_access_requests';
export const FP_MARKETS_AFFILIATE_CODE = 'MTQ3MTI3NA==';
export const FP_MARKETS_BROKER_NAME = 'PU Prime';

function toIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return new Date(0).toISOString();
}

function mapDocToRecord(id: string, raw: Record<string, unknown>): BotAccessRequestRecord {
  const checksRaw = (raw.botChecks ?? {}) as Record<string, unknown>;
  const botChecks: BotVerificationChecks = {
    brokerDetected: Boolean(checksRaw.brokerDetected),
    accountOpened: Boolean(checksRaw.accountOpened),
    depositConfirmed: Boolean(checksRaw.depositConfirmed),
    detectedAmount: Number(checksRaw.detectedAmount ?? 0),
    detectedCurrency: String(checksRaw.detectedCurrency ?? 'EUR'),
    detectedAccountRef: String(checksRaw.detectedAccountRef ?? ''),
    isLikelyFakeOrUnrelated: Boolean(checksRaw.isLikelyFakeOrUnrelated),
  };

  return {
    uid: String(raw.uid ?? id),
    displayName: String(raw.displayName ?? 'Trader'),
    email: String(raw.email ?? ''),
    brokerName: String(raw.brokerName ?? FP_MARKETS_BROKER_NAME),
    affiliateCode: String(raw.affiliateCode ?? FP_MARKETS_AFFILIATE_CODE),
    brokerAccountId: String(raw.brokerAccountId ?? ''),
    declaredDepositEur: Number(raw.declaredDepositEur ?? BOT_MIN_DEPOSIT_EUR),
    screenshotThumb:
      typeof raw.screenshotThumb === 'string' && raw.screenshotThumb.length > 0
        ? raw.screenshotThumb
        : undefined,
    botVerdict: (raw.botVerdict as BotVerificationVerdict) ?? 'NEEDS_REVIEW',
    botConfidencePct: Number(raw.botConfidencePct ?? 0),
    botSummary: String(raw.botSummary ?? ''),
    botChecks,
    status: (raw.status as BotAccessStatus) ?? 'pending_review',
    reviewedBy: String(raw.reviewedBy ?? ''),
    createdAtIso: toIso(raw.createdAt),
    updatedAtIso: toIso(raw.updatedAt),
  };
}

/**
 * Prepares two resized versions of a broker screenshot purely on the client:
 * 1) A crisp JPEG/PNG (max 1400px) sent to the server AI verification bot
 * 2) A tiny JPEG thumbnail (<= 55 KB) saved in Firestore for Owner review
 */
export async function prepareBrokerScreenshotFiles(file: File): Promise<{
  analysisBase64: string;
  analysisMimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  thumbnailDataUrl: string;
}> {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    throw new Error('Carica uno screenshot in formato PNG, JPG o WebP.');
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('File troppo grande (massimo 12 MB).');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Impossibile leggere il file selezionato.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Immagine corrotta o non valida.'));
    el.src = dataUrl;
  });

  const renderScaled = (maxDim: number, quality: number): string => {
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas non disponibile nel browser.');
    ctx.fillStyle = '#0A0C10';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/jpeg', quality);
  };

  const analysisDataUrl = renderScaled(1400, 0.86);
  const analysisBase64 = analysisDataUrl.replace(/^data:image\/jpeg;base64,/, '');

  let thumbnailDataUrl = renderScaled(420, 0.62);
  if (thumbnailDataUrl.length > 58000) {
    thumbnailDataUrl = renderScaled(300, 0.5);
  }
  if (thumbnailDataUrl.length > 58000) {
    thumbnailDataUrl = '';
  }

  return {
    analysisBase64,
    analysisMimeType: 'image/jpeg',
    thumbnailDataUrl,
  };
}

export async function verifyBrokerScreenshotWithBot(
  user: User,
  payload: {
    imageBase64: string;
    mimeType: string;
    brokerAccountId: string;
    declaredDepositEur: number;
  }
): Promise<BotScreenshotVerificationResponse> {
  const idToken = await user.getIdToken();
  const res = await fetch('/api/bot-access/verify-screenshot', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(payload),
  });

  const body = (await res.json().catch(() => ({}))) as Partial<
    BotScreenshotVerificationResponse & { error?: string }
  >;

  if (!res.ok) {
    throw new Error(
      body.error || 'Verifica automatica dello screenshot non riuscita. Riprova tra poco.'
    );
  }

  return body as BotScreenshotVerificationResponse;
}

export async function fetchMyBotAccessRequest(
  uid: string
): Promise<BotAccessRequestRecord | null> {
  const ref = doc(db, COLLECTION, uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  return mapDocToRecord(snap.id, snap.data() as Record<string, unknown>);
}

export async function saveMyBotAccessRequest(
  user: User,
  input: {
    displayName: string;
    brokerAccountId: string;
    declaredDepositEur: number;
    screenshotThumb: string;
    verification: BotScreenshotVerificationResponse;
  }
): Promise<BotAccessRequestRecord> {
  const ref = doc(db, COLLECTION, user.uid);
  const existingSnap = await getDoc(ref);

  const safeDisplayName = (input.displayName || user.displayName || 'Trader')
    .trim()
    .slice(0, 60);
  const cleanName = safeDisplayName.length >= 2 ? safeDisplayName : 'Trader APM';
  const email = (user.email ?? '').trim().toLowerCase();
  const cleanAccountId = (
    input.brokerAccountId ||
    input.verification.checks.detectedAccountRef ||
    ''
  )
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, '')
    .slice(0, 40);

  const basePayload: Record<string, unknown> = {
    uid: user.uid,
    displayName: cleanName,
    email,
    brokerName: FP_MARKETS_BROKER_NAME,
    affiliateCode: FP_MARKETS_AFFILIATE_CODE,
    brokerAccountId: cleanAccountId,
    declaredDepositEur: Math.max(0, Math.round(input.declaredDepositEur * 100) / 100),
    botVerdict: input.verification.verdict,
    botConfidencePct: Math.max(0, Math.min(100, Math.round(input.verification.confidencePct))),
    botSummary: input.verification.summaryIt.slice(0, 420),
    botChecks: {
      brokerDetected: Boolean(input.verification.checks.brokerDetected),
      accountOpened: Boolean(input.verification.checks.accountOpened),
      depositConfirmed: Boolean(input.verification.checks.depositConfirmed),
      detectedAmount: Math.max(0, Number(input.verification.checks.detectedAmount ?? 0)),
      detectedCurrency: (input.verification.checks.detectedCurrency || 'EUR').slice(0, 8),
      detectedAccountRef: (input.verification.checks.detectedAccountRef || '').slice(0, 40),
      isLikelyFakeOrUnrelated: Boolean(input.verification.checks.isLikelyFakeOrUnrelated),
    },
    status: input.verification.status,
    reviewedBy: '',
    updatedAt: serverTimestamp(),
  };

  if (input.screenshotThumb && input.screenshotThumb.length <= 65000) {
    basePayload.screenshotThumb = input.screenshotThumb;
  }

  if (existingSnap.exists()) {
    const existingData = existingSnap.data() as Record<string, unknown>;
    await setDoc(ref, {
      ...basePayload,
      createdAt: existingData.createdAt ?? serverTimestamp(),
    });
  } else {
    await setDoc(ref, {
      ...basePayload,
      createdAt: serverTimestamp(),
    });
  }

  const fresh = await getDoc(ref);
  return mapDocToRecord(fresh.id, (fresh.data() ?? basePayload) as Record<string, unknown>);
}

export async function fetchAllBotAccessRequests(
  maxItems = 100
): Promise<BotAccessRequestRecord[]> {
  const q = query(
    collection(db, COLLECTION),
    orderBy('updatedAt', 'desc'),
    limit(maxItems)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => mapDocToRecord(d.id, d.data() as Record<string, unknown>));
}

export async function reviewBotAccessRequest(
  targetUid: string,
  status: 'verified' | 'rejected',
  reviewerEmail: string
): Promise<void> {
  const ref = doc(db, COLLECTION, targetUid);
  await updateDoc(ref, {
    status,
    reviewedBy: reviewerEmail.trim().toLowerCase().slice(0, 160),
    updatedAt: serverTimestamp(),
  });
}

/**
 * Generates the ready-to-compile MetaTrader 5 Expert Advisor (.mq5) configured
 * for PU Prime accounts.
 */
export function buildVerifiedFpMarketsBotSource(params: {
  holderName: string;
  brokerAccountId?: string;
}): string {
  const safeHolder = params.holderName.replace(/[^\w\s.-]/g, '').trim() || 'APM Member';
  const safeAcc = (params.brokerAccountId || 'PU-VERIFIED').replace(/[^\w.-]/g, '').trim();
  const dateStamp = new Date().toISOString().slice(0, 10);

  return `//+------------------------------------------------------------------+
//|                                APM_Trading_Lab_PU_Prime_Bot.mq5   |
//|                    Copyright 2026, APM Trading Lab (Alex Minea)  |
//|                    Broker Partner Ufficiale: PU Prime (${FP_MARKETS_AFFILIATE_CODE}) |
//|                    Licenza Utente: ${safeHolder} (${safeAcc})
//|                    Generato il: ${dateStamp}
//+------------------------------------------------------------------+
#property copyright "APM Trading Lab — Alexandru P. Minea"
#property link      "${OFFICIAL_BROKER_AFFILIATE_URL}"
#property version   "2.10"
#property strict

#include <Trade/Trade.mqh>
CTrade trade;

//--- Parametri Operativi Principali (Ottimizzati per PU Prime Standard/Prime MT5)
input double   InpRiskPerTradePct    = 1.0;     // Rischio per operazione (% saldo)
input double   InpMaxDailyLossPct    = 4.0;     // Stop giornaliero di sicurezza (% saldo)
input int      InpMaxOpenPositions   = 2;       // Posizioni simultanee massime sul simbolo
input int      InpFastEmaPeriod      = 20;      // Media Mobile Esponenziale Veloce
input int      InpSlowEmaPeriod      = 50;      // Media Mobile Esponenziale Lenta
input int      InpRsiPeriod          = 14;      // Periodo RSI Filtro Momentum
input int      InpAtrPeriod          = 14;      // Periodo ATR per SL/TP dinamico
input double   InpAtrStopMult        = 1.6;     // Moltiplicatore ATR Stop Loss
input double   InpRewardRiskRatio    = 2.2;     // Rapporto Rischio / Rendimento target
input double   InpTrailingStartRR    = 1.0;     // Attiva Break-Even / Trailing a R:R
input int      InpMaxSpreadPoints    = 35;      // Spread massimo consentito (punti)
input int      InpSessionStartHour   = 8;       // Ora inizio sessione server (Londra)
input int      InpSessionEndHour     = 20;      // Ora fine sessione server (NY)
input long     InpMagicNumber        = 478575;  // Magic Number APM Trading Lab

int hFastEma = INVALID_HANDLE;
int hSlowEma = INVALID_HANDLE;
int hRsi     = INVALID_HANDLE;
int hAtr     = INVALID_HANDLE;

datetime lastBarTime      = 0;
double   dayStartEquity   = 0.0;
int      currentDayOfYear = -1;

//+------------------------------------------------------------------+
int OnInit()
  {
   trade.SetExpertMagicNumber(InpMagicNumber);
   trade.SetDeviationInPoints(15);

   hFastEma = iMA(_Symbol, _Period, InpFastEmaPeriod, 0, MODE_EMA, PRICE_CLOSE);
   hSlowEma = iMA(_Symbol, _Period, InpSlowEmaPeriod, 0, MODE_EMA, PRICE_CLOSE);
   hRsi     = iRSI(_Symbol, _Period, InpRsiPeriod, PRICE_CLOSE);
   hAtr     = iATR(_Symbol, _Period, InpAtrPeriod);

   if(hFastEma == INVALID_HANDLE || hSlowEma == INVALID_HANDLE ||
      hRsi == INVALID_HANDLE || hAtr == INVALID_HANDLE)
     {
      Print("APM Bot Error: impossibile inizializzare indicatori.");
      return(INIT_FAILED);
     }

   dayStartEquity = AccountInfoDouble(ACCOUNT_EQUITY);
   MqlDateTime dt;
   TimeToStruct(TimeCurrent(), dt);
   currentDayOfYear = dt.day_of_year;

   Print("APM Trading Lab Bot v2.10 avviato su ", _Symbol, " | Broker: ", AccountInfoString(ACCOUNT_COMPANY));
   return(INIT_SUCCEEDED);
  }

//+------------------------------------------------------------------+
void OnDeinit(const int reason)
  {
   if(hFastEma != INVALID_HANDLE) IndicatorRelease(hFastEma);
   if(hSlowEma != INVALID_HANDLE) IndicatorRelease(hSlowEma);
   if(hRsi != INVALID_HANDLE)     IndicatorRelease(hRsi);
   if(hAtr != INVALID_HANDLE)     IndicatorRelease(hAtr);
  }

//+------------------------------------------------------------------+
int CountBotPositions()
  {
   int count = 0;
   for(int i = PositionsTotal() - 1; i >= 0; i--)
     {
      if(PositionGetSymbol(i) == _Symbol &&
         PositionGetInteger(POSITION_MAGIC) == InpMagicNumber)
         count++;
     }
   return count;
  }

//+------------------------------------------------------------------+
double CalculatePositionLots(double slDistancePrice)
  {
   if(slDistancePrice <= 0.0) return 0.0;
   double balance   = AccountInfoDouble(ACCOUNT_BALANCE);
   double riskMoney = balance * (InpRiskPerTradePct / 100.0);

   double tickSize  = SymbolInfoDouble(_Symbol, SYMBOL_TRADE_TICK_SIZE);
   double tickValue = SymbolInfoDouble(_Symbol, SYMBOL_TRADE_TICK_VALUE);
   double minLot    = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN);
   double maxLot    = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MAX);
   double lotStep   = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_STEP);

   if(tickSize <= 0 || tickValue <= 0 || lotStep <= 0) return minLot;

   double lossPerLot = (slDistancePrice / tickSize) * tickValue;
   if(lossPerLot <= 0.0) return minLot;

   double rawLots = riskMoney / lossPerLot;
   double stepped = MathFloor(rawLots / lotStep) * lotStep;
   return MathMax(minLot, MathMin(maxLot, NormalizeDouble(stepped, 2)));
  }

//+------------------------------------------------------------------+
void ManageOpenPositions()
  {
   for(int i = PositionsTotal() - 1; i >= 0; i--)
     {
      if(PositionGetSymbol(i) != _Symbol) continue;
      if(PositionGetInteger(POSITION_MAGIC) != InpMagicNumber) continue;

      ulong  ticket = PositionGetInteger(POSITION_TICKET);
      long   type   = PositionGetInteger(POSITION_TYPE);
      double openP  = PositionGetDouble(POSITION_PRICE_OPEN);
      double sl     = PositionGetDouble(POSITION_SL);
      double tp     = PositionGetDouble(POSITION_TP);
      double bid    = SymbolInfoDouble(_Symbol, SYMBOL_BID);
      double ask    = SymbolInfoDouble(_Symbol, SYMBOL_ASK);

      if(sl <= 0.0) continue;
      double riskDist = MathAbs(openP - sl);
      if(riskDist <= 0.0) continue;

      if(type == POSITION_TYPE_BUY && bid >= openP + riskDist * InpTrailingStartRR && sl < openP)
        {
         double newSl = NormalizeDouble(openP + _Point * 2, _Digits);
         trade.PositionModify(ticket, newSl, tp);
        }
      else if(type == POSITION_TYPE_SELL && ask <= openP - riskDist * InpTrailingStartRR && sl > openP)
        {
         double newSl = NormalizeDouble(openP - _Point * 2, _Digits);
         trade.PositionModify(ticket, newSl, tp);
        }
     }
  }

//+------------------------------------------------------------------+
void OnTick()
  {
   MqlDateTime nowStruct;
   TimeToStruct(TimeCurrent(), nowStruct);

   if(nowStruct.day_of_year != currentDayOfYear)
     {
      currentDayOfYear = nowStruct.day_of_year;
      dayStartEquity   = AccountInfoDouble(ACCOUNT_EQUITY);
     }

   ManageOpenPositions();

   // Controllo Drawdown Giornaliero
   double equity = AccountInfoDouble(ACCOUNT_EQUITY);
   if(dayStartEquity > 0.0)
     {
      double ddPct = ((dayStartEquity - equity) / dayStartEquity) * 100.0;
      if(ddPct >= InpMaxDailyLossPct) return;
     }

   // Controllo Finestra Sessione e Spread
   if(nowStruct.hour < InpSessionStartHour || nowStruct.hour >= InpSessionEndHour) return;
   long spreadPts = SymbolInfoInteger(_Symbol, SYMBOL_SPREAD);
   if(spreadPts > InpMaxSpreadPoints) return;

   // Esegui analisi solo a chiusura candela
   datetime barTime = iTime(_Symbol, _Period, 0);
   if(barTime == lastBarTime) return;
   lastBarTime = barTime;

   if(CountBotPositions() >= InpMaxOpenPositions) return;

   double fast[], slow[], rsi[], atr[];
   ArraySetAsSeries(fast, true);
   ArraySetAsSeries(slow, true);
   ArraySetAsSeries(rsi, true);
   ArraySetAsSeries(atr, true);

   if(CopyBuffer(hFastEma, 0, 1, 3, fast) < 3) return;
   if(CopyBuffer(hSlowEma, 0, 1, 3, slow) < 3) return;
   if(CopyBuffer(hRsi, 0, 1, 3, rsi) < 3) return;
   if(CopyBuffer(hAtr, 0, 1, 2, atr) < 2) return;

   double close1 = iClose(_Symbol, _Period, 1);
   double open1  = iOpen(_Symbol, _Period, 1);
   double slDist = atr[0] * InpAtrStopMult;
   if(slDist <= 0.0) return;

   double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
   double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);

   // Setup Rialzista: trend EMA20 > EMA50 + pullback & ripartenza + RSI sano (48-68)
   bool buySignal = (fast[0] > slow[0]) &&
                    (close1 > fast[0]) &&
                    (close1 > open1) &&
                    (rsi[0] >= 48.0 && rsi[0] <= 68.0) &&
                    (rsi[0] > rsi[1]);

   // Setup Ribassista: trend EMA20 < EMA50 + pullback & ripartenza + RSI sano (32-52)
   bool sellSignal = (fast[0] < slow[0]) &&
                     (close1 < fast[0]) &&
                     (close1 < open1) &&
                     (rsi[0] >= 32.0 && rsi[0] <= 52.0) &&
                     (rsi[0] < rsi[1]);

   double lots = CalculatePositionLots(slDist);
   if(lots <= 0.0) return;

   if(buySignal)
     {
      double sl = NormalizeDouble(ask - slDist, _Digits);
      double tp = NormalizeDouble(ask + slDist * InpRewardRiskRatio, _Digits);
      trade.Buy(lots, _Symbol, ask, sl, tp, "APM_FP_BUY");
     }
   else if(sellSignal)
     {
      double sl = NormalizeDouble(bid + slDist, _Digits);
      double tp = NormalizeDouble(bid - slDist * InpRewardRiskRatio, _Digits);
      trade.Sell(lots, _Symbol, bid, sl, tp, "APM_FP_SELL");
     }
  }
//+------------------------------------------------------------------+
`;
}

export function triggerVerifiedBotDownload(params: {
  holderName: string;
  brokerAccountId?: string;
}): void {
  const source = buildVerifiedFpMarketsBotSource(params);
  const blob = new Blob([source], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', 'APM_Trading_Lab_FP_Trading_Bot.mq5');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
