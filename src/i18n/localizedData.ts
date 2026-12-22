import {
  ACADEMY_MODULES,
  DEFAULT_PARTNER_BROKERS,
  LEGAL_DOCUMENTS,
  PRE_TRADE_CHECKLIST,
} from '../data/marketData';
import type { LegalDocument } from '../data/marketData';
import type {
  AcademyModule,
  AppLanguage,
  ChecklistItem,
  MarketAsset,
  PartnerBroker,
} from '../types/trading';
import { localizeDynamicAssetDetails } from '../utils/liveMarketSync';

interface AssetLocalization {
  name: string;
  educationalNote: string;
  sessions: Record<string, string>;
  conditions: Record<string, { label: string; detail: string }>;
}

const ASSET_TRANSLATIONS: Record<
  Exclude<AppLanguage, 'it'>,
  Record<string, AssetLocalization>
> = {
  en: {
    XAUUSD: {
      name: 'Spot Gold / US Dollar',
      educationalNote:
        'Educational post-compression expansion scenario: observation focuses on holding the 2674 area as dynamic support. A move back below 2658 would invalidate the bullish reading.',
      sessions: {
        Londra: 'Primary liquidity on European breakouts',
        'New York': 'High-participation overlap window',
        Asia: 'Range consolidation and accumulation',
      },
      conditions: {
        ema: {
          label: 'Moving Average Alignment',
          detail: 'Price above EMA 20 (2671.80) and EMA 50 (2649.40)',
        },
        sr: {
          label: 'Static Level Breakout',
          detail: 'Confirmed H4 candle close above 2674.00 zone',
        },
        vol: {
          label: 'Volume Expansion',
          detail: 'Relative volume 1.48x vs 20-period average',
        },
        rsi: {
          label: 'Sustainable RSI Momentum',
          detail: 'RSI(14) at 61.4 in constructive non-overbought zone',
        },
        session: {
          label: 'Active Session Window',
          detail: 'London / New York overlap window active',
        },
      },
    },
    EURUSD: {
      name: 'Euro / US Dollar',
      educationalNote:
        'Classic example of a pullback to the 20-period moving average after a directional impulse. The observation zone helps evaluate higher lows holding on H1.',
      sessions: {
        Londra: 'Reference session for EUR pairs',
        'New York': 'USD macro data release window',
        Asia: 'Low directional range excursion',
      },
      conditions: {
        ema: {
          label: 'Pullback on EMA 20',
          detail: 'Orderly retracement toward EMA 20 (1.0851)',
        },
        sr: {
          label: 'Static Support Confluence',
          detail: 'Prior demand zone at 1.0845 tested',
        },
        vol: {
          label: 'Reaction Volume',
          detail: 'Volume still moderate (1.15x), awaiting expansion',
        },
        rsi: {
          label: 'Neutral-Bullish RSI',
          detail: 'RSI(14) at 54.8 after cooling from overbought',
        },
        session: {
          label: 'Active Session Window',
          detail: 'London / NY liquidity present',
        },
      },
    },
    BTCUSD: {
      name: 'Bitcoin / US Dollar',
      educationalNote:
        'Compression structure beneath psychological resistance. In high-volatility crypto markets, studying invalidation distance before sizing exposure is essential.',
      sessions: {
        Londra: 'European spot flows',
        'New York': 'Peak volatility at US cash market open',
        Asia: '24/7 continuous crypto market',
      },
      conditions: {
        ema: {
          label: 'Bullish EMA Structure',
          detail: 'EMA 20 > EMA 50 with positive slope',
        },
        sr: {
          label: 'Key Level Test',
          detail: 'Consolidation just beneath 97800 resistance',
        },
        vol: {
          label: 'Rising Volume',
          detail: 'Participation 1.34x above average',
        },
        rsi: {
          label: 'Strong, Non-Extreme RSI',
          detail: 'RSI(14) at 63.2 with no bearish divergence',
        },
        session: {
          label: 'NY Macro Alignment',
          detail: 'Wide swings possible prior to H4 candle close',
        },
      },
    },
    USOIL: {
      name: 'WTI Crude Oil',
      educationalNote:
        'Educational Break of Structure (bearish BOS) case: prior support at 72.40 becomes an observation zone to monitor a potential retest before further extensions.',
      sessions: {
        Londra: 'European energy flows',
        'New York': 'Primary NYMEX trading session',
        Asia: 'Reduced volume',
      },
      conditions: {
        ema: {
          label: 'Price Below Moving Averages',
          detail: 'EMA 20 (72.32) acting as dynamic resistance',
        },
        sr: {
          label: 'Prior Low Broken',
          detail: 'Lost static support at 72.40 on H4',
        },
        vol: {
          label: 'Volume Pressure',
          detail: '1.29x volume on breakdown candles',
        },
        rsi: {
          label: 'Weak RSI Momentum',
          detail: 'RSI(14) at 38.6 aligned with bearish phase',
        },
        session: {
          label: 'Proximity to 70.40 Support',
          detail: 'Intermediate support zone near current price',
        },
      },
    },
    NASDAQ: {
      name: 'Nasdaq 100 Index (US100)',
      educationalNote:
        'Constructive intraday structure on the tech index. Equity indices often print false moves in the first 15 minutes of the cash open; waiting for the first hourly close helps.',
      sessions: {
        Londra: 'US index futures pre-market',
        'New York': 'Wall Street cash market open',
        Asia: 'Futures in narrow range',
      },
      conditions: {
        ema: {
          label: 'Dynamic EMA 20 Support',
          detail: 'Positive reaction above EMA 20 (21385)',
        },
        sr: {
          label: 'Prior Level Respected',
          detail: '21340 zone held cleanly on H1',
        },
        vol: {
          label: 'Cash Open Volume',
          detail: 'Above-average participation (1.22x)',
        },
        rsi: {
          label: 'Constructive RSI Zone',
          detail: 'RSI(14) at 58.1 without extremes',
        },
        session: {
          label: 'Wall Street Hours',
          detail: 'New York session fully active',
        },
      },
    },
    XAGUSD: {
      name: 'Spot Silver / USD',
      educationalNote:
        'Silver often amplifies Gold moves with higher percentage volatility. Always verify intermarket correlation with XAUUSD.',
      sessions: {
        Londra: 'Precious metals fixing & flows',
        'New York': 'High correlation with Gold and US yields',
        Asia: 'Moderate liquidity',
      },
      conditions: {
        ema: {
          label: 'Bullish EMA Crossover',
          detail: 'EMA 20 above EMA 50 with clear separation',
        },
        sr: {
          label: '31.10 Resistance Cleared',
          detail: 'H1 close above weekly high',
        },
        vol: {
          label: 'Volume Thrust',
          detail: '1.56x volume spike during breakout phase',
        },
        rsi: {
          label: 'Strong RSI',
          detail: 'RSI at 64.5 near 70 zone; brief pause possible',
        },
        session: {
          label: 'London / NY Session',
          detail: 'High-liquidity window',
        },
      },
    },
    GBPUSD: {
      name: 'British Pound / US Dollar',
      educationalNote:
        'On short timeframes (15m) market noise is higher: educational analysis recommends always contextualizing levels against H1/H4 structure.',
      sessions: {
        Londra: 'Peak liquidity for GBP',
        'New York': 'Possible intraday high sweeps',
        Asia: 'Tight Asian range',
      },
      conditions: {
        ema: {
          label: 'Bearish EMA Pressure',
          detail: 'Price below EMA 20 and EMA 50 on 15m',
        },
        sr: {
          label: 'Asian Low Lost',
          detail: 'Intraday support break at 1.2710',
        },
        vol: {
          label: 'Volume Confirmation',
          detail: 'Moderate 1.18x volume relative to average',
        },
        rsi: {
          label: 'Momentum Below 50',
          detail: 'RSI(14) at 41.2 in controlled bearish zone',
        },
        session: {
          label: 'London Window Active',
          detail: 'European session underway',
        },
      },
    },
    NATGAS: {
      name: 'Natural Gas (Henry Hub)',
      educationalNote:
        'Natural Gas historically exhibits wide gaps and seasonal volatility. A great case study for adapting Stop Loss distance to volatility (ATR).',
      sessions: {
        Londra: 'Moderate European flows',
        'New York': 'Weekly EIA storage report window',
        Asia: 'Reduced activity',
      },
      conditions: {
        ema: {
          label: 'Positive Daily MAs',
          detail: 'Price above Daily EMA 20 (3.045)',
        },
        sr: {
          label: '3.06 Area Test',
          detail: 'Former resistance holding as support',
        },
        vol: {
          label: 'Rising Interest',
          detail: 'Volume 1.38x above average',
        },
        rsi: {
          label: 'Balanced RSI',
          detail: 'RSI(14) at 59.8 with room to move',
        },
        session: {
          label: 'High Historical Volatility',
          detail: 'Commodity prone to opening gaps',
        },
      },
    },
    DJ30: {
      name: 'Wall Street 30 Index (DJ30)',
      educationalNote:
        'US Wall Street 30 index (US30 / DJ30 on FP Trading): key industrial benchmark to analyze New York cash open momentum and futures flows.',
      sessions: {
        Londra: 'US index futures pre-market',
        'New York': 'Regular Wall Street market hours',
        Asia: 'Reduced futures volume',
      },
      conditions: {
        ema: {
          label: 'Solid Primary Trend',
          detail: 'Price above H1 EMA 20 and EMA 50',
        },
        sr: {
          label: 'Range Box Breakout',
          detail: 'Hold above 43950 area',
        },
        vol: {
          label: 'Institutional Participation',
          detail: '1.32x volume on breakout',
        },
        rsi: {
          label: 'Constructive RSI',
          detail: 'RSI(14) at 59.4',
        },
        session: {
          label: 'US Session Active',
          detail: 'Wall Street cash liquidity available',
        },
      },
    },
    ETHUSD: {
      name: 'Ethereum / US Dollar',
      educationalNote:
        'Educational sideways phase scenario (3/5 conditions met): when trend strength is moderate and confirmation volume is lacking, patience avoids false entries.',
      sessions: {
        Londra: 'Continuous trading',
        'New York': 'Correlation with US tech indices',
        Asia: '24/7 open market',
      },
      conditions: {
        ema: {
          label: 'H1 EMA 50 Test',
          detail: 'Price touching EMA 50 (3405)',
        },
        sr: {
          label: '3380 Static Support',
          detail: 'Demand zone tested multiple times',
        },
        vol: {
          label: 'Contracting Volume',
          detail: '0.94x volume below average: confirmation missing',
        },
        rsi: {
          label: 'Balanced RSI',
          detail: 'RSI(14) at 48.9 indicates sideways phase',
        },
        session: {
          label: 'Active Window',
          detail: 'Continuous market without interruptions',
        },
      },
    },
  },
  es: {
    XAUUSD: {
      name: 'Oro Spot / Dólar USA',
      educationalNote:
        'Escenario didáctico de expansión tras compresión: la observación se centra en mantener el área 2674 como soporte dinámico. Volver por debajo de 2658 invalidaría la lectura alcista.',
      sessions: {
        Londra: 'Liquidez primaria en rupturas europeas',
        'New York': 'Solapamiento de alta participación',
        Asia: 'Consolidación y acumulación en rango',
      },
      conditions: {
        ema: {
          label: 'Alineación de Medias Móviles',
          detail: 'Precio sobre EMA 20 (2671.80) y EMA 50 (2649.40)',
        },
        sr: {
          label: 'Breakout Nivel Estático',
          detail: 'Cierre H4 confirmado sobre la zona 2674.00',
        },
        vol: {
          label: 'Expansión de Volumen',
          detail: 'Volumen relativo 1.48x frente a la media de 20 periodos',
        },
        rsi: {
          label: 'Momentum RSI Sostenible',
          detail: 'RSI(14) en 61.4 en zona constructiva no extendida',
        },
        session: {
          label: 'Ventana de Sesión Activa',
          detail: 'Solapamiento Londres / Nueva York activo',
        },
      },
    },
    EURUSD: {
      name: 'Euro / Dólar USA',
      educationalNote:
        'Ejemplo clásico de retroceso a la media móvil de 20 periodos tras un impulso direccional. La zona de observación permite evaluar mínimos crecientes en H1.',
      sessions: {
        Londra: 'Sesión de referencia para pares EUR',
        'New York': 'Publicación de datos macro USD',
        Asia: 'Baja excursión direccional',
      },
      conditions: {
        ema: {
          label: 'Pullback sobre EMA 20',
          detail: 'Retroceso ordenado hacia EMA 20 (1.0851)',
        },
        sr: {
          label: 'Confluencia Soporte Estático',
          detail: 'Zona de demanda previa en 1.0845 testeada',
        },
        vol: {
          label: 'Volumen de Reacción',
          detail: 'Volumen aún moderado (1.15x), esperando impulso',
        },
        rsi: {
          label: 'RSI Neutro-Positivo',
          detail: 'RSI(14) en 54.8 tras enfriar sobrecompra',
        },
        session: {
          label: 'Ventana de Sesión Activa',
          detail: 'Liquidez Londres / NY presente',
        },
      },
    },
    BTCUSD: {
      name: 'Bitcoin / Dólar USA',
      educationalNote:
        'Estructura de compresión bajo resistencia psicológica. En criptomonedas de alta volatilidad es esencial estudiar la distancia de invalidación antes de dimensionar la exposición.',
      sessions: {
        Londra: 'Flujos spot europeos',
        'New York': 'Máxima volatilidad en apertura cash US',
        Asia: 'Mercado cripto activo 24/7',
      },
      conditions: {
        ema: {
          label: 'Estructura EMA Alcista',
          detail: 'EMA 20 > EMA 50 con pendiente positiva',
        },
        sr: {
          label: 'Test de Nivel Clave',
          detail: 'Consolidación justo bajo resistencia 97800',
        },
        vol: {
          label: 'Volumen Creciente',
          detail: 'Participación 1.34x sobre la media',
        },
        rsi: {
          label: 'RSI Fuerte No Extremo',
          detail: 'RSI(14) en 63.2 sin divergencias bajistas',
        },
        session: {
          label: 'Alineación Macro NY',
          detail: 'Posibles oscilaciones amplias antes del cierre H4',
        },
      },
    },
    USOIL: {
      name: 'Petróleo Crudo WTI',
      educationalNote:
        'Caso didáctico de ruptura de estructura (BOS bajista): el antiguo soporte en 72.40 pasa a ser zona de observación para vigilar un posible retest.',
      sessions: {
        Londra: 'Flujos energéticos europeos',
        'New York': 'Sesión NYMEX de referencia',
        Asia: 'Volumen reducido',
      },
      conditions: {
        ema: {
          label: 'Precio Bajo Medias Móviles',
          detail: 'EMA 20 (72.32) actúa como resistencia dinámica',
        },
        sr: {
          label: 'Ruptura de Mínimo Previo',
          detail: 'Nivel estático perdido en 72.40 en H4',
        },
        vol: {
          label: 'Presión de Volumen',
          detail: 'Volumen 1.29x en velas de ruptura',
        },
        rsi: {
          label: 'Momentum RSI Débil',
          detail: 'RSI(14) en 38.6 coherente con fase bajista',
        },
        session: {
          label: 'Proximidad a Soporte 70.40',
          detail: 'Área de soporte intermedia cercana al precio',
        },
      },
    },
    NASDAQ: {
      name: 'Índice Nasdaq 100 (US100)',
      educationalNote:
        'Estructura intradía constructiva en el índice tecnológico. Los índices bursátiles suelen mostrar movimientos falsos en los primeros 15 minutos de apertura.',
      sessions: {
        Londra: 'Pre-market futuros índices US',
        'New York': 'Apertura contado Wall Street',
        Asia: 'Futuros en rango estrecho',
      },
      conditions: {
        ema: {
          label: 'Soporte Dinámico EMA 20',
          detail: 'Reacción positiva sobre EMA 20 (21385)',
        },
        sr: {
          label: 'Nivel Previo Respetado',
          detail: 'Soporte en 21340 confirmado en H1',
        },
        vol: {
          label: 'Volumen Apertura Cash',
          detail: 'Participación superior a la media (1.22x)',
        },
        rsi: {
          label: 'RSI en Zona Constructiva',
          detail: 'RSI(14) en 58.1 sin excesos',
        },
        session: {
          label: 'Horario Wall Street',
          detail: 'Sesión de Nueva York plenamente activa',
        },
      },
    },
    XAGUSD: {
      name: 'Plata Spot / USD',
      educationalNote:
        'La plata suele amplificar los movimientos del oro con mayor volatilidad porcentual. Verificar siempre la correlación entre mercados con XAUUSD.',
      sessions: {
        Londra: 'Fixing y flujos de metales preciosos',
        'New York': 'Alta correlación con Oro y bonos US',
        Asia: 'Liquidez moderada',
      },
      conditions: {
        ema: {
          label: 'Cruce Positivo EMA',
          detail: 'EMA 20 sobre EMA 50 con separación clara',
        },
        sr: {
          label: 'Superación Resistencia 31.10',
          detail: 'Cierre H1 sobre el máximo semanal',
        },
        vol: {
          label: 'Impulso de Volumen',
          detail: 'Pico de volumen 1.56x en la ruptura',
        },
        rsi: {
          label: 'RSI Fuerte',
          detail: 'RSI en 64.5 cerca de 70; posible pausa breve',
        },
        session: {
          label: 'Sesión Londres / NY',
          detail: 'Ventana de alta liquidez',
        },
      },
    },
    GBPUSD: {
      name: 'Libra Esterlina / Dólar USA',
      educationalNote:
        'En temporalidades cortas (15m) el ruido del mercado es mayor: el estudio didáctico recomienda contextualizar siempre respecto a H1/H4.',
      sessions: {
        Londra: 'Máxima liquidez para la Libra',
        'New York': 'Posibles barridos en máximos intradía',
        Asia: 'Rango asiático estrecho',
      },
      conditions: {
        ema: {
          label: 'Presión EMA Bajista',
          detail: 'Cotización bajo EMA 20 y EMA 50 en 15m',
        },
        sr: {
          label: 'Pérdida de Mínimo Asiático',
          detail: 'Ruptura de soporte intradía en 1.2710',
        },
        vol: {
          label: 'Confirmación de Volumen',
          detail: 'Volumen moderado 1.18x frente a la media',
        },
        rsi: {
          label: 'Momentum Bajo 50',
          detail: 'RSI(14) en 41.2 en área bajista controlada',
        },
        session: {
          label: 'Ventana Londres Activa',
          detail: 'Sesión europea en curso',
        },
      },
    },
    NATGAS: {
      name: 'Gas Natural (Henry Hub)',
      educationalNote:
        'El Gas Natural presenta históricamente amplios gaps y volatilidad estacional. Excelente caso de estudio para adaptar el Stop Loss a la volatilidad (ATR).',
      sessions: {
        Londra: 'Intercambios europeos moderados',
        'New York': 'Informe semanal de inventarios EIA',
        Asia: 'Actividad reducida',
      },
      conditions: {
        ema: {
          label: 'Medias Daily Positivas',
          detail: 'Precio sobre EMA 20 Daily (3.045)',
        },
        sr: {
          label: 'Test Área 3.06',
          detail: 'Antigua resistencia convertida en soporte',
        },
        vol: {
          label: 'Interés Creciente',
          detail: 'Volumen 1.38x sobre la media',
        },
        rsi: {
          label: 'RSI Equilibrado',
          detail: 'RSI(14) en 59.8 con margen de recorrido',
        },
        session: {
          label: 'Volatilidad Histórica Alta',
          detail: 'Materia prima sujeta a gaps de apertura',
        },
      },
    },
    DJ30: {
      name: 'Índice Wall Street 30 (DJ30)',
      educationalNote:
        'Índice Wall Street 30 (US30 / DJ30 en FP Trading): referencia industrial clave en EE. UU. para estudiar la apertura de Nueva York y flujos en futuros.',
      sessions: {
        Londra: 'Pre-market futuros EE. UU.',
        'New York': 'Horario regular mercado Wall Street',
        Asia: 'Volumen reducido en futuros',
      },
      conditions: {
        ema: {
          label: 'Tendencia Primaria Sólida',
          detail: 'Precio sobre EMA 20 y EMA 50 H1',
        },
        sr: {
          label: 'Salida de Rango Lateral',
          detail: 'Soporte en zona 43950',
        },
        vol: {
          label: 'Participación Institucional',
          detail: 'Volumen 1.32x en la ruptura',
        },
        rsi: {
          label: 'RSI Constructivo',
          detail: 'RSI(14) en 59.4',
        },
        session: {
          label: 'Sesión EE. UU. Activa',
          detail: 'Liquidez contado Wall Street disponible',
        },
      },
    },
    ETHUSD: {
      name: 'Ethereum / Dólar USA',
      educationalNote:
        'Escenario didáctico de fase lateral (3/5 condiciones cumplidas): cuando la fuerza de tendencia es moderada y falta volumen de confirmación, la paciencia evita entradas falsas.',
      sessions: {
        Londra: 'Operativa continua',
        'New York': 'Correlación con índices tech US',
        Asia: 'Mercado abierto 24/7',
      },
      conditions: {
        ema: {
          label: 'Test EMA 50 H1',
          detail: 'Precio en contacto con EMA 50 (3405)',
        },
        sr: {
          label: 'Soporte Estático 3380',
          detail: 'Área de demanda testeada varias veces',
        },
        vol: {
          label: 'Volumen en Contracción',
          detail: 'Volumen 0.94x bajo media: falta confirmación',
        },
        rsi: {
          label: 'RSI en Equilibrio',
          detail: 'RSI(14) en 48.9 indica fase lateral',
        },
        session: {
          label: 'Ventana Activa',
          detail: 'Mercado continuo sin interrupciones',
        },
      },
    },
  },
};

