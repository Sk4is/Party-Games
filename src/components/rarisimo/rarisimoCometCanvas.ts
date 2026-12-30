import type { RarisimoCometStyle } from '../../types/rarisimo';

/**
 * Cached glow sprite cache + upgraded celestial comet renderer for Canvas.
 * Replaces per-frame `createRadialGradient` allocations and plain diamond/circle
 * cores with rich, unmistakable layered celestial bodies.
 */

const glowSpriteCache = new Map<string, HTMLCanvasElement>();
const MAX_GLOW_SPRITES = 32;

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(168, 85, 247, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16) || 168;
  const g = parseInt(clean.slice(2, 4), 16) || 85;
  const b = parseInt(clean.slice(4, 6), 16) || 247;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function getGlowSprite(color: string): HTMLCanvasElement {
  const key = color.toLowerCase();
  const existing = glowSpriteCache.get(key);
  if (existing) return existing;

  if (glowSpriteCache.size >= MAX_GLOW_SPRITES) {
    const oldest = glowSpriteCache.keys().next().value;
    if (oldest) glowSpriteCache.delete(oldest);
  }

  const size = 96;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (g) {
    const half = size * 0.5;
    const grad = g.createRadialGradient(half, half, 2, half, half, half);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
    grad.addColorStop(0.24, hexToRgba(color, 0.78));
    grad.addColorStop(0.56, hexToRgba(color, 0.24));
    grad.addColorStop(1, hexToRgba(color, 0));
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
  }
  glowSpriteCache.set(key, c);
  return c;
}

export function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r * 0.28, y - r * 0.28);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x + r * 0.28, y + r * 0.28);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r * 0.28, y + r * 0.28);
  ctx.lineTo(x - r, y);
  ctx.lineTo(x - r * 0.28, y - r * 0.28);
  ctx.closePath();
}

