/**
 * High-craft cached offscreen Canvas renderer for the RARÍSIMO destination planet.
 * Renders rich spherical shading, swirling cloud bands, storm vortex, mineral continents,
 * Fresnel atmospheric rim, and dual-pass multi-band planetary rings with Cassini gap.
 * Rendered ONCE into an offscreen bitmap so active gameplay frames blit at near-zero CPU/GPU cost.
 */

interface CachedPlanetSprite {
  canvas: HTMLCanvasElement;
  logicalSize: number;
  planetRadius: number;
  dpr: number;
}

let cachedSprite: CachedPlanetSprite | null = null;

function drawSeededPatch(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  angle: number,
  color: string,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function buildPlanetSprite(planetRadius: number, dpr: number): CachedPlanetSprite {
  const safeR = Math.max(64, Math.min(220, Math.round(planetRadius)));
  const logicalSize = Math.ceil(safeR * 4.2);
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(logicalSize * dpr);
  canvas.height = Math.ceil(logicalSize * dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) return { canvas, logicalSize, planetRadius: safeR, dpr };

  ctx.scale(dpr, dpr);
  const cx = logicalSize * 0.5;
  const cy = logicalSize * 0.5;
  const r = safeR;

  // 1. Deep outer atmospheric corona haze (pre-baked!)
  const corona = ctx.createRadialGradient(cx, cy, r * 0.85, cx, cy, r * 2.02);
  corona.addColorStop(0, 'rgba(251, 191, 36, 0.36)');
  corona.addColorStop(0.28, 'rgba(192, 132, 252, 0.22)');
  corona.addColorStop(0.6, 'rgba(56, 189, 248, 0.08)');
  corona.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = corona;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 2.02, 0, Math.PI * 2);
  ctx.fill();

  // 2. Back half of planetary rings (multi-band with Cassini gap + soft shadow behind planet)
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.24);
  const ringBands = [
    { rx: 1.82, ry: 0.39, w: r * 0.045, col: 'rgba(167, 139, 250, 0.14)' },
    { rx: 1.72, ry: 0.37, w: r * 0.055, col: 'rgba(253, 224, 71, 0.24)' },
    { rx: 1.61, ry: 0.345, w: r * 0.032, col: 'rgba(196, 181, 253, 0.20)' },
    // Cassini division gap between 1.54 and 1.48
    { rx: 1.44, ry: 0.31, w: r * 0.085, col: 'rgba(251, 191, 36, 0.26)' },
    { rx: 1.32, ry: 0.28, w: r * 0.04, col: 'rgba(56, 189, 248, 0.16)' },
  ];
  for (const band of ringBands) {
    ctx.strokeStyle = band.col;
    ctx.lineWidth = band.w;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * band.rx, r * band.ry, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // 3. Planet sphere base clipped for surface layers
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  // Primary warm-violet-indigo planetary gradient (sun from upper-left)
  const baseGrad = ctx.createRadialGradient(
    cx - r * 0.38,
    cy - r * 0.32,
    r * 0.08,
    cx + r * 0.12,
    cy + r * 0.12,
    r * 1.18,
  );
  baseGrad.addColorStop(0, '#fef3c7');
  baseGrad.addColorStop(0.18, '#f59e0b');
  baseGrad.addColorStop(0.42, '#a855f7');
  baseGrad.addColorStop(0.68, '#3b2478');
  baseGrad.addColorStop(0.88, '#171042');
  baseGrad.addColorStop(1, '#070518');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  // Stylized oceanic & mineral terrain patches beneath clouds
  drawSeededPatch(ctx, cx - r * 0.28, cy - r * 0.06, r * 0.56, r * 0.18, -0.14, 'rgba(56, 189, 248, 0.24)');
  drawSeededPatch(ctx, cx + r * 0.16, cy + r * 0.32, r * 0.62, r * 0.22, -0.14, 'rgba(14, 165, 233, 0.20)');
  drawSeededPatch(ctx, cx - r * 0.44, cy + r * 0.24, r * 0.42, r * 0.16, -0.12, 'rgba(251, 146, 60, 0.26)');
  drawSeededPatch(ctx, cx + r * 0.08, cy - r * 0.34, r * 0.52, r * 0.14, -0.15, 'rgba(254, 240, 138, 0.22)');

  // Swirling atmospheric cloud bands (tilted to match planetary axis!)
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.18);
  const cloudBands = [
    { y: -0.62, h: 0.12, col: 'rgba(254, 249, 195, 0.22)' },
    { y: -0.40, h: 0.16, col: 'rgba(255, 255, 255, 0.18)' },
    { y: -0.16, h: 0.10, col: 'rgba(192, 132, 252, 0.22)' },
    { y: 0.02, h: 0.17, col: 'rgba(254, 243, 199, 0.20)' },
    { y: 0.26, h: 0.11, col: 'rgba(56, 189, 248, 0.18)' },
    { y: 0.46, h: 0.15, col: 'rgba(244, 114, 182, 0.16)' },
    { y: 0.66, h: 0.10, col: 'rgba(167, 139, 250, 0.14)' },
  ];
  for (const b of cloudBands) {
    const bandGrad = ctx.createLinearGradient(-r, b.y * r, r, b.y * r);
    bandGrad.addColorStop(0, b.col);
    bandGrad.addColorStop(0.55, b.col);
    bandGrad.addColorStop(1, 'rgba(7, 5, 24, 0)');
    ctx.fillStyle = bandGrad;
    ctx.beginPath();
    ctx.moveTo(-r * 1.15, (b.y - b.h * 0.5) * r);
    ctx.bezierCurveTo(
      -r * 0.35,
      (b.y - b.h * 0.9) * r,
      r * 0.35,
      (b.y + b.h * 0.35) * r,
      r * 1.15,
      (b.y - b.h * 0.35) * r,
    );
    ctx.lineTo(r * 1.15, (b.y + b.h * 0.65) * r);
    ctx.bezierCurveTo(
      r * 0.35,
      (b.y + b.h * 1.1) * r,
      -r * 0.35,
      (b.y + b.h * 0.1) * r,
      -r * 1.15,
      (b.y + b.h * 0.5) * r,
    );
    ctx.closePath();
    ctx.fill();
  }

  // Iconic luminous storm vortex (gives unmistakable planetary scale!)
  const stormX = -r * 0.22;
  const stormY = r * 0.12;
  const stormGrad = ctx.createRadialGradient(stormX, stormY, r * 0.02, stormX, stormY, r * 0.19);
  stormGrad.addColorStop(0, 'rgba(255, 251, 235, 0.72)');
  stormGrad.addColorStop(0.45, 'rgba(251, 146, 60, 0.45)');
  stormGrad.addColorStop(0.8, 'rgba(219, 39, 119, 0.22)');
  stormGrad.addColorStop(1, 'rgba(219, 39, 119, 0)');
  ctx.fillStyle = stormGrad;
  ctx.beginPath();
  ctx.ellipse(stormX, stormY, r * 0.21, r * 0.11, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Subtle shadow cast by the rings onto the planet's equator
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.24);
  ctx.strokeStyle = 'rgba(6, 4, 22, 0.34)';
  ctx.lineWidth = r * 0.11;
  ctx.beginPath();
  ctx.ellipse(0, r * 0.04, r * 1.38, r * 0.24, 0, 0.05, Math.PI - 0.05);
  ctx.stroke();
  ctx.restore();

  // Terminator shadow (dramatic crescent night-side on the right)
  const nightGrad = ctx.createRadialGradient(
    cx - r * 0.52,
    cy - r * 0.35,
    r * 0.45,
    cx + r * 0.22,
    cy + r * 0.12,
    r * 1.08,
  );
  nightGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  nightGrad.addColorStop(0.62, 'rgba(9, 6, 30, 0.18)');
  nightGrad.addColorStop(0.84, 'rgba(6, 4, 22, 0.68)');
  nightGrad.addColorStop(1, 'rgba(3, 2, 12, 0.90)');
  ctx.fillStyle = nightGrad;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  // Subtle illuminated sunset band along the day/night limb
  const limbGlow = ctx.createRadialGradient(
    cx - r * 0.25,
    cy - r * 0.18,
    r * 0.72,
    cx,
    cy,
    r,
  );
  limbGlow.addColorStop(0, 'rgba(255, 255, 255, 0)');
  limbGlow.addColorStop(0.88, 'rgba(253, 224, 71, 0.14)');
  limbGlow.addColorStop(1, 'rgba(186, 230, 253, 0.62)');
  ctx.fillStyle = limbGlow;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  ctx.restore(); // end sphere clip

  // 4. Crisp Fresnel atmospheric rim highlight on the sunlit edge
  ctx.save();
  ctx.strokeStyle = 'rgba(254, 249, 195, 0.55)';
  ctx.lineWidth = Math.max(1.5, r * 0.024);
  ctx.beginPath();
  ctx.arc(cx, cy, r + 0.8, Math.PI * 0.78, Math.PI * 1.72);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(125, 211, 252, 0.34)';
  ctx.lineWidth = Math.max(2, r * 0.045);
  ctx.beginPath();
  ctx.arc(cx, cy, r + 1.5, Math.PI * 0.68, Math.PI * 1.82);
  ctx.stroke();
  ctx.restore();

  // 5. Front half of planetary rings (crisp illuminated bands over the sphere!)
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.24);
  const frontBands = [
    { rx: 1.82, ry: 0.39, w: r * 0.042, col: 'rgba(196, 181, 253, 0.24)' },
    { rx: 1.72, ry: 0.37, w: r * 0.056, col: 'rgba(254, 240, 138, 0.44)' },
    { rx: 1.61, ry: 0.345, w: r * 0.028, col: 'rgba(244, 114, 182, 0.30)' },
    // Cassini gap
    { rx: 1.44, ry: 0.31, w: r * 0.088, col: 'rgba(253, 224, 71, 0.48)' },
    { rx: 1.32, ry: 0.28, w: r * 0.036, col: 'rgba(125, 211, 252, 0.34)' },
  ];
  for (const band of frontBands) {
    ctx.strokeStyle = band.col;
    ctx.lineWidth = band.w;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * band.rx, r * band.ry, 0, 0, Math.PI);
    ctx.stroke();
  }
  ctx.restore();

  return { canvas, logicalSize, planetRadius: safeR, dpr };
}