const EXTRA_ASSET_NAMES: Record<
  Exclude<AppLanguage, 'it'>,
  Record<string, string>
> = {
  en: {
    XAUAUD: 'Spot Gold / Australian Dollar',
    XAUEUR: 'Spot Gold / Euro',
    XAUGBP: 'Spot Gold / British Pound',
    XPTUSD: 'Spot Platinum / US Dollar',
    USDJPY: 'US Dollar / Japanese Yen',
    USDCHF: 'US Dollar / Swiss Franc',
    USDCAD: 'US Dollar / Canadian Dollar',
    AUDUSD: 'Australian Dollar / US Dollar',
    NZDUSD: 'New Zealand Dollar / US Dollar',
    USDHKD: 'US Dollar / Hong Kong Dollar',
    EURGBP: 'Euro / British Pound',
    EURJPY: 'Euro / Japanese Yen',
    GBPJPY: 'British Pound / Japanese Yen',
    EURCHF: 'Euro / Swiss Franc',
    AUDJPY: 'Australian Dollar / Japanese Yen',
    EURAUD: 'Euro / Australian Dollar',
    EURCAD: 'Euro / Canadian Dollar',
    EURNZD: 'Euro / New Zealand Dollar',
    GBPAUD: 'British Pound / Australian Dollar',
    GBPCAD: 'British Pound / Canadian Dollar',
    GBPCHF: 'British Pound / Swiss Franc',
    GBPNZD: 'British Pound / New Zealand Dollar',
    AUDCAD: 'Australian Dollar / Canadian Dollar',
    AUDCHF: 'Australian Dollar / Swiss Franc',
    AUDNZD: 'Australian Dollar / New Zealand Dollar',
    CADCHF: 'Canadian Dollar / Swiss Franc',
    CADJPY: 'Canadian Dollar / Japanese Yen',
    CHFJPY: 'Swiss Franc / Japanese Yen',
    NZDCAD: 'New Zealand Dollar / Canadian Dollar',
    NZDCHF: 'New Zealand Dollar / Swiss Franc',
    NZDJPY: 'New Zealand Dollar / Japanese Yen',
    USDSGD: 'US Dollar / Singapore Dollar',
    USDCNH: 'US Dollar / Offshore Chinese Yuan',
    USDMXN: 'US Dollar / Mexican Peso',
    USDNOK: 'US Dollar / Norwegian Krone',
    USDSEK: 'US Dollar / Swedish Krona',
    USDZAR: 'US Dollar / South African Rand',
    USDTRY: 'US Dollar / Turkish Lira',
    USDPLN: 'US Dollar / Polish Zloty',
    EURNOK: 'Euro / Norwegian Krone',
    EURSEK: 'Euro / Swedish Krona',
    EURPLN: 'Euro / Polish Zloty',
    SGDJPY: 'Singapore Dollar / Japanese Yen',
    ZARJPY: 'South African Rand / Japanese Yen',
    UKOIL: 'Brent Crude Oil',
    COPPER: 'High Grade Copper (HG)',
    SOYBEAN: 'Soybeans Futures (CBOT)',
    COFFEE: 'Arabica Coffee Futures',
    COCOA: 'Cocoa Futures (ICE)',
    SOLUSD: 'Solana / US Dollar',
    XRPUSD: 'Ripple (XRP) / US Dollar',
    BNBUSD: 'BNB / US Dollar',
    ADAUSD: 'Cardano (ADA) / US Dollar',
    DOGEUSD: 'Dogecoin / US Dollar',
    AVAXUSD: 'Avalanche / US Dollar',
    LINKUSD: 'Chainlink / US Dollar',
    DOTUSD: 'Polkadot / US Dollar',
    LTCUSD: 'Litecoin / US Dollar',
    BCHUSD: 'Bitcoin Cash / US Dollar',
    UNIUSD: 'Uniswap / US Dollar',
    AAVEUSD: 'Aave / US Dollar',
    BATUSD: 'Basic Attention Token / US Dollar',
    COMPUSD: 'Compound / US Dollar',
    CRVUSD: 'Curve DAO / US Dollar',
    KSMUSD: 'Kusama / US Dollar',
    LRCUSD: 'Loopring / US Dollar',
    MANAUSD: 'Decentraland / US Dollar',
    MKRUSD: 'Maker / US Dollar',
    SANDUSD: 'The Sandbox / US Dollar',
    SUSHIUSD: 'SushiSwap / US Dollar',
    XLMUSD: 'Stellar Lumens / US Dollar',
    XTZUSD: 'Tezos / US Dollar',
    BTCJPY: 'Bitcoin / Japanese Yen',
    ETHJPY: 'Ethereum / Japanese Yen',
    XRPJPY: 'Ripple (XRP) / Japanese Yen',
    BCHJPY: 'Bitcoin Cash / Japanese Yen',
    LTCJPY: 'Litecoin / Japanese Yen',
    SP500: 'S&P 500 Index (US500)',
    DAX40: 'DAX 40 Index (Germany)',
    FT100: 'FTSE 100 Index (UK)',
    VIX: 'CBOE Volatility Index (VIX)',
    CAC40: 'France 40 Index (CAC 40)',
    CHINA50: 'FTSE China A50 Index (CHINA50)',
    EUSTX50: 'Euro Stoxx 50 Index (EUSTX50)',
    HSI: 'Hang Seng Index (Hong Kong)',
    NK225: 'Nikkei 225 Index (Japan)',
    SPI200: 'ASX SPI 200 Index (Australia)',
    USDINDEX: 'US Dollar Index (DXY)',
  },
  es: {
    XAUAUD: 'Oro Spot / Dólar Australiano',
    XAUEUR: 'Oro Spot / Euro',
    XAUGBP: 'Oro Spot / Libra Esterlina',
    XPTUSD: 'Platino Spot / Dólar USA',
    USDJPY: 'Dólar USA / Yen Japonés',
    USDCHF: 'Dólar USA / Franco Suizo',
    USDCAD: 'Dólar USA / Dólar Canadiense',
    AUDUSD: 'Dólar Australiano / Dólar USA',
    NZDUSD: 'Dólar Neozelandés / Dólar USA',
    USDHKD: 'Dólar USA / Dólar de Hong Kong',
    EURGBP: 'Euro / Libra Esterlina',
    EURJPY: 'Euro / Yen Japonés',
    GBPJPY: 'Libra / Yen Japonés',
    EURCHF: 'Euro / Franco Suizo',
    AUDJPY: 'Dólar Australiano / Yen Japonés',
    EURAUD: 'Euro / Dólar Australiano',
    EURCAD: 'Euro / Dólar Canadiense',
    EURNZD: 'Euro / Dólar Neozelandés',
    GBPAUD: 'Libra / Dólar Australiano',
    GBPCAD: 'Libra / Dólar Canadiense',
    GBPCHF: 'Libra / Franco Suizo',
    GBPNZD: 'Libra / Dólar Neozelandés',
    AUDCAD: 'Dólar Australiano / Dólar Canadiense',
    AUDCHF: 'Dólar Australiano / Franco Suizo',
    AUDNZD: 'Dólar Australiano / Dólar Neozelandés',
    CADCHF: 'Dólar Canadiense / Franco Suizo',
    CADJPY: 'Dólar Canadiense / Yen Japonés',
    CHFJPY: 'Franco Suizo / Yen Japonés',
    NZDCAD: 'Dólar Neozelandés / Dólar Canadiense',
    NZDCHF: 'Dólar Neozelandés / Franco Suizo',
    NZDJPY: 'Dólar Neozelandés / Yen Japonés',
    USDSGD: 'Dólar USA / Dólar de Singapur',
    USDCNH: 'Dólar USA / Yuan Offshore',
    USDMXN: 'Dólar USA / Peso Mexicano',
    USDNOK: 'Dólar USA / Corona Noruega',
    USDSEK: 'Dólar USA / Corona Sueca',
    USDZAR: 'Dólar USA / Rand Sudafricano',
    USDTRY: 'Dólar USA / Lira Turca',
    USDPLN: 'Dólar USA / Zloty Polaco',
    EURNOK: 'Euro / Corona Noruega',
    EURSEK: 'Euro / Corona Sueca',
    EURPLN: 'Euro / Zloty Polaco',
    SGDJPY: 'Dólar de Singapur / Yen Japonés',
    ZARJPY: 'Rand Sudafricano / Yen Japonés',
    UKOIL: 'Petróleo Brent Crude',
    COPPER: 'Cobre High Grade (HG)',
    SOYBEAN: 'Soja Futuro (CBOT)',
    COFFEE: 'Café Arábica Futuro',
    COCOA: 'Cacao Futuro (ICE)',
    SOLUSD: 'Solana / Dólar USA',
    XRPUSD: 'Ripple (XRP) / Dólar USA',
    BNBUSD: 'BNB / Dólar USA',
    ADAUSD: 'Cardano (ADA) / Dólar USA',
    DOGEUSD: 'Dogecoin / Dólar USA',
    AVAXUSD: 'Avalanche / Dólar USA',
    LINKUSD: 'Chainlink / Dólar USA',
    DOTUSD: 'Polkadot / Dólar USA',
    LTCUSD: 'Litecoin / Dólar USA',
    BCHUSD: 'Bitcoin Cash / Dólar USA',
    UNIUSD: 'Uniswap / Dólar USA',
    AAVEUSD: 'Aave / Dólar USA',
    BATUSD: 'Basic Attention Token / Dólar USA',
    COMPUSD: 'Compound / Dólar USA',
    CRVUSD: 'Curve DAO / Dólar USA',
    KSMUSD: 'Kusama / Dólar USA',
    LRCUSD: 'Loopring / Dólar USA',
    MANAUSD: 'Decentraland / Dólar USA',
    MKRUSD: 'Maker / Dólar USA',
    SANDUSD: 'The Sandbox / Dólar USA',
    SUSHIUSD: 'SushiSwap / Dólar USA',
    XLMUSD: 'Stellar Lumens / Dólar USA',
    XTZUSD: 'Tezos / Dólar USA',
    BTCJPY: 'Bitcoin / Yen Japonés',
    ETHJPY: 'Ethereum / Yen Japonés',
    XRPJPY: 'Ripple (XRP) / Yen Japonés',
    BCHJPY: 'Bitcoin Cash / Yen Japonés',
    LTCJPY: 'Litecoin / Yen Japonés',
    SP500: 'Índice S&P 500 (US500)',
    DAX40: 'Índice DAX 40 (Alemania)',
    FT100: 'Índice FTSE 100 (Reino Unido)',
    VIX: 'Índice de Volatilidad CBOE (VIX)',
    CAC40: 'Índice France 40 (CAC 40)',
    CHINA50: 'Índice FTSE China A50 (CHINA50)',
    EUSTX50: 'Índice Euro Stoxx 50 (EUSTX50)',
    HSI: 'Índice Hang Seng (Hong Kong)',
    NK225: 'Índice Nikkei 225 (Japón)',
    SPI200: 'Índice ASX SPI 200 (Australia)',
    USDINDEX: 'Índice Dólar USA (DXY)',
  },
};

