import { Monitor, Moon, Sun } from 'lucide-react';
import type { Lang, ThemeMode } from '../types';

interface ThemeSelectorProps {
  themeMode: ThemeMode;
  onChangeTheme: (mode: ThemeMode) => void;
  lang: Lang;
  variant?: 'segmented' | 'compact' | 'overlay';
}

const OPTIONS: Array<{
  mode: ThemeMode;
  icon: typeof Sun;
  labelMy: string;
  labelEn: string;
}> = [
  { mode: 'light', icon: Sun, labelMy: 'အလင်း', labelEn: 'Light' },
  { mode: 'dark', icon: Moon, labelMy: 'အမှောင်', labelEn: 'Dark' },
  { mode: 'system', icon: Monitor, labelMy: 'စနစ်', labelEn: 'System' },
];

export function ThemeSelector({
  themeMode,
  onChangeTheme,
  lang,
  variant = 'segmented',
}: ThemeSelectorProps) {
  if (variant === 'segmented') {
    return (
      <div
        role="radiogroup"
        aria-label={lang === 'my' ? 'အပြင်အဆင်' : 'Theme'}
        className="inline-flex items-center p-1 bg-zinc-100 dark:bg-zinc-800 rounded-xl shrink-0 self-end sm:self-auto"
      >
        {OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const active = themeMode === opt.mode;
          const label = lang === 'my' ? opt.labelMy : opt.labelEn;
          return (
            <button
              key={opt.mode}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChangeTheme(opt.mode)}
              className={`min-h-[34px] inline-flex items-center justify-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 shadow-xs'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{label}</span>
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
      aria-label={lang === 'my' ? 'အပြင်အဆင်' : 'Theme'}
      className={
        isOverlay
          ? 'inline-flex items-center p-0.5 rounded-full bg-white/92 dark:bg-zinc-900/90 backdrop-blur-md border border-black/5 dark:border-white/10 shadow-[0_2px_8px_rgba(9,9,11,0.16)] shrink-0'
          : 'inline-flex items-center p-0.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 border border-zinc-200/80 dark:border-zinc-700/80 shrink-0'
      }
    >
      {OPTIONS.map((opt) => {
        const Icon = opt.icon;
        const active = themeMode === opt.mode;
        const label = lang === 'my' ? opt.labelMy : opt.labelEn;
        return (
          <button
            key={opt.mode}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={label}
            title={label}
            onClick={() => onChangeTheme(opt.mode)}
            className={
              isOverlay
                ? `w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                    active
                      ? 'bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 shadow-xs'
                      : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white'
                  }`
                : `w-8 h-8 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 shadow-xs'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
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
