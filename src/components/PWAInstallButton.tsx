import { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import type { Lang } from '../types';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { BottomSheet } from './BottomSheet';

interface PWAInstallButtonProps {
  lang: Lang;
  variant?: 'secondary' | 'sidebar' | 'compact' | 'overlay';
  showFallbackGuide?: boolean;
}

export function PWAInstallButton({
  lang,
  variant = 'secondary',
  showFallbackGuide = false,
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Automatically hide once running as an installed standalone PWA
  if (isInstalled) {
    return null;
  }

  // If neither native prompt nor iOS nor fallback guide is enabled, stay hidden
  if (!isInstallable && !isIOS && !showFallbackGuide) {
    return null;
  }

  const label =
    lang === 'my'
      ? isIOS
        ? 'App အဖြစ်ထည့်သွင်းမည်'
        : 'App Install လုပ်မည်'
      : isIOS
        ? 'Install on iOS'
        : 'Install App';

  async function handleClick() {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  }

  const buttonClasses =
    variant === 'sidebar'
      ? 'w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200/80 dark:hover:bg-zinc-700/80 active:scale-[0.98] rounded-xl transition-all whitespace-nowrap cursor-pointer'
      : variant === 'overlay'
        ? 'min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-zinc-950 dark:text-zinc-50 bg-white/95 dark:bg-zinc-900/95 hover:bg-white dark:hover:bg-zinc-900 active:scale-[0.98] rounded-xl shadow-sm transition-all whitespace-nowrap cursor-pointer'
        : variant === 'compact'
          ? 'min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200/80 dark:hover:bg-zinc-700/80 rounded-xl transition-colors whitespace-nowrap cursor-pointer'
          : 'min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-zinc-900 dark:text-zinc-100 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 hover:border-zinc-300 dark:hover:border-zinc-600 rounded-xl transition-colors whitespace-nowrap cursor-pointer';

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClasses}>
        <Download className="w-4 h-4 shrink-0" />
        <span>{label}</span>
      </button>

      <BottomSheet
        open={showGuide}
        onClose={() => setShowGuide(false)}
        maxWidthClass="sm:max-w-sm"
        handleStyle="bar"
        panelClassName="p-0"
        ariaLabel={lang === 'my' ? 'App Install လုပ်နည်း' : 'Install App'}
      >
        <div className="p-6 pt-3 sm:pt-6 pb-safe overflow-y-auto overscroll-contain">
          <div
            data-sheet-drag-handle="true"
            className="flex items-start justify-between gap-3 mb-4 touch-none select-none cursor-grab active:cursor-grabbing"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 border border-zinc-200/80 dark:border-zinc-700 flex items-center justify-center shrink-0">
                {isIOS ? <Share className="w-4 h-4" /> : <Smartphone className="w-4 h-4" />}
              </div>
              <h3 className="text-base font-bold text-zinc-950 dark:text-zinc-50">
                {lang === 'my'
                  ? isIOS
                    ? 'iPhone / iPad တွင် Install လုပ်ရန်'
                    : 'ဖုန်း / ကွန်ပျူတာတွင် App Install လုပ်ရန်'
                  : isIOS
                    ? 'Install on iPhone / iPad'
                    : 'Install Table Tap App'}
              </h3>
            </div>
            <button
              type="button"
              aria-label="Close"
              onClick={() => setShowGuide(false)}
              className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {isIOS ? (
            <ol className="space-y-2.5 text-sm text-zinc-600 dark:text-zinc-400 list-decimal list-inside">
              <li>
                {lang === 'my'
                  ? 'Safari အောက်ခြေရှိ Share ခလုတ်ကို နှိပ်ပါ။'
                  : 'Tap the Share button in the Safari toolbar.'}
              </li>
              <li>
                {lang === 'my'
                  ? 'အောက်သို့ဆွဲချပြီး "Add to Home Screen" ကို ရွေးချယ်ပါ။'
                  : 'Scroll down and tap "Add to Home Screen".'}
              </li>
              <li>
                {lang === 'my'
                  ? 'ညာဘက်အပေါ်ရှိ "Add" ကို နှိပ်၍ အတည်ပြုပါ။'
                  : 'Tap "Add" in the top-right corner to install.'}
              </li>
            </ol>
          ) : (
            <ol className="space-y-2.5 text-sm text-zinc-600 dark:text-zinc-400 list-decimal list-inside">
              <li>
                {lang === 'my'
                  ? 'သင့် Vercel URL ကို Chrome သို့မဟုတ် Edge browser ဖြင့် တိုက်ရိုက်ဖွင့်ပါ။'
                  : 'Open your deployed Vercel URL directly in Chrome, Edge, or Android Chrome.'}
              </li>
              <li>
                {lang === 'my'
                  ? 'Browser address bar ညာဘက်ရှိ Install icon သို့မဟုတ် Menu (⋮) → "Install app" ကို နှိပ်ပါ။'
                  : 'Click the Install icon in the address bar or open browser menu (⋮) → "Install app".'}
              </li>
              <li>
                {lang === 'my'
                  ? 'Home screen တွင် App icon ပေါ်လာပြီး full-screen အဖြစ် အသုံးပြုနိုင်ပါမည်။'
                  : 'Table Tap will launch as a standalone app right from your home screen.'}
              </li>
            </ol>
          )}

          <button
            type="button"
            onClick={() => setShowGuide(false)}
            className="mt-5 w-full min-h-[46px] py-3 text-sm font-semibold text-white dark:text-zinc-950 bg-zinc-950 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white active:scale-[0.98] rounded-xl transition-all cursor-pointer"
          >
            {lang === 'my' ? 'နားလည်ပါပြီ' : 'Got it'}
          </button>
        </div>
      </BottomSheet>
    </>
  );
}