const DEFAULT_SESSION_NOTES: Record<
  Exclude<AppLanguage, 'it'>,
  Record<string, string>
> = {
  en: {
    Londra: 'European liquidity window',
    'New York': 'High-liquidity US overlap',
    Asia: 'Asia-Pacific market session',
  },
  es: {
    Londra: 'Ventana de liquidez europea',
    'New York': 'Solapamiento de alta liquidez en EE. UU.',
    Asia: 'Sesión de mercado Asia-Pacífico',
  },
};

export function localizeAsset(
  asset: MarketAsset,
  lang: AppLanguage
): MarketAsset {
  if (lang === 'it') return asset;
  const loc = ASSET_TRANSLATIONS[lang][asset.symbol];
  const dynamicLoc = localizeDynamicAssetDetails(asset, lang);
  if (!loc) {
    return {
      ...asset,
      name: EXTRA_ASSET_NAMES[lang][asset.symbol] ?? asset.name,
      sessions: asset.sessions.map((s) => ({
        ...s,
        volatilityNote: DEFAULT_SESSION_NOTES[lang][s.name] ?? s.volatilityNote,
      })),
      ...dynamicLoc,
    };
  }
  return {
    ...asset,
    name: loc.name,
    educationalNote: dynamicLoc.educationalNote,
    sessions: asset.sessions.map((s) => ({
      ...s,
      volatilityNote: loc.sessions[s.name] ?? s.volatilityNote,
    })),
    conditions: dynamicLoc.conditions,
  };
}

