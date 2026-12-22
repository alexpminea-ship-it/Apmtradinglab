import React, { useState } from 'react';
import {
  Activity,
  ArrowRight,
  Bot,
  Cable,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Globe,
  HelpCircle,
  Layers,
  ShieldCheck,
  Terminal,
  Zap,
} from 'lucide-react';
import type { AppLanguage } from '../types/trading';
import {
  TRADING_MODE_ORDER,
  TRADING_MODE_PROFILES,
} from '../utils/ownerBotEngine';

interface OwnerBotArchitectureGuideProps {
  lang: AppLanguage;
}

type GuideDetailTab = 'site_engine' | 'mt5_ea' | 'mt5_bridge';

interface SimpleComparisonRow {
  question: string;
  siteBot: string;
  mt5Ea: string;
  mt5Bridge: string;
}

const SIMPLE_COMPARISON_ROWS: SimpleComparisonRow[] = [
  {
    question: 'Dove vive e lavora?',
    siteBot: 'Dentro la pagina del sito aperta sul tuo schermo.',
    mt5Ea: 'Dentro il programma MetaTrader 5 sul computer (lavora anche a sito chiuso).',
    mt5Bridge: 'Il sito pensa, il ponte porta il messaggio, MetaTrader 5 esegue l’ordine.',
  },
  {
    question: 'Che prezzi guarda?',
    siteBot: 'I prezzi reali in diretta di TradingView (e se attivi il ponte, i prezzi del tuo conto PU Prime).',
    mt5Ea: 'I prezzi veri in diretta del tuo broker PU Prime dentro MetaTrader 5.',
    mt5Bridge: 'I prezzi veri che arrivano dal tuo conto PU Prime collegato.',
  },
  {
    question: 'Ogni quanto controlla?',
    siteBot: 'Molto spesso: ogni 1–3 secondi circa, come un guardiano sveglio.',
    mt5Ea: 'Solo quando finisce una candela sul grafico, così evita finte mosse.',
    mt5Bridge: 'Il sito controlla sempre e manda l’ordine al ponte quando serve.',
  },
  {
    question: 'Come decide di comprare o vendere?',
    siteBot: 'Usa i 5 stili che scegli tu (dal più veloce al più calmo). Per l’Oro decide una “squadra” che vota.',
    mt5Ea: 'Una regola semplice e chiara: guarda se il prezzo sale o scende e se ha abbastanza forza.',
    mt5Bridge: 'Esattamente con le stesse regole dei bot del sito.',
  },
  {
    question: 'Come protegge i soldi?',
    siteBot: 'Mette uno stop automatico, sposta la protezione quando vince e si ferma se perde troppo in un giorno.',
    mt5Ea: 'Mette stop loss e obiettivo automatico; quando guadagna quanto rischia, sposta lo stop in pari.',
    mt5Bridge: 'Il sito calcola la protezione e MetaTrader 5 controlla che il broker l’accetti.',
  },
  {
    question: 'Come sceglie la grandezza dell’operazione?',
    siteBot: 'Usa i soldi demo o i numeri che hai scelto tu nel pannello.',
    mt5Ea: 'Calcola la misura giusta usando i soldi veri sul conto PU Prime (rischiando l’1% a operazione).',
    mt5Bridge: 'Apre solo sui mercati che il tuo broker conferma come aperti e disponibili.',
  },
  {
    question: 'Cosa succede se chiudo il sito?',
    siteBot: 'Si mette in pausa e riparte quando riapri la pagina.',
    mt5Ea: 'Continua a lavorare da solo giorno e notte (quando i mercati sono aperti).',
    mt5Bridge: 'Per mandare nuovi ordini servono accesi sia il sito sia MetaTrader 5.',
  },
];

