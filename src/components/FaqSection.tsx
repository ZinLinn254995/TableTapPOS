import { useState } from 'react';
import { ChevronDown, HelpCircle, LogIn, MessageCircle } from 'lucide-react';
import type { LandingCopy, LandingLang } from '../landingI18n';

interface FaqSectionProps {
  lang: LandingLang;
  copy: LandingCopy['faq'];
  signingIn: boolean;
  onStartFree: () => void;
}

export function FaqSection({ lang, copy, signingIn, onStartFree }: FaqSectionProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const h2Typo =
    lang === 'my'
      ? 'leading-[1.68] tracking-normal'
      : lang === 'th'
        ? 'leading-[1.42] tracking-normal'
        : 'leading-[1.28] tracking-tight';

  const questionTypo =
    lang === 'my'
      ? 'leading-[1.68] tracking-normal'
      : lang === 'th'
        ? 'leading-[1.5] tracking-normal'
        : 'leading-[1.4]';

  const bodyLeadClass =
    lang === 'my' ? 'leading-[1.85]' : lang === 'th' ? 'leading-[1.75]' : 'leading-relaxed';

  return (
    <section
      id="faq"
      className="border-t border-[#E5E3DC] dark:border-white/[0.08] py-16 sm:py-20"
    >
      <div className="max-w-3xl mx-auto px-5 sm:px-8 space-y-10">
        {/* Centered Header */}
        <div className="text-center space-y-3">
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-amber-700 dark:text-amber-400">
            {copy.badge}
          </p>
          <h2
            className={`font-display text-2xl sm:text-3xl font-extrabold text-[#141720] dark:text-[#F5F3EE] ${h2Typo}`}
          >
            {copy.headline}
          </h2>
          <p className={`text-sm sm:text-base text-[#565A66] dark:text-[#A3A8B5] ${bodyLeadClass}`}>
            {copy.subheadline}
          </p>
        </div>

        {/* Objection-Handling Accordion (First Item Expanded by Default) */}
        <div className="space-y-3">
          {copy.items.map((item, idx) => {
            const isOpen = openIndex === idx;
            const panelId = `conversion-faq-panel-${idx}`;
            return (
              <div
                key={item.question}
                className={`rounded-2xl border bg-white dark:bg-[#13161D] transition-colors ${
                  isOpen
                    ? 'border-amber-500/55 dark:border-amber-400/45 shadow-[0_8px_24px_rgba(245,158,11,0.06)] dark:shadow-none'
                    : 'border-[#E5E3DC] dark:border-white/[0.08] hover:border-[#D4D0C5] dark:hover:border-white/[0.14]'
                }`}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="w-full min-h-[56px] px-5 sm:px-6 py-4 flex items-center justify-between gap-4 text-left cursor-pointer group"
                >
                  <span className="flex items-start gap-3 min-w-0">
                    <HelpCircle
                      className={`w-4 h-4 shrink-0 mt-1 transition-colors ${
                        isOpen
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-[#8C909B] dark:text-[#686E7D] group-hover:text-amber-600 dark:group-hover:text-amber-400'
                      }`}
                    />
                    <span
                      className={`font-display text-sm sm:text-base font-bold transition-colors ${questionTypo} ${
                        isOpen
                          ? 'text-[#141720] dark:text-[#F5F3EE]'
                          : 'text-[#141720] dark:text-[#EAECEF] group-hover:text-amber-700 dark:group-hover:text-amber-400'
                      }`}
                    >
                      {item.question}
                    </span>
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                      isOpen
                        ? 'rotate-180 text-amber-600 dark:text-amber-400'
                        : 'text-[#646873] dark:text-[#9499A6]'
                    }`}
                  />
                </button>

                {isOpen && (
                  <div id={panelId} className="px-5 sm:px-6 pb-5 pl-12 sm:pl-[52px]">
                    <p
                      className={`text-sm text-[#565A66] dark:text-[#A3A8B5] ${bodyLeadClass}`}
                    >
                      {item.answer}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Bottom Reassurance Mini-Card */}
        <div className="rounded-2xl border border-amber-500/45 dark:border-amber-400/35 bg-white dark:bg-[#13161D] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 dark:bg-amber-400/15 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
              <MessageCircle className="w-5 h-5" />
            </div>
            <p
              className={`text-sm font-medium text-[#141720] dark:text-[#EAECEF] ${bodyLeadClass}`}
            >
              {copy.reassuranceText}
            </p>
          </div>

          <button
            type="button"
            disabled={signingIn}
            onClick={onStartFree}
            className="min-h-[46px] px-5 py-2.5 text-sm font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] disabled:opacity-60 rounded-xl inline-flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs shrink-0 whitespace-nowrap"
          >
            <LogIn className="w-4 h-4 shrink-0" />
            <span>{copy.reassuranceCta}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
