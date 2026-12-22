import type { AppLanguage } from '../types/trading';
import { emitDataSync } from './dataSyncBus';

export const CHRISTMAS_PROMO_START_MS = Date.parse('2026-12-21T00:00:00Z');
export const CHRISTMAS_PROMO_END_MS = Date.parse('2026-12-31T23:59:59Z');

export const CHRISTMAS_KIT_STORAGE_KEY = 'apm_christmas_kit_2026_v1';
export const CHRISTMAS_PENDING_CLAIM_KEY = 'apm_christmas_gift_pending_2026';

export interface ChristmasCountdown {
  days: number;
  hours: number;
  minutes: number;
  ended: boolean;
}

export interface ChristmasDayTask {
  day: number;
  title: string;
  focus: string;
  action: string;
  rule: string;
}

export function isChristmasPromoActive(nowMs: number = Date.now()): boolean {
  if (!Number.isFinite(nowMs)) return false;
  return nowMs >= CHRISTMAS_PROMO_START_MS && nowMs <= CHRISTMAS_PROMO_END_MS;
}

export function getChristmasCountdown(nowMs: number = Date.now()): ChristmasCountdown {
  if (!Number.isFinite(nowMs) || nowMs >= CHRISTMAS_PROMO_END_MS) {
    return { days: 0, hours: 0, minutes: 0, ended: true };
  }
  const diffMs = Math.max(0, CHRISTMAS_PROMO_END_MS - nowMs);
  const totalMinutes = Math.floor(diffMs / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  return { days, hours, minutes, ended: false };
}

export function formatChristmasCountdownLabel(
  countdown: ChristmasCountdown,
  lang: AppLanguage
): string {
  if (countdown.ended) {
    return lang === 'it'
      ? 'Offerta conclusa'
      : lang === 'es'
        ? 'Oferta finalizada'
        : 'Promo ended';
  }
  if (lang === 'it') {
    return `Fino al 31 dic · ${countdown.days}g ${countdown.hours}h ${countdown.minutes}m`;
  }
  if (lang === 'es') {
    return `Hasta el 31 dic · ${countdown.days}d ${countdown.hours}h ${countdown.minutes}m`;
  }
  return `Until Dec 31 · ${countdown.days}d ${countdown.hours}h ${countdown.minutes}m`;
}

export function toggleChristmasDay(completedDays: number[], day: number): number[] {
  if (!Number.isInteger(day) || day < 1 || day > 7) return completedDays;
  if (completedDays.includes(day)) {
    return completedDays.filter((d) => d !== day).sort((a, b) => a - b);
  }
  return [...completedDays, day].sort((a, b) => a - b);
}

export function loadChristmasKitProgress(): number[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CHRISTMAS_KIT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return Array.from(
      new Set(
        parsed.filter((d): d is number => typeof d === 'number' && Number.isInteger(d) && d >= 1 && d <= 7)
      )
    ).sort((a, b) => a - b);
  } catch {
    return [];
  }
}

export function saveChristmasKitProgress(completedDays: number[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CHRISTMAS_KIT_STORAGE_KEY, JSON.stringify(completedDays));
    emitDataSync(CHRISTMAS_KIT_STORAGE_KEY);
  } catch {
    // Ignore storage quota errors
  }
}

