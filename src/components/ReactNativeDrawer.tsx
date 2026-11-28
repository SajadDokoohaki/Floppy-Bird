import { useMemo, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { getReactNativeFiles, type RnFileKey } from '../game/reactNativeTemplate';
import type { PhysicsConfig } from '../game/types';

interface ReactNativeDrawerProps {
  config: PhysicsConfig;
}

const FILE_TABS: RnFileKey[] = ['App.tsx', 'physics.ts', 'package.json'];

export function ReactNativeDrawer({ config }: ReactNativeDrawerProps) {
  const [activeFile, setActiveFile] = useState<RnFileKey>('App.tsx');
  const [copied, setCopied] = useState(false);

  const files = useMemo(() => getReactNativeFiles(config), [config]);
  const code = files[activeFile];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="text-xs text-slate-600">
          Synced to current physics values for Expo / React Native.
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied' : 'Copy File'}</span>
        </button>
      </div>

      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl mb-3">
        {FILE_TABS.map((file) => {
          const isActive = activeFile === file;
          return (
            <button
              key={file}
              type="button"
              onClick={() => setActiveFile(file)}
              className={`flex-1 min-h-[36px] px-2 py-1 text-xs font-mono rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-white text-slate-900 shadow-sm font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {file}
            </button>
          );
        })}
      </div>

      <div className="flex-1 min-h-[260px] max-h-[420px] lg:max-h-none overflow-auto rounded-xl bg-slate-950 border border-slate-800 p-3.5">
        <pre className="text-[11.5px] leading-relaxed font-mono text-slate-200 whitespace-pre">
          <code>{code}</code>
        </pre>
      </div>
    </div>
  );
}
