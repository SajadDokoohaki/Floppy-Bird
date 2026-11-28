import {
  BIRD_RADIUS,
  FloppyPhysicsWorld,
  GROUND_HEIGHT,
  PIPE_WIDTH,
} from './physicsWorld';
import type { Particle, SkyTheme } from './types';

interface ThemePalette {
  skyTop: string;
  skyBottom: string;
  cloudFill: string;
  hillBack: string;
  hillFront: string;
  cityFill: string;
  pipeBody: string;
  pipeHighlight: string;
  pipeShadow: string;
  pipeBorder: string;
  groundTop: string;
  groundStripe: string;
  groundEarth: string;
  groundLine: string;
  stars: boolean;
}

const THEMES: Record<SkyTheme, ThemePalette> = {
  day: {
    skyTop: '#56B8C9',
    skyBottom: '#BCEBF0',
    cloudFill: 'rgba(255, 255, 255, 0.88)',
    hillBack: '#8ED081',
    hillFront: '#73BF66',
    cityFill: '#9EDCE0',
    pipeBody: '#63C132',
    pipeHighlight: '#8EE058',
    pipeShadow: '#469620',
    pipeBorder: '#1E293B',
    groundTop: '#73BF2E',
    groundStripe: '#5CA61E',
    groundEarth: '#DED895',
    groundLine: '#C9C074',
    stars: false,
  },
  sunset: {
    skyTop: '#F97316',
    skyBottom: '#FDE68A',
    cloudFill: 'rgba(255, 247, 237, 0.78)',
    hillBack: '#C26D52',
    hillFront: '#9F4F3B',
    cityFill: '#FDBA74',
    pipeBody: '#3F9B4E',
    pipeHighlight: '#67C974',
    pipeShadow: '#2B6E36',
    pipeBorder: '#1E293B',
    groundTop: '#65A30D',
    groundStripe: '#4D7C0F',
    groundEarth: '#D6C682',
    groundLine: '#B8A662',
    stars: false,
  },
  night: {
    skyTop: '#0F172A',
    skyBottom: '#1E3A5F',
    cloudFill: 'rgba(148, 163, 184, 0.22)',
    hillBack: '#1B4332',
    hillFront: '#133125',
    cityFill: '#1E293B',
    pipeBody: '#2D8A4E',
    pipeHighlight: '#4ADE80',
    pipeShadow: '#1B5E33',
    pipeBorder: '#0B1120',
    groundTop: '#365314',
    groundStripe: '#283F0E',
    groundEarth: '#857C4E',
    groundLine: '#69613B',
    stars: true,
  },
};

export interface RenderOptions {
  theme: SkyTheme;
  showHitboxes: boolean;
  scrollOffset: number;
  elapsedMs: number;
  wingPhase: number;
  flashAlpha: number;
  shakeOffset: { x: number; y: number };
  particles: Particle[];
}

