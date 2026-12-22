import {
  APM_FULL_SITE_FEATURES,
  formatPromoHashtags,
  getGoalDefaultDisclaimer,
  type PromoAssetContext,
  type PromoDraft,
  type PromoGoal,
  type PromoLanguage,
  type PromoThemeId,
} from './promoStudioEngine';

export type SocialPlatformId = 'instagram' | 'tiktok' | 'youtube' | 'x';

export interface PlatformCopyPack {
  platform: SocialPlatformId;
  title?: string; // Used by YouTube Shorts SEO title
  caption: string; // Ready-to-paste main caption / description / tweet
  pinnedComment: string;
  hashtags: string[];
  disclaimer: string;
  threadReply?: string; // Used by X for thread reply #2 with compliance disclaimer & link
}

export type PlatformPacksMap = Record<SocialPlatformId, PlatformCopyPack>;

export type ReelBotId =
  | 'hook_master'
  | 'watch_time'
  | 'engagement'
  | 'visual_candles'
  | 'algorithm_fit'
  | 'compliance_shield';

export type BotVerdict = 'optimal' | 'improve' | 'veto';

export interface ReelBotReport {
  id: ReelBotId;
  name: string;
  role: string;
  score: number; // 0..100 computed deterministically from real draft content
  verdict: BotVerdict;
  summary: string;
  findings: string[];
  fixLabel?: string;
}

export interface FullReelSquadAudit {
  overallScore: number;
  hasVeto: boolean;
  readyToPublish: boolean;
  bots: ReelBotReport[];
  flaggedTerms: string[];
  estimatedReadSec: number;
  recommendedLoopReady: boolean;
}

export const PLATFORM_LIMITS: Record<
  SocialPlatformId,
  { label: string; maxCaption: number; idealTagsMin: number; idealTagsMax: number; maxTitle?: number }
> = {
  instagram: { label: 'Instagram Reels', maxCaption: 2200, idealTagsMin: 4, idealTagsMax: 8 },
  tiktok: { label: 'TikTok', maxCaption: 2200, idealTagsMin: 3, idealTagsMax: 5 },
  youtube: { label: 'YouTube Shorts', maxCaption: 5000, idealTagsMin: 3, idealTagsMax: 5, maxTitle: 90 },
  x: { label: 'X (Twitter)', maxCaption: 280, idealTagsMin: 1, idealTagsMax: 2 },
};

/**
 * Terms that frequently trigger ad/reach suppression, shadowbans, or financial-promotion
 * takedowns on Instagram, TikTok, YouTube Shorts, and X.
 */
export const ANTI_BAN_FLAGGED_PATTERNS: Array<{ pattern: RegExp; label: string; replacement: string }> = [
  { pattern: /\bguaranteed\s+profits?\b/gi, label: 'guaranteed profit', replacement: 'structured risk plan' },
  { pattern: /\bprofitt[oi]\s+garantit[oi]\b/gi, label: 'profitto garantito', replacement: 'gestione del rischio' },
  { pattern: /\bguadagn[oi]\s+sicur[oi]\b/gi, label: 'guadagno sicuro', replacement: 'analisi tecnica' },
  { pattern: /\bguadagn[oi]\s+garantit[oi]\b/gi, label: 'guadagno garantito', replacement: 'approccio disciplinato' },
  { pattern: /\b100%\s*win(?:\s*rate)?\b/gi, label: '100% win', replacement: 'rapporto R:R chiaro' },
  { pattern: /\bsure\s+win\b/gi, label: 'sure win', replacement: 'structured setup' },
  { pattern: /\bzero\s+rischi[oi]?\b/gi, label: 'zero rischio', replacement: 'rischio controllato' },
  { pattern: /\bsenza\s+rischi[oi]?\b/gi, label: 'senza rischi', replacement: 'con stop loss definito' },
  { pattern: /\brisk[-\s]?free\b/gi, label: 'risk-free', replacement: 'defined-risk' },
  { pattern: /\bdouble\s+your\s+money\b/gi, label: 'double your money', replacement: 'protect your capital' },
  { pattern: /\braddoppi[ao]\s+i\s+soldi\b/gi, label: 'raddoppia i soldi', replacement: 'proteggi il capitale' },
  { pattern: /\bget\s+rich(?:\s+quick|\s+fast)?\b/gi, label: 'get rich', replacement: 'build consistency' },
  { pattern: /\bdivent[ao]\s+ricc[oi]\b/gi, label: 'diventa ricco', replacement: 'costruisci metodo' },
  { pattern: /\bsoldi\s+facili\b/gi, label: 'soldi facili', replacement: 'studio e disciplina' },
  { pattern: /\bfree\s+signals?\b/gi, label: 'free signals', replacement: 'educational market levels' },
  { pattern: /\brendimento\s+fisso\b/gi, label: 'rendimento fisso', replacement: 'gestione statistica' },
  { pattern: /\blink\s+in\s+dm\b/gi, label: 'link in DM', replacement: 'link in bio' },
  { pattern: /\bscrivimi\s+su\s+whatsapp\b/gi, label: 'WhatsApp solicitation', replacement: 'dettagli in bio' },
  { pattern: /\b300\s*€|€\s*300\b/gi, label: '300€ (rimosso)', replacement: 'senza deposito minimo' },
  { pattern: /\bAxi\b/g, label: 'Axi (vecchio broker)', replacement: 'FP Trading' },
];