export function getChristmasDisciplineKit(lang: AppLanguage): ChristmasDayTask[] {
  if (lang === 'it') {
    return [
      {
        day: 1,
        title: 'Regola dell’1% massimo',
        focus: 'Protezione del capitale',
        action: 'Apri il Calcolatore Rischio e simula una posizione con rischio massimo 1% su saldo demo.',
        rule: 'Se non sai esattamente quanto puoi perdere prima di entrare, non cliccare.',
      },
      {
        day: 2,
        title: 'Stop Loss sempre definito',
        focus: 'Controllo delle emozioni',
        action: 'Scegli 1 grafico pulito (es. EURUSD o XAUUSD) e segna invalidazione prima di ogni idea.',
        rule: 'Lo Stop Loss protegge la mente: non si sposta mai contro la posizione.',
      },
      {
        day: 3,
        title: 'Struttura prima del rumore',
        focus: 'Lettura del contesto',
        action: 'Completa la prima lezione Academy e annota trend, supporto e resistenza su 1 asset.',
        rule: 'Poche idee chiare battono dieci ingressi fatti di fretta durante le feste.',
      },
      {
        day: 4,
        title: 'Rapporto Rischio / Rendimento',
        focus: 'Qualità del setup',
        action: 'Simula 3 scenari demo e scarta ogni setup sotto R:R 1:1.5.',
        rule: 'Non serve avere sempre ragione: conta perdere poco quando sbagli.',
      },
      {
        day: 5,
        title: 'Stop alla FOMO',
        focus: 'Disciplina mentale',
        action: 'Osserva il Bot Demo in sola lettura per 5 minuti senza aprire trade impulsivi.',
        rule: 'Un treno perso non è una perdita. Un ingresso forzato spesso lo è.',
      },
      {
        day: 6,
        title: 'Checklist pre-trade',
        focus: 'Metodo ripetibile',
        action: 'Completa la Checklist pre-trade in APM prima di salvare un’analisi nel Diario Demo.',
        rule: 'Stessa routine prima di ogni sessione = decisioni più lucide.',
      },
      {
        day: 7,
        title: 'Revisione di fine anno',
        focus: 'Piano Q1 2027',
        action: 'Scrivi 3 regole che porterai nel 2027 nel tuo Diario Demo (zero soldi reali richiesti).',
        rule: 'Si migliora misurando le scelte, non guardando i guadagni altrui.',
      },
    ];
  }

  if (lang === 'es') {
    return [
      {
        day: 1,
        title: 'Regla del 1% máximo',
        focus: 'Protección del capital',
        action: 'Abre la Calculadora de Riesgo y simula una operación con 1% máximo en demo.',
        rule: 'Si no sabes cuánto puedes perder antes de entrar, no entres.',
      },
      {
        day: 2,
        title: 'Stop Loss definido siempre',
        focus: 'Control emocional',
        action: 'Elige 1 gráfico limpio (EURUSD o XAUUSD) y marca la invalidación antes de analizar.',
        rule: 'El Stop Loss protege tu calma: nunca lo muevas en contra.',
      },
      {
        day: 3,
        title: 'Estructura antes que ruido',
        focus: 'Lectura de contexto',
        action: 'Completa la primera lección de la Academia y anota tendencia y niveles clave.',
        rule: 'Pocas ideas claras superan diez entradas impulsivas en festivos.',
      },
      {
        day: 4,
        title: 'Relación Riesgo / Beneficio',
        focus: 'Calidad del setup',
        action: 'Simula 3 escenarios en demo y descarta todo setup por debajo de 1:1.5.',
        rule: 'No necesitas acertar siempre: importa perder poco cuando fallas.',
      },
      {
        day: 5,
        title: 'Freno al FOMO',
        focus: 'Disciplina mental',
        action: 'Observa el Bot Demo en solo lectura 5 minutos sin forzar entradas.',
        rule: 'Una oportunidad perdida no es una pérdida; una entrada forzada suele serlo.',
      },
      {
        day: 6,
        title: 'Checklist pre-operación',
        focus: 'Método repetible',
        action: 'Completa la Checklist en APM antes de guardar una nota en tu Diario Demo.',
        rule: 'La misma rutina diaria genera decisiones más tranquilas.',
      },
      {
        day: 7,
        title: 'Revisión de fin de año',
        focus: 'Plan Q1 2027',
        action: 'Escribe 3 reglas que llevarás a 2027 en tu Diario Demo (sin dinero real).',
        rule: 'Mejoras midiendo tus decisiones, no persiguiendo resultados ajenos.',
      },
    ];
  }

  return [
    {
      day: 1,
      title: 'The 1% Risk Cap',
      focus: 'Capital protection',
      action: 'Open the Risk Calculator and simulate one demo setup capped at 1% risk.',
      rule: 'If you do not know your exact max loss before clicking, skip the trade.',
    },
    {
      day: 2,
      title: 'Pre-Defined Stop Loss',
      focus: 'Emotional control',
      action: 'Pick one clean chart (EURUSD or XAUUSD) and mark invalidation first.',
      rule: 'A Stop Loss protects your focus—never widen it against an open idea.',
    },
    {
      day: 3,
      title: 'Structure Over Noise',
      focus: 'Context reading',
      action: 'Finish Academy Lesson 1 and write down trend, support, and resistance.',
      rule: 'One clear scenario beats ten rushed holiday trades.',
    },
    {
      day: 4,
      title: 'Risk-to-Reward Discipline',
      focus: 'Setup quality',
      action: 'Test 3 paper scenarios and filter out anything below 1:1.5 R:R.',
      rule: 'You do not need to be right every time—small losses keep you in the game.',
    },
    {
      day: 5,
      title: 'Anti-FOMO Pause',
      focus: 'Mental clarity',
      action: 'Watch the read-only Bot Demo for 5 minutes without chasing moves.',
      rule: 'A missed move costs nothing. A forced entry usually does.',
    },
    {
      day: 6,
      title: 'Pre-Trade Checklist',
      focus: 'Repeatable process',
      action: 'Complete the APM Checklist before logging any study note in your Demo Journal.',
      rule: 'Consistent routine produces calmer, clearer decisions.',
    },
    {
      day: 7,
      title: 'Year-End Review',
      focus: 'Q1 2027 plan',
      action: 'Write 3 rules you will carry into 2027 inside your Demo Journal.',
      rule: 'Real progress comes from reviewing decisions, never from chasing hype.',
    },
  ];
}

