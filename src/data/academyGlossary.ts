export type GlossaryCategory =
  | 'Base Grafico'
  | 'Rischio & Ordini'
  | 'Analisi Tecnica'
  | 'Macro & Esecuzione'
  | 'Quant & Bot';

export interface GlossaryTerm {
  id: string;
  term: string;
  category: GlossaryCategory;
  shortDef: string;
  example: string;
}

export const ACADEMY_GLOSSARY: GlossaryTerm[] = [
  {
    id: 'adx',
    term: 'ADX (Average Directional Index)',
    category: 'Quant & Bot',
    shortDef: 'Misura la forza di un trend da 0 a 100 (non la direzione). Sopra 25 indica mercato direzionale; sotto 20 indica fase laterale.',
    example: 'Se ADX è a 14 su EUR/USD, un bot trend-following dovrebbe restare fermo.',
  },
  {
    id: 'ask-bid',
    term: 'Ask / Bid',
    category: 'Base Grafico',
    shortDef: 'Bid è il prezzo a cui puoi vendere subito; Ask è il prezzo a cui puoi comprare subito. La differenza tra i due è lo spread.',
    example: 'EUR/USD quotato 1.0850 / 1.0851 ha 1 pip di spread.',
  },
  {
    id: 'atr',
    term: 'ATR (Average True Range)',
    category: 'Analisi Tecnica',
    shortDef: 'Indica l’escursione media del prezzo per candela. Serve a calibrare Stop Loss realistici rispetto alla volatilità reale.',
    example: 'Se l’ATR 1H dell’Oro è 8$, uno stop di 1.5$ verrà quasi sempre colpito dal rumore.',
  },
  {
    id: 'break-even',
    term: 'Break-Even (BE)',
    category: 'Rischio & Ordini',
    shortDef: 'Spostare lo Stop Loss al prezzo di ingresso dopo che il mercato ha confermato la direzione, eliminando il rischio monetario iniziale.',
    example: 'Dopo +1.5R e rottura di un massimo precedente, porti lo SL al prezzo di entrata.',
  },
  {
    id: 'breakout',
    term: 'Breakout',
    category: 'Analisi Tecnica',
    shortDef: 'Rottura decisa di una resistenza o di un supporto accompagnata da espansione di volatilità e chiusura candela oltre il livello.',
    example: 'Chiusura 1H sopra il massimo asiatico a 1.0845 con corpo pieno.',
  },
  {
    id: 'buy-limit',
    term: 'Buy Limit / Sell Limit',
    category: 'Rischio & Ordini',
    shortDef: 'Ordini pendenti per entrare su un ritracciamento a un prezzo migliore di quello attuale (Buy Limit sotto, Sell Limit sopra).',
    example: 'Prezzo a 1.0900: piazzi un Buy Limit sul supporto a 1.0860.',
  },
  {
    id: 'buy-stop',
    term: 'Buy Stop / Sell Stop',
    category: 'Rischio & Ordini',
    shortDef: 'Ordini pendenti che scattano solo se il prezzo rompe un livello in continuazione (Buy Stop sopra, Sell Stop sotto).',
    example: 'Buy Stop 2 pips sopra una resistenza per cavalcare il breakout.',
  },
  {
    id: 'confluenza',
    term: 'Confluenza',
    category: 'Analisi Tecnica',
    shortDef: 'Sovrapposizione di più segnali indipendenti nella stessa zona di prezzo (es. supporto 4H + EMA + rifiuto candela).',
    example: 'Un setup con 4 confluenze allineate ha qualità superiore a un singolo incrocio di medie.',
  },
  {
    id: 'correlazione',
    term: 'Correlazione',
    category: 'Quant & Bot',
    shortDef: 'Misura quanto due asset si muovono insieme (positiva) o in direzione opposta (inversa).',
    example: 'EUR/USD e GBP/USD salgono spesso insieme contro USD: aprirle entrambe raddoppia il rischio USD.',
  },
  {
    id: 'cpi',
    term: 'CPI (Inflazione)',
    category: 'Macro & Esecuzione',
    shortDef: 'Indice dei prezzi al consumo. Un dato più alto del previsto spinge le banche centrali a mantenere tassi elevati.',
    example: 'CPI USA caldo → Dollaro forte → pressione ribassista su Oro ed EUR/USD.',
  },
  {
    id: 'doji',
    term: 'Doji',
    category: 'Base Grafico',
    shortDef: 'Candela con corpo piccolissimo dove apertura e chiusura coincidono quasi. Segnala equilibrio o indecisione.',
    example: 'Una Doji dopo un forte rally vicino a una resistenza invita a prudenza.',
  },
  {
    id: 'drawdown',
    term: 'Drawdown (DD)',
    category: 'Rischio & Ordini',
    shortDef: 'Discesa percentuale dal picco massimo del conto al punto più basso successivo. Il recupero è asimmetrico.',
    example: 'Una perdita del -50% richiede un guadagno del +100% solo per tornare in pari.',
  },
  {
    id: 'dxy',
    term: 'DXY (Dollar Index)',
    category: 'Macro & Esecuzione',
    shortDef: 'Indice che misura la forza del Dollaro USA contro un paniere di valute maggiori (soprattutto Euro).',
    example: 'Quando il DXY rompe al rialzo, EUR/USD e XAU/USD tendono a indebolirsi.',
  },
  {
    id: 'ema',
    term: 'EMA (Media Mobile Esponenziale)',
    category: 'Analisi Tecnica',
    shortDef: 'Media del prezzo che pesa di più le candele recenti. Utile per valutare direzione del trend e supporti dinamici.',
    example: 'EMA 20 sopra EMA 50 con inclinazione positiva segnala momentum rialzista.',
  },
  {
    id: 'engulfing',
    term: 'Engulfing (Candela Avvolgente)',
    category: 'Base Grafico',
    shortDef: 'Pattern a due candele dove il corpo della seconda avvolge interamente quello della precedente nella direzione opposta.',
    example: 'Engulfing rialzista su supporto 4H dopo una fase correttiva.',
  },
  {
    id: 'expectancy',
    term: 'Expectancy (Aspettativa Matematica)',
    category: 'Quant & Bot',
    shortDef: 'Guadagno o perdita media attesa per singolo trade: (WinRate × GainMedio) - (LossRate × LossMedio).',
    example: 'Con 45% win-rate e R:R 1:2, l’aspettativa è +0.35R per operazione.',
  },
  {
    id: 'fomo',
    term: 'FOMO',
    category: 'Rischio & Ordini',
    shortDef: 'Paura di restare fuori che porta a inseguire un movimento già partito senza piano né Stop Loss coerente.',
    example: 'Comprare un’esplosione verde dopo 4 candele consecutive senza attendere il pullback.',
  },
  {
    id: 'hammer',
    term: 'Hammer / Pin Bar',
    category: 'Base Grafico',
    shortDef: 'Candela con corpo piccolo e ombra molto lunga che segnala un netto rifiuto di un livello di prezzo.',
    example: 'Ombra inferiore doppia del corpo su una zona di domanda consolidata.',
  },
  {
    id: 'hh-hl',
    term: 'HH / HL / LH / LL',
    category: 'Base Grafico',
    shortDef: 'Massimi e minimi crescenti (HH/HL = trend rialzista) o decrescenti (LH/LL = trend ribassista).',
    example: 'Finché il prezzo mantiene HL crescenti, la struttura resta rialzista.',
  },
  {
    id: 'kill-switch',
    term: 'Kill Switch',
    category: 'Quant & Bot',
    shortDef: 'Arresto immediato di sicurezza che blocca nuovi ordini automatici in caso di anomalia, news shock o drawdown massimo.',
    example: 'Superato il -3% giornaliero, il bot sospende l’operatività fino al giorno successivo.',
  },
  {
    id: 'leva',
    term: 'Leva Finanziaria',
    category: 'Rischio & Ordini',
    shortDef: 'Moltiplicatore che consente di controllare una posizione più grande del capitale depositato. Amplifica sia profitti sia perdite.',
    example: 'La leva non decide il rischio: il rischio lo decidono lotti e distanza dello Stop Loss.',
  },
  {
    id: 'liquidity-sweep',
    term: 'Liquidity Sweep (Caccia agli Stop)',
    category: 'Analisi Tecnica',
    shortDef: 'Rapida puntura oltre un massimo o minimo evidente che attiva gli stop retail prima di invertire bruscamente.',
    example: 'Spike di 8 pips sotto il minimo di Londra seguito da chiusura 1H rialzista.',
  },
  {
    id: 'lotto',
    term: 'Lotto (Standard / Mini / Micro)',
    category: 'Rischio & Ordini',
    shortDef: 'Unità di misura del volume: 1.00 lotto = 100.000 unità (~10$/pip su EUR/USD), 0.10 = ~1$/pip, 0.01 = ~0.10$/pip.',
    example: 'Su un conto da 1.000€ con rischio 1% (10€) e SL da 20 pips servono 0.05 lotti.',
  },
  {
    id: 'marubozu',
    term: 'Marubozu',
    category: 'Base Grafico',
    shortDef: 'Candela con corpo pieno e ombre quasi assenti: mostra dominio totale di compratori o venditori.',
    example: 'Marubozu rialzista in uscita da un consolidamento segnala spinta reale.',
  },
  {
    id: 'nfp',
    term: 'NFP (Non-Farm Payrolls)',
    category: 'Macro & Esecuzione',
    shortDef: 'Dato mensile USA sull’occupazione (primo venerdì del mese). Genera altissima volatilità e spread allargati.',
    example: 'Evita nuovi ordini nei 15 minuti prima e dopo la pubblicazione alle 14:30 CET.',
  },
  {
    id: 'ohlc',
    term: 'OHLC',
    category: 'Base Grafico',
    shortDef: 'Open, High, Low, Close: i 4 prezzi essenziali racchiusi in ogni singola candela giapponese.',
    example: 'Una candela con Open 1.0800, High 1.0840, Low 1.0790, Close 1.0835 è chiaramente rialzista.',
  },
  {
    id: 'overfitting',
    term: 'Overfitting',
    category: 'Quant & Bot',
    shortDef: 'Eccesso di ottimizzazione sui dati storici che rende la strategia perfetta nel passato ma fragile dal vivo.',
    example: 'Una regola con 8 filtri incastrati su soli 25 trade quasi sempre fallisce out-of-sample.',
  },
  {
    id: 'pip',
    term: 'Pip',
    category: 'Base Grafico',
    shortDef: 'Variazione minima convenzionale di prezzo: 0.0001 su EUR/USD, 0.01 su coppie JPY, ~0.10$ sull’Oro.',
    example: 'Da 1.0820 a 1.0850 sono 30 pips.',
  },
  {
    id: 'profit-factor',
    term: 'Profit Factor',
    category: 'Quant & Bot',
    shortDef: 'Rapporto tra somma dei profitti lordi e somma delle perdite lorde. Valori sopra 1.3–1.5 su 100+ trade indicano solidità.',
    example: '3.000€ vinti / 2.000€ persi = Profit Factor 1.50.',
  },
  {
    id: 'pullback',
    term: 'Pullback / Retest',
    category: 'Analisi Tecnica',
    shortDef: 'Ritracciamento temporaneo del prezzo verso un livello già rotto o una media mobile prima di riprendere il trend.',
    example: 'Rottura di 1.2700, ritorno calmo a 1.2700 e ripartenza al rialzo.',
  },
  {
    id: 'rr',
    term: 'R:R (Rischio / Rendimento)',
    category: 'Rischio & Ordini',
    shortDef: 'Rapporto tra quanto rischi (SL = 1R) e quanto punti a guadagnare (TP). Determina il win-rate di pareggio.',
    example: 'Con R:R 1:2 basta un win-rate del 33.4% per andare in pareggio.',
  },
  {
    id: 'rsi',
    term: 'RSI (Relative Strength Index)',
    category: 'Analisi Tecnica',
    shortDef: 'Oscillatore di momentum da 0 a 100. Sopra 70 indica eccesso rialzista; sotto 30 eccesso ribassista. Utile anche per divergenze.',
    example: 'Nuovo massimo del prezzo con RSI più basso = divergenza ribassista.',
  },
  {
    id: 'slippage',
    term: 'Slippage',
    category: 'Macro & Esecuzione',
    shortDef: 'Differenza tra il prezzo richiesto e il prezzo realmente eseguito in momenti di alta volatilità o scarsa liquidità.',
    example: 'Durante una notizia della Fed uno Stop Loss può essere eseguito alcuni pips più lontano.',
  },
  {
    id: 'spread',
    term: 'Spread',
    category: 'Macro & Esecuzione',
    shortDef: 'Costo implicito tra Ask e Bid applicato dal broker all’apertura di ogni operazione.',
    example: 'Pesa molto di più nello scalping stretto rispetto allo swing trading.',
  },
  {
    id: 'swap',
    term: 'Swap / Rollover',
    category: 'Macro & Esecuzione',
    shortDef: 'Addebito o accredito di interesse applicato alle posizioni mantenute aperte oltre la mezzanotte del broker.',
    example: 'Controlla lo swap triplo del mercoledì prima di tenere posizioni multiday.',
  },
  {
    id: 'walk-forward',
    term: 'Walk-Forward / Out-of-Sample',
    category: 'Quant & Bot',
    shortDef: 'Tecnica di validazione che testa una strategia su dati mai usati durante la creazione delle sue regole.',
    example: 'Tarare su 2022–2024 e validare su 2025–2026 senza ritoccare i parametri.',
  },
];

export const GLOSSARY_CATEGORIES: Array<'Tutti' | GlossaryCategory> = [
  'Tutti',
  'Base Grafico',
  'Rischio & Ordini',
  'Analisi Tecnica',
  'Macro & Esecuzione',
  'Quant & Bot',
];