const DEFAULT_PARTNER_TRANSLATIONS: Record<
  Exclude<AppLanguage, 'it'>,
  Record<
    string,
    Pick<
      PartnerBroker,
      | 'categoryTitle'
      | 'name'
      | 'minDepositLabel'
      | 'regulationNote'
      | 'highlights'
      | 'ctaLabel'
    >
  >
> = {
  en: {
    'partner-fpmarkets': {
      categoryTitle: 'Official Bot Broker · Forex, Gold (XAUUSD) & CFD',
      name: 'PU Prime — Forex & CFD Broker (MT5 & MT4)',
      minDepositLabel: 'No min. deposit required by site (Bot locked)',
      regulationNote: 'Official affiliate partner broker · affid MTQ3MTI3NA==',
      highlights: [
        'Fast execution across Gold (XAUUSD), Forex, Indices, Commodities, and Shares',
        'Full MetaTrader 5, Expert Advisor (.mq5), and 0.01 micro-lot support',
        'Register via official PU Prime affiliate link to reserve priority access (MT5 Bot download temporarily locked)',
      ],
      ctaLabel: 'Open PU Prime Account (Affiliate Link)',
    },
  },
  es: {
    'partner-fpmarkets': {
      categoryTitle: 'Bróker Oficial del Bot · Forex, Oro (XAUUSD) y CFD',
      name: 'PU Prime — Bróker Forex y CFD (MT5 y MT4)',
      minDepositLabel: 'Sin depósito mínimo exigido (Bot bloqueado)',
      regulationNote: 'Bróker afiliado oficial · affid MTQ3MTI3NA==',
      highlights: [
        'Ejecución rápida en Oro (XAUUSD), Forex, Índices, Materias Primas y Acciones',
        'Totalmente compatible con MetaTrader 5, Expert Advisor (.mq5) y micro-lotes desde 0.01',
        'Regístrate mediante el enlace afiliado oficial de PU Prime para la lista prioritaria (descarga del Bot bloqueada temporalmente)',
      ],
      ctaLabel: 'Abrir cuenta en PU Prime (Enlace Afiliado)',
    },
  },
};

