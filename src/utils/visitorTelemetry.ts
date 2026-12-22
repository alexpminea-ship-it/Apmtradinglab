import type { AppLanguage, TrackingEventRecord, TrafficSourceChannel } from '../types/trading';

export const TRAFFIC_CHANNEL_VALUES: readonly TrafficSourceChannel[] = [
  'direct',
  'instagram',
  'tiktok',
  'telegram',
  'youtube',
  'x',
  'facebook',
  'whatsapp',
  'google',
  'bing',
  'referral_link',
  'other',
] as const;

const VALID_CHANNEL_SET = new Set<string>(TRAFFIC_CHANNEL_VALUES);

const ATTRIBUTION_SESSION_KEY = 'apm_entry_attribution_v1';
const RETURNING_VISITOR_FLAG_KEY = 'apm_seen_before_v1';

export interface EntryAttribution {
  referrerHost: string;
  sourceChannel: TrafficSourceChannel;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  refCode: string;
  landingPath: string;
}

export interface ClientEnvironmentInfo {
  deviceType: 'desktop' | 'mobile';
  os: string;
  browser: string;
  timezone: string;
}

export function sanitizeShortText(raw: unknown, maxLen: number): string {
  return String(raw ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function normalizeTrafficChannel(raw: unknown): TrafficSourceChannel {
  const val = String(raw ?? '').trim().toLowerCase();
  return (VALID_CHANNEL_SET.has(val) ? val : 'direct') as TrafficSourceChannel;
}

export function parseReferrerIdentifier(rawReferrer: string): string {
  const raw = String(rawReferrer ?? '').trim();
  if (!raw) return 'direct';
  if (/^android-app:\/\//i.test(raw)) {
    const pkg = raw
      .replace(/^android-app:\/\//i, '')
      .split('/')[0]
      .trim()
      .toLowerCase();
    if (!pkg) return 'direct';
    if (pkg.includes('instagram.barcelona') || pkg.includes('threads')) return 'app:threads';
    if (pkg.includes('instagram')) return 'app:instagram';
    if (pkg.includes('musically') || pkg.includes('tiktok') || pkg.includes('trill')) return 'app:tiktok';
    if (pkg.includes('telegram')) return 'app:telegram';
    if (pkg.includes('whatsapp')) return 'app:whatsapp';
    if (pkg.includes('facebook.orca') || pkg.includes('messenger')) return 'app:messenger';
    if (pkg.includes('facebook')) return 'app:facebook';
    if (pkg.includes('youtube')) return 'app:youtube';
    if (pkg.includes('twitter') || pkg === 'com.x.android') return 'app:x';
    if (pkg.includes('discord')) return 'app:discord';
    if (pkg.includes('linkedin')) return 'app:linkedin';
    if (pkg.includes('reddit')) return 'app:reddit';
    if (pkg.includes('snapchat')) return 'app:snapchat';
    if (pkg.includes('pinterest')) return 'app:pinterest';
    if (pkg.includes('google.android.gm')) return 'app:gmail';
    if (pkg.includes('google.android.googlequicksearchbox')) return 'app:google';
    return sanitizeShortText(`app:${pkg}`, 120);
  }
  try {
    const refUrl = new URL(raw);
    if (refUrl.hostname) {
      if (typeof window !== 'undefined' && refUrl.hostname === window.location.hostname) {
        return 'direct';
      }
      return sanitizeShortText(refUrl.hostname.toLowerCase(), 120) || 'direct';
    }
  } catch {
    // ignore invalid URL
  }
  return 'direct';
}

export function detectSocialClickIdSource(params: URLSearchParams): string {
  if (params.get('igshid') || params.get('igsh')) return 'instagram_share';
  if (params.get('ttclid')) return 'tiktok_click';
  if (params.get('fbclid')) return 'meta_fbclid';
  if (params.get('twclid')) return 'x_click';
  if (params.get('gclid') || params.get('gbraid') || params.get('wbraid')) return 'google_ads';
  if (params.get('msclkid')) return 'bing_ads';
  if (params.get('li_fat_id')) return 'linkedin_ads';
  if (params.get('scid')) return 'snapchat_ads';
  return '';
}

function classifyFromBrowserUa(browser?: string): TrafficSourceChannel | null {
  const b = String(browser ?? '').trim().toLowerCase();
  if (!b) return null;
  if (b.includes('instagram')) return 'instagram';
  if (b.includes('threads')) return 'instagram';
  if (b.includes('tiktok')) return 'tiktok';
  if (b.includes('telegram')) return 'telegram';
  if (b.includes('whatsapp')) return 'whatsapp';
  if (b.includes('facebook') || b.includes('messenger')) return 'facebook';
  if (b.includes('youtube')) return 'youtube';
  if (b === 'x app' || b.includes('twitter')) return 'x';
  if (b.includes('google app')) return 'google';
  if (
    b.includes('discord') ||
    b.includes('linkedin') ||
    b.includes('reddit') ||
    b.includes('snapchat') ||
    b.includes('pinterest') ||
    b.includes('gmail')
  ) {
    return 'other';
  }
  return null;
}

export function classifyTrafficSource(input: {
  referrerHost?: string;
  utmSource?: string;
  utmMedium?: string;
  refCode?: string;
  browser?: string;
}): TrafficSourceChannel {
  const refHost = String(input.referrerHost ?? '').trim().toLowerCase();
  const utmSrc = String(input.utmSource ?? '').trim().toLowerCase();
  const utmMed = String(input.utmMedium ?? '').trim().toLowerCase();
  const refCode = String(input.refCode ?? '').trim();

  // 1. Check explicit UTM source or click-ID marker first (highest signal)
  if (utmSrc) {
    if (/insta|(^ig$)|threads/.test(utmSrc)) return 'instagram';
    if (/tiktok|(^tt$)/.test(utmSrc)) return 'tiktok';
    if (/telegram|(^tg$)|t\.me/.test(utmSrc)) return 'telegram';
    if (/youtube|youtu|(^yt$)/.test(utmSrc)) return 'youtube';
    if (/twitter|(^x$)|(^x_click$)|x\.com/.test(utmSrc)) return 'x';
    if (/facebook|(^fb$)|meta|messenger/.test(utmSrc)) return 'facebook';
    if (/whatsapp|(^wa$)/.test(utmSrc)) return 'whatsapp';
    if (/google/.test(utmSrc)) return 'google';
    if (/bing|duckduckgo/.test(utmSrc)) return 'bing';
    if (/ref|invite|referral/.test(utmSrc) || utmMed === 'referral') return 'referral_link';
    if (/discord|linkedin|reddit|snapchat|pinterest|gmail|email|newsletter/.test(utmSrc)) return 'other';
  }

  // 2. Check referral link code (?ref=APM-...)
  if (refCode.length >= 4) {
    return 'referral_link';
  }

  // 3. Classify by referrer hostname or android-app:// identifier
  if (refHost && refHost !== 'direct') {
    if (refHost === 'app:instagram' || refHost === 'app:threads') return 'instagram';
    if (refHost === 'app:tiktok') return 'tiktok';
    if (refHost === 'app:telegram') return 'telegram';
    if (refHost === 'app:whatsapp') return 'whatsapp';
    if (refHost === 'app:facebook' || refHost === 'app:messenger') return 'facebook';
    if (refHost === 'app:youtube') return 'youtube';
    if (refHost === 'app:x') return 'x';
    if (refHost === 'app:google') return 'google';
    if (/(^|\.)instagram\.com$|^ig\.me$|(^|\.)threads\.net$|(^|\.)threads\.com$/.test(refHost)) return 'instagram';
    if (/(^|\.)tiktok\.com$/.test(refHost)) return 'tiktok';
    if (/(^|\.)t\.me$|(^|\.)telegram\.org$|(^|\.)telegram\.me$/.test(refHost)) return 'telegram';
    if (/(^|\.)youtube\.com$|(^|\.)youtu\.be$/.test(refHost)) return 'youtube';
    if (/(^|\.)x\.com$|(^|\.)twitter\.com$|^t\.co$/.test(refHost)) return 'x';
    if (/(^|\.)facebook\.com$|(^|\.)fb\.com$|(^|\.)fb\.me$|^fb\.watch$|(^|\.)messenger\.com$|^m\.me$/.test(refHost)) return 'facebook';
    if (/(^|\.)whatsapp\.com$|^wa\.me$/.test(refHost)) return 'whatsapp';
    if (/(^|\.)google\.[a-z.]{2,}$/.test(refHost)) return 'google';
    if (/(^|\.)bing\.com$|(^|\.)duckduckgo\.com$/.test(refHost)) return 'bing';
    return 'other';
  }

  // 4. Fallback: infer from in-app browser User-Agent when apps strip Referer
  const fromBrowser = classifyFromBrowserUa(input.browser);
  if (fromBrowser) {
    return fromBrowser;
  }

  return 'direct';
}

export function getTrafficChannelLabel(channel: TrafficSourceChannel, lang: AppLanguage = 'it'): string {
  const labels: Record<TrafficSourceChannel, { it: string; en: string; es: string }> = {
    direct: { it: 'Diretto', en: 'Direct', es: 'Directo' },
    instagram: { it: 'Instagram', en: 'Instagram', es: 'Instagram' },
    tiktok: { it: 'TikTok', en: 'TikTok', es: 'TikTok' },
    telegram: { it: 'Telegram', en: 'Telegram', es: 'Telegram' },
    youtube: { it: 'YouTube', en: 'YouTube', es: 'YouTube' },
    x: { it: 'X (Twitter)', en: 'X (Twitter)', es: 'X (Twitter)' },
    facebook: { it: 'Facebook', en: 'Facebook', es: 'Facebook' },
    whatsapp: { it: 'WhatsApp', en: 'WhatsApp', es: 'WhatsApp' },
    google: { it: 'Google', en: 'Google', es: 'Google' },
    bing: { it: 'Bing / DDG', en: 'Bing / DDG', es: 'Bing / DDG' },
    referral_link: { it: 'Link Referral', en: 'Referral Link', es: 'Enlace Referral' },
    other: { it: 'Altro Social / App', en: 'Other Social / App', es: 'Otro Social / App' },
  };
  return labels[channel]?.[lang] ?? channel;
}

export type ExactSourceCategory =
  | 'social'
  | 'messaging'
  | 'search'
  | 'referral'
  | 'email'
  | 'other'
  | 'direct';

export type ExactSourceMethod =
  | 'utm'
  | 'in_app'
  | 'referrer'
  | 'click_id'
  | 'ref_code'
  | 'direct';

export interface ExactSourceInfo {
  id: string;
  label: string;
  channel: TrafficSourceChannel;
  category: ExactSourceCategory;
  method: ExactSourceMethod;
  methodLabel: string;
}

function getMethodLabel(method: ExactSourceMethod, lang: AppLanguage): string {
  const map: Record<ExactSourceMethod, { it: string; en: string; es: string }> = {
    utm: { it: 'Link UTM', en: 'UTM Link', es: 'Enlace UTM' },
    in_app: { it: 'App in-app', en: 'In-app browser', es: 'App interna' },
    referrer: { it: 'Referrer web/app', en: 'Web/App referrer', es: 'Referrer' },
    click_id: { it: 'Click-ID social', en: 'Social Click-ID', es: 'Click-ID social' },
    ref_code: { it: 'Codice Referral', en: 'Referral Code', es: 'Código Referral' },
    direct: { it: 'Accesso diretto', en: 'Direct entry', es: 'Acceso directo' },
  };
  return map[method][lang];
}

export function resolveExactSourceApp(
  ev: {
    sourceChannel?: TrafficSourceChannel;
    referrerHost?: string;
    utmSource?: string;
    utmMedium?: string;
    refCode?: string;
    browser?: string;
  },
  lang: AppLanguage = 'it'
): ExactSourceInfo {
  const utm = String(ev.utmSource ?? '').trim().toLowerCase();
  const ref = String(ev.referrerHost ?? '').trim().toLowerCase();
  const browser = String(ev.browser ?? '').trim().toLowerCase();
  const refCode = String(ev.refCode ?? '').trim();
  const fallbackChannel = ev.sourceChannel
    ? normalizeTrafficChannel(ev.sourceChannel)
    : classifyTrafficSource({
        referrerHost: ref,
        utmSource: utm,
        utmMedium: ev.utmMedium,
        refCode,
        browser: ev.browser,
      });

  const make = (
    id: string,
    label: string,
    channel: TrafficSourceChannel,
    category: ExactSourceCategory,
    method: ExactSourceMethod
  ): ExactSourceInfo => ({
    id,
    label,
    channel,
    category,
    method,
    methodLabel: getMethodLabel(method, lang),
  });

  // 1. Click-ID markers saved into utmSource
  if (utm === 'instagram_share') return make('instagram_share', 'Instagram (Link / Storia)', 'instagram', 'social', 'click_id');
  if (utm === 'tiktok_click') return make('tiktok_click', 'TikTok (Click / Ads)', 'tiktok', 'social', 'click_id');
  if (utm === 'meta_fbclid') {
    if (browser.includes('instagram')) return make('instagram_app', 'Instagram App', 'instagram', 'social', 'in_app');
    if (browser.includes('messenger')) return make('messenger_app', 'Messenger App', 'facebook', 'messaging', 'in_app');
    return make('meta_fbclid', 'Facebook / Instagram (Meta)', 'facebook', 'social', 'click_id');
  }
  if (utm === 'x_click') return make('x_click', 'X / Twitter (Click)', 'x', 'social', 'click_id');
  if (utm === 'google_ads') return make('google_ads', 'Google Ads', 'google', 'search', 'click_id');
  if (utm === 'bing_ads') return make('bing_ads', 'Bing Ads', 'bing', 'search', 'click_id');
  if (utm === 'linkedin_ads') return make('linkedin_ads', 'LinkedIn Ads', 'other', 'social', 'click_id');
  if (utm === 'snapchat_ads') return make('snapchat_ads', 'Snapchat Ads', 'other', 'social', 'click_id');

  // 2. Referral code (?ref=...)
  if (refCode.length >= 4) {
    return make('referral_link', lang === 'en' ? 'Referral Invite Link' : 'Link Invito Referral', 'referral_link', 'referral', 'ref_code');
  }

  // 3. Explicit UTM source
  if (utm) {
    if (/threads/.test(utm)) return make('threads', 'Threads', 'instagram', 'social', 'utm');
    if (/insta|(^ig$)/.test(utm)) return make('instagram', browser.includes('instagram') ? 'Instagram App' : 'Instagram', 'instagram', 'social', 'utm');
    if (/tiktok|(^tt$)/.test(utm)) return make('tiktok', browser.includes('tiktok') ? 'TikTok App' : 'TikTok', 'tiktok', 'social', 'utm');
    if (/telegram|(^tg$)|t\.me/.test(utm)) return make('telegram', browser.includes('telegram') ? 'Telegram App' : 'Telegram', 'telegram', 'messaging', 'utm');
    if (/whatsapp|(^wa$)/.test(utm)) return make('whatsapp', 'WhatsApp', 'whatsapp', 'messaging', 'utm');
    if (/messenger/.test(utm)) return make('messenger', 'Messenger', 'facebook', 'messaging', 'utm');
    if (/facebook|(^fb$)|meta/.test(utm)) return make('facebook', browser.includes('facebook') ? 'Facebook App' : 'Facebook', 'facebook', 'social', 'utm');
    if (/youtube|youtu|(^yt$)/.test(utm)) return make('youtube', 'YouTube', 'youtube', 'social', 'utm');
    if (/twitter|(^x$)|x\.com/.test(utm)) return make('x', 'X / Twitter', 'x', 'social', 'utm');
    if (/discord/.test(utm)) return make('discord', 'Discord', 'other', 'messaging', 'utm');
    if (/linkedin/.test(utm)) return make('linkedin', 'LinkedIn', 'other', 'social', 'utm');
    if (/reddit/.test(utm)) return make('reddit', 'Reddit', 'other', 'social', 'utm');
    if (/snapchat/.test(utm)) return make('snapchat', 'Snapchat', 'other', 'social', 'utm');
    if (/pinterest/.test(utm)) return make('pinterest', 'Pinterest', 'other', 'social', 'utm');
    if (/gmail|email|newsletter|mail/.test(utm)) return make('email', 'Email / Newsletter', 'other', 'email', 'utm');
    if (/google/.test(utm)) return make('google', 'Google', 'google', 'search', 'utm');
    if (/bing|duckduckgo/.test(utm)) return make('bing', 'Bing / DuckDuckGo', 'bing', 'search', 'utm');
    return make(`utm:${utm}`, `UTM: ${utm}`, fallbackChannel, 'other', 'utm');
  }

  // 4. In-app browsers (highest accuracy on mobile social clicks!)
  if (browser.includes('threads')) return make('threads_app', 'Threads App', 'instagram', 'social', 'in_app');
  if (browser.includes('instagram')) return make('instagram_app', 'Instagram App', 'instagram', 'social', 'in_app');
  if (browser.includes('tiktok')) return make('tiktok_app', 'TikTok App', 'tiktok', 'social', 'in_app');
  if (browser.includes('telegram')) return make('telegram_app', 'Telegram App', 'telegram', 'messaging', 'in_app');
  if (browser.includes('whatsapp')) return make('whatsapp_app', 'WhatsApp App', 'whatsapp', 'messaging', 'in_app');
  if (browser.includes('messenger')) return make('messenger_app', 'Messenger App', 'facebook', 'messaging', 'in_app');
  if (browser.includes('facebook')) return make('facebook_app', 'Facebook App', 'facebook', 'social', 'in_app');
  if (browser.includes('youtube')) return make('youtube_app', 'YouTube App', 'youtube', 'social', 'in_app');
  if (browser === 'x app' || browser.includes('twitter')) return make('x_app', 'X / Twitter App', 'x', 'social', 'in_app');
  if (browser.includes('discord')) return make('discord_app', 'Discord App', 'other', 'messaging', 'in_app');
  if (browser.includes('linkedin')) return make('linkedin_app', 'LinkedIn App', 'other', 'social', 'in_app');
  if (browser.includes('reddit')) return make('reddit_app', 'Reddit App', 'other', 'social', 'in_app');
  if (browser.includes('snapchat')) return make('snapchat_app', 'Snapchat App', 'other', 'social', 'in_app');
  if (browser.includes('pinterest')) return make('pinterest_app', 'Pinterest App', 'other', 'social', 'in_app');
  if (browser.includes('gmail')) return make('gmail_app', 'Gmail App', 'other', 'email', 'in_app');

  // 5. Referrer domain or android-app:// identifier
  if (ref && ref !== 'direct') {
    if (ref === 'app:threads' || /threads\.(net|com)/.test(ref)) return make('threads', 'Threads', 'instagram', 'social', 'referrer');
    if (ref === 'app:instagram' || ref === 'ig.me' || /instagram\.com/.test(ref)) {
      return make('instagram', ref === 'ig.me' ? 'Instagram DM (ig.me)' : 'Instagram (Web)', 'instagram', 'social', 'referrer');
    }
    if (ref === 'app:tiktok' || /tiktok\.com/.test(ref)) return make('tiktok', 'TikTok (Web)', 'tiktok', 'social', 'referrer');
    if (ref === 'app:telegram' || /(^|\.)t\.me$|telegram\.(org|me)/.test(ref)) return make('telegram', 'Telegram (t.me / Web)', 'telegram', 'messaging', 'referrer');
    if (ref === 'app:whatsapp' || /whatsapp\.com|^wa\.me$/.test(ref)) return make('whatsapp', 'WhatsApp', 'whatsapp', 'messaging', 'referrer');
    if (ref === 'app:messenger' || /messenger\.com|^m\.me$/.test(ref)) return make('messenger', 'Messenger', 'facebook', 'messaging', 'referrer');
    if (ref === 'app:facebook' || /facebook\.com|fb\.com|fb\.me|fb\.watch/.test(ref)) return make('facebook', 'Facebook (Web)', 'facebook', 'social', 'referrer');
    if (ref === 'app:youtube' || /youtube\.com|youtu\.be/.test(ref)) return make('youtube', 'YouTube', 'youtube', 'social', 'referrer');
    if (ref === 'app:x' || /(^|\.)x\.com$|twitter\.com|^t\.co$/.test(ref)) return make('x', 'X / Twitter', 'x', 'social', 'referrer');
    if (ref === 'app:discord' || /discord\.(com|gg)/.test(ref)) return make('discord', 'Discord', 'other', 'messaging', 'referrer');
    if (ref === 'app:linkedin' || /linkedin\.com|^lnkd\.in$/.test(ref)) return make('linkedin', 'LinkedIn', 'other', 'social', 'referrer');
    if (ref === 'app:reddit' || /reddit\.com|redd\.it/.test(ref)) return make('reddit', 'Reddit', 'other', 'social', 'referrer');
    if (ref === 'app:snapchat' || /snapchat\.com/.test(ref)) return make('snapchat', 'Snapchat', 'other', 'social', 'referrer');
    if (ref === 'app:pinterest' || /pinterest\.|pin\.it/.test(ref)) return make('pinterest', 'Pinterest', 'other', 'social', 'referrer');
    if (ref === 'app:gmail' || /mail\.google\.com/.test(ref)) return make('gmail', 'Gmail', 'other', 'email', 'referrer');
    if (ref === 'app:google' || /google\.[a-z.]{2,}$/.test(ref)) return make('google', 'Google', 'google', 'search', 'referrer');
    if (/bing\.com|duckduckgo\.com/.test(ref)) return make('bing', 'Bing / DuckDuckGo', 'bing', 'search', 'referrer');
    if (ref.startsWith('app:')) return make(ref, `App: ${ref.slice(4)}`, 'other', 'other', 'referrer');
    return make(`host:${ref}`, ref, fallbackChannel, 'other', 'referrer');
  }

  // 6. Browser Google App fallback or direct
  if (browser.includes('google app')) return make('google_app', 'Google App', 'google', 'search', 'in_app');
  if (fallbackChannel !== 'direct') {
    return make(fallbackChannel, getTrafficChannelLabel(fallbackChannel, lang), fallbackChannel, fallbackChannel === 'referral_link' ? 'referral' : 'social', 'referrer');
  }
  return make('direct', lang === 'en' ? 'Direct (URL / Bookmark)' : 'Diretto (URL / Preferiti)', 'direct', 'direct', 'direct');
}

export function parseUserAgentSummary(uaRaw: string): { os: string; browser: string } {
  const ua = String(uaRaw ?? '');
  let os = 'Altro';
  if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
  else if (/CrOS/i.test(ua)) os = 'ChromeOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = 'Altro';
  if (/Barcelona/i.test(ua)) browser = 'Threads App';
  else if (/Instagram/i.test(ua)) browser = 'Instagram App';
  else if (/BytedanceWebview|musical_ly|TikTok|TTWebView/i.test(ua)) browser = 'TikTok App';
  else if (/Telegram/i.test(ua)) browser = 'Telegram App';
  else if (/WhatsApp/i.test(ua)) browser = 'WhatsApp App';
  else if (/MessengerForiOS|Orca-Android|FB_IAB\/MESSENGER/i.test(ua)) browser = 'Messenger App';
  else if (/FBAN|FBAV|FB_IAB/i.test(ua)) browser = 'Facebook App';
  else if (/Snapchat/i.test(ua)) browser = 'Snapchat App';
  else if (/LinkedInApp/i.test(ua)) browser = 'LinkedIn App';
  else if (/Reddit/i.test(ua)) browser = 'Reddit App';
  else if (/Pinterest/i.test(ua)) browser = 'Pinterest App';
  else if (/Discord/i.test(ua)) browser = 'Discord App';
  else if (/TwitterAndroid|Twitter for iPhone|Twitter\/|TwitterApp/i.test(ua)) browser = 'X App';
  else if (/YouTube/i.test(ua)) browser = 'YouTube App';
  else if (/GSA\//i.test(ua)) browser = 'Google App';
  else if (/Gmail/i.test(ua)) browser = 'Gmail App';
  else if (/EdgA?|EdgiOS/i.test(ua)) browser = 'Edge';
  else if (/OPR|Opera/i.test(ua)) browser = 'Opera';
  else if (/SamsungBrowser/i.test(ua)) browser = 'Samsung Browser';
  else if (/CriOS|Chrome/i.test(ua) && !/Edg/i.test(ua)) browser = 'Chrome';
  else if (/FxiOS|Firefox/i.test(ua)) browser = 'Firefox';
  else if (/Safari/i.test(ua) && !/Chrome|CriOS/i.test(ua)) browser = 'Safari';

  return { os, browser };
}

export function detectClientEnvironment(): ClientEnvironmentInfo {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { deviceType: 'desktop', os: 'Server', browser: 'Unknown', timezone: 'UTC' };
  }
  const deviceType: 'desktop' | 'mobile' = window.innerWidth < 1024 ? 'mobile' : 'desktop';
  const { os, browser } = parseUserAgentSummary(navigator.userAgent || '');
  let timezone = 'UTC';
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz) timezone = sanitizeShortText(tz, 64);
  } catch {
    // ignore
  }
  return { deviceType, os, browser, timezone };
}

export function readOrCaptureEntryAttribution(): EntryAttribution {
  if (typeof window === 'undefined') {
    return {
      referrerHost: 'direct',
      sourceChannel: 'direct',
      utmSource: '',
      utmMedium: '',
      utmCampaign: '',
      refCode: '',
      landingPath: '/',
    };
  }

  try {
    const cached = window.sessionStorage.getItem(ATTRIBUTION_SESSION_KEY);
    if (cached) {
      const parsed = JSON.parse(cached) as Partial<EntryAttribution>;
      if (parsed && typeof parsed.referrerHost === 'string') {
        return {
          referrerHost: sanitizeShortText(parsed.referrerHost, 120) || 'direct',
          sourceChannel: normalizeTrafficChannel(parsed.sourceChannel),
          utmSource: sanitizeShortText(parsed.utmSource, 64),
          utmMedium: sanitizeShortText(parsed.utmMedium, 64),
          utmCampaign: sanitizeShortText(parsed.utmCampaign, 80),
          refCode: sanitizeShortText(parsed.refCode, 32),
          landingPath: sanitizeShortText(parsed.landingPath, 120) || '/',
        };
      }
    }
  } catch {
    // ignore storage read error
  }

  const referrerHost = parseReferrerIdentifier(document.referrer || '');

  const params = new URLSearchParams(window.location.search || '');
  const rawUtmSource = sanitizeShortText(params.get('utm_source'), 64);
  const clickIdSource = rawUtmSource ? '' : detectSocialClickIdSource(params);
  const utmSource = rawUtmSource || clickIdSource;
  const utmMedium = sanitizeShortText(params.get('utm_medium'), 64);
  const utmCampaign = sanitizeShortText(params.get('utm_campaign'), 80);
  const refCode = sanitizeShortText(params.get('ref'), 32).toUpperCase();
  const landingPath = sanitizeShortText(window.location.pathname || '/', 120) || '/';
  const { browser } = parseUserAgentSummary(navigator.userAgent || '');

  const sourceChannel = classifyTrafficSource({
    referrerHost,
    utmSource,
    utmMedium,
    refCode,
    browser,
  });

  const captured: EntryAttribution = {
    referrerHost,
    sourceChannel,
    utmSource,
    utmMedium,
    utmCampaign,
    refCode,
    landingPath,
  };

  try {
    window.sessionStorage.setItem(ATTRIBUTION_SESSION_KEY, JSON.stringify(captured));
  } catch {
    // ignore storage write error
  }

  return captured;
}

export function detectIsReturningVisitor(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const seen = window.localStorage.getItem(RETURNING_VISITOR_FLAG_KEY) === '1';
    if (!seen) {
      window.localStorage.setItem(RETURNING_VISITOR_FLAG_KEY, '1');
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export type VisitorRangeKey = '24h' | '7d' | '30d' | 'all';

export interface ConversionFunnelStep {
  key:
    | 'visitors'
    | 'explorers'
    | 'registration_page'
    | 'registration_started'
    | 'registered'
    | 'logins'
    | 'broker_clicks'
    | 'strategies';
  count: number;
  pctOfTop: number;
  stepConversionPct: number;
}

export interface RegistrationTriggerRow {
  trigger: string;
  label: string;
  views: number;
  uniqueVisitors: number;
  completedSignups: number;
  conversionPct: number;
}

export interface RegistrationChannelRow {
  channel: TrafficSourceChannel;
  visitors: number;
  visitedReg: number;
  startedAuth: number;
  registered: number;
  abandoned: number;
  visitToRegPct: number;
  regToSignupPct: number;
}

export interface RegistrationDeviceRow {
  deviceType: 'mobile' | 'desktop';
  visitors: number;
  visitedReg: number;
  startedAuth: number;
  registered: number;
  abandoned: number;
  regToSignupPct: number;
}

export interface RegistrationFunnelAnalytics {
  totalUniqueVisitors: number;
  visitedRegistrationCount: number;
  startedGoogleAuthCount: number;
  completedRegistrationsCount: number;
  abandonedCount: number;
  popupCancelledCount: number;
  viewedWithoutStartingCount: number;
  visitToRegPagePct: number;
  regPageToStartPct: number;
  regPageToCompletePct: number;
  overallVisitToSignupPct: number;
  dropOffRatePct: number;
  byEntryTrigger: RegistrationTriggerRow[];
  byChannel: RegistrationChannelRow[];
  byDevice: RegistrationDeviceRow[];
}

export function getRegistrationTriggerLabel(
  trigger: string,
  lang: AppLanguage = 'it'
): string {
  const key = String(trigger ?? '').trim().toLowerCase();
  const map: Record<string, { it: string; en: string; es: string }> = {
    hero_primary_cta: {
      it: 'Hero Home · Crea Account',
      en: 'Home Hero · Create Account',
      es: 'Hero Inicio · Crear Cuenta',
    },
    header_cta: {
      it: 'Barra in alto · Registrati',
      en: 'Top Bar · Sign Up',
      es: 'Barra Superior · Registrarse',
    },
    portfolio_lock_cta: {
      it: 'Box Portafoglio Home',
      en: 'Home Portfolio Card',
      es: 'Tarjeta Portafolio Inicio',
    },
    prelaunch_gate: {
      it: 'Schermata Accesso Sezione',
      en: 'Section Access Gate',
      es: 'Puerta de Acceso Sección',
    },
    bot_preview: {
      it: 'Anteprima Bot',
      en: 'Bot Preview',
      es: 'Vista Previa Bot',
    },
    broker_hub: {
      it: 'Sezione Broker',
      en: 'Broker Hub',
      es: 'Sección Broker',
    },
    social_hub: {
      it: 'Social Demo Hub',
      en: 'Social Demo Hub',
      es: 'Social Demo Hub',
    },
    referral_modal: {
      it: 'Modale Invita Amici',
      en: 'Invite Friends Modal',
      es: 'Modal Invitar Amigos',
    },
    direct_link: {
      it: 'Link Diretto Registrazione',
      en: 'Direct Signup Link',
      es: 'Enlace Directo Registro',
    },
    nav_account: {
      it: 'Menu Account',
      en: 'Account Menu',
      es: 'Menú Cuenta',
    },
    legacy_account_view: {
      it: 'Apertura Pagina Account',
      en: 'Account Page View',
      es: 'Vista Página Cuenta',
    },
  };
  if (map[key]) return map[key][lang];
  if (!key) return map.legacy_account_view[lang];
  return key.replace(/_/g, ' ');
}

export interface EngagementMetrics {
  totalSessions: number;
  avgEventsPerSession: number;
  avgDurationSec: number;
  bounceRatePct: number;
  avgSectionsPerSession: number;
}

export interface ChannelPerformanceRow {
  channel: TrafficSourceChannel;
  visits: number;
  uniqueVisitors: number;
  events: number;
  actions: number;
  avgEventsPerVisit: number;
  mobilePct: number;
  returningPct: number;
  conversionPct: number;
}

export interface PeriodComparisonDelta {
  visitsPrev: number;
  visitsDeltaPct: number | null;
  uniquePrev: number;
  uniqueDeltaPct: number | null;
  eventsPrev: number;
  eventsDeltaPct: number | null;
  partnerClicksPrev: number;
  partnerClicksDeltaPct: number | null;
  registrationsPrev: number;
  registrationsDeltaPct: number | null;
}

export interface ExactSourceBreakdownRow {
  id: string;
  label: string;
  channel: TrafficSourceChannel;
  category: ExactSourceCategory;
  method: ExactSourceMethod;
  methodLabel: string;
  count: number;
  uniqueVisitors: number;
  pct: number;
  mobileCount: number;
  desktopCount: number;
}

export interface VisitorInsightsSummary {
  totalVisits: number;
  totalEvents: number;
  uniqueVisitors: number;
  newVisitors: number;
  returningVisitors: number;
  topChannel: { channel: TrafficSourceChannel; count: number } | null;
  topCountry: { code: string; name: string; count: number } | null;
  peakHour: { hour: number; count: number } | null;
  peakWeekday: { weekday: number; count: number } | null;
  channels: Array<{ channel: TrafficSourceChannel; count: number; pct: number }>;
  exactSources: ExactSourceBreakdownRow[];
  countries: Array<{ code: string; name: string; count: number; pct: number }>;
  cities: Array<{ label: string; countryCode: string; count: number }>;
  referrers: Array<{ label: string; count: number }>;
  campaigns: Array<{ label: string; count: number }>;
  refCodes: Array<{ code: string; count: number }>;
  landingPages: Array<{ path: string; count: number; pct: number }>;
  timezones: Array<{ label: string; count: number; pct: number }>;
  osBreakdown: Array<{ label: string; count: number }>;
  browserBreakdown: Array<{ label: string; count: number }>;
  hourlyDistribution: Array<{ hour: number; label: string; count: number }>;
  weekdayDistribution: Array<{ weekday: number; count: number }>;
  weekdayHourHeatmap: number[][];
  maxHeatmapCell: number;
  dailyTrend: Array<{ dateKey: string; label: string; visits: number; events: number }>;
  engagement: EngagementMetrics;
  funnel: ConversionFunnelStep[];
  registrationFunnel: RegistrationFunnelAnalytics;
  channelPerformance: ChannelPerformanceRow[];
}

export interface VisitorJourneyStep {
  id: string;
  eventType: TrackingEventRecord['eventType'];
  section: TrackingEventRecord['section'];
  detail: string;
  createdAtIso: string;
  createdAtMs: number;
}

export interface VisitorJourneySession {
  sessionId: string;
  visitorId: string;
  userId: string;
  startedAtIso: string;
  lastSeenAtIso: string;
  startedAtMs: number;
  lastSeenAtMs: number;
  durationSec: number;
  eventCount: number;
  distinctSections: number;
  sourceChannel: TrafficSourceChannel;
  referrerHost: string;
  utmSource: string;
  utmCampaign: string;
  refCode: string;
  landingPath: string;
  countryCode: string;
  countryName: string;
  city: string;
  region: string;
  timezone: string;
  deviceType: 'desktop' | 'mobile';
  language: AppLanguage;
  os: string;
  browser: string;
  isReturning: boolean;
  hasRegistered: boolean;
  hasLogin: boolean;
  hasPartnerClick: boolean;
  hasStrategySaved: boolean;
  visitedRegistration: boolean;
  startedRegistration: boolean;
  abandonedRegistration: boolean;
  registrationStatus: 'registered' | 'abandoned_auth' | 'viewed_only' | 'none';
  registrationTrigger: string;
  steps: VisitorJourneyStep[];
}

export interface UserActivityStats {
  eventsCount: number;
  lastSeenAtIso: string;
  lastChannel: TrafficSourceChannel | null;
  countryCode: string;
  countryName: string;
  city: string;
  deviceType: 'desktop' | 'mobile' | null;
  partnerClicks: number;
  strategiesEvents: number;
}

export interface UserCohortSummary {
  totalUsers: number;
  newLast7d: number;
  newLast30d: number;
  activatedUsers: number;
  activationRatePct: number;
  totalStrategies: number;
  avgStrategiesPerUser: number;
  termsAcceptedCount: number;
  termsAcceptedPct: number;
  byExperience: Array<{ label: string; count: number; pct: number }>;
  byMarket: Array<{ label: string; count: number; pct: number }>;
}

function getRangeWindowMs(range: VisitorRangeKey): number | null {
  if (range === '24h') return 24 * 60 * 60 * 1000;
  if (range === '7d') return 7 * 24 * 60 * 60 * 1000;
  if (range === '30d') return 30 * 24 * 60 * 60 * 1000;
  return null;
}

export function filterEventsByRange(
  events: TrackingEventRecord[],
  range: VisitorRangeKey,
  nowMs = Date.now()
): TrackingEventRecord[] {
  const maxAgeMs = getRangeWindowMs(range);
  if (maxAgeMs === null) return events;
  return events.filter((ev) => {
    const t = Date.parse(ev.createdAtIso);
    return Number.isFinite(t) && t > 0 && nowMs - t <= maxAgeMs;
  });
}

export function filterEventsByPreviousRange(
  events: TrackingEventRecord[],
  range: VisitorRangeKey,
  nowMs = Date.now()
): TrackingEventRecord[] {
  const windowMs = getRangeWindowMs(range);
  if (windowMs === null) return [];
  const startMs = nowMs - windowMs * 2;
  const endMs = nowMs - windowMs;
  return events.filter((ev) => {
    const t = Date.parse(ev.createdAtIso);
    return Number.isFinite(t) && t > startMs && t <= endMs;
  });
}

export function computeDeltaPct(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

export function computePeriodComparison(
  allEvents: TrackingEventRecord[],
  range: VisitorRangeKey,
  nowMs = Date.now()
): PeriodComparisonDelta | null {
  if (range === 'all') return null;
  const currentEvents = filterEventsByRange(allEvents, range, nowMs);
  const prevEvents = filterEventsByPreviousRange(allEvents, range, nowMs);

  const countVisits = (rows: TrackingEventRecord[]) =>
    rows.filter((e) => e.eventType === 'visit').length;
  const countUnique = (rows: TrackingEventRecord[]) =>
    new Set(rows.map((e) => e.visitorId || e.sessionId || e.id)).size;
  const countType = (rows: TrackingEventRecord[], type: TrackingEventRecord['eventType']) =>
    rows.filter((e) => e.eventType === type).length;

  const visitsCur = countVisits(currentEvents);
  const visitsPrev = countVisits(prevEvents);
  const uniqueCur = countUnique(currentEvents);
  const uniquePrev = countUnique(prevEvents);
  const eventsCur = currentEvents.length;
  const eventsPrev = prevEvents.length;
  const clicksCur = countType(currentEvents, 'partner_click');
  const clicksPrev = countType(prevEvents, 'partner_click');
  const regsCur = countType(currentEvents, 'user_registered');
  const regsPrev = countType(prevEvents, 'user_registered');

  return {
    visitsPrev,
    visitsDeltaPct: computeDeltaPct(visitsCur, visitsPrev),
    uniquePrev,
    uniqueDeltaPct: computeDeltaPct(uniqueCur, uniquePrev),
    eventsPrev,
    eventsDeltaPct: computeDeltaPct(eventsCur, eventsPrev),
    partnerClicksPrev: clicksCur === 0 && clicksPrev === 0 ? 0 : clicksPrev,
    partnerClicksDeltaPct: computeDeltaPct(clicksCur, clicksPrev),
    registrationsPrev: regsCur === 0 && regsPrev === 0 ? 0 : regsPrev,
    registrationsDeltaPct: computeDeltaPct(regsCur, regsPrev),
  };
}

function resolveChannelFromEvent(ev: TrackingEventRecord): TrafficSourceChannel {
  const exact = resolveExactSourceApp(ev);
  return exact.channel;
}

function sortedCountList(map: Map<string, number>, maxItems = 8): Array<{ label: string; count: number }> {
  return Array.from(map.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, maxItems);
}

/** Convert JS Date.getDay() (0=Sun..6=Sat) to Monday-first index (0=Mon..6=Sun). */
function toMondayIndex(jsDay: number): number {
  return (jsDay + 6) % 7;
}

export function buildVisitorInsightsSummary(
  events: TrackingEventRecord[],
  nowMs = Date.now()
): VisitorInsightsSummary {
  const visitEvents = events.filter((e) => e.eventType === 'visit');
  const baseRows = visitEvents.length > 0 ? visitEvents : events;

  const uniqueVisitorIds = new Set<string>();
  const returningIds = new Set<string>();
  const newIds = new Set<string>();

  const channelCounts = new Map<TrafficSourceChannel, number>();
  const exactSourceMap = new Map<
    string,
    {
      info: ExactSourceInfo;
      count: number;
      visitors: Set<string>;
      mobileCount: number;
      desktopCount: number;
    }
  >();
  const countryCounts = new Map<string, { code: string; name: string; count: number }>();
  const cityCounts = new Map<string, { label: string; countryCode: string; count: number }>();
  const referrerCounts = new Map<string, number>();
  const campaignCounts = new Map<string, number>();
  const refCodeCounts = new Map<string, number>();
  const landingCounts = new Map<string, number>();
  const timezoneCounts = new Map<string, number>();
  const osCounts = new Map<string, number>();
  const browserCounts = new Map<string, number>();

  const hours = new Array<number>(24).fill(0);
  const weekdays = new Array<number>(7).fill(0);
  const heatmap: number[][] = Array.from({ length: 7 }, () => new Array<number>(24).fill(0));
  const dailyMap = new Map<string, { label: string; visits: number; events: number }>();

  // Pre-seed last 14 days so the timeline chart has continuous bars
  const anchor = new Date(nowMs);
  for (let i = 13; i >= 0; i -= 1) {
    const d = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const label = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
    dailyMap.set(key, { label, visits: 0, events: 0 });
  }

  // Per-session aggregation for engagement metrics
  const sessionAgg = new Map<
    string,
    { minMs: number; maxMs: number; eventCount: number; sections: Set<string>; hasAction: boolean }
  >();

  // Funnel visitor sets
  const allVisitorSet = new Set<string>();
  const explorerSet = new Set<string>();
  const regPageSet = new Set<string>();
  const regStartedSet = new Set<string>();
  const regExplicitAbandonedSet = new Set<string>();
  const registeredSet = new Set<string>();
  const loginSet = new Set<string>();
  const partnerClickSet = new Set<string>();
  const strategySet = new Set<string>();

  // Registration attribution maps
  const regTriggerMap = new Map<string, { views: number; visitors: Set<string> }>();
  const regChannelMap = new Map<
    TrafficSourceChannel,
    {
      visitors: Set<string>;
      visitedReg: Set<string>;
      startedAuth: Set<string>;
      registered: Set<string>;
      loggedIn: Set<string>;
    }
  >();
  const regDeviceMap = new Map<
    'mobile' | 'desktop',
    {
      visitors: Set<string>;
      visitedReg: Set<string>;
      startedAuth: Set<string>;
      registered: Set<string>;
      loggedIn: Set<string>;
    }
  >();

  const ensureRegChannel = (ch: TrafficSourceChannel) => {
    let entry = regChannelMap.get(ch);
    if (!entry) {
      entry = {
        visitors: new Set<string>(),
        visitedReg: new Set<string>(),
        startedAuth: new Set<string>(),
        registered: new Set<string>(),
        loggedIn: new Set<string>(),
      };
      regChannelMap.set(ch, entry);
    }
    return entry;
  };

  const ensureRegDevice = (dev: 'mobile' | 'desktop') => {
    let entry = regDeviceMap.get(dev);
    if (!entry) {
      entry = {
        visitors: new Set<string>(),
        visitedReg: new Set<string>(),
        startedAuth: new Set<string>(),
        registered: new Set<string>(),
        loggedIn: new Set<string>(),
      };
      regDeviceMap.set(dev, entry);
    }
    return entry;
  };

  // Channel performance aggregation across ALL events
  const channelPerfMap = new Map<
    TrafficSourceChannel,
    {
      visits: number;
      visitors: Set<string>;
      events: number;
      actions: number;
      mobileVisits: number;
      returningVisits: number;
      convertingVisitors: Set<string>;
    }
  >();

  const ensureChannelPerf = (ch: TrafficSourceChannel) => {
    let entry = channelPerfMap.get(ch);
    if (!entry) {
      entry = {
        visits: 0,
        visitors: new Set<string>(),
        events: 0,
        actions: 0,
        mobileVisits: 0,
        returningVisits: 0,
        convertingVisitors: new Set<string>(),
      };
      channelPerfMap.set(ch, entry);
    }
    return entry;
  };

  for (const ev of events) {
    const vid = ev.visitorId || ev.sessionId || ev.id;
    const sid = ev.sessionId || ev.visitorId || ev.id;
    const ms = Date.parse(ev.createdAtIso);
    const ch = resolveChannelFromEvent(ev);
    const regCh = ensureRegChannel(ch);
    const regDev = ensureRegDevice(ev.deviceType);

    allVisitorSet.add(vid);
    regCh.visitors.add(vid);
    regDev.visitors.add(vid);

    if (ev.eventType === 'section_view') explorerSet.add(vid);

    const isLegacyAccountGuestView =
      (ev.eventType === 'section_view' || ev.eventType === 'visit') &&
      ev.section === 'account' &&
      (!ev.userId || ev.userId === 'guest');

    if (ev.eventType === 'registration_view' || isLegacyAccountGuestView) {
      regPageSet.add(vid);
      regCh.visitedReg.add(vid);
      regDev.visitedReg.add(vid);
      const triggerKey =
        ev.eventType === 'registration_view' && ev.detail.trim()
          ? ev.detail.trim().toLowerCase()
          : 'legacy_account_view';
      let tRec = regTriggerMap.get(triggerKey);
      if (!tRec) {
        tRec = { views: 0, visitors: new Set<string>() };
        regTriggerMap.set(triggerKey, tRec);
      }
      tRec.views += 1;
      tRec.visitors.add(vid);
    }

    if (ev.eventType === 'registration_started') {
      regPageSet.add(vid);
      regStartedSet.add(vid);
      regCh.visitedReg.add(vid);
      regCh.startedAuth.add(vid);
      regDev.visitedReg.add(vid);
      regDev.startedAuth.add(vid);
    }

    if (ev.eventType === 'registration_abandoned') {
      regPageSet.add(vid);
      regStartedSet.add(vid);
      regExplicitAbandonedSet.add(vid);
      regCh.visitedReg.add(vid);
      regCh.startedAuth.add(vid);
      regDev.visitedReg.add(vid);
      regDev.startedAuth.add(vid);
    }

    if (ev.eventType === 'user_registered') {
      regPageSet.add(vid);
      regStartedSet.add(vid);
      registeredSet.add(vid);
      regCh.visitedReg.add(vid);
      regCh.startedAuth.add(vid);
      regCh.registered.add(vid);
      regDev.visitedReg.add(vid);
      regDev.startedAuth.add(vid);
      regDev.registered.add(vid);
    }
    if (ev.eventType === 'user_login') {
      loginSet.add(vid);
      regCh.loggedIn.add(vid);
      regDev.loggedIn.add(vid);
    }
    if (ev.eventType === 'partner_click') partnerClickSet.add(vid);
    if (ev.eventType === 'strategy_saved') strategySet.add(vid);

    if (Number.isFinite(ms) && ms > 0) {
      const d = new Date(ms);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const existing = dailyMap.get(key);
      if (existing) {
        existing.events += 1;
        if (ev.eventType === 'visit') existing.visits += 1;
      }
    }

    let sRec = sessionAgg.get(sid);
    if (!sRec) {
      sRec = {
        minMs: Number.isFinite(ms) && ms > 0 ? ms : 0,
        maxMs: Number.isFinite(ms) && ms > 0 ? ms : 0,
        eventCount: 0,
        sections: new Set<string>(),
        hasAction: false,
      };
      sessionAgg.set(sid, sRec);
    }
    sRec.eventCount += 1;
    sRec.sections.add(ev.section);
    if (ev.eventType !== 'visit') sRec.hasAction = true;
    if (Number.isFinite(ms) && ms > 0) {
      if (sRec.minMs === 0 || ms < sRec.minMs) sRec.minMs = ms;
      if (ms > sRec.maxMs) sRec.maxMs = ms;
    }

    const chPerf = ensureChannelPerf(ch);
    chPerf.events += 1;
    chPerf.visitors.add(vid);
    if (ev.eventType === 'visit') {
      chPerf.visits += 1;
      if (ev.deviceType === 'mobile') chPerf.mobileVisits += 1;
      if (ev.isReturning) chPerf.returningVisits += 1;
    }
    if (
      ev.eventType === 'user_registered' ||
      ev.eventType === 'partner_click' ||
      ev.eventType === 'strategy_saved'
    ) {
      chPerf.actions += 1;
      chPerf.convertingVisitors.add(vid);
    }
  }

  for (const ev of baseRows) {
    const vid = ev.visitorId || ev.sessionId || ev.id;
    uniqueVisitorIds.add(vid);
    if (ev.isReturning) returningIds.add(vid);
    else newIds.add(vid);

    const exactSrc = resolveExactSourceApp(ev);
    const channel = exactSrc.channel;
    channelCounts.set(channel, (channelCounts.get(channel) ?? 0) + 1);
    let srcEntry = exactSourceMap.get(exactSrc.id);
    if (!srcEntry) {
      srcEntry = {
        info: exactSrc,
        count: 0,
        visitors: new Set<string>(),
        mobileCount: 0,
        desktopCount: 0,
      };
      exactSourceMap.set(exactSrc.id, srcEntry);
    }
    srcEntry.count += 1;
    srcEntry.visitors.add(vid);
    if (ev.deviceType === 'mobile') srcEntry.mobileCount += 1;
    else srcEntry.desktopCount += 1;

    const cCode = ev.countryCode && /^[A-Z]{2}$/.test(ev.countryCode) ? ev.countryCode : 'ZZ';
    const cName = ev.countryName?.trim() || (cCode === 'ZZ' ? 'Sconosciuto' : cCode);
    const cPrev = countryCounts.get(cCode);
    if (cPrev) cPrev.count += 1;
    else countryCounts.set(cCode, { code: cCode, name: cName, count: 1 });

    if (ev.city && ev.city.trim().length >= 2) {
      const place =
        ev.region && ev.region.trim() && ev.region.trim() !== ev.city.trim()
          ? `${ev.city.trim()}, ${ev.region.trim()}`
          : ev.city.trim();
      const cityKey = `${cCode}:${place.toLowerCase()}`;
      const prevCity = cityCounts.get(cityKey);
      if (prevCity) prevCity.count += 1;
      else cityCounts.set(cityKey, { label: place, countryCode: cCode, count: 1 });
    }

    const refHost = (ev.referrerHost || 'direct').trim() || 'direct';
    referrerCounts.set(refHost, (referrerCounts.get(refHost) ?? 0) + 1);

    if (ev.utmCampaign && ev.utmCampaign.trim()) {
      const camp = ev.utmCampaign.trim();
      campaignCounts.set(camp, (campaignCounts.get(camp) ?? 0) + 1);
    }

    if (ev.refCode && ev.refCode.trim()) {
      const code = ev.refCode.trim().toUpperCase();
      refCodeCounts.set(code, (refCodeCounts.get(code) ?? 0) + 1);
    }

    const lPath = (ev.landingPath || '/').trim() || '/';
    landingCounts.set(lPath, (landingCounts.get(lPath) ?? 0) + 1);

    if (ev.timezone && ev.timezone.trim()) {
      const tz = ev.timezone.trim();
      timezoneCounts.set(tz, (timezoneCounts.get(tz) ?? 0) + 1);
    }

    const osLabel = ev.os?.trim() || (ev.deviceType === 'mobile' ? 'Mobile' : 'Desktop');
    osCounts.set(osLabel, (osCounts.get(osLabel) ?? 0) + 1);

    if (ev.browser?.trim()) {
      browserCounts.set(ev.browser.trim(), (browserCounts.get(ev.browser.trim()) ?? 0) + 1);
    }

    const ms = Date.parse(ev.createdAtIso);
    if (Number.isFinite(ms) && ms > 0) {
      const d = new Date(ms);
      const hr = d.getHours();
      const wd = toMondayIndex(d.getDay());
      if (hr >= 0 && hr < 24) {
        hours[hr] += 1;
        weekdays[wd] += 1;
        heatmap[wd][hr] += 1;
      }
    }
  }

  const totalBase = Math.max(1, baseRows.length);
  const channels = Array.from(channelCounts.entries())
    .map(([channel, count]) => ({ channel, count, pct: Math.round((count / totalBase) * 100) }))
    .sort((a, b) => b.count - a.count);

  const exactSources: ExactSourceBreakdownRow[] = Array.from(exactSourceMap.values())
    .map((entry) => ({
      id: entry.info.id,
      label: entry.info.label,
      channel: entry.info.channel,
      category: entry.info.category,
      method: entry.info.method,
      methodLabel: entry.info.methodLabel,
      count: entry.count,
      uniqueVisitors: entry.visitors.size,
      pct: Math.round((entry.count / totalBase) * 100),
      mobileCount: entry.mobileCount,
      desktopCount: entry.desktopCount,
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

  const countries = Array.from(countryCounts.values())
    .map((c) => ({ ...c, pct: Math.round((c.count / totalBase) * 100) }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  const cities = Array.from(cityCounts.values())
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, 8);

  const refCodes = Array.from(refCodeCounts.entries())
    .map(([code, count]) => ({ code, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  const landingPages = sortedCountList(landingCounts, 6).map((item) => ({
    path: item.label,
    count: item.count,
    pct: Math.round((item.count / totalBase) * 100),
  }));

  const timezones = sortedCountList(timezoneCounts, 6).map((item) => ({
    label: item.label,
    count: item.count,
    pct: Math.round((item.count / totalBase) * 100),
  }));

  const hourlyDistribution = hours.map((count, hour) => ({
    hour,
    label: `${String(hour).padStart(2, '0')}:00`,
    count,
  }));

  let peakHour: { hour: number; count: number } | null = null;
  for (const h of hourlyDistribution) {
    if (h.count > 0 && (!peakHour || h.count > peakHour.count)) {
      peakHour = { hour: h.hour, count: h.count };
    }
  }

  const weekdayDistribution = weekdays.map((count, weekday) => ({ weekday, count }));
  let peakWeekday: { weekday: number; count: number } | null = null;
  for (const w of weekdayDistribution) {
    if (w.count > 0 && (!peakWeekday || w.count > peakWeekday.count)) {
      peakWeekday = { weekday: w.weekday, count: w.count };
    }
  }

  let maxHeatmapCell = 0;
  for (const row of heatmap) {
    for (const val of row) {
      if (val > maxHeatmapCell) maxHeatmapCell = val;
    }
  }

  const dailyTrend = Array.from(dailyMap.entries()).map(([dateKey, value]) => ({
    dateKey,
    ...value,
  }));

  // Engagement metrics
  const totalSessions = sessionAgg.size;
  let bouncedSessions = 0;
  let sumEvents = 0;
  let sumSections = 0;
  let durationSumSec = 0;
  let durationSessions = 0;

  for (const s of sessionAgg.values()) {
    sumEvents += s.eventCount;
    sumSections += s.sections.size;
    if (!s.hasAction && s.eventCount <= 1) bouncedSessions += 1;
    if (s.maxMs > s.minMs && s.minMs > 0) {
      durationSumSec += Math.floor((s.maxMs - s.minMs) / 1000);
      durationSessions += 1;
    }
  }

  const engagement: EngagementMetrics = {
    totalSessions,
    avgEventsPerSession: totalSessions > 0 ? Math.round((sumEvents / totalSessions) * 10) / 10 : 0,
    avgDurationSec: durationSessions > 0 ? Math.round(durationSumSec / durationSessions) : 0,
    bounceRatePct: totalSessions > 0 ? Math.round((bouncedSessions / totalSessions) * 100) : 0,
    avgSectionsPerSession: totalSessions > 0 ? Math.round((sumSections / totalSessions) * 10) / 10 : 0,
  };

  // Funnel steps
  const topCount = allVisitorSet.size;
  const rawSteps: Array<{ key: ConversionFunnelStep['key']; count: number }> = [
    { key: 'visitors', count: topCount },
    { key: 'explorers', count: explorerSet.size },
    { key: 'registration_page', count: regPageSet.size },
    { key: 'registration_started', count: regStartedSet.size },
    { key: 'registered', count: registeredSet.size },
    { key: 'logins', count: loginSet.size },
    { key: 'broker_clicks', count: partnerClickSet.size },
    { key: 'strategies', count: strategySet.size },
  ];
  const funnel: ConversionFunnelStep[] = rawSteps.map((step, idx) => {
    const prevBase = idx === 0 ? topCount : Math.max(1, rawSteps[idx - 1].count);
    return {
      key: step.key,
      count: step.count,
      pctOfTop: topCount > 0 ? Math.round((step.count / topCount) * 100) : 0,
      stepConversionPct:
        idx === 0
          ? topCount > 0
            ? 100
            : 0
          : rawSteps[idx - 1].count > 0
            ? Math.min(100, Math.round((step.count / prevBase) * 100))
            : 0,
    };
  });

  // Dedicated Registration Funnel Analytics
  let abandonedCount = 0;
  let popupCancelledCount = 0;
  let viewedWithoutStartingCount = 0;
  for (const vid of regPageSet) {
    if (registeredSet.has(vid) || loginSet.has(vid)) continue;
    abandonedCount += 1;
    if (regStartedSet.has(vid) || regExplicitAbandonedSet.has(vid)) {
      popupCancelledCount += 1;
    } else {
      viewedWithoutStartingCount += 1;
    }
  }

  const visitedRegistrationCount = regPageSet.size;
  const startedGoogleAuthCount = regStartedSet.size;
  const completedRegistrationsCount = registeredSet.size;

  const byEntryTrigger: RegistrationTriggerRow[] = Array.from(regTriggerMap.entries())
    .map(([trigger, data]) => {
      let completedSignups = 0;
      for (const vid of data.visitors) {
        if (registeredSet.has(vid)) completedSignups += 1;
      }
      const uniqueV = data.visitors.size;
      return {
        trigger,
        label: getRegistrationTriggerLabel(trigger, 'it'),
        views: data.views,
        uniqueVisitors: uniqueV,
        completedSignups,
        conversionPct: uniqueV > 0 ? Math.round((completedSignups / uniqueV) * 100) : 0,
      };
    })
    .sort((a, b) => b.uniqueVisitors - a.uniqueVisitors || b.views - a.views);

  const byChannel: RegistrationChannelRow[] = Array.from(regChannelMap.entries())
    .map(([channel, data]) => {
      let chAbandoned = 0;
      for (const vid of data.visitedReg) {
        if (!data.registered.has(vid) && !data.loggedIn.has(vid)) {
          chAbandoned += 1;
        }
      }
      const visitors = data.visitors.size;
      const visitedReg = data.visitedReg.size;
      const registered = data.registered.size;
      return {
        channel,
        visitors,
        visitedReg,
        startedAuth: data.startedAuth.size,
        registered,
        abandoned: chAbandoned,
        visitToRegPct: visitors > 0 ? Math.round((visitedReg / visitors) * 100) : 0,
        regToSignupPct: visitedReg > 0 ? Math.round((registered / visitedReg) * 100) : 0,
      };
    })
    .filter((r) => r.visitors > 0)
    .sort((a, b) => b.visitedReg - a.visitedReg || b.visitors - a.visitors);

  const byDevice: RegistrationDeviceRow[] = (['mobile', 'desktop'] as const)
    .map((deviceType) => {
      const data = regDeviceMap.get(deviceType);
      if (!data) {
        return {
          deviceType,
          visitors: 0,
          visitedReg: 0,
          startedAuth: 0,
          registered: 0,
          abandoned: 0,
          regToSignupPct: 0,
        };
      }
      let devAbandoned = 0;
      for (const vid of data.visitedReg) {
        if (!data.registered.has(vid) && !data.loggedIn.has(vid)) {
          devAbandoned += 1;
        }
      }
      const visitedReg = data.visitedReg.size;
      const registered = data.registered.size;
      return {
        deviceType,
        visitors: data.visitors.size,
        visitedReg,
        startedAuth: data.startedAuth.size,
        registered,
        abandoned: devAbandoned,
        regToSignupPct: visitedReg > 0 ? Math.round((registered / visitedReg) * 100) : 0,
      };
    });

  const registrationFunnel: RegistrationFunnelAnalytics = {
    totalUniqueVisitors: topCount,
    visitedRegistrationCount,
    startedGoogleAuthCount,
    completedRegistrationsCount,
    abandonedCount,
    popupCancelledCount,
    viewedWithoutStartingCount,
    visitToRegPagePct:
      topCount > 0 ? Math.round((visitedRegistrationCount / topCount) * 100) : 0,
    regPageToStartPct:
      visitedRegistrationCount > 0
        ? Math.round((startedGoogleAuthCount / visitedRegistrationCount) * 100)
        : 0,
    regPageToCompletePct:
      visitedRegistrationCount > 0
        ? Math.round((completedRegistrationsCount / visitedRegistrationCount) * 100)
        : 0,
    overallVisitToSignupPct:
      topCount > 0 ? Math.round((completedRegistrationsCount / topCount) * 100) : 0,
    dropOffRatePct:
      visitedRegistrationCount > 0
        ? Math.round((abandonedCount / visitedRegistrationCount) * 100)
        : 0,
    byEntryTrigger,
    byChannel,
    byDevice,
  };

  // Channel performance matrix
  const channelPerformance: ChannelPerformanceRow[] = Array.from(channelPerfMap.entries())
    .map(([channel, perf]) => {
      const denom = perf.visits > 0 ? perf.visits : Math.max(1, perf.visitors.size);
      return {
        channel,
        visits: perf.visits,
        uniqueVisitors: perf.visitors.size,
        events: perf.events,
        actions: perf.actions,
        avgEventsPerVisit: Math.round((perf.events / denom) * 10) / 10,
        mobilePct: perf.visits > 0 ? Math.round((perf.mobileVisits / perf.visits) * 100) : 0,
        returningPct: perf.visits > 0 ? Math.round((perf.returningVisits / perf.visits) * 100) : 0,
        conversionPct:
          perf.visitors.size > 0
            ? Math.round((perf.convertingVisitors.size / perf.visitors.size) * 100)
            : 0,
      };
    })
    .sort((a, b) => b.visits - a.visits || b.events - a.events);

  return {
    totalVisits: visitEvents.length,
    totalEvents: events.length,
    uniqueVisitors: uniqueVisitorIds.size,
    newVisitors: newIds.size,
    returningVisitors: returningIds.size,
    topChannel: channels[0] ? { channel: channels[0].channel, count: channels[0].count } : null,
    topCountry: countries[0]
      ? { code: countries[0].code, name: countries[0].name, count: countries[0].count }
      : null,
    peakHour,
    peakWeekday,
    channels,
    exactSources,
    countries,
    cities,
    referrers: sortedCountList(referrerCounts, 8),
    campaigns: sortedCountList(campaignCounts, 8),
    refCodes,
    landingPages,
    timezones,
    osBreakdown: sortedCountList(osCounts, 6),
    browserBreakdown: sortedCountList(browserCounts, 6),
    hourlyDistribution,
    weekdayDistribution,
    weekdayHourHeatmap: heatmap,
    maxHeatmapCell,
    dailyTrend,
    engagement,
    funnel,
    registrationFunnel,
    channelPerformance,
  };
}

export function buildVisitorJourneys(events: TrackingEventRecord[]): VisitorJourneySession[] {
  const bySession = new Map<string, TrackingEventRecord[]>();
  for (const ev of events) {
    const sid = ev.sessionId || ev.visitorId || ev.id;
    const list = bySession.get(sid);
    if (list) list.push(ev);
    else bySession.set(sid, [ev]);
  }

  const sessions: VisitorJourneySession[] = [];
  for (const [sessionId, rows] of bySession.entries()) {
    const sorted = [...rows].sort((a, b) => {
      const ta = Date.parse(a.createdAtIso) || 0;
      const tb = Date.parse(b.createdAtIso) || 0;
      return ta - tb;
    });
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    const visitRow = sorted.find((r) => r.eventType === 'visit') ?? first;
    const userRow = sorted.find((r) => r.userId && r.userId !== 'guest');

    const startedAtMs = Date.parse(first.createdAtIso) || 0;
    const lastSeenAtMs = Date.parse(last.createdAtIso) || startedAtMs;
    const durationSec = Math.max(0, Math.floor((lastSeenAtMs - startedAtMs) / 1000));
    const distinctSections = new Set(sorted.map((r) => r.section)).size;

    const cCode = visitRow.countryCode && /^[A-Z]{2}$/.test(visitRow.countryCode) ? visitRow.countryCode : 'ZZ';

    const hasRegistered = sorted.some((r) => r.eventType === 'user_registered');
    const hasLogin = sorted.some((r) => r.eventType === 'user_login');
    const regViewRow = sorted.find((r) => r.eventType === 'registration_view');
    const hasLegacyRegView = sorted.some(
      (r) =>
        (r.eventType === 'section_view' || r.eventType === 'visit') &&
        r.section === 'account' &&
        (!r.userId || r.userId === 'guest')
    );
    const startedRegistration =
      hasRegistered ||
      sorted.some(
        (r) =>
          r.eventType === 'registration_started' ||
          r.eventType === 'registration_abandoned'
      );
    const visitedRegistration =
      Boolean(regViewRow) || hasLegacyRegView || startedRegistration || hasRegistered;
    const abandonedRegistration = visitedRegistration && !hasRegistered && !hasLogin;
    const registrationStatus: VisitorJourneySession['registrationStatus'] = hasRegistered
      ? 'registered'
      : abandonedRegistration
        ? startedRegistration
          ? 'abandoned_auth'
          : 'viewed_only'
        : 'none';
    const registrationTrigger = regViewRow?.detail?.trim()
      ? regViewRow.detail.trim()
      : hasLegacyRegView
        ? 'legacy_account_view'
        : '';

    sessions.push({
      sessionId,
      visitorId: visitRow.visitorId || first.visitorId || '',
      userId: userRow?.userId ?? first.userId ?? 'guest',
      startedAtIso: first.createdAtIso,
      lastSeenAtIso: last.createdAtIso,
      startedAtMs,
      lastSeenAtMs,
      durationSec,
      eventCount: sorted.length,
      distinctSections,
      sourceChannel: resolveChannelFromEvent(visitRow),
      referrerHost: (visitRow.referrerHost || 'direct').trim() || 'direct',
      utmSource: visitRow.utmSource?.trim() ?? '',
      utmCampaign: visitRow.utmCampaign?.trim() ?? '',
      refCode: visitRow.refCode?.trim().toUpperCase() ?? '',
      landingPath: visitRow.landingPath?.trim() || '/',
      countryCode: cCode,
      countryName: visitRow.countryName?.trim() || (cCode === 'ZZ' ? 'Sconosciuto' : cCode),
      city: visitRow.city?.trim() ?? '',
      region: visitRow.region?.trim() ?? '',
      timezone: visitRow.timezone?.trim() ?? '',
      deviceType: visitRow.deviceType,
      language: visitRow.language,
      os: visitRow.os?.trim() ?? '',
      browser: visitRow.browser?.trim() ?? '',
      isReturning: Boolean(visitRow.isReturning),
      hasRegistered,
      hasLogin,
      hasPartnerClick: sorted.some((r) => r.eventType === 'partner_click'),
      hasStrategySaved: sorted.some((r) => r.eventType === 'strategy_saved'),
      visitedRegistration,
      startedRegistration,
      abandonedRegistration,
      registrationStatus,
      registrationTrigger,
      steps: sorted.map((r) => ({
        id: r.id,
        eventType: r.eventType,
        section: r.section,
        detail: r.detail,
        createdAtIso: r.createdAtIso,
        createdAtMs: Date.parse(r.createdAtIso) || 0,
      })),
    });
  }

  return sessions.sort((a, b) => b.lastSeenAtMs - a.lastSeenAtMs);
}

export function buildUserActivityMap(
  events: TrackingEventRecord[]
): Map<string, UserActivityStats> {
  const map = new Map<string, UserActivityStats>();
  for (const ev of events) {
    if (!ev.userId || ev.userId === 'guest') continue;
    let rec = map.get(ev.userId);
    const evMs = Date.parse(ev.createdAtIso) || 0;
    if (!rec) {
      rec = {
        eventsCount: 0,
        lastSeenAtIso: '',
        lastChannel: null,
        countryCode: '',
        countryName: '',
        city: '',
        deviceType: null,
        partnerClicks: 0,
        strategiesEvents: 0,
      };
      map.set(ev.userId, rec);
    }
    rec.eventsCount += 1;
    if (ev.eventType === 'partner_click') rec.partnerClicks += 1;
    if (ev.eventType === 'strategy_saved') rec.strategiesEvents += 1;

    const prevMs = rec.lastSeenAtIso ? Date.parse(rec.lastSeenAtIso) || 0 : 0;
    if (evMs >= prevMs) {
      rec.lastSeenAtIso = ev.createdAtIso;
      rec.lastChannel = resolveChannelFromEvent(ev);
      if (ev.countryCode && /^[A-Z]{2}$/.test(ev.countryCode)) {
        rec.countryCode = ev.countryCode;
        rec.countryName = ev.countryName?.trim() || ev.countryCode;
      }
      if (ev.city?.trim()) rec.city = ev.city.trim();
      rec.deviceType = ev.deviceType;
    }
  }
  return map;
}

export function buildUserCohortSummary(
  users: Array<{
    experienceLevel: string;
    preferredMarket: string;
    strategiesCount: number;
    acceptedEducationalTerms: boolean;
    createdAtIso: string;
  }>,
  nowMs = Date.now()
): UserCohortSummary {
  const totalUsers = users.length;
  const day7Ms = 7 * 24 * 60 * 60 * 1000;
  const day30Ms = 30 * 24 * 60 * 60 * 1000;

  let newLast7d = 0;
  let newLast30d = 0;
  let activatedUsers = 0;
  let totalStrategies = 0;
  let termsAcceptedCount = 0;
  const expMap = new Map<string, number>();
  const mktMap = new Map<string, number>();

  for (const u of users) {
    const ms = Date.parse(u.createdAtIso);
    if (Number.isFinite(ms) && ms > 0) {
      const age = nowMs - ms;
      if (age <= day7Ms) newLast7d += 1;
      if (age <= day30Ms) newLast30d += 1;
    }
    if (u.strategiesCount > 0) activatedUsers += 1;
    totalStrategies += u.strategiesCount;
    if (u.acceptedEducationalTerms) termsAcceptedCount += 1;

    expMap.set(u.experienceLevel, (expMap.get(u.experienceLevel) ?? 0) + 1);
    mktMap.set(u.preferredMarket, (mktMap.get(u.preferredMarket) ?? 0) + 1);
  }

  const denom = Math.max(1, totalUsers);
  const byExperience = Array.from(expMap.entries())
    .map(([label, count]) => ({ label, count, pct: Math.round((count / denom) * 100) }))
    .sort((a, b) => b.count - a.count);
  const byMarket = Array.from(mktMap.entries())
    .map(([label, count]) => ({ label, count, pct: Math.round((count / denom) * 100) }))
    .sort((a, b) => b.count - a.count);

  return {
    totalUsers,
    newLast7d,
    newLast30d,
    activatedUsers,
    activationRatePct: totalUsers > 0 ? Math.round((activatedUsers / totalUsers) * 100) : 0,
    totalStrategies,
    avgStrategiesPerUser: totalUsers > 0 ? Math.round((totalStrategies / totalUsers) * 10) / 10 : 0,
    termsAcceptedCount,
    termsAcceptedPct: totalUsers > 0 ? Math.round((termsAcceptedCount / totalUsers) * 100) : 0,
    byExperience,
    byMarket,
  };
}

export function formatSessionDuration(startedAtMs: number, lastSeenAtMs: number): string {
  const sec = Math.max(0, Math.floor((lastSeenAtMs - startedAtMs) / 1000));
  if (sec < 60) return `${sec}s`;
  const mins = Math.floor(sec / 60);
  const remSec = sec % 60;
  if (mins < 60) return `${mins}m ${String(remSec).padStart(2, '0')}s`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ${String(mins % 60).padStart(2, '0')}m`;
}
