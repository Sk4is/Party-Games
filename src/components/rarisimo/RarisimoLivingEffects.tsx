import React from 'react';

interface LivingRegionProps {
  /** Intensify victory celebration on the summit during FINAL_RESULTS */
  celebrate?: boolean;
}

/**
 * Region 1 — La Base Olvidada (Midnight Dungeon)
 * Flickering torch glows, pulsing blue crystals, rising spores, slow mist.
 */
export const RegionBaseEffects: React.FC = () => (
  <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
    {/* Flickering wall torch halos */}
    {[
      { left: '15%', top: '44%', size: '96px', d: '0s' },
      { left: '41%', top: '44%', size: '78px', d: '0.4s' },
      { left: '62%', top: '34%', size: '74px', d: '0.9s' },
      { left: '72%', top: '46%', size: '88px', d: '1.3s' },
    ].map((t, i) => (
      <span
        key={i}
        className="absolute rounded-full -translate-x-1/2 -translate-y-1/2 rarisimo-torch-flicker"
        style={{
          left: t.left,
          top: t.top,
          width: t.size,
          height: t.size,
          background: 'radial-gradient(circle, rgba(251,146,60,0.42) 0%, rgba(251,191,36,0.12) 45%, transparent 72%)',
          animationDelay: t.d,
        }}
      />
    ))}
    {/* Pulsing blue crystal glows */}
    {[
      { left: '40%', top: '26%' },
      { left: '66%', top: '20%' },
      { left: '71%', top: '65%' },
      { left: '16%', top: '78%' },
    ].map((c, i) => (
      <span
        key={i}
        className="absolute w-20 h-20 -translate-x-1/2 -translate-y-1/2 rounded-full rarisimo-crystal-pulse"
        style={{
          left: c.left,
          top: c.top,
          background: 'radial-gradient(circle, rgba(56,189,248,0.4) 0%, transparent 70%)',
          animationDelay: `${i * 0.7}s`,
        }}
      />
    ))}
    {/* Rising dungeon dust & mushroom spores */}
    {[
      { left: '19%', top: '74%', c: '#7dd3fc', d: '0s' },
      { left: '34%', top: '68%', c: '#fde68a', d: '1.2s' },
      { left: '54%', top: '80%', c: '#67e8f9', d: '2.1s' },
      { left: '79%', top: '72%', c: '#fbbf24', d: '0.7s' },
      { left: '46%', top: '62%', c: '#93c5fd', d: '2.8s' },
    ].map((s, i) => (
      <span
        key={i}
        className="absolute w-1.5 h-1.5 rounded-full rarisimo-spore-rise"
        style={{
          left: s.left,
          top: s.top,
          backgroundColor: s.c,
          boxShadow: `0 0 8px ${s.c}`,
          animationDelay: s.d,
        }}
      />
    ))}
    {/* Low creeping dungeon mist */}
    <div
      className="absolute inset-x-0 bottom-0 h-20 rarisimo-mist-drift opacity-40"
      style={{
        background:
          'radial-gradient(ellipse 60% 100% at 30% 100%, rgba(148,163,184,0.35), transparent 70%), radial-gradient(ellipse 55% 100% at 72% 100%, rgba(56,189,248,0.22), transparent 70%)',
      }}
    />
  </div>
);

/**
 * Region 2 — Cámara del Astrónomo (Deep Night Observatory)
 * Twinkling stars, rotating armillary ring aura, drifting glowing pages/motes.
 */
