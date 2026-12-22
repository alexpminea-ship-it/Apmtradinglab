import React from 'react';
import { ArrowRight, ExternalLink, ShieldCheck } from 'lucide-react';
import type { AppLanguage } from '../types/trading';
import { OFFICIAL_BROKER_AFFILIATE_URL } from '../data/marketData';
import {
  OFFICIAL_SOCIAL_HANDLE,
  OFFICIAL_SOCIAL_PROFILES,
} from '../utils/socialLinks';
import {
  InstagramBrandIcon,
  TelegramBrandIcon,
  TikTokBrandIcon,
  XBrandIcon,
  YouTubeBrandIcon,
} from './SocialBrandIcons';
import { PuPrimeAffiliateDisclosure } from './PuPrimeAffiliateDisclosure';

export const MIDAS_LOGO_URL =
  '/assets/aistudio/84193dde-b3c8-45a6-94d1-46092d2cdaea_4fd44d3a.jpeg';

interface MidasSignalRoomBannerProps {
  lang: AppLanguage;
  onOpenSignalRoom: () => void;
}

export const MidasSignalRoomBanner: React.FC<MidasSignalRoomBannerProps> = ({
  lang,
  onOpenSignalRoom,
}) => {
  const isEn = lang === 'en';
  const isEs = lang === 'es';

  return (
    <section
      aria-label="MIDAS MARKET — Sala Segnali Ufficiale"
      className="relative overflow-hidden rounded-2xl bg-[#040405] border border-[#59F6DB]/40 p-5 sm:p-6 shadow-[0_0_40px_rgba(212,175,55,0.08)]"
    >
      <div
        className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-[#59F6DB]/10 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-[#59F6DB]/70 to-transparent"
        aria-hidden="true"
      />

      <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 min-w-0">
          <div className="h-24 w-24 sm:h-28 sm:w-28 shrink-0 rounded-2xl bg-black border border-[#59F6DB]/45 overflow-hidden shadow-[0_8px_30px_rgba(0,0,0,0.65)]">
            <img
              src={MIDAS_LOGO_URL}
              alt="MIDAS MARKET — Il Valore della Strategia"
              className="h-full w-full object-cover"
              loading="eager"
            />
          </div>

          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-mono uppercase tracking-[0.16em] text-[#59F6DB]">
              <span>
                {isEn
                  ? 'Official Signal Room'
                  : isEs
                    ? 'Sala de Señales Oficial'
                    : 'Sala Segnali Ufficiale'}
              </span>
              <span className="text-white/25" aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-[#A3B4CD] normal-case tracking-normal font-sans text-xs">
                <ShieldCheck className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
                {isEn
                  ? 'Private Telegram Access'
                  : isEs
                    ? 'Acceso Privado Telegram'
                    : 'Accesso Privato Telegram'}
              </span>
            </div>

            <div className="space-y-0.5">
              <h2 className="text-xl sm:text-2xl font-display font-semibold tracking-tight text-[#F1F6FF]">
                MIDAS MARKET
              </h2>
              <p className="text-xs sm:text-sm tracking-[0.12em] uppercase text-[#59F6DB]/90 font-medium">
                Il Valore della Strategia
              </p>
            </div>

            <p className="text-xs sm:text-sm text-[#A3B4CD] leading-relaxed max-w-2xl">
              {isEn
                ? 'Private signal room access is handled directly through our official MIDAS MARKET Telegram Bot. Start the bot to receive all instructions and unlock your personal invite link.'
                : isEs
                  ? 'El acceso a la sala privada se gestiona directamente a través de nuestro Bot oficial MIDAS MARKET en Telegram. Inicia el bot para recibir las instrucciones y tu enlace privado.'
                  : 'L’accesso alla sala segnali privata è gestito direttamente dal Bot Telegram ufficiale MIDAS MARKET. Avvia il bot per ricevere tutte le istruzioni e ottenere il link privato della sala.'}
            </p>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs text-[#A3B4CD]">
              <span>
                {isEn
                  ? 'Access via MIDAS MARKET Bot'
                  : isEs
                    ? 'Acceso vía Bot MIDAS MARKET'
                    : 'Accesso tramite Bot MIDAS MARKET'}
              </span>
              <span className="text-white/20" aria-hidden="true">·</span>
              <span>
                {isEn
                  ? 'Instructions sent on Telegram'
                  : isEs
                    ? 'Instrucciones en Telegram'
                    : 'Istruzioni complete su Telegram'}
              </span>
              <span className="text-white/20" aria-hidden="true">·</span>
              <span>
                {isEn
                  ? 'Private link after confirmation'
                  : isEs
                    ? 'Enlace privado tras confirmar'
                    : 'Link privato dopo conferma'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-stretch gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenSignalRoom}
            className="min-h-[44px] px-5 py-2.5 rounded-xl gold-metallic-btn text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <TelegramBrandIcon className="h-4 w-4 shrink-0" />
            <span>
              {isEn
                ? 'Join MIDAS MARKET'
                : isEs
                  ? 'Acceder a MIDAS MARKET'
                  : 'Entra in MIDAS MARKET'}
            </span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>

          <div className="space-y-1.5">
            <a
              href={OFFICIAL_BROKER_AFFILIATE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[40px] px-4 py-2 rounded-xl bg-[#0E1728] border border-[#59F6DB]/30 hover:border-[#59F6DB]/60 text-xs font-semibold text-[#59F6DB] hover:text-white inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <span>
                {isEn
                  ? 'Open PU Prime Account'
                  : isEs
                    ? 'Abrir Cuenta PU Prime'
                    : 'Apri Conto PU Prime'}
              </span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </a>
            <PuPrimeAffiliateDisclosure lang={lang} variant="short" className="max-w-[260px] mx-auto" />
          </div>

          <div className="rounded-xl bg-[#0E1728] border border-white/[0.10] px-3 py-2 space-y-1.5">
            <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#A3B4CD] text-center">
              {OFFICIAL_SOCIAL_HANDLE}
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {OFFICIAL_SOCIAL_PROFILES.map((profile) => {
                const Icon =
                  profile.id === 'instagram'
                    ? InstagramBrandIcon
                    : profile.id === 'tiktok'
                      ? TikTokBrandIcon
                      : profile.id === 'x'
                        ? XBrandIcon
                        : YouTubeBrandIcon;
                const colorClass =
                  profile.id === 'instagram'
                    ? 'hover:border-[#E1306C]/60 text-[#F472B6]'
                    : profile.id === 'tiktok'
                      ? 'hover:border-[#25F4EE]/60 text-[#67E8F9]'
                      : profile.id === 'x'
                        ? 'hover:border-white/40 text-[#F1F6FF]'
                        : 'hover:border-[#FF0000]/60 text-[#FF8AA3]';
                return (
                  <a
                    key={profile.id}
                    href={profile.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${profile.label} ${profile.handle}`}
                    title={`${profile.label} · ${profile.handle}`}
                    className={`h-9 rounded-lg bg-[#060B15] border border-white/[0.10] hover:text-white inline-flex items-center justify-center transition-colors ${colorClass}`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                  </a>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <PuPrimeAffiliateDisclosure lang={lang} variant="inline" className="relative mt-5" />
    </section>
  );
};
