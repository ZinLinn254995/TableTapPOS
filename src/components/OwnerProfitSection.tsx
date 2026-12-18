import { useState } from 'react';
import { Calculator, LogIn, ShieldCheck, TrendingUp, Users, Wallet } from 'lucide-react';
import type { LandingCopy, LandingLang } from '../landingI18n';

interface OwnerProfitSectionProps {
  lang: LandingLang;
  copy: LandingCopy['ownerProfit'];
  signingIn: boolean;
  onStartFree: () => void;
}

const HIGHLIGHT_ICONS = [Users, Wallet, TrendingUp, ShieldCheck] as const;

export function OwnerProfitSection({
  lang,
  copy,
  signingIn,
  onStartFree,
}: OwnerProfitSectionProps) {
  const [waitersSaved, setWaitersSaved] = useState<number>(2);
  const [costPerStaff, setCostPerStaff] = useState<number>(300_000);

  const monthlySavings = waitersSaved * costPerStaff;
  const yearlySavings = monthlySavings * 12;

  const formatMmk = (amount: number) => `${amount.toLocaleString('en-US')} MMK`;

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
      id="owner-profit"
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

        {/* 2-Column ROI Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* LEFT COLUMN: 4 Profit & Efficiency Highlights */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
            {copy.highlights.map((item, idx) => {
              const Icon = HIGHLIGHT_ICONS[idx] ?? TrendingUp;
              return (
                <article
                  key={item.num}
                  className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-6 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-4">
                      <span className="font-mono text-xs font-semibold text-amber-700 dark:text-amber-400">
                        {item.num}
                      </span>
                      <span className="w-8 h-8 rounded-xl bg-amber-500/12 dark:bg-amber-400/12 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" />
                      </span>
                    </div>
                    <h3
                      className={`font-display text-base font-bold text-[#141720] dark:text-[#F5F3EE] mb-2 ${h3Typo}`}
                    >
                      {item.title}
                    </h3>
                    <p className={`text-sm text-[#565A66] dark:text-[#A3A8B5] ${bodyLeadClass}`}>
                      {item.description}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>

          {/* RIGHT COLUMN: Interactive Monthly Profit Savings Calculator (MMK) */}
          <div className="lg:col-span-5 bg-white dark:bg-[#13161D] border border-amber-500/55 dark:border-amber-400/40 rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-6 shadow-[0_12px_32px_rgba(245,158,11,0.08)] dark:shadow-none">
            <div className="space-y-6">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 dark:bg-amber-400/15 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
                  <Calculator className="w-4 h-4" />
                </div>
                <h3
                  className={`font-display text-base sm:text-lg font-extrabold text-[#141720] dark:text-[#F5F3EE] ${h3Typo}`}
                >
                  {copy.calculatorTitle}
                </h3>
              </div>

              {/* Control 1: Extra waiters saved (1 to 5) */}
              <div className="space-y-2.5">
                <div className="flex items-baseline justify-between gap-3">
                  <label
                    htmlFor="roi-waiters-slider"
                    className="text-xs sm:text-sm font-semibold text-[#141720] dark:text-[#F5F3EE]"
                  >
                    {copy.waitersLabel}
                  </label>
                  <span className="font-mono text-sm font-bold text-amber-700 dark:text-amber-400 tabular-nums whitespace-nowrap shrink-0">
                    {waitersSaved} {copy.waitersUnit}
                  </span>
                </div>
                <input
                  id="roi-waiters-slider"
                  type="range"
                  min={1}
                  max={5}
                  step={1}
                  value={waitersSaved}
                  onChange={(e) => setWaitersSaved(Number(e.target.value))}
                  className="w-full h-2 rounded-lg bg-[#ECEAE3] dark:bg-[#1B1F29] accent-amber-500 cursor-pointer"
                />
                <div className="flex items-center justify-between font-mono text-[11px] text-[#7C808B] dark:text-[#8E94A3] tabular-nums">
                  <span>1</span>
                  <span>2</span>
                  <span>3</span>
                  <span>4</span>
                  <span>5</span>
                </div>
              </div>

              {/* Control 2: Avg monthly cost per staff (150,000 to 600,000 MMK, step 25,000) */}
              <div className="space-y-2.5">
                <div className="flex items-baseline justify-between gap-3">
                  <label
                    htmlFor="roi-staff-cost-slider"
                    className="text-xs sm:text-sm font-semibold text-[#141720] dark:text-[#F5F3EE]"
                  >
                    {copy.costPerStaffLabel}
                  </label>
                  <span className="font-mono text-sm font-bold text-amber-700 dark:text-amber-400 tabular-nums whitespace-nowrap shrink-0">
                    {formatMmk(costPerStaff)}
                  </span>
                </div>
                <input
                  id="roi-staff-cost-slider"
                  type="range"
                  min={150_000}
                  max={600_000}
                  step={25_000}
                  value={costPerStaff}
                  onChange={(e) => setCostPerStaff(Number(e.target.value))}
                  className="w-full h-2 rounded-lg bg-[#ECEAE3] dark:bg-[#1B1F29] accent-amber-500 cursor-pointer"
                />
                <div className="flex items-center justify-between font-mono text-[11px] text-[#7C808B] dark:text-[#8E94A3] tabular-nums">
                  <span>150,000</span>
                  <span>300,000</span>
                  <span>600,000</span>
                </div>
              </div>

              {/* Highlighted Live Result Box (tonal surface, zero nested heavy borders) */}
              <div className="rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] p-4 sm:p-5 space-y-3">
                <div>
                  <p className="text-xs font-medium text-[#565A66] dark:text-[#9499A6]">
                    {copy.monthlySavingsLabel}
                  </p>
                  <div className="mt-1 flex items-baseline gap-2 flex-wrap">
                    <span className="font-display text-2xl sm:text-3xl font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {formatMmk(monthlySavings)}
                    </span>
                    <span className="font-mono text-xs text-[#646873] dark:text-[#9499A6]">
                      {copy.perMonthSuffix}
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E5E3DC] dark:border-white/[0.08] flex items-baseline justify-between gap-3 flex-wrap">
                  <span className="text-xs font-medium text-[#565A66] dark:text-[#9499A6]">
                    {copy.yearlySavingsLabel}
                  </span>
                  <span className="font-mono text-sm font-bold text-[#141720] dark:text-[#F5F3EE] tabular-nums">
                    {formatMmk(yearlySavings)} {copy.perYearSuffix}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <p className={`text-xs text-[#565A66] dark:text-[#9499A6] ${bodyLeadClass}`}>
                {copy.microNote}
              </p>

              <button
                type="button"
                disabled={signingIn}
                onClick={onStartFree}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] disabled:opacity-60 rounded-xl transition-all cursor-pointer shadow-xs"
              >
                <LogIn className="w-4 h-4 shrink-0" />
                <span>{copy.ctaButton}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
