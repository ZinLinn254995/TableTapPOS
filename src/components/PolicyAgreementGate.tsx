import { useState } from 'react';
import {
  Check,
  ChevronRight,
  LogOut,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { CURRENT_POLICY_VERSION, type UserPolicyAgreement } from '../types';
import { LANDING_COPY, POLICY_ORDER, type PolicyId } from '../landingI18n';
import { recordUserPolicyAgreement } from '../services/firestoreService';
import { t } from '../i18n';
import { BottomSheet } from './BottomSheet';

interface PolicyAgreementGateProps {
  user: User;
  onAgreed: (agreement: UserPolicyAgreement) => void;
  onSignOut: () => void;
}

export function PolicyAgreementGate({
  user,
  onAgreed,
  onSignOut,
}: PolicyAgreementGateProps) {
  const [checked, setChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [readingPolicyId, setReadingPolicyId] = useState<PolicyId | null>(null);

  const policyDocs = LANDING_COPY.en.policiesSection.documents;

  async function handleConfirmAgreement() {
    if (!checked || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const recorded = await recordUserPolicyAgreement(user, CURRENT_POLICY_VERSION);
      onAgreed(recorded);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save agreement. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-[100dvh] bg-[#F5F4F0] dark:bg-[#0B0D11] text-[#141720] dark:text-[#F5F3EE] flex flex-col pt-safe pb-safe">
      <header className="px-5 sm:px-8 h-16 border-b border-[#E5E3DC] dark:border-white/[0.08] flex items-center justify-between gap-4 max-w-4xl w-full mx-auto">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/icon.svg?v=3"
            alt={t.brand}
            className="w-8 h-8 rounded-xl shadow-xs shrink-0"
          />
          <span className="font-display text-[15px] font-extrabold tracking-tight truncate">
            {t.brand}
          </span>
        </div>

        <button
          type="button"
          onClick={onSignOut}
          className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#565A66] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" />
          <span>{t.signOut}</span>
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center p-5 sm:p-8">
        <div className="w-full max-w-lg bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/15 dark:bg-amber-400/15 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                Platform Policy Agreement · v{CURRENT_POLICY_VERSION}
              </p>
              <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#141720] dark:text-[#F5F3EE] mt-1 leading-tight">
                Review &amp; Agree to Platform Policies
              </h1>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs sm:text-sm text-[#565A66] dark:text-[#A3A8B5] leading-relaxed">
              Before opening your merchant workspace, please review and agree to the commercial
              platform policies operated by Simple Way Technology Company Limited.
            </p>
            {user.email && (
              <p className="text-xs text-[#646873] dark:text-[#8E94A3]">
                Signed in as{' '}
                <span className="font-semibold text-[#141720] dark:text-[#F5F3EE]">
                  {user.email}
                </span>
              </p>
            )}
          </div>

          <div className="bg-[#FAF9F6] dark:bg-[#0B0D11]/60 border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl overflow-hidden divide-y divide-[#E5E3DC] dark:divide-white/[0.06]">
            {POLICY_ORDER.map((id) => {
              const docItem = policyDocs[id];
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setReadingPolicyId(id)}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-white dark:hover:bg-white/[0.03] transition-colors cursor-pointer group min-h-[54px]"
                >
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-bold text-[#141720] dark:text-[#F5F3EE] group-hover:text-amber-700 dark:group-hover:text-amber-400 transition-colors">
                      {docItem.title}
                    </p>
                    <p className="text-[11px] text-[#646873] dark:text-[#9499A6] line-clamp-1 mt-0.5">
                      {docItem.shortSummary}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-0.5 font-mono text-[11px] font-semibold text-amber-700 dark:text-amber-400 shrink-0 whitespace-nowrap">
                    <span>Read</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </button>
              );
            })}
          </div>

          <label className="flex items-start gap-3 p-3.5 rounded-2xl border border-[#E5E3DC] dark:border-white/[0.08] bg-[#F5F4F0]/60 dark:bg-[#1B1F29]/50 cursor-pointer min-h-[48px] select-none">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded border-[#C9C6BC] dark:border-white/25 text-amber-500 accent-amber-500 shrink-0 cursor-pointer"
            />
            <span className="text-xs sm:text-[13px] font-medium text-[#141720] dark:text-[#F5F3EE] leading-relaxed">
              I have read and agree to comply with the Privacy Policy, Terms of Service, Billing
              &amp; Refund Policy, and Acceptable Use Policy.
            </span>
          </label>

          {errorMsg && (
            <p className="text-xs text-rose-700 dark:text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl p-3">
              {errorMsg}
            </p>
          )}

          <button
            type="button"
            disabled={!checked || submitting}
            onClick={() => void handleConfirmAgreement()}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed rounded-xl transition-all cursor-pointer shadow-xs"
          >
            <Check className="w-4 h-4 shrink-0" />
            <span>{submitting ? 'Confirming Agreement...' : 'Agree & Continue'}</span>
          </button>
        </div>
      </main>

      {/* Policy Document Reader BottomSheet */}
      <BottomSheet
        open={readingPolicyId !== null}
        onClose={() => setReadingPolicyId(null)}
        maxWidthClass="sm:max-w-2xl"
        handleStyle="bar"
        ariaLabel={readingPolicyId ? policyDocs[readingPolicyId].title : 'Platform Policy'}
      >
        {readingPolicyId && (
          <>
            <div
              data-sheet-drag-handle="true"
              className="px-5 py-4 border-b border-[#EFECE6] dark:border-white/[0.08] flex items-start justify-between gap-3 shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
            >
              <div className="min-w-0">
                <p className="font-mono text-[11px] font-semibold text-amber-700 dark:text-amber-400 truncate">
                  {policyDocs[readingPolicyId].effectiveLabel}
                </p>
                <h2 className="font-display text-base sm:text-lg font-extrabold text-[#141720] dark:text-[#F5F3EE] mt-0.5 leading-snug">
                  {policyDocs[readingPolicyId].title}
                </h2>
              </div>

              <button
                type="button"
                aria-label={t.close}
                onClick={() => setReadingPolicyId(null)}
                className="w-9 h-9 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29] hover:bg-[#E2DFD5] dark:hover:bg-[#232836] text-[#141720] dark:text-[#F5F3EE] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 py-2.5 border-b border-[#EFECE6] dark:border-white/[0.06] bg-[#F5F4F0] dark:bg-[#0B0D11]/60 flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
              {POLICY_ORDER.map((id) => {
                const selected = id === readingPolicyId;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setReadingPolicyId(id)}
                    className={`min-h-[34px] px-3 py-1 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      selected
                        ? 'bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] border border-[#E5E3DC] dark:border-white/[0.1] shadow-xs'
                        : 'text-[#646873] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
                    }`}
                  >
                    {policyDocs[id].title}
                  </button>
                );
              })}
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto overscroll-contain space-y-5 flex-1">
              {policyDocs[readingPolicyId].clauses.map((clause) => (
                <div key={clause.heading} className="space-y-1.5">
                  <h3 className="font-display text-sm font-bold text-[#141720] dark:text-[#F5F3EE]">
                    {clause.heading}
                  </h3>
                  <p className="text-sm text-[#565A66] dark:text-[#A3A8B5] leading-relaxed">
                    {clause.body}
                  </p>
                </div>
              ))}
            </div>

            <div className="px-5 py-3.5 pb-safe border-t border-[#EFECE6] dark:border-white/[0.08] bg-[#F5F4F0] dark:bg-[#0B0D11] flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setReadingPolicyId(null)}
                className="min-h-[42px] px-5 py-2 text-xs font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 rounded-xl transition-colors cursor-pointer"
              >
                {t.close}
              </button>
            </div>
          </>
        )}
      </BottomSheet>
    </div>
  );
}
