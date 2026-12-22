import React from 'react';
import { getInitials, sanitizePhotoUrl } from '../utils/avatarImage';

interface TraderAvatarProps {
  name: string;
  photoUrl?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<TraderAvatarProps['size']>, string> = {
  xs: 'h-6 w-6 text-[10px] rounded-lg',
  sm: 'h-8 w-8 text-[11px] rounded-xl',
  md: 'h-10 w-10 text-xs rounded-xl',
  lg: 'h-14 w-14 text-base rounded-2xl',
  xl: 'h-20 w-20 text-xl rounded-2xl',
};

export const TraderAvatar: React.FC<TraderAvatarProps> = ({
  name,
  photoUrl,
  size = 'md',
  className = '',
}) => {
  const safeSrc = sanitizePhotoUrl(photoUrl);
  const sizeClass = SIZE_CLASSES[size];

  if (safeSrc) {
    return (
      <img
        src={safeSrc}
        alt={name}
        className={`${sizeClass} object-cover border border-[#59F6DB]/40 bg-[#080E1B] shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={name}
      className={`${sizeClass} flex items-center justify-center font-mono font-bold bg-[#59F6DB]/15 border border-[#59F6DB]/35 text-[#59F6DB] shrink-0 select-none ${className}`}
    >
      {getInitials(name)}
    </div>
  );
};
