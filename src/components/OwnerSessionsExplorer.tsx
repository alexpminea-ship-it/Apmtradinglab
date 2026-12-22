import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  Filter,
  Monitor,
  Search,
  Smartphone,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import type {
  AppLanguage,
  OwnerUserRecord,
  TrackableSection,
  TrackingEventRecord,
  TrafficSourceChannel,
} from '../types/trading';
import {
  buildVisitorJourneys,
  filterEventsByRange,
  formatSessionDuration,
  getRegistrationTriggerLabel,
  getTrafficChannelLabel,
  resolveExactSourceApp,
  TRAFFIC_CHANNEL_VALUES,
  type VisitorJourneySession,
  type VisitorRangeKey,
} from '../utils/visitorTelemetry';
import { countryCodeToFlag, formatCountryLabel } from '../services/visitorGeoService';
import { buildCsvDocument } from '../utils/admin';

interface OwnerSessionsExplorerProps {
  events: TrackingEventRecord[];
  userLookup: Map<string, OwnerUserRecord>;
  lang: AppLanguage;
  range: VisitorRangeKey;
  onRangeChange: (next: VisitorRangeKey) => void;
  sectionLabel: (sec: TrackableSection) => string;
  eventTypeLabel: (type: TrackingEventRecord['eventType']) => string;
  readOnly: boolean;
}

type OutcomeFilter =
  | 'all'
  | 'visited_reg'
  | 'abandoned_reg'
  | 'abandoned_auth'
  | 'registered'
  | 'partner_click'
  | 'strategy'
  | 'multi_page';
type DeviceFilter = 'all' | 'mobile' | 'desktop';
type ReturningFilter = 'all' | 'new' | 'returning';

function formatTimeShort(iso: string): string {
  if (!iso || iso.startsWith('1970-')) return '—';
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso.slice(5, 16);
  }
}

function formatClockSeconds(iso: string): string {
  if (!iso || iso.startsWith('1970-')) return '—';
  try {
    return new Date(iso).toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return iso.slice(11, 19);
  }
}