export function localizePartner(
  partner: PartnerBroker,
  lang: AppLanguage
): PartnerBroker {
  if (lang === 'it') return partner;
  const def = DEFAULT_PARTNER_BROKERS.find((d) => d.id === partner.id);
  const tr = DEFAULT_PARTNER_TRANSLATIONS[lang][partner.id];
  if (!def || !tr) return partner;

  // Preserve owner customizations made in Admin panel, only translating untouched defaults
  return {
    ...partner,
    categoryTitle:
      partner.categoryTitle === def.categoryTitle
        ? tr.categoryTitle
        : partner.categoryTitle,
    name: partner.name === def.name ? tr.name : partner.name,
    minDepositLabel:
      partner.minDepositLabel === def.minDepositLabel
        ? tr.minDepositLabel
        : partner.minDepositLabel,
    regulationNote:
      partner.regulationNote === def.regulationNote
        ? tr.regulationNote
        : partner.regulationNote,
    highlights:
      JSON.stringify(partner.highlights) === JSON.stringify(def.highlights)
        ? tr.highlights
        : partner.highlights,
    ctaLabel:
      partner.ctaLabel === def.ctaLabel ? tr.ctaLabel : partner.ctaLabel,
  };
}

const ACADEMY_TRANSLATIONS: Record<
  Exclude<AppLanguage, 'it'>,
  AcademyModule[]
