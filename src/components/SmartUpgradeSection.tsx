import { useState } from 'react';
import { ArrowRight, Check, ChevronDown, LogIn, ShieldCheck } from 'lucide-react';
import type { LandingCopy, LandingLang } from '../landingI18n';

interface SmartUpgradeSectionProps {
  lang: LandingLang;
  copy: LandingCopy['smartUpgrade'];
  signingIn: boolean;
  onStartFree: () => void;
}

export function SmartUpgradeSection({
  lang,
  copy,
  signingIn,
  onStartFree,
}: SmartUpgradeSectionProps) {
  const [openFearIdx, setOpenFearIdx] = useState<number>(0);

  const h2Typo =
    lang === 'my'
      ? 'leading-[1.75] tracking-normal'
      : lang === 'th'
        ? 'leading-[1.42] tracking-normal'
        : 'leading-[1.26] tracking-tight';

  const h3Typo =
    lang === 'my'
      ? 'leading-[1.72] tracking-normal'
      : lang === 'th'
        ? 'leading-[1.45] tracking-normal'
        : 'leading-[1.35]';

  const bodyLeadClass =
    lang === 'my' ? 'leading-[1.85]' : lang === 'th' ? 'leading-[1.75]' : 'leading-relaxed';

  return (
    <section
      id="smart-upgrade"
      className="border-t border-[#E5E3DC] dark:border-white/[0.08] py-16 sm:py-20"
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-14">
        {/* 1. Core Positioning Header + 3-Role Win Strip */}
        <div className="space-y-10">
          <div className="max-w-3xl">
            <p className="font-mono text-xs font-semibold text-amber-700 dark:text-amber-400 mb-2.5">
              {copy.sectionLabel}
            </p>
            <h2
              className={`font-display text-2xl sm:text-3xl font-extrabold text-[#141720] dark:text-[#F5F3EE] mb-3.5 text-balance ${h2Typo}`}
            >
              {copy.heading}
            </h2>
            <p className={`text-sm sm:text-base text-[#565A66] dark:text-[#A3A8B5] max-w-2xl ${bodyLeadClass}`}>
              {copy.subheading}
            </p>
          </div>

          <div className="pt-8 border-t border-[#E5E3DC] dark:border-white/[0.08] grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-0 md:divide-x divide-[#E5E3DC] dark:divide-white/[0.08]">
            {copy.roleWins.map((item) => (
              <div key={item.num} className="md:px-7 first:md:pl-0 last:md:pr-0 space-y-1.5">
                <div className="flex items-baseline gap-2.5">
                  <span className="font-mono text-xs font-bold tabular-nums text-amber-700 dark:text-amber-400">
                    {item.num}.
                  </span>
                  <span className="text-sm font-bold text-[#141720] dark:text-[#F5F3EE]">
                    {item.role}
                  </span>
                  <span className="text-[#8C909B] dark:text-[#686E7D]" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    {item.outcome}
                  </span>
                </div>
                <p className={`text-sm text-[#565A66] dark:text-[#A3A8B5] ${bodyLeadClass}`}>
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* 2. Before vs Smart Upgrade Contrast + Problem → Solution Ledger */}
        <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl overflow-hidden">
          {/* Positioning Strip */}
          <div className="grid grid-cols-1 md:grid-cols-2 border-b border-[#E5E3DC] dark:border-white/[0.08] divide-y md:divide-y-0 md:divide-x divide-[#E5E3DC] dark:divide-white/[0.08]">
            <div className="p-5 sm:p-6 bg-[#FAF9F6] dark:bg-[#10131A]">
              <p className="font-mono text-[11px] font-semibold text-[#7C808B] dark:text-[#8E94A3] mb-1.5">
                {copy.positioningOldLabel}
              </p>
              <p
                className={`text-sm sm:text-[15px] text-[#646873] dark:text-[#9499A6] line-through decoration-[#B8B4AB] dark:decoration-white/25 ${bodyLeadClass}`}
              >
                {copy.positioningOldText}
              </p>
            </div>
            <div className="p-5 sm:p-6 bg-amber-500/[0.06] dark:bg-amber-400/[0.07]">
              <p className="font-mono text-[11px] font-semibold text-amber-700 dark:text-amber-400 mb-1.5">
                {copy.positioningNewLabel}
              </p>
              <p
                className={`text-sm sm:text-[15px] font-bold text-[#141720] dark:text-[#F5F3EE] ${bodyLeadClass}`}
              >
                {copy.positioningNewText}
              </p>
            </div>
          </div>

          {/* Matrix Header */}
          <div className="px-5 sm:px-7 pt-6 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h3 className={`font-display text-base sm:text-lg font-bold text-[#141720] dark:text-[#F5F3EE] ${h3Typo}`}>
              {copy.matrixHeading}
            </h3>
            <div className="hidden md:flex items-center gap-6 text-xs font-mono text-[#7C808B] dark:text-[#8E94A3]">
              <span>{copy.matrixProblemCol}</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="text-amber-700 dark:text-amber-400 font-semibold">
                {copy.matrixSolutionCol}
              </span>
            </div>
          </div>

          {/* 5 Problem → Solution Rows */}
          <div className="divide-y divide-[#EFECE6] dark:divide-white/[0.06] px-5 sm:px-7 pb-3">
            {copy.matrixRows.map((row, idx) => (
              <div
                key={row.problem}
                className="py-4 grid grid-cols-1 md:grid-cols-12 gap-2.5 md:gap-6 items-start md:items-center"
              >
                <div className="md:col-span-5 flex items-baseline gap-2.5">
                  <span className="font-mono text-xs font-semibold tabular-nums text-[#8C909B] dark:text-[#686E7D] shrink-0">
                    {`0${idx + 1}`}
                  </span>
                  <span className={`text-sm font-medium text-[#565A66] dark:text-[#A3A8B5] ${bodyLeadClass}`}>
                    {row.problem}
                  </span>
                </div>

                <div className="md:col-span-7 flex items-start gap-2.5 pl-6 md:pl-0">
                  <ArrowRight
                    className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-1"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className={`text-sm font-bold text-[#141720] dark:text-[#F5F3EE] ${h3Typo}`}>
                      {row.solution}
                    </p>
                    <p className={`text-xs sm:text-[13px] text-[#646873] dark:text-[#9499A6] mt-0.5 ${bodyLeadClass}`}>
                      {row.detail}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 3. Asymmetric Split: 5 Common Owner Fears (Accordion) + Zero-Risk Start Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left: 5 Honest Fears Answered */}
          <div className="lg:col-span-7 space-y-5">
            <div>
              <h3 className={`font-display text-xl sm:text-2xl font-extrabold text-[#141720] dark:text-[#F5F3EE] mb-2 ${h2Typo}`}>
                {copy.fearsHeading}
              </h3>
              <p className={`text-sm text-[#565A66] dark:text-[#A3A8B5] ${bodyLeadClass}`}>
                {copy.fearsSubheading}
              </p>
            </div>

            <div className="divide-y divide-[#E5E3DC] dark:divide-white/[0.08] border-y border-[#E5E3DC] dark:border-white/[0.08]">
              {copy.fears.map((item, idx) => {
                const isOpen = openFearIdx === idx;
                return (
                  <div key={item.question}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFearIdx(isOpen ? -1 : idx)}
                      className="w-full min-h-[52px] py-4 flex items-center justify-between gap-4 text-left cursor-pointer group"
                    >
                      <span
                        className={`flex items-baseline gap-3 text-sm sm:text-[15px] font-bold text-[#141720] dark:text-[#F5F3EE] group-hover:text-amber-700 dark:group-hover:text-amber-400 transition-colors ${h3Typo}`}
                      >
                        <span className="font-mono text-xs font-semibold tabular-nums text-amber-700 dark:text-amber-400 shrink-0">
                          {`0${idx + 1}`}
                        </span>
                        <span>{item.question}</span>
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#646873] dark:text-[#9499A6] shrink-0 transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-amber-600 dark:text-amber-400' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="pb-4 pl-7 sm:pl-8 pr-2">
                        <p className={`text-sm text-[#565A66] dark:text-[#A3A8B5] ${bodyLeadClass}`}>
                          {item.answer}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Zero-Risk Start on 2–4 Tables */}
          <div className="lg:col-span-5 bg-[#141720] dark:bg-[#13161D] border border-[#141720] dark:border-amber-400/35 text-[#F5F3EE] rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="space-y-2.5">
              <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-amber-400">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>{copy.zeroRiskEyebrow}</span>
              </div>
              <h3 className={`font-display text-xl sm:text-[22px] font-extrabold text-white text-balance ${h2Typo}`}>
                {copy.zeroRiskHeading}
              </h3>
              <p className={`text-sm text-white/75 ${bodyLeadClass}`}>
                {copy.zeroRiskBody}
              </p>
            </div>

            <ol className="space-y-3.5 pt-4 border-t border-white/12">
              {copy.zeroRiskSteps.map((step) => (
                <li key={step.num} className="flex items-start gap-3">
                  <span className="mt-0.5 w-6 h-6 rounded-lg bg-amber-500/20 text-amber-300 font-mono text-[11px] font-bold tabular-nums flex items-center justify-center shrink-0">
                    {step.num}
                  </span>
                  <span className={`text-sm text-white/90 ${bodyLeadClass}`}>
                    {step.text}
                  </span>
                </li>
              ))}
            </ol>

            <div className="space-y-3 pt-1">
              <button
                type="button"
                disabled={signingIn}
                onClick={onStartFree}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] disabled:opacity-60 rounded-xl transition-all cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-4 h-4 shrink-0" />
                <span>{copy.zeroRiskCta}</span>
              </button>
              <p className="text-center text-[11px] font-mono text-white/60 flex items-center justify-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>{copy.zeroRiskNote}</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
