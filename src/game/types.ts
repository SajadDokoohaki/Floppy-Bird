export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type SkyTheme = 'day' | 'sunset' | 'night';

export type PhysicsPresetId = 'classic' | 'floaty' | 'turbo' | 'custom';

export interface PhysicsConfig {
  gravity: number;      // Matter.js world.gravity.y (0.6 - 1.8)
  flapImpulse: number;  // Upward velocity set on tap (4.5 - 9.5)
  pipeSpeed: number;    // Horizontal px per 60fps tick (2.0 - 5.2)
  pipeGap: number;      // Vertical gap between top and bottom pipes (110 - 185)
}

export interface PhysicsPreset {
  id: Exclude<PhysicsPresetId, 'custom'>;
  label: string;
  description: string;
  config: PhysicsConfig;
}

export const PHYSICS_PRESETS: PhysicsPreset[] = [
  {
    id: 'classic',
    label: 'Classic',
    description: 'Balanced arcade gravity and brisk tap impulse.',
    config: {
      gravity: 1.05,
      flapImpulse: 7.4,
      pipeSpeed: 2.9,
      pipeGap: 146,
    },
  },
  {
    id: 'floaty',
    label: 'Low Gravity',
    description: 'Gentle lunar descent with wider pipe clearance.',
    config: {
      gravity: 0.68,
      flapImpulse: 5.8,
      pipeSpeed: 2.5,
      pipeGap: 168,
    },
  },
  {
    id: 'turbo',
    label: 'Turbo',
    description: 'Fast horizontal scroll and snappy vertical drops.',
    config: {
      gravity: 1.42,
      flapImpulse: 8.6,
      pipeSpeed: 4.1,
      pipeGap: 132,
    },
  },
];

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface TelemetrySnapshot {
  velocityY: number;
  altitudePercent: number;
  activePipes: number;
}

export function getMedalForScore(score: number): {
  label: string;
  tier: 'none' | 'bronze' | 'silver' | 'gold' | 'platinum';
  colorClass: string;
} {
  if (score >= 100) {
    return { label: 'Platinum', tier: 'platinum', colorClass: 'text-cyan-700' };
  }
  if (score >= 50) {
    return { label: 'Gold', tier: 'gold', colorClass: 'text-amber-600' };
  }
  if (score >= 25) {
    return { label: 'Silver', tier: 'silver', colorClass: 'text-slate-600' };
  }
  if (score >= 10) {
    return { label: 'Bronze', tier: 'bronze', colorClass: 'text-orange-700' };
  }
  return { label: 'Unranked', tier: 'none', colorClass: 'text-slate-500' };
}
