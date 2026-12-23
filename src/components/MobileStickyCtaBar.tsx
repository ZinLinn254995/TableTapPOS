import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { LandingCopy, LandingLang } from '../landingI18n';

interface MobileStickyCtaBarProps {
  lang: LandingLang;
  copy: LandingCopy['mobileStickyCta'];
  signingIn: boolean;
  suppressed?: boolean;
  onStartFree: () => void;
  onVisibilityChange?: (visible: boolean) => void;
}

const SCROLL_REVEAL_THRESHOLD = 380;

export function MobileStickyCtaBar({
  lang,
  copy,
  signingIn,
  suppressed = false,
  onStartFree,
  onVisibilityChange,
}: MobileStickyCtaBarProps) {
  const [pastHero, setPastHero] = useState(false);

  useEffect(() => {
    const updateVisibility = () => {
      setPastHero(window.scrollY > SCROLL_REVEAL_THRESHOLD);
    };

    updateVisibility();
    window.addEventListener('scroll', updateVisibility, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateVisibility);
    };
  }, []);

  const isVisible = pastHero && !suppressed;

  useEffect(() => {
    onVisibilityChange?.(isVisible);
  }, [isVisible, onVisibilityChange]);

  return (
    <div
      aria-hidden={!isVisible}
      className={`fixed bottom-0 inset-x-0 z-30 md:hidden transition-all duration-300 ease-out bg-white/90 backdrop-blur-md border-t border-[#E5E3DC] shadow-[0_-8px_24px_rgba(20,23,32,0.08)] dark:bg-[#13161D]/90 dark:border-white/[0.08] dark:shadow-[0_-8px_24px_rgba(0,0,0,0.4)] px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] ${
        isVisible
          ? 'translate-y-0 opacity-100'
          : 'translate-y-full opacity-0 pointer-events-none'
      }`}
    >
      <div className="max-w-lg mx-auto flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p
            className={`text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] truncate ${
              lang === 'my' ? 'leading-[1.6]' : 'leading-snug'
            }`}
          >
            {copy.title}
          </p>
          <p
            className={`text-[11px] opacity-75 text-[#565A66] dark:text-[#A3A8B5] truncate ${
              lang === 'my' ? 'leading-[1.55]' : 'leading-snug'
            }`}
          >
            {copy.subtitle}
          </p>
        </div>

        <button
          type="button"
          disabled={signingIn}
          tabIndex={isVisible ? 0 : -1}
          onClick={onStartFree}
          className="shrink-0 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] disabled:opacity-60 rounded-xl transition-all cursor-pointer whitespace-nowrap shadow-xs"
        >
          <span>{copy.ctaLabel}</span>
          <ArrowRight className="w-4 h-4 shrink-0" />
        </button>
      </div>
    </div>
  );
}
