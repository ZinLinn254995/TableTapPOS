import { useState } from 'react';
import {
  ArrowRight,
  BellRing,
  Check,
  Clock,
  ReceiptText,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import type { LandingCopy, LandingLang } from '../landingI18n';

interface CustomerExperienceSectionProps {
  lang: LandingLang;
  copy: LandingCopy['customerExperience'];
}

const BENEFIT_ICONS = {
  zeroLogin: Smartphone,
  stressFree: Sparkles,
  liveStatus: Clock,
  oneTapService: BellRing,
  accuracy: SlidersHorizontal,
  billClarity: ReceiptText,
} as const;

export function CustomerExperienceSection({ lang, copy }: CustomerExperienceSectionProps) {
  const [mobileView, setMobileView] = useState<'new' | 'old'>('new');

  const h2Typo =
    lang === 'my'
      ? 'leading-[1.68] tracking-normal'
      : lang === 'th'
        ? 'leading-[1.42] tracking-normal'
        : 'leading-[1.28] tracking-tight';

  const h3Typo =
    lang === 'my'
      ? 'leading-[1.65] tracking-normal'
      : lang === 'th'
        ? 'leading-[1.45] tracking-normal'
        : 'leading-[1.35]';

  const bodyLeadClass =
    lang === 'my' ? 'leading-[1.85]' : lang === 'th' ? 'leading-[1.75]' : 'leading-relaxed';

  return (
    <section
      id="diner-experience"
      className="border-t border-[#E5E3DC] dark:border-white/[0.08] py-16 sm:py-20"
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-12">
        {/* Section Header */}
        <div className="max-w-3xl">
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-amber-700 dark:text-amber-400 mb-2">
            {copy.badge}
          </p>
          <h2
            className={`font-display text-2xl sm:text-3xl font-extrabold text-[#141720] dark:text-[#F5F3EE] mb-3 ${h2Typo}`}
          >
            {copy.headline}
          </h2>
          <p className={`text-sm sm:text-base text-[#565A66] dark:text-[#A3A8B5] ${bodyLeadClass}`}>
            {copy.subheadline}
          </p>
        </div>

        {/* Mobile Segmented Switcher for Before vs After */}
        <div className="md:hidden">
          <div
            role="tablist"
            aria-label="Before and after comparison"
            className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mobileView === 'old'}
              onClick={() => setMobileView('old')}
              className={`min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap truncate ${
                mobileView === 'old'
                  ? 'bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] shadow-xs border border-[#E5E3DC] dark:border-white/[0.1]'
                  : 'text-[#565A66] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
              }`}
            >
              {copy.mobileTabOld}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mobileView === 'new'}
              onClick={() => setMobileView('new')}
              className={`min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap truncate ${
                mobileView === 'new'
                  ? 'bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] shadow-xs border border-[#E5E3DC] dark:border-white/[0.1]'
                  : 'text-[#565A66] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
              }`}
            >
              {copy.mobileTabNew}
            </button>
          </div>
        </div>

        {/* Before vs After Comparison Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          {/* Left Card: Old Pain Points */}
          <div
            className={`bg-[#ECEAE3]/60 dark:bg-[#11141B] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-6 sm:p-7 flex flex-col justify-between ${
              mobileView === 'old' ? 'block' : 'hidden md:flex'
            }`}
          >
            <div>
              <div className="flex items-center gap-2.5 pb-4 mb-5 border-b border-[#E5E3DC] dark:border-white/[0.08]">
                <span className="w-7 h-7 rounded-lg bg-rose-500/12 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                  <X className="w-4 h-4" />
                </span>
                <h3
                  className={`font-display text-base sm:text-lg font-bold text-[#141720] dark:text-[#F5F3EE] ${h3Typo}`}
                >
                  {copy.oldTitle}
                </h3>
              </div>

              <ul className="space-y-4">
                {copy.oldItems.map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <span className="mt-1 w-5 h-5 rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                      <X className="w-3.5 h-3.5" />
                    </span>
                    <span
                      className={`text-sm text-[#565A66] dark:text-[#9CA2B0] ${bodyLeadClass}`}
                    >
                      {item}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Right Card: Table Tap Experience */}
          <div
            className={`bg-white dark:bg-[#13161D] border border-emerald-600/35 dark:border-emerald-400/30 rounded-2xl p-6 sm:p-7 flex flex-col justify-between shadow-[0_12px_32px_rgba(16,185,129,0.06)] dark:shadow-none ${
              mobileView === 'new' ? 'block' : 'hidden md:flex'
            }`}
          >
            <div>
              <div className="flex items-center gap-2.5 pb-4 mb-5 border-b border-[#E5E3DC] dark:border-white/[0.08]">
                <span className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Check className="w-4 h-4" />
                </span>
                <h3
                  className={`font-display text-base sm:text-lg font-bold text-[#141720] dark:text-[#F5F3EE] ${h3Typo}`}
                >
                  {copy.newTitle}
                </h3>
              </div>

              <ul className="space-y-4">
                {copy.newItems.map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <span className="mt-1 w-5 h-5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <Check className="w-3.5 h-3.5" />
                    </span>
                    <span
                      className={`text-sm font-medium text-[#141720] dark:text-[#EAECEF] ${bodyLeadClass}`}
                    >
                      {item}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* 6 Concise Customer Benefit Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {copy.benefits.map((benefit) => {
            const Icon = BENEFIT_ICONS[benefit.id];
            return (
              <article
                key={benefit.id}
                className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-6 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="w-9 h-9 rounded-xl bg-amber-500/15 dark:bg-amber-400/15 text-amber-700 dark:text-amber-400 flex items-center justify-center mb-4">
                    <Icon className="w-4 h-4" />
                  </div>
                  <h3
                    className={`font-display text-base font-bold text-[#141720] dark:text-[#F5F3EE] mb-2 ${h3Typo}`}
                  >
                    {benefit.title}
                  </h3>
                  <p className={`text-sm text-[#565A66] dark:text-[#A3A8B5] ${bodyLeadClass}`}>
                    {benefit.description}
                  </p>
                </div>

                {benefit.id === 'liveStatus' && (
                  <div className="pt-3.5 border-t border-[#E5E3DC] dark:border-white/[0.06] flex flex-wrap items-center gap-x-1.5 gap-y-1 font-mono text-[11px]">
                    {copy.statusSteps.map((step, idx) => (
                      <span key={step} className="inline-flex items-center gap-1.5">
                        <span
                          className={
                            idx === copy.statusSteps.length - 1
                              ? 'font-bold text-emerald-700 dark:text-emerald-400'
                              : idx === 0
                                ? 'font-semibold text-amber-700 dark:text-amber-400'
                                : 'text-[#565A66] dark:text-[#C8CCD6]'
                          }
                        >
                          {step}
                        </span>
                        {idx < copy.statusSteps.length - 1 && (
                          <ArrowRight
                            className="w-3 h-3 text-[#8C909B] dark:text-[#686E7D] shrink-0"
                            aria-hidden="true"
                          />
                        )}
                      </span>
                    ))}
                  </div>
                )}

                {benefit.id === 'oneTapService' && (
                  <div className="pt-3.5 border-t border-[#E5E3DC] dark:border-white/[0.06] flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                    {copy.serviceChips.map((chip, idx) => (
                      <span key={chip} className="inline-flex items-center gap-2">
                        <span>{chip}</span>
                        {idx < copy.serviceChips.length - 1 && (
                          <span
                            aria-hidden="true"
                            className="text-[#8C909B] dark:text-[#686E7D] font-normal"
                          >
                            ·
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