> = {
  en: [
    {
      id: 'oro-forex',
      title: 'How to Analyze Gold & Forex',
      category: 'Multi-Market Analysis',
      duration: '12 min',
      summary:
        'Top-down reading from Daily to H1, US Dollar (DXY) correlation, and selecting London/New York liquidity windows.',
      diagramType: 'oro-forex',
      keyPoints: [
        'Always identify the Daily/4H structure first so you do not analyze against the dominant trend.',
        'On XAUUSD and EURUSD most clean directional moves unfold between 09:00 and 18:00 CET.',
        'Combine prior static levels (weekly highs/lows) with dynamic EMA 20 and EMA 50.',
        'Avoid doubling exposure on strongly correlated assets (e.g., Long EURUSD and Long XAUUSD simultaneously without splitting risk).',
      ],
      practicalExample:
        'If Gold breaks above weekly resistance on the 4H chart with above-average volume during the London session, the first pullback to the former resistance on H1 offers the cleanest observation zone.',
    },
    {
      id: 'piccoli-capitali',
      title: 'Risk Management on Small Capital',
      category: 'Risk Management',
      duration: '10 min',
      summary:
        'How to preserve accounts from €10 to €100 using micro-lots, fixed percentage risk, and positive mathematical expectancy.',
      diagramType: 'piccoli-capitali',
      keyPoints: [
        'With modest balances (e.g., €50–€100), risking 10% or 20% leads mathematically to ruin within a few consecutive losses.',
        'Cap risk per simulation between 1% and 2% and verify the broker supports micro-lots (0.01) or fractional units.',
        'Focus on Risk/Reward ratio (R:R >= 1:2) rather than the absolute Euro amount of a single trade.',
        'The initial educational goal on small capital is validating statistical discipline across 50 trades, not forcing unrealistic returns.',
      ],
      practicalExample:
        'On a €50 educational balance with 2% risk (€1 max risk), a 5-loss streak still leaves 90.4% of your study capital intact to continue practicing.',
    },
    {
      id: 'falsi-breakout',
      title: 'Spotting False Breakouts',
      category: 'Price Action',
      duration: '14 min',
      summary:
        'Distinguishing genuine volume-backed breakouts from liquidity sweeps above obvious highs and lows.',
      diagramType: 'falsi-breakout',
      keyPoints: [
        'A valid breakout closes with a full candle body beyond the key level accompanied by volume expansion (>= 1.3x average).',
        'A long wick piercing the level and snapping quickly back inside the range often signals absorption or stop-hunting.',
        'Waiting for the reference candle close (1H or 4H) drastically reduces emotional entries on erratic spikes.',
        'Technical invalidation must sit where the structural thesis stops making sense, never at a random distance.',
      ],
      practicalExample:
        'If BTCUSD spikes above 97800 for 3 minutes yet closes the H1 candle back at 97350 with RSI divergence, the scenario signals level rejection rather than continuation.',
    },
    {
      id: 'ict-liquidity-fvg',
      title: 'ICT Liquidity Sweeps & Fair Value Gaps (FVG)',
      category: 'Price Action & ICT',
      duration: '16 min',
      summary:
        'Mapping market stop-loss pools (Buy-Side and Sell-Side Liquidity) and identifying price imbalances for high-probability entries.',
      diagramType: 'ict-fvg',
      keyPoints: [
        'Markets continuously hunt liquidity: previous day highs/lows and session extremes act as liquidity magnets.',
        'A sweep occurs when price pierces a key high/low with a wick, captures stops, and reverses with displacement.',
        'A Fair Value Gap (FVG) is a 3-candle imbalance where candle 1 and candle 3 leave an un-traded gap in candle 2.',
        'Retesting the 50% midpoint of the FVG (Consequent Encroachment) provides tight invalidation and asymmetric R:R (>= 1:3).',
      ],
      practicalExample:
        'EURUSD sweeps the Asian high at 1.0880 at 09:15 CET, then closes M15 down at 1.0855 leaving an FVG between 1.0868 and 1.0875. Retest at 1.0870 with stop above 1.0885 targets 1.0825 with 1:3 R:R.',
    },
    {
      id: 'sessioni-timing',
      title: 'Trading Sessions & Precision Timing',
      category: 'Sessions & Timing',
      duration: '12 min',
      summary:
        'Mastering institutional liquidity injection windows: London Killzone, New York Overlap, and macroeconomic release management.',
      diagramType: 'sessioni-timing',
      keyPoints: [
        '65% of daily FX and commodities volume happens during the London/New York overlap (14:30 – 17:30 CET).',
        'Asian Session (01:00 – 08:00 CET): consolidation and accumulation; its extremes frequently get swept by London.',
        'London Open Killzone (08:00 – 10:30 CET): directional expansion or initial deceptive impulse (Judas Swing) before reversal.',
        'Stay cautious ahead of CPI, NFP, and central bank interest rate decisions due to spread widening and slippage.',
      ],
      practicalExample:
        'Avoid opening positions on XAUUSD at 13:30 CET during the European midday lull; wait for US futures open at 14:30 for real liquidity and tight spreads.',
    },
    {
      id: 'multi-timeframe',
      title: 'Multi-Timeframe Top-Down Methodology',
      category: 'Multi-Market Analysis',
      duration: '15 min',
      summary:
        'Connecting the Daily/4H macro trend to the 1H structure and down to the 15m entry trigger without getting lost in noise.',
      diagramType: 'multi-timeframe',
      keyPoints: [
        'Higher Timeframe (Daily/4H): defines dominant trend direction, key support/resistance zones, and market bias.',
        'Intermediate Timeframe (1H): shows market structure (higher highs/lows) and alignment with dynamic EMA 20 & 50.',
        'Execution Timeframe (15m): used strictly for timing the entry trigger with narrow technical invalidation.',
        'Golden rule: never execute a 15m signal that directly contradicts an unconfirmed Daily key level.',
      ],
      practicalExample:
        'If the NASDAQ Daily is strongly bullish above EMA 50 and 1H pulls back to support, look only for bullish confirmation on 15m, ignoring minor counter-trend noise.',
    },
    {
      id: 'piano-disciplinato',
      title: 'Building a Disciplined Trading Plan',
      category: 'Psychology & Method',
      duration: '11 min',
      summary:
        'Turning discretionary chart reading into written, repeatable, measurable rules before looking at any chart.',
      diagramType: 'piano-disciplinato',
      keyPoints: [
        'Define in advance the maximum number of scenarios reviewed per day (e.g., max 2) and a daily loss cap.',
        'Always run an objective checklist before validating an observation zone: if confluences are missing, stay flat.',
        'Log every simulation in a journal noting the technical reason, planned R:R, outcome, and any emotional slips.',
        'Evaluate results over sample blocks of at least 30–50 trades: a single outcome is noise, the distribution is signal.',
      ],
      practicalExample:
        'Before the New York open, spend 15 minutes in the Technical Scanner, pick at most 2 assets with at least 4/5 confluences, and set alerts on key levels.',
    },
  ],
  es: [
    {
      id: 'oro-forex',
      title: 'Cómo analizar Oro y Forex',
      category: 'Análisis Multi-Mercado',
      duration: '12 min',
      summary:
        'Lectura top-down de Daily a H1, correlación con el Dólar USA (DXY) y selección de ventanas de liquidez Londres/Nueva York.',
      diagramType: 'oro-forex',
      keyPoints: [
        'Identifica siempre primero la estructura Daily/4H para no analizar contra la tendencia dominante.',
        'En XAUUSD y EURUSD la mayoría de movimientos limpios ocurren entre las 09:00 y 18:00 CET.',
        'Combina niveles estáticos previos (máximos/mínimos semanales) con EMA 20 y EMA 50 dinámicas.',
        'Evita duplicar exposición en activos muy correlacionados (ej. Largo EURUSD y Largo XAUUSD al mismo tiempo sin dividir el riesgo).',
      ],
      practicalExample:
        'Si en gráfico 4H el Oro rompe una resistencia semanal con volumen sobre la media durante la sesión de Londres, el primer retroceso a la antigua resistencia en H1 ofrece la zona más limpia.',
    },
    {
      id: 'piccoli-capitali',
      title: 'Gestión del riesgo en capitales pequeños',
      category: 'Gestión de Riesgo',
      duration: '10 min',
      summary:
        'Cómo preservar cuentas de 10 € a 100 € usando micro-lotes, riesgo porcentual fijo y esperanza matemática positiva.',
      diagramType: 'piccoli-capitali',
      keyPoints: [
        'Con capitales modestos (ej. 50 €–100 €), arriesgar el 10% o 20% lleva matemáticamente a la pérdida total tras pocas rachas negativas.',
        'Fija un riesgo máximo por simulación entre 1% y 2% y verifica que el bróker soporte micro-lotes (0.01) o unidades fraccionadas.',
        'Enfócate en la relación Riesgo/Beneficio (R:R >= 1:2) en lugar del valor absoluto en euros de una operación aislada.',
        'El objetivo formativo inicial en capitales pequeños es validar la disciplina estadística en 50 operaciones, no forzar retornos irreales.',
      ],
      practicalExample:
        'En un capital didáctico de 50 € con riesgo del 2% (1 € de riesgo máximo), una racha de 5 stops seguidos deja aún el 90.4% del capital intacto para seguir practicando.',
    },
    {
      id: 'falsi-breakout',
      title: 'Reconocer los falsos breakouts',
      category: 'Acción del Precio',
      duration: '14 min',
      summary:
        'Distinguir rupturas respaldadas por volumen de barridos de liquidez sobre máximos y mínimos evidentes.',
      diagramType: 'falsi-breakout',
      keyPoints: [
        'Una ruptura real cierra con cuerpo completo más allá del nivel clave y muestra expansión de volumen (>= 1.3x media).',
        'Una mecha larga que perfora el nivel y regresa rápido al rango suele indicar absorción o caza de stops.',
        'Esperar al cierre de la vela de referencia (1H o 4H) reduce drásticamente entradas emocionales en picos erráticos.',
        'La invalidación técnica debe situarse donde la tesis estructural deja de tener sentido, nunca a una distancia arbitraria.',
      ],
      practicalExample:
        'Si BTCUSD supera 97800 durante 3 minutos pero cierra la vela H1 en 97350 con divergencia en RSI, el escenario indica rechazo del nivel en vez de continuación.',
    },
    {
      id: 'ict-liquidity-fvg',
      title: 'ICT Liquidity Sweeps y Fair Value Gaps (FVG)',
      category: 'Acción del Precio e ICT',
      duration: '16 min',
      summary:
        'Mapear dónde se concentran los stop-loss de mercado (Buy-Side y Sell-Side Liquidity) e identificar desequilibrios de precio.',
      diagramType: 'ict-fvg',
      keyPoints: [
        'Los mercados buscan liquidez continua: los máximos y mínimos de la sesión previa actúan como imanes.',
        'Un barrido (sweep) ocurre cuando el precio supera un máximo clave con una mecha y se desplaza rápidamente en dirección contraria.',
        'Un Fair Value Gap (FVG) es un desequilibrio de 3 velas donde la vela 1 y la 3 dejan un vacío sin negociar en la vela 2.',
        'El retesteo del 50% del FVG ofrece entradas con invalidación mínima y ratio R:R asimétrico (>= 1:3).',
      ],
      practicalExample:
        'EURUSD supera el máximo asiático en 1.0880 a las 09:15 CET, y luego cierra M15 en 1.0855 dejando un FVG entre 1.0868 y 1.0875. Retesteo en 1.0870 con stop en 1.0885 busca 1.0825 con R:R 1:3.',
    },
    {
      id: 'sessioni-timing',
      title: 'Sesiones Operativas y Timing de Precisión',
      category: 'Sesiones y Horarios',
      duration: '12 min',
      summary:
        'Comprender las ventanas donde los grandes operadores inyectan liquidez: Killzone de Londres, solapamiento de Nueva York y datos macro.',
      diagramType: 'sessioni-timing',
      keyPoints: [
        'El 65% del volumen diario en Forex y Materias Primas se concentra en el solapamiento Londres/Nueva York (14:30 – 17:30 CET).',
        'Sesión Asiática (01:00 – 08:00 CET): consolidación y rango estrecho; sus extremos suelen ser el objetivo de Londres.',
        'London Open Killzone (08:00 – 10:30 CET): expansión direccional o impulso engañoso (Judas Swing) antes del giro real.',
        'Cuidado con publicaciones de IPC, Nóminas no Agrícolas (NFP) y tipos de interés por ensanchamiento de spreads.',
      ],
      practicalExample:
        'Evita abrir posiciones en XAUUSD a las 13:30 CET durante la pausa europea; espera la apertura de futuros de EE.UU. a las 14:30 para liquidez real y spreads ajustados.',
    },
    {
      id: 'multi-timeframe',
      title: 'Metodología Multi-Timeframe (Top-Down)',
      category: 'Análisis Multi-Mercado',
      duration: '15 min',
      summary:
        'Conectar la visión macro Daily/4H con la estructura intermedia 1H hasta el gatillo de ejecución 15m sin perderse en el ruido.',
      diagramType: 'multi-timeframe',
      keyPoints: [
        'Timeframe Superior (Daily/4H): define la tendencia dominante, niveles clave y sesgo directivo.',
        'Timeframe Intermedio (1H): muestra la estructura de mercado (máximos y mínimos crecientes) y alineación con EMA 20 y 50.',
        'Timeframe Operativo (15m): usado exclusivamente para temporizar la entrada con invalidación técnica estrecha.',
        'Regla de oro: nunca tomes una señal en 15m que contradiga frontalmente un soporte o resistencia Daily no superado.',
      ],
      practicalExample:
        'Si el NASDAQ Daily está fuertemente alcista sobre EMA 50 y 1H corrige a soporte, busca solo confirmaciones alcistas en 15m, descartando el ruido bajista menor.',
    },
    {
      id: 'piano-disciplinato',
      title: 'Construir un plan de trading disciplinado',
      category: 'Psicología y Método',
      duration: '11 min',
      summary:
        'Transformar la lectura discrecional en reglas escritas, replicables y medibles antes de observar cualquier gráfico.',
      diagramType: 'piano-disciplinato',
      keyPoints: [
        'Define por adelantado el máximo número de escenarios diarios (ej. máx. 2) y un límite de pérdida diaria.',
        'Utiliza siempre una checklist objetiva antes de validar una zona de observación: si faltan confluencias, quédate fuera.',
        'Registra cada simulación en un diario indicando motivo técnico, R:R previsto, resultado y posibles errores emocionales.',
        'Evalúa resultados en bloques estadísticos de al menos 30–50 operaciones: un resultado aislado es ruido, la distribución es señal.',
      ],
      practicalExample:
        'Antes de la apertura de Nueva York dedica 15 minutos al Escáner Técnico, selecciona máximo 2 activos con al menos 4/5 confluencias y programa alertas en niveles clave.',
    },
  ],
};