export function renderFloppyScene(
  ctx: CanvasRenderingContext2D,
  world: FloppyPhysicsWorld,
  opts: RenderOptions,
): void {
  const { width, height } = world;
  const palette = THEMES[opts.theme];
  const groundTopY = height - GROUND_HEIGHT;

  ctx.save();
  ctx.translate(opts.shakeOffset.x, opts.shakeOffset.y);

  // 1. Sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, groundTopY);
  skyGrad.addColorStop(0, palette.skyTop);
  skyGrad.addColorStop(1, palette.skyBottom);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-10, -10, width + 20, groundTopY + 14);

  // Night stars
  if (palette.stars) {
    ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
    for (let i = 0; i < 28; i++) {
      const sx = ((i * 137.5 + opts.scrollOffset * 0.04) % (width + 40)) - 20;
      const sy = 24 + ((i * 73) % Math.max(80, groundTopY - 140));
      const twinkle = 1.2 + Math.sin(opts.elapsedMs * 0.003 + i) * 0.6;
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(0.7, twinkle), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 2. Parallax Clouds
  drawClouds(ctx, width, groundTopY, opts.scrollOffset * 0.18, palette.cloudFill);

  // 3. Distant City / Foliage Silhouette
  drawSkyline(ctx, width, groundTopY, opts.scrollOffset * 0.35, palette);

  // 4. Pipes
  for (const obstacle of world.pipes) {
    drawPipe(ctx, obstacle.topPipe, true, palette);
    drawPipe(ctx, obstacle.bottomPipe, false, palette);
  }

  // 5. Scrolling Ground
  drawGround(ctx, width, height, groundTopY, opts.scrollOffset, palette);

  // 6. Particles (feathers / dust)
  for (const p of opts.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.alpha);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 7. Floppy Bird
  drawBird(ctx, world.bird, world.isIdle, opts.wingPhase, opts.elapsedMs);

  // 8. Optional Matter.js Collider Wireframes
  if (opts.showHitboxes) {
    drawHitboxes(ctx, world);
  }

  // 9. Crash flash
  if (opts.flashAlpha > 0.01) {
    ctx.fillStyle = `rgba(255, 255, 255, ${opts.flashAlpha})`;
    ctx.fillRect(0, 0, width, height);
  }

  ctx.restore();
}

function drawClouds(
  ctx: CanvasRenderingContext2D,
  width: number,
  groundTopY: number,
  offset: number,
  fill: string,
): void {
  ctx.fillStyle = fill;
  const span = 260;
  const count = Math.ceil(width / span) + 2;
  const baseShift = offset % span;

  for (let i = -1; i < count; i++) {
    const cx = i * span - baseShift + 45;
    const cy = groundTopY - 125 - (Math.abs(i % 2) * 38);
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.arc(cx + 22, cy - 10, 28, 0, Math.PI * 2);
    ctx.arc(cx + 48, cy - 2, 22, 0, Math.PI * 2);
    ctx.arc(cx + 24, cy + 8, 22, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSkyline(
  ctx: CanvasRenderingContext2D,
  width: number,
  groundTopY: number,
  offset: number,
  palette: ThemePalette,
): void {
  // Subtle skyline blocks
  const blockW = 46;
  const numBlocks = Math.ceil(width / blockW) + 3;
  const shift = offset % (blockW * 4);
  const heights = [62, 88, 48, 76];

  ctx.fillStyle = palette.cityFill;
  for (let i = -2; i < numBlocks; i++) {
    const x = i * blockW - shift;
    const h = heights[((i % 4) + 4) % 4];
    ctx.fillRect(x, groundTopY - h - 22, blockW - 4, h + 22);
  }

  // Rolling bush/hill band
  const hillSpan = 120;
  const hillCount = Math.ceil(width / hillSpan) + 3;
  const hillShift = offset % hillSpan;

  ctx.fillStyle = palette.hillBack;
  ctx.beginPath();
  ctx.moveTo(-hillSpan, groundTopY);
  for (let i = -1; i < hillCount; i++) {
    const hx = i * hillSpan - hillShift;
    ctx.arc(hx + hillSpan * 0.5, groundTopY - 4, 42, Math.PI, 0);
  }
  ctx.lineTo(width + hillSpan, groundTopY);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = palette.hillFront;
  ctx.beginPath();
  ctx.moveTo(-hillSpan, groundTopY);
  for (let i = -1; i < hillCount; i++) {
    const hx = i * hillSpan - (hillShift * 1.15) % hillSpan + 35;
    ctx.arc(hx, groundTopY + 4, 28, Math.PI, 0);
  }
  ctx.lineTo(width + hillSpan, groundTopY);
  ctx.closePath();
  ctx.fill();
}

function drawPipe(
  ctx: CanvasRenderingContext2D,
  body: Matter.Body,
  isTop: boolean,
  palette: ThemePalette,
): void {
  const { min, max } = body.bounds;
  const x = min.x;
  const y = min.y;
  const w = max.x - min.x;
  const h = max.y - min.y;

  const lipHeight = 26;
  const lipOverhang = 5;

  // Main pipe shaft
  ctx.fillStyle = palette.pipeBody;
  ctx.fillRect(x, y, w, h);

  // Specular highlight & shadow stripes
  ctx.fillStyle = palette.pipeHighlight;
  ctx.fillRect(x + 6, y, 10, h);
  ctx.fillRect(x + 20, y, 4, h);

  ctx.fillStyle = palette.pipeShadow;
  ctx.fillRect(x + w - 12, y, 12, h);

  // Crisp ink border
  ctx.strokeStyle = palette.pipeBorder;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x, y, w, h);

  // Pipe lip collar
  const lipY = isTop ? y + h - lipHeight : y;
  const lipX = x - lipOverhang;
  const lipW = w + lipOverhang * 2;

  ctx.fillStyle = palette.pipeBody;
  ctx.fillRect(lipX, lipY, lipW, lipHeight);

  ctx.fillStyle = palette.pipeHighlight;
  ctx.fillRect(lipX + 7, lipY + 2, 11, lipHeight - 4);

  ctx.fillStyle = palette.pipeShadow;
  ctx.fillRect(lipX + lipW - 13, lipY + 2, 11, lipHeight - 4);

  ctx.strokeStyle = palette.pipeBorder;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(lipX, lipY, lipW, lipHeight);
}

function drawGround(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  groundTopY: number,
  scrollOffset: number,
  palette: ThemePalette,
): void {
  // Sandy earth base
  ctx.fillStyle = palette.groundEarth;
  ctx.fillRect(-10, groundTopY, width + 20, height - groundTopY + 10);

  // Subtle horizontal ground texture line
  ctx.fillStyle = palette.groundLine;
  ctx.fillRect(-10, groundTopY + 24, width + 20, 4);

  // Grass top strip
  const grassH = 18;
  ctx.fillStyle = palette.groundTop;
  ctx.fillRect(-10, groundTopY, width + 20, grassH);

  // Diagonal chevron stripes on grass strip
  const stripeW = 24;
  const shift = scrollOffset % stripeW;
  ctx.fillStyle = palette.groundStripe;
  for (let x = -stripeW * 2 - shift; x < width + stripeW * 2; x += stripeW) {
    ctx.beginPath();
    ctx.moveTo(x, groundTopY);
    ctx.lineTo(x + 12, groundTopY);
    ctx.lineTo(x + 4, groundTopY + grassH);
    ctx.lineTo(x - 8, groundTopY + grassH);
    ctx.closePath();
    ctx.fill();
  }

  // Ink borders
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-10, groundTopY);
  ctx.lineTo(width + 10, groundTopY);
  ctx.moveTo(-10, groundTopY + grassH);
  ctx.lineTo(width + 10, groundTopY + grassH);
  ctx.stroke();
}

function drawBird(
  ctx: CanvasRenderingContext2D,
  bird: Matter.Body,
  isIdle: boolean,
  wingPhase: number,
  elapsedMs: number,
): void {
  const { x, y } = bird.position;
  // Derive smooth tilt from vertical velocity unless spinning after pipe hit
  const velocityPitch = Math.max(-0.48, Math.min(1.25, bird.velocity.y * 0.085));
  const rotation = isIdle ? 0 : bird.angle !== 0 ? bird.angle : velocityPitch;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);

  // Body ellipse
  ctx.fillStyle = '#FACC15';
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, BIRD_RADIUS + 3, BIRD_RADIUS, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Warm belly highlight
  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.ellipse(-2, -4, BIRD_RADIUS * 0.65, BIRD_RADIUS * 0.45, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Eye (periodic blink)
  const isBlinking = Math.floor(elapsedMs / 2800) % 2 === 0 && elapsedMs % 2800 < 110;
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(8, -5, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (isBlinking) {
    ctx.beginPath();
    ctx.moveTo(4, -5);
    ctx.lineTo(12, -5);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(10, -5, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(10.8, -6, 0.9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Beak
  ctx.fillStyle = '#F97316';
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(24, 3);
  ctx.lineTo(12, 7.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Flapping wing
  const wingOffsetY = Math.sin(wingPhase) * 4.5;
  ctx.fillStyle = '#FEF9C3';
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(-6, 2 + wingOffsetY, 9.5, 6, -0.15 + wingOffsetY * 0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawHitboxes(ctx: CanvasRenderingContext2D, world: FloppyPhysicsWorld): void {
  ctx.save();
  ctx.lineWidth = 1.5;

  // Bird circle collider
  ctx.strokeStyle = '#EF4444';
  ctx.fillStyle = 'rgba(239, 68, 68, 0.16)';
  ctx.beginPath();
  ctx.arc(world.bird.position.x, world.bird.position.y, BIRD_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Pipe colliders and score sensors
  for (const obs of world.pipes) {
    ctx.strokeStyle = '#F59E0B';
    ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';

    for (const pipe of [obs.topPipe, obs.bottomPipe]) {
      const { min, max } = pipe.bounds;
      ctx.fillRect(min.x, min.y, max.x - min.x, max.y - min.y);
      ctx.strokeRect(min.x, min.y, max.x - min.x, max.y - min.y);
    }

    const sMin = obs.scoreSensor.bounds.min;
    const sMax = obs.scoreSensor.bounds.max;
    ctx.strokeStyle = obs.scored ? '#94A3B8' : '#10B981';
    ctx.fillStyle = obs.scored ? 'rgba(148, 163, 184, 0.15)' : 'rgba(16, 185, 129, 0.2)';
    ctx.fillRect(sMin.x, sMin.y, sMax.x - sMin.x, sMax.y - sMin.y);
    ctx.strokeRect(sMin.x, sMin.y, sMax.x - sMin.x, sMax.y - sMin.y);
  }

  // Ground line
  ctx.strokeStyle = '#EF4444';
  ctx.strokeRect(
    0,
    world.height - GROUND_HEIGHT,
    world.width,
    GROUND_HEIGHT,
  );

  // Label pipe width reference (keeps unused import clean if referenced)
  void PIPE_WIDTH;
  ctx.restore();
}
