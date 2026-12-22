export interface EconomicCalendarEventItem {
  id: string;
  time: string;
  currency: string;
  event: string;
  impact: 'High' | 'Medium' | 'Low';
  actual?: string;
  forecast: string;
  previous: string;
  sentimentEffect: string;
}

export const ECONOMIC_EVENTS_IT: EconomicCalendarEventItem[] = [
  {
    id: 'evt-1',
    time: '14:30',
    currency: 'USD',
    event: 'Indice dei Prezzi al Consumo (CPI Core m/m)',
    impact: 'High',
    forecast: '0.2%',
    previous: '0.3%',
    sentimentEffect: 'Forte volatilità su DXY, XAUUSD e EURUSD',
  },
  {
    id: 'evt-2',
    time: '20:00',
    currency: 'USD',
    event: 'Decisione Tassi di Interesse FED & Comunicato FOMC',
    impact: 'High',
    forecast: '5.25%',
    previous: '5.25%',
    sentimentEffect: 'Direzionalità globale multi-mercato',
  },
  {
    id: 'evt-3',
    time: '10:00',
    currency: 'EUR',
    event: 'PIL dell’Eurozona (Trimestrale q/q)',
    impact: 'Medium',
    forecast: '0.3%',
    previous: '0.2%',
    sentimentEffect: 'Impatto moderato su EURUSD e indici europei',
  },
  {
    id: 'evt-4',
    time: '14:30',
    currency: 'USD',
    event: 'Buste Paga Settori Non Agricoli (NFP)',
    impact: 'High',
    forecast: '175K',
    previous: '142K',
    sentimentEffect: 'Massima volatilità su Oro e Forex',
  },
  {
    id: 'evt-5',
    time: '02:30',
    currency: 'CNY',
    event: 'Produzione Industriale (YoY)',
    impact: 'Medium',
    forecast: '5.5%',
    previous: '5.3%',
    sentimentEffect: 'Rilevante per Materie Prime e Rame/Metalli',
  },
];

export const ECONOMIC_EVENTS_EN: EconomicCalendarEventItem[] = [
  {
    id: 'evt-1',
    time: '14:30',
    currency: 'USD',
    event: 'Core Consumer Price Index (CPI m/m)',
    impact: 'High',
    forecast: '0.2%',
    previous: '0.3%',
    sentimentEffect: 'High volatility on DXY, XAUUSD & EURUSD',
  },
  {
    id: 'evt-2',
    time: '20:00',
    currency: 'USD',
    event: 'FED Interest Rate Decision & FOMC Statement',
    impact: 'High',
    forecast: '5.25%',
    previous: '5.25%',
    sentimentEffect: 'Global multi-market directional move',
  },
  {
    id: 'evt-3',
    time: '10:00',
    currency: 'EUR',
    event: 'Eurozone GDP (Quarterly q/q)',
    impact: 'Medium',
    forecast: '0.3%',
    previous: '0.2%',
    sentimentEffect: 'Moderate impact on EURUSD',
  },
  {
    id: 'evt-4',
    time: '14:30',
    currency: 'USD',
    event: 'Non-Farm Payrolls (NFP Employment)',
    impact: 'High',
    forecast: '175K',
    previous: '142K',
    sentimentEffect: 'Peak volatility across Gold & Forex',
  },
  {
    id: 'evt-5',
    time: '02:30',
    currency: 'CNY',
    event: 'Industrial Production (YoY)',
    impact: 'Medium',
    forecast: '5.5%',
    previous: '5.3%',
    sentimentEffect: 'Key for Commodities and Metals',
  },
];