const SIMPLE_MQ5_RULES = [
  {
    title: 'Quanto rischia per ogni operazione',
    value: '1%',
    plain: 'Se hai 100€, rischia al massimo 1€ in una singola operazione. Così un errore non fa male.',
    tech: 'InpRiskPerTradePct = 1.0%',
  },
  {
    title: 'Freno di emergenza giornaliero',
    value: '4%',
    plain: 'Se oggi va male e perde il 4%, si ferma da solo fino a domani.',
    tech: 'InpMaxDailyLossPct = 4.0%',
  },
  {
    title: 'Quante operazioni insieme',
    value: 'Max 2',
    plain: 'Non apre mai più di 2 operazioni alla volta sullo stesso mercato.',
    tech: 'InpMaxOpenPositions = 2',
  },
  {
    title: 'Bussola della direzione (Trend)',
    value: '2 medie',
    plain: 'Guarda se la strada sta salendo o scendendo. Se sale cerca di comprare, se scende cerca di vendere.',
    tech: 'InpFastEma 20 / InpSlowEma 50',
  },
  {
    title: 'Misuratore di forza',
    value: 'RSI 14',
    plain: 'Controlla che il movimento abbia davvero energia e non sia già stanco.',
    tech: 'Buy 48–68 · Sell 32–52',
  },
  {
    title: 'Stop Loss elastico (paracadute)',
    value: '1.6×',
    plain: 'Quando il mercato si muove forte mette il paracadute più largo; quando è calmo più vicino.',
    tech: 'InpAtrPeriod 14 · StopMult 1.6',
  },
  {
    title: 'Obiettivo di guadagno (Take Profit)',
    value: '2.2×',
    plain: 'Punta a guadagnare un po’ più del doppio rispetto a quanto rischia di perdere.',
    tech: 'InpRewardRiskRatio = 2.2',
  },
  {
    title: 'Protezione “in pari”',
    value: 'A 1:1',
    plain: 'Appena sta guadagnando tanto quanto aveva rischiato, sposta lo stop così male che vada esce in pari.',
    tech: 'InpTrailingStartRR = 1.0',
  },
  {
    title: 'Controllo costi del broker (Spread)',
    value: 'Max 35 pt',
    plain: 'Se in quel momento entrare costa troppo, aspetta e non butta via soldi.',
    tech: 'InpMaxSpreadPoints = 35',
  },
  {
    title: 'Orario di lavoro e targhetta',
    value: '08:00 – 20:00',
    plain: 'Lavora solo nelle ore più attive della giornata e riconosce da solo le sue operazioni senza toccare le tue.',
    tech: 'Sessione 08–20 · Magic 478575',
  },
];

const SIMPLE_STYLE_NOTES: Record<string, { kid: string; speed: string }> = {
  SCALP_AGGRESSIVE: {
    kid: 'Velocissimo: entra spesso, sta poco dentro e chiude subito se cambia aria.',
    speed: 'Molto veloce',
  },
  SCALP: {
    kid: 'Veloce ma attento: aspetta un segnale pulito prima di fare un’operazione breve.',
    speed: 'Veloce',
  },
  DAY: {
    kid: 'Equilibrato: guarda il movimento della giornata e lascia respirare le operazioni.',
    speed: 'Medio (giornata)',
  },
  SWING: {
    kid: 'Paziente: entra solo quando la strada è molto chiara e punta a movimenti grandi.',
    speed: 'Calmo (più giorni)',
  },
  MULTI_VOLUME: {
    kid: 'Cerca i momenti con tanta spinta: entra quando arrivano molti scambi tutti insieme.',
    speed: 'Su spinte forti',
  },
};

