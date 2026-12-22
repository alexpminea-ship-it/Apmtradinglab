import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, Lock, ShieldCheck, X } from 'lucide-react';
import type { AppLanguage } from '../types/trading';
import {
  isLegacySafetradeValue,
  MIDAS_INSTAGRAM_HANDLE,
  MIDAS_INSTAGRAM_URL,
  OFFICIAL_SOCIAL_HANDLE,
  OFFICIAL_SOCIAL_PROFILES,
  type SocialLinksConfig,
} from '../utils/socialLinks';
import { OFFICIAL_BROKER_AFFILIATE_URL } from '../data/marketData';
import {
  InstagramBrandIcon,
  TelegramBrandIcon,
  TikTokBrandIcon,
  XBrandIcon,
  YouTubeBrandIcon,
} from './SocialBrandIcons';
import { MIDAS_LOGO_URL } from './MidasSignalRoomBanner';
import { PuPrimeAffiliateDisclosure } from './PuPrimeAffiliateDisclosure';

interface MidasPublicInfoResponse {
  roomName: string;
  tagline: string;
  botDisplayName?: string;
  botConnected: boolean;
  botUsername: string;
  botDeepLink: string;
  brokerAffiliateUrl: string;
  instagramHandle?: string;
  instagramUrl?: string;
  siteUrl: string;
  pollingActive: boolean;
}

interface TelegramSignalRoomModalProps {
  open: boolean;
  onClose: () => void;
  socialLinks: SocialLinksConfig;
  lang: AppLanguage;
  isOwner: boolean;
  onOpenOwnerSettings?: () => void;
}

