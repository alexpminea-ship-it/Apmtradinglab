import type {
  AppLanguage,
  AppSection,
  ExperienceLevel,
  MarketCategory,
  ScenarioBias,
  TechnicalStructure,
} from '../types/trading.ts';

export const LANGUAGE_OPTIONS: Array<{
  code: AppLanguage;
  shortLabel: string;
  label: string;
}> = [
  { code: 'it', shortLabel: 'IT', label: 'Italiano' },
  { code: 'en', shortLabel: 'EN', label: 'English' },
  { code: 'es', shortLabel: 'ES', label: 'Español' },
];

export interface UITranslations {
  appSubtitle: string;
  riskWarningLabel: string;
  riskWarningText: string;
  zeroFundsTitle: string;
  zeroFundsDesc: string;
  activeAssetLabel: string;
  marketSelectorAria: string;
  languageLabel: string;
  languageAria: string;
  openMenuAria: string;
  closeMenuAria: string;
  footerCopyright: string;
  accountBtnSignedInPrefix: string;
  accountBtnComplete: string;
  accountBtnCompleteShort: string;
  accountBtnGuest: string;
  accountBtnGuestShort: string;
  nav: Record<AppSection, { label: string; shortLabel: string }>;
  navCategories: {
    trading: string;
    education: string;
    operator: string;
  };
  markets: Record<MarketCategory, string>;
  structures: Record<TechnicalStructure, string>;
  biases: Record<ScenarioBias, string>;
  experienceLevels: Record<ExperienceLevel, string>;
  sessions: Record<'Londra' | 'New York' | 'Asia', string>;
  gate: {
    kicker: string;
    title: string;
    p1Lead: string;
    p1Body: string;
    p2Lead: string;
    p2Bold1: string;
    p2Mid: string;
    p2Bold2: string;
    p2Tail: string;
    p3: string;
    checkbox: string;
    legalBtn: string;
    acceptBtn: string;
  };
  chart: {
    ariaLabel: string;
    interactiveMode: string;
    tvMode: string;
    scenarioPrefix: string;
    timeframeAria: string;
    indicatorsAria: string;
    tvWidgetHeader: string;
    backToInternal: string;
    observationLabel: string;
    invalidationLabel: string;
    keyLevelLabel: string;
    svgAria: string;
  };
  scanner: {
    ariaLabel: string;
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    searchAria: string;
    tfFilterAria: string;
    tfAll: string;
    tfPrefix: string;
    structureFilterAria: string;
    structureAll: string;
    emptyState: string;
    resetFilters: string;
    colAsset: string;
    colMarketTf: string;
    colStructure: string;
    colObservation: string;
    colInvalidation: string;
    colRR: string;
    colConfluence: string;
    scenarioPrefix: string;
    analyzeBtn: string;
    confluenceWord: string;
    zoneShort: string;
    invShort: string;
  };
  confluence: {
    ariaLabel: string;
    headerTag: string;
    conditionsMetSuffix: string;
    simulateBtnPrefix: string;
    levelsHeading: string;
    staticRes: string;
    staticSup: string;
    ema20: string;
    ema50: string;
    invalidation: string;
    momentumHeading: string;
    rsiLabel: string;
    trendStrengthLabel: string;
    sessionActive: string;
    sessionLow: string;
    verificationHeading: string;
    condMetAria: string;
    condUnmetAria: string;
    didacticNotePrefix: string;
    highConfluence: string;
    modConfluence: string;
    lowConfluence: string;
  };
  calculator: {
    ariaCalc: string;
    title: string;
    subtitle: string;
    capitalLabel: string;
    instrumentLabel: string;
    riskPctLabel: string;
    entryLabel: string;
    stopLabel: string;
    targetLabel: string;
    riskMoney: string;
    theoreticalRR: string;
    theoreticalPotential: string;
    sizeUnits: string;
    lotsMicro: string;
    breakevenWR: string;
    ariaSim: string;
    simTitle: string;
    simSubtitle: string;
    newSequence: string;
    winRateLabel: string;
    avgRRLabel: string;
    equityAria: string;
    finalCapital: string;
    netChange: string;
    maxDrawdown: string;
    expectancy: string;
    simSummary: (wins: number, losses: number, streak: number) => string;
    errors: {
      invalidCapital: string;
      invalidRisk: string;
      invalidPrices: string;
      zeroStopDistance: string;
      invalidBullishTarget: string;
      invalidBearishTarget: string;
    };
  };
  strategy: {
    ariaBuilder: string;
    title: string;
    subtitle: string;
    tabsAria: string;
    steps: [string, string, string, string];
    nameLabel: string;
    marketLabel: string;
    tfLabel: string;
    entryLabel: string;
    filterLabel: string;
    invalidationLabel: string;
    targetLabel: string;
    riskLabel: string;
    maxDailyLabel: string;
    psychologyLabel: string;
    defaults: {
      name: string;
      entry: string;
      filter: string;
      invalidation: string;
      target: string;
      psychology: string;
    };
    errorRequired: string;
    savedToast: (name: string) => string;
    backBtn: string;
    nextBtn: string;
    saveBtn: string;
    savedListAria: string;
    savedListTitle: string;
    savedListSubtitle: string;
    riskWord: string;
    perDaySuffix: string;
    deleteAria: (name: string) => string;
    entryShort: string;
    invalidationShort: string;
    targetShort: string;
    disciplineShort: string;
  };
  academy: {
    ariaModules: string;
    title: string;
    subtitle: string;
    readingPrefix: string;
    keyPointsHeading: string;
    practicalExamplePrefix: string;
    checklistAria: string;
    checklistTitle: string;
    completedSuffix: string;
    resetBtn: string;
    allDoneMsg: string;
    pendingMsg: string;
    diagrams: {
      falseBreakoutAria: string;
      keyResistance: string;
      falseBreakoutLabel: string;
      validBreakoutLabel: string;
      smallCapAria: string;
      smallCapTitle: string;
      risk2: string;
      risk15: string;
      oroForexAria: string;
      londonNyWindow: string;
      pullbackEma: string;
      cycleAria: string;
      cycleSteps: [string, string, string, string];
    };
  };
  broker: {
    ariaNotice: string;
    noticeTitle: string;
    noticeText: string;
    transparencyBtn: string;
    manageLinksBtn: string;
    minDepositLabel: string;
    platformsLabel: string;
    externalDisclaimer: string;
    tableAria: string;
    tableTitle: string;
    colType: string;
    colPartner: string;
    colDeposit: string;
    colPlatforms: string;
    colAccess: string;
    partnerLinkShort: string;
  };
  legal: {
    ariaSection: string;
    title: string;
    subtitle: string;
    tabsAria: string;
    lastUpdatedPrefix: string;
    docTitles: {
      termini: string;
      privacy: string;
      rischi: string;
      affiliazioni: string;
    };
  };
  admin: {
    lockAria: string;
    lockTitle: string;
    lockSubtitle: string;
    editorAria: string;
    editorTitle: string;
    editorSubtitle: string;
    resetDefaults: string;
    cardLabelPrefix: string;
    categoryTitleLabel: string;
    brokerNameLabel: string;
    partnerUrlLabel: string;
    minDepositLabel: string;
    platformsLabel: string;
    regulationLabel: string;
    highlightsLabel: string;
    saveChangesBtn: string;
    savedNotice: string;
    resetNotice: string;
    ownerDirectoryTitle: string;
    ownerDirectoryDescLoggedIn: string;
    ownerDirectoryDescGuest: string;
    ownerDirectoryOpenBtn: string;
    ownerDirectorySignInBtn: string;
  };
  account: {
    checking: string;
    guestAria: string;
    guestTitle: string;
    guestSubtitle: string;
    benefit1: string;
    benefit2: string;
    benefit3: string;
    connectingGoogle: string;
    googleBtn: string;
    profileAria: string;
    accountPrefix: string;
    completeTitle: string;
    verifiedFallback: string;
    registeredBadge: string;
    signOutBtn: string;
    studyLevel: string;
    preferredMarket: string;
    syncedStrategies: string;
    nameLabel: string;
    namePlaceholder: string;
    expLabel: string;
    marketLabel: string;
    termsConfirm: string;
    savingBtn: string;
    updateBtn: string;
    completeBtn: string;
    errNameLength: string;
    errTermsRequired: string;
    updatedToast: string;
    completedToast: string;
    errSaveGeneric: string;
    errSaveUnexpected: string;
    errGoogleCancelled: string;
    errGoogleGeneric: string;
    ownerBadge: string;
    openOwnerPanelBtn: string;
    openUsersListBtn: string;
  };
  ownerPanel: {
    ariaSection: string;
    badge: string;
    title: string;
    subtitle: string;
    refreshBtn: string;
    loading: string;
    loadError: string;
    kpiVisits: string;
    kpiUniqueVisitors: string;
    kpiRegisteredUsers: string;
    kpiPartnerClicks: string;
    tabOverview: string;
    tabUsers: string;
    tabEvents: string;
    tabAutoBot: string;
    exportUsersCsv: string;
    exportEventsCsv: string;
    sectionsTitle: string;
    breakdownTitle: string;
    languagesLabel: string;
    devicesLabel: string;
    desktopLabel: string;
    mobileLabel: string;
    partnerClicksTitle: string;
    noPartnerClicks: string;
    searchUsersPlaceholder: string;
    colUser: string;
    colEmail: string;
    colLevel: string;
    colMarket: string;
    colStrategies: string;
    colRegisteredAt: string;
    noUsers: string;
    eventFilterAll: string;
    colTime: string;
    colEvent: string;
    colSection: string;
    colDetail: string;
    colVisitor: string;
    colDeviceLang: string;
    colAction: string;
    deleteEventAria: string;
    noEvents: string;
    eventTypes: {
      visit: string;
      section_view: string;
      registration_view: string;
      registration_started: string;
      registration_abandoned: string;
      user_registered: string;
      user_login: string;
      partner_click: string;
      strategy_saved: string;
    };
  };
  ownerBot: {
    badge: string;
    title: string;
    subtitle: string;
    disclaimer: string;
    statusActive: string;
    statusPaused: string;
    statusHalted: string;
    startBtn: string;
    pauseBtn: string;
    scanNowBtn: string;
    closeAllBtn: string;
    resetBtn: string;
    exportTradesCsv: string;
    kpiEquity: string;
    kpiBalance: string;
    kpiFloating: string;
    kpiWinRate: string;
    kpiNetReturn: string;
    kpiDrawdown: string;
    kpiScans: string;
    configTitle: string;
    initialCapitalLabel: string;
    riskPctLabel: string;
    maxPositionsLabel: string;
    minConfluenceLabel: string;
    minRRLabel: string;
    dailyDdLimitLabel: string;
    marketFilterLabel: string;
    tfFilterLabel: string;
    equityCurveTitle: string;
    openPositionsTitle: string;
    noOpenPositions: string;
    historyTitle: string;
    noHistory: string;
    decisionLogTitle: string;
    noLogs: string;
    closeTradeBtn: string;
    colSymbol: string;
    colDir: string;
    colEntryLive: string;
    colSlTp: string;
    colSizeRisk: string;
    colPnlPips: string;
    colStatus: string;
    colRationale: string;
    colClosedAt: string;
    statusLabels: {
      OPEN: string;
      TP_HIT: string;
      SL_HIT: string;
      CLOSED_MANUAL: string;
    };
    tfAll: string;
    syncCloudSaved: string;
    ddHaltedBanner: string;
    modeAutonomousBadge: string;
    modeRulesBadge: string;
    modeAutonomousDesc: string;
    modeRulesDesc: string;
    enableRulesBtn: string;
    editRulesBtn: string;
    hideRulesBtn: string;
    disableRulesBtn: string;
    autoSummaryLabel: string;
    autoSlotsLabel: string;
    autoRiskLabel: string;
    autoCadenceLabel: string;
    autoStrategyLabel: string;
  };
}

