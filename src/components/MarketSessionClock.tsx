import React, { useEffect, useState } from 'react';
import { Clock, Globe2 } from 'lucide-react';
import type { AppLanguage } from '../types/trading';

interface MarketSessionClockProps {
  lang: AppLanguage;
  compact?: boolean;
}

interface TradingSessionInfo {
  id: 'sydney' | 'tokyo' | 'london' | 'newyork';
  name: string;
  openUtcHour: number;
  closeUtcHour: number;
  focus: string;
}

const SESSIONS: TradingSessionInfo[] = [
  { id: 'sydney', name: 'Sydney', openUtcHour: 22, closeUtcHour: 7, focus: 'AUD / NZD' },
  { id: 'tokyo', name: 'Tokyo', openUtcHour: 0, closeUtcHour: 9, focus: 'JPY / XAU' },
  { id: 'london', name: 'Londra', openUtcHour: 8, closeUtcHour: 17, focus: 'EUR / GBP / XAU' },
  { id: 'newyork', name: 'New York', openUtcHour: 13, closeUtcHour: 22, focus: 'USD / XAU / Indici' },
];

function isSessionOpenUtc(session: TradingSessionInfo, utcHourFloat: number, isWeekendClosed: boolean): boolean {
  if (isWeekendClosed) return false;
  if (session.openUtcHour < session.closeUtcHour) {
    return utcHourFloat >= session.openUtcHour && utcHourFloat < session.closeUtcHour;
  }
  return utcHourFloat >= session.openUtcHour || utcHourFloat < session.closeUtcHour;
}

function isForexWeekendClosed(now: Date): boolean {
  const day = now.getUTCDay(); // 0 = Sun, 5 = Fri, 6 = Sat
  const h = now.getUTCHours();
  if (day === 6) return true;
  if (day === 5 && h >= 22) return true;
  if (day === 0 && h < 22) return true;
  return false;
}

function formatHoursMinutesRemaining(hoursLeft: number): string {
  const totalMin = Math.max(1, Math.round(hoursLeft * 60));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h <= 0) return `${m}m`;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

export const MarketSessionClock: React.FC<MarketSessionClockProps> = ({
  lang,
  compact = false,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const isEn = lang === 'en';
  const isEs = lang === 'es';
  const utcHourFloat = now.getUTCHours() + now.getUTCMinutes() / 60;
  const weekendClosed = isForexWeekendClosed(now);

  const states = SESSIONS.map((s) => {
    const open = isSessionOpenUtc(s, utcHourFloat, weekendClosed);
    let hoursToTransition = 0;
    if (!weekendClosed) {
      if (open) {
        hoursToTransition =
          s.closeUtcHour > utcHourFloat
            ? s.closeUtcHour - utcHourFloat
            : 24 - utcHourFloat + s.closeUtcHour;
      } else {
        hoursToTransition =
          s.openUtcHour > utcHourFloat
            ? s.openUtcHour - utcHourFloat
            : 24 - utcHourFloat + s.openUtcHour;
      }
    }
    return { ...s, open, hoursToTransition };
  });

  const londonOpen = states.find((s) => s.id === 'london')?.open ?? false;
  const nyOpen = states.find((s) => s.id === 'newyork')?.open ?? false;
  const isLondonNyOverlap = londonOpen && nyOpen;

  const utcClock = now.toISOString().slice(11, 16);
  const romeClock = now.toLocaleTimeString('it-IT', {
    timeZone: 'Europe/Rome',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div
      aria-label={isEn ? 'Global Market Sessions' : 'Sessioni di Mercato Globali'}
      className="obsidian-panel rounded-xl overflow-hidden"
    >
      <div className="px-4 py-2.5 border-b border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <Globe2 className="h-3.5 w-3.5 text-[#59F6DB] shrink-0" aria-hidden="true" />
          <span className="font-semibold text-[#F1F6FF] whitespace-nowrap">
            {isEn
              ? 'FX & Gold Liquidity Sessions'
              : isEs
                ? 'Sesiones de Liquidez FX y Oro'
                : 'Sessioni di Liquidità Forex & Oro'}
          </span>
          {weekendClosed ? (
            <span className="text-[11px] font-mono text-[#FCD34D]">
              · {isEn ? 'FX/Metals Weekend Close (Crypto 24/7)' : 'Weekend FX/Metalli Chiuso (Crypto 24/7)'}
            </span>
          ) : isLondonNyOverlap ? (
            <span className="text-[11px] font-mono font-semibold text-[#4ADE80]">
              · {isEn ? 'London–NY Peak Overlap' : 'Overlap Londra–NY (Massima Liquidità)'}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-[#A3B4CD] shrink-0">
          <Clock className="h-3 w-3 text-[#59F6DB]" aria-hidden="true" />
          <span>{romeClock} IT</span>
          <span className="text-white/20">·</span>
          <span>{utcClock} UTC</span>
        </div>
      </div>

      <div
        className={`grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-white/[0.06] ${
          compact ? 'text-[11px]' : 'text-xs'
        }`}
      >
        {states.map((s) => (
          <div key={s.id} className="px-4 py-2.5 flex flex-col gap-0.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#F1F6FF]">{s.name}</span>
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    s.open ? 'bg-[#4ADE80]' : 'bg-[#6B6A65]'
                  }`}
                />
                <span className={s.open ? 'text-[#4ADE80]' : 'text-[#A3B4CD]'}>
                  {s.open
                    ? isEn
                      ? 'OPEN'
                      : isEs
                        ? 'ABIERTA'
                        : 'APERTA'
                    : isEn
                      ? 'CLOSED'
                      : isEs
                        ? 'CERRADA'
                        : 'CHIUSA'}
                </span>
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-[10px] font-mono tabular-nums text-[#A3B4CD]">
              <span className="truncate">{s.focus}</span>
              {!weekendClosed && (
                <span className="shrink-0">
                  {s.open
                    ? `${isEn ? 'Closes' : 'Chiude'} ${formatHoursMinutesRemaining(s.hoursToTransition)}`
                    : `${isEn ? 'Opens' : 'Apre'} ${formatHoursMinutesRemaining(s.hoursToTransition)}`}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
