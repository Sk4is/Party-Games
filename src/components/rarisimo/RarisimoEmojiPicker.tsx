import React, { useState } from 'react';
import { RARISIMO_EMOJI_CATEGORIES } from '../../types/rarisimo';

interface RarisimoEmojiPickerProps {
  selected: string;
  playerName?: string;
  onSelect: (emoji: string) => void;
  compact?: boolean;
}

export const RarisimoEmojiPicker: React.FC<RarisimoEmojiPickerProps> = ({
  selected,
  playerName,
  onSelect,
  compact = false,
}) => {
  const [activeTab, setActiveTab] = useState<(typeof RARISIMO_EMOJI_CATEGORIES)[number]['id']>('fantasia');
  const currentCategory =
    RARISIMO_EMOJI_CATEGORIES.find((c) => c.id === activeTab) ?? RARISIMO_EMOJI_CATEGORIES[0];

  return (
    <div className="space-y-2.5">
      {/* Live preview bar */}
      <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-2xl bg-black/35 border border-white/10">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500/70 to-fuchsia-500/70 border border-white/30 flex items-center justify-center text-2xl shadow-[0_0_16px_rgba(192,132,252,0.45)] shrink-0">
            {selected}
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-violet-300/80">
              Tu ficha en la torre
            </div>
            <div className="text-sm font-extrabold text-white truncate">
              {playerName?.trim() || 'Tu nombre'}
            </div>
          </div>
        </div>
        <span className="text-[10px] font-semibold text-violet-300/65 shrink-0">
          Elige tu emoji
        </span>
      </div>

      {/* Category tabs */}
      <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
        {RARISIMO_EMOJI_CATEGORIES.map((cat) => {
          const active = cat.id === activeTab;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveTab(cat.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition cursor-pointer ${
                active
                  ? 'bg-violet-500/35 border border-violet-300/60 text-white'
                  : 'bg-white/[0.04] border border-transparent text-violet-300/70 hover:text-white hover:bg-white/[0.08]'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Emoji grid */}
      <div
        className={`grid gap-1.5 ${
          compact ? 'grid-cols-6 sm:grid-cols-8' : 'grid-cols-8'
        }`}
      >
        {currentCategory.emojis.map((emoji) => {
          const isSelected = selected === emoji;
          return (
            <button
              key={emoji}
              type="button"
              onClick={() => onSelect(emoji)}
              aria-label={`Elegir emoji ${emoji}`}
              className={`aspect-square rounded-xl flex items-center justify-center text-lg sm:text-xl transition cursor-pointer ${
                isSelected
                  ? 'bg-gradient-to-br from-violet-500 to-fuchsia-500 scale-105 shadow-[0_0_16px_rgba(192,132,252,0.7)] ring-2 ring-white/85'
                  : 'bg-white/[0.05] hover:bg-white/[0.14] border border-white/10'
              }`}
            >
              {emoji}
            </button>
          );
        })}
      </div>
    </div>
  );
};
