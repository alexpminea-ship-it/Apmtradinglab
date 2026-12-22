import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  RotateCcw,
  ShieldCheck,
  Square,
  CheckSquare,
  AlertTriangle,
} from 'lucide-react';
import type { AppLanguage } from '../types/trading';
import { awardMilestoneCredits } from '../services/referralService';
import { emitDataSync, subscribeDataSync, SYNC_KEYS } from '../utils/dataSyncBus';

export interface PreTradeCheckItem {
  id: string;
  category: 'Strategia' | 'Rischio' | 'Macro' | 'Psicologia';
  label: string;
  detail: string;
}

export const PRE_TRADE_CHECKLIST_ITEMS: PreTradeCheckItem[] = [
  {
    id: 'chk-trend',
    category: 'Strategia',
    label: '1. Contesto e Trend Multi-Timeframe',
    detail: 'Verificato il trend primario su grafico H4/Daily. L’operazione è rigorosamente a favore del flusso dominante o su netto rifiuto strutturale.',
  },
  {
    id: 'chk-livello',
    category: 'Strategia',
    label: '2. Livello Istituzionale Chiave',
    detail: 'Il prezzo si trova su un supporto/resistenza orizzontale provato, ex-resistenza ritestata o zona di sweep di liquidità evidente.',
  },
  {
    id: 'chk-confluenza',
    category: 'Strategia',
    label: '3. Confluenza Tecnica Minima 3 Fattori',
    detail: 'Presenza contemporanea di almeno 3 conferme indipendenti (es. livello strutturale + passaggio EMA 20/50 + candela di rifiuto/RSI non estremo).',
  },
  {
    id: 'chk-rischio',
    category: 'Rischio',
    label: '4. Rischio Massimo Rigorosamente ≤ 1%',
    detail: 'La taglia in lotti è stata calcolata matematicamente prima di cliccare. Se lo Stop Loss viene colpito, la perdita è limitata al massimo all’1% del capitale.',
  },
  {
    id: 'chk-rr',
    category: 'Rischio',
    label: '5. Rapporto Rischio/Rendimento (R:R) ≥ 1:2',
    detail: 'Il Take Profit strutturale offre almeno il doppio dei pip o dei dollari rischiati rispetto allo Stop Loss, garantendo aspettativa matematica positiva.',
  },
  {
    id: 'chk-macro',
    category: 'Macro',
    label: '6. Controllo Calendario Economico',
    detail: 'Verificato il calendario: nessun dato macro ad alto impatto (CPI, NFP, decisioni tassi Fed/BCE) previsto nei prossimi 15-30 minuti per evitare allargamenti di spread e slippage.',
  },
  {
    id: 'chk-mente',
    category: 'Psicologia',
    label: '7. Stato Emotivo Neutro e Disciplinato',
    detail: 'Nessuna fretta di operare, nessun tentativo di vendicarsi di uno Stop Loss recente (no revenge trading), nessun superamento del limite massimo di 2 trade giornalieri.',
  },
];

interface PreTradeChecklistProps {
  lang?: AppLanguage;
  userUid?: string | null;
  userDisplayName?: string | null;
  userEmail?: string | null;
  onOpenJournal?: () => void;
  onOpenCalculator?: () => void;
}