export function getLocalizedAcademyModules(
  lang: AppLanguage
): AcademyModule[] {
  if (lang === 'it') return ACADEMY_MODULES;
  return ACADEMY_TRANSLATIONS[lang];
}

const CHECKLIST_TRANSLATIONS: Record<
  Exclude<AppLanguage, 'it'>,
  ChecklistItem[]
> = {
  en: [
    {
      id: 'chk-1',
      label: 'Multi-timeframe context verified',
      description: '15m/1H reading aligns with the 4H or Daily structure.',
    },
    {
      id: 'chk-2',
      label: 'At least 4 objective technical confluences',
      description:
        'Static level, moving average, RSI momentum, and session window align.',
    },
    {
      id: 'chk-3',
      label: 'Clear technical invalidation on chart',
      description:
        'Stop Loss level is anchored to chart structure, not an arbitrary currency amount.',
    },
    {
      id: 'chk-4',
      label: 'Theoretical R:R ratio >= 1:2.0',
      description:
        'Technical distance to target justifies the calculated risk exposure.',
    },
    {
      id: 'chk-5',
      label: 'Position sizing calculated (1% – 2% max)',
      description:
        'Lots or units computed via the R:R Calculator before any evaluation.',
    },
    {
      id: 'chk-6',
      label: 'No imminent high-impact macro event',
      description:
        'Economic calendar checked (CPI, central bank rates, NFP).',
    },
  ],
  es: [
    {
      id: 'chk-1',
      label: 'Contexto multi-temporalidad verificado',
      description:
        'La lectura en 15m/1H es coherente con la estructura en 4H o Daily.',
    },
    {
      id: 'chk-2',
      label: 'Al menos 4 confluencias técnicas objetivas',
      description:
        'Nivel estático, media móvil, momentum RSI y sesión están alineados.',
    },
    {
      id: 'chk-3',
      label: 'Invalidación técnica clara en el gráfico',
      description:
        'El Stop Loss está anclado a la estructura técnica, no a un importe arbitrario.',
    },
    {
      id: 'chk-4',
      label: 'Relación R:R teórica >= 1:2.0',
      description:
        'El potencial técnico hacia el objetivo justifica la exposición al riesgo calculada.',
    },
    {
      id: 'chk-5',
      label: 'Tamaño de posición calculado (1% – 2% máx.)',
      description:
        'Lotes o unidades calculados con la Calculadora R:R antes de evaluar.',
    },
    {
      id: 'chk-6',
      label: 'Sin eventos macro de alto impacto inminentes',
      description:
        'Calendario económico revisado (IPC, tipos de bancos centrales, NFP).',
    },
  ],
};

export function getLocalizedChecklist(lang: AppLanguage): ChecklistItem[] {
  if (lang === 'it') return PRE_TRADE_CHECKLIST;
  return CHECKLIST_TRANSLATIONS[lang];
}

const LEGAL_TRANSLATIONS: Record<
  Exclude<AppLanguage, 'it'>,
  LegalDocument[]