export function buildChristmasKitTextExport(lang: AppLanguage): string {
  const tasks = getChristmasDisciplineKit(lang);
  const header =
    lang === 'it'
      ? 'APM TRADING LAB — REGALO DI NATALE 2026\nKit Gratuito: 7 Giorni di Disciplina Trading\nUso esclusivamente educativo · Nessuna consulenza finanziaria · Nessuna promessa di guadagno.\n'
      : lang === 'es'
        ? 'APM TRADING LAB — REGALO DE NAVIDAD 2026\nKit Gratis: 7 Días de Disciplina Trading\nUso exclusivamente educativo · Sin asesoría financiera · Sin promesas de ganancias.\n'
        : 'APM TRADING LAB — CHRISTMAS GIFT 2026\nFree Kit: 7 Days of Trading Discipline\nEducational use only · No financial advice · No profit promises.\n';

  const body = tasks
    .map(
      (t) =>
        `\n[ ] ${lang === 'it' ? 'Giorno' : lang === 'es' ? 'Día' : 'Day'} ${t.day}: ${t.title} (${t.focus})\n    - ${t.action}\n    - ${lang === 'it' ? 'Regola' : lang === 'es' ? 'Regla' : 'Rule'}: ${t.rule}`
    )
    .join('\n');

  const footer =
    lang === 'it'
      ? '\n\nPre-lancio Q1 2027 · Accesso anticipato gratuito su APM Trading Lab.\nDisclosure broker PU Prime LLC (Saint Vincent e Grenadine, reg. 271 LLC 2020) — non autorizzata EU/CONSOB. I CFD comportano un rischio elevato.'
      : lang === 'es'
        ? '\n\nPre-lanzamiento Q1 2027 · Acceso anticipado gratis en APM Trading Lab.\nDivulgación bróker PU Prime LLC (San Vicente y las Granadinas, reg. 271 LLC 2020) — no autorizada UE/CONSOB. Los CFD conllevan alto riesgo.'
        : '\n\nQ1 2027 Pre-launch · Free early access on APM Trading Lab.\nBroker disclosure: PU Prime LLC (Saint Vincent and the Grenadines, reg. 271 LLC 2020) — not EU/CONSOB authorised. CFDs carry high risk.';

  return `${header}${body}${footer}\n`;
}