export function drawCachedDestinationPlanet(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  dpr: number,
  elapsed: number,
  enableClouds: boolean,
  enableOrbitMoon: boolean,
) {
  // Quantize sprite bucket slightly so resize/scale animations reuse the cached bitmap!
  const targetBucket = Math.max(96, Math.min(200, Math.round(radius / 24) * 24));
  const safeDpr = Math.min(2, Math.max(1, dpr));
  if (
    !cachedSprite ||
    Math.abs(cachedSprite.planetRadius - targetBucket) > 28 ||
    cachedSprite.dpr !== safeDpr
  ) {
    cachedSprite = buildPlanetSprite(targetBucket, safeDpr);
  }

  const scale = radius / cachedSprite.planetRadius;
  const drawSize = cachedSprite.logicalSize * scale;
  ctx.drawImage(
    cachedSprite.canvas,
    x - drawSize * 0.5,
    y - drawSize * 0.5,
    drawSize,
    drawSize,
  );

  // Lightweight live atmospheric cloud drift shimmer (only 2 cheap ellipses!)
  if (enableClouds) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, radius * 0.98, 0, Math.PI * 2);
    ctx.clip();
    const drift = ((elapsed * 8) % (radius * 2.2)) - radius * 1.1;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.beginPath();
    ctx.ellipse(x + drift, y - radius * 0.24, radius * 0.42, radius * 0.06, -0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x - drift * 0.7, y + radius * 0.28, radius * 0.35, radius * 0.05, -0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Subtle orbiting ice moon for rich sense of scale
  if (enableOrbitMoon) {
    const orbitAng = elapsed * 0.26;
    const mx = x + Math.cos(orbitAng) * radius * 1.62;
    const my = y + Math.sin(orbitAng) * radius * 0.46;
    const mr = Math.max(4, radius * 0.085);
    const front = Math.sin(orbitAng) > 0;
    ctx.save();
    ctx.globalAlpha = front ? 0.95 : 0.42;
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.6)';
    ctx.beginPath();
    ctx.arc(mx + mr * 0.32, my + mr * 0.16, mr * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