export const TelegramSignalRoomModal: React.FC<TelegramSignalRoomModalProps> = ({
  open,
  onClose,
  socialLinks,
  lang,
  isOwner,
  onOpenOwnerSettings,
}) => {
  const isEn = lang === 'en';
  const isEs = lang === 'es';

  const [info, setInfo] = useState<MidasPublicInfoResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const loadMidasInfo = useCallback(async () => {
    setLoading(true);
    try {
      const resp = await fetch('/api/telegram/midas-info');
      if (!resp.ok) return;
      const data = (await resp.json()) as MidasPublicInfoResponse;
      setInfo(data);
    } catch {
      // Keep clean default constants if temporarily offline
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    void loadMidasInfo();
  }, [open, loadMidasInfo]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const brokerUrl = info?.brokerAffiliateUrl || OFFICIAL_BROKER_AFFILIATE_URL;
  const botDisplayName = info?.botDisplayName || 'MIDAS MARKET';
  const botUsername = info?.botUsername || 'APMTradingLabBot';
  const botDeepLink = info?.botDeepLink || `https://t.me/${botUsername}?start=midas`;
  const rawIgUrl = info?.instagramUrl || socialLinks.instagramUrl || MIDAS_INSTAGRAM_URL;
  const instagramUrl = isLegacySafetradeValue(rawIgUrl) ? MIDAS_INSTAGRAM_URL : rawIgUrl;
  const rawIgHandle = info?.instagramHandle || socialLinks.instagramHandle || MIDAS_INSTAGRAM_HANDLE;
  const instagramHandle = isLegacySafetradeValue(rawIgHandle) ? MIDAS_INSTAGRAM_HANDLE : rawIgHandle;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="midas-signal-room-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl bg-[#060A14] border border-[#59F6DB]/40 shadow-[0_24px_80px_rgba(0,0,0,0.85)]">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-[#59F6DB]/80 to-transparent"
          aria-hidden="true"
        />

        {/* Sticky Header */}
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 px-5 sm:px-6 py-4 bg-[#060A14]/95 backdrop-blur-md border-b border-white/[0.08]">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="h-12 w-12 shrink-0 rounded-xl bg-black border border-[#59F6DB]/45 overflow-hidden">
              <img
                src={MIDAS_LOGO_URL}
                alt="MIDAS MARKET"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono uppercase tracking-[0.14em] text-[#59F6DB]">
                <span>
                  {isEn
                    ? 'Official Signal Room'
                    : isEs
                      ? 'Sala de Señales Oficial'
                      : 'Sala Segnali Ufficiale'}
                </span>
                <span className="text-white/25" aria-hidden="true">·</span>
                <span className="text-[#A3B4CD] normal-case tracking-normal font-sans">
                  {isEn
                    ? 'Private Telegram Group'
                    : isEs
                      ? 'Grupo Privado Telegram'
                      : 'Sala Privata Telegram'}
                </span>
              </div>
              <h2
                id="midas-signal-room-title"
                className="text-lg sm:text-xl font-display font-semibold tracking-tight text-[#F1F6FF]"
              >
                MIDAS MARKET
                <span className="hidden sm:inline text-[#A3B4CD] font-normal"> — </span>
                <span className="block sm:inline text-sm sm:text-xl text-[#59F6DB] font-normal">
                  Il Valore della Strategia
                </span>
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : isEs ? 'Cerrar' : 'Chiudi'}
            className="h-9 w-9 shrink-0 rounded-lg border border-white/[0.12] bg-[#0E1728] text-[#A3B4CD] hover:text-[#F1F6FF] hover:border-white/25 transition-colors flex items-center justify-center"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-5 sm:px-6 py-6 space-y-6">
          {/* Hero Emblem & Value Statement */}
          <div className="flex flex-col md:flex-row items-center gap-6 pb-6 border-b border-white/[0.08]">
            <div className="h-40 w-40 sm:h-44 sm:w-44 shrink-0 rounded-2xl bg-black border border-[#59F6DB]/50 overflow-hidden shadow-[0_0_40px_rgba(212,175,55,0.14)]">
              <img
                src={MIDAS_LOGO_URL}
                alt="MIDAS MARKET — Il Valore della Strategia"
                className="h-full w-full object-cover"
              />
            </div>

            <div className="space-y-3 text-center md:text-left min-w-0">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#59F6DB]">
                <Lock className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
                <span>
                  {isEn
                    ? 'Verified Access via Telegram Bot'
                    : isEs
                      ? 'Acceso Verificado con Bot de Telegram'
                      : 'Accesso Riservato tramite Bot Telegram'}
                </span>
              </div>

              <p className="text-sm text-[#F1F6FF] leading-relaxed">
                {isEn
                  ? 'Access to the private MIDAS MARKET signal room is managed exclusively through our official Telegram Bot. Start the bot to receive all instructions and complete your verification to receive the private invite link.'
                  : isEs
                    ? 'El acceso a la sala privada MIDAS MARKET se gestiona exclusivamente mediante nuestro Bot oficial de Telegram. Inicia el bot para recibir todas las instrucciones y tu enlace privado tras la verificación.'
                    : 'L’ingresso alla sala segnali privata MIDAS MARKET è gestito esclusivamente dal Bot Telegram ufficiale. Avvia il bot per ricevere tutte le istruzioni e, una volta completata la verifica, ti invierà direttamente il link privato della sala.'}
              </p>
            </div>
          </div>

          {/* 3-Step Access Architecture */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-xl bg-[#0E1728] border border-white/[0.08] p-4 space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#59F6DB]">
                01 · {isEn ? 'Start Bot' : isEs ? 'Inicia Bot' : 'Avvia il Bot'}
              </div>
              <h3 className="text-sm font-semibold text-[#F1F6FF]">
                {isEn
                  ? 'Open MIDAS MARKET Bot'
                  : isEs
                    ? 'Abre Bot MIDAS MARKET'
                    : 'Apri il Bot MIDAS MARKET'}
              </h3>
              <p className="text-xs text-[#A3B4CD] leading-relaxed">
                {isEn
                  ? 'Launch the official Telegram bot to receive the exact instructions required to join the private room.'
                  : isEs
                    ? 'Inicia el bot oficial de Telegram para recibir las instrucciones exactas para entrar a la sala privada.'
                    : 'Avvia il bot ufficiale su Telegram per ricevere tutte le indicazioni necessarie per accedere alla sala privata.'}
              </p>
            </div>

            <div className="rounded-xl bg-[#0E1728] border border-[#59F6DB]/30 p-4 space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#59F6DB]">
                02 · {isEn ? 'Broker Link' : isEs ? 'Enlace Broker' : 'Registrazione'}
              </div>
              <h3 className="text-sm font-semibold text-[#F1F6FF]">
                {isEn
                  ? 'Open PU Prime Account'
                  : isEs
                    ? 'Abre Cuenta PU Prime'
                    : 'Registrati su PU Prime'}
              </h3>
              <p className="text-xs text-[#A3B4CD] leading-relaxed">
                {isEn
                  ? 'Use the official PU Prime affiliate link available on this site and follow the steps shown directly inside the Telegram bot.'
                  : isEs
                    ? 'Usa el enlace oficial de PU Prime disponible en el sitio y sigue los pasos indicados dentro del bot de Telegram.'
                    : 'Utilizza il link broker affiliato ufficiale PU Prime presente sul sito e segui i passaggi indicati direttamente dal bot su Telegram.'}
              </p>
              <a
                href={brokerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 pt-1 text-xs font-semibold text-[#59F6DB] hover:text-white underline underline-offset-4"
              >
                <span>
                  {isEn ? 'Open PU Prime link' : isEs ? 'Abrir enlace PU Prime' : 'Vai al link PU Prime'}
                </span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>

            <div className="rounded-xl bg-[#0E1728] border border-white/[0.08] p-4 space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#38BDF8]">
                03 · {isEn ? 'Private Invite' : isEs ? 'Acceso Privado' : 'Link Privato'}
              </div>
              <h3 className="text-sm font-semibold text-[#F1F6FF]">
                {isEn
                  ? 'Confirm & Enter'
                  : isEs
                    ? 'Confirma y Entra'
                    : 'Conferma & Entra'}
              </h3>
              <p className="text-xs text-[#A3B4CD] leading-relaxed">
                {isEn
                  ? 'Send your confirmation directly inside the Telegram bot. Once verified, the bot will send you the private MIDAS MARKET room link.'
                  : isEs
                    ? 'Envía tu confirmación en el bot de Telegram. Tras verificarla, recibirás el enlace privado de MIDAS MARKET.'
                    : 'Invia la conferma direttamente nel bot Telegram. Una volta verificata, riceverai il link privato per entrare in MIDAS MARKET.'}
              </p>
            </div>
          </div>

          {/* Clarification Box: Bot Role */}
          <div className="rounded-xl bg-[#0E1728] border border-white/[0.08] px-4 py-3 flex items-start gap-3 text-xs text-[#A3B4CD]">
            <ShieldCheck className="h-4 w-4 text-[#59F6DB] shrink-0 mt-0.5" aria-hidden="true" />
            <p className="leading-relaxed">
              {isEn
                ? 'The MIDAS MARKET Telegram bot handles onboarding, access instructions, and delivery of the private room link. It does not post automated bot signals inside the MIDAS MARKET room.'
                : isEs
                  ? 'El bot de Telegram MIDAS MARKET gestiona únicamente la bienvenida, instrucciones y el envío del enlace privado. No envía señales automáticas dentro de la sala.'
                  : 'Il Bot MIDAS MARKET gestisce esclusivamente la procedura di ingresso, le istruzioni su Telegram e l’invio del link privato alla sala. Non invia segnali automatici nella sala.'}
            </p>
          </div>

          {/* Primary CTAs */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-white/[0.08]">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
              <a
                href={botDeepLink}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[46px] px-5 py-2.5 rounded-xl gold-metallic-btn text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <TelegramBrandIcon className="h-4 w-4 shrink-0" />
                <span>
                  {isEn
                    ? 'Start Telegram Bot to Join'
                    : isEs
                      ? 'Iniciar Bot Telegram'
                      : 'Avvia Bot Telegram & Entra'}
                </span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </a>

              <a
                href={brokerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#0E1728] border border-[#59F6DB]/35 hover:border-[#59F6DB]/70 text-xs sm:text-sm font-semibold text-[#59F6DB] hover:text-white inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {isEn ? 'Open PU Prime' : isEs ? 'Abrir PU Prime' : 'Apri Conto PU Prime'}
                </span>
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {OFFICIAL_SOCIAL_PROFILES.map((profile) => {
                const Icon =
                  profile.id === 'instagram'
                    ? InstagramBrandIcon
                    : profile.id === 'tiktok'
                      ? TikTokBrandIcon
                      : profile.id === 'x'
                        ? XBrandIcon
                        : YouTubeBrandIcon;
                const href = profile.id === 'instagram' ? instagramUrl : profile.url;
                const handle = profile.id === 'instagram' ? instagramHandle : profile.handle;
                const colorClass =
                  profile.id === 'instagram'
                    ? 'border-[#E1306C]/35 hover:border-[#E1306C]/70 text-[#F472B6]'
                    : profile.id === 'tiktok'
                      ? 'border-[#25F4EE]/30 hover:border-[#25F4EE]/70 text-[#67E8F9]'
                      : profile.id === 'x'
                        ? 'border-white/[0.15] hover:border-white/45 text-[#F1F6FF]'
                        : 'border-[#FF0000]/35 hover:border-[#FF0000]/70 text-[#FF8AA3]';
                return (
                  <a
                    key={profile.id}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${profile.label} ${handle}`}
                    title={`${profile.label} · ${handle}`}
                    className={`h-[44px] w-[44px] rounded-xl bg-[#0E1728] border hover:text-white inline-flex items-center justify-center transition-colors shrink-0 ${colorClass}`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                  </a>
                );
              })}
            </div>
          </div>
          <div className="text-[11px] font-mono text-[#A3B4CD]">
            Instagram · TikTok · X · YouTube:{' '}
            <span className="text-[#59F6DB]">{OFFICIAL_SOCIAL_HANDLE}</span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#A3B4CD]">
            <span>
              Bot: <strong className="text-[#59F6DB]">{botDisplayName}</strong>
              {loading ? ' · …' : ''}
            </span>
            {isOwner && onOpenOwnerSettings && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenOwnerSettings();
                }}
                className="font-sans text-[#59F6DB] hover:text-white underline underline-offset-4 font-semibold"
              >
                Impostazioni Owner
              </button>
            )}
          </div>

          <PuPrimeAffiliateDisclosure lang={lang} variant="inline" />

          <p className="text-[11px] text-[#8E939D] leading-relaxed">
            {isEn
              ? 'Trading leveraged financial instruments involves substantial risk of loss. MIDAS MARKET room access and educational content do not constitute personalized financial advice; every trader remains responsible for their own capital and risk management.'
              : isEs
                ? 'Operar con instrumentos financieros apalancados conlleva un alto riesgo de pérdida. El acceso a MIDAS MARKET y sus contenidos no constituyen asesoramiento financiero personalizado.'
                : 'Il trading su strumenti finanziari con leva comporta un rischio elevato di perdita del capitale. I contenuti della sala MIDAS MARKET hanno scopo informativo e non costituiscono consulenza finanziaria personalizzata.'}
          </p>
        </div>
      </div>
    </div>
  );
};
