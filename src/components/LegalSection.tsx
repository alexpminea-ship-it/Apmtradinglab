import React from 'react';
import { Scale } from 'lucide-react';
import { motion } from 'motion/react';
import type { LegalDocument } from '../data/marketData';
import { getLocalizedLegalDocuments } from '../i18n/localizedData';
import { getTranslations } from '../i18n/translations';
import type { AppLanguage } from '../types/trading';

interface LegalSectionProps {
  activeDoc: LegalDocument['id'];
  onSelectDoc: (id: LegalDocument['id']) => void;
  lang: AppLanguage;
}

export const LegalSection: React.FC<LegalSectionProps> = ({
  activeDoc,
  onSelectDoc,
  lang,
}) => {
  const t = getTranslations(lang);
  const docs = getLocalizedLegalDocuments(lang);
  const current = docs.find((d) => d.id === activeDoc) ?? docs[0];

  return (
    <section
      aria-label={t.legal.ariaSection}
      className="rounded-xl obsidian-panel p-5 sm:p-6 space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-white/[0.08]">
        <div className="flex items-center gap-2.5">
          <Scale className="h-5 w-5 text-[#59F6DB] shrink-0" aria-hidden="true" />
          <div>
            <h2 className="text-lg font-semibold text-[#F1F6FF]">
              {t.legal.title}
            </h2>
            <p className="text-xs text-[#A3B4CD]">{t.legal.subtitle}</p>
          </div>
        </div>

        {/* Document Tabs */}
        <div
          className="flex flex-wrap gap-1.5"
          role="tablist"
          aria-label={t.legal.tabsAria}
        >
          {docs.map((doc) => {
            const active = doc.id === current.id;
            return (
              <button
                key={doc.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectDoc(doc.id)}
                className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'gold-metallic-btn font-semibold'
                    : 'bg-[#080E1B] text-[#A3B4CD] border border-white/[0.08] hover:text-[#F1F6FF] hover:border-[#59F6DB]/45'
                }`}
              >
                {doc.title}
              </button>
            );
          })}
        </div>
      </div>

      <motion.article
        key={current.id}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="max-w-3xl space-y-4"
      >
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-xl font-semibold text-[#F1F6FF]">
            {current.title}
          </h3>
          <span className="text-xs text-[#59F6DB]">
            {t.legal.lastUpdatedPrefix} {current.updatedAt}
          </span>
        </div>

        <div className="space-y-3 text-sm leading-relaxed text-[#A3B4CD]">
          {current.paragraphs.map((p, idx) => (
            <p key={idx}>{p}</p>
          ))}
        </div>
      </motion.article>
    </section>
  );
};
