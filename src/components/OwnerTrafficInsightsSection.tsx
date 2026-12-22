import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Copy,
  Globe,
  Link2,
  MapPin,
  Monitor,
  Smartphone,
  Sparkles,
  Tag,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  UserX,
} from 'lucide-react';
import type {
  AppLanguage,
  TrackingEventRecord,
  TrafficSourceChannel,
} from '../types/trading';
import {
  buildVisitorInsightsSummary,
  computePeriodComparison,
  filterEventsByRange,
  formatSessionDuration,
  getRegistrationTriggerLabel,
  getTrafficChannelLabel,
  type ConversionFunnelStep,
  type VisitorRangeKey,
} from '../utils/visitorTelemetry';
import { countryCodeToFlag, formatCountryLabel } from '../services/visitorGeoService';

interface OwnerTrafficInsightsSectionProps {
  events: TrackingEventRecord[];
  lang: AppLanguage;
  range: VisitorRangeKey;
  onRangeChange: (next: VisitorRangeKey) => void;
  onFilterByChannel?: (channel: TrafficSourceChannel) => void;
  onSearchEvents?: (query: string) => void;
}

type ChannelSortKey = 'visits' | 'uniqueVisitors' | 'avgEventsPerVisit' | 'actions' | 'conversionPct';

const RANGE_OPTIONS: Array<{ key: VisitorRangeKey; it: string; en: string; es: string }> = [
  { key: '24h', it: '24 ore', en: '24h', es: '24h' },
  { key: '7d', it: '7 giorni', en: '7 days', es: '7 días' },
  { key: '30d', it: '30 giorni', en: '30 days', es: '30 días' },
  { key: 'all', it: 'Tutto', en: 'All', es: 'Todo' },
];

const WEEKDAY_LABELS: Record<AppLanguage, string[]> = {
  it: ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'],
  en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  es: ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'],
};

function renderDelta(deltaPct: number | null | undefined, prevLabel: string): React.ReactNode {
  if (deltaPct === null || deltaPct === undefined) return null;
  const positive = deltaPct > 0;
  const negative = deltaPct < 0;
  return (
    <span
      className={`inline-flex items-center gap-0.5 font-mono tabular-nums text-[10px] ${
        positive ? 'text-[#57EDC4]' : negative ? 'text-[#FF8AA3]' : 'text-[#A3B4CD]'
      }`}
      title={prevLabel}
    >
      {positive && <ArrowUpRight className="h-3 w-3" aria-hidden="true" />}
      {negative && <ArrowDownRight className="h-3 w-3" aria-hidden="true" />}
      <span>{positive ? `+${deltaPct}%` : `${deltaPct}%`}</span>
    </span>
  );
}

function getFunnelLabel(key: ConversionFunnelStep['key'], lang: AppLanguage): string {
  const labels: Record<ConversionFunnelStep['key'], { it: string; en: string; es: string }> = {
    visitors: { it: 'Visitatori Unici', en: 'Unique Visitors', es: 'Visitantes Únicos' },
    explorers: { it: 'Esplorano Sezioni', en: 'Explore Sections', es: 'Exploran Secciones' },
    registration_page: { it: 'Andati su Registrazione', en: 'Opened Registration', es: 'Abrieron Registro' },
    registration_started: { it: 'Click Google Sign-In', en: 'Clicked Google Sign-In', es: 'Clic Google Sign-In' },
    registered: { it: 'Registrazioni Completate', en: 'Completed Signups', es: 'Registros Completados' },
    logins: { it: 'Login Attivi', en: 'Active Logins', es: 'Inicios Activos' },
    broker_clicks: { it: 'Click Broker PU Prime', en: 'PU Prime Broker Clicks', es: 'Clicks PU Prime' },
    strategies: { it: 'Strategie Salvate', en: 'Saved Strategies', es: 'Estrategias Guardadas' },
  };
  return labels[key][lang];
}

