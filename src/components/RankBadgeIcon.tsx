import React from 'react';
import type { CrownLevel } from '../utils/crownCredits';

interface RankBadgeIconProps {
  level: CrownLevel;
  size?: number;
  className?: string;
  showHalo?: boolean;
}

/**
 * Reusable black/gold SVG rank emblems (no emojis).
 * Crisp at small sizes (16-20px) on mobile and detailed at 40-64px on badges/cards.
 */
export const RankBadgeIcon: React.FC<RankBadgeIconProps> = ({
  level,
  size = 24,
  className = '',
  showHalo = true,
}) => {
  const idBase = React.useId().replace(/[^a-zA-Z0-9]/g, '');

  if (level === 'Bronze') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        role="img"
        aria-label="Bronze rank badge"
      >
        <defs>
          <linearGradient id={`bz_${idBase}`} x1="6" y1="3" x2="26" y2="29" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E6A972" />
            <stop offset="50%" stopColor="#B86F35" />
            <stop offset="100%" stopColor="#6E3E19" />
          </linearGradient>
        </defs>
        {/* Shield silhouette */}
        <path
          d="M16 3L6 7.2V15.4C6 21.8 10.3 26.8 16 29C21.7 26.8 26 21.8 26 15.4V7.2L16 3Z"
          fill="#0B0C10"
          stroke={`url(#bz_${idBase})`}
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        {/* Inner shield bevel */}
        <path
          d="M16 6.1L8.8 9.2V15.2C8.8 20 12 23.8 16 25.6C20 23.8 23.2 20 23.2 15.2V9.2L16 6.1Z"
          stroke={`url(#bz_${idBase})`}
          strokeWidth="0.7"
          strokeOpacity="0.45"
        />
        {/* Clean single candlestick */}
        <line x1="16" y1="9.2" x2="16" y2="22.8" stroke="#E6A972" strokeWidth="1.8" strokeLinecap="round" />
        <rect x="13" y="12.6" width="6" height="6.8" rx="1" fill={`url(#bz_${idBase})`} stroke="#F3C9A2" strokeWidth="0.7" />
      </svg>
    );
  }

  if (level === 'Silver') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        role="img"
        aria-label="Silver rank badge"
      >
        <defs>
          <linearGradient id={`sv_${idBase}`} x1="4" y1="6" x2="28" y2="26" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F8FAFC" />
            <stop offset="48%" stopColor="#B8C2CF" />
            <stop offset="100%" stopColor="#5E6878" />
          </linearGradient>
        </defs>
        <rect
          x="2.5"
          y="2.5"
          width="27"
          height="27"
          rx="8"
          fill="#0B0C10"
          stroke={`url(#sv_${idBase})`}
          strokeWidth="1.5"
          strokeOpacity="0.65"
        />
        {/* Stylized silver crown */}
        <path
          d="M6.5 21.5L5.2 11.4L11.6 15.2L16 8.4L20.4 15.2L26.8 11.4L25.5 21.5H6.5Z"
          fill={`url(#sv_${idBase})`}
          fillOpacity="0.2"
          stroke={`url(#sv_${idBase})`}
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        {/* Upward trendline cutting cleanly across base */}
        <path
          d="M8.5 19.2L13.5 16.5L16.6 18L22.5 13.6"
          stroke="#F1F5F9"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="22.5" cy="13.6" r="1.4" fill="#F8FAFC" />
        <line x1="7.5" y1="24.2" x2="24.5" y2="24.2" stroke={`url(#sv_${idBase})`} strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }

  if (level === 'Gold') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        role="img"
        aria-label="Gold rank badge"
      >
        <defs>
          <linearGradient id={`gd_${idBase}`} x1="4" y1="5" x2="28" y2="27" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFF0B3" />
            <stop offset="45%" stopColor="#D4AF37" />
            <stop offset="100%" stopColor="#8B6914" />
          </linearGradient>
        </defs>
        <rect
          x="2.2"
          y="2.2"
          width="27.6"
          height="27.6"
          rx="8"
          fill="#0B0C10"
          stroke={`url(#gd_${idBase})`}
          strokeWidth="1.6"
        />
        {/* Solid gold crown */}
        <path
          d="M6.2 21.8L4.8 11.2L11.5 15L16 7.5L20.5 15L27.2 11.2L25.8 21.8H6.2Z"
          fill={`url(#gd_${idBase})`}
          stroke="#FFF0B3"
          strokeWidth="1"
          strokeLinejoin="round"
        />
        {/* Faceted central diamond gem */}
        <path
          d="M16 14.3L19.1 17.8L16 20.6L12.9 17.8L16 14.3Z"
          fill="#0B0C10"
          stroke="#FFF6CE"
          strokeWidth="1"
          strokeLinejoin="round"
        />
        <path d="M16 15.6L17.6 17.8L16 19.3L14.4 17.8L16 15.6Z" fill="#FFF0B3" />
        {/* Crown base rim */}
        <rect x="6.8" y="23" width="18.4" height="2.4" rx="1.2" fill={`url(#gd_${idBase})`} />
      </svg>
    );
  }

  // King: premium gold crown with wings/shield and controlled subtle luminous halo
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="King rank badge"
    >
      <defs>
        <linearGradient id={`kg_${idBase}`} x1="4" y1="4" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF7CC" />
          <stop offset="40%" stopColor="#F5D77F" />
          <stop offset="72%" stopColor="#D4AF37" />
          <stop offset="100%" stopColor="#7A5A0F" />
        </linearGradient>
        <radialGradient id={`kgh_${idBase}`} cx="50%" cy="46%" r="50%">
          <stop offset="0%" stopColor="#F5D77F" stopOpacity="0.42" />
          <stop offset="70%" stopColor="#D4AF37" stopOpacity="0.09" />
          <stop offset="100%" stopColor="#D4AF37" stopOpacity="0" />
        </radialGradient>
      </defs>
      {showHalo && <circle cx="18" cy="18" r="17" fill={`url(#kgh_${idBase})`} />}
      {/* Outer regal shield */}
      <path
        d="M18 3L6.5 7.4V16.8C6.5 24 11.4 29.8 18 32.5C24.6 29.8 29.5 24 29.5 16.8V7.4L18 3Z"
        fill="#07080B"
        stroke={`url(#kg_${idBase})`}
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      {/* Stylized wings */}
      <path
        d="M3.2 14.5C5.2 14.2 6.8 15 8.1 16.4M4 17.5C5.8 17.2 7.2 17.9 8.4 19.2M32.8 14.5C30.8 14.2 29.2 15 27.9 16.4M32 17.5C30.2 17.2 28.8 17.9 27.6 19.2"
        stroke={`url(#kg_${idBase})`}
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {/* Premium King crown */}
      <path
        d="M10.2 22.8L9 13.8L14.2 17L18 10.6L21.8 17L27 13.8L25.8 22.8H10.2Z"
        fill={`url(#kg_${idBase})`}
        stroke="#FFF8D6"
        strokeWidth="0.95"
        strokeLinejoin="round"
      />
      {/* Peak orbs */}
      <circle cx="9" cy="13.2" r="1.25" fill="#FFF7CC" />
      <circle cx="18" cy="10" r="1.5" fill="#FFF7CC" />
      <circle cx="27" cy="13.2" r="1.25" fill="#FFF7CC" />
      {/* Center diamond */}
      <path d="M18 16.1L20.1 18.8L18 21.1L15.9 18.8L18 16.1Z" fill="#07080B" stroke="#FFF8D6" strokeWidth="0.85" />
      {/* Base band */}
      <rect x="10.6" y="24.2" width="14.8" height="2.2" rx="1.1" fill={`url(#kg_${idBase})`} />
    </svg>
  );
};