> = {
  en: [
    {
      id: 'termini',
      title: 'Terms of Service',
      updatedAt: 'December 2026',
      paragraphs: [
        'APM Trading Lab is a web platform strictly dedicated to education, information, and multi-market technical analysis study. Access to and use of its tools (interactive charts, technical scanner, sizing calculators, statistical simulator, and training modules) are permitted solely for personal educational purposes.',
        'The platform is not a financial intermediary, is not registered as an independent financial advisor, does not accept trading orders, does not hold user funds or wallets, and does not offer asset management or automated copy-trading services.',
        'Real Market Data, Demo Money Policy: the platform exclusively uses real-time market data and quotes from TradingView (and, when connected by the operator, from the FP Trading MT5 bridge), displaying source and update timestamp. Whenever the live TradingView feed is temporarily unreachable, automated bots pause rather than trading on static prices. All demo accounts, backtests, and study workspaces use virtual paper funds only, with zero profit promises.',
        'The user acknowledges that any independent decision taken through regulated external intermediaries remains solely their own responsibility.',
      ],
    },
    {
      id: 'privacy',
      title: 'Privacy Policy (GDPR)',
      updatedAt: 'December 2026',
      paragraphs: [
        'Data Controller: APM Trading Lab is operated by Alexandru P. Minea. For privacy inquiries or GDPR data requests, contact our support team at support@apmtradinglab.com.',
        'APM Trading Lab follows a privacy-first approach: the platform can be browsed without mandatory registration and never collects banking details, identity documents, or personal trading account information.',
        'Users who optionally choose to register via Google Account (Firebase Authentication) can store their display name, educational level, personal strategy sheets, and pre-operation checklist in their private Cloud Firestore space, with strict contact isolation (email visible only to the account owner).',
        'When signed out, or as a local cache, user preferences (initial educational gate acceptance, language choice, saved strategies, and local settings) remain stored in the browser (localStorage).',
        'If the user optionally enables the external official TradingView widget in the Charts section, that component loads directly from the third-party provider subject to their respective privacy policy.',
      ],
    },
    {
      id: 'rischi',
      title: 'Risk Disclosure',
      updatedAt: 'December 2026',
      paragraphs: [
        'Risk Warning: trading Contracts for Difference (CFDs), Currencies (Forex), Precious Metals, Commodities, Equities, and Cryptocurrencies involves a very high level of risk and may not be suitable for all investors.',
        'Leverage amplifies both potential gains and potential losses, up to the total loss of capital deposited with external third-party brokers. Past performance or statistical simulations over trade sequences are not indicative of and do not guarantee future results.',
        'Nothing on APM Trading Lab should be construed as buy/sell advice, public investment solicitation, or a promise of guaranteed returns. Before trading real capital, we recommend proper training, practicing on demo accounts, and consulting a licensed independent financial advisor if needed.',
      ],
    },
    {
      id: 'affiliazioni',
      title: 'Affiliate Transparency',
      updatedAt: 'December 2026',
      paragraphs: [
        'APM Trading Lab may receive introducing broker (IB) affiliate compensation from PU Prime when users open an account through our link. Under our IB agreement, a markup of up to 2 pips may apply on spreads.',
        'Clients introduced through this link contract with PU Prime LLC, a company registered in St. Vincent and the Grenadines, registration no. 271 LLC 2020.',
        'PU Prime LLC is not authorised by CONSOB or by an EU financial regulator. APM Trading Lab is not a broker, does not hold client funds and does not provide financial advice or portfolio management.',
        'Forex and CFD trading involves high risk and may not be suitable for all investors. You may lose your invested capital.',
      ],
    },
  ],
  es: [
    {
      id: 'termini',
      title: 'Términos de Servicio',
      updatedAt: 'Diciembre 2026',
      paragraphs: [
        'APM Trading Lab es una plataforma web de carácter exclusivamente educativo, informativo y de estudio del análisis técnico multi-mercado. El acceso y uso de sus herramientas (gráficos interactivos, escáner técnico, calculadoras de tamaño, simulador estadístico y módulos formativos) se autorizan únicamente con fines didácticos personales.',
        'La plataforma no constituye un intermediario financiero, no está inscrita como asesora financiera independiente, no recibe órdenes de negociación, no custodia fondos ni monederos de usuarios y no presta servicios de gestión patrimonial o copy-trading automático.',
        'Principio Datos Reales, Dinero Ficticio en Demo: la plataforma utiliza exclusivamente datos y precios reales en tiempo real de TradingView (y del puente MT5 de FP Trading cuando está conectado), mostrando fuente y hora de actualización. Si el feed real no está disponible temporalmente, los bots pausan las operaciones en lugar de usar precios estáticos. Todas las cuentas demo y backtests operan únicamente con fondos virtuales sin promesas de rentabilidad.',
        'El usuario reconoce que cualquier decisión autónoma adoptada en intermediarios externos regulados recae bajo su exclusiva responsabilidad.',
      ],
    },
    {
      id: 'privacy',
      title: 'Política de Privacidad (RGPD)',
      updatedAt: 'Diciembre 2026',
      paragraphs: [
        'Responsable del Tratamiento: APM Trading Lab es gestionado por Alexandru P. Minea. Para consultas o derechos RGPD escribe a nuestro soporte en support@apmtradinglab.com.',
        'APM Trading Lab adopta un enfoque privacy-first: la plataforma puede consultarse sin registro obligatorio y nunca recopila datos bancarios, documentos de identidad ni información de cuentas de trading personales.',
        'Los usuarios que elijan opcionalmente registrarse con una cuenta Google (Firebase Authentication) pueden guardar en su espacio privado en Cloud Firestore su nombre visible, nivel formativo, fichas de estrategia personales y checklist pre-operación, con aislamiento estricto de datos de contacto (correo visible solo para el titular).',
        'Sin sesión iniciada, o como caché local, las preferencias del usuario (aceptación del aviso educativo inicial, idioma seleccionado, estrategias guardadas y ajustes locales) permanecen almacenadas en el navegador (localStorage).',
        'Si el usuario activa opcionalmente el widget externo oficial de TradingView en la sección Gráficos, la carga de dicho componente se realiza directamente desde los servidores del proveedor tercero sujeto a su propia política de privacidad.',
      ],
    },
    {
      id: 'rischi',
      title: 'Aviso de Riesgos',
      updatedAt: 'Diciembre 2026',
      paragraphs: [
        'Aviso de riesgos: operar con Contratos por Diferencia (CFD), Divisas (Forex), Metales Preciosos, Materias Primas, Acciones y Criptomonedas conlleva un nivel muy elevado de riesgo y puede no ser adecuado para todos los inversores.',
        'El uso de apalancamiento amplifica tanto las posibles ganancias como las posibles pérdidas, hasta la pérdida íntegra del capital depositado en intermediarios externos. Los rendimientos pasados o simulaciones estadísticas sobre series de operaciones no garantizan resultados futuros.',
        'Ningún contenido en APM Trading Lab debe interpretarse como recomendación de compra o venta, captación de ahorro ni promesa de rentabilidad segura. Antes de operar con capital real se recomienda formarse adecuadamente, usar cuentas demo y consultar a un asesor financiero independiente habilitado.',
      ],
    },
    {
      id: 'affiliazioni',
      title: 'Transparencia de Afiliados',
      updatedAt: 'Diciembre 2026',
      paragraphs: [
        'APM Trading Lab puede recibir una compensación de afiliación (Introducing Broker) de PU Prime cuando los usuarios abren una cuenta a través de nuestro enlace. El acuerdo IB contempla un posible markup de hasta 2 pips en los spreads.',
        'Los clientes presentados a través de este enlace contratan con PU Prime LLC, sociedad registrada en San Vicente y las Granadinas, número de registro 271 LLC 2020.',
        'PU Prime LLC no está autorizada por CONSOB ni por un regulador financiero de la UE. APM Trading Lab no es un bróker, no custodia fondos de clientes y no presta asesoramiento financiero ni gestión de carteras.',
        'El trading de Forex y CFD conlleva un alto riesgo y puede no ser adecuado para todos los inversores. Puedes perder el capital invertido.',
      ],
    },
  ],
};

export function getLocalizedLegalDocuments(
  lang: AppLanguage
): LegalDocument[] {
  if (lang === 'it') return LEGAL_DOCUMENTS;
  return LEGAL_TRANSLATIONS[lang];
}
