import type { AppSection } from '../types/trading';
import {
  MODULE_ZERO_CHART_BASICS,
  MODULE_EIGHT_ORDERS_EXECUTION,
  MODULE_NINE_SYSTEMATIC_BOT,
} from './academyExtraModules';

export interface AcademyLesson {
  id: string;
  order: number;
  title: string;
  durationMinutes: number;
  objective: string;
  content: string[];
  practicalExample: {
    market: 'Forex' | 'Metalli (Oro)';
    instrument: string;
    scenario: string;
    action: string;
    numbers: string;
  };
  commonMistake: string;
  keyTakeaways: [string, string, string];
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctAnswerIndex: number;
  explanation: string;
}

export interface AcademyModuleData {
  id: string;
  order: number;
  title: string;
  level: 'Principiante' | 'Intermedio' | 'Avanzato' | 'Esperto';
  durationMinutes: number;
  badge: string;
  summary: string;
  whatYouWillLearn: string[];
  toolLink: {
    sectionId: AppSection;
    label: string;
    description: string;
  };
  lessons: AcademyLesson[];
  quiz: {
    title: string;
    description: string;
    questions: QuizQuestion[];
  };
}

const CORE_ACADEMY_MODULES: AcademyModuleData[] = [
  {
    id: 'modulo-1-fondamenti',
    order: 1,
    title: 'Fondamenti e Psicologia del Trading',
    level: 'Principiante',
    durationMinutes: 35,
    badge: 'Modulo 1 · Base',
    summary:
      'Impara cos’è il trading finanziario, come funzionano mercati e sessioni mondiali, la meccanica di spread, leva e lotti, e costruisci una mentalità disciplinata per non cadere nelle trappole di overtrading e gambling.',
    whatYouWillLearn: [
      'Differenza sostanziale tra trading statistico e gioco d’azzardo (gambling)',
      'Le tre grandi sessioni di mercato (Tokyo, Londra, New York) e gli orari con liquidità reale',
      'Cosa sono spread, leva finanziaria, lotti e pips senza formule oscure',
      'Come gestire emozioni distruttive, FOMO (paura di restare fuori) e revenge trading',
    ],
    toolLink: {
      sectionId: 'journal',
      label: 'Trading Journal',
      description: 'Traccia le tue emozioni e la disciplina statistica prima e dopo ogni operazione.',
    },
    lessons: [
      {
        id: 'les-1-1',
        order: 1,
        title: 'Cos’è il Trading, i Mercati e le Sessioni Mondiali',
        durationMinutes: 10,
        objective:
          'Comprendere il funzionamento dello scambio di valute e asset, e individuare gli orari in cui il mercato offre liquidità pulita.',
        content: [
          'Il trading online è l’attività di compravendita di strumenti finanziari (come coppie di valute, materie prime, indici e azioni) con l’obiettivo di trarre vantaggio dalle oscillazioni di prezzo nel tempo. A differenza dell’investimento a lungo termine (buy & hold), il trader lavora su orizzonti temporali più brevi (da pochi minuti a diversi giorni).',
          'Il mercato Forex è decentralizzato e aperto 24 ore su 24, dal lunedì al venerdì. Tuttavia, non tutte le ore sono uguali: la giornata si suddivide in tre grandi sessioni: Asiatica (Tokyo/Sydney, 01:00–09:00 CET), Europea (Londra, 09:00–17:30 CET) e Americana (New York, 14:30–22:00 CET).',
          'La finestra più liquida e volatile della giornata è la sovrapposizione Londra/New York (14:30–17:30 CET), quando i grandi istituzionali muovono la maggior parte dei volumi mondiali. Operare durante le sessioni morte (es. tarda sera o notte) espone a spread allargati e movimenti casuali privi di continuazione.',
        ],
        practicalExample: {
          market: 'Forex',
          instrument: 'EUR/USD',
          scenario: 'Apertura sessione di Londra alle ore 09:00 CET con rottura del massimo asiatico.',
          action:
            'Invece di comprare subito alla cieca, si osserva se il breakout ha volume reale e si attende un ritracciamento sulla zona di prezzo chiave.',
          numbers: 'Range asiatico: 1.0820 - 1.0845 (25 pips). Rottura a 1.0850 con conferma su grafico orario.',
        },
        commonMistake:
          'Operare alle 23:00 quando il mercato è illiquido, subendo uno spread 3 volte superiore al normale e movimenti lenti o erratici.',
        keyTakeaways: [
          'Il trading non è una corsa continua: si opera solo quando il mercato ha volume e volatilità pulita.',
          'La sovrapposizione Londra–New York (14:30–17:30 CET) concentra i volumi più alti e gli spread più bassi.',
          'Riconoscere la sessione evita di entrare in falsi movimenti guidati da scarsa liquidità.',
        ],
      },
      {
        id: 'les-1-2',
        order: 2,
        title: 'Meccanica Operativa: Spread, Leva, Lotti e Pip',
        durationMinutes: 12,
        objective:
          'Padroneggiare le unità di misura fondamentali del trading per sapere sempre esattamente quanto vale ogni tick di prezzo.',
        content: [
          'Nel Forex e nelle materie prime, la variazione di prezzo si misura in PIP (Percentage in Point). Per la maggior parte delle valute, 1 pip è la quarta cifra decimale (0.0001). Su coppie con lo Yen giapponese (JPY) o sull’Oro (XAUUSD), il calcolo è specifico: su EUR/USD un movimento da 1.0850 a 1.0860 sono 10 pips; sull’Oro un movimento di 1.00 $ (da 2650.00 a 2651.00) corrisponde convenzionalmente a 10 pips (o 100 punti).',
          'La dimensione dell’operazione si esprime in LOTTI. Un lotto standard (1.00) corrisponde a 100.000 unità di valuta base (circa 10 $ per pip su EUR/USD). Un mini-lotto (0.10) vale circa 1 $ per pip, e un micro-lotto (0.01) vale circa 0.10 $ per pip.',
          'La LEVA FINANZIARIA è un moltiplicatore offerto dal broker che permette di controllare una posizione più grande con un margine ridotto. Attenzione: la leva amplifica proporzionalmente sia i guadagni sia le perdite. Lo SPREAD è la differenza tra il prezzo di acquisto (Ask) e di vendita (Bid): rappresenta il costo intrinseco dell’ingresso a mercato trattenuto dal broker.',
        ],
        practicalExample: {
          market: 'Metalli (Oro)',
          instrument: 'XAU/USD',
          scenario: 'Acquisto didattico di 0.01 lotti (micro-lotto) di Oro a 2650.00 con Stop Loss a 2645.00.',
          action: 'Calcolo della perdita potenziale prima di inviare qualsiasi ordine.',
          numbers: 'Distanza Stop Loss = 5.00 $ (50 pips). Con 0.01 lotti, ogni pip vale circa 0.10 $. Rischio monetario = 50 × 0.10 $ = 5.00 $.',
        },
        commonMistake:
          'Utilizzare la leva massima per aprire lotti giganti (es. 1.00 lotto su un conto da 100 €): bastano 10 pip contrari per azzerare l’intero capitale.',
        keyTakeaways: [
          'Un micro-lotto (0.01) è la dimensione ideale per imparare e proteggere il capitale.',
          'Lo spread è un costo certo: non aprire operazioni su strumenti con spread troppo elevato rispetto al target.',
          'La leva finanziaria va usata come strumento di efficienza di margine, mai per sovra-esporsi.',
        ],
      },
      {
        id: 'les-1-3',
        order: 3,
        title: 'Psicologia: Trading vs Gambling, Disciplina ed Emozioni',
        durationMinutes: 13,
        objective:
          'Sviluppare un approccio probabilistico e imparare a riconoscere e bloccare sul nascere l’overtrading e il revenge trading.',
        content: [
          'La differenza tra un trader e un giocatore d’azzardo sta nel metodo: il gambler cerca l’adrenalina, rincorre il mercato dopo una perdita e spera nel colpo grosso. Il trader professionale accetta che ogni singola operazione ha un esito incerto, ma opera con un piano rigido che garantisce un vantaggio statistico (edge) su una serie di 50-100 operazioni.',
          'L’OVERTRADING si manifesta quando apri operazioni senza un setup valido, solo per la noia di non essere a mercato o per la paura di perdere un’opportunità (FOMO). Più operazioni non pianificate apri, più commissioni paghi e più aumenti la probabilità di errori emotivi.',
          'Il REVENGE TRADING (trading di vendetta) è il comportamento più distruttivo: dopo aver subito uno Stop Loss, ti senti ferito nell’ego e apri immediatamente una nuova operazione contraria o raddoppi la taglia per "recuperare subito". Questo atteggiamento è la causa numero uno dei conti bruciati in una singola sessione.',
        ],
        practicalExample: {
          market: 'Forex',
          instrument: 'EUR/USD',
          scenario: 'Stop Loss preso su una vendita a 1.0820 (-1% del conto). Sensazione di rabbia immediata.',
          action:
            'Regola ferrea: alzarsi dal computer per almeno 20 minuti, non aprire alcuna nuova posizione e registrare l’errore sul Trading Journal prima di riprendere l’analisi.',
          numbers: 'Perdita controllata: -10 € su 1.000 €. Il conto resta integro al 99% per la prossima operazione pianificata.',
        },
        commonMistake:
          'Aumentare i lotti dopo una perdita sperando di recuperare velocemente: il mercato non ha debiti con nessuno.',
        keyTakeaways: [
          'Accetta le perdite come costi d’esercizio normali di qualsiasi attività imprenditoriale.',
          'Poni un limite massimo giornaliero: dopo 2 perdite consecutive, la giornata di trading è chiusa.',
          'Il Trading Journal è l’antidoto alle decisioni emotive: se non puoi spiegare la motivazione, non entrare.',
        ],
      },
    ],
    quiz: {
      title: 'Quiz Modulo 1: Fondamenti & Psicologia',
      description: 'Verifica la tua comprensione dei concetti base prima di passare all’analisi tecnica.',
      questions: [
        {
          id: 'q1-1',
          question: 'In quale finestra oraria si registra convenzionalmente la maggiore liquidità sui mercati Forex e Oro?',
          options: [
            'Durante la notte tra le 23:00 e le 04:00 CET',
            'Durante la sovrapposizione Londra/New York (14:30–17:30 CET)',
            'Esclusivamente nel weekend a mercati chiusi',
            'Nel primo quarto d’ora prima dell’apertura asiatica',
          ],
          correctAnswerIndex: 1,
          explanation:
            'La sovrapposizione tra la sessione pomeridiana di Londra e l’apertura di New York concentra il massimo volume di scambi istituzionali a livello globale.',
        },
        {
          id: 'q1-2',
          question: 'Che cos’è il "Revenge Trading"?',
          options: [
            'Una strategia avanzata di trading automatico basata sull’intelligenza artificiale',
            'L’apertura impulsiva di posizioni senza piano per recuperare velocemente una perdita recente',
            'Il ribilanciamento mensile di un portafoglio di azioni dividendo',
            'L’acquisto di valute emergenti a tasso d’interesse elevato',
          ],
          correctAnswerIndex: 1,
          explanation:
            'Il revenge trading è un errore psicologico grave in cui l’operatore tenta di "vendicarsi" del mercato aumentando taglia o frequenza dopo una perdita, rischiando la rovina del conto.',
        },
        {
          id: 'q1-3',
          question: 'Se acquisti 0.01 lotti su EUR/USD e il prezzo sale di 20 pips, a quanto ammonta indicativamente il profitto lordo?',
          options: [
            'Circa 2.00 $ (circa 0.10 $ per pip)',
            'Esattamente 200.00 $',
            'Circa 20.00 $',
            'Zero, perché con 0.01 lotti non si generano variazioni',
          ],
          correctAnswerIndex: 0,
          explanation:
            'Con un micro-lotto (0.01), il valore di 1 pip su EUR/USD è di circa 0.10 $. Di conseguenza 20 pips × 0.10 $ = 2.00 $.',
        },
      ],
    },
  },
  {
    id: 'modulo-2-price-action',
    order: 2,
    title: 'Analisi Tecnica e Price Action',
    level: 'Principiante',
    durationMinutes: 40,
    badge: 'Modulo 2 · Grafici',
    summary:
      'Impara a leggere un grafico nudo senza indicatori: l’anatomia delle candele giapponesi, la struttura dei trend (massimi e minimi), il ruolo di supporti e resistenze e i livelli operativi chiave su Oro (XAUUSD).',
    whatYouWillLearn: [
      'Come interpretare corpo, ombre (wick) ed equilibrio compratori/venditori di una candela',
      'La struttura di mercato: Higher Highs, Higher Lows, rottura di struttura (BOS) e cambio di carattere (CHoCH)',
      'Come tracciare supporti e resistenze orizzontali senza riempire il grafico di linee inutili',
      'Analisi multi-timeframe top-down: guardare il Daily per la direzione e l’H1/M15 per il timing',
    ],
    toolLink: {
      sectionId: 'analisi',
      label: 'Grafici Interattivi & Scanner',
      description: 'Esercitati sui grafici interattivi con candele giapponesi e livelli automatici.',
    },
    lessons: [
      {
        id: 'les-2-1',
        order: 1,
        title: 'Anatomia delle Candele Giapponesi e Dinamica dei Trend',
        durationMinutes: 12,
        objective:
          'Capire la storia che ogni candela racconta e identificare la direzione primaria del trend.',
        content: [
          'Le candele giapponesi mostrano 4 prezzi fondamentali in un intervallo di tempo: Apertura (Open), Massimo (High), Minimo (Low) e Chiusura (Close). Il corpo (body) rappresenta la distanza tra apertura e chiusura: verde se i compratori hanno prevalso, rosso se hanno vinto i venditori. Le ombre (wick o code) mostrano i massimi e minimi estremi toccati durante la sessione.',
          'Le ombre lunghe comunicano rifiuto di un livello di prezzo: una lunga ombra inferiore indica che i venditori hanno spinto verso il basso ma i compratori sono intervenuti con forza riassorbendo la pressione prima della chiusura. Viceversa, una lunga ombra superiore segnala vendita aggressiva sui massimi.',
          'Un trend rialzista (Uptrend) è definito da una sequenza di massimi crescenti (Higher Highs - HH) e minimi crescenti (Higher Lows - HL). Un trend ribassista (Downtrend) è formato da massimi decrescenti (Lower Highs - LH) e minimi decrescenti (Lower Lows - LL). Se il mercato non crea nuovi estremi e oscilla tra due fasce, si trova in fase laterale (Range).',
        ],
        practicalExample: {
          market: 'Forex',
          instrument: 'EUR/USD',
          scenario: 'Formazione di una candela Pin Bar rialzista con lunga ombra inferiore su grafico a 4 ore (H4).',
          action: 'Riconoscimento del fallito tentativo dei venditori di rompere al ribasso il livello 1.0800.',
          numbers: 'Minimo toccato a 1.0785 ma chiusura candela a 1.0825 (ombra di 40 pips riassorbita).',
        },
        commonMistake:
          'Entrare a mercato a candela aperta prima che si chiuda: a 2 minuti dal termine la candela può trasformarsi da pieno rialzo a rifiuto ribassista.',
        keyTakeaways: [
          'Aspetta sempre la chiusura della candela per confermare il pattern tecnico.',
          'Le ombre raccontano dove il mercato ha trovato liquidità e dove è stato rifiutato.',
          'Opera sempre nella direzione del trend del timeframe superiore: non comprare in un downtrend conclamato.',
        ],
      },
      {
        id: 'les-2-2',
        order: 2,
        title: 'Supporti, Resistenze e Struttura di Mercato',
        durationMinutes: 14,
        objective:
          'Identificare le zone di prezzo orizzontali dove gli istituzionali posizionano ordini e riconoscere quando un trend si inverte.',
        content: [
          'Un SUPPORTO è una zona di prezzo orizzontale in cui la pressione di acquisto è storicamente sufficiente a fermare o invertire una discesa. Una RESISTENZA è una zona in cui la pressione di vendita supera gli acquisti bloccando una salita. I livelli non sono linee sottili al millimetro, ma "aree" o "zone" di liquidità.',
          'La regola del Cambio di Ruolo (Polarità): quando una resistenza viene rotta con decisione e volume al rialzo, nei successivi ritracciamenti tende a comportarsi come nuovo supporto (ex-resistenza diventata supporto). Lo stesso vale per un supporto rotto al ribasso che diventa resistenza.',
          'La STRUTTURA DI MERCATO: un Break of Structure (BOS) si verifica quando il prezzo continua la sequenza rompendo l’ultimo massimo o minimo del trend. Un Change of Character (CHoCH) avviene quando per la prima volta viene violato l’ultimo minimo strutturale che aveva generato il massimo, segnalando una potenziale inversione di tendenza.',
        ],
        practicalExample: {
          market: 'Metalli (Oro)',
          instrument: 'XAU/USD',
          scenario: 'L’Oro rompe al rialzo la resistenza storica a 2640.00 $ con candela oraria solida.',
          action:
            'Non rincorrere il breakout sui massimi. Attendere il ritracciamento (pullback) che testa la zona 2640.00 $ come nuovo supporto.',
          numbers: 'Rottura a 2648.00 $, ritracciamento controllato a 2641.50 $ con pattern di rifiuto rialzista.',
        },
        commonMistake:
          'Tracciare 30 linee diverse sul grafico finché non si capisce più nulla: bastano 2 o 3 livelli chiave visibili chiaramente sui timeframe H4 e Daily.',
        keyTakeaways: [
          'I livelli chiave sono zone, non linee millimetriche: dai al mercato spazio per respirare.',
          'Le zone più affidabili sono quelle testate più volte e confermate dai timeframe maggiori.',
          'Attendi il pullback sulla zona rotta per ottenere un rapporto Rischio/Rendimento vantaggioso.',
        ],
      },
      {
        id: 'les-2-3',
        order: 3,
        title: 'Timeframe Multipli e Livelli Chiave su Oro (XAU/USD)',
        durationMinutes: 14,
        objective:
          'Applicare l’approccio Top-Down dall’analisi Daily/H4 all’esecuzione H1/M15 con focus specifico sulla volatilità dell’Oro.',
        content: [
          'L’analisi Top-Down consiste nell’esaminare il mercato partendo dai timeframe più alti per scendere a quelli operativi: 1) Grafico Daily/H4 per definire il trend dominante e le zone macro; 2) Grafico H1 per individuare la struttura intermedia e i livelli di reazione; 3) Grafico M15/M5 unicamente per perfezionare il punto di ingresso e posizionare lo Stop Loss in modo chirurgico.',
          'L’Oro (XAU/USD) è uno strumento con caratteristiche uniche: elevata volatilità giornaliera (spesso si muove di oltre 20-40 $ al giorno), forte sensibilità alle notizie macroeconomiche americane e frequenti "cacce alla liquidità" (sweep) sopra i massimi e sotto i minimi del giorno precedente.',
          'Sull’Oro è fondamentale non impostare mai stop loss troppo stretti a ridosso dei massimi evidenti: le grandi istituzioni spesso spingono temporaneamente il prezzo 1 o 2 dollari sopra la resistenza per attivare gli stop loss dei trader al dettaglio e raccogliere la liquidità necessaria a vendere.',
        ],
        practicalExample: {
          market: 'Metalli (Oro)',
          instrument: 'XAU/USD',
          scenario: 'Massimo del giorno precedente a 2665.00 $. Alle 15:30 l’Oro fa una rapida fiammata a 2667.50 $.',
          action:
            'La candela a 15 minuti rientra e chiude sotto 2663.00 $ con lunga ombra superiore (Liquidity Sweep). Questo fornisce un setup ribassista ad alta probabilità.',
          numbers: 'Ingresso Short a 2662.00 $, Stop Loss protettivo sopra il picco a 2669.00 $ (7 $ di rischio), Target a 2648.00 $ (14 $ di profitto, R:R 1:2).',
        },
        commonMistake:
          'Operare guardando solo il grafico a 1 minuto: si perde completamente il quadro generale e si finisce per comprare proprio contro una resistenza Daily.',
        keyTakeaways: [
          'I timeframe alti (Daily/H4) governano sempre: non scommettere contro la loro direzione.',
          'Sull’Oro i massimi e minimi del giorno precedente sono magneti di liquidità.',
          'Usa il timeframe inferiore solo per calcolare lo Stop Loss stretto e migliorare il rapporto R:R.',
        ],
      },
    ],
    quiz: {
      title: 'Quiz Modulo 2: Price Action & Struttura',
      description: 'Verifica la tua abilità nella lettura delle candele e della struttura di mercato.',
      questions: [
        {
          id: 'q2-1',
          question: 'Che cosa segnala una candela giapponese con un piccolo corpo e una lunghissima ombra inferiore?',
          options: [
            'I venditori hanno mantenuto il controllo totale per tutta la sessione',
            'I venditori hanno spinto il prezzo in basso, ma i compratori sono intervenuti riassorbendo la discesa',
            'Il mercato è chiuso e non ha registrato alcun volume',
            'Un segnale certo di crollo immediato nei prossimi minuti',
          ],
          correctAnswerIndex: 1,
          explanation:
            'Una lunga ombra inferiore (wick) indica un netto rifiuto dei prezzi bassi: i compratori hanno assorbito l’offerta prima della chiusura.',
        },
        {
          id: 'q2-2',
          question: 'In analisi tecnica, cosa accade secondo il principio di polarità quando una resistenza chiave viene rotta con decisione al rialzo?',
          options: [
            'Diventa permanentemente invalida e va cancellata dal grafico',
            'Tende a fungere da nuovo supporto nei successivi ritracciamenti (pullback)',
            'Inverte immediatamente il trend globale del mercato in ribassista',
            'Raddoppia automaticamente lo spread del broker',
          ],
          correctAnswerIndex: 1,
          explanation:
            'Il principio di cambio di ruolo (polarità) stabilisce che una ex-resistenza superata si trasforma spesso in area di supporto per acquisti futuri.',
        },
        {
          id: 'q2-3',
          question: 'Perché l’analisi multi-timeframe parte sempre dai grafici superiori (Daily / 4H)?',
          options: [
            'Perché solo sui grafici Daily si pagano meno commissioni di brokeraggio',
            'Per individuare il trend dominante e i livelli istituzionali, evitando di operare controcorrente',
            'Perché sui grafici orari non esistono candele verdi',
            'È obbligatorio per legge secondo le normative europee ESMA',
          ],
          correctAnswerIndex: 1,
          explanation:
            'I timeframe maggiori mostrano la direzione primaria dei capitali istituzionali; operare in accordo con loro aumenta notevolmente la probabilità a favore.',
        },
      ],
    },
  },
  {
    id: 'modulo-3-indicatori-confluence',
    order: 3,
    title: 'Indicatori Tecnici e Confluenza',
    level: 'Intermedio',
    durationMinutes: 40,
    badge: 'Modulo 3 · Filtri',
    summary:
      'Comprendi come funzionano davvero le Medie Mobili (EMA 20, 50, 200), l’RSI, il MACD, il VWAP e l’ATR. Scopri i loro limiti fisiologici e impara a combinarli con la price action senza creare confusione sul grafico.',
    whatYouWillLearn: [
      'La differenza tra indicatori lagging (in ritardo) e indicatori di momentum',
      'Come usare le EMA (20 e 50) per individuare trend sani e pullback dinamici',
      'RSI (Relative Strength Index): ipercomprato/ipervenduto e il vero potere delle divergenze regolari',
      'ATR (Average True Range) per misurare la volatilità reale e posizionare stop loss intelligenti',
      'La regola della Confluenza: unire massimo 3 conferme indipendenti prima di cliccare',
    ],
    toolLink: {
      sectionId: 'analisi',
      label: 'Scanner Confluenza',
      description: 'Verifica lo score di confluenza su tutti gli asset con EMA, RSI e livelli chiave.',
    },
    lessons: [
      {
        id: 'les-3-1',
        order: 1,
        title: 'Medie Mobili Esponenziali (EMA) e VWAP: Trend e Valore Equo',
        durationMinutes: 12,
        objective:
          'Utilizzare le EMA e il VWAP per filtrare la direzione e trovare punti di ingresso elastici sul ritracciamento.',
        content: [
          'Le Medie Mobili calcolano il prezzo medio di un asset su un certo numero di periodi passati. La Media Mobile Esponenziale (EMA) attribuisce maggior peso ai dati più recenti, reagendo più prontamente ai cambiamenti di prezzo rispetto a una media semplice (SMA).',
          'Nel trading operativo moderno le combinazioni più usate sono: EMA 20 (trend di breve termine e momentum immediato), EMA 50 (trend intermedio) ed EMA 200 (il confine globale tra mercato toro e orso). Quando il prezzo si trova sopra la EMA 200 e la EMA 20 è sopra la EMA 50, il mercato mostra un allineamento rialzista solido.',
          'Il VWAP (Volume Weighted Average Price) è il prezzo medio ponderato per i volumi scambiati. È il punto di riferimento primario delle banche e dei fondi istituzionali per valutare se stanno comprando a sconto o vendendo a premio. Quando il prezzo si allontana troppo dal VWAP, tende naturalmente a ritornarvi per effetto di attrazione elastica (mean reversion).',
        ],
        practicalExample: {
          market: 'Forex',
          instrument: 'EUR/USD',
          scenario: 'Trend rialzista su grafico H1: prezzo sopra EMA 200, EMA 20 inclinata verso l’alto sopra la EMA 50.',
          action: 'Non comprare sui massimi estesi. Attendere che il prezzo ritracci a contatto con la fascia dinamica tra EMA 20 ed EMA 50.',
          numbers: 'Prezzo a 1.0880, ritracciamento a 1.0855 (EMA 20). Candela di rimbalzo con chiusura sopra 1.0860 per ingresso a favore di trend.',
        },
        commonMistake:
          'Trattare le medie come barriere invalicabili: sono linee dinamiche calcolate sul passato e nei mercati laterali producono continui falsi segnali.',
        keyTakeaways: [
          'Le EMA funzionano al meglio nei mercati in trend, mentre falliscono nelle fasi di congestione laterale.',
          'La zona tra EMA 20 ed EMA 50 offre spesso un’eccellente area di valore per entrare a sconto.',
          'Il VWAP giornaliero rappresenta il vero baricentro del volume istituzionale.',
        ],
      },
      {
        id: 'les-3-2',
        order: 2,
        title: 'Oscillatori di Momentum: RSI, MACD e Divergenze',
        durationMinutes: 14,
        objective:
          'Riconoscere la perdita di forza di un movimento prima che si verifichi l’inversione di prezzo.',
        content: [
          'L’RSI (Relative Strength Index) misura la velocità e l’entità delle recenti variazioni di prezzo su una scala da 0 a 100. Convenzionalmente un valore sopra 70 indica "ipercomprato" e sotto 30 "ipervenduto". Attenzione: in un trend molto forte, l’RSI può rimanere in ipercomprato per ore o giorni mentre il prezzo continua a salire.',
          'Il vero segnale ad alta probabilità dell’RSI è la DIVERGENZA REGOLARE: si verifica quando il prezzo forma un nuovo massimo più alto (Higher High), ma l’indicatore RSI fallisce e forma un massimo più basso (Lower High). Questo contrasto evidenzia che la spinta dei compratori si sta esaurendo, preparando una potenziale correzione.',
          'Il MACD (Moving Average Convergence Divergence) confronta due medie esponenziali (tipicamente 12 e 26 periodi) con una linea di segnale (9). È utile per confermare l’accelerazione del momentum attraverso l’istogramma e i cross della signal line.',
        ],
        practicalExample: {
          market: 'Metalli (Oro)',
          instrument: 'XAU/USD',
          scenario: 'L’Oro tocca un nuovo massimo a 2670.00 $ (superando il precedente a 2660.00 $), ma l’RSI(14) su grafico H1 scende da 74 a 62.',
          action: 'Riconoscimento di divergenza ribassista su livello di resistenza. Preparazione a un setup short sul primo rifiuto di price action.',
          numbers: 'Divergenza confermata con chiusura oraria sotto 2664.00 $. Inversione verso target supporto a 2645.00 $.',
        },
        commonMistake:
          'Vendere solo perché l’RSI è a 75 in pieno trend rialzista: il prezzo può continuare a salire violentemente liquidando la posizione.',
        keyTakeaways: [
          'Ipercomprato non significa "vendi adesso", ma "non comprare sui massimi senza un ritracciamento".',
          'Le divergenze regolari su livelli chiave orizzontali sono tra i pattern più affidabili in analisi tecnica.',
          'Gli oscillatori servono da filtro di conferma, mai come unico motivo per aprire una posizione.',
        ],
      },
      {
        id: 'les-3-3',
        order: 3,
        title: 'ATR e l’Arte della Confluenza: Massima Efficacia con Grafici Puliti',
        durationMinutes: 14,
        objective:
          'Utilizzare l’ATR per calibrare lo Stop Loss sulla volatilità reale e strutturare una checklist di confluenza a 3 fattori.',
        content: [
          'L’ATR (Average True Range) misura la volatilità media espressa in punti o valuta negli ultimi N periodi (solitamente 14). L’ATR non dice dove andrà il prezzo, ma quanto si muove mediamente per candela. È fondamentale per impostare Stop Loss realistici: se l’ATR orario dell’Oro è di 4.00 $, mettere uno Stop Loss di 0.80 $ significa essere spazzati via dal normale rumore di mercato.',
          'La CONFLUENZA è la convergenza simultanea di più elementi tecnici indipendenti sullo stesso livello di prezzo. Esempio di confluenza tripla: 1) Livello orizzontale di supporto testato in precedenza; 2) Passaggio della EMA 50 dinamica; 3) Candela Pin Bar rialzista con RSI in recupero dall’ipervenduto.',
          'Regola dei Grafici Puliti: usare troppi indicatori contemporaneamente (es. 5 medie, Bollinger, Stocastico, Ichimoku) porta alla paralisi da analisi. Scegli 2 o al massimo 3 strumenti complementari (uno per la struttura, uno per il trend, uno per la volatilità) e padroneggiali a fondo.',
        ],
        practicalExample: {
          market: 'Metalli (Oro)',
          instrument: 'XAU/USD',
          scenario: 'ATR orario su Oro = 5.20 $. Supporto strutturale a 2635.00 $. Ingresso Long a 2637.00 $ su rimbalzo confermato.',
          action: 'Posizionare lo Stop Loss sotto il supporto strutturale aggiungendo un cuscinetto (buffer) pari a 0.5× ATR.',
          numbers: 'Livello supporto: 2635.00 $. Buffer ATR: 5.20 $ × 0.5 = 2.60 $. Stop Loss posizionato a 2632.40 $ (protetto dal rumore).',
        },
        commonMistake:
          'Riempire il grafico di 8 indicatori diversi che si contraddicono a vicenda, bloccandosi per l’indecisione o entrando in ritardo.',
        keyTakeaways: [
          'L’ATR è il miglior alleato per non farsi prendere gli Stop Loss dal rumore casuale di mercato.',
          'La confluenza moltiplica le probabilità a favore: cerca almeno 3 motivi tecnici convergenti prima di operare.',
          'La semplicità batte la complessità: price action pulita + 1 o 2 indicatori scelti con cura.',
        ],
      },
    ],
    quiz: {
      title: 'Quiz Modulo 3: Indicatori & Confluenza',
      description: 'Metti alla prova la tua conoscenza sull’utilizzo corretto degli indicatori tecnici.',
      questions: [
        {
          id: 'q3-1',
          question: 'Che cosa misura l’indicatore ATR (Average True Range)?',
          options: [
            'La probabilità percentuale che il prezzo raggiunga il Take Profit',
            'La volatilità media di mercato nel periodo considerato, espressa in punti o valuta',
            'Il saldo monetario presente sul conto del broker',
            'Il numero di ordini pendenti posizionati dai grandi investitori',
          ],
          correctAnswerIndex: 1,
          explanation:
            'L’ATR misura l’escursione media reale dei prezzi; serve a calibrare Stop Loss proporzionati alla reale volatilità dello strumento.',
        },
        {
          id: 'q3-2',
          question: 'In che cosa consiste una divergenza regolare ribassista sull’RSI?',
          options: [
            'Il prezzo fa un massimo più alto mentre l’RSI forma un massimo più basso, segnalando indebolimento del trend rialzista',
            'Sia il prezzo che l’RSI crollano a zero simultaneamente',
            'L’indicatore RSI si blocca esattamente a quota 50 senza muoversi',
            'Il broker raddoppia la leva finanziaria in automatico',
          ],
          correctAnswerIndex: 0,
          explanation:
            'La divergenza ribassista si manifesta quando il nuovo massimo di prezzo non è accompagnato da altrettanta forza nel momentum dell’oscillatore.',
        },
        {
          id: 'q3-3',
          question: 'Che cosa si intende per "Confluenza" nel trading tecnico?',
          options: [
            'Comprare contemporaneamente tutte le 28 coppie valutarie del mercato Forex',
            'L’allineamento simultaneo di più fattori tecnici indipendenti (es. supporto + EMA + pattern di candela) sullo stesso livello',
            'L’obbligo di operare solo quando tutti i mercati mondiali sono aperti',
            'Un errore di connessione internet del terminale di trading',
          ],
          correctAnswerIndex: 1,
          explanation:
            'La confluenza è la convergenza di diversi elementi tecnici a supporto della stessa tesi, aumentando l’affidabilità statistica del setup.',
        },
      ],
    },
  },
  {
    id: 'modulo-4-gestione-rischio',
    order: 4,
    title: 'Gestione del Rischio e Position Sizing',
    level: 'Principiante',
    durationMinutes: 45,
    badge: 'Modulo 4 · Fondamentale',
    summary:
      'Il modulo più importante in assoluto: la regola dell’1%, il calcolo matematico dei lotti passo passo, il posizionamento professionale di Stop Loss e Take Profit, il rapporto Rischio/Rendimento e come sopravvivere al drawdown.',
    whatYouWillLearn: [
      'Perché il position sizing determina il successo molto più della percentuale di operazioni vincenti',
      'La regola dell’1% di rischio massimo per singola operazione calcolata sul saldo',
      'Formula esatta per calcolare la taglia in lotti su Forex e Oro prima di entrare',
      'Rapporto Rischio/Rendimento (R:R): perché con R:R 1:2 puoi essere profittevole anche con solo il 40% di win rate',
      'La matematica del Drawdown: perché una perdita del 50% richiede un recupero del 100%',
    ],
    toolLink: {
      sectionId: 'calcolatore',
      label: 'Calcolatore Rischio & Lotti',
      description: 'Calcola all’istante la taglia lotti esatta impostando capitale, percentuale e pip di stop.',
    },
    lessons: [
      {
        id: 'les-4-1',
        order: 1,
        title: 'La Regola dell’1% e la Sopravvivenza del Capitale',
        durationMinutes: 12,
        objective:
          'Comprendere che preservare il capitale è la priorità assoluta per consentire al vantaggio statistico di manifestarsi nel lungo periodo.',
        content: [
          'Se c’è un’unica regola che separa chi sopravvive nei mercati finanziari da chi brucia il conto in poche settimane, è la REGOLA DELL’1%: non rischiare mai più dell’1% (o al massimo 2% per piccoli capitali) del saldo totale su una singola operazione.',
          'Considera questo scenario matematico: se rischi il 10% per trade e incappi in una normale serie sfortunata di 5 perdite consecutive (evento comunissimo anche nei migliori sistemi statistici), il tuo conto subisce un crollo del 41%. Se invece rischi l’1%, dopo 5 perdite il tuo capitale è intatto al 95.1%, consentendoti di operare lucidamente senza panico.',
          'Nel trading la prima missione non è "fare soldi facili", ma proteggere il capitale per continuare a giocare la partita. Il capitale è il tuo inventario di lavoro: se finisce, il negozio chiude.',
        ],
        practicalExample: {
          market: 'Forex',
          instrument: 'Conto di Prova',
          scenario: 'Capitale didattico di partenza: 1.000 €. Decisione di rischio per il prossimo trade.',
          action: 'Calcolo del rischio monetario massimo consentito impostando rigorosamente l’1%.',
          numbers: '1.000 € × 1% = 10.00 € di rischio massimo consentito. Se lo Stop Loss viene colpito, perdi esattamente 10.00 €.',
        },
        commonMistake:
          'Scegliere la taglia a sentimento ("oggi metto 0.20 lotti perché ho una bella sensazione") senza aver calcolato il controvalore in euro della distanza dello Stop Loss.',
        keyTakeaways: [
          'Il rischio per trade deve essere calcolato PRIMA di aprire l’operazione, mai dopo.',
          'Rischiare l’1% protegge la tua psicologia dalle normali e inevitabili sequenze di perdite.',
          'Non aumentare mai il rischio durante un periodo negativo per tentare di recuperare in fretta.',
        ],
      },
      {
        id: 'les-4-2',
        order: 2,
        title: 'Stop Loss, Take Profit e Rapporto Rischio/Rendimento (R:R)',
        durationMinutes: 15,
        objective:
          'Imparare a impostare Stop Loss tecnici e selezionare unicamente operazioni con un’aspettativa matematica positiva (R:R >= 1:2).',
        content: [
          'Lo STOP LOSS non è una sconfitta, ma un salvagente: è l’ordine che chiude automaticamente la posizione quando la tua tesi di mercato viene invalidata. Uno Stop Loss non va MAI posizionato a una distanza casuale o monetaria (es. "metto 20 euro di stop"), ma oltre un livello strutturale logico (sotto un supporto o sopra una resistenza).',
          'Il TAKE PROFIT è il livello in cui incassi il guadagno programmato. Il RAPPORTO RISCHIO/RENDIMENTO (R:R) confronta la distanza tra ingresso e Stop Loss con la distanza tra ingresso e Take Profit. Esempio: se rischi 15 pips per prenderne 30, il tuo R:R è 1:2.',
          'La magia matematica del Rischio/Rendimento asimmetrico: con un R:R costante di 1:2, ti basta vincere solo 4 operazioni su 10 (40% di Win Rate) per essere in guadagno netto! Calcolo su 10 operazioni da 10 € di rischio: 4 vincenti = +80 € (+20 € cad.); 6 perdenti = -60 € (-10 € cad.). Risultato finale: +20 € netti di profitto con più perdite che vittorie!',
        ],
        practicalExample: {
          market: 'Metalli (Oro)',
          instrument: 'XAU/USD',
          scenario: 'Ingresso Long su Oro a 2650.00 $. Supporto strutturale a 2646.00 $. Resistenza target a 2660.00 $.',
          action: 'Verifica del rapporto R:R prima di confermare l’ordine.',
          numbers: 'Stop Loss a 2645.00 $ (rischio: 5.00 $). Take Profit a 2660.00 $ (guadagno: 10.00 $). Rapporto R:R = 5:10 = 1:2 esatto.',
        },
        commonMistake:
          'Spostare lo Stop Loss più indietro mentre il prezzo scende nella speranza che prima o poi risalga: questo trasforma una piccola perdita controllata in un disastro.',
        keyTakeaways: [
          'Non accettare mai operazioni con un R:R inferiore a 1:1.5: il gioco non vale la candela.',
          'Una volta posizionato lo Stop Loss strutturale, non allargarlo mai durante l’operazione.',
          'L’aspettativa matematica positiva si ottiene tagliando presto le perdite e lasciando correre i profitti pianificati.',
        ],
      },
      {
        id: 'les-4-3',
        order: 3,
        title: 'Calcolo Lotti Passo-Passo con Esempi Numerici Reali',
        durationMinutes: 18,
        objective:
          'Padroneggiare la formula universale del position sizing per calcolare i lotti precisi al centesimo sia su Forex che su Oro.',
        content: [
          'Come si calcola la taglia esatta in lotti? La formula universale in 3 passi:\nPasso 1: Definisci il rischio monetario massimo in euro (Capitale × % Rischio).\nPasso 2: Misura la distanza in pip/punti tra il punto di ingresso e il tuo Stop Loss logico.\nPasso 3: Calcola la taglia: Rischio Monetario / (Distanza Stop in Pip × Valore del Pip per 1 lotto).',
          'Esempio numerico su EUR/USD:\n- Capitale: 2.000 €\n- Rischio 1%: 20 €\n- Ingresso: 1.0850. Stop Loss tecnico: 1.0825 (distanza = 25 pips).\n- Sappiamo che su EUR/USD 1 lotto standard = 10 $ (circa 9.50 €) a pip. Un micro-lotto (0.01) = circa 0.095 € a pip.\n- Calcolo taglia: 20 € / (25 pips × 0.095 €) ≈ 8.4 micro-lotti. Arrotondiamo per prudenza a 0.08 lotti (8 micro-lotti). Se prendi stop: 25 × 0.08 × 9.50 € ≈ 19 €, perfettamente dentro i 20 € di budget.',
          'Esempio numerico su ORO (XAU/USD):\n- Capitale: 500 €\n- Rischio 1%: 5.00 €\n- Ingresso: 2650.00 $. Stop Loss tecnico: 2646.00 $ (distanza = 4.00 $ = 40 pips/punti).\n- Sull’Oro, con la maggior parte dei broker CFD 0.01 lotti (micro-lotto) muove 0.10 $ per ogni 0.10 $ di movimento (ossia 1 $ per ogni dollaro di variazione dell’Oro).\n- Su una distanza di 4.00 $, 0.01 lotti comportano un rischio di 4.00 $ (circa 3.80 €). Se aprissi 0.02 lotti rischieresti 8.00 $, superando il limite. Quindi la taglia corretta da impostare è rigorosamente 0.01 lotti!',
        ],
        practicalExample: {
          market: 'Forex',
          instrument: 'EUR/USD',
          scenario: 'Capitale di 100 €, rischio al 2% (2.00 € di rischio). Distanza Stop Loss = 20 pips.',
          action: 'Applicazione della formula per micro-capitali.',
          numbers: 'Valore pip con 0.01 lotti = circa 0.09 €. Perdita potenziale con 0.01 lotti = 20 × 0.09 € = 1.80 €. Taglia ammessa: 0.01 lotti.',
        },
        commonMistake:
          'Aprire 0.10 lotti su un conto da 200 € perché "0.01 fa guadagnare troppo poco": con 0.10 lotti bastano 20 pip contrari per perdere 20 € (il 10% del conto in 15 minuti).',
        keyTakeaways: [
          'La taglia in lotti varia in base alla distanza dello Stop Loss: stop più largo = meno lotti; stop più stretto = più lotti.',
          'Non invertire mai il processo: non scegliere prima i lotti per poi adattare lo stop loss; prima trovi lo stop logico sul grafico, poi calcoli i lotti.',
          'Usa sempre il Calcolatore Rischio integrato in piattaforma per non sbagliare i conti a mente.',
        ],
      },
    ],
    quiz: {
      title: 'Quiz Modulo 4: Gestione del Rischio & Lotti',
      description: 'Verifica la tua comprensione delle regole fondamentali di sopravvivenza del capitale.',
      questions: [
        {
          id: 'q4-1',
          question: 'Se hai un capitale di 1.500 € e applichi rigorosamente la regola dell’1% di rischio per operazione, qual è la massima perdita monetaria consentita?',
          options: [
            '15.00 €',
            '150.00 €',
            '1.50 €',
            'Qualsiasi cifra decisa dopo aver visto l’andamento del trade',
          ],
          correctAnswerIndex: 0,
          explanation:
            'L’1% di 1.500 € è esattamente 15.00 €. Questo è il tetto massimo di perdita tollerabile per l’operazione.',
        },
        {
          id: 'q4-2',
          question: 'Con un rapporto Rischio/Rendimento costante di 1:2 (rischi 10 € per prenderne 20 €), quante operazioni su 10 ti basta vincere per essere in guadagno?',
          options: [
            'Devi vincerne almeno 9 su 10',
            'Bastano 4 operazioni su 10 (40% di win rate)',
            'Tutte e 10 senza alcun errore',
            'Il rapporto R:R non influenza il risultato monetario',
          ],
          correctAnswerIndex: 1,
          explanation:
            'Con R:R 1:2: 4 vincenti = +80 €; 6 perdenti = -60 €; risultato netto = +20 €. Essere profittevoli non richiede una percentuale di vincita irrealistica.',
        },
        {
          id: 'q4-3',
          question: 'Cosa devi fare se la distanza dello Stop Loss logico individuato sul grafico è più ampia del solito?',
          options: [
            'Aumentare i lotti per compensare la distanza',
            'Ridurre la taglia in lotti in modo che la perdita totale rimanga esattamente entro l’1% del capitale',
            'Cancellare lo Stop Loss e pregare che il prezzo risalga',
            'Cambiare broker immediatamente',
          ],
          correctAnswerIndex: 1,
          explanation:
            'La formula del position sizing adatta i lotti alla distanza dello stop: a stop più ampio corrisponde una taglia inferiore per mantenere fisso il rischio in euro.',
        },
      ],
    },
  },
  {
    id: 'modulo-5-strategie-operative',
    order: 5,
    title: 'Strategie Operative Multi-Mercato',
    level: 'Intermedio',
    durationMinutes: 45,
    badge: 'Modulo 5 · Strategie',
    summary:
      'I tre grandi modelli operativi: Trend Following (cavalcare il trend), Breakout con partecipazione volumetrica e Mean Reversion. Impara a definire regole di ingresso e uscita oggettive, e soprattutto a sapere quando NON operare.',
    whatYouWillLearn: [
      'Strategia 1: Trend Following su ritracciamento EMA 20/50 e struttura',
      'Strategia 2: Breakout di range orizzontale con volume e filtro sui falsi segnali',
      'Strategia 3: Mean Reversion su estremi di volatilità e divergenze RSI',
      'Le condizioni in cui è obbligatorio NON operare (notizie imminenti, spread allargato, mercati piatti)',
      'Come strutturare la routine operativa settimanale e il piano di sessione',
    ],
    toolLink: {
      sectionId: 'strategia',
      label: 'Strategy Builder',
      description: 'Crea, salva e testa le tue strategie con regole chiare di ingresso, stop e target.',
    },
    lessons: [
      {
        id: 'les-5-1',
        order: 1,
        title: 'Strategia 1: Trend Following su Ritracciamento Dinamico',
        durationMinutes: 15,
        objective:
          'Imparare a entrare a favore di trend con regole oggettive e Stop Loss protetto.',
        content: [
          'La strategia di Trend Following è la più solida per chi muove i primi passi perché sfrutta l’inerzia dei capitali istituzionali. La regola base: "trend is your friend". Non si anticipano inversioni, ma si attende che il trend primario mostri la sua direzione.',
          'Regole di Ingresso (Long):\n1. Struttura: sequenza di minimi e massimi crescenti su grafico H4/H1.\n2. Filtro Medie: prezzo sopra EMA 200, con EMA 20 sopra EMA 50.\n3. Trigger: ritracciamento ordinato del prezzo verso la fascia dinamica compresa tra EMA 20 ed EMA 50, senza rompere l’ultimo minimo strutturale.\n4. Conferma: chiusura di una candela a favore del trend (verde) con volume in ripresa ed RSI compreso tra 45 e 60 (non in ipercomprato).',
          'Gestione della Posizione:\n- Stop Loss: posizionato sotto l’ultimo minimo di ritracciamento (swing low) + buffer di 0.5 ATR.\n- Take Profit: sul massimo precedente (target 1) con estensione R:R 1:2 o 1:2.5.\n- Trailing Stop facoltativo: quando il prezzo raggiunge un guadagno di 1:1 di R:R, lo stop può essere spostato a pareggio (Break-Even) per azzerare il rischio residuo.',
        ],
        practicalExample: {
          market: 'Forex',
          instrument: 'EUR/USD',
          scenario: 'Grafico H1 in chiaro trend rialzista. Il prezzo ritraccia da 1.0900 a 1.0860 toccando la EMA 50.',
          action: 'Formazione di una candela martello (hammer) a 1.0862 con chiusura a 1.0870. Ingresso Long.',
          numbers: 'Ingresso a 1.0870. Stop Loss a 1.0845 (25 pips). Take Profit a 1.0920 (50 pips). R:R = 1:2.',
        },
        commonMistake:
          'Comprare sui massimi assoluti quando il prezzo è lontanissimo dalle medie (sovraesteso), subendo in pieno il ritracciamento.',
        keyTakeaways: [
          'Nel trend following si compra sui ritracciamenti a sconto, mai sui massimi estesi.',
          'L’allineamento delle medie e della struttura offre un doppio filtro di sicurezza.',
          'Spostare a Break-Even dopo il primo target parziale protegge la psicologia del trader.',
        ],
      },
      {
        id: 'les-5-2',
        order: 2,
        title: 'Strategia 2: Breakout di Range e Riconoscimento dei Falsi Segnali',
        durationMinutes: 15,
        objective:
          'Intercettare l’espansione di volatilità all’uscita da una fase di compressione proteggendosi dalle trappole di liquidità.',
        content: [
          'Quando il mercato si muove all’interno di un corridoio orizzontale stretto (fase di accumulo o compressione), l’energia potenziale si accumula. Prima o poi si verificherà un’espansione esplosiva (Breakout).',
          'Come distinguere un Breakout Reale da uno Falso (Fakeout):\n1. Corpo della Candela: il breakout reale chiude con un corpo pieno e deciso oltre il livello, non con una semplice ombra (wick).\n2. Partecipazione Volumetrica: il volume sulla candela di rottura deve essere nettamente superiore alla media (almeno 1.3x - 1.5x rispetto alle candele precedenti).\n3. Re-test: i trader più prudenti non entrano sulla candela di rottura, ma attendono il primo re-test della zona rotta per verificare che la vecchia resistenza sia diventata nuovo supporto.',
          'Se la candela buca il livello ma chiude rientrando rapidamente all’interno del range, ci troviamo di fronte a una caccia alla liquidità: in tal caso, il setup a favore del breakout è annullato e si può valutare un rientro verso la parte opposta del range.',
        ],
        practicalExample: {
          market: 'Metalli (Oro)',
          instrument: 'XAU/USD',
          scenario: 'Oro compresso tra 2640.00 $ e 2655.00 $ per 6 ore durante la sessione asiatica e prima mattina europea.',
          action: 'Alle 14:30 esce una candela H1 che rompe con forza a 2662.00 $ con volume elevato. Attesa del pullback a 2656.00 $ per comprare.',
          numbers: 'Ingresso a 2656.50 $. Stop Loss a 2649.00 $ (7.50 $). Take Profit a 2671.50 $ (15.00 $). R:R = 1:2.',
        },
        commonMistake:
          'Inserire ordini pendenti a ridosso del livello e farsi prendere da una spike di 30 secondi che poi inverte la rotta lasciandoti con una perdita.',
        keyTakeaways: [
          'Attendi sempre la chiusura della candela di riferimento prima di dichiarare avvenuto un breakout.',
          'Il volume è l’indicatore di sincerità del mercato: senza volume, il breakout è fragile.',
          'Il retest della zona rotta offre il punto di ingresso a minor rischio.',
        ],
      },
      {
        id: 'les-5-3',
        order: 3,
        title: 'Quando NON Operare e Routine Operativa Giornaliera',
        durationMinutes: 15,
        objective:
          'Sapere quando stare a guardare a mani ferme, che spesso è l’azione più redditizia di un trader professionale.',
        content: [
          'Il 50% del successo nel trading risiede nell’arte di NON fare trading quando le condizioni sono avverse. Le situazioni in cui è obbligatorio stare a mercato chiuso:\n1. 15 minuti prima e dopo annunci macro ad alto impatto (es. NFP, CPI, decisioni tassi Fed/BCE).\n2. Mercati festivi (es. Ringraziamento, Natale, Ferragosto) o domeniche sera con spread sproporzionati.\n3. Quando il tuo stato psicologico è alterato (stanchezza, rabbia, ansia, euforia dopo una grande vincita).\n4. Quando il mercato è privo di trend e compresso in un range microscopico senza volatilità.',
          'La Routine Giornaliera in 4 passi:\n1. Controllo Calendario Macro: quali orari della giornata devo evitare?\n2. Mappatura Livelli Chiave: su Daily e H4, dove sono i massimi/minimi di ieri e le zone istituzionali?\n3. Selezione Setup: c’è un segnale pulito che rispetta al 100% la mia strategia? Se sì, calcolo i lotti con il Calcolatore R:R; se no, chiudo i grafici e non forzo nulla.\n4. Journaling: a fine sessione registro qualsiasi trade o mancata operazione.',
        ],
        practicalExample: {
          market: 'Forex',
          instrument: 'EUR/USD',
          scenario: 'Ore 14:15. Alle 14:30 vengono pubblicati i dati CPI sull’inflazione USA.',
          action: 'Astenersi dall’aprire qualsiasi nuova posizione. Se ci sono posizioni aperte in forte profitto, proteggerle a Break-Even o chiuderle.',
          numbers: 'Alle 14:30 lo spread passa temporaneamente da 0.8 pips a 12 pips e il prezzo salta di 50 pips in 4 secondi per slippage.',
        },
        commonMistake:
          'Voler fare trading ogni giorno a ogni costo: se non ci sono setup di qualità A+, la mossa migliore è non fare nulla.',
        keyTakeaways: [
          'Non avere posizioni aperte è una posizione valida e spesso la più intelligente.',
          'Non scommettere sugli esiti delle notizie macro: la volatilità incontrollata non è trading, è lotteria.',
          'Costruisci una routine fissa prima di accendere la piattaforma: la pianificazione elimina l’improvvisazione.',
        ],
      },
    ],
    quiz: {
      title: 'Quiz Modulo 5: Strategie & Disciplina',
      description: 'Verifica la tua comprensione dei modelli operativi e della gestione della sessione.',
      questions: [
        {
          id: 'q5-1',
          question: 'In una strategia di Trend Following rialzista su ritracciamento, qual è il momento corretto per entrare a mercato?',
          options: [
            'Sui massimi storici quando il prezzo è lontano da tutte le medie mobili',
            'Quando il prezzo ritraccia ordinatamente verso le medie mobili / zona di supporto e mostra una candela di rimbalzo',
            'Sempre e solo alle 23:30 di sera prima della chiusura giornaliera',
            'Quando l’RSI si trova a 95',
          ],
          correctAnswerIndex: 1,
          explanation:
            'Il trend follower acquista a sconto durante il ritracciamento su zone di supporto dinamico o statico, mai sui massimi iperestesi.',
        },
        {
          id: 'q5-2',
          question: 'Perché è vivamente sconsigliato aprire posizioni 5 minuti prima della pubblicazione dei dati sull’inflazione USA (CPI)?',
          options: [
            'Perché in quel momento il broker blocca per sempre il conto',
            'Perché lo spread si allarga drasticamente e la volatilità incontrollata può causare slippage gravosi sullo Stop Loss',
            'Perché l’inflazione non influisce mai sul valore del Dollaro o dell’Oro',
            'Perché la borsa europea chiude in anticipo per legge',
          ],
          correctAnswerIndex: 1,
          explanation:
            'Durante le notizie ad alto impatto la liquidità si dirada all’istante, gli spread si allargano e gli ordini possono essere eseguiti a prezzi molto peggiori di quelli pianificati.',
        },
        {
          id: 'q5-3',
          question: 'Qual è l’atteggiamento corretto se durante l’intera sessione non compare alcun setup che soddisfi le regole del tuo piano di trading?',
          options: [
            'Abbassare i criteri e aprire comunque un’operazione a caso pur di non aver sprecato la giornata',
            'Rimanere a mani ferme a mercato chiuso: la preservazione del capitale è una vittoria',
            'Raddoppiare i lotti per il giorno dopo',
            'Incolpare la piattaforma e aprire operazioni sul cellulare a notte fonda',
          ],
          correctAnswerIndex: 1,
          explanation:
            'Non forzare le operazioni quando non c’è un edge statistico chiaro è il segno distintivo del trader disciplinato.',
        },
      ],
    },
  },
  {
    id: 'modulo-6-diario-backtest',
    order: 6,
    title: 'Diario di Trading, Backtest e Miglioramento Continuo',
    level: 'Intermedio',
    durationMinutes: 40,
    badge: 'Modulo 6 · Metriche',
    summary:
      'Come trasformare il Trading Journal nel tuo vero vantaggio competitivo: calcolare Win Rate, Profit Factor, Expected Value, condurre simulazioni storiche e revisionare settimanalmente gli errori per crescere in modo costante.',
    whatYouWillLearn: [
      'Quali dati registrare nel diario (ingresso, uscita, pips, R:R, motivo tecnico ed emozione)',
      'Le vere metriche che contano: Win Rate, Profit Factor e Rischio/Rendimento medio',
      'Come funziona il Backtest e perché testare una strategia su dati passati prima di rischiare soldi veri',
      'La simulazione Monte Carlo spiegata semplice: prepararsi all’ordine casuale di vincite e perdite',
      'La revisione settimanale del weekend: identificare i propri pattern di errore ricorrenti',
    ],
    toolLink: {
      sectionId: 'journal',
      label: 'Trading Journal & Calendario P&L',
      description: 'Registra le tue operazioni, visualizza il calendario mensile e analizza le statistiche.',
    },
    lessons: [
      {
        id: 'les-6-1',
        order: 1,
        title: 'Come Usare il Trading Journal per Costruire un Vantaggio Statistico',
        durationMinutes: 12,
        objective:
          'Capire che non si può migliorare ciò che non si misura: strutturare un diario di trading completo.',
        content: [
          'Se non tieni un diario di trading meticoloso, stai operando bendato. Il Trading Journal non serve solo a ricordare quanti euro hai guadagnato o perso, ma a isolare le condizioni oggettive in cui il tuo metodo funziona e quelle in cui fallisce.',
          'Cosa deve contenere ogni riga del tuo diario:\n1. Data, ora e sessione (Londra, NY).\n2. Strumento (es. EUR/USD, XAU/USD) e Timeframe.\n3. Direzione (Long o Short) e Motivazione Tecnica (quale setup della strategia).\n4. Prezzi precisi: Ingresso, Stop Loss, Take Profit ed Uscita effettiva.\n5. Risultato in Pips, in Euro e in multipli di Riscio (R generato, es. +2.0R o -1.0R).\n6. Note Psicologiche ed Errori: "Ho rispettato il piano?", "Ero ansioso?", "Ho chiuso prima per paura?".',
          'Dopo 50 operazioni registrate, il diario ti rivelerà verità sorprendenti: scoprirai ad esempio che guadagni bene la mattina su EUR/USD ma perdi costantemente il pomeriggio sull’Oro, oppure che le operazioni in cui hai rispettato il piano hanno un’aspettativa ampiamente positiva mentre quelle emotive hanno causato tutte le perdite gravi.',
        ],
        practicalExample: {
          market: 'Forex',
          instrument: 'EUR/USD',
          scenario: 'Registrazione di una trade chiusa in profitto sul Trading Journal integrato.',
          action: 'Compilazione dei campi chiave nel diario.',
          numbers: 'Asset: EUR/USD · R:R pianificato 1:2.2 · Rischio: 10 € (1%) · Pips: +44 · PnL: +22 € (+2.2R) · Nota: Eseguito secondo le regole EMA 20.',
        },
        commonMistake:
          'Registrare solo le operazioni vincenti per compiacere se stessi e nascondere o cancellare le operazioni in perdita: gli errori sono l’unica fonte di reale apprendimento.',
        keyTakeaways: [
          'Un diario onesto è lo specchio della tua disciplina operativa.',
          'Misura i risultati in multipli di rischio (R) anziché in valore monetario assoluto.',
          'Rivedi il diario ogni fine settimana per correggere gli errori prima che diventino abitudini.',
        ],
      },
      {
        id: 'les-6-2',
        order: 2,
        title: 'Metriche Reali: Win Rate, Profit Factor ed Expectancy',
        durationMinutes: 14,
        objective:
          'Saper leggere e interpretare i numeri statistici fondamentali per valutare la salute di una strategia.',
        content: [
          'Sul web si vedono spesso promesse fasulle di strategie con "95% di Win Rate". Nel mondo reale del trading istituzionale, molti dei migliori fondi quantitativi operano con percentuali di vincita comprese tra il 40% e il 55%. Come fanno a essere ricchi e profittevoli? Grazie alle metriche di asimmetria.',
          'Le 3 Metriche Chiave:\n1. WIN RATE (WR): percentuale di operazioni chiuse in profitto su quelle totali (es. 25 vincenti su 50 trade = 50% WR).\n2. PROFIT FACTOR (PF): rapporto tra la somma di tutti i profitti lordi e la somma di tutte le perdite lorde (Profitti Totali / Perdite Totali). Un PF superiore a 1.5 indica una strategia sana e robusta; sopra 2.0 è eccellente.\n3. VALORE ATTESO (Expectancy per Trade): guadagno medio atteso per ogni euro rischiato. Formula: (Win Rate × Guadagno Medio) - (Loss Rate × Perdita Media). Se questo valore è positivo, la legge dei grandi numeri garantisce che il conto crescerà nel tempo.',
        ],
        practicalExample: {
          market: 'Metalli (Oro)',
          instrument: 'Statistiche Sistema',
          scenario: 'Serie didattica di 100 operazioni simulate. Win Rate del 45% con R:R medio 1:2.2.',
          action: 'Calcolo dell’Expectancy e del Profit Factor.',
          numbers: '45 vincite da 22 € = +990 € · 55 perdite da 10 € = -550 € · Guadagno Netto: +440 € · Profit Factor = 990 / 550 = 1.80!',
        },
        commonMistake:
          'Cercare disperatamente il 100% di operazioni vincenti: chi non accetta mai di perdere finisce per tenere aperte posizioni in perdita finché il conto non viene azzerato.',
        keyTakeaways: [
          'Un Win Rate del 45-50% è più che sufficiente se associato a un Rischio/Rendimento favorevole.',
          'Il Profit Factor superiore a 1.5 è il vero sigillo di qualità di un sistema operativo.',
          'Pensa in serie di operazioni (campioni di almeno 30-50 trade), mai al singolo risultato isolato.',
        ],
      },
      {
        id: 'les-6-3',
        order: 3,
        title: 'Backtesting e Simulazione Monte Carlo Spiegati Semplici',
        durationMinutes: 14,
        objective:
          'Capire come testare una strategia su dati storici e comprendere la distribuzione probabilistica dei risultati.',
        content: [
          'Il BACKTESTING è il processo con cui applichi le regole rigide della tua strategia sui grafici passati (candela per candela) per verificare se quel modello avrebbe prodotto un profitto o una perdita. Fare backtest ti dà fiducia: sapere che su 200 operazioni storiche il sistema ha superato le fasi difficili ti impedisce di abbandonarlo alla prima perdita.',
          'La SIMULAZIONE MONTE CARLO è un concetto potente reso semplice: immagina di avere una strategia che su 100 trade ha 50 vittorie e 50 perdite. In che ordine si presenteranno? Se escono 6 perdite tutte di fila all’inizio, quale sarà il massimo calo di capitale (Drawdown)?',
          'La simulazione Monte Carlo rimescola casualmente l’ordine dei tuoi risultati storici 1.000 volte per mostrarti gli scenari peggiori possibili. Questo ti prepara psicologicamente: scoprirai che anche con un ottimo sistema una serie di 6-8 stop consecutivi è statisticamente fisiologica e non significa che la strategia sia rotta!',
        ],
        practicalExample: {
          market: 'Forex',
          instrument: 'Simulatore Storico',
          scenario: 'Test di 50 operazioni sulla strategia EMA 20 con rischio fisso dell’1%.',
          action: 'Analisi della peggiore sequenza consecutiva di perdite (Max Consecutive Losses).',
          numbers: 'Max drawdown registrato nel test: -6.2% (dovuto a 5 stop loss consecutivi in una settimana complessa). Il conto si è poi ripreso fino a +18.4%.',
        },
        commonMistake:
          'Giudicare una strategia dopo soli 3 trade: "Ieri ho perso 2 volte, questo metodo non funziona". Tre operazioni non hanno alcun valore statistico.',
        keyTakeaways: [
          'Il backtesting è la palestra gratuita prima di rischiare anche un solo euro.',
          'L’ordine dei risultati nel trading è casuale, ma la distribuzione nel lungo termine segue la probabilità.',
          'Conoscere il massimo drawdown storico ti evita di farti prendere dal panico durante le serie negative.',
        ],
      },
    ],
    quiz: {
      title: 'Quiz Modulo 6: Metriche & Backtest',
      description: 'Verifica la tua comprensione delle metriche e della valutazione statistica.',
      questions: [
        {
          id: 'q6-1',
          question: 'Che cos’è il "Profit Factor" di un sistema di trading?',
          options: [
            'Il rapporto tra i profitti lordi complessivi e le perdite lorde complessive',
            'La percentuale di trade conclusi in parità esatta',
            'Il bonus concesso dal broker al momento del deposito',
            'La differenza tra il prezzo di apertura e quello di chiusura del mercato',
          ],
          correctAnswerIndex: 0,
          explanation:
            'Il Profit Factor misura l’efficienza globale dividendo i guadagni lordi per le perdite lorde. Un valore superiore a 1.5 denota una strategia solida.',
        },
        {
          id: 'q6-2',
          question: 'Perché una simulazione Monte Carlo è utile per un trader?',
          options: [
            'Perché predice con certezza assoluta il prezzo del petrolio tra 6 mesi',
            'Perché rimescola casualmente l’ordine dei trade storici mostrando il massimo drawdown potenziale e le sequenze di perdite fisiologiche',
            'Perché consente di non impostare lo Stop Loss sui conti demo',
            'Perché elimina completamente le commissioni di trading',
          ],
          correctAnswerIndex: 1,
          explanation:
            'Il test Monte Carlo evidenzia come la casualità temporale delle sequenze di stop possa generare drawdown, aiutando a dimensionare il rischio per non farsi cogliere impreparati.',
        },
        {
          id: 'q6-3',
          question: 'Quante operazioni minime sono raccomandate per avere una prima indicazione statistica significativa di una strategia?',
          options: [
            '1 sola operazione',
            'Almeno 30-50 operazioni registrate con disciplina e regole identiche',
            'Massimo 3 operazioni veloci',
            'Dipende dal giorno della settimana',
          ],
          correctAnswerIndex: 1,
          explanation:
            'Campioni inferiori a 30-50 trade sono dominati dal rumore casuale e non consentono di trarre conclusioni attendibili sul reale vantaggio statistico.',
        },
      ],
    },
  },
  {
    id: 'modulo-7-macro-economia',
    order: 7,
    title: 'Macro-Economia e Calendario Economico',
    level: 'Avanzato',
    durationMinutes: 45,
    badge: 'Modulo 7 · Macro',
    summary:
      'Impara a interpretare i driver fondamentali del mercato: le decisioni sui tassi di interesse di Federal Reserve e BCE, l’inflazione (CPI), i dati sul lavoro (NFP) e scopri perché l’Oro reagisce istantaneamente a paura, rendimenti reali e Dollar Index.',
    whatYouWillLearn: [
      'Il ruolo delle Banche Centrali: tassi di interesse, quantitative easing e quantitative tightening',
      'I tre market-mover per eccellenza: CPI (inflazione), NFP (occupazione USA) e decisioni FOMC',
      'La correlazione inversa tra Dollaro USA (DXY), rendimenti obbligazionari e Oro (XAUUSD)',
      'Perché l’Oro è considerato bene rifugio nei momenti di tensione geopolitica o incertezza bancaria',
      'Come leggere il Calendario Economico: distinguere il dato atteso, precedente e pubblicato per non farsi bruciare',
    ],
    toolLink: {
      sectionId: 'analisi',
      label: 'Calendario Economico & Alert',
      description: 'Consulta il calendario economico integrato con orari, valute e livelli di impatto.',
    },
    lessons: [
      {
        id: 'les-7-1',
        order: 1,
        title: 'Banche Centrali (Fed, BCE), Tassi d’Interesse e Inflazione (CPI)',
        durationMinutes: 15,
        objective:
          'Capire come la politica monetaria muove le grandi correnti oceaniche dei mercati finanziari.',
        content: [
          'Le Banche Centrali (la Federal Reserve negli Stati Uniti, la BCE nell’Eurozona) sono i controllori della moneta. Il loro strumento principale sono i TASSI DI INTERESSE: il costo a cui le banche commerciali prendono in prestito denaro. Tassi più alti rendono il denaro più costoso, frenando l’economia per combattere l’inflazione; tassi più bassi stimolano il credito e la crescita.',
          'L’INFLAZIONE (misurata principalmente dal CPI - Consumer Price Index) indica l’aumento generale dei prezzi al consumo. Quando l’inflazione sale sopra il target (tipicamente il 2%), la banca centrale è costretta ad alzare i tassi o a mantenerli elevati. Questo tende a rafforzare la valuta di quel paese perché attira capitali esteri a caccia di rendimenti.',
          'I Non-Farm Payrolls (NFP) sono il dato sull’occupazione non agricola americana pubblicato il primo venerdì di ogni mese. È uno dei dati a più alta volatilità dell’intero panorama finanziario: un mercato del lavoro troppo forte alimenta timori di inflazione persistente, mentre un dato debole fa temere recessione.',
        ],
        practicalExample: {
          market: 'Forex',
          instrument: 'EUR/USD',
          scenario: 'Pubblicazione dati CPI USA: l’inflazione esce al 3.6% contro il 3.1% atteso (più calda delle previsioni).',
          action: 'Reazione del mercato: gli investitori prevedono che la Fed manterrà i tassi più alti più a lungo. Il Dollaro si rafforza violentemente.',
          numbers: 'EUR/USD crolla da 1.0850 a 1.0770 (discesa rapida di 80 pips in pochi minuti).',
        },
        commonMistake:
          'Cercare di anticipare il dato piazzando scommesse prima della pubblicazione: l’algoritmo istituzionale legge il dato in 2 millisecondi creando spike repentine e slippage.',
        keyTakeaways: [
          'I tassi di interesse sono il carburante primario dei trend a medio-lungo termine sulle valute.',
          'Non è il dato in sé che conta, ma la differenza tra il dato pubblicato e quello atteso dal consenso.',
          'Nei primi minuti dopo un annuncio macro, la price action è caotica e ricca di falsi movimenti.',
        ],
      },
      {
        id: 'les-7-2',
        order: 2,
        title: 'Perché l’Oro si Muove: Bene Rifugio, Dollar Index (DXY) e Rendimenti',
        durationMinutes: 15,
        objective:
          'Comprendere le dinamiche uniche che muovono l’Oro (XAU/USD) per fare analisi macro-tecnica integrata.',
        content: [
          'L’Oro (XAU/USD) è quotato in Dollari USA per oncia troy (31.1 grammi). Per questo motivo ha una forte correlazione inversa naturale con il Dollar Index (DXY, l’indice che misura la forza del Dollaro contro un paniere di valute mondiali): quando il Dollaro si indebolisce, l’Oro diventa più economico per chi detiene altre valute e tende a salire.',
          'I Rendimenti Reali dei Titoli di Stato USA (Treasuries): l’Oro non stacca cedole né dividendi. Quando i tassi di interesse e i rendimenti reali delle obbligazioni salgono, gli investitori istituzionali preferiscono incassare il rendimento sicuro dei titoli di stato; quando invece i rendimenti reali scendono o l’inflazione erode il potere d’acquisto, l’Oro torna a essere il bene rifugio preferito.',
          'Il fattore GEOPOLITICA ed Incertezza: l’Oro è la riserva di valore millenaria dell’umanità priva di rischio controparte (non può fallire come un’azienda o uno stato). Nei momenti di crisi geopolitica acuta, conflitti o timori di instabilità bancaria, la domanda di Oro fisico e futures esplode portando a rally potenti.',
        ],
        practicalExample: {
          market: 'Metalli (Oro)',
          instrument: 'XAU/USD',
          scenario: 'Escalation geopolitica nel fine settimana. Apertura mercati lunedì mattina con Dollar Index debole.',
          action: 'L’Oro apre in forte gap up rialzista superando resistenze storiche.',
          numbers: 'Chiusura venerdì a 2630.00 $, apertura lunedì a 2652.00 $ (+22 $ di apertura in espansione da bene rifugio).',
        },
        commonMistake:
          'Valutare l’Oro ignorando completamente cosa fa il Dollaro USA: comprare Oro mentre il Dollar Index sta rompendo i massimi annuali è statisticamente controproducente.',
        keyTakeaways: [
          'Monitora sempre il Dollar Index (DXY) e i rendimenti dei bond a 10 anni prima di operare su XAU/USD.',
          'L’Oro amplifica le tensioni geopolitiche globali comportandosi da termometro della paura.',
          'Nei momenti di risk-off (fuga dal rischio), l’Oro e il Dollaro possono talvolta salire insieme.',
        ],
      },
      {
        id: 'les-7-3',
        order: 3,
        title: 'Come Prepararsi alle News Senza Farsi Bruciare',
        durationMinutes: 15,
        objective:
          'Costruire un protocollo di difesa operativo per proteggere le proprie posizioni durante gli eventi di mercato ad alto impatto.',
        content: [
          'Gli eventi da Calendario Economico sono classificati per impatto: Basso (grigio), Medio (arancione) e Alto (rosso). I trader professionali non provano a indovinare se il numero sarà verde o rosso, ma si proteggono dal disordine.',
          'Protocollo di Difesa in 3 Punti:\n1. Prima della News (15 minuti prima): verificare se ci sono posizioni aperte. Se sei a pareggio o in piccolo profitto, considera di chiudere o proteggere a Break-Even. Se non sei a mercato, non aprire assolutamente nulla.\n2. Durante la News (primi 5 minuti): allontanare le mani dalla tastiera. Lo spread si allarga (da 1 pip a 15 pips), i book degli ordini si svuotano e qualsiasi ordine immesso rischia di essere eseguito a prezzi distanti con grave slippage negativo.\n3. Dopo la News (15-30 minuti dopo): attendere che la polvere si posi. Quando la prima candela oraria chiude, la direzione reale dei capitali istituzionali è chiara. È in quel momento che si possono cercare setup tecnici puliti a favore del nuovo movimento confermato.',
        ],
        practicalExample: {
          market: 'Forex',
          instrument: 'EUR/USD',
          scenario: 'Ore 19:55 CET. Ore 20:00: Annuncio tassi Federal Reserve e conferenza stampa di Jerome Powell.',
          action: 'Esecuzione del protocollo di difesa: chiusura anticipata dello scalping intraday e zero ordini fino alle 20:30.',
          numbers: 'Alle 20:00: spike ribassista di 40 pips, seguita da rimbalzo violento di 70 pips. Chi era a mercato con stop stretti è stato liquidato su entrambi i lati.',
        },
        commonMistake:
          'Inserire due ordini opposti (uno Buy Stop e uno Sell Stop) sperando di prendere la rottura: spesso il prezzo attiva entrambi gli ordini e va a colpire entrambi gli Stop Loss in sequenza.',
        keyTakeaways: [
          'La volatilità delle news è nemica degli Stop Loss stretti: non sfidarla.',
          'Attendi che il mercato assorba la notizia e opera sulla struttura che ne consegue.',
          'Un trader disciplinato rispetta il calendario economico come un navigatore rispetta le previsioni meteo marine.',
        ],
      },
    ],
    quiz: {
      title: 'Quiz Modulo 7: Macro-Economia & News',
      description: 'Verifica la tua comprensione dei grandi fattori fondamentali e del calendario economico.',
      questions: [
        {
          id: 'q7-1',
          question: 'Qual è convenzionalmente la relazione storica prevalente tra il Dollar Index (DXY) e l’Oro (XAU/USD)?',
          options: [
            'Correlazione inversa: quando il Dollaro si rafforza nettamente, l’Oro tende ad avere pressione ribassista, e viceversa',
            'Non hanno alcun legame perché l’Oro è scambiato in Euro',
            'Si muovono sempre e solo esattamente all’unisono con lo stesso identico prezzo',
            'L’Oro si muove solo quando la borsa di Londra è chiusa per festività',
          ],
          correctAnswerIndex: 0,
          explanation:
            'Essendo l’Oro quotato in Dollari statunitensi, una valuta americana più forte rende l’oncia d’oro più onerosa per gli acquirenti internazionali, inducendo pressione correttiva.',
        },
        {
          id: 'q7-2',
          question: 'Che cosa accade spesso allo "Spread" applicato dai broker nei secondi immediatamente successivi a una notizia ad alto impatto come i dati NFP?',
          options: [
            'Si azzera completamente diventando un guadagno per il trader',
            'Si allarga considerevolmente a causa della riduzione temporanea della liquidità istituzionale sul book',
            'Viene bloccato a zero per decreto legge europeo',
            'Resta identico al millesimo di secondo precedente',
          ],
          correctAnswerIndex: 1,
          explanation:
            'Durante i comunicati macro più intensi gli intermediari allargano gli spread a protezione del rischio di liquidità, rendendo imprudente qualsiasi ingresso a mercato.',
        },
        {
          id: 'q7-3',
          question: 'Qual è la migliore strategia per un trader disciplinato di fronte a un importante annuncio di politica monetaria della Federal Reserve?',
          options: [
            'Raddoppiare la leva al massimo e comprare 1 secondo prima del comunicato',
            'Astenersi dall’operare, attendere che la reazione caotica si esaurisca e valutare setup tecnici solo dopo la stabilizzazione del prezzo',
            'Chiudere gli occhi e cliccare a caso',
            'Aprire contemporaneamente due operazioni contrarie con stop da 2 pips',
          ],
          correctAnswerIndex: 1,
          explanation:
            'Evitare la roulette della notizia e aspettare la chiusura delle candele post-annuncio consente di operare sulla direzione istituzionale reale con rischio controllato.',
        },
      ],
    },
  },
];

const ORDERED_RAW_MODULES: AcademyModuleData[] = [
  MODULE_ZERO_CHART_BASICS,
  ...CORE_ACADEMY_MODULES,
  MODULE_EIGHT_ORDERS_EXECUTION,
  MODULE_NINE_SYSTEMATIC_BOT,
];

const LEVEL_BADGE_MAP: Record<AcademyModuleData['level'], string> = {
  Principiante: 'Base',
  Intermedio: 'Intermedio',
  Avanzato: 'Avanzato',
  Esperto: 'Esperto',
};

export const ACADEMY_CURRICULUM: AcademyModuleData[] = ORDERED_RAW_MODULES.map(
  (mod, index) => {
    const num = index + 1;
    return {
      ...mod,
      order: num,
      badge: `Modulo ${num} · ${num === 1 ? 'Base Assoluta' : LEVEL_BADGE_MAP[mod.level]}`,
    };
  }
);