export const OwnerBotArchitectureGuide: React.FC<OwnerBotArchitectureGuideProps> = () => {
  const [detailTab, setDetailTab] = useState<GuideDetailTab>('site_engine');
  const [showTechNames, setShowTechNames] = useState(false);

  return (
    <div className="space-y-5">
      {/* Big Simple Answer */}
      <div className="obsidian-panel rounded-xl p-5 sm:p-6 border border-[#59F6DB]/30 bg-gradient-to-br from-[#59F6DB]/10 via-[#080E1B] to-[#080E1B] space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#59F6DB]/20 border border-[#59F6DB]/40 text-[#59F6DB] shrink-0">
            <HelpCircle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#59F6DB]">
              Spiegato facile facile · Solo per te
            </span>
            <h3 className="text-base sm:text-lg font-bold text-[#F1F6FF]">
              Immagina di avere 3 aiutanti diversi
            </h3>
            <p className="text-xs sm:text-sm text-[#D6D3CB] leading-relaxed">
              Non è un unico robot complicato: sono <strong className="text-white">3 pezzi semplici</strong>, ognuno con il suo lavoro. Qui sotto te li spiego senza parole difficili.
            </p>
          </div>
        </div>

        {/* 3 Kid-Proof Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
          <div className="rounded-xl bg-[#060B15]/90 border border-[#59F6DB]/25 p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#59F6DB]">
                <Globe className="h-4 w-4 text-[#59F6DB] shrink-0" aria-hidden="true" />
                1. I Bot del Sito
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-[#59F6DB]/15 text-[#59F6DB]">
                Il cervello
              </span>
            </div>
            <p className="text-xs text-[#A3B4CD] leading-relaxed">
              Sono i bot che vedi qui sul sito (il tuo Multi-Mercato, quello dell’Oro e quello demo per i visitatori). Guardano i prezzi e ragionano finché la pagina è aperta.
            </p>
          </div>

          <div className="rounded-xl bg-[#060B15]/90 border border-[#22C55E]/25 p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#57EDC4]">
                <Terminal className="h-4 w-4 text-[#22C55E] shrink-0" aria-hidden="true" />
                2. Il file per MetaTrader 5
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-[#22C55E]/15 text-[#57EDC4]">
                Lavora da solo
              </span>
            </div>
            <p className="text-xs text-[#A3B4CD] leading-relaxed">
              È un robottino separato che si mette dentro MetaTrader 5 sul PC. Ha regole più semplici, ma lavora giorno e notte anche se chiudi il sito.
            </p>
          </div>

          <div className="rounded-xl bg-[#060B15]/90 border border-[#3B82F6]/25 p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#93C5FD]">
                <Cable className="h-4 w-4 text-[#3B82F6] shrink-0" aria-hidden="true" />
                3. Il Ponte (Bridge)
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-[#3B82F6]/15 text-[#93C5FD]">
                Il postino
              </span>
            </div>
            <p className="text-xs text-[#A3B4CD] leading-relaxed">
              Serve solo se vuoi che i bot del sito mandino gli ordini al tuo conto vero o demo su PU Prime. Il sito decide, il postino porta il biglietto a MetaTrader 5.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowTechNames((v) => !v)}
          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#A3B4CD] hover:text-[#59F6DB] transition-colors"
        >
          <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{showTechNames ? 'Nascondi i nomi tecnici' : 'Mostra anche i nomi tecnici (facoltativo)'}</span>
          {showTechNames ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Simple Comparison — Cards on Mobile, Clean Table on Desktop */}
      <div className="obsidian-panel rounded-xl border border-white/[0.08] overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center gap-2">
          <Layers className="h-4 w-4 text-[#59F6DB]" aria-hidden="true" />
          <h4 className="text-sm font-bold text-[#F1F6FF]">
            Le differenze in 10 secondi
          </h4>
        </div>

        {/* Mobile Cards (390px, zero horizontal scroll) */}
        <div className="md:hidden divide-y divide-white/[0.06] text-xs">
          {SIMPLE_COMPARISON_ROWS.map((row) => (
            <div key={row.question} className="p-4 space-y-2">
              <div className="font-bold text-[#F1F6FF]">{row.question}</div>
              <div className="space-y-1.5 text-[#A3B4CD]">
                <div>
                  <span className="font-semibold text-[#59F6DB]">Bot del sito: </span>
                  {row.siteBot}
                </div>
                <div>
                  <span className="font-semibold text-[#57EDC4]">File MT5: </span>
                  {row.mt5Ea}
                </div>
                <div>
                  <span className="font-semibold text-[#93C5FD]">Ponte: </span>
                  {row.mt5Bridge}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#060B15] border-b border-white/[0.08] text-[11px] uppercase tracking-wider text-[#A3B4CD]">
                <th className="py-3 px-4 font-semibold w-[22%]">Domanda</th>
                <th className="py-3 px-4 font-semibold text-[#59F6DB] w-[26%]">Bot del sito</th>
                <th className="py-3 px-4 font-semibold text-[#57EDC4] w-[26%]">File MT5 (autonomo)</th>
                <th className="py-3 px-4 font-semibold text-[#93C5FD] w-[26%]">Ponte (sito → MT5)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-xs">
              {SIMPLE_COMPARISON_ROWS.map((row) => (
                <tr key={row.question} className="hover:bg-white/[0.02] transition-colors align-top">
                  <td className="py-3 px-4 font-semibold text-[#F1F6FF]">{row.question}</td>
                  <td className="py-3 px-4 text-[#A3B4CD] leading-relaxed">{row.siteBot}</td>
                  <td className="py-3 px-4 text-[#A3B4CD] leading-relaxed">{row.mt5Ea}</td>
                  <td className="py-3 px-4 text-[#A3B4CD] leading-relaxed">{row.mt5Bridge}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Simple Deep-Dive Tabs */}
      <div className="obsidian-panel rounded-xl border border-white/[0.08] p-4 sm:p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 border-b border-white/[0.08] pb-4">
          <button
            type="button"
            onClick={() => setDetailTab('site_engine')}
            className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 transition-all ${
              detailTab === 'site_engine'
                ? 'bg-[#59F6DB]/20 border border-[#59F6DB]/50 text-[#59F6DB]'
                : 'bg-[#060B15] border border-white/[0.08] text-[#A3B4CD] hover:text-[#F1F6FF]'
            }`}
          >
            <Bot className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>1. Come lavorano i Bot del sito</span>
          </button>

          <button
            type="button"
            onClick={() => setDetailTab('mt5_ea')}
            className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 transition-all ${
              detailTab === 'mt5_ea'
                ? 'bg-[#22C55E]/20 border border-[#22C55E]/50 text-[#57EDC4]'
                : 'bg-[#060B15] border border-white/[0.08] text-[#A3B4CD] hover:text-[#F1F6FF]'
            }`}
          >
            <Terminal className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>2. Come funziona il file MT5</span>
          </button>

          <button
            type="button"
            onClick={() => setDetailTab('mt5_bridge')}
            className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 transition-all ${
              detailTab === 'mt5_bridge'
                ? 'bg-[#3B82F6]/20 border border-[#3B82F6]/50 text-[#93C5FD]'
                : 'bg-[#060B15] border border-white/[0.08] text-[#A3B4CD] hover:text-[#F1F6FF]'
            }`}
          >
            <Cable className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>3. Come funziona il Ponte</span>
          </button>
        </div>

        {/* TAB 1: SITE BOTS */}
        {detailTab === 'site_engine' && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <h4 className="text-sm font-bold text-[#59F6DB] flex items-center gap-2">
                <Activity className="h-4 w-4" aria-hidden="true" />
                <span>Cosa succede ogni volta che il bot controlla il mercato</span>
              </h4>
              <p className="text-xs text-[#A3B4CD] leading-relaxed">
                Guarda i prezzi veri di TradingView (mai prezzi inventati). Se vede un’operazione già aperta, controlla se deve spostare la protezione o chiuderla. Se può aprire qualcosa di nuovo, controlla se il mercato è adatto allo stile che hai scelto.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl bg-[#060B15] border border-white/[0.08] p-3.5 space-y-1.5">
                <div className="font-bold text-[#F1F6FF]">Bot Principale</div>
                <p className="text-[#A3B4CD] leading-relaxed">
                  Controlla tutti i mercati che hai acceso. È il tuo assistente tuttofare.
                </p>
              </div>
              <div className="rounded-xl bg-[#060B15] border border-white/[0.08] p-3.5 space-y-1.5">
                <div className="font-bold text-[#59F6DB]">Bot Oro</div>
                <p className="text-[#A3B4CD] leading-relaxed">
                  Guarda solo l’Oro (XAUUSD). Prima di entrare fa votare più “consiglieri”: entra solo se sono d’accordo.
                </p>
              </div>
              <div className="rounded-xl bg-[#060B15] border border-white/[0.08] p-3.5 space-y-1.5">
                <div className="font-bold text-[#57EDC4]">Bot Demo Pubblico</div>
                <p className="text-[#A3B4CD] leading-relaxed">
                  Quello finto con 300€ virtuali che vedono i visitatori. È completamente separato e non tocca mai i tuoi bot o il tuo conto.
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="text-xs font-bold text-[#F1F6FF]">
                I 5 stili che puoi scegliere:
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {TRADING_MODE_ORDER.map((modeId) => {
                  const p = TRADING_MODE_PROFILES[modeId];
                  const note = SIMPLE_STYLE_NOTES[modeId];
                  return (
                    <div
                      key={p.id}
                      className="rounded-xl bg-[#060B15] border border-white/[0.08] p-3.5 space-y-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#59F6DB]">{p.labelIt}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/[0.06] text-[#A3B4CD]">
                          {note?.speed ?? p.scanLabel}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#A3B4CD] leading-relaxed">
                        {note?.kid ?? p.summaryIt}
                      </p>
                      {showTechNames && (
                        <p className="text-[10px] font-mono text-[#A3B4CD] pt-1 border-t border-white/[0.06]">
                          TF {p.idealTimeframe} · Stop {p.stopMultiplierLabel} · R:R {p.rrTargetLabel} · {p.scanLabel}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: MT5 FILE */}
        {detailTab === 'mt5_ea' && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <h4 className="text-sm font-bold text-[#57EDC4] flex items-center gap-2">
                <Terminal className="h-4 w-4" aria-hidden="true" />
                <span>Cosa fa il file per MetaTrader 5, passo dopo passo</span>
              </h4>
              <p className="text-xs text-[#A3B4CD] leading-relaxed">
                È il robottino autonomo che gira dentro MetaTrader 5 (attualmente in pausa per il download pubblico finché non decidi tu di aprirlo). Segue sempre questi 6 passi in ordine:
              </p>
            </div>

            <div className="rounded-xl bg-[#060B15] border border-[#22C55E]/25 p-4">
              <ol className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-[#A3B4CD]">
                <li className="flex items-start gap-2">
                  <span className="font-mono font-bold text-[#57EDC4] shrink-0">1.</span>
                  <span><strong className="text-white">Protegge quello che ha già aperto:</strong> se guadagna abbastanza, sposta lo stop in pari.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono font-bold text-[#57EDC4] shrink-0">2.</span>
                  <span><strong className="text-white">Controlla il limite giornaliero:</strong> se oggi ha perso il 4%, si ferma fino a domani.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono font-bold text-[#57EDC4] shrink-0">3.</span>
                  <span><strong className="text-white">Guarda l’orologio e il costo:</strong> lavora solo dalle 08:00 alle 20:00 e se lo spread non è caro.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono font-bold text-[#57EDC4] shrink-0">4.</span>
                  <span><strong className="text-white">Aspetta la fine della candela:</strong> così non si fa ingannare dai movimenti nervosi.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono font-bold text-[#57EDC4] shrink-0">5.</span>
                  <span><strong className="text-white">Decide se salire o scendere:</strong> compra solo se la strada sale con forza; vende se scende.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono font-bold text-[#57EDC4] shrink-0">6.</span>
                  <span><strong className="text-white">Calcola la misura giusta ed entra:</strong> rischia sempre l’1% del saldo, mai a caso.</span>
                </li>
              </ol>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {SIMPLE_MQ5_RULES.map((rule) => (
                <div
                  key={rule.title}
                  className="rounded-lg bg-[#060B15] border border-white/[0.06] px-3.5 py-3 flex items-start justify-between gap-3"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-semibold text-[#F1F6FF]">{rule.title}</div>
                    <div className="text-[11px] text-[#A3B4CD] leading-relaxed">{rule.plain}</div>
                    {showTechNames && (
                      <div className="text-[10px] font-mono text-[#A3B4CD] pt-0.5">
                        {rule.tech}
                      </div>
                    )}
                  </div>
                  <span className="font-mono text-[11px] font-bold text-[#57EDC4] shrink-0 bg-[#22C55E]/10 px-2 py-0.5 rounded">
                    {rule.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: BRIDGE */}
        {detailTab === 'mt5_bridge' && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <h4 className="text-sm font-bold text-[#93C5FD] flex items-center gap-2">
                <Cable className="h-4 w-4" aria-hidden="true" />
                <span>Come il Ponte collega il sito a MetaTrader 5</span>
              </h4>
              <p className="text-xs text-[#A3B4CD] leading-relaxed">
                Immagina che tu vuoi usare l’intelligenza dei bot del sito sul tuo conto PU Prime. Il ponte fa esattamente questi 4 passaggi:
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="rounded-xl bg-[#060B15] border border-[#3B82F6]/25 p-3.5 space-y-1.5">
                <div className="flex items-center justify-between text-[#93C5FD] font-bold">
                  <span>1. Si presentano</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </div>
                <p className="text-[#A3B4CD] leading-relaxed">
                  MetaTrader 5 dice al sito quanti soldi ci sono sul conto e che mercati sono aperti.
                </p>
                {showTechNames && (
                  <p className="text-[10px] font-mono text-[#A3B4CD]">/api/mt5/symbols · /heartbeat</p>
                )}
              </div>

              <div className="rounded-xl bg-[#060B15] border border-[#3B82F6]/25 p-3.5 space-y-1.5">
                <div className="flex items-center justify-between text-[#93C5FD] font-bold">
                  <span>2. Controlla i nomi</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </div>
                <p className="text-[#A3B4CD] leading-relaxed">
                  Abbina i nomi giusti del broker (es. XAUUSD ↔ GOLD) e blocca tutto ciò che non esiste o è chiuso.
                </p>
                {showTechNames && (
                  <p className="text-[10px] font-mono text-[#A3B4CD]">Stato: VERIFIED_TRADABLE</p>
                )}
              </div>

              <div className="rounded-xl bg-[#060B15] border border-[#3B82F6]/25 p-3.5 space-y-1.5">
                <div className="flex items-center justify-between text-[#93C5FD] font-bold">
                  <span>3. Manda l’ordine</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </div>
                <p className="text-[#A3B4CD] leading-relaxed">
                  Quando il bot del sito decide di aprire o chiudere, lascia un biglietto pronto che MetaTrader 5 ritira subito.
                </p>
                {showTechNames && (
                  <p className="text-[10px] font-mono text-[#A3B4CD]">GET /api/mt5/commands</p>
                )}
              </div>

              <div className="rounded-xl bg-[#060B15] border border-[#22C55E]/25 p-3.5 space-y-1.5">
                <div className="flex items-center justify-between text-[#57EDC4] font-bold">
                  <span>4. Conferma fatta</span>
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                </div>
                <p className="text-[#A3B4CD] leading-relaxed">
                  MetaTrader 5 risponde “fatto!” (oppure spiega il problema in italiano) e il sito aggiorna subito il diario.
                </p>
                {showTechNames && (
                  <p className="text-[10px] font-mono text-[#A3B4CD]">POST /api/mt5/ack</p>
                )}
              </div>
            </div>

            <div className="rounded-xl bg-[#59F6DB]/10 border border-[#59F6DB]/30 p-4 flex items-start gap-3 text-xs">
              <Zap className="h-4 w-4 text-[#59F6DB] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1 text-[#D6D3CB] leading-relaxed">
                <div className="font-bold text-[#59F6DB]">La cosa più importante da ricordare</div>
                <p>
                  Il ponte tocca il tuo conto PU Prime <strong>solo quando lo accendi tu</strong>. Finché non lo attivi, resta tutto solo in demo sul sito.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Simple Footer Note */}
      <div className="rounded-xl bg-[#060B15] border border-white/[0.08] px-4 py-3 flex items-center gap-2.5 text-xs text-[#A3B4CD]">
        <ShieldCheck className="h-4 w-4 text-[#22C55E] shrink-0" aria-hidden="true" />
        <span>Questa pagina la vedi solo tu come proprietario del sito.</span>
      </div>
    </div>
  );
};
