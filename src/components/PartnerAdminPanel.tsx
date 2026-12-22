import React, { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Cpu,
  ExternalLink,
  RotateCcw,
  Save,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { AppLanguage, PartnerBroker } from '../types/trading';
import {
  DEFAULT_SOCIAL_LINKS,
  type SocialLinksConfig,
} from '../utils/socialLinks';
import { OwnerBotArchitectureGuide } from './OwnerBotArchitectureGuide';
import { InstagramBrandIcon, TelegramBrandIcon } from './SocialBrandIcons';

interface PartnerAdminPanelProps {
  partners: PartnerBroker[];
  currentPin?: string;
  onSavePartners: (updated: PartnerBroker[]) => void;
  onResetPartners: () => void;
  onChangePin?: (newPin: string) => void;
  lang: AppLanguage;
  isOwner?: boolean;
  onOpenOwnerUsers?: () => void;
  onGoToAccount?: () => void;
  socialLinks?: SocialLinksConfig;
  onSaveSocialLinks?: (next: SocialLinksConfig) => void;
  onResetSocialLinks?: () => void;
  onOpenSignalRoom?: () => void;
}

type OwnerSettingsTab = 'bot_logic' | 'broker' | 'social';

export const PartnerAdminPanel: React.FC<PartnerAdminPanelProps> = ({
  partners,
  onSavePartners,
  onResetPartners,
  lang,
  isOwner = false,
  onOpenOwnerUsers,
  onGoToAccount,
  socialLinks = DEFAULT_SOCIAL_LINKS,
  onSaveSocialLinks,
  onResetSocialLinks,
  onOpenSignalRoom,
}) => {
  const [activeTab, setActiveTab] = useState<OwnerSettingsTab>('bot_logic');
  const [drafts, setDrafts] = useState<PartnerBroker[]>(partners);
  const [socialDraft, setSocialDraft] = useState<SocialLinksConfig>(socialLinks);
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    setDrafts(partners);
  }, [partners]);

  useEffect(() => {
    setSocialDraft(socialLinks);
  }, [socialLinks]);

  if (!isOwner) {
    return (
      <section
        aria-label="Area Riservata Amministratore"
        className="max-w-md mx-auto rounded-xl obsidian-panel p-6 sm:p-8 space-y-5 border border-[#EF4444]/30 text-center"
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/40 text-[#EF4444] mx-auto">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <h2 className="text-lg font-bold text-[#F1F6FF]">
            Accesso Riservato all'Amministratore
          </h2>
          <p className="text-xs text-[#A3B4CD] leading-relaxed">
            La gestione dei link partner e delle impostazioni tecniche è protetta e riservata esclusivamente al titolare verificato di APM Trading Lab.
          </p>
        </div>
        {onGoToAccount && (
          <button
            type="button"
            onClick={onGoToAccount}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl gold-metallic-btn text-xs font-bold"
          >
            Accedi con Account Autorizzato
          </button>
        )}
      </section>
    );
  }

  const updateField = (
    index: number,
    field: keyof PartnerBroker,
    value: string
  ) => {
    setDrafts((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    );
  };

  const updateHighlights = (index: number, rawLines: string) => {
    const lines = rawLines
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    setDrafts((prev) =>
      prev.map((item, i) =>
        i === index
          ? { ...item, highlights: lines.length > 0 ? lines : item.highlights }
          : item
      )
    );
  };

  const handleSaveAll = (e: React.FormEvent) => {
    e.preventDefault();
    onSavePartners(drafts);
    setStatusMessage('Configurazione link partner salvata con successo.');
    setTimeout(() => setStatusMessage(''), 3500);
  };

  const handleReset = () => {
    onResetPartners();
    setStatusMessage('Link partner reimpostati ai valori predefiniti.');
    setTimeout(() => setStatusMessage(''), 3000);
  };

  const handleSaveSocial = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSocialLinks?.(socialDraft);
    setStatusMessage('Collegamenti Social e Sala Segnali Telegram salvati con successo.');
    setTimeout(() => setStatusMessage(''), 3500);
  };

  const handleResetSocial = () => {
    onResetSocialLinks?.();
    setStatusMessage('Collegamenti Social reimpostati ai valori predefiniti.');
    setTimeout(() => setStatusMessage(''), 3000);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Top Banner */}
      <div className="obsidian-panel rounded-xl p-5 sm:p-6 border border-white/[0.12] bg-gradient-to-r from-[#59F6DB]/10 via-[#080E1B] to-[#080E1B] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#59F6DB]/20 border border-[#59F6DB]/40 text-[#59F6DB] shrink-0">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#59F6DB]">
              <span>Impostazioni Owner</span>
              <span className="text-white/25" aria-hidden="true">·</span>
              <span className="text-[#22C55E]">Autenticato</span>
            </div>
            <h2 className="text-lg font-bold text-[#F1F6FF]">
              {activeTab === 'bot_logic'
                ? 'Come funzionano i Bot (spiegato semplice)'
                : activeTab === 'social'
                  ? 'I tuoi Social e la Sala Telegram'
                  : 'Il tuo Link Broker (PU Prime)'}
            </h2>
            <p className="text-xs text-[#A3B4CD] leading-relaxed">
              {activeTab === 'bot_logic'
                ? 'Tutto spiegato in parole facili: cosa fa ogni bot, dove lavora e come si collega a MetaTrader 5.'
                : activeTab === 'social'
                  ? 'Qui cambi i nomi e i link che vedono le persone quando vogliono seguirti su Telegram o Instagram.'
                  : 'Qui controlli il tuo link personale PU Prime e le scritte obbligatorie che appaiono sotto i pulsanti.'}
            </p>
          </div>
        </div>

        {onOpenOwnerUsers && (
          <button
            type="button"
            onClick={onOpenOwnerUsers}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#060B15] border border-white/[0.12] text-xs font-semibold text-[#59F6DB] hover:bg-[#59F6DB]/15 transition-all inline-flex items-center gap-2 shrink-0"
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            <span>Elenco Iscritti</span>
          </button>
        )}
      </div>

      {/* Owner Settings Section Switcher */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => setActiveTab('bot_logic')}
          className={`min-h-[46px] px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 transition-all ${
            activeTab === 'bot_logic'
              ? 'bg-[#59F6DB]/20 border border-[#59F6DB]/50 text-[#59F6DB]'
              : 'obsidian-panel border border-white/[0.08] text-[#A3B4CD] hover:text-[#F1F6FF]'
          }`}
        >
          <Cpu className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Come funzionano i Bot</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('social')}
          className={`min-h-[46px] px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 transition-all ${
            activeTab === 'social'
              ? 'bg-[#59F6DB]/20 border border-[#59F6DB]/50 text-[#59F6DB]'
              : 'obsidian-panel border border-white/[0.08] text-[#A3B4CD] hover:text-[#F1F6FF]'
          }`}
        >
          <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Social & Telegram</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('broker')}
          className={`min-h-[46px] px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 transition-all ${
            activeTab === 'broker'
              ? 'bg-[#59F6DB]/20 border border-[#59F6DB]/50 text-[#59F6DB]'
              : 'obsidian-panel border border-white/[0.08] text-[#A3B4CD] hover:text-[#F1F6FF]'
          }`}
        >
          <Building2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Link Broker PU Prime</span>
        </button>
      </div>

      {activeTab === 'bot_logic' && <OwnerBotArchitectureGuide lang={lang} />}

      {(activeTab === 'broker' || activeTab === 'social') && statusMessage && (
        <div className="rounded-xl p-3 bg-[#22C55E]/15 border border-[#22C55E]/30 text-[#57EDC4] text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Social & Telegram Signal Room Editor */}
      {activeTab === 'social' && (
        <form onSubmit={handleSaveSocial} className="space-y-5">
          <div className="obsidian-panel rounded-xl p-5 sm:p-6 border border-white/[0.08] space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#59F6DB]">
                <TelegramBrandIcon className="h-4 w-4 text-[#38BDF8]" />
                <span>Sala Segnali Telegram & Profilo Instagram</span>
              </div>
              {onOpenSignalRoom && (
                <button
                  type="button"
                  onClick={onOpenSignalRoom}
                  className="text-xs font-semibold text-[#38BDF8] hover:text-white underline underline-offset-4"
                >
                  Apri Sala Segnali Telegram
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1.5">
                <label htmlFor="social-tg-handle" className="text-[#A3B4CD] font-medium block">
                  Nome canale Telegram (con @)
                </label>
                <p className="text-[11px] text-[#A3B4CD]">
                  È il nome che compare sul sito per farti trovare subito su Telegram.
                </p>
                <input
                  id="social-tg-handle"
                  type="text"
                  value={socialDraft.telegramHandle}
                  onChange={(e) =>
                    setSocialDraft((prev) => ({ ...prev, telegramHandle: e.target.value }))
                  }
                  placeholder="@apmtradinglab"
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#060B15] border border-white/[0.08] text-[#F1F6FF] font-mono outline-none focus:border-[#59F6DB]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="social-tg-url" className="text-[#59F6DB] font-semibold block">
                  Link che apre Telegram
                </label>
                <p className="text-[11px] text-[#A3B4CD]">
                  L’indirizzo esatto che si apre quando una persona tocca il bottone Telegram.
                </p>
                <input
                  id="social-tg-url"
                  type="url"
                  required
                  value={socialDraft.telegramUrl}
                  onChange={(e) =>
                    setSocialDraft((prev) => ({ ...prev, telegramUrl: e.target.value }))
                  }
                  placeholder="https://t.me/apmtradinglab"
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#060B15] border border-[#38BDF8]/40 text-[#F1F6FF] font-mono outline-none focus:border-[#38BDF8]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="social-ig-handle" className="text-[#A3B4CD] font-medium flex items-center gap-1.5">
                  <InstagramBrandIcon className="h-3.5 w-3.5 text-[#F472B6]" />
                  <span>Nome profilo Instagram (con @)</span>
                </label>
                <p className="text-[11px] text-[#A3B4CD]">
                  Il tuo nome su Instagram. Se lasci vuoto, non si vede nessun errore.
                </p>
                <input
                  id="social-ig-handle"
                  type="text"
                  value={socialDraft.instagramHandle}
                  onChange={(e) =>
                    setSocialDraft((prev) => ({ ...prev, instagramHandle: e.target.value }))
                  }
                  placeholder="@apmtradinglab"
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#060B15] border border-white/[0.08] text-[#F1F6FF] font-mono outline-none focus:border-[#59F6DB]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="social-ig-url" className="text-[#A3B4CD] font-medium block">
                  Link che apre Instagram
                </label>
                <p className="text-[11px] text-[#A3B4CD]">
                  Copia e incolla l’indirizzo completo del tuo profilo Instagram.
                </p>
                <input
                  id="social-ig-url"
                  type="url"
                  value={socialDraft.instagramUrl}
                  onChange={(e) =>
                    setSocialDraft((prev) => ({ ...prev, instagramUrl: e.target.value }))
                  }
                  placeholder="https://instagram.com/apmtradinglab"
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#060B15] border border-white/[0.08] text-[#F1F6FF] font-mono outline-none focus:border-[#59F6DB]"
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label htmlFor="social-tagline" className="text-[#A3B4CD] font-medium block">
                  Frase corta sotto il titolo Telegram
                </label>
                <p className="text-[11px] text-[#A3B4CD]">
                  Una riga semplice per spiegare alla gente cosa trova dentro la sala.
                </p>
                <textarea
                  id="social-tagline"
                  rows={2}
                  maxLength={220}
                  value={socialDraft.signalRoomTagline}
                  onChange={(e) =>
                    setSocialDraft((prev) => ({ ...prev, signalRoomTagline: e.target.value }))
                  }
                  className="w-full p-3 rounded-xl bg-[#060B15] border border-white/[0.08] text-[#F1F6FF] text-xs outline-none focus:border-[#59F6DB] resize-none"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={handleResetSocial}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#060B15] border border-white/[0.08] text-xs font-semibold text-[#A3B4CD] hover:text-[#EF4444] transition-colors inline-flex items-center gap-1.5"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Ripristina Default</span>
            </button>

            <button
              type="submit"
              className="min-h-[44px] px-6 py-2.5 rounded-xl gold-metallic-btn text-xs font-bold inline-flex items-center gap-2"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>Salva Link Social</span>
            </button>
          </div>
        </form>
      )}

      {/* Editor Form */}
      {activeTab === 'broker' && (
      <form onSubmit={handleSaveAll} className="space-y-6">
        {drafts.slice(0, 1).map((partner, index) => (
          <div
            key={partner.id}
            className="obsidian-panel rounded-xl p-5 sm:p-6 border border-white/[0.08] space-y-4"
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#59F6DB]">
                <Building2 className="h-4 w-4 text-[#59F6DB]" aria-hidden="true" />
                <span>Broker Affiliato Unico: {partner.name}</span>
              </div>
              <a
                href={partner.partnerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-[#A3B4CD] hover:text-[#F1F6FF] inline-flex items-center gap-1 font-mono"
              >
                <span>Test Link</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1.5">
                <label className="text-[#A3B4CD] font-medium block">Nome del Broker</label>
                <p className="text-[11px] text-[#A3B4CD]">Il nome che appare sul sito (lascia PU Prime).</p>
                <input
                  type="text"
                  value={partner.name}
                  onChange={(e) => updateField(index, 'name', e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#060B15] border border-white/[0.08] text-[#F1F6FF] outline-none focus:border-[#59F6DB]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[#A3B4CD] font-medium block">Cosa offre (mercati)</label>
                <p className="text-[11px] text-[#A3B4CD]">Titolo breve sotto il nome (es. Forex, Oro, Indici).</p>
                <input
                  type="text"
                  value={partner.categoryTitle}
                  onChange={(e) => updateField(index, 'categoryTitle', e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#060B15] border border-white/[0.08] text-[#F1F6FF] outline-none focus:border-[#59F6DB]"
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-[#59F6DB] font-semibold block">
                  Il tuo Link Personale PU Prime
                </label>
                <p className="text-[11px] text-[#A3B4CD]">
                  È il link più importante: chi apre un conto da questo indirizzo risulta arrivato tramite te.
                </p>
                <input
                  type="url"
                  required
                  value={partner.partnerUrl}
                  onChange={(e) => updateField(index, 'partnerUrl', e.target.value)}
                  placeholder="https://..."
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#060B15] border border-[#59F6DB]/40 text-[#59F6DB] font-mono outline-none focus:border-[#59F6DB]"
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-[#A3B4CD] font-medium block">
                  Scritta legale obbligatoria (non cancellare)
                </label>
                <p className="text-[11px] text-[#A3B4CD]">
                  Serve per la trasparenza: spiega con quale società di PU Prime il cliente firma (St. Vincent, 271 LLC 2020).
                </p>
                <input
                  type="text"
                  value={partner.regulationNote}
                  onChange={(e) => updateField(index, 'regulationNote', e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#060B15] border border-white/[0.08] text-[#F1F6FF] outline-none focus:border-[#59F6DB]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[#A3B4CD] font-medium block">Deposito minimo mostrato</label>
                <p className="text-[11px] text-[#A3B4CD]">Quello che leggi nella scheda informativa del broker.</p>
                <input
                  type="text"
                  value={partner.minDepositLabel}
                  onChange={(e) => updateField(index, 'minDepositLabel', e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#060B15] border border-white/[0.08] text-[#F1F6FF] outline-none focus:border-[#59F6DB]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[#A3B4CD] font-medium block">App / Piattaforme</label>
                <p className="text-[11px] text-[#A3B4CD]">Dove si usa il conto (es. MT5, MT4, App).</p>
                <input
                  type="text"
                  value={partner.platforms}
                  onChange={(e) => updateField(index, 'platforms', e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#060B15] border border-white/[0.08] text-[#F1F6FF] outline-none focus:border-[#59F6DB]"
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-[#A3B4CD] font-medium block">Scritta sul pulsante dorato</label>
                <p className="text-[11px] text-[#A3B4CD]">Le parole esatte che la persona vede e schiaccia per aprire il link.</p>
                <input
                  type="text"
                  value={partner.ctaLabel}
                  onChange={(e) => updateField(index, 'ctaLabel', e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#060B15] border border-white/[0.08] text-[#F1F6FF] outline-none focus:border-[#59F6DB]"
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-[#A3B4CD] font-medium block">
                  Vantaggi in elenco (uno per riga)
                </label>
                <p className="text-[11px] text-[#A3B4CD]">Ogni riga diventa un punto con la spunta sotto la scheda PU Prime.</p>
                <textarea
                  rows={3}
                  value={partner.highlights.join('\n')}
                  onChange={(e) => updateHighlights(index, e.target.value)}
                  className="w-full p-3 rounded-xl bg-[#060B15] border border-white/[0.08] text-[#F1F6FF] text-xs outline-none focus:border-[#59F6DB] resize-none"
                />
              </div>
            </div>
          </div>
        ))}

        <div className="flex items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={handleReset}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#060B15] border border-white/[0.08] text-xs font-semibold text-[#A3B4CD] hover:text-[#EF4444] transition-colors inline-flex items-center gap-1.5"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Ripristina Default</span>
          </button>

          <button
            type="submit"
            className="min-h-[44px] px-6 py-2.5 rounded-xl gold-metallic-btn text-xs font-bold inline-flex items-center gap-2"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>Salva Modifiche Link</span>
          </button>
        </div>
      </form>
      )}
    </div>
  );
};
