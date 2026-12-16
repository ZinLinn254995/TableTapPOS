import { Monitor, Moon, Sun } from 'lucide-react';
import type { ThemeMode } from '../types';

interface ThemeSelectorProps {
  themeMode: ThemeMode;
  onChangeTheme: (mode: ThemeMode) => void;
  variant?: 'segmented' | 'compact' | 'overlay' | 'tiles';
}

const OPTIONS: Array<{
  mode: ThemeMode;
  icon: typeof Sun;
  label: string;
}> = [
  { mode: 'light', icon: Sun, label: 'Light' },
  { mode: 'dark', icon: Moon, label: 'Dark' },
  { mode: 'system', icon: Monitor, label: 'System' },
];

export function ThemeSelector({
  themeMode,
  onChangeTheme,
  variant = 'segmented',
}: ThemeSelectorProps) {
  if (variant === 'tiles') {
    return (
      <div
        role="radiogroup"
        aria-label="Theme"
        className="grid grid-cols-3 gap-2 w-full"
      >
        {OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const active = themeMode === opt.mode;
          return (
            <button
              key={opt.mode}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChangeTheme(opt.mode)}
              className={`min-h-[54px] flex flex-col items-center justify-center gap-1 px-2 py-2 rounded-xl border text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer ${
                active
                  ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11] border-[#141720] dark:border-amber-400 shadow-xs'
                  : 'bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#4A4E59] dark:text-[#C8CCD6] border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/45'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  active ? 'text-amber-400 dark:text-[#0B0D11]' : 'text-[#646873] dark:text-[#9499A6]'
                }`}
              />
              <span className="whitespace-nowrap leading-none">{opt.label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  if (variant === 'segmented') {
    return (
      <div
        role="radiogroup"
        aria-label="Theme"
        className="inline-flex items-center p-1 bg-[#ECEAE3] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl shrink-0 self-end sm:self-auto"
      >
        {OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const active = themeMode === opt.mode;
          return (
            <button
              key={opt.mode}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChangeTheme(opt.mode)}
              className={`min-h-[34px] inline-flex items-center justify-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] shadow-[0_1px_2px_rgba(20,23,32,0.08)]'
                  : 'text-[#646873] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-amber-600 dark:text-amber-400' : ''}`} />
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  const isOverlay = variant === 'overlay';

  return (
    <div
      role="radiogroup"
      aria-label="Theme"
      className={
        isOverlay
          ? 'inline-flex items-center p-0.5 rounded-full bg-white/90 dark:bg-[#13161D]/90 backdrop-blur-md border border-[#E5E3DC] dark:border-white/[0.12] shadow-[0_4px_14px_rgba(11,13,17,0.16)] shrink-0'
          : 'inline-flex items-center p-0.5 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] shrink-0'
      }
    >
      {OPTIONS.map((opt) => {
        const Icon = opt.icon;
        const active = themeMode === opt.mode;
        return (
          <button
            key={opt.mode}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={opt.label}
            title={opt.label}
            onClick={() => onChangeTheme(opt.mode)}
            className={
              isOverlay
                ? `w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                    active
                      ? 'bg-[#141720] dark:bg-amber-400 text-amber-400 dark:text-[#0B0D11] shadow-xs'
                      : 'text-[#646873] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
                  }`
                : `w-8 h-8 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-[#13161D] text-amber-600 dark:text-amber-400 shadow-xs'
                      : 'text-[#646873] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
                  }`
            }
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
          </button>
        );
      })}
    </div>
  );
}
