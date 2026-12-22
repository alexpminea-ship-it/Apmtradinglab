export interface VisualQuizScenario {
  id: string;
  title: string;
  category: 'Trend' | 'Livelli' | 'Candele' | 'Rischio';
  prompt: string;
  points: number[]; // 0..100 normalized line path
  highlightLineY?: number; // optional horizontal support/resistance line (0..100)
  highlightLabel?: string;
  candleMode?: {
    o: number;
    h: number;
    l: number;
    c: number;
  };
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const VISUAL_QUIZ_SCENARIOS: VisualQuizScenario[] = [
  {
    id: 'vq-1',
    title: 'Scenario 1 · Leggi la struttura',
    category: 'Trend',
    prompt: 'Osserva la sequenza di massimi e minimi. Che fase di mercato stai vedendo?',
    points: [24, 42, 34, 56, 46, 70, 58, 82],
    options: [
      'Trend rialzista (HH / HL crescenti)',
      'Trend ribassista (LH / LL decrescenti)',
      'Mercato laterale piatto',
      'Nessun dato leggibile',
    ],
    correctIndex: 0,
    explanation:
      'Ogni nuovo impulso segna un massimo più alto (HH) e ogni pullback si ferma sopra il minimo precedente (HL). La direzione dominante è Long.',
  },
  {
    id: 'vq-2',
    title: 'Scenario 2 · Rifiuto sul supporto',
    category: 'Candele',
    prompt: 'Questa candela compare esattamente su una zona di supporto 4H. Cosa racconta?',
    points: [],
    candleMode: { o: 68, h: 80, l: 14, c: 76 },
    options: [
      'Crollo imminente: i venditori controllano tutto',
      'Hammer / Pin Bar rialzista: forte rifiuto dei prezzi bassi',
      'Doji piatta di mercato chiuso',
      'Marubozu ribassista',
    ],
    correctIndex: 1,
    explanation:
      'L’ombra inferiore molto lunga mostra che i compratori hanno assorbito tutta la pressione ribassista chiudendo vicino al massimo.',
  },
  {
    id: 'vq-3',
    title: 'Scenario 3 · Dove NON mettere lo Stop Loss',
    category: 'Rischio',
    prompt: 'Il prezzo rimbalza sulla linea oro (supporto). Qual è la posizione più logica per lo Stop Loss di un acquisto?',
    points: [72, 46, 58, 44, 62, 45, 56],
    highlightLineY: 44,
    highlightLabel: 'SUPPORTO 1.0840',
    options: [
      'Esattamente sopra la linea del supporto (1.0841)',
      'Sotto la fascia di supporto e oltre le ombre di rifiuto (es. 1.0820)',
      'Senza Stop Loss perché il supporto tiene sempre',
      'A 1 pip dal prezzo di ingresso',
    ],
    correctIndex: 1,
    explanation:
      'Lo Stop Loss va oltre il punto che invalida davvero l’idea: sotto la zona elastica del supporto e fuori dal normale rumore delle ombre.',
  },
  {
    id: 'vq-4',
    title: 'Scenario 4 · Inversione di struttura',
    category: 'Trend',
    prompt: 'Il prezzo continua a fare massimi più bassi e minimi più bassi. Che operatività è statisticamente più prudente?',
    points: [82, 62, 71, 50, 60, 38, 46, 24],
    options: [
      'Cercare continuazioni SHORT sui ritracciamenti verso resistenze (LH)',
      'Comprare ad ogni nuovo minimo sperando rimbalzi',
      'Raddoppiare i lotti contro il trend',
      'Ignorare completamente i massimi precedenti',
    ],
    correctIndex: 0,
    explanation:
      'Seguire la sequenza LH/LL riduce l’attrito statistico: vendere sui rimbalzi offre R:R migliori e conferme strutturali chiare.',
  },
  {
    id: 'vq-5',
    title: 'Scenario 5 · Shooting Star su resistenza',
    category: 'Candele',
    prompt: 'Dopo un lungo rally questa candela chiude su una resistenza Daily. Qual è il segnale principale?',
    points: [],
    candleMode: { o: 30, h: 90, l: 20, c: 24 },
    options: [
      'Breakout confermato al rialzo',
      'Forte rifiuto dei massimi (Shooting Star): attenzione a possibili inversioni o pullback',
      'Assenza totale di volatilità',
      'Continuazione garantita senza ritracciamenti',
    ],
    correctIndex: 1,
    explanation:
      'I compratori hanno spinto in alto ma sono stati respinti con forza chiudendo nella parte bassa del range: classico segnale di distribuzione.',
  },
  {
    id: 'vq-6',
    title: 'Scenario 6 · Range Laterale',
    category: 'Livelli',
    prompt: 'Il prezzo oscilla ripetutamente senza creare nuovi trend netti. Cosa evitare?',
    points: [42, 70, 38, 72, 40, 69, 41, 71],
    highlightLineY: 70,
    highlightLabel: 'RESISTENZA RANGE',
    options: [
      'Usare ordini Stop di breakout al centro del range',
      'Attendere gli estremi (supporto/resistenza) o una chiusura netta fuori dal box',
      'Ridurre la leva in attesa di direzione chiara',
      'Verificare il timeframe superiore',
    ],
    correctIndex: 0,
    explanation:
      'Al centro di un range mancano sia direzionalità sia R:R favorevole: entrare con breakout interni genera continui falsi segnali.',
  },
  {
    id: 'vq-7',
    title: 'Scenario 7 · Indecisione Totale',
    category: 'Candele',
    prompt: 'Prima della pubblicazione dei tassi compare questa candela con corpo quasi nullo. Come ti comporti?',
    points: [],
    candleMode: { o: 52, h: 82, l: 20, c: 53 },
    options: [
      'Apri subito la posizione più grande della giornata',
      'Riconosci una Doji di equilibrio: attendi la chiusura post-notizia e la direzione confermata',
      'Spengi lo Stop Loss',
      'Entri Long e Short contemporaneamente con stop stretti',
    ],
    correctIndex: 1,
    explanation:
      'Una Doji prima di un evento macro indica attesa pura tra domanda e offerta. Agire prima del dato espone a spread allargati e slippage.',
  },
  {
    id: 'vq-8',
    title: 'Scenario 8 · Breakout + Retest',
    category: 'Livelli',
    prompt: 'Il prezzo rompe la linea oro verso l’alto e poi torna esattamente a ritestarla dall’alto. Come si legge?',
    points: [28, 48, 36, 54, 42, 76, 56, 86],
    highlightLineY: 55,
    highlightLabel: 'EX RESISTENZA → SUPPORTO',
    options: [
      'Principio di inversione di ruolo: la vecchia resistenza viene testata come nuovo supporto',
      'Segnale automatico che il grafico è guasto',
      'Divieto assoluto di operare per tutto il mese',
      'Perdita istantanea di validità della struttura rialzista',
    ],
    correctIndex: 0,
    explanation:
      'Il retest di una resistenza appena rotta è uno dei setup classici della price action perché offre invalidazione chiara e ottimo R:R.',
  },
];
