import type { AcademyModuleData } from './academyCurriculum';

export const MODULE_ZERO_CHART_BASICS: AcademyModuleData = {
  id: 'modulo-0-leggere-il-grafico',
  order: 1,
  title: 'Leggere il Grafico da Zero',
  level: 'Principiante',
  durationMinutes: 30,
  badge: 'Modulo 1 · Base Assoluta',
  summary:
    'Parti davvero da zero: capisci cos’è un grafico di prezzo, come leggere ogni candela giapponese (Open, High, Low, Close), cosa cambia tra i timeframe e come riconoscere subito trend, supporti e resistenze senza confusione.',
  whatYouWillLearn: [
    'Come si legge l’asse orizzontale (tempo) e verticale (prezzo) di qualsiasi grafico',
    'Anatomia completa della candela giapponese: corpo, ombre e pressione tra domanda e offerta',
    'Differenza pratica tra timeframe bassi (rumore) e alti (struttura affidabile)',
    'Riconoscere a colpo d’occhio trend rialzista, ribassista, laterale, supporti e resistenze',
  ],
  toolLink: {
    sectionId: 'analisi',
    label: 'Grafico & Analisi',
    description: 'Apri il grafico live e esercitati a riconoscere candele, trend e livelli reali.',
  },
  lessons: [
    {
      id: 'les-0-1',
      order: 1,
      title: 'Cos’è un Grafico di Prezzo e Anatomia della Candela (OHLC)',
      durationMinutes: 10,
      objective:
        'Leggere senza esitazioni qualsiasi candela giapponese capendo chi ha vinto la battaglia tra compratori e venditori.',
      content: [
        'Un grafico finanziario è semplicemente la cronologia visiva del prezzo di un asset nel tempo. L’asse orizzontale (in basso) mostra lo scorrere del tempo da sinistra verso destra; l’asse verticale (a destra) mostra il prezzo. Quando la curva sale, i compratori stanno spingendo più dei venditori; quando scende, prevalgono i venditori.',
        'Il formato standard dei professionisti è il grafico a candele giapponesi. Ogni singola candela racchiude quattro dati fondamentali (OHLC) di quel periodo: Open (prezzo di apertura), High (massimo raggiunto), Low (minimo raggiunto) e Close (prezzo di chiusura). La parte piena si chiama Corpo; le linee sottili sopra e sotto si chiamano Ombre o Wick.',
        'Se la chiusura è sopra l’apertura la candela è rialzista (verde): la domanda ha dominato. Se la chiusura è sotto l’apertura la candela è ribassista (rossa): l’offerta ha dominato. Le ombre lunghe sono fondamentali perché raccontano i rifiuti di prezzo: un’ombra inferiore molto lunga indica che il mercato ha provato a scendere ma i compratori hanno assorbito tutto.',
      ],
      practicalExample: {
        market: 'Forex',
        instrument: 'EUR/USD',
        scenario: 'Candela oraria con apertura 1.0840, minimo 1.0822, massimo 1.0856 e chiusura 1.0854.',
        action:
          'Si nota un corpo verde pulito e una lunga ombra inferiore (18 pips di rifiuto ribassista). Il mercato ha respinto i venditori sotto 1.0830.',
        numbers: 'Range totale: 34 pips · Corpo: 14 pips (41%) · Ombra inf.: 18 pips (53%).',
      },
      commonMistake:
        'Guardare solo il colore verde o rosso della candela ignorando quanto è lunga l’ombra: una candela verde con un’enorme ombra superiore spesso segnala debolezza, non forza.',
      keyTakeaways: [
        'Ogni candela sintetizza 4 prezzi: Open, High, Low e Close (OHLC).',
        'Il corpo misura il risultato finale del periodo; le ombre rivelano i tentativi falliti e i rifiuti.',
        'Usa il Laboratorio Interattivo "Candela & Struttura" qui in Academy per manipolare i 4 valori e allenare l’occhio.',
      ],
    },
    {
      id: 'les-0-2',
      order: 2,
      title: 'Timeframe: perché 1 minuto e 4 ore raccontano storie diverse',
      durationMinutes: 10,
      objective:
        'Scegliere il timeframe giusto in base al proprio obiettivo ed evitare di confondere il rumore di breve periodo con un vero trend.',
      content: [
        'Il timeframe indica quanto tempo dura una singola candela. Su un grafico 1m ogni candela rappresenta 60 secondi di contrattazioni; su 15m quindici minuti; su 1H un’ora; su 4H quattro ore; su Daily un’intera giornata di mercato.',
        'I mercati sono frattali: dentro una singola candela Daily ci sono 24 candele da 1 ora e 96 candele da 15 minuti. Più scendi di timeframe, più aumentano il rumore causale, le finte rotture e il peso percentuale dello spread.',
        'L’approccio corretto è top-down (dall’alto verso il basso): si guarda prima Daily o 4H per capire la direzione generale e le zone principali, e solo dopo si scende a 1H o 15m per cercare il punto di ingresso preciso con Stop Loss contenuto.',
      ],
      practicalExample: {
        market: 'Metalli (Oro)',
        instrument: 'XAU/USD',
        scenario: 'Su grafico 1m l’Oro sembra crollare con 5 candele rosse consecutive di 4$.',
        action:
          'Aprendo il 4H si scopre che si tratta di un normale ritracciamento dentro un solido trend rialzista, proprio verso un supporto chiave.',
        numbers: 'Discesa su 1m: -12$ · Movimento su 4H: semplice pullback del 38% dell’impulso precedente.',
      },
      commonMistake:
        'Iniziare a studiare sui grafici a 1 minuto: l’eccesso di candele veloci induce decisioni impulsive, ansia e continui cambi di idea.',
      keyTakeaways: [
        'Più il timeframe è alto, più i livelli tecnici e i pattern hanno peso statistico.',
        'Evita di fare trading sul 1m finché non padroneggi struttura e rischio su 1H e 4H.',
        'Allinea sempre il timeframe di ingresso alla direzione del timeframe superiore.',
      ],
    },
    {
      id: 'les-0-3',
      order: 3,
      title: 'Trend (HH/HL), Mercato Laterale, Supporti e Resistenze',
      durationMinutes: 10,
      objective:
        'Identificare in 5 secondi lo stato di salute di un mercato e tracciare le zone di reazione più pulite.',
      content: [
        'Un grafico può trovarsi solo in tre fasi: Trend Rialzista, Trend Ribassista o Range Laterale. In un trend rialzista il prezzo disegna massimi crescenti (HH - Higher High) e minimi crescenti (HL - Higher Low). In un trend ribassista disegna massimi decrescenti (LH - Lower High) e minimi decrescenti (LL - Lower Low). Nel laterale rimbalza tra un pavimento e un soffitto.',
        'Un Supporto è una zona di prezzo dove in passato la domanda ha fermato la discesa e ha spinto il prezzo verso l’alto. Una Resistenza è una zona dove l’offerta ha frenato la salita respingendo il prezzo verso il basso.',
        'Importante: non pensare a supporti e resistenze come linee sottili al singolo tick, ma come zone elastiche (fasce di prezzo). Inoltre ricorda il principio di inversione di ruolo: quando una resistenza viene rotta con decisione, spesso si trasforma in nuovo supporto.',
      ],
      practicalExample: {
        market: 'Forex',
        instrument: 'GBP/USD',
        scenario: 'Il prezzo rimbalza tre volte in area 1.2680–1.2695 senza riuscire a rompere al ribasso.',
        action:
          'Si traccia una zona di supporto elastica di 15 pips invece di una singola riga rigida e si osserva la reazione della candela 1H.',
        numbers: 'Minimi testati: 1.2692, 1.2684, 1.2688. Conferma rialzista alla chiusura sopra 1.2715.',
      },
      commonMistake:
        'Riempire il grafico di 20 righe e 10 indicatori diversi: se non riesci a vedere a occhio nudo il trend e le 2 zone più vicine, il grafico è troppo sporco.',
      keyTakeaways: [
        'Impara a etichettare HH/HL (rialzo) e LH/LL (ribasso): è la base di tutta l’analisi tecnica.',
        'Supporti e resistenze sono zone di interesse, mai numeri magici al singolo decimale.',
        'Meno righe pulite battono sempre un grafico caotico pieno di segnali contraddittori.',
      ],
    },
  ],
  quiz: {
    title: 'Quiz Modulo 1: Leggere il Grafico da Zero',
    description: 'Verifica di aver assimilato candele OHLC, timeframe e struttura base del prezzo.',
    questions: [
      {
        id: 'q0-1',
        question: 'Cosa indica un’ombra inferiore molto lunga su una candela vicino a un supporto?',
        options: [
          'Il prezzo ha provato a scendere ma i compratori hanno respinto con forza la discesa',
          'Il broker ha spento i server durante la formazione della candela',
          'È garantito al 100% che il prezzo salirà subito di 500 pips',
          'Non ha alcun significato e va ignorata',
        ],
        correctAnswerIndex: 0,
        explanation:
          'Un’ombra inferiore lunga segnala un rifiuto dei prezzi bassi: i venditori hanno spinto giù il mercato ma la domanda ha assorbito l’offerta prima della chiusura.',
      },
      {
        id: 'q0-2',
        question: 'Quale sequenza definisce chiaramente un trend rialzista?',
        options: [
          'Massimi e minimi decrescenti (LH / LL)',
          'Massimi e minimi crescenti (HH / HL)',
          'Prezzo immobile in un rettangolo stretto',
          'Solo candele verdi consecutive senza ritracciamenti',
        ],
        correctAnswerIndex: 1,
        explanation:
          'Un trend rialzista sano alterna impulsi e ritracciamenti segnando massimi sempre più alti (HH) e minimi sempre più alti (HL).',
      },
      {
        id: 'q0-3',
        question: 'Perché ai principianti si sconsiglia di partire dal timeframe a 1 minuto (1m)?',
        options: [
          'Perché i grafici a 1 minuto sono illegali in Europa',
          'Perché contengono molto rumore, falsi segnali e un impatto percentuale elevato dello spread',
          'Perché sul 1m non esistono le candele giapponesi',
          'Perché i mercati chiudono ogni 60 secondi',
        ],
        correctAnswerIndex: 1,
        explanation:
          'Su timeframe molto bassi prevale la micro-volatilità casuale: partire da 1H o 4H rende trend e livelli decisamente più leggibili e affidabili.',
      },
    ],
  },
};