export function scanAntiBanViolations(text: string): string[] {
  const found = new Set<string>();
  for (const item of ANTI_BAN_FLAGGED_PATTERNS) {
    item.pattern.lastIndex = 0;
    if (item.pattern.test(text)) {
      found.add(item.label);
    }
  }
  return Array.from(found);
}

export function scrubAntiBanText(text: string): string {
  let out = text;
  for (const item of ANTI_BAN_FLAGGED_PATTERNS) {
    item.pattern.lastIndex = 0;
    out = out.replace(item.pattern, item.replacement);
  }
  return out.replace(/\s{2,}/g, ' ').replace(/ \n/g, '\n').trim();
}

export function getPlatformSafeDisclaimer(platform: SocialPlatformId, lang: PromoLanguage): string {
  if (lang === 'en') {
    if (platform === 'x') return 'Educational market analysis only. Not financial advice. Trading involves risk.';
    if (platform === 'tiktok') return 'Educational content only — not financial advice or profit guarantee. Trading carries capital risk.';
    if (platform === 'youtube') {
      return 'Disclaimer: This video is for educational and informational purposes only and does not constitute financial advice or investment solicitation. Trading CFDs, Forex, indices, and crypto carries a high risk of capital loss.';
    }
    return 'Educational content only. Not financial advice or investment solicitation. Trading involves risk of capital loss.';
  }
  if (lang === 'es') {
    if (platform === 'x') return 'Solo análisis educativo. No es asesoramiento financiero. Operar implica riesgo.';
    if (platform === 'tiktok') return 'Solo contenido educativo — no es asesoría financiera ni promesa de ganancias. Hay riesgo de pérdida.';
    if (platform === 'youtube') {
      return 'Aviso legal: Este vídeo tiene fines estrictamente educativos e informativos y no constituye asesoramiento financiero ni solicitud de inversión. Operar en Forex, índices, materias primas o cripto conlleva un alto riesgo de pérdida de capital.';
    }
    return 'Solo contenido educativo. No es asesoramiento financiero. Operar conlleva riesgo de pérdida de capital.';
  }
  if (platform === 'x') return 'Solo analisi educativa. Non è consulenza finanziaria. Il trading comporta rischi.';
  if (platform === 'tiktok') return 'Contenuto educativo — non è consulenza finanziaria né promessa di guadagno. Il trading comporta rischi di perdita.';
  if (platform === 'youtube') {
    return 'Disclaimer: Questo video ha scopo esclusivamente educativo e informativo e non costituisce consulenza finanziaria, raccomandazione di investimento o sollecitazione al pubblico risparmio. Il trading su Forex, materie prime, indici e criptovalute comporta un elevato rischio di perdita del capitale.';
  }
  return 'Contenuto esclusivamente educativo e informativo. Non è consulenza finanziaria. Il trading comporta rischio di perdita del capitale.';
}

