import React, { useEffect, useRef, useState } from 'react';
import { Calendar, Filter, Globe } from 'lucide-react';
import type { AppLanguage } from '../types/trading';
import {
  ECONOMIC_EVENTS_EN,
  ECONOMIC_EVENTS_IT,
} from '../data/economicCalendarData';

interface EconomicCalendarHubProps {
  lang: AppLanguage;
}

export const EconomicCalendarHub: React.FC<EconomicCalendarHubProps> = ({ lang }) => {
  const [sourceMode, setSourceMode] = useState<'live' | 'didattico'>('live');
  const [impactFilter, setImpactFilter] = useState<'All' | 'High' | 'Medium'>('All');
  const tvCalRef = useRef<HTMLDivElement | null>(null);
  const events = lang === 'en' ? ECONOMIC_EVENTS_EN : ECONOMIC_EVENTS_IT;

  const filtered = events.filter((ev) => {
    if (impactFilter === 'All') return true;
    return ev.impact === impactFilter;
  });

  useEffect(() => {
    if (sourceMode !== 'live' || !tvCalRef.current) return;
    const container = tvCalRef.current;
    container.innerHTML = '';

    const wrapper = document.createElement('div');
    wrapper.className = 'tradingview-widget-container w-full';
    const widgetDiv = document.createElement('div');
    widgetDiv.className = 'tradingview-widget-container__widget w-full';
    wrapper.appendChild(widgetDiv);

    const script = document.createElement('script');
    script.src = 'https://s3.tradingview.com/external-embedding/embed-widget-events.js';
    script.type = 'text/javascript';
    script.async = true;
    script.text = JSON.stringify({
      colorTheme: 'dark',
      isTransparent: false,
      width: '100%',
      height: '460',
      locale: lang === 'en' ? 'en' : lang === 'es' ? 'es' : 'it',
      importanceFilter: '-1,0,1',
      countryFilter: 'us,eu,gb,jp,ch,ca,au',
    });
    wrapper.appendChild(script);
    container.appendChild(wrapper);

    return () => {
      container.innerHTML = '';
    };
  }, [sourceMode, lang]);

  return (
    <div className="obsidian-panel rounded-2xl p-4 sm:p-5 space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-4 border-b border-[#59F6DB]/15">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-[#59F6DB]/15 border border-[#59F6DB]/30 text-[#59F6DB] shrink-0">
            <Calendar className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#F1F6FF]">
              {sourceMode === 'live'
                ? lang === 'en'
                  ? 'Economic Calendar (Real Feed · TradingView)'
                  : lang === 'es'
                    ? 'Calendario Económico (Feed Real · TradingView)'
                    : 'Calendario Economico Reale (Fonte: TradingView)'
                : lang === 'en'
                  ? 'Macro Study Guide (Static Educational Examples)'
                  : lang === 'es'
                    ? 'Guía Macro Didáctica (Ejemplos Estáticos)'
                    : 'Guida Eventi Macro (Simulazione Didattica · Non Live)'}
            </h3>
            <p className="text-xs text-[#8EA2BF] mt-0.5">
              {sourceMode === 'live'
                ? lang === 'en'
                  ? 'Official TradingView economic releases widget · Real schedule with provider delay/timezone · Educational use only.'
                  : 'Widget ufficiale TradingView con rilasci macroeconomici reali · Orari e ritardo secondo fornitore · Solo uso didattico.'
                : lang === 'en'
                  ? 'Static recurring high-impact macro examples for learning how CPI, NFP, and central bank rates affect volatility (not live numbers).'
                  : 'Schede didattiche statiche sugli eventi macro ricorrenti (CPI, NFP, tassi Fed/BCE): NON sono dati in tempo reale.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-[#060A14] p-0.5 border border-[#59F6DB]/25">
            <button
              type="button"
              onClick={() => setSourceMode('live')}
              className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
                sourceMode === 'live'
                  ? 'gold-metallic-btn text-[#060A14]'
                  : 'text-[#8EA2BF] hover:text-[#F1F6FF]'
              }`}
            >
              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === 'en' ? 'Real Feed (TV)' : 'Feed Reale (TV)'}</span>
            </button>
            <button
              type="button"
              onClick={() => setSourceMode('didattico')}
              className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                sourceMode === 'didattico'
                  ? 'gold-metallic-btn text-[#060A14]'
                  : 'text-[#8EA2BF] hover:text-[#F1F6FF]'
              }`}
            >
              <span>{lang === 'en' ? 'Study Guide' : 'Guida Didattica'}</span>
            </button>
          </div>

          {sourceMode === 'didattico' && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#8EA2BF] flex items-center gap-1">
                <Filter className="h-3.5 w-3.5 text-[#59F6DB]" />
                <span>{lang === 'en' ? 'Impact:' : 'Impatto:'}</span>
              </span>
              <div className="inline-flex rounded-xl bg-[#060A14] p-0.5 border border-[#59F6DB]/25">
                {(['All', 'High', 'Medium'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setImpactFilter(f)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                      impactFilter === f
                        ? 'gold-metallic-btn text-[#060A14]'
                        : 'text-[#8EA2BF] hover:text-[#F1F6FF]'
                    }`}
                  >
                    {f === 'All' ? (lang === 'en' ? 'All' : 'Tutti') : f}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {sourceMode === 'live' ? (
        <div className="space-y-2">
          <div
            ref={tvCalRef}
            className="w-full min-h-[460px] rounded-xl overflow-hidden bg-[#060A14] border border-[#59F6DB]/15"
          />
          <p className="text-[11px] font-mono text-[#8EA2BF]">
            Fonte: TradingView Economic Calendar · Aggiornamento esterno secondo fornitore · Regola operativa consigliata: evita nuovi ingressi 15 min prima/dopo eventi ad alto impatto (3 tori / rosso).
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="px-3.5 py-2 rounded-xl bg-[#59F6DB]/10 border border-[#59F6DB]/30 text-[11px] text-[#59F6DB]">
            SIMULAZIONE DIDATTICA · Questi valori sono esempi ricorrenti di studio (non feed in tempo reale). Seleziona "Feed Reale (TV)" per gli orari reali ufficiali.
          </div>
          {filtered.map((ev) => (
            <div
              key={ev.id}
              className="p-4 rounded-xl bg-[#060A14]/80 border border-[#59F6DB]/15 flex flex-col md:flex-row md:items-center md:justify-between gap-4 transition-all hover:border-[#59F6DB]/40"
            >
              <div className="flex items-start gap-3.5">
                <div className="px-3 py-2 rounded-xl bg-[#0C0D12] border border-[#59F6DB]/30 text-center shrink-0 font-mono">
                  <div className="text-xs font-bold text-[#59F6DB]">{ev.time}</div>
                  <div className="text-[10px] text-[#8EA2BF] uppercase">{ev.currency}</div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                      ev.impact === 'High' ? 'bg-[#EF4444]/20 text-[#FF8AA3] border border-[#EF4444]/30' : 'bg-[#F59E0B]/20 text-[#FBBF24] border border-[#F59E0B]/30'
                    }`}>
                      {ev.impact === 'High' ? (lang === 'en' ? 'High Impact' : 'Impatto Alto') : (lang === 'en' ? 'Medium Impact' : 'Impatto Medio')}
                    </span>
                    <h4 className="text-xs font-bold text-[#F1F6FF]">{ev.event}</h4>
                  </div>
                  <p className="text-[11px] text-[#8EA2BF] italic">{ev.sentimentEffect}</p>
                </div>
              </div>

              <div className="flex items-center gap-4 shrink-0 text-xs font-mono">
                <div className="px-3 py-1.5 rounded-lg bg-black/40 border border-white/[0.04] text-center">
                  <div className="text-[10px] text-[#8EA2BF] uppercase">{lang === 'en' ? 'Example Forecast' : 'Esempio Prev.'}</div>
                  <div className="font-bold text-[#F1F6FF]">{ev.forecast}</div>
                </div>
                <div className="px-3 py-1.5 rounded-lg bg-black/40 border border-white/[0.04] text-center">
                  <div className="text-[10px] text-[#8EA2BF] uppercase">{lang === 'en' ? 'Example Prev.' : 'Esempio Prec.'}</div>
                  <div className="font-bold text-[#8EA2BF]">{ev.previous}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
