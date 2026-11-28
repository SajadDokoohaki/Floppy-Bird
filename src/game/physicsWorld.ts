import Matter from 'matter-js';
import type { PhysicsConfig } from './types';

export const BIRD_RADIUS = 16;
export const PIPE_WIDTH = 64;
export const GROUND_HEIGHT = 84;
export const PIPE_SPAWN_SPACING = 235;

export interface PipeObstacle {
  id: number;
  topPipe: Matter.Body;
  bottomPipe: Matter.Body;
  scoreSensor: Matter.Body;
  scored: boolean;
  gapCenterY: number;
  gapHeight: number;
}

export interface PhysicsWorldCallbacks {
  onScore: () => void;
  onCrash: (hitGround: boolean) => void;
}

export class FloppyPhysicsWorld {
  public engine: Matter.Engine;
  public bird: Matter.Body;
  public ground: Matter.Body;
  public ceiling: Matter.Body;
  public pipes: PipeObstacle[] = [];

  public width: number;
  public height: number;
  public config: PhysicsConfig;

  private nextPipeId = 1;
  private isCrashed = false;
  public isIdle = true;
  private callbacks: PhysicsWorldCallbacks;

  constructor(
    width: number,
    height: number,
    config: PhysicsConfig,
    callbacks: PhysicsWorldCallbacks,
  ) {
    this.width = width;
    this.height = height;
    this.config = { ...config };
    this.callbacks = callbacks;

    this.engine = Matter.Engine.create({
      gravity: { x: 0, y: config.gravity, scale: 0.001 },
    });

    const birdX = this.getBirdStartX();
    const birdY = this.getBirdStartY();

    // Always create bird as a dynamic body so Matter.js initializes finite mass/inertia
    this.bird = Matter.Bodies.circle(birdX, birdY, BIRD_RADIUS, {
      label: 'bird',
      restitution: 0.15,
      frictionAir: 0.012,
      density: 0.004,
      isStatic: false,
    });

    this.ground = Matter.Bodies.rectangle(
      width / 2,
      height - GROUND_HEIGHT / 2,
      width * 2,
      GROUND_HEIGHT,
      {
        label: 'ground',
        isStatic: true,
        friction: 0.9,
      },
    );

    this.ceiling = Matter.Bodies.rectangle(width / 2, -24, width * 2, 48, {
      label: 'ceiling',
      isStatic: true,
    });

    Matter.World.add(this.engine.world, [this.bird, this.ground, this.ceiling]);
    this.attachCollisionHandlers();
  }

  private getBirdStartX(): number {
    return Math.max(88, Math.min(this.width * 0.28, 160));
  }

  private getBirdStartY(): number {
    return (this.height - GROUND_HEIGHT) * 0.44;
  }

  private attachCollisionHandlers(): void {
    Matter.Events.on(this.engine, 'collisionStart', (event) => {
      for (const pair of event.pairs) {
        const labels = [pair.bodyA.label, pair.bodyB.label];
        if (!labels.includes('bird')) continue;

        const otherBody = pair.bodyA.label === 'bird' ? pair.bodyB : pair.bodyA;

        if (otherBody.label === 'score_sensor') {
          const obstacle = this.pipes.find((p) => p.scoreSensor.id === otherBody.id);
          if (obstacle && !obstacle.scored && !this.isCrashed) {
            obstacle.scored = true;
            this.callbacks.onScore();
          }
          continue;
        }

        if (otherBody.label === 'pipe' || otherBody.label === 'ground') {
          if (!this.isCrashed) {
            this.isCrashed = true;
            // Give a small tumble impulse on pipe hit
            if (otherBody.label === 'pipe') {
              Matter.Body.setAngularVelocity(this.bird, 0.14);
            }
            this.callbacks.onCrash(otherBody.label === 'ground');
          }
        }
      }
    });
  }

  public updateConfig(nextConfig: PhysicsConfig): void {
    this.config = { ...nextConfig };
    this.engine.gravity.y = nextConfig.gravity;
  }

  public resize(width: number, height: number): void {
    this.width = width;
    this.height = height;

    Matter.Body.setPosition(this.ground, {
      x: width / 2,
      y: height - GROUND_HEIGHT / 2,
    });
    Matter.Body.setPosition(this.ceiling, {
      x: width / 2,
      y: -24,
    });

    if (this.isIdle) {
      Matter.Body.setPosition(this.bird, {
        x: this.getBirdStartX(),
        y: this.getBirdStartY(),
      });
      Matter.Body.setVelocity(this.bird, { x: 0, y: 0 });
    }
  }

  public startPlay(): void {
    this.isIdle = false;
    this.isCrashed = false;
    Matter.Body.setPosition(this.bird, {
      x: this.getBirdStartX(),
      y: this.getBirdStartY(),
    });
    Matter.Body.setVelocity(this.bird, { x: 0, y: 0 });
    Matter.Body.setAngle(this.bird, 0);
    Matter.Body.setAngularVelocity(this.bird, 0);

    this.clearPipes();
    this.spawnPipe(this.width + 140);
  }