export const TRANSLATIONS: Record<AppLanguage, UITranslations> = {
  it: {
    appSubtitle: 'Suite Educativa Multi-Mercato',
    riskWarningLabel: 'Avviso sui rischi:',
    riskWarningText:
      'APM Trading Lab è uno strumento esclusivamente educativo e di analisi tecnica. Non fornisce consulenza finanziaria né gestisce capitali. Il trading su CFD, Forex e Crypto comporta un elevato rischio di perdita del capitale.',
    zeroFundsTitle: 'Zero Raccolta Fondi',
    zeroFundsDesc:
      'Nessun wallet interno o deposito. Contenuti a solo scopo formativo.',
    activeAssetLabel: 'Asset attivo:',
    marketSelectorAria: 'Selettore rapido mercati',
    languageLabel: 'Lingua',
    languageAria: 'Seleziona lingua interfaccia',
    openMenuAria: 'Apri menu',
    closeMenuAria: 'Chiudi menu',
    footerCopyright:
      '© 2026 APM Trading Lab · Piattaforma Formativa Multi-Mercato',
    accountBtnSignedInPrefix: 'Account: ',
    accountBtnComplete: 'Completa Registrazione',
    accountBtnCompleteShort: 'Completa',
    accountBtnGuest: 'Registrati / Accedi',
    accountBtnGuestShort: 'Registrati',
    navCategories: {
      trading: 'Operatività & Analisi (Clienti)',
      education: 'Formazione, Profilo & Info',
      operator: '👑 Area Operatore (Admin)',
    },
    nav: {
      dashboard: { label: 'Dashboard Conti', shortLabel: 'Dashboard' },
      analisi: { label: 'Grafici & Scanner', shortLabel: 'Mercati' },
      calcolatore: { label: 'Calcolatore R:R', shortLabel: 'Calcoli' },
      strategia: { label: 'Strategy Builder', shortLabel: 'Strategia' },
      journal: { label: 'Trading Journal', shortLabel: 'Journal' },
      social: { label: 'Social Demo', shortLabel: 'Social' },
      academy: { label: 'Academy & Guide', shortLabel: 'Academy' },
      broker: { label: 'Broker Affiliato', shortLabel: 'Broker' },
      account: { label: 'Account / Registrati', shortLabel: 'Account' },
      legale: { label: 'Legale & Rischi', shortLabel: 'Legale' },
      impostazioni: { label: 'Impostazioni Owner', shortLabel: 'Owner' },
      waitlist: { label: "Lista d'Attesa Lancio 🚀", shortLabel: 'Waitlist' },
      bot_preview: { label: 'Anteprima Bot Demo', shortLabel: 'Bot Demo' },
      referral: { label: 'Invite Friends & Rewards', shortLabel: 'Invite' },
      premium: { label: 'Premium Unlocks', shortLabel: 'Premium' },
      bot: { label: 'Trading Bot AI', shortLabel: 'Bot AI' },
      owner: { label: 'Dashboard Analisi & Utenti', shortLabel: 'Analisi' },
    },
    markets: {
      Tutti: 'Tutti',
      Forex: 'Forex',
      Metalli: 'Metalli',
      'Materie Prime': 'Materie Prime',
      Crypto: 'Crypto',
      Azioni: 'Azioni',
    },
    structures: {
      'Breakout con volume': 'Breakout con volume',
      'Pullback su EMA/Supporto': 'Pullback su EMA/Supporto',
      'Test livello chiave': 'Test livello chiave',
      'Rottura struttura': 'Rottura struttura',
    },
    biases: {
      Rialzista: 'Rialzista',
      Ribassista: 'Ribassista',
      Neutrale: 'Neutrale',
    },
    experienceLevels: {
      Principiante: 'Principiante',
      Intermedio: 'Intermedio',
      Avanzato: 'Avanzato',
    },
    sessions: {
      Londra: 'Londra',
      'New York': 'New York',
      Asia: 'Asia',
    },
    gate: {
      kicker: 'Accesso Informativo · APM Trading Lab',
      title: 'Dichiarazione di Scopo Esclusivamente Educativo',
      p1Lead: 'APM Trading Lab',
      p1Body:
        'è una suite didattica di analisi tecnica multi-mercato. Tutti i grafici, gli scenari tecnici, i punteggi di confluenza e le simulazioni statistiche presenti hanno finalità esclusivamente formative.',
      p2Lead: 'La piattaforma',
      p2Bold1: 'non fornisce consulenza finanziaria',
      p2Mid: ', non emette segnali di acquisto o vendita garantiti,',
      p2Bold2: 'non gestisce capitali',
      p2Tail: 'e non dispone di wallet o sistemi di deposito interni.',
      p3: 'Il trading su CFD, Forex, Metalli, Materie Prime e Crypto comporta un elevato rischio di perdita del capitale.',
      checkbox:
        'Confermo di aver compreso che APM Trading Lab ha scopo esclusivamente formativo e analitico e non costituisce consulenza finanziaria.',
      legalBtn: 'Informativa Rischi e Termini',
      acceptBtn: 'Ho compreso e accedi agli strumenti',
    },
    chart: {
      ariaLabel: 'Grafico Interattivo Multi-Asset',
      interactiveMode: 'Grafico Interattivo',
      tvMode: 'Widget TradingView',
      scenarioPrefix: 'Scenario:',
      timeframeAria: 'Seleziona Timeframe',
      indicatorsAria: 'Indicatori tecnici',
      tvWidgetHeader: 'Widget ufficiale TradingView',
      backToInternal: 'Torna al grafico interno',
      observationLabel: 'Osservazione:',
      invalidationLabel: 'Invalidazione:',
      keyLevelLabel: 'Livello Chiave',
      svgAria: 'Grafico a candele didattico per',
    },
    scanner: {
      ariaLabel: 'Scanner Tecnico Multi-Mercato',
      title: 'Scanner Tecnico Multi-Mercato',
      subtitle:
        'Seleziona una riga per ispezionare livelli statici, confluenza indicatori e scenario didattico.',
      searchPlaceholder: 'Cerca simbolo o asset...',
      searchAria: 'Cerca asset nello scanner',
      tfFilterAria: 'Filtra per Timeframe',
      tfAll: 'Timeframe: Tutti',
      tfPrefix: 'Timeframe: ',
      structureFilterAria: 'Filtra per Struttura Tecnica',
      structureAll: 'Struttura: Tutte',
      emptyState: 'Nessun asset corrisponde ai filtri selezionati nello scanner.',
      resetFilters: 'Ripristina filtri scanner',
      colAsset: 'Asset',
      colMarketTf: 'Mercato / TF',
      colStructure: 'Struttura Tecnica',
      colObservation: 'Zona di Osservazione',
      colInvalidation: 'Invalidazione',
      colRR: 'R:R Teorico',
      colConfluence: 'Confluenza',
      scenarioPrefix: 'Scenario ',
      analyzeBtn: 'Analizza',
      confluenceWord: 'Confluenza',
      zoneShort: 'Zona:',
      invShort: 'Inv:',
    },
    confluence: {
      ariaLabel: 'Analizzatore Livelli e Confluenze',
      headerTag: 'Analizzatore Livelli & Confluenze',
      conditionsMetSuffix: 'condizioni tecniche presenti',
      simulateBtnPrefix: 'Simula Risk/Size su',
      levelsHeading: 'Livelli Statici e Dinamici',
      staticRes: 'Resistenze Statiche',
      staticSup: 'Supporti Statici',
      ema20: 'EMA 20 Dinamica',
      ema50: 'EMA 50 Dinamica',
      invalidation: 'Invalidazione Tecnica',
      momentumHeading: 'Forza del Trend, RSI e Sessioni',
      rsiLabel: 'Oscillatore RSI(14)',
      trendStrengthLabel: 'Forza Strutturale Trend',
      sessionActive: 'Sessione attiva',
      sessionLow: 'Bassa attività',
      verificationHeading: 'Verifica Oggettiva Confluenze',
      condMetAria: 'Condizione presente',
      condUnmetAria: 'Condizione assente',
      didacticNotePrefix: 'Nota didattica sullo scenario:',
      highConfluence: 'Alta confluenza tecnica',
      modConfluence: 'Confluenza moderata',
      lowConfluence: 'Bassa confluenza tecnica',
    },
    calculator: {
      ariaCalc: 'Calcolatore Position Size e Rischio Rendimento',
      title: 'Calcolatore R:R & Position Size',
      subtitle:
        'Calcolo didattico per piccoli capitali (da 10 €) fino a conti strutturati.',
      capitalLabel: 'Capitale Simulato (€)',
      instrumentLabel: 'Strumento di Studio',
      riskPctLabel: 'Rischio per Scenario (%)',
      entryLabel: 'Livello Osservazione',
      stopLabel: 'Invalidazione (Stop)',
      targetLabel: 'Target Tecnico',
      riskMoney: 'Rischio Monetario',
      theoreticalRR: 'Rapporto R:R Teorico',
      theoreticalPotential: 'Potenziale Teorico',
      sizeUnits: 'Dimensione (Unità)',
      lotsMicro: 'Lotti Standard / Micro',
      breakevenWR: 'Win Rate Pareggio',
      ariaSim: 'Simulatore Statistico su 50 Operazioni',
      simTitle: 'Simulatore Statistico (50 Operazioni)',
      simSubtitle:
        'Simulazione didattica di varianza ed expectancy matematica.',
      newSequence: 'Nuova sequenza',
      winRateLabel: 'Win Rate Storico (%)',
      avgRRLabel: 'R:R Medio Reale',
      equityAria: 'Curva simulata di capitale su 50 operazioni',
      finalCapital: 'Capitale Finale',
      netChange: 'Variazione Netta',
      maxDrawdown: 'Max Drawdown',
      expectancy: 'Expectancy (R)',
      simSummary: (wins, losses, streak) =>
        `Esito simulato: ${wins} esiti positivi · ${losses} stop tecnici · Serie negativa massima: ${streak} operazioni consecutive. Simulazione puramente didattica.`,
      errors: {
        invalidCapital: 'Inserisci un capitale didattico maggiore di 0 €.',
        invalidRisk:
          'Il rischio percentuale deve essere compreso tra 0.1% e 100%.',
        invalidPrices: 'I livelli di prezzo devono essere numeri positivi.',
        zeroStopDistance:
          'Il livello di invalidazione (Stop Loss) deve essere diverso dal prezzo di ingresso.',
        invalidBullishTarget:
          'In uno scenario rialzista il target tecnico deve essere superiore al livello di ingresso.',
        invalidBearishTarget:
          'In uno scenario ribassista il target tecnico deve essere inferiore al livello di ingresso.',
      },
    },
    strategy: {
      ariaBuilder: 'Costruttore di Strategia Guidato',
      title: 'Strategy Builder — Costruttore Guidato',
      subtitle:
        'Definisci regole oggettive per generare la tua Scheda Strategia Personale didattica.',
      tabsAria: 'Passaggi Strategy Builder',
      steps: [
        '01. Mercato & Contesto',
        '02. Regole di Ingresso',
        '03. Invalidazione & Target',
        '04. Rischio & Disciplina',
      ],
      nameLabel: 'Nome della Scheda Strategia',
      marketLabel: 'Mercato di Riferimento',
      tfLabel: 'Timeframe Primario',
      entryLabel: 'Condizione di Ingresso / Zona di Osservazione',
      filterLabel: 'Filtri di Confluenza Richiesti',
      invalidationLabel: 'Regola di Invalidazione Tecnica (Stop Loss)',
      targetLabel: 'Regola Target Tecnico & Gestione Uscita',
      riskLabel: 'Rischio Massimo per Scenario (%)',
      maxDailyLabel: 'Limite Massime Analisi Giornaliere',
      psychologyLabel: 'Regola di Disciplina & Condizioni di Esclusione',
      defaults: {
        name: 'Setup Pullback Strutturale',
        entry:
          'Chiusura candela sopra/sotto EMA 20 in confluenza con supporto/resistenza statico.',
        filter:
          'Minimo 4/5 confluenze tecniche · Volume >= 1.2x media · RSI non in eccesso.',
        invalidation:
          'Oltre l’ultimo massimo/minimo strutturale di swing su timeframe di riferimento.',
        target:
          'Livello statico opposto con rapporto R:R teorico minimo 1:2.0.',
        psychology:
          'Nessuna analisi attiva durante rilasci macro ad alta volatilità.',
      },
      errorRequired:
        'Compila il nome della scheda, la regola di ingresso e la regola di invalidazione.',
      savedToast: (name) => `Scheda "${name}" salvata.`,
      backBtn: 'Indietro',
      nextBtn: 'Prossimo Step',
      saveBtn: 'Salva Scheda Strategia',
      savedListAria: 'Schede Strategia Personali Salvate',
      savedListTitle: 'Schede Strategia Personali',
      savedListSubtitle:
        'Salvate localmente nel browser (e nel cloud se registrato) come riferimento operativo personale.',
      riskWord: 'Rischio',
      perDaySuffix: '/giorno',
      deleteAria: (name) => `Elimina strategia ${name}`,
      entryShort: 'Ingresso:',
      invalidationShort: 'Invalidazione:',
      targetShort: 'Target:',
      disciplineShort: 'Disciplina:',
    },
    academy: {
      ariaModules: 'Academy e Guide Operative',
      title: 'Academy & Guide Operative',
      subtitle:
        'Moduli tecnici pratici su struttura di mercato, gestione del rischio e disciplina.',
      readingPrefix: 'Lettura',
      keyPointsHeading: 'Punti Chiave Operativi',
      practicalExamplePrefix: 'Esempio Pratico di Studio:',
      checklistAria: 'Checklist Pre-Operazione',
      checklistTitle: 'Checklist Pre-Operazione',
      completedSuffix: 'verifiche completate',
      resetBtn: 'Azzera',
      allDoneMsg:
        'Tutte le verifiche didattiche risultano complete per lo scenario in esame.',
      pendingMsg:
        'Completa tutte le verifiche oggettive prima di annotare lo scenario nel tuo diario di studio.',
      diagrams: {
        falseBreakoutAria:
          'Schema didattico confronto tra breakout valido e falso breakout',
        keyResistance: 'Resistenza Chiave',
        falseBreakoutLabel: 'Falso Breakout (Wick + rientro)',
        validBreakoutLabel: 'Chiusura Confermata + Volume',
        smallCapAria:
          'Grafico comparativo tenuta capitale con rischio 2 percento rispetto a 15 percento',
        smallCapTitle: 'Impatto di 6 Stop Consecutivi su 100€',
        risk2: 'Rischio 2%: ~88.6€',
        risk15: 'Rischio 15%: ~37.7€',
        oroForexAria:
          'Schema struttura pullback su EMA durante sessione Londra New York',
        londonNyWindow: 'Finestra Londra / NY',
        pullbackEma: 'Pullback su EMA',
        cycleAria: 'Ciclo operativo di disciplina in quattro fasi',
        cycleSteps: ['Analisi', 'Confluenza', 'Calcolo R:R', 'Diario'],
      },
    },
    broker: {
      ariaNotice: 'Informativa Affiliazione e Trasparenza',
      noticeTitle: 'Informativa Affiliazione:',
      noticeText:
        "alcuni link presenti in questa sezione sono link partner/IB. L'apertura di un conto tramite questi link può generare un compenso di affiliazione per APM Trading Lab (il contratto IB prevede un possibile markup fino a 2 pip sugli spread).",
      transparencyBtn: 'Trasparenza Affiliazioni',
      manageLinksBtn: 'Gestisci Link (Admin)',
      minDepositLabel: 'Deposito minimo',
      platformsLabel: 'Piattaforme',
      externalDisclaimer:
        'Sito esterno indipendente · Nessuna raccolta fondi su APM Trading Lab',
      tableAria: 'Tabella comparativa trasparente partner',
      tableTitle: 'Riepilogo Comparativo Piattaforme Esterne',
      colType: 'Tipologia',
      colPartner: 'Nome Partner',
      colDeposit: 'Deposito Indicativo',
      colPlatforms: 'Piattaforme Supportate',
      colAccess: 'Accesso Esterno',
      partnerLinkShort: 'Link Partner',
    },
    legal: {
      ariaSection: 'Documentazione Legale e Compliance',
      title: 'Centro Legale & Trasparenza',
      subtitle:
        'Termini di Servizio, Privacy Policy, Informativa sui Rischi e Trasparenza Affiliazioni.',
      tabsAria: 'Sezioni legali',
      lastUpdatedPrefix: 'Ultimo aggiornamento:',
      docTitles: {
        termini: 'Termini di Servizio',
        privacy: 'Privacy Policy',
        rischi: 'Informativa sui Rischi',
        affiliazioni: 'Trasparenza Affiliazioni',
      },
    },
    admin: {
      lockAria: 'Accesso Pannello Gestione Link Partner',
      lockTitle: 'Gestione Link Partner (Impostazioni)',
      lockSubtitle: 'Area riservata al titolare autenticato.',
      editorAria: 'Editor Link Partner e Broker',
      editorTitle: 'Pannello Gestione Link Partner',
      editorSubtitle:
        'Personalizza nomi dei broker, URL affiliati/IB, depositi indicativi e testi delle schede senza modificare il codice.',
      resetDefaults: 'Ripristina predefiniti',
      cardLabelPrefix: 'Scheda Partner',
      categoryTitleLabel: 'Titolo Categoria',
      brokerNameLabel: 'Nome Broker / Piattaforma',
      partnerUrlLabel: 'URL Link Partner / IB',
      minDepositLabel: 'Deposito Minimo',
      platformsLabel: 'Piattaforme',
      regulationLabel: 'Nota Regolamentazione / Avviso',
      highlightsLabel: 'Punti Chiave (uno per riga)',
      saveChangesBtn: 'Salva Modifiche Partner',
      savedNotice:
        'Configurazione Link Partner salvata localmente nel browser.',
      resetNotice: 'Valori predefiniti ripristinati.',
      ownerDirectoryTitle: 'Elenco Persone Iscritte & Visite (Area Owner)',
      ownerDirectoryDescLoggedIn:
        'Sei collegato con l’account proprietario verificato. Puoi consultare subito tutte le persone iscritte e le statistiche di accesso.',
      ownerDirectoryDescGuest:
        'Per vedere l’elenco delle persone iscritte e le visite, accedi nella sezione Account con Google usando l’email proprietaria verificata.',
      ownerDirectoryOpenBtn: 'Apri Utenti Iscritti',
      ownerDirectorySignInBtn: 'Vai ad Account / Accedi',
    },
    account: {
      checking: 'Verifica stato account in corso...',
      guestAria: 'Registrazione e Accesso Utente',
      guestTitle: 'Registrati o Accedi ad APM Trading Lab',
      guestSubtitle:
        'Crea il tuo profilo gratuito per sincronizzare tra dispositivi le tue Schede Strategia Personali e la Checklist Pre-Operazione.',
      benefit1:
        'Salvataggio sicuro nel cloud delle strategie create con lo Strategy Builder.',
      benefit2:
        'Sincronizzazione della checklist Academy e delle preferenze di mercato.',
      benefit3:
        'Nessun wallet, nessun deposito interno e nessun dato bancario richiesto.',
      connectingGoogle: 'Connessione con Google...',
      googleBtn: 'Registrati / Accedi con Google',
      profileAria: 'Profilo Utente Registrato',
      accountPrefix: 'Account di ',
      completeTitle: 'Completa la Registrazione',
      verifiedFallback: 'Account Google verificato',
      registeredBadge: 'Registrato',
      signOutBtn: 'Esci',
      studyLevel: 'Livello di Studio',
      preferredMarket: 'Mercato Preferito',
      syncedStrategies: 'Strategie Sincronizzate',
      nameLabel: 'Nome o Nickname Studente',
      namePlaceholder: 'Es. Marco Rossi',
      expLabel: 'Livello di Esperienza',
      marketLabel: 'Mercato Principale di Studio',
      termsConfirm:
        "Confermo che l'iscrizione ad APM Trading Lab riguarda esclusivamente strumenti formativi e analitici, senza consulenza finanziaria né deposito di fondi.",
      savingBtn: 'Salvataggio...',
      updateBtn: 'Aggiorna Profilo',
      completeBtn: 'Completa Registrazione',
      errNameLength: 'Inserisci un nome visualizzato tra 2 e 60 caratteri.',
      errTermsRequired:
        'Conferma la presa visione delle finalità esclusivamente educative.',
      updatedToast: 'Profilo aggiornato e sincronizzato.',
      completedToast: 'Registrazione completata su APM Trading Lab.',
      errSaveGeneric:
        'Impossibile salvare il profilo al momento. Riprova.',
      errSaveUnexpected: 'Errore imprevisto durante il salvataggio.',
      errGoogleCancelled: 'Accesso annullato prima del completamento.',
      errGoogleGeneric:
        'Impossibile completare l’accesso con Google. Verifica che i popup siano abilitati.',
      ownerBadge: 'Titolare Verificato (Solo Owner)',
      openOwnerPanelBtn: 'Dashboard Analytics',
      openUsersListBtn: 'Vedi Persone Iscritte',
    },
    ownerPanel: {
      ariaSection: 'Dashboard Privata Monitoraggio Owner',
      badge: 'Area Riservata Owner · Invisibile agli altri utenti',
      title: 'Monitoraggio Utenti, Visite & Attività',
      subtitle:
        'Accesso esclusivo verificato tramite Firestore Security Rules. Visibile solo al titolare della piattaforma.',
      refreshBtn: 'Aggiorna Dati',
      loading: 'Caricamento metriche protette da Firestore...',
      loadError:
        'Impossibile caricare i dati di monitoraggio. Verifica la connessione o i permessi dell’account owner.',
      kpiVisits: 'Visite Sessione',
      kpiUniqueVisitors: 'Visitatori Unici',
      kpiRegisteredUsers: 'Utenti Registrati',
      kpiPartnerClicks: 'Click Link Partner',
      tabOverview: 'Panoramica',
      tabUsers: 'Utenti Registrati',
      tabEvents: 'Registro Visite & Eventi',
      tabAutoBot: 'Bot Autonomo',
      exportUsersCsv: 'Esporta Utenti CSV',
      exportEventsCsv: 'Esporta Eventi CSV',
      sectionsTitle: 'Sezioni Più Visitate',
      breakdownTitle: 'Lingue & Dispositivi',
      languagesLabel: 'Lingue (Visite)',
      devicesLabel: 'Dispositivi',
      desktopLabel: 'Desktop',
      mobileLabel: 'Smartphone',
      partnerClicksTitle: 'Click sui Link Partner',
      noPartnerClicks: 'Nessun click su link partner registrato finora.',
      searchUsersPlaceholder: 'Cerca utente per nome o email...',
      colUser: 'Utente',
      colEmail: 'Email Privata',
      colLevel: 'Livello',
      colMarket: 'Mercato',
      colStrategies: 'Strategie',
      colRegisteredAt: 'Registrato il',
      noUsers: 'Nessun utente registrato trovato.',
      eventFilterAll: 'Tutti gli eventi',
      colTime: 'Data / Ora',
      colEvent: 'Evento',
      colSection: 'Sezione',
      colDetail: 'Dettaglio',
      colVisitor: 'Visitatore / Account',
      colDeviceLang: 'Dispositivo · Lingua',
      colAction: 'Azioni',
      deleteEventAria: 'Elimina evento',
      noEvents: 'Nessun evento tracciato trovato.',
      eventTypes: {
        visit: 'Visita',
        section_view: 'Cambio Sezione',
        registration_view: 'Apertura Registrazione',
        registration_started: 'Click Google Sign-In',
        registration_abandoned: 'Abbandono Registrazione',
        user_registered: 'Nuova Registrazione',
        user_login: 'Accesso Utente',
        partner_click: 'Click Partner',
        strategy_saved: 'Strategia Salvata',
      },
    },
    ownerBot: {
      badge: 'Simulatore Algoritmico Operatore · Test Multi-Regime',
      title: 'Simulatore Algoritmico Didattico (da 10 € virtuali)',
      subtitle:
        'Ambiente di simulazione sperimentale riservato al titolare per testare regole di rischio, dimensionamento in micro-lotti e gestione drawdown su quotazioni reali TradingView in tempo reale (nessuna promessa di rendimento).',
      disclaimer:
        'Strumento esclusivamente educativo e di simulazione riservato al titolare: nessuna consulenza finanziaria, nessuna gestione capitali di terzi, il trading comporta elevato rischio di perdita.',
      statusActive: 'Simulatore Attivo · Test Regole',
      statusPaused: 'In Pausa',
      statusHalted: 'Blocco Drawdown Giornaliero',
      startBtn: 'Avvia Simulatore',
      pauseBtn: 'Metti in Pausa',
      scanNowBtn: 'Scansiona Ora',
      closeAllBtn: 'Chiudi Tutte',
      resetBtn: 'Reset Capitale',
      exportTradesCsv: 'Esporta Storico Simulazioni CSV',
      kpiEquity: 'Equity Simulata',
      kpiBalance: 'Saldo Realizzato',
      kpiFloating: 'P&L Flottante',
      kpiWinRate: 'Win Rate & Trade',
      kpiNetReturn: 'Variazione Netta',
      kpiDrawdown: 'Drawdown Max',
      kpiScans: 'Cicli Scansione',
      configTitle: 'Modalità Simulazione & Rischio',
      initialCapitalLabel: 'Capitale Simulato (€)',
      riskPctLabel: 'Rischio per Operazione (%)',
      maxPositionsLabel: 'Max Posizioni Aperte',
      minConfluenceLabel: 'Confluenza Minima (su 5)',
      minRRLabel: 'Rapporto R:R Minimo',
      dailyDdLimitLabel: 'Stop Drawdown Giornaliero (%)',
      marketFilterLabel: 'Mercato Consentito',
      tfFilterLabel: 'Timeframe Target',
      equityCurveTitle: 'Curva Equity Simulata',
      openPositionsTitle: 'Posizioni Simulate Aperte',
      noOpenPositions:
        'Nessuna posizione aperta al momento. Avvia il simulatore o esegui una scansione didattica sui dati disponibili.',
      historyTitle: 'Storico Operazioni Eseguite dal Bot',
      noHistory: 'Nessuna operazione ancora chiusa dal bot.',
      decisionLogTitle: 'Registro Decisioni Autonome',
      noLogs: 'Nessuna decisione registrata finora.',
      closeTradeBtn: 'Chiudi',
      colSymbol: 'Strumento',
      colDir: 'Direzione',
      colEntryLive: 'Ingresso / Live',
      colSlTp: 'SL / TP',
      colSizeRisk: 'Lotti / Rischio',
      colPnlPips: 'Pips / P&L (€)',
      colStatus: 'Esito',
      colRationale: 'Motivazione Tecnica',
      colClosedAt: 'Chiusura',
      statusLabels: {
        OPEN: 'Aperta',
        TP_HIT: 'Take Profit',
        SL_HIT: 'Stop Loss',
        CLOSED_MANUAL: 'Scalp / Chiusa',
      },
      tfAll: 'Tutti i Timeframe',
      syncCloudSaved: 'Stato bot sincronizzato su Firestore.',
      ddHaltedBanner:
        'Limite di drawdown giornaliero raggiunto: nuove aperture sospese fino a reset o nuovo giorno.',
      modeAutonomousBadge: 'Autonomo · Scalping Veloce (Senza Regole)',
      modeRulesBadge: 'Regole Personalizzate Attive',
      modeAutonomousDesc:
        'I bot decidono in totale autonomia quando entrare, quanto rischiare, come fare scalping rapido su tutti i mercati e quando bloccare il profitto.',
      modeRulesDesc:
        'Modalità guidata dalle regole personalizzate: i bot filtrano mercati, timeframe, R:R e confluenze in base ai valori modificati sotto.',
      enableRulesBtn: 'Attiva Regole',
      editRulesBtn: 'Modifica Regole',
      hideRulesBtn: 'Nascondi Editor',
      disableRulesBtn: 'Disattiva (Torna Autonomo)',
      autoSummaryLabel: 'Parametri gestiti in automatico dal motore scalping:',
      autoSlotsLabel: 'Slot Dinamici',
      autoRiskLabel: 'Rischio Adattivo',
      autoCadenceLabel: 'Scansione Rapida',
      autoStrategyLabel: 'SL Stretto & Profit Lock',
    },
  },

  en: {
    appSubtitle: 'Multi-Market Educational Suite',
    riskWarningLabel: 'Risk Warning:',
    riskWarningText:
      'APM Trading Lab is strictly an educational and technical analysis tool. It does not provide financial advice or manage capital. Trading CFDs, Forex, and Crypto carries a high risk of capital loss.',
    zeroFundsTitle: 'Zero Fund Collection',
    zeroFundsDesc:
      'No internal wallets or deposits. Content provided strictly for educational purposes.',
    activeAssetLabel: 'Active asset:',
    marketSelectorAria: 'Quick market selector',
    languageLabel: 'Language',
    languageAria: 'Select interface language',
    openMenuAria: 'Open menu',
    closeMenuAria: 'Close menu',
    footerCopyright:
      '© 2026 APM Trading Lab · Multi-Market Educational Platform',
    accountBtnSignedInPrefix: 'Account: ',
    accountBtnComplete: 'Complete Registration',
    accountBtnCompleteShort: 'Complete',
    accountBtnGuest: 'Sign Up / Sign In',
    accountBtnGuestShort: 'Sign Up',
    navCategories: {
      trading: 'Trading & Analysis (Clients)',
      education: 'Education, Profile & Info',
      operator: '👑 Operator Area (Admin)',
    },
    nav: {
      dashboard: { label: 'Accounts Dashboard', shortLabel: 'Dashboard' },
      analisi: { label: 'Charts & Scanner', shortLabel: 'Markets' },
      calcolatore: { label: 'R:R Calculator', shortLabel: 'Calc' },
      strategia: { label: 'Strategy Builder', shortLabel: 'Strategy' },
      journal: { label: 'Trading Journal', shortLabel: 'Journal' },
      social: { label: 'Social Demo', shortLabel: 'Social' },
      academy: { label: 'Academy & Guides', shortLabel: 'Academy' },
      broker: { label: 'Official Broker', shortLabel: 'Broker' },
      account: { label: 'Account / Sign Up', shortLabel: 'Account' },
      legale: { label: 'Legal & Risks', shortLabel: 'Legal' },
      impostazioni: { label: 'Owner Settings', shortLabel: 'Owner' },
      waitlist: { label: 'Launch Waitlist 🚀', shortLabel: 'Waitlist' },
      bot_preview: { label: 'Live Bot Preview', shortLabel: 'Bot Demo' },
      referral: { label: 'Invite Friends', shortLabel: 'Invite' },
      premium: { label: 'Premium Unlocks', shortLabel: 'Premium' },
      bot: { label: 'AI Trading Bots', shortLabel: 'AI Bots' },
      owner: { label: 'Analytics & Users', shortLabel: 'Analytics' },
    },
    markets: {
      Tutti: 'All',
      Forex: 'Forex',
      Metalli: 'Metals',
      'Materie Prime': 'Commodities',
      Crypto: 'Crypto',
      Azioni: 'Stocks',
    },
    structures: {
      'Breakout con volume': 'Volume Breakout',
      'Pullback su EMA/Supporto': 'EMA/Support Pullback',
      'Test livello chiave': 'Key Level Test',
      'Rottura struttura': 'Break of Structure',
    },
    biases: {
      Rialzista: 'Bullish',
      Ribassista: 'Bearish',
      Neutrale: 'Neutral',
    },
    experienceLevels: {
      Principiante: 'Beginner',
      Intermedio: 'Intermediate',
      Avanzato: 'Advanced',
    },
    sessions: {
      Londra: 'London',
      'New York': 'New York',
      Asia: 'Asia',
    },
    gate: {
      kicker: 'Informational Access · APM Trading Lab',
      title: 'Strictly Educational Purpose Notice',
      p1Lead: 'APM Trading Lab',
      p1Body:
        'is an educational multi-market technical analysis suite. All charts, technical scenarios, confluence scores, and statistical simulations are provided strictly for training purposes.',
      p2Lead: 'The platform',
      p2Bold1: 'does not provide financial advice',
      p2Mid: ', does not issue guaranteed buy/sell signals,',
      p2Bold2: 'does not manage capital',
      p2Tail: 'and contains no internal wallets or deposit systems.',
      p3: 'Trading CFDs, Forex, Metals, Commodities, and Crypto carries a high risk of capital loss.',
      checkbox:
        'I confirm that I understand APM Trading Lab is strictly for educational and analytical purposes and does not constitute financial advice.',
      legalBtn: 'Risk Disclosure & Terms',
      acceptBtn: 'I understand, access tools',
    },
    chart: {
      ariaLabel: 'Interactive Multi-Asset Chart',
      interactiveMode: 'Interactive Chart',
      tvMode: 'TradingView Widget',
      scenarioPrefix: 'Scenario:',
      timeframeAria: 'Select Timeframe',
      indicatorsAria: 'Technical indicators',
      tvWidgetHeader: 'Official TradingView Widget',
      backToInternal: 'Back to internal chart',
      observationLabel: 'Observation:',
      invalidationLabel: 'Invalidation:',
      keyLevelLabel: 'Key Level',
      svgAria: 'Educational candlestick chart for',
    },
    scanner: {
      ariaLabel: 'Multi-Market Technical Scanner',
      title: 'Multi-Market Technical Scanner',
      subtitle:
        'Select a row to inspect static levels, indicator confluence, and the educational scenario.',
      searchPlaceholder: 'Search symbol or asset...',
      searchAria: 'Search asset in scanner',
      tfFilterAria: 'Filter by Timeframe',
      tfAll: 'Timeframe: All',
      tfPrefix: 'Timeframe: ',
      structureFilterAria: 'Filter by Technical Structure',
      structureAll: 'Structure: All',
      emptyState: 'No assets match the selected scanner filters.',
      resetFilters: 'Reset scanner filters',
      colAsset: 'Asset',
      colMarketTf: 'Market / TF',
      colStructure: 'Technical Structure',
      colObservation: 'Observation Zone',
      colInvalidation: 'Invalidation',
      colRR: 'Theoretical R:R',
      colConfluence: 'Confluence',
      scenarioPrefix: 'Scenario: ',
      analyzeBtn: 'Analyze',
      confluenceWord: 'Confluence',
      zoneShort: 'Zone:',
      invShort: 'Inv:',
    },
    confluence: {
      ariaLabel: 'Levels & Confluence Analyzer',
      headerTag: 'Levels & Confluence Analyzer',
      conditionsMetSuffix: 'technical conditions met',
      simulateBtnPrefix: 'Simulate Risk/Size on',
      levelsHeading: 'Static & Dynamic Levels',
      staticRes: 'Static Resistance',
      staticSup: 'Static Support',
      ema20: 'Dynamic EMA 20',
      ema50: 'Dynamic EMA 50',
      invalidation: 'Technical Invalidation',
      momentumHeading: 'Trend Strength, RSI & Sessions',
      rsiLabel: 'RSI(14) Oscillator',
      trendStrengthLabel: 'Structural Trend Strength',
      sessionActive: 'Active session',
      sessionLow: 'Low activity',
      verificationHeading: 'Objective Confluence Check',
      condMetAria: 'Condition met',
      condUnmetAria: 'Condition not met',
      didacticNotePrefix: 'Educational scenario note:',
      highConfluence: 'High technical confluence',
      modConfluence: 'Moderate confluence',
      lowConfluence: 'Low technical confluence',
    },
    calculator: {
      ariaCalc: 'Position Size and Risk-Reward Calculator',
      title: 'R:R & Position Size Calculator',
      subtitle:
        'Educational sizing from small balances (from €10) to larger structured accounts.',
      capitalLabel: 'Simulated Capital (€)',
      instrumentLabel: 'Study Instrument',
      riskPctLabel: 'Risk per Scenario (%)',
      entryLabel: 'Observation Level',
      stopLabel: 'Invalidation (Stop)',
      targetLabel: 'Technical Target',
      riskMoney: 'Monetary Risk',
      theoreticalRR: 'Theoretical R:R',
      theoreticalPotential: 'Theoretical Potential',
      sizeUnits: 'Position Size (Units)',
      lotsMicro: 'Standard / Micro Lots',
      breakevenWR: 'Breakeven Win Rate',
      ariaSim: '50-Trade Statistical Simulator',
      simTitle: 'Statistical Simulator (50 Trades)',
      simSubtitle:
        'Educational simulation of variance and mathematical expectancy.',
      newSequence: 'New sequence',
      winRateLabel: 'Historical Win Rate (%)',
      avgRRLabel: 'Average Real R:R',
      equityAria: 'Simulated equity curve over 50 trades',
      finalCapital: 'Final Capital',
      netChange: 'Net Change',
      maxDrawdown: 'Max Drawdown',
      expectancy: 'Expectancy (R)',
      simSummary: (wins, losses, streak) =>
        `Simulated outcome: ${wins} positive outcomes · ${losses} technical stops · Max losing streak: ${streak} consecutive trades. Strictly educational simulation.`,
      errors: {
        invalidCapital: 'Enter an educational capital greater than €0.',
        invalidRisk: 'Risk percentage must be between 0.1% and 100%.',
        invalidPrices: 'Price levels must be positive numbers.',
        zeroStopDistance:
          'The invalidation level (Stop Loss) must differ from the observation entry price.',
        invalidBullishTarget:
          'In a bullish scenario, the technical target must be higher than the entry level.',
        invalidBearishTarget:
          'In a bearish scenario, the technical target must be lower than the entry level.',
      },
    },
    strategy: {
      ariaBuilder: 'Guided Strategy Builder',
      title: 'Strategy Builder — Guided Setup',
      subtitle:
        'Define objective rules to generate your personal educational Strategy Sheet.',
      tabsAria: 'Strategy Builder steps',
      steps: [
        '01. Market & Context',
        '02. Entry Rules',
        '03. Invalidation & Target',
        '04. Risk & Discipline',
      ],
      nameLabel: 'Strategy Sheet Name',
      marketLabel: 'Reference Market',
      tfLabel: 'Primary Timeframe',
      entryLabel: 'Entry Condition / Observation Zone',
      filterLabel: 'Required Confluence Filters',
      invalidationLabel: 'Technical Invalidation Rule (Stop Loss)',
      targetLabel: 'Technical Target & Exit Rule',
      riskLabel: 'Max Risk per Scenario (%)',
      maxDailyLabel: 'Max Daily Analyses Limit',
      psychologyLabel: 'Discipline Rule & Exclusion Conditions',
      defaults: {
        name: 'Structural Pullback Setup',
        entry:
          'Candle close above/below EMA 20 in confluence with static support/resistance.',
        filter:
          'Minimum 4/5 technical confluences · Volume >= 1.2x average · RSI not overextended.',
        invalidation:
          'Beyond the latest structural swing high/low on the reference timeframe.',
        target:
          'Opposing static level with a minimum theoretical 1:2.0 R:R ratio.',
        psychology:
          'No active analysis during high-volatility macroeconomic news releases.',
      },
      errorRequired:
        'Fill in the strategy name, entry rule, and invalidation rule.',
      savedToast: (name) => `Strategy sheet "${name}" saved.`,
      backBtn: 'Back',
      nextBtn: 'Next Step',
      saveBtn: 'Save Strategy Sheet',
      savedListAria: 'Saved Personal Strategy Sheets',
      savedListTitle: 'Personal Strategy Sheets',
      savedListSubtitle:
        'Saved locally in your browser (and synced to cloud when signed in) as a personal study reference.',
      riskWord: 'Risk',
      perDaySuffix: '/day',
      deleteAria: (name) => `Delete strategy ${name}`,
      entryShort: 'Entry:',
      invalidationShort: 'Invalidation:',
      targetShort: 'Target:',
      disciplineShort: 'Discipline:',
    },
    academy: {
      ariaModules: 'Academy & Practical Guides',
      title: 'Academy & Practical Guides',
      subtitle:
        'Hands-on technical modules covering market structure, risk management, and discipline.',
      readingPrefix: 'Read time',
      keyPointsHeading: 'Key Operational Takeaways',
      practicalExamplePrefix: 'Practical Study Example:',
      checklistAria: 'Pre-Operation Checklist',
      checklistTitle: 'Pre-Operation Checklist',
      completedSuffix: 'checks completed',
      resetBtn: 'Reset',
      allDoneMsg:
        'All educational checks are complete for the scenario under review.',
      pendingMsg:
        'Complete all objective checks before logging the scenario in your study journal.',
      diagrams: {
        falseBreakoutAria:
          'Educational diagram comparing valid breakout vs false breakout',
        keyResistance: 'Key Resistance',
        falseBreakoutLabel: 'False Breakout (Wick + rejection)',
        validBreakoutLabel: 'Confirmed Close + Volume',
        smallCapAria:
          'Comparative chart of capital preservation with 2 percent vs 15 percent risk',
        smallCapTitle: 'Impact of 6 Consecutive Stops on €100',
        risk2: '2% Risk: ~€88.6',
        risk15: '15% Risk: ~€37.7',
        oroForexAria:
          'Pullback structure diagram on EMA during London New York session',
        londonNyWindow: 'London / NY Window',
        pullbackEma: 'Pullback on EMA',
        cycleAria: 'Four-stage disciplined analysis workflow',
        cycleSteps: ['Analysis', 'Confluence', 'R:R Sizing', 'Journal'],
      },
    },
    broker: {
      ariaNotice: 'Affiliation & Transparency Notice',
      noticeTitle: 'Affiliation Disclosure:',
      noticeText:
        'some links in this section are partner/IB links. Opening an account via these links may generate affiliate compensation for APM Trading Lab (under our IB agreement, a markup of up to 2 pips may apply on spreads).',
      transparencyBtn: 'Affiliate Disclosure',
      manageLinksBtn: 'Manage Links (Admin)',
      minDepositLabel: 'Min. deposit',
      platformsLabel: 'Platforms',
      externalDisclaimer:
        'Independent external website · Zero fund collection on APM Trading Lab',
      tableAria: 'Transparent partner comparison table',
      tableTitle: 'External Platforms Comparison Summary',
      colType: 'Category',
      colPartner: 'Partner Name',
      colDeposit: 'Indicative Deposit',
      colPlatforms: 'Supported Platforms',
      colAccess: 'External Access',
      partnerLinkShort: 'Partner Link',
    },
    legal: {
      ariaSection: 'Legal Documentation & Compliance',
      title: 'Legal & Transparency Center',
      subtitle:
        'Terms of Service, Privacy Policy, Risk Disclosure, and Affiliate Transparency.',
      tabsAria: 'Legal sections',
      lastUpdatedPrefix: 'Last updated:',
      docTitles: {
        termini: 'Terms of Service',
        privacy: 'Privacy Policy',
        rischi: 'Risk Disclosure',
        affiliazioni: 'Affiliate Transparency',
      },
    },
    admin: {
      lockAria: 'Partner Link Management Access',
      lockTitle: 'Partner Link Management (Settings)',
      lockSubtitle: 'Owner-only section protected by verified authentication.',
      editorAria: 'Broker & Partner Link Editor',
      editorTitle: 'Partner Link Management Panel',
      editorSubtitle:
        'Customize broker names, partner/IB URLs, indicative deposits, and card copy without editing code.',
      resetDefaults: 'Restore defaults',
      cardLabelPrefix: 'Partner Card',
      categoryTitleLabel: 'Category Title',
      brokerNameLabel: 'Broker / Platform Name',
      partnerUrlLabel: 'Partner / IB Link URL',
      minDepositLabel: 'Minimum Deposit',
      platformsLabel: 'Platforms',
      regulationLabel: 'Regulation / Notice Note',
      highlightsLabel: 'Key Highlights (one per line)',
      saveChangesBtn: 'Save Partner Changes',
      savedNotice: 'Partner Link settings saved locally in the browser.',
      resetNotice: 'Default values restored.',
      ownerDirectoryTitle: 'Registered Users & Analytics Directory (Owner Only)',
      ownerDirectoryDescLoggedIn:
        'You are signed in with the verified owner account. Open the directory to view all registered users and analytics.',
      ownerDirectoryDescGuest:
        'To view registered users and site analytics, sign in with Google in the Account tab using the verified owner email.',
      ownerDirectoryOpenBtn: 'Open Registered Users',
      ownerDirectorySignInBtn: 'Go to Account / Sign In',
    },
    account: {
      checking: 'Checking account status...',
      guestAria: 'User Registration & Sign In',
      guestTitle: 'Sign Up or Sign In to APM Trading Lab',
      guestSubtitle:
        'Create your free profile to sync your Personal Strategy Sheets and Pre-Operation Checklist across devices.',
      benefit1:
        'Secure cloud storage for strategies created in the Strategy Builder.',
      benefit2:
        'Sync your Academy checklist and preferred study market across devices.',
      benefit3:
        'No internal wallet, no deposits, and no banking details ever required.',
      connectingGoogle: 'Connecting to Google...',
      googleBtn: 'Sign Up / Sign In with Google',
      profileAria: 'Registered User Profile',
      accountPrefix: 'Account: ',
      completeTitle: 'Complete Registration',
      verifiedFallback: 'Verified Google Account',
      registeredBadge: 'Registered',
      signOutBtn: 'Sign Out',
      studyLevel: 'Study Level',
      preferredMarket: 'Preferred Market',
      syncedStrategies: 'Synced Strategies',
      nameLabel: 'Student Name or Nickname',
      namePlaceholder: 'e.g. Alex Morgan',
      expLabel: 'Experience Level',
      marketLabel: 'Primary Study Market',
      termsConfirm:
        'I confirm that registering on APM Trading Lab is strictly for educational and analytical tools, with no financial advice or fund deposits.',
      savingBtn: 'Saving...',
      updateBtn: 'Update Profile',
      completeBtn: 'Complete Registration',
      errNameLength: 'Enter a display name between 2 and 60 characters.',
      errTermsRequired:
        'Please confirm that you understand the strictly educational purpose.',
      updatedToast: 'Profile updated and synced.',
      completedToast: 'Registration completed on APM Trading Lab.',
      errSaveGeneric: 'Unable to save profile right now. Please try again.',
      errSaveUnexpected: 'Unexpected error while saving profile.',
      errGoogleCancelled: 'Sign-in cancelled before completion.',
      errGoogleGeneric:
        'Unable to complete Google sign-in. Make sure popups are allowed.',
      ownerBadge: 'Verified Owner Admin',
      openOwnerPanelBtn: 'Analytics Dashboard',
      openUsersListBtn: 'View Registered Users',
    },
    ownerPanel: {
      ariaSection: 'Private Owner Monitoring Dashboard',
      badge: 'Owner-Only Area · Hidden from all other users',
      title: 'Users, Visits & Activity Monitor',
      subtitle:
        'Exclusive access enforced by Firestore Security Rules. Visible solely to the verified platform owner.',
      refreshBtn: 'Refresh Data',
      loading: 'Loading protected analytics from Firestore...',
      loadError:
        'Unable to load monitoring data. Please verify your owner account permissions or connection.',
      kpiVisits: 'Session Visits',
      kpiUniqueVisitors: 'Unique Visitors',
      kpiRegisteredUsers: 'Registered Users',
      kpiPartnerClicks: 'Partner Link Clicks',
      tabOverview: 'Overview',
      tabUsers: 'Registered Users',
      tabEvents: 'Visits & Events Log',
      tabAutoBot: 'Auto Bot',
      exportUsersCsv: 'Export Users CSV',
      exportEventsCsv: 'Export Events CSV',
      sectionsTitle: 'Most Visited Sections',
      breakdownTitle: 'Languages & Devices',
      languagesLabel: 'Languages (Visits)',
      devicesLabel: 'Devices',
      desktopLabel: 'Desktop',
      mobileLabel: 'Mobile',
      partnerClicksTitle: 'Partner Link Clicks',
      noPartnerClicks: 'No partner link clicks recorded yet.',
      searchUsersPlaceholder: 'Search user by name or email...',
      colUser: 'User',
      colEmail: 'Private Email',
      colLevel: 'Level',
      colMarket: 'Market',
      colStrategies: 'Strategies',
      colRegisteredAt: 'Registered',
      noUsers: 'No registered users found.',
      eventFilterAll: 'All events',
      colTime: 'Date / Time',
      colEvent: 'Event',
      colSection: 'Section',
      colDetail: 'Detail',
      colVisitor: 'Visitor / Account',
      colDeviceLang: 'Device · Lang',
      colAction: 'Actions',
      deleteEventAria: 'Delete event',
      noEvents: 'No tracked events found.',
      eventTypes: {
        visit: 'Visit',
        section_view: 'Section View',
        registration_view: 'Opened Registration',
        registration_started: 'Clicked Google Sign-In',
        registration_abandoned: 'Abandoned Registration',
        user_registered: 'User Registered',
        user_login: 'User Sign-In',
        partner_click: 'Partner Click',
        strategy_saved: 'Strategy Saved',
      },
    },
    ownerBot: {
      badge: 'Operator Algorithmic Simulator · Multi-Regime Study',
      title: 'Educational Algorithmic Simulator (from €10 virtual)',
      subtitle:
        'Experimental owner-only simulation desk for testing risk rules, micro-lot sizing, and drawdown controls on real-time TradingView quotes (no profit guarantees).',
      disclaimer:
        'Strictly educational and simulation tool reserved for the owner: no financial advice, no third-party capital management, trading carries risk of loss.',
      statusActive: 'Simulator Active · Rule Study',
      statusPaused: 'Paused',
      statusHalted: 'Daily Drawdown Halted',
      startBtn: 'Start Auto Bot',
      pauseBtn: 'Pause Bot',
      scanNowBtn: 'Scan Now',
      closeAllBtn: 'Close All',
      resetBtn: 'Reset Capital',
      exportTradesCsv: 'Export Bot History CSV',
      kpiEquity: 'Total Equity',
      kpiBalance: 'Realized Balance',
      kpiFloating: 'Floating P&L',
      kpiWinRate: 'Win Rate & Trades',
      kpiNetReturn: 'Net Return',
      kpiDrawdown: 'Max Drawdown',
      kpiScans: 'Scan Cycles',
      configTitle: 'Bot Mode & Capital',
      initialCapitalLabel: 'Starting Capital (€)',
      riskPctLabel: 'Risk per Trade (%)',
      maxPositionsLabel: 'Max Open Positions',
      minConfluenceLabel: 'Min Confluence (of 5)',
      minRRLabel: 'Minimum R:R Ratio',
      dailyDdLimitLabel: 'Daily Drawdown Stop (%)',
      marketFilterLabel: 'Allowed Market',
      tfFilterLabel: 'Target Timeframe',
      equityCurveTitle: 'Autonomous Equity Curve',
      openPositionsTitle: 'Live Open Positions',
      noOpenPositions:
        'No active positions right now. Start the bot or run a scan to look for fast scalping setups.',
      historyTitle: 'Executed Bot Trade History',
      noHistory: 'No closed trades executed by the bot yet.',
      decisionLogTitle: 'Autonomous Decision Log',
      noLogs: 'No autonomous decisions logged yet.',
      closeTradeBtn: 'Close',
      colSymbol: 'Instrument',
      colDir: 'Direction',
      colEntryLive: 'Entry / Live',
      colSlTp: 'SL / TP',
      colSizeRisk: 'Lots / Risk',
      colPnlPips: 'Pips / P&L (€)',
      colStatus: 'Status',
      colRationale: 'Technical Rationale',
      colClosedAt: 'Closed',
      statusLabels: {
        OPEN: 'Open',
        TP_HIT: 'Take Profit',
        SL_HIT: 'Stop Loss',
        CLOSED_MANUAL: 'Scalp / Closed',
      },
      tfAll: 'All Timeframes',
      syncCloudSaved: 'Bot state synced to Firestore.',
      ddHaltedBanner:
        'Daily drawdown limit reached: new entries paused until reset or next trading day.',
      modeAutonomousBadge: 'Autonomous · Fast Scalping (Rule-Free)',
      modeRulesBadge: 'Custom Rules Active',
      modeAutonomousDesc:
        'Bots decide autonomously when to enter, how much to risk, how to scalp quickly across all markets, and when to lock in gains.',
      modeRulesDesc:
        'Constrained by your custom rules below: bots filter markets, timeframe, R:R, and confluence strictly per your settings.',
      enableRulesBtn: 'Enable Rules',
      editRulesBtn: 'Edit Rules',
      hideRulesBtn: 'Hide Editor',
      disableRulesBtn: 'Disable (Go Autonomous)',
      autoSummaryLabel: 'Parameters managed automatically by the scalping engine:',
      autoSlotsLabel: 'Dynamic Slots',
      autoRiskLabel: 'Adaptive Risk',
      autoCadenceLabel: 'Fast Scan',
      autoStrategyLabel: 'Tight SL & Profit Lock',
    },
  },

  es: {
    appSubtitle: 'Suite Educativa Multi-Mercado',
    riskWarningLabel: 'Aviso de riesgos:',
    riskWarningText:
      'APM Trading Lab es una herramienta exclusivamente educativa y de análisis técnico. No ofrece asesoramiento financiero ni gestiona capitales. Operar con CFD, Forex y Cripto conlleva un alto riesgo de pérdida de capital.',
    zeroFundsTitle: 'Cero Captación de Fondos',
    zeroFundsDesc:
      'Sin monederos internos ni depósitos. Contenido con fines exclusivamente formativos.',
    activeAssetLabel: 'Activo actual:',
    marketSelectorAria: 'Selector rápido de mercados',
    languageLabel: 'Idioma',
    languageAria: 'Seleccionar idioma de la interfaz',
    openMenuAria: 'Abrir menú',
    closeMenuAria: 'Cerrar menú',
    footerCopyright:
      '© 2026 APM Trading Lab · Plataforma Formativa Multi-Mercado',
    accountBtnSignedInPrefix: 'Cuenta: ',
    accountBtnComplete: 'Completar Registro',
    accountBtnCompleteShort: 'Completar',
    accountBtnGuest: 'Regístrate / Inicia Sesión',
    accountBtnGuestShort: 'Regístrate',
    navCategories: {
      trading: 'Trading y Análisis (Clientes)',
      education: 'Formación, Perfil e Info',
      operator: '👑 Área Operador (Admin)',
    },
    nav: {
      dashboard: { label: 'Dashboard Cuentas', shortLabel: 'Dashboard' },
      analisi: { label: 'Gráficos y Escáner', shortLabel: 'Mercados' },
      calcolatore: { label: 'Calculadora R:R', shortLabel: 'Cálculo' },
      strategia: { label: 'Strategy Builder', shortLabel: 'Estrategia' },
      journal: { label: 'Diario de Trading', shortLabel: 'Diario' },
      social: { label: 'Social Demo', shortLabel: 'Social' },
      academy: { label: 'Academia y Guías', shortLabel: 'Academia' },
      broker: { label: 'Bróker Afiliado', shortLabel: 'Bróker' },
      account: { label: 'Cuenta / Registro', shortLabel: 'Cuenta' },
      legale: { label: 'Legal y Riesgos', shortLabel: 'Legal' },
      impostazioni: { label: 'Ajustes Owner', shortLabel: 'Owner' },
      waitlist: { label: 'Lista de Espera 🚀', shortLabel: 'Waitlist' },
      bot_preview: { label: 'Vista Previa Bot', shortLabel: 'Bot Demo' },
      referral: { label: 'Invite Friends', shortLabel: 'Invite' },
      premium: { label: 'Premium Unlocks', shortLabel: 'Premium' },
      bot: { label: 'Trading Bots AI', shortLabel: 'Bots AI' },
      owner: { label: 'Analytics y Usuarios', shortLabel: 'Analytics' },
    },
    markets: {
      Tutti: 'Todos',
      Forex: 'Forex',
      Metalli: 'Metales',
      'Materie Prime': 'Materias Primas',
      Crypto: 'Cripto',
      Azioni: 'Acciones',
    },
    structures: {
      'Breakout con volume': 'Breakout con volumen',
      'Pullback su EMA/Supporto': 'Pullback en EMA/Soporte',
      'Test livello chiave': 'Test de nivel clave',
      'Rottura struttura': 'Ruptura de estructura',
    },
    biases: {
      Rialzista: 'Alcista',
      Ribassista: 'Bajista',
      Neutrale: 'Neutral',
    },
    experienceLevels: {
      Principiante: 'Principiante',
      Intermedio: 'Intermedio',
      Avanzato: 'Avanzado',
    },
    sessions: {
      Londra: 'Londres',
      'New York': 'Nueva York',
      Asia: 'Asia',
    },
    gate: {
      kicker: 'Acceso Informativo · APM Trading Lab',
      title: 'Declaración de Propósito Exclusivamente Educativo',
      p1Lead: 'APM Trading Lab',
      p1Body:
        'es una suite didáctica de análisis técnico multi-mercado. Todos los gráficos, escenarios técnicos, puntuaciones de confluencia y simulaciones estadísticas tienen fines exclusivamente formativos.',
      p2Lead: 'La plataforma',
      p2Bold1: 'no ofrece asesoramiento financiero',
      p2Mid: ', no emite señales de compra o venta garantizadas,',
      p2Bold2: 'no gestiona capitales',
      p2Tail: 'ni dispone de monederos o sistemas de depósito internos.',
      p3: 'El trading con CFD, Forex, Metales, Materias Primas y Cripto conlleva un alto riesgo de pérdida de capital.',
      checkbox:
        'Confirmo que entiendo que APM Trading Lab tiene fines exclusivamente formativos y analíticos y no constituye asesoramiento financiero.',
      legalBtn: 'Aviso de Riesgos y Términos',
      acceptBtn: 'Entendido, acceder a las herramientas',
    },
    chart: {
      ariaLabel: 'Gráfico Interactivo Multi-Activo',
      interactiveMode: 'Gráfico Interactivo',
      tvMode: 'Widget TradingView',
      scenarioPrefix: 'Escenario:',
      timeframeAria: 'Seleccionar Temporalidad',
      indicatorsAria: 'Indicadores técnicos',
      tvWidgetHeader: 'Widget oficial de TradingView',
      backToInternal: 'Volver al gráfico interno',
      observationLabel: 'Observación:',
      invalidationLabel: 'Invalidación:',
      keyLevelLabel: 'Nivel Clave',
      svgAria: 'Gráfico de velas educativo para',
    },
    scanner: {
      ariaLabel: 'Escáner Técnico Multi-Mercado',
      title: 'Escáner Técnico Multi-Mercado',
      subtitle:
        'Selecciona una fila para inspeccionar niveles estáticos, confluencia de indicadores y escenario didáctico.',
      searchPlaceholder: 'Buscar símbolo o activo...',
      searchAria: 'Buscar activo en el escáner',
      tfFilterAria: 'Filtrar por Temporalidad',
      tfAll: 'Temporalidad: Todas',
      tfPrefix: 'Temporalidad: ',
      structureFilterAria: 'Filtrar por Estructura Técnica',
      structureAll: 'Estructura: Todas',
      emptyState: 'Ningún activo coincide con los filtros seleccionados.',
      resetFilters: 'Restablecer filtros',
      colAsset: 'Activo',
      colMarketTf: 'Mercado / TF',
      colStructure: 'Estructura Técnica',
      colObservation: 'Zona de Observación',
      colInvalidation: 'Invalidación',
      colRR: 'R:R Teórico',
      colConfluence: 'Confluencia',
      scenarioPrefix: 'Escenario ',
      analyzeBtn: 'Analizar',
      confluenceWord: 'Confluencia',
      zoneShort: 'Zona:',
      invShort: 'Inv:',
    },
    confluence: {
      ariaLabel: 'Analizador de Niveles y Confluencias',
      headerTag: 'Analizador de Niveles y Confluencias',
      conditionsMetSuffix: 'condiciones técnicas presentes',
      simulateBtnPrefix: 'Simular Riesgo/Tamaño en',
      levelsHeading: 'Niveles Estáticos y Dinámicos',
      staticRes: 'Resistencias Estáticas',
      staticSup: 'Soportes Estáticos',
      ema20: 'EMA 20 Dinámica',
      ema50: 'EMA 50 Dinámica',
      invalidation: 'Invalidación Técnica',
      momentumHeading: 'Fuerza de Tendencia, RSI y Sesiones',
      rsiLabel: 'Oscilador RSI(14)',
      trendStrengthLabel: 'Fuerza Estructural de Tendencia',
      sessionActive: 'Sesión activa',
      sessionLow: 'Baja actividad',
      verificationHeading: 'Verificación Objetiva de Confluencias',
      condMetAria: 'Condición cumplida',
      condUnmetAria: 'Condición no cumplida',
      didacticNotePrefix: 'Nota didáctica del escenario:',
      highConfluence: 'Alta confluencia técnica',
      modConfluence: 'Confluencia moderada',
      lowConfluence: 'Baja confluencia técnica',
    },
    calculator: {
      ariaCalc: 'Calculadora de Tamaño de Posición y Riesgo/Beneficio',
      title: 'Calculadora R:R y Tamaño de Posición',
      subtitle:
        'Cálculo didáctico para capitales pequeños (desde 10 €) hasta cuentas estructuradas.',
      capitalLabel: 'Capital Simulado (€)',
      instrumentLabel: 'Instrumento de Estudio',
      riskPctLabel: 'Riesgo por Escenario (%)',
      entryLabel: 'Nivel de Observación',
      stopLabel: 'Invalidación (Stop)',
      targetLabel: 'Objetivo Técnico',
      riskMoney: 'Riesgo Monetario',
      theoreticalRR: 'Relación R:R Teórica',
      theoreticalPotential: 'Potencial Teórico',
      sizeUnits: 'Tamaño (Unidades)',
      lotsMicro: 'Lotes Estándar / Micro',
      breakevenWR: 'Win Rate Equilibrio',
      ariaSim: 'Simulador Estadístico de 50 Operaciones',
      simTitle: 'Simulador Estadístico (50 Operaciones)',
      simSubtitle:
        'Simulación didáctica de varianza y esperanza matemática.',
      newSequence: 'Nueva secuencia',
      winRateLabel: 'Win Rate Histórico (%)',
      avgRRLabel: 'R:R Medio Real',
      equityAria: 'Curva simulada de capital en 50 operaciones',
      finalCapital: 'Capital Final',
      netChange: 'Variación Neta',
      maxDrawdown: 'Max Drawdown',
      expectancy: 'Esperanza (R)',
      simSummary: (wins, losses, streak) =>
        `Resultado simulado: ${wins} resultados positivos · ${losses} stops técnicos · Racha negativa máxima: ${streak} operaciones consecutivas. Simulación puramente didáctica.`,
      errors: {
        invalidCapital: 'Introduce un capital didáctico mayor a 0 €.',
        invalidRisk: 'El riesgo porcentual debe estar entre 0.1% y 100%.',
        invalidPrices: 'Los niveles de precio deben ser números positivos.',
        zeroStopDistance:
          'El nivel de invalidación (Stop Loss) debe ser distinto al precio de entrada.',
        invalidBullishTarget:
          'En un escenario alcista, el objetivo técnico debe ser superior al nivel de entrada.',
        invalidBearishTarget:
          'En un escenario bajista, el objetivo técnico debe ser inferior al nivel de entrada.',
      },
    },
    strategy: {
      ariaBuilder: 'Constructor Guiado de Estrategia',
      title: 'Strategy Builder — Constructor Guiado',
      subtitle:
        'Define reglas objetivas para generar tu Ficha de Estrategia Personal educativa.',
      tabsAria: 'Pasos del Strategy Builder',
      steps: [
        '01. Mercado y Contexto',
        '02. Reglas de Entrada',
        '03. Invalidación y Objetivo',
        '04. Riesgo y Disciplina',
      ],
      nameLabel: 'Nombre de la Ficha de Estrategia',
      marketLabel: 'Mercado de Referencia',
      tfLabel: 'Temporalidad Principal',
      entryLabel: 'Condición de Entrada / Zona de Observación',
      filterLabel: 'Filtros de Confluencia Requeridos',
      invalidationLabel: 'Regla de Invalidación Técnica (Stop Loss)',
      targetLabel: 'Regla de Objetivo Técnico y Salida',
      riskLabel: 'Riesgo Máximo por Escenario (%)',
      maxDailyLabel: 'Límite Máximo de Análisis Diarios',
      psychologyLabel: 'Regla de Disciplina y Condiciones de Exclusión',
      defaults: {
        name: 'Setup Pullback Estructural',
        entry:
          'Cierre de vela sobre/bajo EMA 20 en confluencia con soporte/resistencia estático.',
        filter:
          'Mínimo 4/5 confluencias técnicas · Volumen >= 1.2x media · RSI sin exceso.',
        invalidation:
          'Más allá del último máximo/mínimo estructural de swing en la temporalidad de referencia.',
        target:
          'Nivel estático opuesto con relación R:R teórica mínima 1:2.0.',
        psychology:
          'Sin análisis activos durante publicaciones macro de alta volatilidad.',
      },
      errorRequired:
        'Completa el nombre de la ficha, la regla de entrada y la regla de invalidación.',
      savedToast: (name) => `Ficha "${name}" guardada.`,
      backBtn: 'Atrás',
      nextBtn: 'Siguiente Paso',
      saveBtn: 'Guardar Ficha de Estrategia',
      savedListAria: 'Fichas de Estrategia Personales Guardadas',
      savedListTitle: 'Fichas de Estrategia Personales',
      savedListSubtitle:
        'Guardadas localmente en el navegador (y en la nube si inicias sesión) como referencia personal de estudio.',
      riskWord: 'Riesgo',
      perDaySuffix: '/día',
      deleteAria: (name) => `Eliminar estrategia ${name}`,
      entryShort: 'Entrada:',
      invalidationShort: 'Invalidación:',
      targetShort: 'Objetivo:',
      disciplineShort: 'Disciplina:',
    },
    academy: {
      ariaModules: 'Academia y Guías Prácticas',
      title: 'Academia y Guías Prácticas',
      subtitle:
        'Módulos técnicos prácticos sobre estructura de mercado, gestión de riesgo y disciplina.',
      readingPrefix: 'Lectura',
      keyPointsHeading: 'Puntos Clave Operativos',
      practicalExamplePrefix: 'Ejemplo Práctico de Estudio:',
      checklistAria: 'Checklist Pre-Operación',
      checklistTitle: 'Checklist Pre-Operación',
      completedSuffix: 'verificaciones completadas',
      resetBtn: 'Reiniciar',
      allDoneMsg:
        'Todas las verificaciones educativas están completas para el escenario analizado.',
      pendingMsg:
        'Completa todas las verificaciones objetivas antes de anotar el escenario en tu diario de estudio.',
      diagrams: {
        falseBreakoutAria:
          'Esquema educativo comparativo entre breakout válido y falso breakout',
        keyResistance: 'Resistencia Clave',
        falseBreakoutLabel: 'Falso Breakout (Mecha + regreso)',
        validBreakoutLabel: 'Cierre Confirmado + Volumen',
        smallCapAria:
          'Gráfico comparativo de preservación de capital con riesgo del 2% frente al 15%',
        smallCapTitle: 'Impacto de 6 Stops Consecutivos en 100€',
        risk2: 'Riesgo 2%: ~88.6€',
        risk15: 'Riesgo 15%: ~37.7€',
        oroForexAria:
          'Esquema de pullback en EMA durante la sesión Londres Nueva York',
        londonNyWindow: 'Ventana Londres / NY',
        pullbackEma: 'Pullback en EMA',
        cycleAria: 'Ciclo operativo de disciplina en cuatro fases',
        cycleSteps: ['Análisis', 'Confluencia', 'Cálculo R:R', 'Diario'],
      },
    },
    broker: {
      ariaNotice: 'Aviso de Afiliación y Transparencia',
      noticeTitle: 'Divulgación de Afiliación:',
      noticeText:
        'algunos enlaces en esta sección son enlaces partner/IB. Abrir una cuenta mediante estos enlaces puede generar una compensación de afiliación para APM Trading Lab (según nuestro acuerdo IB, puede aplicarse un markup de hasta 2 pips en los spreads).',
      transparencyBtn: 'Transparencia de Afiliados',
      manageLinksBtn: 'Gestionar Enlaces (Admin)',
      minDepositLabel: 'Depósito mínimo',
      platformsLabel: 'Plataformas',
      externalDisclaimer:
        'Sitio externo independiente · Cero captación de fondos en APM Trading Lab',
      tableAria: 'Tabla comparativa transparente de socios',
      tableTitle: 'Resumen Comparativo de Plataformas Externas',
      colType: 'Categoría',
      colPartner: 'Nombre del Partner',
      colDeposit: 'Depósito Indicativo',
      colPlatforms: 'Plataformas Soportadas',
      colAccess: 'Acceso Externo',
      partnerLinkShort: 'Enlace Partner',
    },
    legal: {
      ariaSection: 'Documentación Legal y Cumplimiento',
      title: 'Centro Legal y Transparencia',
      subtitle:
        'Términos de Servicio, Política de Privacidad, Aviso de Riesgos y Transparencia de Afiliados.',
      tabsAria: 'Secciones legales',
      lastUpdatedPrefix: 'Última actualización:',
      docTitles: {
        termini: 'Términos de Servicio',
        privacy: 'Política de Privacidad',
        rischi: 'Aviso de Riesgos',
        affiliazioni: 'Transparencia de Afiliados',
      },
    },
    admin: {
      lockAria: 'Acceso al Panel de Gestión de Enlaces Partner',
      lockTitle: 'Gestión de Enlaces Partner (Ajustes)',
      lockSubtitle: 'Área reservada para el propietario autenticado.',
      editorAria: 'Editor de Brókeres y Enlaces Partner',
      editorTitle: 'Panel de Gestión de Enlaces Partner',
      editorSubtitle:
        'Personaliza nombres de brókeres, URLs de afiliado/IB, depósitos indicativos y textos de tarjetas sin modificar código.',
      resetDefaults: 'Restaurar predeterminados',
      cardLabelPrefix: 'Tarjeta Partner',
      categoryTitleLabel: 'Título de Categoría',
      brokerNameLabel: 'Nombre del Bróker / Plataforma',
      partnerUrlLabel: 'URL Enlace Partner / IB',
      minDepositLabel: 'Depósito Mínimo',
      platformsLabel: 'Plataformas',
      regulationLabel: 'Nota de Regulación / Aviso',
      highlightsLabel: 'Puntos Clave (uno por línea)',
      saveChangesBtn: 'Guardar Cambios Partner',
      savedNotice:
        'Configuración de Enlaces Partner guardada localmente en el navegador.',
      resetNotice: 'Valores predeterminados restaurados.',
      ownerDirectoryTitle: 'Listado de Usuarios Registrados y Visitas (Propietario)',
      ownerDirectoryDescLoggedIn:
        'Has iniciado sesión con la cuenta de propietario verificada. Abre el listado para ver todos los usuarios registrados.',
      ownerDirectoryDescGuest:
        'Para ver las personas registradas y visitas, inicia sesión con Google en la pestaña Cuenta con el correo del propietario.',
      ownerDirectoryOpenBtn: 'Abrir Usuarios Registrados',
      ownerDirectorySignInBtn: 'Ir a Cuenta / Iniciar Sesión',
    },
    account: {
      checking: 'Verificando estado de la cuenta...',
      guestAria: 'Registro e Inicio de Sesión',
      guestTitle: 'Regístrate o Inicia Sesión en APM Trading Lab',
      guestSubtitle:
        'Crea tu perfil gratuito para sincronizar entre dispositivos tus Fichas de Estrategia Personales y la Checklist Pre-Operación.',
      benefit1:
        'Almacenamiento seguro en la nube de tus estrategias creadas en el Strategy Builder.',
      benefit2:
        'Sincronización de la checklist de Academia y tus preferencias de mercado.',
      benefit3:
        'Sin monederos, sin depósitos internos y sin solicitar datos bancarios.',
      connectingGoogle: 'Conectando con Google...',
      googleBtn: 'Regístrate / Inicia Sesión con Google',
      profileAria: 'Perfil de Usuario Registrado',
      accountPrefix: 'Cuenta de ',
      completeTitle: 'Completa el Registro',
      verifiedFallback: 'Cuenta de Google verificada',
      registeredBadge: 'Registrado',
      signOutBtn: 'Cerrar sesión',
      studyLevel: 'Nivel de Estudio',
      preferredMarket: 'Mercado Preferido',
      syncedStrategies: 'Estrategias Sincronizadas',
      nameLabel: 'Nombre o Apodo de Estudiante',
      namePlaceholder: 'Ej. Carlos Méndez',
      expLabel: 'Nivel de Experiencia',
      marketLabel: 'Mercado Principal de Estudio',
      termsConfirm:
        'Confirmo que el registro en APM Trading Lab es exclusivamente para herramientas formativas y analíticas, sin asesoramiento financiero ni depósito de fondos.',
      savingBtn: 'Guardando...',
      updateBtn: 'Actualizar Perfil',
      completeBtn: 'Completar Registro',
      errNameLength: 'Introduce un nombre visible de entre 2 y 60 caracteres.',
      errTermsRequired:
        'Confirma la aceptación del propósito exclusivamente educativo.',
      updatedToast: 'Perfil actualizado y sincronizado.',
      completedToast: 'Registro completado en APM Trading Lab.',
      errSaveGeneric:
        'No se pudo guardar el perfil en este momento. Inténtalo de nuevo.',
      errSaveUnexpected: 'Error inesperado al guardar el perfil.',
      errGoogleCancelled: 'Inicio de sesión cancelado antes de completarse.',
      errGoogleGeneric:
        'No se pudo completar el acceso con Google. Verifica que las ventanas emergentes estén permitidas.',
      ownerBadge: 'Propietario Verificado (Solo Owner)',
      openOwnerPanelBtn: 'Panel Analytics',
      openUsersListBtn: 'Ver Usuarios Registrados',
    },
    ownerPanel: {
      ariaSection: 'Panel Privado de Seguimiento del Propietario',
      badge: 'Área Privada Owner · Invisible para otros usuarios',
      title: 'Seguimiento de Usuarios, Visitas y Actividad',
      subtitle:
        'Acceso exclusivo protegido mediante Firestore Security Rules. Visible solo para el titular verificado.',
      refreshBtn: 'Actualizar Datos',
      loading: 'Cargando métricas protegidas desde Firestore...',
      loadError:
        'No se pudieron cargar los datos de seguimiento. Verifica los permisos de tu cuenta o la conexión.',
      kpiVisits: 'Visitas de Sesión',
      kpiUniqueVisitors: 'Visitantes Únicos',
      kpiRegisteredUsers: 'Usuarios Registrados',
      kpiPartnerClicks: 'Clics en Enlaces Partner',
      tabOverview: 'Resumen',
      tabUsers: 'Usuarios Registrados',
      tabEvents: 'Registro de Visitas y Eventos',
      tabAutoBot: 'Bot Autónomo',
      exportUsersCsv: 'Exportar Usuarios CSV',
      exportEventsCsv: 'Exportar Eventos CSV',
      sectionsTitle: 'Secciones Más Visitadas',
      breakdownTitle: 'Idiomas y Dispositivos',
      languagesLabel: 'Idiomas (Visitas)',
      devicesLabel: 'Dispositivos',
      desktopLabel: 'Escritorio',
      mobileLabel: 'Móvil',
      partnerClicksTitle: 'Clics en Enlaces Partner',
      noPartnerClicks: 'Aún no hay clics registrados en enlaces partner.',
      searchUsersPlaceholder: 'Buscar usuario por nombre o email...',
      colUser: 'Usuario',
      colEmail: 'Email Privado',
      colLevel: 'Nivel',
      colMarket: 'Mercado',
      colStrategies: 'Estrategias',
      colRegisteredAt: 'Registrado',
      noUsers: 'No se encontraron usuarios registrados.',
      eventFilterAll: 'Todos los eventos',
      colTime: 'Fecha / Hora',
      colEvent: 'Evento',
      colSection: 'Sección',
      colDetail: 'Detalle',
      colVisitor: 'Visitante / Cuenta',
      colDeviceLang: 'Dispositivo · Idioma',
      colAction: 'Acciones',
      deleteEventAria: 'Eliminar evento',
      noEvents: 'No se encontraron eventos registrados.',
      eventTypes: {
        visit: 'Visita',
        section_view: 'Cambio de Sección',
        registration_view: 'Abrió Registro',
        registration_started: 'Clic Google Sign-In',
        registration_abandoned: 'Registro Abandonado',
        user_registered: 'Nuevo Registro',
        user_login: 'Inicio de Sesión',
        partner_click: 'Clic Partner',
        strategy_saved: 'Estrategia Guardada',
      },
    },
    ownerBot: {
      badge: 'Simulador Algorítmico Operador · Estudio Multi-Régimen',
      title: 'Simulador Algorítmico Educativo (desde 10 € virtuales)',
      subtitle:
        'Entorno de simulación experimental para probar gestión de riesgo, micro-lotes y límites de drawdown sobre precios reales de TradingView en tiempo real (sin promesas de ganancias).',
      disclaimer:
        'Herramienta exclusivamente educativa y de simulación para el titular: sin asesoramiento financiero ni gestión de capital de terceros.',
      statusActive: 'Simulador Activo · Estudio de Reglas',
      statusPaused: 'En Pausa',
      statusHalted: 'Pausa por Drawdown Diario',
      startBtn: 'Iniciar Bot Autónomo',
      pauseBtn: 'Pausar Bot',
      scanNowBtn: 'Escanear Ahora',
      closeAllBtn: 'Cerrar Todas',
      resetBtn: 'Reiniciar Capital',
      exportTradesCsv: 'Exportar Historial Bot CSV',
      kpiEquity: 'Equity Total',
      kpiBalance: 'Saldo Realizado',
      kpiFloating: 'P&L Flotante',
      kpiWinRate: 'Win Rate y Trades',
      kpiNetReturn: 'Retorno Neto',
      kpiDrawdown: 'Drawdown Máx.',
      kpiScans: 'Ciclos Escaneo',
      configTitle: 'Modo Bot y Capital',
      initialCapitalLabel: 'Capital Inicial (€)',
      riskPctLabel: 'Riesgo por Operación (%)',
      maxPositionsLabel: 'Máx. Posiciones Abiertas',
      minConfluenceLabel: 'Confluencia Mínima (de 5)',
      minRRLabel: 'Ratio R:R Mínimo',
      dailyDdLimitLabel: 'Límite Drawdown Diario (%)',
      marketFilterLabel: 'Mercado Permitido',
      tfFilterLabel: 'Temporalidad Objetivo',
      equityCurveTitle: 'Curva de Equity Autónoma',
      openPositionsTitle: 'Posiciones Abiertas en Tiempo Real',
      noOpenPositions:
        'No hay posiciones abiertas ahora. Inicia el bot o ejecuta un escaneo para buscar configuraciones de scalping rápido.',
      historyTitle: 'Historial de Operaciones del Bot',
      noHistory: 'Aún no hay operaciones cerradas por el bot.',
      decisionLogTitle: 'Registro de Decisiones Autónomas',
      noLogs: 'Aún no hay decisiones registradas.',
      closeTradeBtn: 'Cerrar',
      colSymbol: 'Instrumento',
      colDir: 'Dirección',
      colEntryLive: 'Entrada / Live',
      colSlTp: 'SL / TP',
      colSizeRisk: 'Lotes / Riesgo',
      colPnlPips: 'Pips / P&L (€)',
      colStatus: 'Resultado',
      colRationale: 'Justificación Técnica',
      colClosedAt: 'Cierre',
      statusLabels: {
        OPEN: 'Abierta',
        TP_HIT: 'Take Profit',
        SL_HIT: 'Stop Loss',
        CLOSED_MANUAL: 'Scalp / Cierre',
      },
      tfAll: 'Todas las Temporalidades',
      syncCloudSaved: 'Estado del bot sincronizado con Firestore.',
      ddHaltedBanner:
        'Límite de drawdown diario alcanzado: nuevas aperturas pausadas hasta reinicio o nuevo día.',
      modeAutonomousBadge: 'Autónomo · Scalping Rápido (Sin Reglas)',
      modeRulesBadge: 'Reglas Personalizadas Activas',
      modeAutonomousDesc:
        'Los bots deciden por sí solos cuándo entrar, cuánto arriesgar, hacer scalping rápido en todos los mercados y asegurar beneficios.',
      modeRulesDesc:
        'Modo guiado por tus reglas personalizadas abajo: los bots filtran mercados, temporalidad, R:R y confluencia según tus ajustes.',
      enableRulesBtn: 'Activar Reglas',
      editRulesBtn: 'Editar Reglas',
      hideRulesBtn: 'Ocultar Editor',
      disableRulesBtn: 'Desactivar (Modo Autónomo)',
      autoSummaryLabel: 'Parámetros gestionados automáticamente por el motor scalping:',
      autoSlotsLabel: 'Slots Dinámicos',
      autoRiskLabel: 'Riesgo Adaptativo',
      autoCadenceLabel: 'Escaneo Rápido',
      autoStrategyLabel: 'SL Ajustado y Profit Lock',
    },
  },
};

export function getTranslations(lang: AppLanguage): UITranslations {
  return TRANSLATIONS[lang] ?? TRANSLATIONS.it;
}

export function tMarket(cat: MarketCategory, lang: AppLanguage): string {
  return getTranslations(lang).markets[cat] ?? cat;
}

export function tStructure(st: TechnicalStructure, lang: AppLanguage): string {
  return getTranslations(lang).structures[st] ?? st;
}

export function tBias(bias: ScenarioBias, lang: AppLanguage): string {
  return getTranslations(lang).biases[bias] ?? bias;
}

export function tExperience(
  lvl: ExperienceLevel,
  lang: AppLanguage
): string {
  return getTranslations(lang).experienceLevels[lvl] ?? lvl;
}

export function tSessionName(
  name: 'Londra' | 'New York' | 'Asia',
  lang: AppLanguage
): string {
  return getTranslations(lang).sessions[name] ?? name;
}
