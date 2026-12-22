import React from 'react';
import type { AppLanguage } from '../types/trading';
import { getPuPrimeAffiliateDisclosure } from '../utils/affiliateDisclosure';

interface PuPrimeAffiliateDisclosureProps {
  lang: AppLanguage;
  variant?: 'card' | 'footer' | 'inline' | 'short';
  className?: string;
}

export const PuPrimeAffiliateDisclosure: React.FC<PuPrimeAffiliateDisclosureProps> = ({
  lang,
  variant = 'card',
  className = '',
}) => {
  const copy = getPuPrimeAffiliateDisclosure(lang);

  if (variant === 'short') {
    return (
      <p
        role="note"
        aria-label={copy.heading}
        className={`text-[10.5px] leading-snug text-[#A3B4CD] text-center ${className}`}
      >
        {copy.shortLine}
      </p>
    );
  }

  if (variant === 'footer') {
    return (
      <div
        role="note"
        aria-label={copy.heading}
        className={`rounded-2xl bg-[#0E1728]/80 border border-[#22314A] px-4 py-3.5 space-y-1.5 text-[11px] leading-relaxed text-[#A3B4CD] ${className}`}
      >
        <p className="font-semibold text-[#F1F6FF]">{copy.heading}</p>
        {copy.paragraphs.map((paragraph, idx) => (
          <p key={idx} className={idx === 3 ? 'text-[#FF8AA3] font-medium' : ''}>
            {paragraph}
          </p>
        ))}
      </div>
    );
  }

  if (variant === 'inline') {
    return (
      <div
        role="note"
        aria-label={copy.heading}
        className={`pt-3 mt-3 border-t border-[#22314A] space-y-1 text-[11px] leading-relaxed text-[#A3B4CD] ${className}`}
      >
        <p className="font-semibold text-[#59F6DB]">{copy.heading}</p>
        {copy.paragraphs.map((paragraph, idx) => (
          <p key={idx} className={idx === 3 ? 'text-[#FF8AA3]' : ''}>
            {paragraph}
          </p>
        ))}
      </div>
    );
  }

  return (
    <div
      role="note"
      aria-label={copy.heading}
      className={`p-4 sm:p-5 rounded-2xl bg-[#0E1728] border border-[#22314A] text-[11px] sm:text-xs text-[#A3B4CD] space-y-2 leading-relaxed ${className}`}
    >
      <p className="font-semibold text-[#59F6DB]">{copy.heading}</p>
      {copy.paragraphs.map((paragraph, idx) => (
        <p key={idx} className={idx === 3 ? 'text-[#FF8AA3] font-medium' : ''}>
          {paragraph}
        </p>
      ))}
    </div>
  );
};