export function drawCometTrailFast(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  length: number,
  radius: number,
  comet: RarisimoCometStyle,
  elapsed: number,
  boost: number,
  simplified: boolean,
) {
  const tailLen = Math.max(22, length);
  const startX = x - tailLen;

  const grad = ctx.createLinearGradient(startX, y, x, y);
  grad.addColorStop(0, hexToRgba(comet.color, 0));
  grad.addColorStop(0.52, hexToRgba(comet.color, 0.36 + boost * 0.24));
  grad.addColorStop(0.9, hexToRgba(comet.color, 0.8 + boost * 0.16));
  grad.addColorStop(1, 'rgba(255,255,255,0.95)');

  // Soft outer dust plume common to all celestial comets
  if (!simplified) {
    ctx.fillStyle = hexToRgba(comet.color, 0.16 + boost * 0.14);
    ctx.beginPath();
    ctx.moveTo(startX * 0.999, y);
    ctx.quadraticCurveTo(x - tailLen * 0.48, y - radius * (1.3 + boost * 0.55), x + radius * 0.2, y - radius * 0.55);
    ctx.lineTo(x + radius * 0.2, y + radius * 0.55);
    ctx.quadraticCurveTo(x - tailLen * 0.48, y + radius * (1.3 + boost * 0.55), startX * 0.999, y);
    ctx.closePath();
    ctx.fill();
  }

  if (comet.trail === 'fire') {
    const wave = simplified ? 0 : Math.sin(elapsed * 22 + y) * (2.2 + boost * 3.5);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(startX, y + wave * 0.25);
    ctx.quadraticCurveTo(x - tailLen * 0.44, y - radius * (1.28 + boost * 0.48), x, y - radius * 0.62);
    ctx.lineTo(x, y + radius * 0.62);
    ctx.quadraticCurveTo(x - tailLen * 0.44, y + radius * (1.28 + boost * 0.48), startX, y + wave * 0.25);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(254, 240, 138, 0.65)';
    ctx.beginPath();
    ctx.moveTo(x - tailLen * 0.58, y);
    ctx.lineTo(x, y - radius * 0.36);
    ctx.lineTo(x, y + radius * 0.36);
    ctx.closePath();
    ctx.fill();
    return;
  }

  if (comet.trail === 'electric') {
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(startX, y);
    ctx.lineTo(x, y - radius * 0.48);
    ctx.lineTo(x, y + radius * 0.48);
    ctx.closePath();
    ctx.fill();

    if (!simplified) {
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.9)';
      ctx.lineWidth = 1.35 + boost * 1.05;
      ctx.beginPath();
      const segs = 6;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const sx = startX + t * tailLen;
        const jitter = i === segs ? 0 : Math.sin(elapsed * 36 + i * 2.9 + y) * radius * (0.62 + boost * 0.38);
        if (i === 0) ctx.moveTo(sx, y + jitter);
        else ctx.lineTo(sx, y + jitter);
      }
      ctx.stroke();
    }
    return;
  }

  if (comet.trail === 'neon-streak') {
    ctx.lineCap = 'round';
    ctx.strokeStyle = grad;
    ctx.lineWidth = Math.max(2.4, radius * 0.54);
    ctx.beginPath();
    ctx.moveTo(startX, y - radius * 0.24);
    ctx.lineTo(x, y - radius * 0.24);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.68)';
    ctx.lineWidth = Math.max(1.2, radius * 0.24);
    ctx.beginPath();
    ctx.moveTo(startX + tailLen * 0.22, y + radius * 0.28);
    ctx.lineTo(x, y + radius * 0.28);
    ctx.stroke();
    return;
  }

  if (comet.trail === 'cosmic-dust') {
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(startX, y);
    ctx.lineTo(x, y - radius * 0.85);
    ctx.lineTo(x, y + radius * 0.85);
    ctx.closePath();
    ctx.fill();

    if (!simplified) {
      for (let i = 0; i < 5; i++) {
        const t = (i + 0.45) / 5;
        const px = startX + t * tailLen * 0.86;
        const py = y + Math.sin(elapsed * 6 + i * 1.9 + y) * radius * 0.9;
        ctx.fillStyle = i % 2 === 0 ? `rgba(255,255,255,${t * 0.65})` : hexToRgba(comet.color, t * 0.72);
        ctx.fillRect(px - 1.5, py - 1.5, 2.8, 2.8);
      }
    }
    return;
  }

  if (comet.trail === 'stardust') {
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(startX, y);
    ctx.lineTo(x, y - radius * 0.6);
    ctx.lineTo(x, y + radius * 0.6);
    ctx.closePath();
    ctx.fill();

    if (!simplified) {
      for (let i = 0; i < 4; i++) {
        const t = (i + 0.42) / 4;
        const px = startX + t * tailLen * 0.84;
        const py = y + Math.cos(elapsed * 7 + i * 2.4 + y) * radius * 0.72;
        ctx.fillStyle = `rgba(254, 249, 195, ${0.45 + t * 0.48})`;
        ctx.fillRect(px - 1.4, py - 1.4, 2.8, 2.8);
      }
    }
    return;
  }

  // Default: sparkles
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(startX, y);
  ctx.lineTo(x, y - radius * 0.62);
  ctx.lineTo(x, y + radius * 0.62);
  ctx.closePath();
  ctx.fill();

  if (!simplified) {
    for (let i = 0; i < 3; i++) {
      const t = (i + 0.45) / 3;
      const px = startX + t * tailLen * 0.82;
      const py = y + Math.sin(elapsed * 8.5 + i * 2.2 + y) * radius * 0.82;
      ctx.fillStyle = `rgba(255,255,255,${0.4 + t * 0.5})`;
      drawFourPointStar(ctx, px, py, 2.3 + (i % 2) * 1.2 + boost * 1.4);
      ctx.fill();
    }
  }
}