export const PreTradeChecklist: React.FC<PreTradeChecklistProps> = ({
  userUid = null,
  userDisplayName = null,
  userEmail = null,
  onOpenJournal,
  onOpenCalculator,
}) => {
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('apm_pretrade_checklist_v1');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const [copiedToast, setCopiedToast] = useState(false);

  const toggleItem = (id: string) => {
    setCheckedIds((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(SYNC_KEYS.pretradeChecklist, JSON.stringify(next));
        emitDataSync(SYNC_KEYS.pretradeChecklist);
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleReset = () => {
    setCheckedIds({});
    try {
      localStorage.removeItem(SYNC_KEYS.pretradeChecklist);
      emitDataSync(SYNC_KEYS.pretradeChecklist);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    return subscribeDataSync([SYNC_KEYS.pretradeChecklist], () => {
      try {
        const saved = localStorage.getItem(SYNC_KEYS.pretradeChecklist);
        setCheckedIds(saved ? JSON.parse(saved) : {});
      } catch {
        setCheckedIds({});
      }
    });
  }, []);

  const completedCount = PRE_TRADE_CHECKLIST_ITEMS.filter((i) => checkedIds[i.id]).length;
  const isAllComplete = completedCount === PRE_TRADE_CHECKLIST_ITEMS.length;
  const completionPct = Math.round((completedCount / PRE_TRADE_CHECKLIST_ITEMS.length) * 100);
  const milestoneSentRef = useRef(false);

  useEffect(() => {
    if (!isAllComplete || !userUid || milestoneSentRef.current) return;
    milestoneSentRef.current = true;
    void awardMilestoneCredits({
      uid: userUid,
      displayName: userDisplayName,
      email: userEmail,
      milestone: 'checklist',
    }).catch(() => {});
  }, [isAllComplete, userUid, userDisplayName, userEmail]);

  const handleCopyText = async () => {
    const text = [
      '=== APM TRADING LAB — CHECKLIST PRE-OPERAZIONE ===',
      `Data/Ora: ${new Date().toLocaleString('it-IT')}`,
      `Stato Disciplina: ${completedCount}/${PRE_TRADE_CHECKLIST_ITEMS.length} controlli superati (${completionPct}%)`,
      '',
      ...PRE_TRADE_CHECKLIST_ITEMS.map((item) =>
        `[${checkedIds[item.id] ? 'X' : ' '}] ${item.label}: ${item.detail}`
      ),
      '',
      isAllComplete
        ? 'ESITO: Setup validato secondo le regole di gestione del rischio.'
        : 'ATTENZIONE: Uno o più controlli non superati. Non forzare l’ingresso a mercato!',
    ].join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopiedToast(true);
      setTimeout(() => setCopiedToast(false), 2500);
    } catch {
      // ignore
    }
  };

  const handleDownloadText = () => {
    const text = [
      '=== APM TRADING LAB — CHECKLIST PRE-OPERAZIONE ===',
      `Data/Ora: ${new Date().toLocaleString('it-IT')}`,
      `Stato Disciplina: ${completedCount}/${PRE_TRADE_CHECKLIST_ITEMS.length} controlli superati (${completionPct}%)`,
      '',
      ...PRE_TRADE_CHECKLIST_ITEMS.map((item) =>
        `[${checkedIds[item.id] ? 'X' : ' '}] ${item.label}\n    ${item.detail}`
      ),
      '',
      '=== FINE CHECKLIST ===',
    ].join('\n');

    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `APM_Checklist_PreTrade_${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header Card with Progress */}
      <div className="obsidian-panel rounded-2xl p-5 sm:p-6 border border-[#59F6DB]/35 bg-gradient-to-r from-[#59F6DB]/10 via-[#080E1B] to-[#080E1B]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#59F6DB]">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Protocollo di Sicurezza Pre-Esecuzione</span>
            </div>
            <h3 className="text-lg sm:text-xl font-bold text-[#F1F6FF]">
              Checklist Pre-Operazione & Filtro di Disciplina
            </h3>
            <p className="text-xs sm:text-sm text-[#A3B4CD] max-w-2xl leading-relaxed">
              Prima di inviare qualsiasi ordine, spunta tutti e 7 i punti di controllo. Se anche solo un punto fallisce, la posizione non rispetta il piano: rimani a mani ferme.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="px-4 py-3 rounded-xl bg-[#060A14] border border-[#59F6DB]/30 text-center min-w-[110px]">
              <span className="text-[11px] text-[#A3B4CD] block font-mono">Punti Convalidati</span>
              <span
                className={`text-2xl font-black font-mono tabular-nums ${
                  isAllComplete ? 'text-[#22C55E]' : completedCount >= 5 ? 'text-[#59F6DB]' : 'text-[#EF4444]'
                }`}
              >
                {completedCount} / {PRE_TRADE_CHECKLIST_ITEMS.length}
              </span>
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-4 pt-4 border-t border-[#59F6DB]/15">
          <div className="flex items-center justify-between text-xs mb-1.5 font-medium">
            <span className="text-[#A3B4CD]">Aderenza al Piano Operativo:</span>
            <span
              className={
                isAllComplete ? 'text-[#22C55E] font-bold' : 'text-[#59F6DB] font-semibold'
              }
            >
              {completionPct}% {isAllComplete ? '· PRONTO PER LA DEMO' : '· INCOMPLETO'}
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-[#060A14] overflow-hidden border border-[#59F6DB]/20">
            <div
              className={`h-full transition-all duration-300 ${
                isAllComplete
                  ? 'bg-gradient-to-r from-[#59F6DB] to-[#22C55E]'
                  : 'bg-gradient-to-r from-[#EF4444] via-[#59F6DB] to-[#59F6DB]'
              }`}
              style={{ width: `${completionPct}%` }}
            />
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyText}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#060A14] border border-[#59F6DB]/30 text-xs font-semibold text-[#59F6DB] hover:bg-[#59F6DB]/15 transition-all inline-flex items-center gap-2"
            >
              <Copy className="h-4 w-4" aria-hidden="true" />
              <span>{copiedToast ? 'Checklist Copiata!' : 'Copia per il Journal'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadText}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#060A14] border border-[#59F6DB]/30 text-xs font-semibold text-[#F1F6FF] hover:bg-[#59F6DB]/15 transition-all inline-flex items-center gap-2"
            >
              <Download className="h-4 w-4 text-[#59F6DB]" aria-hidden="true" />
              <span>Scarica .TXT</span>
            </button>

            {onOpenCalculator && (
              <button
                type="button"
                onClick={onOpenCalculator}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#060A14] border border-[#59F6DB]/30 text-xs font-semibold text-[#A3B4CD] hover:text-[#F1F6FF] transition-all"
              >
                Apri Calcolatore Lotti
              </button>
            )}

            {onOpenJournal && (
              <button
                type="button"
                onClick={onOpenJournal}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#060A14] border border-[#59F6DB]/30 text-xs font-semibold text-[#A3B4CD] hover:text-[#F1F6FF] transition-all"
              >
                Vai al Trading Journal
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleReset}
            className="min-h-[40px] px-3 py-2 rounded-xl text-xs text-[#8EA2BF] hover:text-[#EF4444] transition-colors inline-flex items-center gap-1.5 ml-auto"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Azzera Spunte</span>
          </button>
        </div>
      </div>

      {/* Checklist Items Grid */}
      <div className="space-y-3">
        {PRE_TRADE_CHECKLIST_ITEMS.map((item) => {
          const checked = Boolean(checkedIds[item.id]);
          return (
            <div
              key={item.id}
              onClick={() => toggleItem(item.id)}
              className={`rounded-2xl p-4 sm:p-5 border transition-all cursor-pointer flex items-start gap-4 select-none ${
                checked
                  ? 'bg-[#0A0D0E]/90 border-[#22C55E]/40 shadow-sm'
                  : 'obsidian-panel border-[#59F6DB]/20 hover:border-[#59F6DB]/45'
              }`}
            >
              <div className="shrink-0 mt-0.5">
                {checked ? (
                  <CheckSquare className="h-5 w-5 text-[#22C55E]" aria-hidden="true" />
                ) : (
                  <Square className="h-5 w-5 text-[#8EA2BF]" aria-hidden="true" />
                )}
              </div>

              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h4
                    className={`text-sm font-bold ${
                      checked ? 'text-[#22C55E]' : 'text-[#F1F6FF]'
                    }`}
                  >
                    {item.label}
                  </h4>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-[#060A14] border border-[#59F6DB]/20 text-[#59F6DB] uppercase">
                    {item.category}
                  </span>
                </div>
                <p className="text-xs text-[#A3B4CD] leading-relaxed">{item.detail}</p>
              </div>
            </div>
          );
        })}
      </div>

      {!isAllComplete && (
        <div className="rounded-xl p-4 bg-[#EF4444]/10 border border-[#EF4444]/30 text-xs text-[#FF8AA3] flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-[#EF4444] shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">
            <strong>Disciplina del Capitale:</strong> Non aprire l’operazione se tutti i punti non sono verdi. L’aspettativa matematica positiva si manifesta solo quando si eliminano le operazioni non pianificate.
          </p>
        </div>
      )}
    </div>
  );
};