export const MODULE_EIGHT_ORDERS_EXECUTION: AcademyModuleData = {
  id: 'modulo-8-ordini-esecuzione',
  order: 9,
  title: 'Tipi di Ordine, Esecuzione & Gestione Avanzata',
  level: 'Avanzato',
  durationMinutes: 40,
  badge: 'Modulo 9 · Avanzato',
  summary:
    'Passa dalla teoria all’esecuzione pulita: padroneggia ordini Market, Limit e Stop, gestisci slippage e commissioni reali, e applica regole oggettive per break-even, chiusure parziali e trailing stop.',
  whatYouWillLearn: [
    'Differenza operativa tra ordini Market, Buy/Sell Limit e Buy/Sell Stop',
    'Impatto reale di spread, slippage, swap overnight e commissioni ECN sul risultato netto',
    'Come gestire il trade aperto con parziali, break-even strutturale e trailing stop dinamico',
  ],
  toolLink: {
    sectionId: 'calcolatore',
    label: 'Calcolatore Rischio',
    description: 'Simula lotti, rischio monetario e scenari parziali prima di inviare qualsiasi ordine.',
  },
  lessons: [
    {
      id: 'les-8-1',
      order: 1,
      title: 'Ordini Market, Limit e Stop: Scegliere lo Strumento Giusto',
      durationMinutes: 14,
      objective:
        'Evitare ingressi frettolosi scegliendo sempre il tipo di ordine coerente con la struttura del mercato.',
      content: [
        'L’ordine Market esegue subito al miglior prezzo disponibile (Ask per comprare, Bid per vendere). È utile quando serve immediatezza dopo una conferma chiara, ma espone allo spread del momento e a possibile slippage.',
        'Gli ordini Limit (Buy Limit sotto il prezzo, Sell Limit sopra il prezzo) servono per comprare o vendere a un prezzo migliore su un ritracciamento o ritest. Offrono un ottimo rapporto Rischio/Rendimento ma possono restare ineseguiti se il mercato parte senza tornare indietro.',
        'Gli ordini Stop (Buy Stop sopra il prezzo, Sell Stop sotto il prezzo) servono per entrare alla rottura confermata di un livello (breakout/momentum). Non bisogna confonderli con lo Stop Loss, anche se usano lo stesso meccanismo di attivazione.',
      ],
      practicalExample: {
        market: 'Forex',
        instrument: 'USD/JPY',
        scenario: 'Prezzo attuale 152.40 in trend rialzista. Supporto chiave pulito a 151.90.',
        action:
          'Piazzamento di un Buy Limit a 151.95 con Stop Loss a 151.55 (40 pips) e Take Profit a 153.15 (120 pips, 1:3).',
        numbers: 'Entry: 151.95 · SL: -40 pips · TP: +120 pips · R:R 1:3.',
      },
      commonMistake:
        'Entrare a mercato a metà tra supporto e resistenza solo per la paura di perdere il movimento, peggiorando drasticamente il rapporto rischio/rendimento.',
      keyTakeaways: [
        'Limit = entri sul ritracciamento (prezzo migliore).',
        'Stop = entri sulla rottura (conferma di spinta).',
        'Market = entri subito quando la candela di segnale è già chiusa.',
      ],
    },
    {
      id: 'les-8-2',
      order: 2,
      title: 'Costi Nascosti: Spread Variabile, Slippage e Swap Overnight',
      durationMinutes: 12,
      objective:
        'Calcolare la resa reale della strategia includendo tutte le frizioni di esecuzione del broker.',
      content: [
        'Lo spread che vedi in un pomeriggio tranquillo può triplicare durante il cambio sessione (rollover alle 23:00 CET) o nelle news macro. Su strategie di scalping stretto, 1 pip di spread su uno stop da 5 pips equivale al 20% di tassa immediata su ogni operazione.',
        'Lo slippage è la differenza tra il prezzo richiesto e il prezzo effettivamente eseguito quando la liquidità è sottile o il prezzo accelera rapidamente. Vale sia in ingresso sia sugli Stop Loss.',
        'Se mantieni una posizione aperta oltre la mezzanotte del broker entra in gioco lo swap (tasso di interesse overnight): positivo o negativo a seconda del differenziale dei tassi tra le due valute.',
      ],
      practicalExample: {
        market: 'Metalli (Oro)',
        instrument: 'XAU/USD',
        scenario: 'Scalping con Stop Loss di 1.5$ su conto con spread medio di 0.35$.',
        action:
          'Lo spread da solo consuma il 23% del rischio ad ogni singolo trade. Riducendo la frequenza e mirando a setup 1H/15m l’incidenza crolla sotto il 5%.',
        numbers: 'Costi scalping stretto: 0.35 / 1.50 = 23.3% · Costi intraday ampio (7$ SL): 5%.',
      },
      commonMistake:
        'Valutare un backtest perfetto senza includere spread e commissioni: una strategia con profit factor 1.15 su carta può diventare negativa dal vivo.',
      keyTakeaways: [
        'Più è stretto lo Stop Loss, più lo spread pesa in percentuale sul risultato.',
        'Controlla il costo di rollover prima di tenere aperte posizioni nel fine settimana.',
        'Inserisci sempre un margine realistico di costi in ogni simulazione o backtest.',
      ],
    },
    {
      id: 'les-8-3',
      order: 3,
      title: 'Gestione Attiva: Break-Even Strutturale, Parziali e Trailing Stop',
      durationMinutes: 14,
      objective:
        'Proteggere il capitale e lasciare correre i profitti senza soffocare le operazioni troppo presto.',
      content: [
        'Spostare lo Stop Loss a Break-Even dopo appena +0.5R è uno degli errori più comuni: il mercato fa un normale respiro, ti butta fuori a zero e poi vola verso il Take Profit. Il Break-Even va applicato solo dopo che il prezzo ha rotto una struttura reale a favore (es. un nuovo massimo HH o almeno +1R/+1.5R).',
        'La chiusura parziale consiste nel chiudere ad esempio il 50% della posizione al primo target chiave (es. 1:1.5 o 1:2) e lasciare il restante 50% correre verso il target esteso con stop protetto. Riduce drasticamente lo stress emotivo.',
        'Il Trailing Stop strutturale segue l’andamento del prezzo spostando lo Stop Loss sotto ogni nuovo minimo crescente (HL) nei long o sopra ogni massimo decrescente (LH) negli short.',
      ],
      practicalExample: {
        market: 'Forex',
        instrument: 'EUR/USD',
        scenario: 'Ingresso Long da 0.40 lotti. Target 1 raggiunto a +1.5R con rottura di un massimo precedente.',
        action:
          'Chiusura parziale di 0.20 lotti (+1.5R incassati) e spostamento dello Stop Loss dei restanti 0.20 lotti a pareggio strutturale.',
        numbers: 'Scenario peggiore: +0.75R garantiti · Scenario migliore (TP2 a +3R): +2.25R totali.',
      },
      commonMistake:
        'Modificare lo Stop Loss per allargarlo sperando che il mercato torni indietro: lo Stop Loss si sposta solo nella direzione di riduzione del rischio.',
      keyTakeaways: [
        'Mai spostare lo Stop Loss contro la propria operazione.',
        'Le chiusure parziali equilibrano sicurezza psicologica e cattura dei trend ampi.',
        'Aggancia il Trailing Stop ai punti di struttura (HL/LH), non a distanze casuali.',
      ],
    },
  ],
  quiz: {
    title: 'Quiz Modulo 9: Ordini & Esecuzione',
    description: 'Metti alla prova la gestione pratica degli ordini e dei costi reali.',
    questions: [
      {
        id: 'q8-1',
        question: 'Quale ordine pendente usi se il prezzo è a 1.0900 e vuoi COMPRARE solo se scende fino al supporto a 1.0860?',
        options: ['Buy Stop', 'Buy Limit', 'Sell Limit', 'Sell Stop'],
        correctAnswerIndex: 1,
        explanation:
          'Il Buy Limit è un ordine di acquisto pendente posizionato sotto il prezzo attuale per entrare su un ritracciamento.',
      },
      {
        id: 'q8-2',
        question: 'Perché spostare subito lo Stop Loss a Break-Even appena si è a +0.3R spesso riduce il rendimento?',
        options: [
          'Perché viene spesso colpito dal normale rumore del mercato prima che il trend raggiunga il target',
          'Perché i broker vietano il Break-Even sotto +5R',
          'Perché azzera il margine disponibile',
          'Perché raddoppia automaticamente lo spread',
        ],
        correctAnswerIndex: 0,
        explanation:
          'Una gestione prematura soffoca il trade durante un normalissimo pullback. Il Break-Even va legato a una conferma di struttura o a un avanzamento significativo (es. +1R).',
      },
      {
        id: 'q8-3',
        question: 'Quando pesa di più lo spread in termini percentuali sul rischio del trade?',
        options: [
          'Quando usi Stop Loss molto ampi sul timeframe Daily',
          'Quando usi Stop Loss molto stretti (es. scalping rapido con SL da pochi pips)',
          'Non varia mai',
          'Solo quando non hai posizioni aperte',
        ],
        correctAnswerIndex: 1,
        explanation:
          'A parità di spread in pips, più è piccolo lo Stop Loss e maggiore è la percentuale di rischio immediatamente assorbita dal costo di esecuzione.',
      },
    ],
  },
};