export const RegionAstronomerEffects: React.FC = () => (
  <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
    {/* Twinkling stars across the tall arched observatory windows */}
    {[
      { left: '33%', top: '28%', s: 3, d: '0s' },
      { left: '48%', top: '22%', s: 4, d: '0.8s' },
      { left: '53%', top: '34%', s: 3, d: '1.5s' },
      { left: '66%', top: '26%', s: 3, d: '2.2s' },
      { left: '44%', top: '38%', s: 2, d: '0.4s' },
      { left: '61%', top: '39%', s: 2, d: '1.9s' },
    ].map((st, i) => (
      <span
        key={i}
        className="absolute rounded-full bg-white rarisimo-twinkle"
        style={{
          left: st.left,
          top: st.top,
          width: `${st.s}px`,
          height: `${st.s}px`,
          boxShadow: '0 0 10px rgba(224,242,254,0.95)',
          animationDelay: st.d,
        }}
      />
    ))}
    {/* Subtle slowly rotating celestial brass ring around armillary sphere */}
    <div className="absolute left-1/2 top-[60%] -translate-x-1/2 -translate-y-1/2 w-28 h-28 rounded-full border border-amber-200/35 rarisimo-portal-spin">
      <span className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-amber-200 shadow-[0_0_8px_#fde68a]" />
    </div>
    <div className="absolute left-1/2 top-[60%] -translate-x-1/2 -translate-y-1/2 w-36 h-36 rounded-full border border-dashed border-sky-300/25 rarisimo-portal-spin-rev" />
    {/* Floating book glow & violet crystal pulses */}
    <span
      className="absolute left-[76%] top-[44%] w-24 h-24 -translate-x-1/2 -translate-y-1/2 rounded-full rarisimo-crystal-pulse"
      style={{ background: 'radial-gradient(circle, rgba(251,191,36,0.34) 0%, transparent 70%)' }}
    />
    <span
      className="absolute left-[22%] top-[44%] w-20 h-20 -translate-x-1/2 -translate-y-1/2 rounded-full rarisimo-crystal-pulse"
      style={{ background: 'radial-gradient(circle, rgba(168,85,247,0.36) 0%, transparent 70%)', animationDelay: '1.1s' }}
    />
    <span
      className="absolute left-[84%] top-[62%] w-20 h-20 -translate-x-1/2 -translate-y-1/2 rounded-full rarisimo-crystal-pulse"
      style={{ background: 'radial-gradient(circle, rgba(96,165,250,0.36) 0%, transparent 70%)', animationDelay: '0.5s' }}
    />
  </div>
);

/**
 * Region 3 — Biblioteca Encantada (Late Night Library)
 * Levitating glowing orbs/books, warm flickering candlelight, drifting dust.
 */
export const RegionLibraryEffects: React.FC = () => (
  <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
    {/* Hanging lantern & candelabra warmth */}
    {[
      { left: '25%', top: '28%', s: 82, d: '0s' },
      { left: '50%', top: '24%', s: 88, d: '0.5s' },
      { left: '75%', top: '28%', s: 82, d: '1.1s' },
      { left: '24%', top: '76%', s: 70, d: '0.7s' },
      { left: '76%', top: '76%', s: 70, d: '1.5s' },
    ].map((l, i) => (
      <span
        key={i}
        className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full rarisimo-torch-flicker"
        style={{
          left: l.left,
          top: l.top,
          width: `${l.s}px`,
          height: `${l.s}px`,
          background: 'radial-gradient(circle, rgba(251,191,36,0.32) 0%, transparent 70%)',
          animationDelay: l.d,
        }}
      />
    ))}
    {/* Floating violet magical orbs */}
    {[
      { left: '40%', top: '44%', c: '#c084fc', d: '0s' },
      { left: '61%', top: '40%', c: '#e879f9', d: '1.4s' },
      { left: '58%', top: '70%', c: '#f5d0fe', d: '2.2s' },
      { left: '47%', top: '34%', c: '#fde68a', d: '0.6s' },
    ].map((orb, i) => (
      <span
        key={i}
        className="absolute w-3.5 h-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full rarisimo-book-levitate"
        style={{
          left: orb.left,
          top: orb.top,
          backgroundColor: orb.c,
          boxShadow: `0 0 18px ${orb.c}, 0 0 6px #ffffff`,
          animationDelay: orb.d,
        }}
      />
    ))}
    {/* Gently drifting golden dust specks */}
    {[
      { left: '18%', top: '56%', d: '0s' },
      { left: '34%', top: '38%', d: '1.6s' },
      { left: '68%', top: '52%', d: '0.9s' },
      { left: '82%', top: '42%', d: '2.5s' },
    ].map((m, i) => (
      <span
        key={i}
        className="absolute w-1 h-1 rounded-full bg-amber-200 rarisimo-firefly"
        style={{ left: m.left, top: m.top, animationDelay: m.d }}
      />
    ))}
  </div>
);

/**
 * Region 4 — Jardines Colgantes (Pre-Dawn Hanging Gardens)
 * Shimmering waterfall stream, pond ripples, floating petals, glowing fireflies.
 */
export const RegionGardensEffects: React.FC = () => (
  <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
    {/* Animated shimmering waterfall ribbon */}
    <div
      className="absolute left-[60.5%] top-[44%] w-7 h-[28%] overflow-hidden opacity-65 rounded-full"
      style={{ mixBlendMode: 'screen' }}
    >
      <div
        className="w-full h-[200%] rarisimo-waterfall-flow"
        style={{
          background:
            'repeating-linear-gradient(180deg, rgba(224,242,254,0.65) 0px, rgba(103,232,249,0.22) 18px, rgba(255,255,255,0.5) 36px, transparent 54px)',
        }}
      />
    </div>
    {/* Expanding pond water ripples */}
    {[
      { left: '54%', top: '86%', d: '0s' },
      { left: '60%', top: '82%', d: '1.6s' },
    ].map((r, i) => (
      <span
        key={i}
        className="absolute w-16 h-6 -translate-x-1/2 -translate-y-1/2 rounded-full border border-cyan-100/55 rarisimo-ripple-expand"
        style={{ left: r.left, top: r.top, animationDelay: r.d }}
      />
    ))}
    {/* Floating warm fireflies */}
    {[
      { left: '28%', top: '62%', c: '#fde68a', d: '0s' },
      { left: '42%', top: '44%', c: '#fef08a', d: '1.1s' },
      { left: '72%', top: '54%', c: '#6ee7b7', d: '2.0s' },
      { left: '36%', top: '76%', c: '#fde68a', d: '0.5s' },
      { left: '65%', top: '34%', c: '#f9a8d4', d: '2.6s' },
    ].map((f, i) => (
      <span
        key={i}
        className="absolute w-2 h-2 rounded-full rarisimo-firefly"
        style={{
          left: f.left,
          top: f.top,
          backgroundColor: f.c,
          boxShadow: `0 0 12px ${f.c}`,
          animationDelay: f.d,
        }}
      />
    ))}
    {/* Drifting blossom petals */}
    {[
      { left: '32%', top: '48%', d: '0s' },
      { left: '58%', top: '18%', d: '1.9s' },
      { left: '46%', top: '28%', d: '3.4s' },
      { left: '24%', top: '36%', d: '2.6s' },
    ].map((p, i) => (
      <span
        key={i}
        className="absolute w-2 h-1 rounded-full bg-pink-200/85 rarisimo-petal-fall"
        style={{ left: p.left, top: p.top, animationDelay: p.d }}
      />
    ))}
  </div>
);

/**
 * Region 5 (Lower half: Atrio Dorado) & Region 6 (Upper half: Palacio Celestial)
 * Separate living layers so both regions feel clearly distinct and sunlit!
 */
export const RegionAtriumAndPalaceEffects: React.FC = () => (
  <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
    {/* REGION 6 (Upper half: Bright Morning Celestial Palace) */}
    <div className="absolute inset-x-0 top-0 h-1/2 overflow-hidden">
      {/* Drifting soft morning cloud wisps */}
      <div
        className="absolute left-[4%] top-[24%] w-40 h-12 rounded-full bg-white/30 blur-xl rarisimo-cloud-drift"
      />
      <div
        className="absolute right-[6%] top-[36%] w-44 h-12 rounded-full bg-white/25 blur-xl rarisimo-cloud-drift"
        style={{ animationDelay: '-6s' }}
      />
      {/* Rotating sacred gold rings behind central floating crystal */}
      <div className="absolute left-[50%] top-[34%] -translate-x-1/2 -translate-y-1/2 w-24 h-24 rounded-full border border-amber-200/50 rarisimo-portal-spin" />
      <div className="absolute left-[50%] top-[34%] -translate-x-1/2 -translate-y-1/2 w-32 h-32 rounded-full border border-dashed border-white/40 rarisimo-portal-spin-rev" />
      {/* Soaring distant white birds */}
      <svg
        viewBox="0 0 32 12"
        className="absolute left-[18%] top-[20%] w-6 h-3 text-white/90 rarisimo-bird-glide"
      >
        <path d="M1 8 Q8 1 16 7 Q24 1 31 8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <svg
        viewBox="0 0 32 12"
        className="absolute left-[68%] top-[16%] w-5 h-2.5 text-white/85 rarisimo-bird-glide"
        style={{ animationDelay: '-4s' }}
      >
        <path d="M1 8 Q8 1 16 7 Q24 1 31 8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </div>

    {/* REGION 5 (Lower half: Warm Sunrise Golden Atrium) */}
    <div className="absolute inset-x-0 bottom-0 h-1/2 overflow-hidden">
      {/* Diagonal moving golden sunbeams */}
      <div
        className="absolute left-[12%] -top-10 w-24 h-[140%] rarisimo-ray-sway"
        style={{
          background: 'linear-gradient(180deg, rgba(254,240,138,0.34) 0%, rgba(251,191,36,0.08) 65%, transparent 100%)',
        }}
      />
      <div
        className="absolute right-[14%] -top-10 w-24 h-[140%] rarisimo-ray-sway"
        style={{
          background: 'linear-gradient(180deg, rgba(254,240,138,0.32) 0%, rgba(251,191,36,0.08) 65%, transparent 100%)',
          animationDelay: '-3.5s',
        }}
      />
      {/* Sparkling fountain droplets */}
      {[
        { left: '49%', top: '76%', d: '0s' },
        { left: '51%', top: '78%', d: '0.8s' },
        { left: '48%', top: '80%', d: '1.5s' },
      ].map((d, i) => (
        <span
          key={i}
          className="absolute w-1.5 h-1.5 rounded-full bg-cyan-100 rarisimo-spore-rise"
          style={{ left: d.left, top: d.top, boxShadow: '0 0 8px #e0f2fe', animationDelay: d.d }}
        />
      ))}
    </div>
  </div>
);

/**
 * Region 7 — La Cima de lo Imposible (Radiant Daylight Summit)
 * Rotating sunburst behind the floating golden crown, golden rising motes,
 * soaring birds, drifting cloud sea, intensified glow during FINAL_RESULTS.
 */
export const RegionSummitEffects: React.FC<LivingRegionProps> = ({ celebrate = false }) => (
  <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
    {/* Radiant sunburst rotating slowly behind the floating crown */}
    <div
      className="absolute left-1/2 top-[48%] -translate-x-1/2 -translate-y-1/2 w-[340px] h-[340px] sm:w-[460px] sm:h-[460px] rounded-full rarisimo-sunburst-spin"
      style={{
        opacity: celebrate ? 0.55 : 0.34,
        background:
          'repeating-conic-gradient(from 0deg, rgba(254,240,138,0.45) 0deg 10deg, transparent 10deg 30deg)',
        WebkitMaskImage: 'radial-gradient(circle, rgba(0,0,0,1) 0%, rgba(0,0,0,0.4) 48%, transparent 72%)',
        maskImage: 'radial-gradient(circle, rgba(0,0,0,1) 0%, rgba(0,0,0,0.4) 48%, transparent 72%)',
      }}
    />
    {/* Crown halo glow */}
    <span
      className="absolute left-1/2 top-[49%] -translate-x-1/2 -translate-y-1/2 w-28 h-28 rounded-full rarisimo-crystal-pulse"
      style={{
        background: 'radial-gradient(circle, rgba(253,224,71,0.58) 0%, rgba(251,191,36,0.18) 48%, transparent 74%)',
      }}
    />
    {/* Ascending golden particles */}
    {[
      { left: '42%', top: '62%', d: '0s' },
      { left: '47%', top: '58%', d: '0.7s' },
      { left: '53%', top: '60%', d: '1.3s' },
      { left: '58%', top: '64%', d: '2.0s' },
      { left: '34%', top: '70%', d: '0.4s' },
      { left: '66%', top: '68%', d: '1.6s' },
    ].map((g, i) => (
      <span
        key={i}
        className="absolute w-1.5 h-1.5 rounded-full bg-amber-200 rarisimo-gold-rise"
        style={{
          left: g.left,
          top: g.top,
          boxShadow: '0 0 10px rgba(253,224,71,0.95)',
          animationDelay: g.d,
        }}
      />
    ))}
    {/* Soaring birds in the bright cerulean sky */}
    <svg
      viewBox="0 0 32 12"
      className="absolute left-[14%] top-[36%] w-7 h-3 text-white/95 rarisimo-bird-glide"
    >
      <path d="M1 8 Q8 1 16 7 Q24 1 31 8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
    <svg
      viewBox="0 0 32 12"
      className="absolute left-[72%] top-[30%] w-6 h-3 text-white/90 rarisimo-bird-glide"
      style={{ animationDelay: '-5s' }}
    >
      <path d="M1 8 Q8 1 16 7 Q24 1 31 8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
    {/* Soft moving clouds below battlements */}
    <div
      className="absolute -left-6 bottom-[12%] w-48 h-14 rounded-full bg-white/35 blur-xl rarisimo-cloud-drift"
    />
    <div
      className="absolute -right-6 bottom-[16%] w-52 h-14 rounded-full bg-white/30 blur-xl rarisimo-cloud-drift"
      style={{ animationDelay: '-7s' }}
    />
  </div>
);