export const OwnerTrafficInsightsSection: React.FC<OwnerTrafficInsightsSectionProps> = ({
  events,
  lang,
  range,
  onRangeChange,
  onFilterByChannel,
  onSearchEvents,
}) => {
  const [channelSort, setChannelSort] = useState<ChannelSortKey>('visits');
  const [showTrackedLinks, setShowTrackedLinks] = useState(false);
  const [copiedLinkId, setCopiedLinkId] = useState<string>('');

  const TRACKED_BIO_LINKS = useMemo(
    () => [
      { id: 'ig', label: 'Instagram Bio', url: 'https://apm-trading-lab.ai.studio/?utm_source=instagram&utm_medium=bio' },
      { id: 'tg', label: 'Telegram Canale', url: 'https://apm-trading-lab.ai.studio/?utm_source=telegram&utm_medium=canale' },
      { id: 'tt', label: 'TikTok Bio', url: 'https://apm-trading-lab.ai.studio/?utm_source=tiktok&utm_medium=bio' },
      { id: 'wa', label: 'WhatsApp Gruppo', url: 'https://apm-trading-lab.ai.studio/?utm_source=whatsapp&utm_medium=gruppo' },
      { id: 'yt', label: 'YouTube Descrizione', url: 'https://apm-trading-lab.ai.studio/?utm_source=youtube&utm_medium=descrizione' },
      { id: 'fb', label: 'Facebook Post', url: 'https://apm-trading-lab.ai.studio/?utm_source=facebook&utm_medium=post' },
      { id: 'th', label: 'Threads Bio', url: 'https://apm-trading-lab.ai.studio/?utm_source=threads&utm_medium=bio' },
      { id: 'x', label: 'X / Twitter Post', url: 'https://apm-trading-lab.ai.studio/?utm_source=x&utm_medium=post' },
    ],
    []
  );

  const handleCopyTrackedLink = async (id: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLinkId(id);
      window.setTimeout(() => setCopiedLinkId((prev) => (prev === id ? '' : prev)), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const filtered = useMemo(() => filterEventsByRange(events, range), [events, range]);
  const insights = useMemo(() => buildVisitorInsightsSummary(filtered), [filtered]);
  const comparison = useMemo(
    () => computePeriodComparison(events, range),
    [events, range]
  );

  const sortedChannelPerf = useMemo(() => {
    const rows = [...insights.channelPerformance];
    rows.sort((a, b) => b[channelSort] - a[channelSort] || b.visits - a.visits);
    return rows;
  }, [insights.channelPerformance, channelSort]);

  const maxHourCount = useMemo(
    () => Math.max(1, ...insights.hourlyDistribution.map((h) => h.count)),
    [insights.hourlyDistribution]
  );

  const maxWeekdayCount = useMemo(
    () => Math.max(1, ...insights.weekdayDistribution.map((w) => w.count)),
    [insights.weekdayDistribution]
  );

  const maxDayValue = useMemo(
    () => Math.max(1, ...insights.dailyTrend.map((d) => Math.max(d.visits, d.events))),
    [insights.dailyTrend]
  );

  const wdLabels = WEEKDAY_LABELS[lang];

  const copy =
    lang === 'en'
      ? {
          title: 'Detailed Visitor & Conversion Analytics',
          subtitle: 'Sources, geography, engagement quality, conversion funnel, channel matrix, and 7×24 arrival heatmap (no IPs stored).',
          visits: 'Visits',
          unique: 'Unique Visitors',
          newVsRet: 'New / Returning',
          topChannel: 'Top Source',
          peakHour: 'Peak Hour',
          topCountry: 'Top Country',
          vsPrev: 'vs previous period',
          engSessions: 'Sessions',
          engAvgEv: 'Events / Session',
          engAvgDur: 'Avg Duration',
          engBounce: 'Bounce Rate',
          engAvgSec: 'Sections / Session',
          funnelTitle: 'Conversion Funnel (Unique Visitors)',
          funnelSub: 'Step-by-step progression from arrival to key platform actions.',
          matrixTitle: 'Channel Performance Matrix',
          matrixSub: 'Click any row to filter matching events.',
          colChannel: 'Channel',
          colVisits: 'Visits',
          colUnique: 'Unique',
          colEvVis: 'Ev./Visit',
          colMobile: 'Mobile %',
          colReturn: 'Return %',
          colActions: 'Actions',
          colConv: 'Conv. %',
          whereHeading: 'Where they come from',
          whenHeading: 'When they arrive',
          channelsTitle: 'Traffic Channels',
          geoTitle: 'Countries & Cities',
          citiesLabel: 'Top Cities / Regions',
          refsTitle: 'Referrers, UTM & Referral Codes',
          referrersLabel: 'Referrer Domains',
          campaignsLabel: 'UTM Campaigns',
          refCodesLabel: 'Referral Codes',
          landingTitle: 'Landing Pages & Timezones',
          landingLabel: 'Entry Paths',
          tzLabel: 'Timezones',
          devicesTitle: 'OS & Browser / In-App',
          osLabel: 'Operating System',
          browserLabel: 'Browser / App',
          hourlyTitle: 'Visits by Hour',
          weekdayTitle: 'Visits by Weekday',
          heatmapTitle: 'Arrival Heatmap (Day × Hour)',
          heatmapSub: 'Hover any cell to see exact visits for that weekday and hour.',
          dailyTitle: '14-Day Activity Trend',
          dailyLegendVisits: 'Visits',
          dailyLegendEvents: 'All events',
          empty: 'No data in this period yet.',
        }
      : {
          title: 'Analisi Dettagliata Visitatori & Conversioni',
          subtitle: 'Canali, geografia, qualità sessioni, funnel, matrice performance canali e heatmap 7×24 (nessun IP salvato).',
          visits: 'Visite nel periodo',
          unique: 'Visitatori unici',
          newVsRet: 'Nuovi / Di ritorno',
          topChannel: 'Canale Top',
          peakHour: 'Ora di Picco',
          topCountry: 'Paese Top',
          vsPrev: 'vs periodo precedente',
          engSessions: 'Sessioni totali',
          engAvgEv: 'Eventi / Sessione',
          engAvgDur: 'Durata media',
          engBounce: 'Rimbalzo (1 ev.)',
          engAvgSec: 'Sezioni / Sessione',
          funnelTitle: 'Funnel di Conversione (Visitatori Unici)',
          funnelSub: 'Progressione reale dall’arrivo alle azioni chiave nel periodo selezionato.',
          matrixTitle: 'Matrice Performance Canali',
          matrixSub: 'Clicca su una riga per filtrare gli eventi del canale.',
          colChannel: 'Canale',
          colVisits: 'Visite',
          colUnique: 'Unici',
          colEvVis: 'Ev./Vis.',
          colMobile: 'Mobile %',
          colReturn: 'Ritorno %',
          colActions: 'Azioni',
          colConv: 'Conv. %',
          whereHeading: 'Da dove arrivano',
          whenHeading: 'Quando arrivano',
          channelsTitle: 'Canali di Traffico',
          geoTitle: 'Paesi & Città / Regioni',
          citiesLabel: 'Città / Regioni principali',
          refsTitle: 'Referrer, Campagne UTM & Codici Referral',
          referrersLabel: 'Domini referrer',
          campaignsLabel: 'Campagne UTM',
          refCodesLabel: 'Codici referral',
          landingTitle: 'Landing Page & Fusi Orari',
          landingLabel: 'Pagine di ingresso',
          tzLabel: 'Fusi orari',
          devicesTitle: 'Sistemi Operativi & Browser',
          osLabel: 'Sistema operativo',
          browserLabel: 'Browser / In-App',
          hourlyTitle: 'Fasce Orarie (Ora Locale)',
          weekdayTitle: 'Distribuzione Giorni Settimana',
          heatmapTitle: 'Heatmap Arrivi (Giorno × Ora)',
          heatmapSub: 'Passa il mouse su una cella per vedere visite esatte per giorno e ora.',
          dailyTitle: 'Andamento Ultimi 14 Giorni',
          dailyLegendVisits: 'Visite',
          dailyLegendEvents: 'Eventi totali',
          empty: 'Ancora nessun dato nel periodo selezionato.',
        };

  return (
    <div className="space-y-5">
      {/* Header + Range Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-[#F1F6FF] inline-flex items-center gap-2">
            <Compass className="h-4 w-4 text-[#59F6DB]" aria-hidden="true" />
            <span>{copy.title}</span>
          </h3>
          <p className="text-xs text-[#A3B4CD] mt-0.5">{copy.subtitle}</p>
        </div>

        <div
          className="inline-flex rounded-lg bg-[#080E1B] p-1 border border-white/[0.08] self-start sm:self-auto"
          role="group"
          aria-label="Periodo analisi visitatori"
        >
          {RANGE_OPTIONS.map((opt) => {
            const active = range === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                aria-pressed={active}
                onClick={() => onRangeChange(opt.key)}
                className={`min-h-[32px] px-3 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'gold-metallic-btn font-semibold'
                    : 'text-[#A3B4CD] hover:text-[#F1F6FF]'
                }`}
              >
                {opt[lang]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Primary KPI Grid with Period Deltas */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
        <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-3.5">
          <div className="flex items-center justify-between text-[11px] text-[#A3B4CD]">
            <span>{copy.visits}</span>
            <TrendingUp className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-xl font-mono font-bold tabular-nums text-[#F1F6FF]">
              {insights.totalVisits}
            </span>
            {comparison && renderDelta(comparison.visitsDeltaPct, `${copy.vsPrev}: ${comparison.visitsPrev}`)}
          </div>
          <div className="mt-0.5 text-[10px] font-mono tabular-nums text-[#A3B4CD]">
            {insights.totalEvents} {lang === 'en' ? 'events' : 'eventi'}
            {comparison?.eventsDeltaPct !== null && comparison?.eventsDeltaPct !== undefined
              ? ` · ${comparison.eventsDeltaPct > 0 ? '+' : ''}${comparison.eventsDeltaPct}%`
              : ''}
          </div>
        </div>

        <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-3.5">
          <div className="flex items-center justify-between text-[11px] text-[#A3B4CD]">
            <span>{copy.unique}</span>
            <Users className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-xl font-mono font-bold tabular-nums text-[#F1F6FF]">
              {insights.uniqueVisitors}
            </span>
            {comparison && renderDelta(comparison.uniqueDeltaPct, `${copy.vsPrev}: ${comparison.uniquePrev}`)}
          </div>
          {comparison && (
            <div className="mt-0.5 text-[10px] font-mono tabular-nums text-[#A3B4CD]">
              {lang === 'en' ? 'Prev:' : 'Prec.:'} {comparison.uniquePrev}
            </div>
          )}
        </div>

        <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-3.5">
          <div className="flex items-center justify-between text-[11px] text-[#A3B4CD]">
            <span>{copy.newVsRet}</span>
            <UserCheck className="h-3.5 w-3.5 text-[#57EDC4]" aria-hidden="true" />
          </div>
          <div className="mt-1 text-xl font-mono font-bold tabular-nums text-[#F1F6FF]">
            <span className="text-[#59F6DB]">{insights.newVisitors}</span>
            <span className="text-[#A3B4CD] mx-1 text-sm">/</span>
            <span className="text-[#57EDC4]">{insights.returningVisitors}</span>
          </div>
          <div className="mt-0.5 text-[10px] font-mono tabular-nums text-[#A3B4CD]">
            {insights.uniqueVisitors > 0
              ? `${Math.round((insights.returningVisitors / insights.uniqueVisitors) * 100)}% ${lang === 'en' ? 'returning' : 'di ritorno'}`
              : '—'}
          </div>
        </div>

        <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-3.5">
          <div className="flex items-center justify-between text-[11px] text-[#A3B4CD]">
            <span>{copy.topChannel}</span>
            <Sparkles className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
          </div>
          <div className="mt-1 text-sm font-semibold text-[#59F6DB] truncate">
            {insights.topChannel
              ? getTrafficChannelLabel(insights.topChannel.channel, lang)
              : '—'}
          </div>
          {insights.topChannel && (
            <div className="mt-0.5 text-[10px] font-mono tabular-nums text-[#A3B4CD]">
              {insights.topChannel.count} {lang === 'en' ? 'visits' : 'visite'}
            </div>
          )}
        </div>

        <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-3.5">
          <div className="flex items-center justify-between text-[11px] text-[#A3B4CD]">
            <span>{copy.peakHour}</span>
            <Clock className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
          </div>
          <div className="mt-1 text-xl font-mono font-bold tabular-nums text-[#59F6DB]">
            {insights.peakHour
              ? `${String(insights.peakHour.hour).padStart(2, '0')}:00`
              : '—'}
          </div>
          <div className="mt-0.5 text-[10px] font-mono tabular-nums text-[#A3B4CD]">
            {insights.peakWeekday
              ? `${wdLabels[insights.peakWeekday.weekday]} · ${insights.peakWeekday.count} ${lang === 'en' ? 'visits' : 'vis.'}`
              : '—'}
          </div>
        </div>

        <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-3.5">
          <div className="flex items-center justify-between text-[11px] text-[#A3B4CD]">
            <span>{copy.topCountry}</span>
            <Globe className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
          </div>
          <div className="mt-1 text-sm font-semibold text-[#F1F6FF] truncate">
            {insights.topCountry
              ? `${countryCodeToFlag(insights.topCountry.code)} ${formatCountryLabel(
                  insights.topCountry.code,
                  insights.topCountry.name,
                  lang
                )}`
              : '—'}
          </div>
          {insights.topCountry && (
            <div className="mt-0.5 text-[10px] font-mono tabular-nums text-[#A3B4CD]">
              {insights.topCountry.count} {lang === 'en' ? 'visits' : 'visite'}
            </div>
          )}
        </div>
      </div>

      {/* Session Engagement Quality Strip */}
      <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] px-4 py-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <div>
          <div className="text-[11px] text-[#A3B4CD]">{copy.engSessions}</div>
          <div className="text-lg font-mono font-bold tabular-nums text-[#F1F6FF]">
            {insights.engagement.totalSessions}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-[#A3B4CD]">{copy.engAvgEv}</div>
          <div className="text-lg font-mono font-bold tabular-nums text-[#59F6DB]">
            {insights.engagement.avgEventsPerSession}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-[#A3B4CD]">{copy.engAvgDur}</div>
          <div className="text-lg font-mono font-bold tabular-nums text-[#57EDC4]">
            {insights.engagement.avgDurationSec > 0
              ? formatSessionDuration(0, insights.engagement.avgDurationSec * 1000)
              : '—'}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-[#A3B4CD]">{copy.engBounce}</div>
          <div className="text-lg font-mono font-bold tabular-nums text-[#F1F6FF]">
            {insights.engagement.bounceRatePct}%
          </div>
        </div>
        <div>
          <div className="text-[11px] text-[#A3B4CD]">{copy.engAvgSec}</div>
          <div className="text-lg font-mono font-bold tabular-nums text-[#59F6DB]">
            {insights.engagement.avgSectionsPerSession}
          </div>
        </div>
      </div>

      {/* Dedicated Registration Funnel & Signup Analysis */}
      <div className="rounded-xl bg-[#080E1B] border border-[#59F6DB]/25 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold text-[#F1F6FF] inline-flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-[#59F6DB]" aria-hidden="true" />
              <span>
                {lang === 'en'
                  ? 'Registration Funnel & Signup Analysis'
                  : 'Analisi Iscrizioni & Funnel Registrazione'}
              </span>
            </h4>
            <p className="text-[11px] text-[#A3B4CD] mt-0.5">
              {lang === 'en'
                ? 'See exactly who visits the registration page, clicks Google Sign-In, completes signup, or drops off — by button, social source, and device.'
                : 'Vedi esattamente chi apre la pagina di registrazione, clicca Google Sign-In, completa l’iscrizione o abbandona — per pulsante, social/app e dispositivo.'}
            </p>
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[#59F6DB] shrink-0">
            {lang === 'en' ? 'Visit → Signup:' : 'Visita → Iscritto:'}{' '}
            <strong className="font-bold">{insights.registrationFunnel.overallVisitToSignupPct}%</strong>
          </div>
        </div>

        {/* 5 Registration KPI Strip */}
        <div className="rounded-lg bg-[#0E1728] border border-white/[0.08] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-white/[0.06]">
          <div className="p-3.5">
            <div className="text-[11px] text-[#A3B4CD]">
              {lang === 'en' ? 'Unique Visitors' : 'Visitatori Unici'}
            </div>
            <div className="mt-1 text-xl font-mono font-bold tabular-nums text-[#F1F6FF]">
              {insights.registrationFunnel.totalUniqueVisitors}
            </div>
            <div className="mt-0.5 text-[10px] font-mono tabular-nums text-[#A3B4CD]">
              100% {lang === 'en' ? 'base' : 'base periodo'}
            </div>
          </div>

          <div className="p-3.5">
            <div className="text-[11px] text-[#A3B4CD]">
              {lang === 'en' ? 'Visited Registration' : 'Andati su Registrazione'}
            </div>
            <div className="mt-1 text-xl font-mono font-bold tabular-nums text-[#59F6DB]">
              {insights.registrationFunnel.visitedRegistrationCount}
            </div>
            <div className="mt-0.5 text-[10px] font-mono tabular-nums text-[#A3B4CD]">
              {insights.registrationFunnel.visitToRegPagePct}%{' '}
              {lang === 'en' ? 'of visitors' : 'dei visitatori'}
            </div>
          </div>

          <div className="p-3.5">
            <div className="text-[11px] text-[#A3B4CD]">
              {lang === 'en' ? 'Clicked Google Auth' : 'Click Google Sign-In'}
            </div>
            <div className="mt-1 text-xl font-mono font-bold tabular-nums text-[#59F6DB]">
              {insights.registrationFunnel.startedGoogleAuthCount}
            </div>
            <div className="mt-0.5 text-[10px] font-mono tabular-nums text-[#A3B4CD]">
              {insights.registrationFunnel.regPageToStartPct}%{' '}
              {lang === 'en' ? 'of reg. views' : 'di chi apre reg.'}
            </div>
          </div>

          <div className="p-3.5">
            <div className="text-[11px] text-[#A3B4CD]">
              {lang === 'en' ? 'Completed Signups' : 'Iscrizioni Completate'}
            </div>
            <div className="mt-1 text-xl font-mono font-bold tabular-nums text-[#57EDC4]">
              {insights.registrationFunnel.completedRegistrationsCount}
            </div>
            <div className="mt-0.5 text-[10px] font-mono tabular-nums text-[#57EDC4]/80">
              {insights.registrationFunnel.regPageToCompletePct}%{' '}
              {lang === 'en' ? 'reg. conversion' : 'conv. da pag. reg.'}
            </div>
          </div>

          <div className="p-3.5 col-span-2 sm:col-span-1">
            <div className="flex items-center justify-between text-[11px] text-[#A3B4CD]">
              <span>{lang === 'en' ? 'Dropped Off' : 'Abbandoni Reg.'}</span>
              <UserX className="h-3.5 w-3.5 text-[#FF8AA3]" aria-hidden="true" />
            </div>
            <div className="mt-1 text-xl font-mono font-bold tabular-nums text-[#FF8AA3]">
              {insights.registrationFunnel.abandonedCount}
            </div>
            <div className="mt-0.5 text-[10px] font-mono tabular-nums text-[#A3B4CD]">
              {insights.registrationFunnel.dropOffRatePct}% · {insights.registrationFunnel.popupCancelledCount}{' '}
              {lang === 'en' ? 'popup' : 'popup'} / {insights.registrationFunnel.viewedWithoutStartingCount}{' '}
              {lang === 'en' ? 'view only' : 'solo vista'}
            </div>
          </div>
        </div>

        {/* 2-Column Deep-Dive: Entry Triggers + Device vs Social/Channel Registration Conversion */}
        <div className="grid grid-cols-1 xl:grid-cols-5 gap-4">
          {/* Left: Entry Triggers & Mobile vs Desktop */}
          <div className="xl:col-span-2 space-y-4">
            <div className="rounded-lg bg-[#0E1728] border border-white/[0.06] p-3.5 space-y-2.5">
              <div className="text-xs font-semibold text-[#F1F6FF]">
                {lang === 'en'
                  ? 'Which Button Brought Visitors to Sign Up'
                  : 'Da quale pulsante arrivano alla registrazione'}
              </div>
              {insights.registrationFunnel.byEntryTrigger.length === 0 ? (
                <p className="text-[11px] text-[#A3B4CD] py-1">
                  {lang === 'en'
                    ? 'No visitors have opened the registration page in this period yet.'
                    : 'Nessun visitatore ha ancora aperto la pagina di registrazione in questo periodo.'}
                </p>
              ) : (
                <div className="space-y-2">
                  {insights.registrationFunnel.byEntryTrigger.slice(0, 6).map((tr) => {
                    const maxTrig = Math.max(
                      1,
                      insights.registrationFunnel.byEntryTrigger[0]?.uniqueVisitors ?? 1
                    );
                    const widthPct = Math.max(6, Math.round((tr.uniqueVisitors / maxTrig) * 100));
                    return (
                      <div key={tr.trigger} className="space-y-1 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#F1F6FF] truncate">
                            {getRegistrationTriggerLabel(tr.trigger, lang)}
                          </span>
                          <span className="font-mono tabular-nums text-[11px] text-[#59F6DB] shrink-0">
                            {tr.uniqueVisitors}{' '}
                            <span className="text-[#A3B4CD]">
                              → {tr.completedSignups} ({tr.conversionPct}%)
                            </span>
                          </span>
                        </div>
                        <div className="h-1.5 rounded bg-white/[0.05] overflow-hidden">
                          <div
                            className="h-full rounded bg-gradient-to-r from-[#B68A1E] to-[#59F6DB]"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="rounded-lg bg-[#0E1728] border border-white/[0.06] p-3.5 space-y-2.5">
              <div className="text-xs font-semibold text-[#F1F6FF]">
                {lang === 'en' ? 'Signups by Device' : 'Iscrizioni per Dispositivo (Mobile vs Desktop)'}
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {insights.registrationFunnel.byDevice.map((dev) => (
                  <div
                    key={dev.deviceType}
                    className="rounded-md bg-[#080E1B] border border-white/[0.06] p-2.5 space-y-1"
                  >
                    <div className="flex items-center justify-between text-[11px] text-[#F1F6FF] font-medium">
                      <span className="inline-flex items-center gap-1.5">
                        {dev.deviceType === 'mobile' ? (
                          <Smartphone className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
                        ) : (
                          <Monitor className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
                        )}
                        <span>{dev.deviceType === 'mobile' ? 'Mobile' : 'Desktop'}</span>
                      </span>
                      <span className="font-mono tabular-nums text-[#57EDC4]">
                        {dev.regToSignupPct}%
                      </span>
                    </div>
                    <div className="text-[10px] font-mono tabular-nums text-[#A3B4CD] space-y-0.5">
                      <div>
                        {lang === 'en' ? 'Visitors:' : 'Visitatori:'}{' '}
                        <span className="text-[#F1F6FF]">{dev.visitors}</span> ·{' '}
                        {lang === 'en' ? 'Reg page:' : 'Pag. Reg.:'}{' '}
                        <span className="text-[#59F6DB]">{dev.visitedReg}</span>
                      </div>
                      <div>
                        {lang === 'en' ? 'Signups:' : 'Iscritti:'}{' '}
                        <span className="text-[#57EDC4]">{dev.registered}</span> ·{' '}
                        {lang === 'en' ? 'Drop-off:' : 'Abband.:'}{' '}
                        <span className="text-[#FF8AA3]">{dev.abandoned}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Registration Conversion by Social / App Channel */}
          <div className="xl:col-span-3 rounded-lg bg-[#0E1728] border border-white/[0.06] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold text-[#F1F6FF]">
                {lang === 'en'
                  ? 'Registration Funnel by Social / Source'
                  : 'Iscrizioni & Abbandoni per Social / Origine'}
              </div>
              <span className="text-[10px] text-[#A3B4CD]">
                {lang === 'en' ? 'Click row to filter' : 'Clicca per filtrare'}
              </span>
            </div>

            {insights.registrationFunnel.byChannel.length === 0 ? (
              <p className="text-xs text-[#A3B4CD] py-3">{copy.empty}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-white/[0.08] text-[11px] text-[#A3B4CD]">
                      <th className="py-2 pr-2 font-medium">{copy.colChannel}</th>
                      <th className="py-2 px-2 font-medium text-right">
                        {lang === 'en' ? 'Visitors' : 'Unici'}
                      </th>
                      <th className="py-2 px-2 font-medium text-right">
                        {lang === 'en' ? 'Reg. Page' : 'Pag. Reg.'}
                      </th>
                      <th className="py-2 px-2 font-medium text-right">
                        {lang === 'en' ? 'Google' : 'Click Google'}
                      </th>
                      <th className="py-2 px-2 font-medium text-right">
                        {lang === 'en' ? 'Signed Up' : 'Iscritti'}
                      </th>
                      <th className="py-2 px-2 font-medium text-right">
                        {lang === 'en' ? 'Dropped' : 'Abband.'}
                      </th>
                      <th className="py-2 pl-2 font-medium text-right">
                        {lang === 'en' ? 'Reg→Join' : 'Conv. %'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {insights.registrationFunnel.byChannel.map((row) => (
                      <tr
                        key={row.channel}
                        onClick={() => onFilterByChannel?.(row.channel)}
                        className={`transition-colors ${
                          onFilterByChannel ? 'cursor-pointer hover:bg-[#59F6DB]/[0.06]' : ''
                        }`}
                      >
                        <td className="py-2 pr-2 font-medium text-[#F1F6FF] whitespace-nowrap">
                          {getTrafficChannelLabel(row.channel, lang)}
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-[#A3B4CD]">
                          {row.visitors}
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-[#59F6DB]">
                          {row.visitedReg}{' '}
                          <span className="text-[10px] text-[#A3B4CD]">
                            ({row.visitToRegPct}%)
                          </span>
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-[#59F6DB]">
                          {row.startedAuth}
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums font-semibold text-[#57EDC4]">
                          {row.registered}
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-[#FF8AA3]">
                          {row.abandoned}
                        </td>
                        <td className="py-2 pl-2 text-right font-mono tabular-nums font-semibold text-[#F1F6FF]">
                          {row.regToSignupPct}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Exact Social & App Sources Card */}
      <div className="rounded-xl bg-[#080E1B] border border-white/[0.1] p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h4 className="text-xs font-semibold text-[#F1F6FF] inline-flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
              <span>
                {lang === 'en'
                  ? 'Exact Social & App Arrivals'
                  : 'Social & App Esatte di Arrivo'}
              </span>
            </h4>
            <p className="text-[11px] text-[#A3B4CD] mt-0.5">
              {lang === 'en'
                ? 'Detects in-app browsers, Android app referrers, social click-IDs (igsh, fbclid, ttclid, gclid), UTMs, and referral codes.'
                : 'Rileva browser in-app, app Android, click-ID social (igsh, fbclid, ttclid, gclid), link UTM e codici referral.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowTrackedLinks((prev) => !prev)}
            className="min-h-[32px] px-3 py-1 rounded-lg bg-[#0E1728] border border-white/[0.08] hover:border-[#59F6DB]/50 text-[11px] font-medium text-[#59F6DB] inline-flex items-center gap-1.5 self-start sm:self-auto whitespace-nowrap transition-colors"
          >
            <Link2 className="h-3 w-3 text-[#59F6DB]" aria-hidden="true" />
            <span>
              {lang === 'en'
                ? 'Tracked links for bio & channels'
                : 'Link tracciati per bio e canali'}
            </span>
            {showTrackedLinks ? (
              <ChevronUp className="h-3 w-3" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3 w-3" aria-hidden="true" />
            )}
          </button>
        </div>

        {showTrackedLinks && (
          <div className="rounded-lg bg-[#0E1728] border border-white/[0.08] p-3 grid grid-cols-1 md:grid-cols-2 gap-2">
            {TRACKED_BIO_LINKS.map((item) => {
              const copied = copiedLinkId === item.id;
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-md bg-[#080E1B] border border-white/[0.06] px-2.5 py-2"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-[#F1F6FF]">
                      {item.label}
                    </div>
                    <div className="text-[10px] font-mono text-[#A3B4CD] truncate">
                      {item.url}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyTrackedLink(item.id, item.url)}
                    className="min-h-[28px] px-2.5 rounded bg-white/[0.04] hover:bg-[#59F6DB]/15 text-[10px] font-medium text-[#59F6DB] inline-flex items-center gap-1 shrink-0 transition-colors"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3 w-3 text-[#57EDC4]" aria-hidden="true" />
                        <span className="text-[#57EDC4]">
                          {lang === 'en' ? 'Copied' : 'Copiato'}
                        </span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" aria-hidden="true" />
                        <span>{lang === 'en' ? 'Copy' : 'Copia'}</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {insights.exactSources.length === 0 ? (
          <p className="text-xs text-[#A3B4CD] py-2">{copy.empty}</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2">
            {insights.exactSources.slice(0, 12).map((row) => (
              <button
                key={row.id}
                type="button"
                onClick={() => onFilterByChannel?.(row.channel)}
                className={`w-full text-left py-2 border-b border-white/[0.05] space-y-1 transition-colors ${
                  onFilterByChannel ? 'hover:bg-white/[0.025] px-1 -mx-1 rounded' : 'cursor-default'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0 flex items-center gap-1.5">
                    <span className="font-medium text-[#F1F6FF] truncate">
                      {row.label}
                    </span>
                    <span className="text-[10px] text-[#A3B4CD] shrink-0">
                      · {row.methodLabel}
                    </span>
                  </div>
                  <div className="font-mono tabular-nums text-[#59F6DB] shrink-0">
                    {row.count}{' '}
                    <span className="text-[10px] text-[#A3B4CD]">({row.pct}%)</span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex-1 h-1.5 rounded bg-white/[0.05] overflow-hidden">
                    <div
                      className="h-full rounded bg-gradient-to-r from-[#B68A1E] via-[#59F6DB] to-[#59F6DB]"
                      style={{ width: `${Math.max(4, row.pct)}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-mono tabular-nums text-[#A3B4CD] shrink-0">
                    {row.uniqueVisitors} {lang === 'en' ? 'uniq.' : 'unici'} · {row.mobileCount}M/{row.desktopCount}D
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Conversion Funnel + Channel Performance Matrix */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-4">
        {/* Funnel */}
        <div className="xl:col-span-2 rounded-xl bg-[#080E1B] border border-white/[0.08] p-4 space-y-3">
          <div>
            <h4 className="text-xs font-semibold text-[#F1F6FF]">{copy.funnelTitle}</h4>
            <p className="text-[11px] text-[#A3B4CD] mt-0.5">{copy.funnelSub}</p>
          </div>
          <div className="space-y-2.5 text-xs">
            {insights.funnel.map((step, idx) => (
              <div key={step.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#F1F6FF] truncate">
                    {idx + 1}. {getFunnelLabel(step.key, lang)}
                  </span>
                  <span className="font-mono tabular-nums text-[#59F6DB] shrink-0">
                    {step.count}{' '}
                    <span className="text-[10px] text-[#A3B4CD]">
                      ({step.pctOfTop}%)
                    </span>
                  </span>
                </div>
                <div className="h-2 w-full rounded bg-white/[0.05] overflow-hidden">
                  <div
                    className={`h-full rounded transition-all ${
                      step.key === 'broker_clicks'
                        ? 'bg-gradient-to-r from-[#22C55E] to-[#57EDC4]'
                        : step.key === 'registered'
                          ? 'bg-gradient-to-r from-[#59F6DB] to-[#59F6DB]'
                          : 'bg-gradient-to-r from-[#B68A1E] to-[#59F6DB]'
                    }`}
                    style={{ width: `${step.count > 0 ? Math.max(4, step.pctOfTop) : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Channel Performance Matrix */}
        <div className="xl:col-span-3 rounded-xl bg-[#080E1B] border border-white/[0.08] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-semibold text-[#F1F6FF]">{copy.matrixTitle}</h4>
              <p className="text-[11px] text-[#A3B4CD] mt-0.5">{copy.matrixSub}</p>
            </div>
            <div className="flex items-center gap-1 text-[10px]">
              {(
                [
                  { key: 'visits', label: copy.colVisits },
                  { key: 'avgEventsPerVisit', label: copy.colEvVis },
                  { key: 'conversionPct', label: copy.colConv },
                ] as Array<{ key: ChannelSortKey; label: string }>
              ).map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setChannelSort(s.key)}
                  className={`px-2 py-1 rounded-md transition-colors ${
                    channelSort === s.key
                      ? 'bg-[#59F6DB]/20 text-[#59F6DB] font-semibold'
                      : 'text-[#A3B4CD] hover:text-[#F1F6FF]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {sortedChannelPerf.length === 0 ? (
            <p className="text-xs text-[#A3B4CD] py-4">{copy.empty}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[11px] text-[#A3B4CD]">
                    <th className="py-2 pr-3 font-medium">{copy.colChannel}</th>
                    <th className="py-2 px-2 font-medium text-right">{copy.colVisits}</th>
                    <th className="py-2 px-2 font-medium text-right">{copy.colUnique}</th>
                    <th className="py-2 px-2 font-medium text-right">{copy.colEvVis}</th>
                    <th className="py-2 px-2 font-medium text-right">{copy.colMobile}</th>
                    <th className="py-2 px-2 font-medium text-right">{copy.colReturn}</th>
                    <th className="py-2 px-2 font-medium text-right">{copy.colActions}</th>
                    <th className="py-2 pl-2 font-medium text-right">{copy.colConv}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {sortedChannelPerf.map((row) => (
                    <tr
                      key={row.channel}
                      onClick={() => onFilterByChannel?.(row.channel)}
                      className={`transition-colors ${
                        onFilterByChannel ? 'cursor-pointer hover:bg-[#59F6DB]/[0.06]' : ''
                      }`}
                    >
                      <td className="py-2 pr-3 font-medium text-[#F1F6FF] whitespace-nowrap">
                        {getTrafficChannelLabel(row.channel, lang)}
                      </td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums text-[#F1F6FF]">
                        {row.visits}
                      </td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums text-[#A3B4CD]">
                        {row.uniqueVisitors}
                      </td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums text-[#59F6DB]">
                        {row.avgEventsPerVisit}
                      </td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums text-[#A3B4CD]">
                        {row.mobilePct}%
                      </td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums text-[#A3B4CD]">
                        {row.returningPct}%
                      </td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums text-[#57EDC4]">
                        {row.actions}
                      </td>
                      <td className="py-2 pl-2 text-right font-mono tabular-nums font-semibold text-[#59F6DB]">
                        {row.conversionPct}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* WHERE Section */}
      <div className="space-y-2.5">
        <div className="text-xs font-semibold text-[#59F6DB]">
          {copy.whereHeading}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Traffic Channels Bars */}
          <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-4 space-y-3">
            <h4 className="text-xs font-semibold text-[#F1F6FF] inline-flex items-center gap-1.5">
              <Compass className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
              <span>{copy.channelsTitle}</span>
            </h4>
            {insights.channels.length === 0 ? (
              <p className="text-xs text-[#A3B4CD]">{copy.empty}</p>
            ) : (
              <div className="space-y-2 text-xs">
                {insights.channels.map((ch) => (
                  <button
                    key={ch.channel}
                    type="button"
                    onClick={() => onFilterByChannel?.(ch.channel)}
                    className={`w-full text-left space-y-1 rounded-md p-1 -mx-1 transition-colors ${
                      onFilterByChannel ? 'hover:bg-white/[0.04]' : 'cursor-default'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#F1F6FF]">
                        {getTrafficChannelLabel(ch.channel, lang)}
                      </span>
                      <span className="font-mono tabular-nums text-[#59F6DB]">
                        {ch.count}{' '}
                        <span className="text-[#A3B4CD] text-[10px]">({ch.pct}%)</span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded bg-white/[0.06] overflow-hidden">
                      <div
                        className="h-full rounded bg-gradient-to-r from-[#B68A1E] via-[#59F6DB] to-[#59F6DB]"
                        style={{ width: `${Math.max(4, ch.pct)}%` }}
                      />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Countries & Cities */}
          <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-4 space-y-3">
            <h4 className="text-xs font-semibold text-[#F1F6FF] inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
              <span>{copy.geoTitle}</span>
            </h4>
            {insights.countries.length === 0 ? (
              <p className="text-xs text-[#A3B4CD]">{copy.empty}</p>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="space-y-2">
                  {insights.countries.slice(0, 6).map((c) => (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => c.code !== 'ZZ' && onSearchEvents?.(c.code)}
                      className={`w-full text-left space-y-1 rounded-md p-1 -mx-1 transition-colors ${
                        onSearchEvents && c.code !== 'ZZ' ? 'hover:bg-white/[0.04]' : 'cursor-default'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#F1F6FF] inline-flex items-center gap-1.5 truncate">
                          <span aria-hidden="true">{countryCodeToFlag(c.code)}</span>
                          <span className="truncate">
                            {formatCountryLabel(c.code, c.name, lang)}
                          </span>
                          {c.code !== 'ZZ' && (
                            <span className="text-[10px] font-mono text-[#A3B4CD]">{c.code}</span>
                          )}
                        </span>
                        <span className="font-mono tabular-nums text-[#59F6DB] shrink-0">
                          {c.count}{' '}
                          <span className="text-[#A3B4CD] text-[10px]">({c.pct}%)</span>
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded bg-white/[0.06] overflow-hidden">
                        <div
                          className="h-full rounded bg-gradient-to-r from-[#22C55E] to-[#59F6DB]"
                          style={{ width: `${Math.max(4, c.pct)}%` }}
                        />
                      </div>
                    </button>
                  ))}
                </div>

                {insights.cities.length > 0 && (
                  <div className="pt-2.5 border-t border-white/[0.06] space-y-1.5">
                    <div className="text-[11px] text-[#A3B4CD]">{copy.citiesLabel}</div>
                    <div className="divide-y divide-white/[0.05]">
                      {insights.cities.map((city) => (
                        <button
                          key={`${city.countryCode}:${city.label}`}
                          type="button"
                          onClick={() => onSearchEvents?.(city.label.split(',')[0])}
                          className="w-full py-1.5 flex items-center justify-between gap-2 text-[11px] hover:bg-white/[0.03] transition-colors"
                        >
                          <span className="text-[#F1F6FF] truncate">
                            <span aria-hidden="true" className="mr-1.5">{countryCodeToFlag(city.countryCode)}</span>
                            {city.label}
                          </span>
                          <span className="font-mono tabular-nums font-semibold text-[#59F6DB] shrink-0">
                            {city.count}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Referrers, UTM & Referral Codes */}
          <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-4 space-y-3">
            <h4 className="text-xs font-semibold text-[#F1F6FF] inline-flex items-center gap-1.5">
              <Link2 className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
              <span>{copy.refsTitle}</span>
            </h4>
            {insights.referrers.length === 0 &&
            insights.campaigns.length === 0 &&
            insights.refCodes.length === 0 ? (
              <p className="text-xs text-[#A3B4CD]">{copy.empty}</p>
            ) : (
              <div className="space-y-3 text-xs">
                {insights.referrers.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-[11px] text-[#A3B4CD]">{copy.referrersLabel}</div>
                    {insights.referrers.slice(0, 5).map((r) => (
                      <div
                        key={r.label}
                        className="flex items-center justify-between gap-2 py-1 border-b border-white/[0.05]"
                      >
                        <span className="font-mono text-[11px] text-[#F1F6FF] truncate">
                          {r.label}
                        </span>
                        <span className="font-mono font-semibold text-[#59F6DB] tabular-nums shrink-0">
                          {r.count}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {insights.campaigns.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-[11px] text-[#A3B4CD] inline-flex items-center gap-1">
                      <Tag className="h-3 w-3 text-[#59F6DB]" aria-hidden="true" />
                      <span>{copy.campaignsLabel}</span>
                    </div>
                    <div className="divide-y divide-white/[0.05]">
                      {insights.campaigns.map((camp) => (
                        <div key={camp.label} className="flex items-center justify-between py-1 text-[11px]">
                          <span className="font-mono text-[#59F6DB] truncate">{camp.label}</span>
                          <span className="font-mono font-semibold tabular-nums text-[#F1F6FF]">{camp.count}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {insights.refCodes.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-[11px] text-[#A3B4CD]">{copy.refCodesLabel}</div>
                    <div className="divide-y divide-white/[0.05]">
                      {insights.refCodes.map((rc) => (
                        <div key={rc.code} className="flex items-center justify-between py-1 text-[11px]">
                          <span className="font-mono text-[#57EDC4]">{rc.code}</span>
                          <span className="font-mono font-semibold tabular-nums text-[#F1F6FF]">{rc.count}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* OS, Browser & Landing / Timezones */}
          <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-4 space-y-4">
            <h4 className="text-xs font-semibold text-[#F1F6FF] inline-flex items-center gap-1.5">
              <Smartphone className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
              <span>{copy.devicesTitle}</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1">
                <div className="text-[11px] text-[#A3B4CD]">{copy.osLabel}</div>
                {insights.osBreakdown.length === 0 ? (
                  <p className="text-[11px] text-[#A3B4CD]">—</p>
                ) : (
                  insights.osBreakdown.map((item) => (
                    <div
                      key={item.label}
                      className="flex items-center justify-between py-1 border-b border-white/[0.05]"
                    >
                      <span className="text-[#F1F6FF] truncate">{item.label}</span>
                      <span className="font-mono font-semibold text-[#59F6DB] tabular-nums">
                        {item.count}
                      </span>
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-1">
                <div className="text-[11px] text-[#A3B4CD]">{copy.browserLabel}</div>
                {insights.browserBreakdown.length === 0 ? (
                  <p className="text-[11px] text-[#A3B4CD] pt-1">—</p>
                ) : (
                  insights.browserBreakdown.map((item) => (
                    <div
                      key={item.label}
                      className="flex items-center justify-between py-1 border-b border-white/[0.05]"
                    >
                      <span className="text-[#F1F6FF] truncate">{item.label}</span>
                      <span className="font-mono font-semibold text-[#59F6DB] tabular-nums">
                        {item.count}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="pt-3 border-t border-white/[0.06] grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1">
                <div className="text-[11px] text-[#A3B4CD]">{copy.landingLabel}</div>
                {insights.landingPages.length === 0 ? (
                  <p className="text-[11px] text-[#A3B4CD]">—</p>
                ) : (
                  insights.landingPages.map((lp) => (
                    <div
                      key={lp.path}
                      className="flex items-center justify-between py-1 border-b border-white/[0.05]"
                    >
                      <span className="font-mono text-[11px] text-[#F1F6FF] truncate">{lp.path}</span>
                      <span className="font-mono tabular-nums text-[#59F6DB] shrink-0">
                        {lp.count} <span className="text-[10px] text-[#A3B4CD]">({lp.pct}%)</span>
                      </span>
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-1">
                <div className="text-[11px] text-[#A3B4CD]">{copy.tzLabel}</div>
                {insights.timezones.length === 0 ? (
                  <p className="text-[11px] text-[#A3B4CD]">—</p>
                ) : (
                  insights.timezones.map((tz) => (
                    <div
                      key={tz.label}
                      className="flex items-center justify-between py-1 border-b border-white/[0.05]"
                    >
                      <span className="font-mono text-[11px] text-[#F1F6FF] truncate">{tz.label}</span>
                      <span className="font-mono tabular-nums text-[#59F6DB] shrink-0">
                        {tz.count}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* WHEN Section */}
      <div className="space-y-3">
        <div className="text-xs font-semibold text-[#59F6DB]">
          {copy.whenHeading}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* 24-Hour Peak Hours Chart */}
          <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-semibold text-[#F1F6FF] inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
                <span>{copy.hourlyTitle}</span>
              </h4>
              {insights.peakHour && (
                <span className="text-[10px] font-mono tabular-nums text-[#59F6DB]">
                  Peak {String(insights.peakHour.hour).padStart(2, '0')}:00
                </span>
              )}
            </div>
            <div className="flex items-end gap-0.5 h-28 pt-2">
              {insights.hourlyDistribution.map((h) => {
                const isPeak = Boolean(insights.peakHour && insights.peakHour.hour === h.hour && h.count > 0);
                const heightPct = h.count > 0 ? Math.max(8, Math.round((h.count / maxHourCount) * 100)) : 2;
                return (
                  <div
                    key={h.hour}
                    className="flex-1 flex flex-col items-center justify-end h-full group"
                    title={`${h.label} — ${h.count}`}
                  >
                    <div
                      className={`w-full rounded-t transition-colors ${
                        isPeak
                          ? 'bg-gradient-to-t from-[#59F6DB] to-[#59F6DB]'
                          : h.count > 0
                            ? 'bg-[#59F6DB]/50 group-hover:bg-[#59F6DB]'
                            : 'bg-white/[0.06]'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                );
              })}
            </div>
            <div className="flex justify-between text-[9px] font-mono text-[#A3B4CD] pt-1 border-t border-white/[0.06]">
              <span>00</span>
              <span>06</span>
              <span>12</span>
              <span>18</span>
              <span>23</span>
            </div>
          </div>

          {/* Weekday Distribution */}
          <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-semibold text-[#F1F6FF]">{copy.weekdayTitle}</h4>
              {insights.peakWeekday && (
                <span className="text-[10px] font-mono text-[#59F6DB]">
                  {wdLabels[insights.peakWeekday.weekday]}
                </span>
              )}
            </div>
            <div className="flex items-end gap-2 h-28 pt-2">
              {insights.weekdayDistribution.map((w) => {
                const isPeak = Boolean(insights.peakWeekday && insights.peakWeekday.weekday === w.weekday && w.count > 0);
                const heightPct = w.count > 0 ? Math.max(10, Math.round((w.count / maxWeekdayCount) * 100)) : 2;
                return (
                  <div
                    key={w.weekday}
                    className="flex-1 flex flex-col items-center justify-end h-full gap-1"
                    title={`${wdLabels[w.weekday]} — ${w.count}`}
                  >
                    <div
                      className={`w-full rounded-t transition-colors ${
                        isPeak
                          ? 'bg-gradient-to-t from-[#22C55E] to-[#57EDC4]'
                          : w.count > 0
                            ? 'bg-[#59F6DB]/55'
                            : 'bg-white/[0.06]'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                );
              })}
            </div>
            <div className="flex justify-between text-[9px] font-mono text-[#A3B4CD] pt-1 border-t border-white/[0.06]">
              {wdLabels.map((lbl) => (
                <span key={lbl} className="flex-1 text-center">{lbl}</span>
              ))}
            </div>
          </div>

          {/* 14-Day Activity Trend */}
          <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-semibold text-[#F1F6FF] inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
                <span>{copy.dailyTitle}</span>
              </h4>
              <div className="flex items-center gap-2 text-[10px] text-[#A3B4CD]">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-sm bg-[#59F6DB]" aria-hidden="true" />
                  {copy.dailyLegendVisits}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-sm bg-white/25" aria-hidden="true" />
                  {copy.dailyLegendEvents}
                </span>
              </div>
            </div>
            <div className="flex items-end gap-1 h-28 pt-2">
              {insights.dailyTrend.map((day) => {
                const eventsH = day.events > 0 ? Math.max(8, Math.round((day.events / maxDayValue) * 100)) : 2;
                const visitsH = day.visits > 0 ? Math.max(8, Math.round((day.visits / maxDayValue) * 100)) : 0;
                return (
                  <div
                    key={day.dateKey}
                    className="flex-1 flex flex-col items-center justify-end h-full relative group"
                    title={`${day.label} — ${day.visits} ${copy.dailyLegendVisits} / ${day.events} ${copy.dailyLegendEvents}`}
                  >
                    <div
                      className="w-full rounded-t bg-white/15 group-hover:bg-white/25 relative overflow-hidden transition-colors"
                      style={{ height: `${eventsH}%` }}
                    >
                      {visitsH > 0 && (
                        <div
                          className="w-full absolute bottom-0 left-0 right-0 bg-gradient-to-t from-[#B68A1E] to-[#59F6DB] rounded-t"
                          style={{ height: `${Math.min(100, Math.round((day.visits / Math.max(1, day.events)) * 100))}%` }}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex justify-between text-[9px] font-mono text-[#A3B4CD] pt-1 border-t border-white/[0.06]">
              <span>{insights.dailyTrend[0]?.label ?? ''}</span>
              <span>{insights.dailyTrend[6]?.label ?? ''}</span>
              <span>{insights.dailyTrend[13]?.label ?? ''}</span>
            </div>
          </div>
        </div>

        {/* 7x24 Arrival Heatmap */}
        <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-4 space-y-2.5 overflow-x-auto">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-semibold text-[#F1F6FF]">{copy.heatmapTitle}</h4>
              <p className="text-[11px] text-[#A3B4CD]">{copy.heatmapSub}</p>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-[#A3B4CD]">
              <span>{lang === 'en' ? 'Low' : 'Basso'}</span>
              <span className="h-3 w-3 rounded-sm bg-white/[0.05]" aria-hidden="true" />
              <span className="h-3 w-3 rounded-sm bg-[#59F6DB]/25" aria-hidden="true" />
              <span className="h-3 w-3 rounded-sm bg-[#59F6DB]/55" aria-hidden="true" />
              <span className="h-3 w-3 rounded-sm bg-[#59F6DB]" aria-hidden="true" />
              <span>{lang === 'en' ? 'Peak' : 'Picco'}</span>
            </div>
          </div>
          <div className="min-w-[540px] space-y-1">
            {insights.weekdayHourHeatmap.map((row, wdIdx) => (
              <div key={wdIdx} className="grid grid-cols-[36px_repeat(24,minmax(0,1fr))] gap-1 items-center">
                <span className="text-[10px] font-mono text-[#A3B4CD]">{wdLabels[wdIdx]}</span>
                {row.map((val, hrIdx) => {
                  const ratio = insights.maxHeatmapCell > 0 ? val / insights.maxHeatmapCell : 0;
                  const cellClass =
                    val === 0
                      ? 'bg-white/[0.04]'
                      : ratio >= 0.75
                        ? 'bg-[#59F6DB]'
                        : ratio >= 0.4
                          ? 'bg-[#59F6DB]/65'
                          : 'bg-[#59F6DB]/30';
                  return (
                    <div
                      key={hrIdx}
                      title={`${wdLabels[wdIdx]} ${String(hrIdx).padStart(2, '0')}:00 — ${val} ${lang === 'en' ? 'visits' : 'visite'}`}
                      className={`h-4 rounded-[3px] transition-opacity hover:opacity-80 ${cellClass}`}
                    />
                  );
                })}
              </div>
            ))}
            <div className="grid grid-cols-[36px_repeat(24,minmax(0,1fr))] gap-1 pt-1 text-[9px] font-mono text-[#A3B4CD]">
              <span />
              {Array.from({ length: 24 }, (_, h) => (
                <span key={h} className="text-center">
                  {h % 3 === 0 ? String(h).padStart(2, '0') : ''}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