function trimToMaxChars(text: string, maxLen: number): string {
  const clean = text.trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(10, maxLen - 1)).trim()}…`;
}

export function buildPlatformCopyPacks(
  draft: PromoDraft,
  assetContext?: PromoAssetContext
): PlatformPacksMap {
  const lang = draft.language;
  const sym = (assetContext?.symbol || draft.assetSymbol || 'XAUUSD').toUpperCase();
  const baseHook = scrubAntiBanText(draft.hook);
  const baseSub = scrubAntiBanText(draft.subtitle);
  const baseCta = scrubAntiBanText(draft.ctaText);
  const goal: PromoGoal = draft.promoGoal;

  const isFullSite = goal === 'full_site';
  const tgLine = goal === 'telegram' || isFullSite ? 'https://t.me/apmtradinglab' : '';
  const questionCta = isFullSite
    ? lang === 'en'
      ? 'Which of these 10 APM tools would you try first? Comment the number below.'
      : lang === 'es'
        ? '¿Cuál de estas 10 secciones probarías primero? Comenta el número abajo.'
        : 'Quale di queste 10 sezioni proveresti per prima? Scrivi il numero nei commenti.'
    : lang === 'en'
      ? `Would you take this ${sym} structure or wait? Comment below.`
      : lang === 'es'
        ? `¿Operarías esta estructura en ${sym} o esperarías? Comenta abajo.`
        : `Tu entreresti su questa struttura di ${sym} o aspetteresti? Scrivilo nei commenti.`;

  const igTags = Array.from(
    new Set([
      ...draft.hashtags.map((t) => t.replace(/^#+/, '').replace(/\s+/g, '')).filter(Boolean),
      'APMTradingLab',
      isFullSite ? 'TradingJournal' : sym,
      lang === 'en' ? 'TradingEducation' : lang === 'es' ? 'TradingEspanol' : 'TradingItalia',
      lang === 'en' ? 'RiskManagement' : lang === 'es' ? 'GestionDeRiesgo' : 'GestioneDelRischio',
      lang === 'en' ? 'PriceAction' : lang === 'es' ? 'AnalisisTecnico' : 'AnalisiTecnica',
    ])
  ).slice(0, 6);

  const ttTags = [
    'APMTradingLab',
    isFullSite ? 'TradingTools' : sym,
    lang === 'en' ? 'TradingTips' : lang === 'es' ? 'TradingEspanol' : 'TradingItalia',
    lang === 'en' ? 'LearnTrading' : lang === 'es' ? 'AnalisisTecnico' : 'AnalisiGrafica',
    lang === 'en' ? 'RiskManagement' : lang === 'es' ? 'GestionRiesgo' : 'GestioneRischio',
  ].slice(0, 5);

  const ytTags = [
    'Shorts',
    isFullSite ? 'TradingPlatform' : sym,
    lang === 'en' ? 'TradingEducation' : lang === 'es' ? 'TradingEspanol' : 'TradingItalia',
    'APMTradingLab',
  ];

  const xTags = isFullSite ? ['APMTradingLab', 'TradingTools'] : ['APMTradingLab', sym];

  const igDisc = getPlatformSafeDisclaimer('instagram', lang);
  const ttDisc = getPlatformSafeDisclaimer('tiktok', lang);
  const ytDisc = getPlatformSafeDisclaimer('youtube', lang);
  const xDisc = getPlatformSafeDisclaimer('x', lang);

  const fullSiteCompactLine = APM_FULL_SITE_FEATURES.map((f) => f.title[lang]).join(' · ');
  const fullSiteBulletList = APM_FULL_SITE_FEATURES.map(
    (f) => `• ${f.num} ${f.title[lang]}: ${f.shortDesc[lang]}`
  ).join('\n');

  const levelLine = isFullSite
    ? fullSiteCompactLine
    : assetContext
      ? `Entry ${assetContext.entry} · SL ${assetContext.stopLoss} · TP ${assetContext.takeProfit} · R:R ${assetContext.rrStr}`
      : baseSub;

  // Instagram Reels / Carousel / Post Pack
  const igCaption = isFullSite
    ? [
        baseHook,
        '',
        baseSub,
        '',
        lang === 'en'
          ? 'Inside APM Trading Lab (all 10 sections):'
          : lang === 'es'
            ? 'Todo dentro de APM Trading Lab (10 secciones):'
            : 'Tutto dentro APM Trading Lab (10 sezioni):',
        fullSiteBulletList,
        '',
        `▸ ${questionCta}`,
        `▸ ${baseCta}`,
        tgLine ? `▸ ${tgLine}` : '',
        '',
        igDisc,
        '',
        formatPromoHashtags(igTags),
      ]
        .filter((l, i, arr) => !(l === '' && arr[i - 1] === ''))
        .join('\n')
    : [
        baseHook,
        '',
        baseSub,
        '',
        `▸ ${levelLine}`,
        `▸ ${questionCta}`,
        `▸ ${baseCta}`,
        tgLine ? `▸ ${tgLine}` : '',
        '',
        igDisc,
        '',
        formatPromoHashtags(igTags),
      ]
        .filter((l, i, arr) => !(l === '' && arr[i - 1] === ''))
        .join('\n');

  // TikTok Pack (tighter, searchable, zero spam links)
  const ttCaption = trimToMaxChars(
    [
      `${baseHook} | ${isFullSite ? fullSiteCompactLine : levelLine}.`,
      questionCta,
      lang === 'en'
        ? isFullSite
          ? 'Full educational trading suite — details in bio.'
          : 'Educational market breakdown — details in bio.'
        : lang === 'es'
          ? isFullSite
            ? 'Suite educativa completa — detalles en el perfil.'
            : 'Análisis educativo — más detalles en el perfil.'
          : isFullSite
            ? 'Piattaforma educativa completa — link e dettagli in bio.'
            : 'Analisi educativa con dati reali — dettagli in bio.',
      ttDisc,
      formatPromoHashtags(ttTags),
    ].join(' '),
    2100
  );

  // YouTube Shorts Pack (SEO Title + Description + Chapters + Disclaimer)
  const ytTitleRaw = isFullSite
    ? lang === 'en'
      ? `APM Trading Lab: Full 10-Tool Ecosystem #Shorts`
      : lang === 'es'
        ? `APM Trading Lab: Ecosistema Completo (10 Tools) #Shorts`
        : `APM Trading Lab: Tutto il Sito in 10 Strumenti #Shorts`
    : `${sym}: ${baseHook} #Shorts`;
  const ytTitle = trimToMaxChars(ytTitleRaw, 90);
  const beatChapters =
    draft.reelBeats.length > 0
      ? draft.reelBeats
          .map((b, i) => `0:0${Math.floor(b.startSec)} ${i === 0 ? 'Hook' : `Punto ${i + 1}`} — ${b.visualText.slice(0, 48)}`)
          .join('\n')
      : `0:00 Intro\n0:06 Panoramica`;

  const ytDescription = [
    baseHook,
    baseSub,
    '',
    isFullSite ? fullSiteBulletList : levelLine,
    '',
    lang === 'en' ? 'Chapters:' : lang === 'es' ? 'Capítulos:' : 'Capitoli:',
    beatChapters,
    '',
    questionCta,
    baseCta,
    tgLine,
    '',
    ytDisc,
    '',
    formatPromoHashtags(ytTags),
  ]
    .filter((l, i, arr) => !(l === '' && arr[i - 1] === ''))
    .join('\n');

  // X (Twitter) Pack — strictly <= 280 chars for main post + Thread reply #2 for full suite/disclaimer
  const xCore = isFullSite
    ? `${baseHook}\n\nDashboard · Charts · Journal · 1% Calc · Strategy Builder · Academy · Demo Bot · Crown Credits\n\n${formatPromoHashtags(xTags)}`
    : `${baseHook}\n\n${levelLine}\n${questionCta}\n\n${formatPromoHashtags(xTags)}`;
  const xCaption = trimToMaxChars(xCore, 278);
  const xReply = trimToMaxChars(
    [isFullSite ? `${baseCta} · ${questionCta}` : baseCta, tgLine, xDisc].filter(Boolean).join('\n'),
    278
  );

  return {
    instagram: {
      platform: 'instagram',
      caption: igCaption,
      pinnedComment:
        goal === 'telegram' && tgLine
          ? lang === 'en'
            ? `Direct link: ${tgLine} · ${igDisc}`
            : lang === 'es'
              ? `Enlace directo: ${tgLine} · ${igDisc}`
              : `Canale Telegram ufficiale: ${tgLine} · ${igDisc}`
          : `${questionCta} · ${igDisc}`,
      hashtags: igTags,
      disclaimer: igDisc,
    },
    tiktok: {
      platform: 'tiktok',
      caption: ttCaption,
      pinnedComment:
        lang === 'en'
          ? `Do you check R:R before entering? Save this to review later. ${ttDisc}`
          : lang === 'es'
            ? `¿Revisas el R:R antes de entrar? Guarda el vídeo. ${ttDisc}`
            : `Controlli sempre il rapporto R:R prima di entrare? Salva il video! ${ttDisc}`,
      hashtags: ttTags,
      disclaimer: ttDisc,
    },
    youtube: {
      platform: 'youtube',
      title: ytTitle,
      caption: ytDescription,
      pinnedComment:
        lang === 'en'
          ? `${questionCta} — ${baseCta}`
          : lang === 'es'
            ? `${questionCta} — ${baseCta}`
            : `${questionCta} — ${baseCta}`,
      hashtags: ytTags,
      disclaimer: ytDisc,
    },
    x: {
      platform: 'x',
      caption: xCaption,
      threadReply: xReply,
      pinnedComment: xReply,
      hashtags: xTags,
      disclaimer: xDisc,
    },
  };
}