export function drawCelestialCometCore(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  comet: RarisimoCometStyle,
  elapsed: number,
  glowBoost: number,
  useGlowSprite: boolean,
  enableOrbitSparks: boolean,
) {
  // 1. Cached outer halo sprite (blits 1 cached bitmap instead of reallocating radialGradient!)
  const pulse = 1 + Math.sin(elapsed * 4.5 + y * 0.03) * 0.07;
  const glowSize = radius * (5.2 + glowBoost * 2.6) * pulse;
  if (useGlowSprite) {
    const sprite = getGlowSprite(comet.color);
    ctx.drawImage(sprite, x - glowSize * 0.5, y - glowSize * 0.5, glowSize, glowSize);
  } else {
    ctx.fillStyle = hexToRgba(comet.color, 0.34);
    ctx.beginPath();
    ctx.arc(x, y, radius * 1.9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Forward luminous bow-shock arc (makes direction & speed unmistakable!)
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = Math.max(1.2, radius * 0.14);
  ctx.beginPath();
  ctx.arc(x - radius * 0.12, y, radius * (1.28 + glowBoost * 0.25), -Math.PI * 0.38, Math.PI * 0.38);
  ctx.stroke();
  ctx.restore();

  // 2. Orbiting micro-sparks (High quality only)
  if (enableOrbitSparks) {
    for (let i = 0; i < 2; i++) {
      const a = elapsed * (3.2 + i * 1.1) + i * Math.PI + y * 0.05;
      const ox = x + Math.cos(a) * radius * 1.48;
      const oy = y + Math.sin(a) * radius * 0.88;
      ctx.fillStyle = i === 0 ? 'rgba(255,255,255,0.9)' : hexToRgba(comet.color, 0.95);
      ctx.beginPath();
      ctx.arc(ox, oy, Math.max(1.2, radius * 0.16), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 3. Five distinct, rich celestial silhouettes (NO plain diamond or flat circle!)
  if (comet.core === 'crystal') {
    // Faceted ice crystal prism with bright internal specular planes & tiny ice shards
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = comet.color;
    ctx.beginPath();
    ctx.moveTo(radius * 1.38, 0);
    ctx.lineTo(radius * 0.36, -radius * 0.92);
    ctx.lineTo(-radius * 0.88, -radius * 0.56);
    ctx.lineTo(-radius * 1.05, 0);
    ctx.lineTo(-radius * 0.88, radius * 0.56);
    ctx.lineTo(radius * 0.36, radius * 0.92);
    ctx.closePath();
    ctx.fill();

    // Bright upper facet
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.beginPath();
    ctx.moveTo(radius * 1.38, 0);
    ctx.lineTo(radius * 0.36, -radius * 0.92);
    ctx.lineTo(-radius * 0.25, -radius * 0.1);
    ctx.closePath();
    ctx.fill();

    // Inner incandescent core glint
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(radius * 0.2, 0, radius * 0.46, radius * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.88)';
    ctx.lineWidth = Math.max(1, radius * 0.1);
    ctx.beginPath();
    ctx.moveTo(radius * 1.38, 0);
    ctx.lineTo(radius * 0.36, -radius * 0.92);
    ctx.lineTo(-radius * 0.88, -radius * 0.56);
    ctx.lineTo(-radius * 1.05, 0);
    ctx.lineTo(-radius * 0.88, radius * 0.56);
    ctx.lineTo(radius * 0.36, radius * 0.92);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (comet.core === 'star-core') {
    // Radiant 8-ray celestial star with diffraction spikes
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(elapsed * 2.0) * 0.12);
    ctx.fillStyle = hexToRgba(comet.color, 0.78);
    ctx.save();
    ctx.rotate(Math.PI * 0.25);
    drawFourPointStar(ctx, 0, 0, radius * 1.15);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = comet.color;
    ctx.lineWidth = Math.max(1.2, radius * 0.11);
    drawFourPointStar(ctx, 0, 0, radius * 1.48);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (comet.core === 'fireball') {
    // Churning solar fireball with layered flame tongues & white-hot nose
    ctx.save();
    ctx.translate(x, y);
    const flicker = Math.sin(elapsed * 18 + y) * radius * 0.12;
    ctx.fillStyle = comet.color;
    ctx.beginPath();
    ctx.moveTo(radius * 1.12, 0);
    ctx.bezierCurveTo(radius * 0.9, -radius * 1.08, -radius * 0.65, -radius * (1.05 + flicker * 0.08), -radius * 1.25, -radius * 0.15 + flicker);
    ctx.lineTo(-radius * 1.25, radius * 0.15 - flicker);
    ctx.bezierCurveTo(-radius * 0.65, radius * (1.05 - flicker * 0.08), radius * 0.9, radius * 1.08, radius * 1.12, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.ellipse(radius * 0.14, 0, radius * 0.78, radius * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(radius * 0.34, -radius * 0.06, radius * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (comet.core === 'plasma-core') {
    // Twin tilted magnetic plasma arcs swirling around a luminous nucleus
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = comet.color;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.78, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = Math.max(1.2, radius * 0.14);
    ctx.save();
    ctx.rotate(elapsed * 2.4 + 0.5);
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 1.32, radius * 0.44, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = hexToRgba(comet.color, 0.92);
    ctx.lineWidth = Math.max(1.2, radius * 0.16);
    ctx.save();
    ctx.rotate(-elapsed * 1.8 - 0.6);
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 1.24, radius * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(radius * 0.08, 0, radius * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // energy-orb: layered luminous celestial sphere with crisp orbital equatorial ring
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = hexToRgba(comet.color, 0.85);
  ctx.lineWidth = Math.max(1.4, radius * 0.18);
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 1.36, radius * 0.44, -0.32, Math.PI, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = comet.color;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.94, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.beginPath();
  ctx.ellipse(-radius * 0.22, -radius * 0.26, radius * 0.42, radius * 0.26, -0.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.82)';
  ctx.lineWidth = Math.max(1.2, radius * 0.14);
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 1.36, radius * 0.44, -0.32, 0, Math.PI);
  ctx.stroke();
  ctx.restore();
}
