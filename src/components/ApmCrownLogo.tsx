import React, { useId } from 'react';

interface ApmCrownLogoProps {
  compact?: boolean;
  showWordmark?: boolean;
  className?: string;
}

/**
 * Minimal geometric "A" mark crafted from three diagonal shapes
 * in a turquoise / aqua / electric-blue gradient, paired with
 * bold white "APM" and small spaced "TRADING LAB".
 */
export const ApmCrownLogo: React.FC<ApmCrownLogoProps> = ({
  compact = false,
  showWordmark = true,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const gradLeft = `apm-grad-l-${uid}`;
  const gradRight = `apm-grad-r-${uid}`;
  const gradBar = `apm-grad-b-${uid}`;
  const iconSize = compact ? 32 : 36;

  return (
    <span className={`inline-flex items-center gap-2.5 shrink-0 ${className}`}>
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="APM Trading Lab logo"
        className="shrink-0"
      >
        <defs>
          <linearGradient id={gradLeft} x1="6" y1="34" x2="21" y2="5" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#388AF8" />
            <stop offset="100%" stopColor="#30F7D8" />
          </linearGradient>
          <linearGradient id={gradRight} x1="20" y1="5" x2="34" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#59F6DB" />
            <stop offset="100%" stopColor="#388AF8" />
          </linearGradient>
          <linearGradient id={gradBar} x1="11" y1="26" x2="28" y2="21" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#30F7D8" />
            <stop offset="100%" stopColor="#8154FF" />
          </linearGradient>
        </defs>
        <rect
          x="1"
          y="1"
          width="38"
          height="38"
          rx="10"
          fill="#0E1728"
          stroke="#22314A"
          strokeWidth="1.2"
        />
        {/* Diagonal shape 1: left ascending stroke */}
        <path d="M8.5 31L18.4 8.5H23.1L13.2 31H8.5Z" fill={`url(#${gradLeft})`} />
        {/* Diagonal shape 2: right descending stroke */}
        <path d="M21.4 13.8L25.5 8.5L31.5 31H26.4L21.4 13.8Z" fill={`url(#${gradRight})`} />
        {/* Diagonal shape 3: forward-leaning crossbar */}
        <path d="M13.6 25.4L25.2 21.8L26.6 25.9L15 29.5L13.6 25.4Z" fill={`url(#${gradBar})`} />
      </svg>

      {showWordmark && (
        <span className="flex flex-col leading-none whitespace-nowrap">
          <span
            className={`font-display font-bold tracking-tight text-[#F1F6FF] ${
              compact ? 'text-[15px]' : 'text-[17px]'
            }`}
          >
            APM
          </span>
          <span
            className={`font-mono font-semibold uppercase text-[#A3B4CD] ${
              compact ? 'text-[8px] tracking-[0.26em] mt-0.5' : 'text-[9px] tracking-[0.28em] mt-0.5'
            }`}
          >
            TRADING LAB
          </span>
        </span>
      )}
    </span>
  );
};
