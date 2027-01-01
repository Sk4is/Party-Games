import React, { useState } from 'react';
import { Disc3 } from 'lucide-react';
import { HomArtworkRef } from '../../types/hitOMiss';

interface HitOMissArtworkProps {
  artwork: HomArtworkRef;
  title?: string;
  artist?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  spinning?: boolean;
}

const SIZE_CLASSES: Record<NonNullable<HitOMissArtworkProps['size']>, string> = {
  sm: 'w-14 h-14 rounded-xl text-base',
  md: 'w-28 h-28 sm:w-32 sm:h-32 rounded-2xl text-2xl',
  lg: 'w-36 h-36 sm:w-44 sm:h-44 rounded-3xl text-3xl',
};

/**
 * Resilient album artwork component.
 * Displays the authorized provider image when available and falls back smoothly
 * to a curated gradient vinyl sleeve so zero broken images ever appear.
 */
export const HitOMissArtwork: React.FC<HitOMissArtworkProps> = ({
  artwork,
  title = 'Carátula del álbum',
  artist,
  size = 'md',
  className = '',
  spinning = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const showRealImage = Boolean(artwork.url) && !imgFailed;

  if (showRealImage) {
    return (
      <div
        className={`relative overflow-hidden border border-white/20 shadow-[0_14px_40px_rgba(34,211,238,0.22)] bg-slate-900 shrink-0 ${SIZE_CLASSES[size]} ${className}`}
      >
        <img
          src={artwork.url!}
          alt={artist ? `Portada de ${title} — ${artist}` : `Portada de ${title}`}
          referrerPolicy="no-referrer"
          loading="eager"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden border border-white/20 shadow-[0_14px_40px_rgba(168,85,247,0.28)] shrink-0 flex items-center justify-center ${SIZE_CLASSES[size]} ${className}`}
      style={{
        background: `linear-gradient(135deg, ${artwork.accentFrom}, ${artwork.accentTo})`,
      }}
      role="img"
      aria-label={artist ? `Portada estilizada de ${title} — ${artist}` : `Portada estilizada de ${title}`}
    >
      {/* Subtle vinyl groove sheen */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_25%,rgba(255,255,255,0.26),transparent_58%)] pointer-events-none" />
      <div
        className={`relative flex items-center justify-center w-[76%] h-[76%] rounded-full border border-white/25 bg-slate-950/35 backdrop-blur-xs ${
          spinning ? 'motion-safe:animate-[spin_9s_linear_infinite]' : ''
        }`}
      >
        <Disc3 className="w-[54%] h-[54%] text-white/85 stroke-[1.5]" />
        <span className="absolute text-[0.58em] font-black tracking-tight text-white drop-shadow">
          {artwork.motif}
        </span>
      </div>
    </div>
  );
};
