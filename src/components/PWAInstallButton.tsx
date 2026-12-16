import { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { BottomSheet } from './BottomSheet';

interface PWAInstallButtonProps {
  variant?: 'secondary' | 'sidebar' | 'compact' | 'overlay';
  showFallbackGuide?: boolean;
}

export function PWAInstallButton({
  variant = 'secondary',
  showFallbackGuide = false,
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (!isInstallable && !isIOS && !showFallbackGuide) {
    return null;
  }

  const label = isIOS ? 'Install on iOS' : 'Install App';

  async function handleClick() {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  }

  const buttonClasses =
    variant === 'sidebar'
      ? 'w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#ECEAE3] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/40 dark:hover:border-amber-400/35 active:scale-[0.98] rounded-xl transition-all whitespace-nowrap cursor-pointer'
      : variant === 'overlay'
        ? 'min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] bg-white/92 dark:bg-[#13161D]/92 backdrop-blur-md border border-[#E5E3DC] dark:border-white/[0.12] hover:bg-white dark:hover:bg-[#13161D] active:scale-[0.98] rounded-xl shadow-sm transition-all whitespace-nowrap cursor-pointer'
        : variant === 'compact'
          ? 'min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#ECEAE3] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/40 dark:hover:border-amber-400/35 rounded-xl transition-colors whitespace-nowrap cursor-pointer'
          : 'min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#141720] dark:text-[#F5F3EE] bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/50 dark:hover:border-amber-400/40 rounded-xl transition-colors whitespace-nowrap cursor-pointer';

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClasses}>
        <Download className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
        <span>{label}</span>
      </button>

      <BottomSheet
        open={showGuide}
        onClose={() => setShowGuide(false)}
        maxWidthClass="sm:max-w-sm"
        handleStyle="bar"
        panelClassName="p-0"
        ariaLabel="Install App"
      >
        <div className="p-6 pt-3 sm:pt-6 pb-safe overflow-y-auto overscroll-contain">
          <div
            data-sheet-drag-handle="true"
            className="flex items-start justify-between gap-3 mb-4 touch-none select-none cursor-grab active:cursor-grabbing"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-amber-500/12 dark:bg-amber-400/12 text-amber-600 dark:text-amber-400 border border-amber-500/25 flex items-center justify-center shrink-0">
                {isIOS ? <Share className="w-4 h-4" /> : <Smartphone className="w-4 h-4" />}
              </div>
              <h3 className="text-base font-bold text-[#141720] dark:text-[#F5F3EE]">
                {isIOS ? 'Install on iPhone / iPad' : 'Install Table Tap App'}
              </h3>
            </div>
            <button
              type="button"
              aria-label="Close"
              onClick={() => setShowGuide(false)}
              className="w-9 h-9 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29] hover:bg-[#E2DFD5] dark:hover:bg-[#232836] text-[#141720] dark:text-[#F5F3EE] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {isIOS ? (
            <ol className="space-y-2.5 text-sm text-[#646873] dark:text-[#9499A6] list-decimal list-inside">
              <li>Tap the Share button in the Safari toolbar.</li>
              <li>Scroll down and tap "Add to Home Screen".</li>
              <li>Tap "Add" in the top-right corner to install.</li>
            </ol>
          ) : (
            <ol className="space-y-2.5 text-sm text-[#646873] dark:text-[#9499A6] list-decimal list-inside">
              <li>Open your deployed URL directly in Chrome, Edge, or Android Chrome.</li>
              <li>Click the Install icon in the address bar or open browser menu (⋮) → "Install app".</li>
              <li>Table Tap will launch as a standalone app right from your home screen.</li>
            </ol>
          )}

          <button
            type="button"
            onClick={() => setShowGuide(false)}
            className="mt-5 w-full min-h-[46px] py-3 text-sm font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] rounded-xl transition-all cursor-pointer"
          >
            Got it
          </button>
        </div>
      </BottomSheet>
    </>
  );
}
