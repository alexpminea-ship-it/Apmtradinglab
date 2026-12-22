import React from 'react';
import type { User } from 'firebase/auth';
import { Building2, ExternalLink, Info, Shield, ShieldCheck } from 'lucide-react';
import { motion } from 'motion/react';
import { OFFICIAL_BROKER_AFFILIATE_URL } from '../data/marketData';
import { localizePartner } from '../i18n/localizedData';
import { getTranslations } from '../i18n/translations';
import type { AppLanguage, PartnerBroker } from '../types/trading';
import { BotAffiliateAccessCard } from './BotAffiliateAccessCard';
import { PuPrimeAffiliateDisclosure } from './PuPrimeAffiliateDisclosure';

interface BrokerHubProps {
  partners: PartnerBroker[];
  onOpenSettings: () => void;
  onOpenAffiliateLegal: () => void;
  lang: AppLanguage;
  isOwner?: boolean;
  isDelegatedViewer?: boolean;
  authUser?: User | null;
  userDisplayName?: string;
  onGoToAccount?: () => void;
  onPartnerClick?: (partnerName: string) => void;
}

export const BrokerHub: React.FC<BrokerHubProps> = ({
  partners,
  onOpenSettings,
  onOpenAffiliateLegal,
  lang,
  isOwner = false,
  isDelegatedViewer = false,
  authUser = null,
  userDisplayName,
  onGoToAccount,
  onPartnerClick,
}) => {
  const t = getTranslations(lang);
  // Strictly filter for the official FP Trading IB partner
  const validPartners = partners.filter(
    (p) =>
      p &&
      p.id === 'partner-fpmarkets' &&
      !p.partnerUrl.includes('example')
  );
  const localizedPartners = validPartners.map((p) => localizePartner(p, lang));
  const activeAffiliateUrl =
    localizedPartners[0]?.partnerUrl || OFFICIAL_BROKER_AFFILIATE_URL;

  return (
    <div className="space-y-6">
      {/* Transparency & Affiliation Notice */}
      <section
        aria-label={t.broker.ariaNotice}
        className="rounded-xl obsidian-panel border border-white/[0.12] p-4 sm:p-5 bg-gradient-to-r from-[#59F6DB]/10 via-[#080E1B] to-[#080E1B]"
      >
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-start gap-3">
            <Info
              className="h-5 w-5 text-[#59F6DB] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <p className="text-xs sm:text-sm text-[#F1F6FF] leading-relaxed">
                <strong className="text-[#59F6DB] font-semibold">
                  {lang === 'en'
                    ? 'Official Bot Broker & PU Prime Affiliate Disclosure:'
                    : lang === 'es'
                      ? 'Bróker Oficial del Bot y Divulgación de Afiliación PU Prime:'
                      : 'Broker Ufficiale Bot & Trasparenza Affiliazione PU Prime:'}
                </strong>{' '}
                {lang === 'en'
                  ? 'APM Trading Lab is an independent educational platform. We are not a broker and do not hold client funds.'
                  : lang === 'es'
                    ? 'APM Trading Lab es una plataforma educativa independiente. No somos un bróker ni custodiamos fondos de clientes.'
                    : 'APM Trading Lab è una piattaforma educativa indipendente. Non deteniamo fondi e non siamo un broker.'}
              </p>
              <p className="text-[11px] text-[#A3B4CD] leading-relaxed">
                {lang === 'en' ? (
                  <>
                    The MT5 Bot download is <strong className="text-[#FCD34D]">temporarily paused</strong> pending the official release. To stay on the priority list, register on <strong className="text-[#F1F6FF]">PU Prime</strong> via our official affiliate link (affid MTQ3MTI3NA==): no minimum deposit is requested by this site.
                  </>
                ) : lang === 'es' ? (
                  <>
                    La descarga del Bot MT5 está <strong className="text-[#FCD34D]">temporalmente bloqueada</strong> a la espera del lanzamiento oficial. Para permanecer en la lista prioritaria, regístrate en <strong className="text-[#F1F6FF]">PU Prime</strong> mediante nuestro enlace oficial de afiliado (affid MTQ3MTI3NA==): este sitio no solicita ningún depósito mínimo.
                  </>
                ) : (
                  <>
                    Il download del Bot MT5 è <strong className="text-[#FCD34D]">momentaneamente bloccato</strong> in attesa del rilascio ufficiale. Per restare in lista prioritaria devi comunque registrarti su <strong className="text-[#F1F6FF]">PU Prime</strong> tramite il link affiliato ufficiale (affid MTQ3MTI3NA==): non è richiesto alcun deposito minimo dal sito.
                  </>
                )}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenAffiliateLegal}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#080E1B] border border-white/[0.08] text-xs font-semibold text-[#A3B4CD] hover:text-[#F1F6FF] hover:border-[#59F6DB]/45 transition-colors whitespace-nowrap"
            >
              {lang === 'en'
                ? 'Full Disclosure'
                : lang === 'es'
                  ? 'Divulgación Completa'
                  : 'Informativa Completa'}
            </button>
            {isOwner && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#080E1B] border border-white/[0.12] text-xs font-semibold text-[#59F6DB] hover:border-[#59F6DB]/60 transition-colors whitespace-nowrap"
              >
                {t.broker.manageLinksBtn}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Primary 3-Step Bot Affiliate Unlock & AI Verification Bot */}
      <BotAffiliateAccessCard
        authUser={authUser}
        userDisplayName={userDisplayName}
        lang={lang}
        isOwner={isOwner}
        isDelegatedViewer={isDelegatedViewer}
        affiliateUrl={activeAffiliateUrl}
        onPartnerClick={onPartnerClick}
        onGoToAccount={onGoToAccount}
      />

      {/* Official FP Trading Partner Broker Card */}
      {localizedPartners.length === 0 ? (
        <div className="obsidian-panel rounded-xl p-8 text-center space-y-2 border border-white/[0.08]">
          <Building2 className="h-8 w-8 text-[#59F6DB] mx-auto" aria-hidden="true" />
          <h3 className="text-sm font-bold text-[#F1F6FF]">
            {lang === 'en'
              ? 'Partner Broker Section Under Review'
              : lang === 'es'
                ? 'Sección de Bróker Asociado en Revisión'
                : 'Sezione Broker Partner in Aggiornamento'}
          </h3>
          <p className="text-xs text-[#A3B4CD]">
            {lang === 'en'
              ? 'Third-party broker links are currently under contractual review to guarantee full transparency.'
              : lang === 'es'
                ? 'Los enlaces con brókers terceros están en revisión contractual para garantizar la máxima transparencia.'
                : 'I collegamenti con broker terzi regolamentati sono attualmente in fase di revisione contrattuale per garantire la massima trasparenza.'}
          </p>
        </div>
      ) : (
        <div className="max-w-3xl mx-auto">
          {localizedPartners.map((broker) => (
            <motion.article
              key={broker.id}
              whileHover={{ y: -2 }}
              transition={{ duration: 0.2 }}
              className="rounded-xl obsidian-panel p-6 sm:p-7 flex flex-col justify-between gap-6 border border-white/[0.12]"
            >
              <div className="space-y-4">
                <div className="pb-4 border-b border-white/[0.08]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs text-[#59F6DB] font-semibold">
                      <Building2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{broker.categoryTitle}</span>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-md bg-[#22C55E]/15 border border-[#22C55E]/30 text-[#57EDC4] text-[10px] font-mono font-semibold">
                      {lang === 'en'
                        ? 'Official Partner · affid MTQ3MTI3NA=='
                        : lang === 'es'
                          ? 'Socio Oficial · affid MTQ3MTI3NA=='
                          : 'Partner Ufficiale · affid MTQ3MTI3NA=='}
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-[#F1F6FF] mt-2">
                    {broker.name}
                  </h3>
                  <div className="flex items-center gap-1.5 text-xs text-[#A3B4CD] mt-1.5">
                    <ShieldCheck className="h-4 w-4 text-[#22C55E] shrink-0" aria-hidden="true" />
                    <span>{broker.regulationNote}</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-[#060B15] border border-white/[0.08]">
                    <span className="text-[#A3B4CD] block text-[11px] mb-1">
                      {t.broker.minDepositLabel}
                    </span>
                    <span className="font-mono font-bold text-[#59F6DB] text-sm">
                      {broker.minDepositLabel}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-[#060B15] border border-white/[0.08]">
                    <span className="text-[#A3B4CD] block text-[11px] mb-1">
                      {t.broker.platformsLabel}
                    </span>
                    <span className="font-semibold text-[#F1F6FF] text-xs">
                      {broker.platforms}
                    </span>
                  </div>
                </div>

                <div className="space-y-2 pt-2">
                  <span className="text-xs font-semibold text-[#59F6DB] block">
                    {lang === 'en'
                      ? 'PU Prime highlights for MT5 & APM Trading Lab Bot:'
                      : lang === 'es'
                        ? 'Ventajas de PU Prime para MT5 y el Bot APM Trading Lab:'
                        : 'Vantaggi PU Prime per MT5 & Bot APM Trading Lab:'}
                  </span>
                  <ul className="space-y-2 text-xs text-[#A3B4CD] leading-relaxed">
                    {broker.highlights.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <Shield
                          className="h-3.5 w-3.5 text-[#59F6DB] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Mandatory Public Pre-Click Disclosure & Action */}
              <div className="pt-4 border-t border-white/[0.08] space-y-4">
                <PuPrimeAffiliateDisclosure lang={lang} variant="card" />

                <div className="space-y-2">
                  <a
                    href={broker.partnerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => onPartnerClick?.(broker.name)}
                    className="w-full min-h-[46px] px-5 py-3 rounded-xl gold-metallic-btn text-xs sm:text-sm font-bold flex items-center justify-center gap-2 text-center transition-all"
                  >
                    <span>{broker.ctaLabel}</span>
                    <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </a>
                  <PuPrimeAffiliateDisclosure lang={lang} variant="short" />
                </div>
              </div>
            </motion.article>
          ))}
        </div>
      )}
    </div>
  );
};

