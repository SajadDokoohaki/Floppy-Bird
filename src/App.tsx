import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Code2,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { PhysicsControls } from './components/PhysicsControls';
import { ReactNativeDrawer } from './components/ReactNativeDrawer';
import { FloppyPhysicsWorld } from './game/physicsWorld';
import { renderFloppyScene } from './game/renderer';
import { arcadeAudio } from './game/sound';
import {
  getMedalForScore,
  PHYSICS_PRESETS,
  type GameState,
  type Particle,
  type PhysicsConfig,
  type PhysicsPresetId,
  type SkyTheme,
  type TelemetrySnapshot,
} from './game/types';

const BEST_SCORE_STORAGE_KEY = 'floppy_bird_best_score_v1';
const MUTE_STORAGE_KEY = 'floppy_bird_muted_v1';

export default function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const worldRef = useRef<FloppyPhysicsWorld | null>(null);

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const gameStateRef = useRef<GameState>('TITLE_MENU');

  const [score, setScore] = useState(0);
  const scoreRef = useRef(0);

  const [bestScore, setBestScore] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(BEST_SCORE_STORAGE_KEY);
      return saved ? Math.max(0, parseInt(saved, 10) || 0) : 0;
    } catch {
      return 0;
    }
  });
  const bestScoreRef = useRef(bestScore);

  const [muted, setMuted] = useState<boolean>(() => {
    try {
      return localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [activePreset, setActivePreset] = useState<PhysicsPresetId>('classic');
  const [physicsConfig, setPhysicsConfig] = useState<PhysicsConfig>(
    PHYSICS_PRESETS[0].config,
  );
  const [theme, setTheme] = useState<SkyTheme>('day');
  const [showHitboxes, setShowHitboxes] = useState(false);

  const [sideTab, setSideTab] = useState<'physics' | 'react-native'>('physics');
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [telemetry, setTelemetry] = useState<TelemetrySnapshot>({
    velocityY: 0,
    altitudePercent: 50,
    activePipes: 0,
  });

  // Mutable animation state inside RAF loop
  const themeRef = useRef(theme);
  const showHitboxesRef = useRef(showHitboxes);
  const particlesRef = useRef<Particle[]>([]);
  const scrollOffsetRef = useRef(0);
  const wingPhaseRef = useRef(0);
  const flashAlphaRef = useRef(0);
  const shakeTimerRef = useRef(0);
  const crashTimestampRef = useRef(0);

  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    bestScoreRef.current = bestScore;
  }, [bestScore]);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    showHitboxesRef.current = showHitboxes;
  }, [showHitboxes]);

  useEffect(() => {
    arcadeAudio.setMuted(muted);
    try {
      localStorage.setItem(MUTE_STORAGE_KEY, String(muted));
    } catch {
      // Ignore storage errors
    }
  }, [muted]);

  const spawnFeatherBurst = useCallback((x: number, y: number, count: number, crash = false) => {
    const colors = crash
      ? ['#FACC15', '#F97316', '#FFFFFF']
      : ['#FEF08A', '#FFFFFF', '#FDE047'];

    for (let i = 0; i < count; i++) {
      const angle = crash
        ? Math.random() * Math.PI * 2
        : Math.PI * 0.65 + (Math.random() - 0.5) * 1.1;
      const speed = crash ? 1.5 + Math.random() * 4.5 : 1 + Math.random() * 2.2;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: crash ? 2.5 + Math.random() * 3.5 : 2 + Math.random() * 2.5,
        alpha: 1,
        color: colors[i % colors.length],
        life: 0,
        maxLife: crash ? 32 : 20,
      });
    }
  }, []);

  const handleScoreIncrement = useCallback(() => {
    const next = scoreRef.current + 1;
    scoreRef.current = next;
    setScore(next);
    arcadeAudio.playScore();

    if (next > bestScoreRef.current) {
      bestScoreRef.current = next;
      setBestScore(next);
      try {
        localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
    }
  }, []);

  const handleCrash = useCallback(
    (hitGround: boolean) => {
      if (gameStateRef.current === 'GAME_OVER') return;
      gameStateRef.current = 'GAME_OVER';
      setGameState('GAME_OVER');
      crashTimestampRef.current = performance.now();
      flashAlphaRef.current = 0.72;
      shakeTimerRef.current = 14;
      arcadeAudio.playHit();

      const world = worldRef.current;
      if (world) {
        spawnFeatherBurst(world.bird.position.x, world.bird.position.y, hitGround ? 12 : 16, true);
      }
    },
    [spawnFeatherBurst],
  );

  // Initialize Matter.js physics world and RAF loop
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const initialRect = container.getBoundingClientRect();
    const width = Math.max(320, Math.floor(initialRect.width));
    const height = Math.max(420, Math.floor(initialRect.height));

    const world = new FloppyPhysicsWorld(width, height, physicsConfig, {
      onScore: handleScoreIncrement,
      onCrash: handleCrash,
    });
    worldRef.current = world;

    const syncCanvasSize = (w: number, h: number) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      world.resize(w, h);
    };

    syncCanvasSize(width, height);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const nextW = Math.max(320, Math.floor(entry.contentRect.width));
        const nextH = Math.max(420, Math.floor(entry.contentRect.height));
        syncCanvasSize(nextW, nextH);
      }
    });
    resizeObserver.observe(container);

    let rafId = 0;
    let lastTime = performance.now();
    let accumulator = 0;
    let frameCount = 0;
    const FIXED_STEP = 1000 / 60;

    const loop = (now: number) => {
      const rawDt = now - lastTime;
      lastTime = now;
      const clampedDt = Math.min(rawDt, 48);

      const currentState = gameStateRef.current;

      if (currentState !== 'PAUSED') {
        accumulator += clampedDt;

        while (accumulator >= FIXED_STEP) {
          if (currentState === 'TITLE_MENU') {
            world.hoverIdle(now);
            scrollOffsetRef.current += world.config.pipeSpeed * 0.55;
            wingPhaseRef.current += 0.22;
          } else if (currentState === 'PLAYING') {
            world.step(FIXED_STEP, true);
            scrollOffsetRef.current += world.config.pipeSpeed;
            wingPhaseRef.current += world.bird.velocity.y < 0 ? 0.42 : 0.16;
          } else if (currentState === 'GAME_OVER') {
            world.step(FIXED_STEP, false);
          }

          // Update particles
          const activeParticles: Particle[] = [];
          for (const p of particlesRef.current) {
            p.life += 1;
            if (p.life < p.maxLife) {
              p.x += p.vx;
              p.y += p.vy;
              p.vy += 0.12;
              p.alpha = 1 - p.life / p.maxLife;
              activeParticles.push(p);
            }
          }
          particlesRef.current = activeParticles;

          // Decay flash and shake
          if (flashAlphaRef.current > 0) {
            flashAlphaRef.current = Math.max(0, flashAlphaRef.current - 0.06);
          }
          if (shakeTimerRef.current > 0) {
            shakeTimerRef.current -= 1;
          }

          accumulator -= FIXED_STEP;
        }
      }

      const ctx = canvas.getContext('2d');
      if (ctx) {
        const shakeAmp = shakeTimerRef.current > 0 ? shakeTimerRef.current * 0.55 : 0;
        const shakeOffset =
          shakeAmp > 0
            ? {
                x: (Math.random() - 0.5) * shakeAmp * 2,
                y: (Math.random() - 0.5) * shakeAmp * 2,
              }
            : { x: 0, y: 0 };

        renderFloppyScene(ctx, world, {
          theme: themeRef.current,
          showHitboxes: showHitboxesRef.current,
          scrollOffset: scrollOffsetRef.current,
          elapsedMs: now,
          wingPhase: wingPhaseRef.current,
          flashAlpha: flashAlphaRef.current,
          shakeOffset,
          particles: particlesRef.current,
        });
      }

      // Throttle React telemetry updates to ~10Hz
      frameCount += 1;
      if (frameCount % 6 === 0) {
        const playableH = Math.max(100, world.height - 84);
        const altPct = Math.round(
          Math.max(0, Math.min(100, (1 - world.bird.position.y / playableH) * 100)),
        );
        setTelemetry({
          velocityY: Number(world.bird.velocity.y.toFixed(1)),
          altitudePercent: altPct,
          activePipes: world.pipes.length,
        });
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      world.destroy();
      worldRef.current = null;
    };
    // Run once on mount; live config updates go through worldRef.current.updateConfig
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handleCrash, handleScoreIncrement]);

  // Sync physics config updates into live Matter.js engine
  useEffect(() => {
    worldRef.current?.updateConfig(physicsConfig);
  }, [physicsConfig]);

  const startNewRun = useCallback(() => {
    const world = worldRef.current;
    if (!world) return;
    scoreRef.current = 0;
    setScore(0);
    particlesRef.current = [];
    flashAlphaRef.current = 0;
    shakeTimerRef.current = 0;
    world.startPlay();
    world.flap();
    gameStateRef.current = 'PLAYING';
    setGameState('PLAYING');
    arcadeAudio.playFlap();
    spawnFeatherBurst(world.bird.position.x - 8, world.bird.position.y + 4, 4, false);
  }, [spawnFeatherBurst]);

  const triggerFlapOrStart = useCallback(() => {
    if (mobileSheetOpen) return;
    const state = gameStateRef.current;

    if (state === 'TITLE_MENU') {
      startNewRun();
      return;
    }

    if (state === 'PLAYING') {
      const world = worldRef.current;
      if (!world) return;
      world.flap();
      arcadeAudio.playFlap();
      spawnFeatherBurst(world.bird.position.x - 8, world.bird.position.y + 4, 4, false);
      return;
    }

    if (state === 'PAUSED') {
      gameStateRef.current = 'PLAYING';
      setGameState('PLAYING');
      arcadeAudio.playTap();
      return;
    }

    if (state === 'GAME_OVER') {
      // Prevent accidental instant restart within 380ms of crashing
      if (performance.now() - crashTimestampRef.current > 380) {
        startNewRun();
      }
    }
  }, [mobileSheetOpen, spawnFeatherBurst, startNewRun]);

  // Keyboard controls (Space / ArrowUp / W to flap, P / Esc to pause)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        triggerFlapOrStart();
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        if (gameStateRef.current === 'PLAYING') {
          gameStateRef.current = 'PAUSED';
          setGameState('PAUSED');
          arcadeAudio.playTap();
        } else if (gameStateRef.current === 'PAUSED') {
          gameStateRef.current = 'PLAYING';
          setGameState('PLAYING');
          arcadeAudio.playTap();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [triggerFlapOrStart]);

  const handleTogglePause = () => {
    if (gameState === 'PLAYING') {
      gameStateRef.current = 'PAUSED';
      setGameState('PAUSED');
      arcadeAudio.playTap();
    } else if (gameState === 'PAUSED') {
      gameStateRef.current = 'PLAYING';
      setGameState('PLAYING');
      arcadeAudio.playTap();
    }
  };

  const handleReturnToTitle = () => {
    worldRef.current?.resetToTitle();
    scoreRef.current = 0;
    setScore(0);
    particlesRef.current = [];
    gameStateRef.current = 'TITLE_MENU';
    setGameState('TITLE_MENU');
    arcadeAudio.playTap();
  };

  const handleSelectPreset = (presetId: Exclude<PhysicsPresetId, 'custom'>) => {
    const found = PHYSICS_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setActivePreset(presetId);
    setPhysicsConfig({ ...found.config });
    arcadeAudio.playTap();
  };

  const handleCustomConfig = (next: PhysicsConfig) => {
    setActivePreset('custom');
    setPhysicsConfig(next);
  };

  const medal = getMedalForScore(score);
  const bestMedal = getMedalForScore(bestScore);

  return (
    <div className="h-[100dvh] w-full flex flex-col lg:flex-row bg-slate-50 overflow-hidden">
      {/* Primary Interactive Game Arena */}
      <main className="relative flex-1 h-full min-h-0 overflow-hidden">
        <div
          ref={containerRef}
          onPointerDown={triggerFlapOrStart}
          className="relative w-full h-full game-touch-surface cursor-pointer"
          role="application"
          aria-label="Floppy Bird game canvas. Tap or press Space to fly."
        >
          <canvas ref={canvasRef} className="block w-full h-full" />

          {/* Unobtrusive Top HUD */}
          <div
            className="absolute top-0 left-0 right-0 z-20 flex items-start justify-between px-4 pt-3 sm:px-6 sm:pt-4 pointer-events-none"
            style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
          >
            {/* Left: Quiet Title & Best Score */}
            <div className="flex flex-col pointer-events-auto">
              <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-white drop-shadow-[0_2px_0_rgba(15,23,42,0.65)]">
                Floppy Bird
              </span>
              <span className="text-xs font-medium text-white/95 drop-shadow-[0_1px_0_rgba(15,23,42,0.6)] tabular-nums">
                Best {bestScore}
              </span>
            </div>

            {/* Center: Live Arcade Score */}
            {gameState !== 'TITLE_MENU' && (
              <div
                className="font-display text-5xl sm:text-6xl font-bold text-white tabular-nums leading-none drop-shadow-[0_3px_0_rgba(15,23,42,0.85)] select-none"
                aria-live="polite"
              >
                {score}
              </div>
            )}

            {/* Right: Functional Touch Controls (>= 44x44px) */}
            <div
              className="flex items-center gap-2 pointer-events-auto"
              onPointerDown={(e) => e.stopPropagation()}
            >
              {(gameState === 'PLAYING' || gameState === 'PAUSED') && (
                <button
                  type="button"
                  onClick={handleTogglePause}
                  className="min-h-[44px] min-w-[44px] rounded-xl bg-white/90 hover:bg-white text-slate-900 border border-slate-900/15 shadow-sm flex items-center justify-center transition-colors cursor-pointer"
                  aria-label={gameState === 'PAUSED' ? 'Resume game' : 'Pause game'}
                >
                  {gameState === 'PAUSED' ? (
                    <Play className="w-5 h-5 fill-current" />
                  ) : (
                    <Pause className="w-5 h-5" />
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setMuted((prev) => !prev);
                }}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-white/90 hover:bg-white text-slate-900 border border-slate-900/15 shadow-sm flex items-center justify-center transition-colors cursor-pointer"
                aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
              >
                {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
              </button>

              {/* Mobile-only sheet trigger for Physics & React Native code */}
              <button
                type="button"
                onClick={() => {
                  if (gameStateRef.current === 'PLAYING') {
                    gameStateRef.current = 'PAUSED';
                    setGameState('PAUSED');
                  }
                  setMobileSheetOpen(true);
                }}
                className="lg:hidden min-h-[44px] min-w-[44px] rounded-xl bg-white/90 hover:bg-white text-slate-900 border border-slate-900/15 shadow-sm flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Open physics tuning and React Native code"
              >
                <SlidersHorizontal className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* TITLE_MENU Overlay */}
          {gameState === 'TITLE_MENU' && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center px-6 pointer-events-none">
              <div
                className="w-full max-w-xs bg-white/95 backdrop-blur-md rounded-2xl border-2 border-slate-900 shadow-[0_8px_0_rgba(15,23,42,0.2)] p-6 text-center pointer-events-auto"
                onPointerDown={(e) => e.stopPropagation()}
              >
                <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight">
                  Floppy Bird
                </h1>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Tap anywhere or press Space to fly through the pipes.
                </p>

                <div className="mt-4 flex items-center justify-center gap-3 text-xs text-slate-500 tabular-nums">
                  <span>Best Score {bestScore}</span>
                  <span aria-hidden="true">·</span>
                  <span>Gravity {physicsConfig.gravity.toFixed(2)}g</span>
                </div>

                <button
                  type="button"
                  onClick={startNewRun}
                  className="mt-5 w-full min-h-[48px] px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 active:translate-y-0.5 text-slate-950 font-display text-lg font-bold border-2 border-slate-900 shadow-[0_3px_0_#0f172a] transition-all cursor-pointer whitespace-nowrap"
                >
                  Start Game
                </button>
              </div>
            </div>
          )}

          {/* PAUSED Overlay */}
          {gameState === 'PAUSED' && !mobileSheetOpen && (
            <div
              className="absolute inset-0 z-10 flex items-center justify-center bg-slate-900/35 backdrop-blur-[2px] px-6"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <div className="w-full max-w-xs bg-white rounded-2xl border-2 border-slate-900 shadow-[0_8px_0_rgba(15,23,42,0.22)] p-6 text-center">
                <h2 className="font-display text-2xl font-bold text-slate-900">
                  Game Paused
                </h2>
                <p className="mt-1 text-sm text-slate-600 tabular-nums">
                  Current score: {score}
                </p>
                <div className="mt-5 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={handleTogglePause}
                    className="w-full min-h-[48px] px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-base font-bold border-2 border-slate-900 shadow-[0_3px_0_#0f172a] transition-all cursor-pointer"
                  >
                    Resume
                  </button>
                  <button
                    type="button"
                    onClick={handleReturnToTitle}
                    className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold transition-colors cursor-pointer"
                  >
                    Back to Title
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* GAME_OVER Overlay */}
          {gameState === 'GAME_OVER' && !mobileSheetOpen && (
            <div
              className="absolute inset-0 z-10 flex items-center justify-center bg-slate-900/40 backdrop-blur-[2px] px-6"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <div className="w-full max-w-xs bg-white rounded-2xl border-2 border-slate-900 shadow-[0_8px_0_rgba(15,23,42,0.25)] p-6 text-center">
                <h2 className="font-display text-3xl font-bold text-slate-900">
                  Game Over
                </h2>

                <div className="mt-4 grid grid-cols-2 gap-3 py-3.5 px-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div>
                    <div className="text-xs font-medium text-slate-500">Score</div>
                    <div className="font-display text-3xl font-bold text-slate-900 tabular-nums">
                      {score}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-medium text-slate-500">Best</div>
                    <div className="font-display text-3xl font-bold text-slate-900 tabular-nums">
                      {bestScore}
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-center gap-2 text-xs text-slate-600">
                  <span>Medal</span>
                  <span aria-hidden="true">·</span>
                  <span className={`font-semibold ${medal.colorClass}`}>{medal.label}</span>
                </div>

                <div className="mt-5 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={startNewRun}
                    className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 active:translate-y-0.5 text-slate-950 font-display text-lg font-bold border-2 border-slate-900 shadow-[0_3px_0_#0f172a] inline-flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Play Again</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleReturnToTitle}
                    className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold transition-colors cursor-pointer"
                  >
                    Title Screen
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Desktop Studio Sidebar (Physics Tuning & React Native Source Export) */}
      <aside className="hidden lg:flex w-[380px] xl:w-[410px] shrink-0 h-full bg-white border-l border-slate-200 flex-col">
        <div className="px-6 py-5 border-b border-slate-200">
          <h2 className="font-display text-lg font-bold text-slate-900">
            Mobile Physics Studio
          </h2>
          <div className="mt-1.5 flex items-center gap-2 text-xs text-slate-500 tabular-nums">
            <span>Best {bestScore}</span>
            <span aria-hidden="true">·</span>
            <span className={bestMedal.colorClass}>{bestMedal.label}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">vy {telemetry.velocityY.toFixed(1)}</span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setSideTab('physics')}
              className={`min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                sideTab === 'physics'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Physics</span>
            </button>
            <button
              type="button"
              onClick={() => setSideTab('react-native')}
              className={`min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                sideTab === 'react-native'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>React Native</span>
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5">
          {sideTab === 'physics' ? (
            <PhysicsControls
              config={physicsConfig}
              activePreset={activePreset}
              theme={theme}
              showHitboxes={showHitboxes}
              onSelectPreset={handleSelectPreset}
              onChangeConfig={handleCustomConfig}
              onChangeTheme={setTheme}
              onToggleHitboxes={() => setShowHitboxes((prev) => !prev)}
            />
          ) : (
            <ReactNativeDrawer config={physicsConfig} />
          )}
        </div>
      </aside>

      {/* Mobile Bottom Sheet Drawer */}
      {mobileSheetOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end bg-slate-950/50 backdrop-blur-xs"
          onClick={() => setMobileSheetOpen(false)}
        >
          <div
            className="bg-white rounded-t-3xl max-h-[82dvh] flex flex-col shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pt-3 pb-2 px-5 border-b border-slate-200">
              <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto mb-3" />
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Physics & React Native
                </h2>
                <button
                  type="button"
                  onClick={() => setMobileSheetOpen(false)}
                  className="min-h-[44px] min-w-[44px] -mr-2 rounded-xl flex items-center justify-center text-slate-600 hover:text-slate-900 cursor-pointer"
                  aria-label="Close panel"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="mt-2 grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => setSideTab('physics')}
                  className={`min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    sideTab === 'physics'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Physics</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSideTab('react-native')}
                  className={`min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    sideTab === 'react-native'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Code2 className="w-3.5 h-3.5" />
                  <span>React Native</span>
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4 pb-8">
              {sideTab === 'physics' ? (
                <PhysicsControls
                  config={physicsConfig}
                  activePreset={activePreset}
                  theme={theme}
                  showHitboxes={showHitboxes}
                  onSelectPreset={handleSelectPreset}
                  onChangeConfig={handleCustomConfig}
                  onChangeTheme={setTheme}
                  onToggleHitboxes={() => setShowHitboxes((prev) => !prev)}
                />
              ) : (
                <ReactNativeDrawer config={physicsConfig} />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