export function ensurePlatformPacks(
  draft: PromoDraft,
  assetContext?: PromoAssetContext
): PlatformPacksMap {
  if (draft.platformPacks && draft.platformPacks.instagram && draft.platformPacks.tiktok && draft.platformPacks.youtube && draft.platformPacks.x) {
    return draft.platformPacks;
  }
  return buildPlatformCopyPacks(draft, assetContext);
}

function countWords(text: string): number {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

export function auditReelWithBotSquad(
  draft: PromoDraft,
  assetContext?: PromoAssetContext
): FullReelSquadAudit {
  const packs = ensurePlatformPacks(draft, assetContext);
  const sym = (assetContext?.symbol || draft.assetSymbol || '').toUpperCase();
  const lang = draft.language;

  // Gather ALL text across draft and platform packs for anti-ban compliance inspection
  const allTexts = [
    draft.hook,
    draft.subtitle,
    draft.caption,
    draft.pinnedComment,
    draft.ctaText,
    draft.disclaimer,
    ...draft.reelBeats.flatMap((b) => [b.visualText, b.action, b.voiceover]),
    ...draft.slides.flatMap((s) => [s.kicker, s.heading, s.body]),
    packs.instagram.caption,
    packs.tiktok.caption,
    packs.youtube.title ?? '',
    packs.youtube.caption,
    packs.x.caption,
    packs.x.threadReply ?? '',
  ];
  const flaggedTerms = scanAntiBanViolations(allTexts.join('\n'));

  // 1. BOT HOOK & PRIMI 3 SECONDI
  const hookLen = draft.hook.trim().length;
  const hookHasSpecific =
    (sym && draft.hook.toUpperCase().includes(sym)) || /\d/.test(draft.hook);
  const hookHasTrigger =
    /stop|basta|deja|mai|never|nunca|perch[eé]|why|por qu[eé]|regola|rule|livell|level|segret|error|\?/i.test(
      draft.hook
    );
  const hookNotSlow = !/^(ciao|hello|benvenut|welcome|oggi\s+parliamo|today\s+we)/i.test(
    draft.hook.trim()
  );

  let hookScore = 45;
  const hookFindings: string[] = [];
  if (hookLen >= 18 && hookLen <= 78) {
    hookScore += 22;
    hookFindings.push(`Lunghezza hook ottimale (${hookLen} caratteri) per lettura immediata su mobile.`);
  } else if (hookLen > 78) {
    hookScore += 6;
    hookFindings.push(`Hook lungo (${hookLen} car.): accorcia sotto 78 caratteri per il Frame 1.`);
  } else {
    hookFindings.push(`Hook troppo breve (${hookLen} car.): aggiungi beneficio o tensione concreta.`);
  }
  if (hookHasSpecific) {
    hookScore += 18;
    hookFindings.push('Include un asset o un numero concreto (aumenta stop-rate).');
  } else {
    hookFindings.push(`Inserisci il simbolo ${sym || 'XAUUSD'} o un numero (es. 1%, 1:2) nell’hook.`);
  }
  if (hookHasTrigger) {
    hookScore += 10;
    hookFindings.push('Contiene leva di curiosità / contrasto per fermare lo scroll.');
  } else {
    hookFindings.push('Aggiungi un contrasto netto (es. "Basta...", "Perché...", domanda).');
  }
  if (hookNotSlow) hookScore += 5;
  else hookFindings.push('Evita aperture lente ("Ciao / Oggi parliamo"): entra subito nel tema.');

  // 2. BOT WATCH-TIME & RITMO
  const totalWords =
    draft.format === 'reel'
      ? draft.reelBeats.reduce((acc, b) => acc + countWords(b.visualText) + countWords(b.action), 0)
      : draft.slides.reduce((acc, s) => acc + countWords(s.heading) + countWords(s.body), 0);
  const estimatedReadSec = Number((totalWords / 2.6).toFixed(1));
  const duration = draft.durationSec || 12;
  const pacingRatio = draft.format === 'reel' ? estimatedReadSec / Math.max(1, duration) : 0.85;
  const lastBeat = draft.reelBeats[draft.reelBeats.length - 1];
  const hasLoopBridge =
    draft.format !== 'reel' ||
    Boolean(
      lastBeat &&
        ((sym && lastBeat.voiceover.toUpperCase().includes(sym)) ||
          /link|salva|save|guarda|riguarda|replay|telegram|bio/i.test(
            `${lastBeat.visualText} ${lastBeat.voiceover}`
          ))
    );
  const beatCountOk = draft.format !== 'reel' || draft.reelBeats.length >= 4;

  let watchScore = 40;
  const watchFindings: string[] = [];
  if (duration >= 8 && duration <= 15) {
    watchScore += 20;
    watchFindings.push(`Durata ${duration}s nella fascia ideale per completamento e replay.`);
  }
  if (pacingRatio >= 0.45 && pacingRatio <= 1.2) {
    watchScore += 25;
    watchFindings.push(`Ritmo testi bilanciato (~${estimatedReadSec}s di lettura per ${duration}s video).`);
  } else if (pacingRatio > 1.2) {
    watchScore += 8;
    watchFindings.push(`Testo troppo denso (~${estimatedReadSec}s vs ${duration}s): riduci parole o passa a 15s.`);
  } else {
    watchScore += 12;
    watchFindings.push('Scene un po’ scarne: aggiungi un dettaglio numerico per trattenere lo sguardo.');
  }
  if (beatCountOk) {
    watchScore += 8;
    watchFindings.push(`${draft.reelBeats.length} cambi scena attivi (mantiene alto il ritmo visivo).`);
  }
  if (hasLoopBridge) {
    watchScore += 7;
    watchFindings.push('Chiusura pronta per favorire replay/azione finale.');
  } else {
    watchFindings.push('Collega l’ultima scena alla prima o inserisci invito chiaro a salvare/riguardare.');
  }

  // 3. BOT ENGAGEMENT & INTERAZIONI
  const combinedCopy = `${draft.caption} ${draft.pinnedComment} ${packs.instagram.caption} ${packs.tiktok.caption}`;
  const hasQuestion = /\?/.test(combinedCopy);
  const hasSaveTrigger = /salva|save|guarda|riguarda|checklist|regol|rule|livell|level/i.test(combinedCopy);
  const hasCommentCta = /comment|scriv|dimmi|escribe|tu che|which|quale/i.test(combinedCopy);
  const hasPinned = draft.pinnedComment.trim().length >= 16;

  let engScore = 30;
  const engFindings: string[] = [];
  if (hasQuestion) {
    engScore += 25;
    engFindings.push('Domanda esplicita presente per stimolare i commenti.');
  } else {
    engFindings.push('Manca una domanda diretta in caption o commento fissato.');
  }
  if (hasSaveTrigger) {
    engScore += 20;
    engFindings.push('Valore pratico/salva-post rilevato (aumenta salvataggi e condivisioni).');
  } else {
    engFindings.push('Aggiungi invito a salvare il video come promemoria operativo.');
  }
  if (hasCommentCta) {
    engScore += 15;
    engFindings.push('Invito all’interazione attiva presente nei testi.');
  } else {
    engFindings.push('Inserisci una call-to-action per commentare (es. "Scrivi nei commenti").');
  }
  if (hasPinned) {
    engScore += 10;
    engFindings.push('Commento fissato pronto per guidare la conversazione.');
  } else {
    engFindings.push('Prepara un commento fissato breve per aumentare i click.');
  }

  // 4. BOT REGISTA VISIVO & CANDELE
  const isFullSiteDraft = draft.promoGoal === 'full_site';
  const highImpactCandles =
    isFullSiteDraft || draft.themeId === 'market_terminal' || draft.themeId === 'signal_card';
  let visualScore = 44;
  const visualFindings: string[] = [];
  if (isFullSiteDraft) {
    visualScore += 41;
    visualFindings.push('Tour visivo Sito Completo attivo: griglia 10 strumenti + candele TradingView Live.');
  } else if (highImpactCandles) {
    visualScore += 41;
    visualFindings.push('Candele giapponesi ad alto contrasto in primo piano con Entry/SL/TP visibili.');
  } else if (draft.themeId === 'editorial_gold') {
    visualScore += 20;
    visualFindings.push('Candele visibili ma secondarie: usa "Terminale Grafico" o "Scheda Segnale" per il massimo impatto.');
  } else {
    visualScore += 16;
    visualFindings.push('Tema editoriale ad alto contrasto: puoi attivare "Terminale Grafico" per enfatizzare le candele.');
  }
  if (assetContext && assetContext.price > 0) {
    visualScore += 15;
    visualFindings.push(`Livelli reali collegati (${assetContext.symbol} · R:R ${assetContext.rrStr}).`);
  }

  // 5. BOT ALGORITMI MULTI-PIATTAFORMA
  let algoScore = 25;
  const algoFindings: string[] = [];
  const xLen = packs.x.caption.length;
  const ytHasShorts = /#shorts\b/i.test(`${packs.youtube.title ?? ''} ${packs.youtube.caption}`);
  const igTagsOk = packs.instagram.hashtags.length >= 4 && packs.instagram.hashtags.length <= 8;
  const ttTagsOk = packs.tiktok.hashtags.length >= 3 && packs.tiktok.hashtags.length <= 5;

  if (xLen > 0 && xLen <= 280) {
    algoScore += 20;
    algoFindings.push(`X (Twitter) conforme al limite (${xLen}/280 caratteri).`);
  } else {
    algoFindings.push(`X (Twitter) supera 280 caratteri (${xLen}): accorcia il post principale.`);
  }
  if (ytHasShorts) {
    algoScore += 20;
    algoFindings.push('YouTube Shorts include #Shorts nel titolo/descrizione SEO.');
  } else {
    algoFindings.push('Aggiungi #Shorts nel titolo YouTube per corretta indicizzazione.');
  }
  if (igTagsOk) {
    algoScore += 20;
    algoFindings.push(`Instagram hashtag nella fascia ideale (${packs.instagram.hashtags.length}).`);
  } else {
    algoFindings.push(`Instagram: mantieni tra 4 e 8 hashtag mirati (ora ${packs.instagram.hashtags.length}).`);
  }
  if (ttTagsOk) {
    algoScore += 15;
    algoFindings.push(`TikTok hashtag puliti e mirati (${packs.tiktok.hashtags.length}).`);
  } else {
    algoFindings.push(`TikTok: usa 3–5 hashtag specifici (ora ${packs.tiktok.hashtags.length}).`);
  }

  // 6. BOT COMPLIANCE & ANTI-BAN (VETO)
  const hasDisclaimer =
    /educativ|educational|educativo|consulenza|financial advice|asesoramiento|rischi|risk|riesgo/i.test(
      `${draft.disclaimer} ${packs.instagram.caption} ${packs.tiktok.caption} ${packs.youtube.caption}`
    );
  const complianceScore =
    flaggedTerms.length > 0 ? Math.max(15, 50 - flaggedTerms.length * 15) : hasDisclaimer ? 100 : 62;
  const complianceVerdict: BotVerdict =
    flaggedTerms.length > 0 ? 'veto' : hasDisclaimer ? 'optimal' : 'improve';
  const complianceFindings: string[] = [];
  if (flaggedTerms.length > 0) {
    complianceFindings.push(`BLOCCO ANTI-BAN: parole a rischio rilevate (${flaggedTerms.join(', ')}).`);
  } else {
    complianceFindings.push('Zero promesse di guadagno, zero claim vietati e zero menzioni obsolete (Axi / 300€).');
  }
  if (hasDisclaimer) {
    complianceFindings.push('Disclaimer rischio presente su tutte le descrizioni principali.');
  } else {
    complianceFindings.push('Manca il disclaimer rischio obbligatorio sulle descrizioni social.');
  }

  const clampScore = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
  const makeVerdict = (s: number): BotVerdict => (s >= 82 ? 'optimal' : 'improve');

  const bots: ReelBotReport[] = [
    {
      id: 'hook_master',
      name: 'Bot Hook 3s',
      role: 'Stop-rate & apertura',
      score: clampScore(hookScore),
      verdict: makeVerdict(hookScore),
      summary: hookScore >= 82 ? 'Hook forte e diretto' : 'Hook migliorabile',
      findings: hookFindings,
      fixLabel: hookScore >= 82 ? undefined : lang === 'en' ? 'Sharpen hook' : 'Rafforza Hook',
    },
    {
      id: 'watch_time',
      name: 'Bot Watch-Time',
      role: 'Ritmo & loop replay',
      score: clampScore(watchScore),
      verdict: makeVerdict(watchScore),
      summary: watchScore >= 82 ? 'Ritmo ad alta ritenzione' : 'Ritmo da bilanciare',
      findings: watchFindings,
      fixLabel: watchScore >= 82 ? undefined : lang === 'en' ? 'Optimize pacing' : 'Ottimizza Ritmo',
    },
    {
      id: 'engagement',
      name: 'Bot Engagement',
      role: 'Commenti & salvataggi',
      score: clampScore(engScore),
      verdict: makeVerdict(engScore),
      summary: engScore >= 82 ? 'Pronto per interazioni' : 'Aggiungi trigger interazione',
      findings: engFindings,
      fixLabel: engScore >= 82 ? undefined : lang === 'en' ? 'Boost engagement' : 'Aumenta Interazioni',
    },
    {
      id: 'visual_candles',
      name: 'Bot Candele & Regia',
      role: 'Contrasto & grafico',
      score: clampScore(visualScore),
      verdict: makeVerdict(visualScore),
      summary: highImpactCandles ? 'Candele in primo piano' : 'Candele potenziabili',
      findings: visualFindings,
      fixLabel: highImpactCandles ? undefined : lang === 'en' ? 'Highlight candles' : 'Evidenzia Candele',
    },
    {
      id: 'algorithm_fit',
      name: 'Bot Algoritmi',
      role: 'IG · TikTok · YT · X',
      score: clampScore(algoScore),
      verdict: makeVerdict(algoScore),
      summary: algoScore >= 82 ? '4 piattaforme ottimizzate' : 'Rifinisci limiti e tag',
      findings: algoFindings,
      fixLabel: algoScore >= 82 ? undefined : lang === 'en' ? 'Sync 4 platforms' : 'Adatta 4 Piattaforme',
    },
    {
      id: 'compliance_shield',
      name: 'Bot Anti-Ban [VETO]',
      role: 'Regole trading & policy',
      score: clampScore(complianceScore),
      verdict: complianceVerdict,
      summary:
        flaggedTerms.length > 0
          ? 'VETO attivo: rimuovi claim'
          : hasDisclaimer
            ? 'In regola su tutte le piattaforme'
            : 'Aggiungi disclaimer',
      findings: complianceFindings,
      fixLabel: complianceVerdict === 'optimal' ? undefined : lang === 'en' ? 'Fix compliance' : 'Metti in Regola',
    },
  ];

  const overallScore = clampScore(
    bots.reduce((acc, b) => acc + b.score, 0) / bots.length
  );
  const hasVeto = flaggedTerms.length > 0;

  return {
    overallScore,
    hasVeto,
    readyToPublish: !hasVeto && overallScore >= 75,
    bots,
    flaggedTerms,
    estimatedReadSec,
    recommendedLoopReady: hasLoopBridge,
  };
}

export function applySingleBotOptimization(
  draft: PromoDraft,
  botId: ReelBotId,
  assetContext?: PromoAssetContext
): PromoDraft {
  const sym = (assetContext?.symbol || draft.assetSymbol || 'XAUUSD').toUpperCase();
  const lang = draft.language;
  let next: PromoDraft = { ...draft };

  if (botId === 'hook_master') {
    const isFull = draft.promoGoal === 'full_site';
    const newHook = isFull
      ? lang === 'en'
        ? 'Stop using 6 apps: inside the full APM Trading Lab (10 tools)'
        : lang === 'es'
          ? 'Deja de usar 6 apps: todo APM Trading Lab (10 secciones)'
          : 'Basta 6 app diverse: tutto APM Trading Lab in 1 sito'
      : lang === 'en'
        ? `Stop trading ${sym} blindly: check these 3 levels first`
        : lang === 'es'
          ? `Deja de operar ${sym} sin plan: mira estos 3 niveles`
          : `Basta entrare su ${sym} a caso: guarda questi 3 livelli`;
    next.hook = newHook;
    if (next.reelBeats.length > 0) {
      next.reelBeats = next.reelBeats.map((b, i) =>
        i === 0 ? { ...b, visualText: newHook } : b
      );
    }
    if (next.slides.length > 0) {
      next.slides = next.slides.map((s, i) =>
        i === 0 ? { ...s, heading: newHook } : s
      );
    }
  } else if (botId === 'watch_time') {
    const targetDur = draft.durationSec === 8 ? 12 : draft.durationSec;
    const step = targetDur / Math.max(1, next.reelBeats.length || 4);
    next.durationSec = targetDur;
    next.reelBeats = next.reelBeats.map((b, i, arr) => {
      const startSec = Number((i * step).toFixed(1));
      const endSec = Number(((i + 1) * step).toFixed(1));
      const isLast = i === arr.length - 1;
      return {
        ...b,
        startSec,
        endSec,
        secondRange: `0:${String(Math.floor(startSec)).padStart(2, '0')} - 0:${String(Math.floor(endSec)).padStart(2, '0')}`,
        voiceover:
          isLast && !/salva|save|bio|telegram|replay/i.test(b.voiceover)
            ? lang === 'en'
              ? `Save this ${sym} breakdown and replay it before your next session.`
              : lang === 'es'
                ? `Guarda este análisis de ${sym} y revísalo antes de operar.`
                : `Salva questo video su ${sym} e riguardalo prima della prossima sessione.`
            : b.voiceover,
      };
    });
  } else if (botId === 'engagement') {
    const prompt =
      lang === 'en'
        ? `Save this ${sym} checklist for later — would you take this setup or wait? Comment below.`
        : lang === 'es'
          ? `Guarda este checklist de ${sym} — ¿entrarías o esperarías? Escríbelo abajo.`
          : `Salva questo video su ${sym} — tu entreresti o aspetteresti? Scrivilo nei commenti.`;
    if (!/\?/.test(next.caption)) {
      next.caption = `${next.caption.trim()}\n\n${prompt}`;
    }
    next.pinnedComment =
      lang === 'en'
        ? `Question: ${prompt}`
        : lang === 'es'
          ? `Pregunta: ${prompt}`
          : `Domanda rapida: ${prompt}`;
  } else if (botId === 'visual_candles') {
    const upgradedTheme: PromoThemeId =
      draft.promoGoal === 'telegram'
        ? 'signal_card'
        : draft.promoGoal === 'full_site'
          ? 'editorial_gold'
          : 'market_terminal';
    next.themeId = upgradedTheme;
  } else if (botId === 'compliance_shield') {
    next.hook = scrubAntiBanText(next.hook);
    next.subtitle = scrubAntiBanText(next.subtitle);
    next.caption = scrubAntiBanText(next.caption);
    next.pinnedComment = scrubAntiBanText(next.pinnedComment);
    next.ctaText = scrubAntiBanText(next.ctaText);
    next.disclaimer = getGoalDefaultDisclaimer(lang);
    next.reelBeats = next.reelBeats.map((b) => ({
      ...b,
      visualText: scrubAntiBanText(b.visualText),
      action: scrubAntiBanText(b.action),
      voiceover: scrubAntiBanText(b.voiceover),
    }));
    next.slides = next.slides.map((s) => ({
      ...s,
      kicker: scrubAntiBanText(s.kicker),
      heading: scrubAntiBanText(s.heading),
      body: scrubAntiBanText(s.body),
    }));
    if (!/educativ|educational|educativo|risk|rischi/i.test(next.caption)) {
      next.caption = `${next.caption}\n\n${next.disclaimer}`;
    }
  }

  // Always rebuild clean 4-platform packs after any bot fix (ensures Algorithm Fit sync)
  next.platformPacks = buildPlatformCopyPacks(next, assetContext);
  return next;
}

export function optimizeDraftWithAllBots(
  draft: PromoDraft,
  assetContext?: PromoAssetContext
): PromoDraft {
  const order: ReelBotId[] = [
    'compliance_shield',
    'hook_master',
    'watch_time',
    'engagement',
    'visual_candles',
    'algorithm_fit',
  ];
  let current = draft;
  for (const id of order) {
    const audit = auditReelWithBotSquad(current, assetContext);
    const bot = audit.bots.find((b) => b.id === id);
    if (bot && (bot.verdict !== 'optimal' || id === 'algorithm_fit')) {
      current = applySingleBotOptimization(current, id, assetContext);
    }
  }
  return current;
}