  public resetToTitle(): void {
    this.isIdle = true;
    this.isCrashed = false;
    this.clearPipes();
    Matter.Body.setPosition(this.bird, {
      x: this.getBirdStartX(),
      y: this.getBirdStartY(),
    });
    Matter.Body.setVelocity(this.bird, { x: 0, y: 0 });
    Matter.Body.setAngle(this.bird, 0);
    Matter.Body.setAngularVelocity(this.bird, 0);
  }

  public hoverIdle(elapsedMs: number): void {
    if (!this.isIdle) return;
    const baseY = this.getBirdStartY();
    const bobOffset = Math.sin(elapsedMs * 0.0055) * 9;
    Matter.Body.setPosition(this.bird, {
      x: this.getBirdStartX(),
      y: baseY + bobOffset,
    });
    Matter.Body.setVelocity(this.bird, { x: 0, y: 0 });
  }

  public flap(): void {
    if (this.isCrashed) return;
    this.isIdle = false;
    Matter.Body.setVelocity(this.bird, {
      x: 0,
      y: -this.config.flapImpulse,
    });
  }

  public step(fixedDeltaMs: number, scrollPipes: boolean): void {
    const dtScale = fixedDeltaMs / (1000 / 60);

    if (scrollPipes && !this.isCrashed) {
      const dx = -this.config.pipeSpeed * dtScale;
      for (const obstacle of this.pipes) {
        Matter.Body.translate(obstacle.topPipe, { x: dx, y: 0 });
        Matter.Body.translate(obstacle.bottomPipe, { x: dx, y: 0 });
        Matter.Body.translate(obstacle.scoreSensor, { x: dx, y: 0 });
      }

      // Remove off-screen pipes
      while (
        this.pipes.length > 0 &&
        this.pipes[0].topPipe.position.x < -PIPE_WIDTH
      ) {
        const removed = this.pipes.shift()!;
        Matter.World.remove(this.engine.world, [
          removed.topPipe,
          removed.bottomPipe,
          removed.scoreSensor,
        ]);
      }

      // Spawn next pipe if trailing pipe is inside threshold
      const lastPipe = this.pipes[this.pipes.length - 1];
      if (!lastPipe || lastPipe.topPipe.position.x <= this.width - PIPE_SPAWN_SPACING) {
        const spawnX = lastPipe
          ? Math.max(this.width + PIPE_WIDTH, lastPipe.topPipe.position.x + PIPE_SPAWN_SPACING)
          : this.width + 120;
        this.spawnPipe(spawnX);
      }
    }

    // Keep bird horizontally locked to its anchor X unless bouncing post-crash
    if (!this.isIdle && !this.isCrashed) {
      const targetX = this.getBirdStartX();
      if (Math.abs(this.bird.position.x - targetX) > 0.01) {
        Matter.Body.setPosition(this.bird, {
          x: targetX,
          y: this.bird.position.y,
        });
      }
      Matter.Body.setAngle(this.bird, 0);
      Matter.Body.setAngularVelocity(this.bird, 0);
    }

    Matter.Engine.update(this.engine, fixedDeltaMs);
  }

  private spawnPipe(spawnX: number): void {
    const playableHeight = this.height - GROUND_HEIGHT;
    const gap = Math.max(105, Math.min(this.config.pipeGap, playableHeight * 0.45));
    const minMargin = 68;
    const minCenter = minMargin + gap / 2;
    const maxCenter = Math.max(minCenter + 20, playableHeight - minMargin - gap / 2);
    const gapCenterY = minCenter + Math.random() * (maxCenter - minCenter);

    const topHeight = Math.max(24, gapCenterY - gap / 2);
    const bottomTopY = gapCenterY + gap / 2;
    const bottomHeight = Math.max(24, playableHeight - bottomTopY);

    const topPipe = Matter.Bodies.rectangle(
      spawnX,
      topHeight / 2,
      PIPE_WIDTH,
      topHeight,
      {
        label: 'pipe',
        isStatic: true,
        friction: 0,
      },
    );

    const bottomPipe = Matter.Bodies.rectangle(
      spawnX,
      bottomTopY + bottomHeight / 2,
      PIPE_WIDTH,
      bottomHeight,
      {
        label: 'pipe',
        isStatic: true,
        friction: 0,
      },
    );

    const scoreSensor = Matter.Bodies.rectangle(
      spawnX + PIPE_WIDTH * 0.25,
      gapCenterY,
      10,
      gap,
      {
        label: 'score_sensor',
        isStatic: true,
        isSensor: true,
      },
    );

    Matter.World.add(this.engine.world, [topPipe, bottomPipe, scoreSensor]);

    this.pipes.push({
      id: this.nextPipeId++,
      topPipe,
      bottomPipe,
      scoreSensor,
      scored: false,
      gapCenterY,
      gapHeight: gap,
    });
  }

  private clearPipes(): void {
    for (const obstacle of this.pipes) {
      Matter.World.remove(this.engine.world, [
        obstacle.topPipe,
        obstacle.bottomPipe,
        obstacle.scoreSensor,
      ]);
    }
    this.pipes = [];
  }

  public destroy(): void {
    this.clearPipes();
    Matter.Events.off(this.engine, 'collisionStart');
    Matter.World.clear(this.engine.world, false);
    Matter.Engine.clear(this.engine);
  }
}
