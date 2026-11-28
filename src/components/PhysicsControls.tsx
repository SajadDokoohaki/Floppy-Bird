import {
  PHYSICS_PRESETS,
  type PhysicsConfig,
  type PhysicsPresetId,
  type SkyTheme,
} from '../game/types';

interface PhysicsControlsProps {
  config: PhysicsConfig;
  activePreset: PhysicsPresetId;
  theme: SkyTheme;
  showHitboxes: boolean;
  onSelectPreset: (presetId: Exclude<PhysicsPresetId, 'custom'>) => void;
  onChangeConfig: (next: PhysicsConfig) => void;
  onChangeTheme: (theme: SkyTheme) => void;
  onToggleHitboxes: () => void;
}

export function PhysicsControls({
  config,
  activePreset,
  theme,
  showHitboxes,
  onSelectPreset,
  onChangeConfig,
  onChangeTheme,
  onToggleHitboxes,
}: PhysicsControlsProps) {
  return (
    <div className="space-y-5">
      {/* Physics Presets */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-slate-700">Physics Preset</span>
          <span className="text-xs text-slate-500">Matter.js Engine</span>
        </div>
        <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl">
          {PHYSICS_PRESETS.map((preset) => {
            const isSelected = activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset.id)}
                className={`min-h-[40px] px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Fine-Tune Sliders */}
      <div className="space-y-3.5 pt-1">
        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <label htmlFor="slider-gravity" className="font-medium text-slate-700">
              Gravity
            </label>
            <span className="font-mono tabular-nums text-slate-600">
              {config.gravity.toFixed(2)} g
            </span>
          </div>
          <input
            id="slider-gravity"
            type="range"
            min={0.5}
            max={1.7}
            step={0.05}
            value={config.gravity}
            onChange={(e) =>
              onChangeConfig({ ...config, gravity: parseFloat(e.target.value) })
            }
            className="w-full physics-slider"
          />
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <label htmlFor="slider-impulse" className="font-medium text-slate-700">
              Flap Impulse
            </label>
            <span className="font-mono tabular-nums text-slate-600">
              {config.flapImpulse.toFixed(1)} v
            </span>
          </div>
          <input
            id="slider-impulse"
            type="range"
            min={4.5}
            max={10.0}
            step={0.2}
            value={config.flapImpulse}
            onChange={(e) =>
              onChangeConfig({ ...config, flapImpulse: parseFloat(e.target.value) })
            }
            className="w-full physics-slider"
          />
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <label htmlFor="slider-speed" className="font-medium text-slate-700">
              Pipe Speed
            </label>
            <span className="font-mono tabular-nums text-slate-600">
              {config.pipeSpeed.toFixed(1)} px
            </span>
          </div>
          <input
            id="slider-speed"
            type="range"
            min={1.8}
            max={5.0}
            step={0.1}
            value={config.pipeSpeed}
            onChange={(e) =>
              onChangeConfig({ ...config, pipeSpeed: parseFloat(e.target.value) })
            }
            className="w-full physics-slider"
          />
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <label htmlFor="slider-gap" className="font-medium text-slate-700">
              Pipe Gap
            </label>
            <span className="font-mono tabular-nums text-slate-600">
              {Math.round(config.pipeGap)} px
            </span>
          </div>
          <input
            id="slider-gap"
            type="range"
            min={112}
            max={190}
            step={2}
            value={config.pipeGap}
            onChange={(e) =>
              onChangeConfig({ ...config, pipeGap: parseFloat(e.target.value) })
            }
            className="w-full physics-slider"
          />
        </div>
      </div>

      {/* Sky Environment */}
      <div className="pt-2 border-t border-slate-200/80">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-slate-700">Sky Backdrop</span>
        </div>
        <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl">
          {(['day', 'sunset', 'night'] as SkyTheme[]).map((item) => {
            const isSelected = theme === item;
            const label =
              item === 'day' ? 'Daylight' : item === 'sunset' ? 'Sunset' : 'Night';
            return (
              <button
                key={item}
                type="button"
                onClick={() => onChangeTheme(item)}
                className={`min-h-[40px] px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Physics Wireframes Toggle */}
      <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between">
        <div>
          <div className="text-xs font-semibold text-slate-800">Physics Colliders</div>
          <div className="text-xs text-slate-500">Show Matter.js bounds and sensors</div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={showHitboxes}
          onClick={onToggleHitboxes}
          className={`min-h-[44px] min-w-[56px] flex items-center justify-end px-1 rounded-full transition-colors cursor-pointer ${
            showHitboxes ? 'bg-slate-900' : 'bg-slate-200'
          }`}
          aria-label="Toggle Matter.js physics collider wireframes"
        >
          <span
            className={`w-7 h-7 rounded-full bg-white shadow-sm transition-transform ${
              showHitboxes ? 'translate-x-0' : '-translate-x-4'
            }`}
          />
        </button>
      </div>
    </div>
  );
}