function triggerCsv(filename: string, csvText: string): void {
  const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const OwnerSessionsExplorer: React.FC<OwnerSessionsExplorerProps> = ({
  events,
  userLookup,
  lang,
  range,
  onRangeChange,
  sectionLabel,
  eventTypeLabel,
  readOnly,
}) => {
  const [search, setSearch] = useState('');
  const [channelFilter, setChannelFilter] = useState<TrafficSourceChannel | 'all'>('all');
  const [outcomeFilter, setOutcomeFilter] = useState<OutcomeFilter>('all');
  const [deviceFilter, setDeviceFilter] = useState<DeviceFilter>('all');
  const [returningFilter, setReturningFilter] = useState<ReturningFilter>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const rangedEvents = useMemo(() => filterEventsByRange(events, range), [events, range]);
  const allJourneys = useMemo(() => buildVisitorJourneys(rangedEvents), [rangedEvents]);

  const filteredJourneys = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allJourneys.filter((s) => {
      if (channelFilter !== 'all' && s.sourceChannel !== channelFilter) return false;
      if (deviceFilter !== 'all' && s.deviceType !== deviceFilter) return false;
      if (returningFilter === 'new' && s.isReturning) return false;
      if (returningFilter === 'returning' && !s.isReturning) return false;
      if (outcomeFilter === 'visited_reg' && !s.visitedRegistration) return false;
      if (outcomeFilter === 'abandoned_reg' && !s.abandonedRegistration) return false;
      if (outcomeFilter === 'abandoned_auth' && s.registrationStatus !== 'abandoned_auth') return false;
      if (outcomeFilter === 'partner_click' && !s.hasPartnerClick) return false;
      if (outcomeFilter === 'registered' && !s.hasRegistered) return false;
      if (outcomeFilter === 'strategy' && !s.hasStrategySaved) return false;
      if (outcomeFilter === 'multi_page' && s.distinctSections < 2) return false;
      if (!q) return true;
      const matchedUser = s.userId !== 'guest' ? userLookup.get(s.userId) : undefined;
      return (
        s.city.toLowerCase().includes(q) ||
        s.region.toLowerCase().includes(q) ||
        s.countryName.toLowerCase().includes(q) ||
        s.countryCode.toLowerCase().includes(q) ||
        s.sourceChannel.toLowerCase().includes(q) ||
        resolveExactSourceApp(s, lang).label.toLowerCase().includes(q) ||
        s.referrerHost.toLowerCase().includes(q) ||
        s.utmSource.toLowerCase().includes(q) ||
        s.utmCampaign.toLowerCase().includes(q) ||
        s.refCode.toLowerCase().includes(q) ||
        s.os.toLowerCase().includes(q) ||
        s.browser.toLowerCase().includes(q) ||
        s.visitorId.toLowerCase().includes(q) ||
        s.landingPath.toLowerCase().includes(q) ||
        (matchedUser?.displayName ?? '').toLowerCase().includes(q) ||
        (matchedUser?.email ?? '').toLowerCase().includes(q) ||
        s.steps.some((st) => st.section.toLowerCase().includes(q) || st.detail.toLowerCase().includes(q))
      );
    });
  }, [allJourneys, search, channelFilter, deviceFilter, returningFilter, outcomeFilter, userLookup]);

  const handleExportJourneys = () => {
    const csv = buildCsvDocument(
      [
        'Session ID',
        'Inizio',
        'Durata (s)',
        'Visitatore / Utente',
        'Nuovo / Ritorno',
        'Canale',
        'Social / App Esatta',
        'Metodo Rilevazione',
        'Referrer',
        'UTM Source',
        'UTM Campaign',
        'Codice Ref',
        'Paese',
        'Città',
        'Fuso Orario',
        'Landing Path',
        'Dispositivo',
        'OS',
        'Browser',
        'Lingua',
        'Eventi',
        'Sezioni Uniche',
        'Stato Registrazione',
        'Pulsante Registrazione',
        'Click PU Prime',
        'Strategia Salvata',
        'Percorso',
      ],
      filteredJourneys.map((s) => {
        const u = s.userId !== 'guest' ? userLookup.get(s.userId) : undefined;
        const pathSeq = s.steps
          .map((st) => `${eventTypeLabel(st.eventType)}:${sectionLabel(st.section)}`)
          .join(' -> ');
        const exact = resolveExactSourceApp(s, lang);
        const regStatusLabel =
          s.registrationStatus === 'registered'
            ? 'Registrato'
            : s.registrationStatus === 'abandoned_auth'
              ? 'Abbandono Google Sign-In'
              : s.registrationStatus === 'viewed_only'
                ? 'Visto Registrazione (Non iscritto)'
                : 'No';
        return [
          s.sessionId,
          s.startedAtIso,
          s.durationSec,
          u ? `${u.displayName} (${u.email})` : s.visitorId,
          s.isReturning ? 'Ritorno' : 'Nuovo',
          getTrafficChannelLabel(s.sourceChannel, lang),
          exact.label,
          exact.methodLabel,
          s.referrerHost,
          s.utmSource,
          s.utmCampaign,
          s.refCode,
          formatCountryLabel(s.countryCode, s.countryName, lang),
          [s.city, s.region].filter(Boolean).join(', '),
          s.timezone,
          s.landingPath,
          s.deviceType,
          s.os,
          s.browser,
          s.language,
          s.eventCount,
          s.distinctSections,
          regStatusLabel,
          s.registrationTrigger ? getRegistrationTriggerLabel(s.registrationTrigger, lang) : '',
          s.hasPartnerClick ? 'Sì' : 'No',
          s.hasStrategySaved ? 'Sì' : 'No',
          pathSeq,
        ];
      })
    );
    triggerCsv('apm-session-journeys-export.csv', csv);
  };

  const renderOutcomeSummary = (s: VisitorJourneySession) => {
    const parts: string[] = [];
    if (s.hasRegistered) parts.push(lang === 'en' ? 'Signup' : 'Registrato');
    else if (s.registrationStatus === 'abandoned_auth') {
      parts.push(lang === 'en' ? 'Dropped Google' : 'Abbandono Google');
    } else if (s.registrationStatus === 'viewed_only') {
      parts.push(lang === 'en' ? 'Viewed Reg.' : 'Visto Reg.');
    }
    if (s.hasPartnerClick) parts.push('PU Prime');
    if (s.hasStrategySaved) parts.push(lang === 'en' ? 'Strategy' : 'Strategia');
    if (parts.length === 0) {
      return (
        <span className="text-[11px] text-[#A3B4CD] font-mono tabular-nums">
          {s.distinctSections} {lang === 'en' ? (s.distinctSections === 1 ? 'page' : 'pages') : 'sez.'}
        </span>
      );
    }
    const toneClass = s.hasRegistered
      ? 'text-[#57EDC4]'
      : s.registrationStatus === 'abandoned_auth'
        ? 'text-[#FF8AA3]'
        : s.registrationStatus === 'viewed_only'
          ? 'text-[#FCD34D]'
          : 'text-[#59F6DB]';
    return (
      <span className={`text-[11px] font-medium ${toneClass}`}>
        {parts.join(' · ')}
      </span>
    );
  };

  const copy =
    lang === 'en'
      ? {
          title: 'Session Journeys Explorer',
          subtitle: 'Click any session row to expand its chronological page-by-page timeline.',
          allSources: 'All Sources',
          allOutcomes: 'All Outcomes',
          outcomeVisitedReg: 'Opened Registration (All)',
          outcomeAbandonedReg: 'Abandoned Registration',
          outcomeAbandonedAuth: 'Dropped Google Sign-In',
          outcomeClick: 'PU Prime Click',
          outcomeReg: 'Registered',
          outcomeStrat: 'Strategy Saved',
          outcomeMulti: 'Multi-page (2+)',
          allDevices: 'All Devices',
          allVisitors: 'New & Returning',
          newOnly: 'New only',
          retOnly: 'Returning only',
          searchPlaceholder: 'Search city, source, UTM, user, section...',
          exportCsv: 'Export CSV',
          empty: 'No sessions match these filters.',
          colStart: 'Start / Duration',
          colPerson: 'Visitor / User',
          colSource: 'Source / Landing',
          colLocation: 'Location',
          colDevice: 'Device / OS',
          colSteps: 'Steps / Outcome',
          timelineTitle: 'Chronological session steps',
        }
      : {
          title: 'Percorsi Sessione (User Journeys)',
          subtitle: 'Clicca su una sessione per espandere la timeline cronologica esatta di pagine ed eventi.',
          allSources: 'Tutti i canali',
          allOutcomes: 'Tutti gli esiti',
          outcomeVisitedReg: 'Andati su Registrazione (Tutti)',
          outcomeAbandonedReg: 'Abbandono Registrazione (Non iscritti)',
          outcomeAbandonedAuth: 'Click Google non completato',
          outcomeClick: 'Con Click PU Prime',
          outcomeReg: 'Iscrizione Completata',
          outcomeStrat: 'Con Strategia',
          outcomeMulti: 'Multi-pagina (2+)',
          allDevices: 'Tutti i dispositivi',
          allVisitors: 'Nuovi e di ritorno',
          newOnly: 'Solo nuovi',
          retOnly: 'Solo di ritorno',
          searchPlaceholder: 'Cerca città, canale, UTM, email, sezione...',
          exportCsv: 'Esporta Percorsi CSV',
          empty: 'Nessuna sessione corrisponde ai filtri selezionati.',
          colStart: 'Inizio / Durata',
          colPerson: 'Visitatore / Utente',
          colSource: 'Origine / Landing',
          colLocation: 'Località',
          colDevice: 'Dispositivo / OS',
          colSteps: 'Passi / Esito',
          timelineTitle: 'Sequenza cronologica della sessione',
        };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-[#F1F6FF]">
            {copy.title}
          </h3>
          <p className="text-xs text-[#A3B4CD] mt-0.5">{copy.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg bg-[#080E1B] p-1 border border-white/[0.08]">
            {(['24h', '7d', '30d', 'all'] as VisitorRangeKey[]).map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={range === key}
                onClick={() => onRangeChange(key)}
                className={`min-h-[30px] px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors ${
                  range === key
                    ? 'bg-[#59F6DB]/20 text-[#59F6DB] font-semibold'
                    : 'text-[#A3B4CD] hover:text-[#F1F6FF]'
                }`}
              >
                {key === 'all' ? (lang === 'en' ? 'All' : 'Tutto') : key === '7d' ? (lang === 'en' ? '7d' : '7g') : key === '30d' ? (lang === 'en' ? '30d' : '30g') : '24h'}
              </button>
            ))}
          </div>

          {!readOnly && filteredJourneys.length > 0 && (
            <button
              type="button"
              onClick={handleExportJourneys}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#080E1B] border border-white/[0.08] hover:border-[#59F6DB]/50 text-xs font-medium text-[#F1F6FF] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Download className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
              <span>{copy.exportCsv}</span>
            </button>
          )}
        </div>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search
            className="h-3.5 w-3.5 text-[#A3B4CD] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={copy.searchPlaceholder}
            aria-label={copy.searchPlaceholder}
            className="w-full min-h-[38px] pl-9 pr-3 py-1.5 rounded-lg bg-[#080E1B] border border-white/[0.08] text-xs text-[#F1F6FF] placeholder-[#8EA2BF]/70 focus:outline-none focus:border-[#59F6DB]"
          />
        </div>

        <div className="inline-flex items-center gap-1.5 text-[11px] text-[#A3B4CD]">
          <Filter className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
        </div>

        <select
          value={channelFilter}
          onChange={(e) => setChannelFilter(e.target.value as TrafficSourceChannel | 'all')}
          aria-label={copy.allSources}
          className="min-h-[38px] px-2.5 rounded-lg bg-[#080E1B] border border-white/[0.08] text-xs text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
        >
          <option value="all">{copy.allSources}</option>
          {TRAFFIC_CHANNEL_VALUES.map((ch) => (
            <option key={ch} value={ch}>
              {getTrafficChannelLabel(ch, lang)}
            </option>
          ))}
        </select>

        <select
          value={outcomeFilter}
          onChange={(e) => setOutcomeFilter(e.target.value as OutcomeFilter)}
          aria-label={copy.allOutcomes}
          className="min-h-[38px] px-2.5 rounded-lg bg-[#080E1B] border border-white/[0.08] text-xs text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
        >
          <option value="all">{copy.allOutcomes}</option>
          <option value="visited_reg">{copy.outcomeVisitedReg}</option>
          <option value="abandoned_reg">{copy.outcomeAbandonedReg}</option>
          <option value="abandoned_auth">{copy.outcomeAbandonedAuth}</option>
          <option value="registered">{copy.outcomeReg}</option>
          <option value="partner_click">{copy.outcomeClick}</option>
          <option value="strategy">{copy.outcomeStrat}</option>
          <option value="multi_page">{copy.outcomeMulti}</option>
        </select>

        <select
          value={deviceFilter}
          onChange={(e) => setDeviceFilter(e.target.value as DeviceFilter)}
          aria-label={copy.allDevices}
          className="min-h-[38px] px-2.5 rounded-lg bg-[#080E1B] border border-white/[0.08] text-xs text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
        >
          <option value="all">{copy.allDevices}</option>
          <option value="mobile">Mobile</option>
          <option value="desktop">Desktop</option>
        </select>

        <select
          value={returningFilter}
          onChange={(e) => setReturningFilter(e.target.value as ReturningFilter)}
          aria-label={copy.allVisitors}
          className="min-h-[38px] px-2.5 rounded-lg bg-[#080E1B] border border-white/[0.08] text-xs text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
        >
          <option value="all">{copy.allVisitors}</option>
          <option value="new">{copy.newOnly}</option>
          <option value="returning">{copy.retOnly}</option>
        </select>

        <span className="text-[11px] font-mono tabular-nums text-[#A3B4CD] ml-auto">
          {filteredJourneys.length} {lang === 'en' ? 'sessions' : 'sessioni'}
        </span>
      </div>

      {/* Sessions Table */}
      {filteredJourneys.length === 0 ? (
        <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-8 text-center text-xs text-[#A3B4CD]">
          {copy.empty}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#080E1B]">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/[0.08] text-[11px] text-[#A3B4CD] bg-[#0E1728]">
                <th className="py-2.5 px-3 w-8" aria-label="Expand" />
                <th className="py-2.5 px-3 font-medium">{copy.colStart}</th>
                <th className="py-2.5 px-3 font-medium">{copy.colPerson}</th>
                <th className="py-2.5 px-3 font-medium">{copy.colSource}</th>
                <th className="py-2.5 px-3 font-medium">{copy.colLocation}</th>
                <th className="py-2.5 px-3 font-medium">{copy.colDevice}</th>
                <th className="py-2.5 px-3 font-medium text-right">{copy.colSteps}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {filteredJourneys.slice(0, 120).map((s) => {
                const isOpen = expandedId === s.sessionId;
                const matchedUser = s.userId !== 'guest' ? userLookup.get(s.userId) : undefined;
                const placeSub = [s.city, s.region].filter(Boolean).join(', ');
                const flag = countryCodeToFlag(s.countryCode);
                const countryLabel = formatCountryLabel(s.countryCode, s.countryName, lang);
                const exact = resolveExactSourceApp(s, lang);

                return (
                  <React.Fragment key={s.sessionId}>
                    <tr
                      onClick={() => setExpandedId(isOpen ? null : s.sessionId)}
                      className={`cursor-pointer transition-colors ${
                        isOpen ? 'bg-[#59F6DB]/[0.06]' : 'hover:bg-white/[0.025]'
                      }`}
                    >
                      <td className="py-2.5 px-3 text-[#A3B4CD]">
                        {isOpen ? (
                          <ChevronDown className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="font-mono tabular-nums text-[#F1F6FF]">
                          {formatTimeShort(s.startedAtIso)}
                        </div>
                        <div className="text-[10px] font-mono tabular-nums text-[#A3B4CD] inline-flex items-center gap-1">
                          <Clock className="h-2.5 w-2.5" aria-hidden="true" />
                          <span>{formatSessionDuration(s.startedAtMs, s.lastSeenAtMs)}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="font-medium text-[#F1F6FF]">
                          {matchedUser
                            ? matchedUser.displayName
                            : s.userId !== 'guest'
                              ? s.userId.slice(0, 12)
                              : s.visitorId.slice(0, 12)}
                        </div>
                        <div className="text-[10px] text-[#A3B4CD]">
                          {matchedUser && !readOnly ? matchedUser.email : s.isReturning ? (lang === 'en' ? 'Returning visitor' : 'Visitatore di ritorno') : (lang === 'en' ? 'New visitor' : 'Nuovo visitatore')}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="text-[#59F6DB] font-medium">
                          {exact.label}
                        </div>
                        <div className="text-[10px] text-[#A3B4CD] max-w-[190px] truncate">
                          {exact.methodLabel}
                          {s.refCode
                            ? ` · ref: ${s.refCode}`
                            : s.utmCampaign
                              ? ` · utm: ${s.utmCampaign}`
                              : s.referrerHost !== 'direct'
                                ? ` · ${s.referrerHost}`
                                : s.landingPath && s.landingPath !== '/'
                                  ? ` · ${s.landingPath}`
                                  : ''}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="text-[#F1F6FF]">
                          <span aria-hidden="true" className="mr-1.5">{flag}</span>
                          {countryLabel}
                        </div>
                        {(placeSub || s.timezone) && (
                          <div className="text-[10px] text-[#A3B4CD] truncate max-w-[160px]">
                            {placeSub || s.timezone}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-[#A3B4CD]">
                        <div className="inline-flex items-center gap-1.5 text-[#F1F6FF]">
                          {s.deviceType === 'mobile' ? (
                            <Smartphone className="h-3 w-3 text-[#59F6DB]" aria-hidden="true" />
                          ) : (
                            <Monitor className="h-3 w-3 text-[#59F6DB]" aria-hidden="true" />
                          )}
                          <span>{s.deviceType === 'mobile' ? 'Mobile' : 'Desktop'}</span>
                          <span aria-hidden="true" className="text-white/25">·</span>
                          <span className="font-mono uppercase text-[10px]">{s.language}</span>
                        </div>
                        {(s.os || s.browser) && (
                          <div className="text-[10px] text-[#A3B4CD]">
                            {[s.os, s.browser].filter(Boolean).join(' · ')}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-right">
                        <div className="font-mono tabular-nums text-[#F1F6FF]">
                          {s.eventCount} {lang === 'en' ? 'ev.' : 'ev.'}
                        </div>
                        <div>{renderOutcomeSummary(s)}</div>
                      </td>
                    </tr>

                    {isOpen && (
                      <tr className="bg-[#060B15]">
                        <td colSpan={7} className="px-4 py-3 border-t border-white/[0.06]">
                          <div className="space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                              <span className="font-semibold text-[#59F6DB]">
                                {copy.timelineTitle}
                              </span>
                              <span className="font-mono text-[#A3B4CD]">
                                {exact.label} · {exact.methodLabel}
                                {' · '}Landing: {s.landingPath}
                                {s.timezone ? ` · ${s.timezone}` : ''}
                                {s.referrerHost !== 'direct' ? ` · ${s.referrerHost}` : ''}
                              </span>
                            </div>

                            <ol className="divide-y divide-white/[0.05] border-t border-white/[0.06]">
                              {s.steps.map((st, idx) => (
                                <li
                                  key={st.id}
                                  className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <span className="font-mono tabular-nums text-[10px] text-[#A3B4CD] w-5 shrink-0">
                                      {idx + 1}.
                                    </span>
                                    <span className="font-mono tabular-nums text-[11px] text-[#A3B4CD] shrink-0">
                                      {formatClockSeconds(st.createdAtIso)}
                                    </span>
                                    <span
                                      className={`font-medium shrink-0 inline-flex items-center gap-1 ${
                                        st.eventType === 'partner_click' || st.eventType === 'user_registered'
                                          ? 'text-[#57EDC4]'
                                          : st.eventType === 'registration_abandoned'
                                            ? 'text-[#FF8AA3]'
                                            : st.eventType === 'registration_view' || st.eventType === 'registration_started'
                                              ? 'text-[#59F6DB]'
                                              : st.eventType === 'visit'
                                                ? 'text-[#59F6DB]'
                                                : 'text-[#F1F6FF]'
                                      }`}
                                    >
                                      {st.eventType === 'partner_click' && (
                                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                      )}
                                      {st.eventType === 'user_registered' && (
                                        <UserPlus className="h-3 w-3" aria-hidden="true" />
                                      )}
                                      {st.eventType === 'user_login' && (
                                        <UserCheck className="h-3 w-3" aria-hidden="true" />
                                      )}
                                      <span>{eventTypeLabel(st.eventType)}</span>
                                    </span>
                                    <span className="text-[#A3B4CD]" aria-hidden="true">→</span>
                                    <span className="text-[#F1F6FF] truncate">
                                      {sectionLabel(st.section)}
                                    </span>
                                  </div>
                                  {st.detail && (
                                    <span className="font-mono text-[10px] text-[#A3B4CD] truncate max-w-[220px]">
                                      {st.detail}
                                    </span>
                                  )}
                                </li>
                              ))}
                            </ol>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