export const MODULE_NINE_SYSTEMATIC_BOT: AcademyModuleData = {
  id: 'modulo-9-trading-sistematico-bot',
  order: 10,
  title: 'Trading Sistematico, Regimi & Bot Multi-Strategia',
  level: 'Esperto',
  durationMinutes: 45,
  badge: 'Modulo 10 · Esperto',
  summary:
    'Il livello avanzato per pensare come un quant trader: edge statistico e out-of-sample, riconoscimento del regime di mercato (trend vs range vs alta volatilità), architettura delle 5 modalità dei bot e gestione del rischio di portafoglio.',
  whatYouWillLearn: [
    'Come distinguere un vero edge statistico dall’overfitting su dati storici',
    'Classificazione oggettiva del regime di mercato (Trend, Range, Alta Volatilità, News Shock)',
    'Come abbinare stili operativi diversi (Scalp Aggressivo, Intraday Momentum, Swing, Pullback, Difensivo) e limiti globali di portafoglio',
  ],
  toolLink: {
    sectionId: 'strategia',
    label: 'Strategy Builder',
    description: 'Formalizza regole deterministiche, condizioni di filtro e profili di rischio.',
  },
  lessons: [
    {
      id: 'les-9-1',
      order: 1,
      title: 'Edge Statistico, Profit Factor e Trappola dell’Overfitting',
      durationMinutes: 15,
      objective:
        'Valutare qualsiasi strategia manuale o automatica con metriche quantitative robuste.',
      content: [
        'Un edge statistico non significa vincere sempre: significa avere un’Aspettativa Matematica (Expectancy) positiva su centinaia di trade: E = (WinRate × GainMedio) - (LossRate × LossMedio). Un’altra metrica chiave è il Profit Factor: somma dei profitti lordi divisa per somma delle perdite lorde (sopra 1.3–1.5 su ampio campione è solido).',
        'L’overfitting (sovra-ottimizzazione) accade quando si aggiungono troppi filtri su misura finché la curva storica sembra perfetta. Quando quella strategia va in mercato reale, si rompe immediatamente perché aveva imparato a memoria il rumore passato invece della dinamica reale.',
        'La difesa professionale è la validazione out-of-sample e walk-forward: si progetta la regola su un periodo storico, poi la si testa su un periodo mai visto prima, e infine la si verifica in demo live per decine di operazioni.',
      ],
      practicalExample: {
        market: 'Metalli (Oro)',
        instrument: 'XAU/USD',
        scenario: 'Strategia A: Win-rate 78% su 18 trade ottimizzati con 6 indicatori. Strategia B: Win-rate 48%, R:R 1:2.2 su 240 trade con 2 regole chiare.',
        action:
          'La Strategia B è molto più robusta perché poggia su un campione ampio e su pochi parametri con logica di mercato reale.',
        numbers: 'Aspettativa B = (0.48 × 2.2) - (0.52 × 1) = +0.536R per trade.',
      },
      commonMistake:
        'Giudicare un bot o una strategia dopo appena 5–10 trade: la varianza di breve periodo può far sembrare pessimo un sistema vincente e ottimo un sistema perdente.',
      keyTakeaways: [
        'Scegli sempre semplicità e campioni ampi (100+ trade) al posto di curve storiche perfette ma fragili.',
        'Expectancy e Drawdown Massimo contano più del solo Win-Rate.',
        'Testa sempre Out-of-Sample e in demo prima di allocare rischio reale.',
      ],
    },
    {
      id: 'les-9-2',
      order: 2,
      title: 'Regimi di Mercato e Filtri di Volatilità (ATR & Correlazione)',
      durationMinutes: 15,
      objective:
        'Capire perché nessuna singola strategia funziona in ogni contesto e usare filtri quantitativi per disattivarla nei momenti ostili.',
      content: [
        'Il mercato attraversa cicli ben precisi: Trend Direzionale (ottimo per breakout e momentum), Range Laterale (ottimo per mean-reversion e limiti), Alta Volatilità Disordinata (tipica delle news macro) e Bassa Liquidità (notte asiatica/chiusure).',
        'Un sistema esperto misura prima il regime usando indicatori come ADX (forza direzionale), ATR (ampiezza media della volatilità) e sessione oraria attiva. Se un bot di trend prova a operare dentro un range stretto, accumula continui stop.',
        'Allo stesso modo bisogna monitorare la correlazione di portafoglio: aprire contemporaneamente Long su EUR/USD, Long su GBP/USD e Long su Oro significa fare quasi la stessa scommessa triplicata contro il Dollaro USA.',
      ],
      practicalExample: {
        market: 'Forex',
        instrument: 'EUR/USD + GBP/USD',
        scenario: 'Entrambi i segnali scattano insieme con rischio 1.5% ciascuno.',
        action:
          'Riconoscendo l’alta correlazione positiva (>0.80), il gestore di portafoglio dimezza ciascuna taglia a 0.75% così il rischio reale sul Dollaro resta 1.5%.',
        numbers: 'Esposizione aggregata corretta: 0.75% + 0.75% = 1.5% (invece di 3.0% nascosto).',
      },
      commonMistake:
        'Aprire 4 operazioni su valute correlate convinti di diversificare, quando un solo dato USA negativo le colpisce tutte insieme.',
      keyTakeaways: [
        'Prima scegli se il mercato è in trend o in range; solo dopo applica la strategia adatta.',
        'L’ATR permette di dimensionare lo Stop Loss in modo oggettivo rispetto alla volatilità reale.',
        'Controlla sempre l’esposizione netta per valuta singola (soprattutto USD).',
      ],
    },
    {
      id: 'les-9-3',
      order: 3,
      title: 'Architettura dei Bot Multi-Modalità & Kill Switch Globale',
      durationMinutes: 15,
      objective:
        'Padroneggiare le logiche di controllo rischio e la selezione delle modalità operative nei sistemi automatici.',
      content: [
        'Nei bot professionali la strategia di ingresso è solo una parte del sistema. Il cuore vero è il motore di protezione: massimo rischio per trade, numero massimo di posizioni simultanee, cooldown dopo uno stop, blocco durante finestre macro e limite di perdita giornaliera (Daily Drawdown Cap).',
        'La separazione in modalità operative permette di adattare il motore al contesto: Scalp Aggressivo (cerca micro-impulsi rapidi con soglie basse ma target stretti), Intraday Momentum (solo in sessione liquida con trend confermato), Pullback Strutturale (ingressi pazienti sui ritracciamenti) e Swing/Difensivo (selettività massima su timeframe alti).',
        'Il Kill Switch globale è il paracadute finale: quando la volatilità diventa anomala o il drawdown giornaliero raggiunge la soglia prestabilita, l’esecuzione automatica si arresta immediatamente evitando la spirale di perdite.',
      ],
      practicalExample: {
        market: 'Metalli (Oro)',
        instrument: 'XAU/USD',
        scenario: 'Bot in modalità Scalp Aggressivo subisce 2 stop ravvicinati su cambio di volatilità improvviso.',
        action:
          'Il cooldown automatico sospende nuovi ingressi per il ciclo successivo e il Daily Cap blocca ulteriori rischi fino al giorno dopo.',
        numbers: 'Perdita contenuta al -2% giornaliero invece di inseguire il mercato con overtrading automatico.',
      },
      commonMistake:
        'Disattivare i limiti di rischio o cambiare modalità continuamente dopo due sole operazioni in perdita per forzare il recupero.',
      keyTakeaways: [
        'Un buon bot sa soprattutto QUANDO NON OPERARE.',
        'Mantieni sempre attivi Daily Drawdown Cap, limite posizioni aperte e cooldown.',
        'Monitora le performance per singola modalità sul Journal prima di modificare i parametri.',
      ],
    },
  ],
  quiz: {
    title: 'Quiz Modulo 10: Trading Sistematico & Bot',
    description: 'Verifica la tua padronanza dei concetti quantitativi, dei regimi e del rischio di portafoglio.',
    questions: [
      {
        id: 'q9-1',
        question: 'Che cos’è l’overfitting nello sviluppo di una strategia o di un bot?',
        options: [
          'Avere un margine libero molto alto sul conto',
          'Sovra-adattare troppe regole al rumore storico passato facendo crollare la strategia sui dati futuri reali',
          'Usare uno Stop Loss fisso dello 1%',
          'Chiudere il computer durante le festività',
        ],
        correctAnswerIndex: 1,
        explanation:
          'L’overfitting produce curve storiche bellissime ma fragili: validare su campioni out-of-sample e tenere poche regole chiare evita questa trappola.',
      },
      {
        id: 'q9-2',
        question: 'Se apri simultaneamente Long EUR/USD e Long GBP/USD con 1.5% di rischio ciascuno, qual è il rischio reale nascosto?',
        options: [
          'Zero perché sono due coppie diverse',
          'Circa il 3% concentrato contro la stessa valuta (Dollaro USA) per via dell’alta correlazione positiva',
          'Esattamente lo 0.5%',
          'Si annullano perfettamente a vicenda',
        ],
        correctAnswerIndex: 1,
        explanation:
          'EUR/USD e GBP/USD tendono a muoversi nella stessa direzione contro USD: trattarle come indipendenti raddoppia silenziosamente l’esposizione.',
      },
      {
        id: 'q9-3',
        question: 'Qual è lo scopo principale del Daily Drawdown Cap (limite perdita giornaliera) in un sistema automatico?',
        options: [
          'Garantire guadagni raddoppiati ogni giorno',
          'Fermare l’esecuzione automatica in presenza di condizioni ostili o anomalie proteggendo il capitale del conto',
          'Velocizzare l’apertura degli ordini',
          'Eliminare lo spread del broker',
        ],
        correctAnswerIndex: 1,
        explanation:
          'Il Kill Switch giornaliero è l’ultima linea di difesa che impedisce a un regime di mercato avverso o a una serie negativa di compromettere il conto.',
      },
    ],
  },
};
