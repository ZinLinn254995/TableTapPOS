import { useState } from 'react';
import { Check, Crown, MessageSquare, Store, X } from 'lucide-react';
import {
  DEFAULT_PAYMENT_CHANNELS,
  type PaymentChannelMethod,
  type PlanConfig,
  type PlanKey,
  type PlatformPlansConfig,
  type UserSubscription,
} from '../types';
import { t } from '../i18n';
import { BottomSheet } from './BottomSheet';
import {
  getPaymentMethodMeta,
  PaymentMethodIcon,
} from './PaymentChannelBadges';

type BillingCycleChoice = 'monthly' | 'yearly' | 'lifetime';

interface PlanComparisonSheetProps {
  open: boolean;
  onClose: () => void;
  plans: PlatformPlansConfig;
  effectivePlanKey: PlanKey;
  subscription: UserSubscription | null;
  limitReason?: string | null;
  adminContactEmail?: string;
  onOpenSupportChat?: (prefillDraft?: string) => void;
}

function formatLimit(val: number, unit: string): string {
  if (val < 0) return `Unlimited ${unit}`;
  return `Up to ${val} ${unit}`;
}

export function PlanComparisonSheet({
  open,
  onClose,
  plans,
  effectivePlanKey,
  subscription,
  limitReason,
  adminContactEmail = 'zla264995@gmail.com',
  onOpenSupportChat,
}: PlanComparisonSheetProps) {
  const [selectedCycle, setSelectedCycle] = useState<BillingCycleChoice>('monthly');

  const paymentChannels = plans.paymentChannels ?? DEFAULT_PAYMENT_CHANNELS;
  const kpayEnabled = paymentChannels.kpay.enabled;
  const waveEnabled = paymentChannels.wave.enabled;
  const hasAnyChannel = kpayEnabled || waveEnabled;

  const availableCycles: Array<{ id: BillingCycleChoice; label: string; amount: number; suffix: string }> = [
    { id: 'monthly', label: 'Monthly', amount: plans.pro.monthlyPriceMmk, suffix: '/ mo' },
    ...(plans.pro.yearlyPriceMmk > 0
      ? [{ id: 'yearly' as const, label: 'Yearly', amount: plans.pro.yearlyPriceMmk, suffix: '/ yr' }]
      : []),
    ...(plans.pro.lifetimePriceMmk > 0
      ? [{ id: 'lifetime' as const, label: 'Lifetime', amount: plans.pro.lifetimePriceMmk, suffix: 'one-time' }]
      : []),
  ];

  const activeCycle =
    availableCycles.find((c) => c.id === selectedCycle) ?? availableCycles[0];

  function buildPaymentDraft(method?: PaymentChannelMethod): string {
    const methodLabel =
      method === 'kpay'
        ? 'KBZPay (KPay)'
        : method === 'wave'
          ? 'Wave Money (WavePay)'
          : 'KBZPay / Wave Money';
    return `Hello Admin! I would like to upgrade my account to ${plans.pro.name} (${activeCycle.label}: ${activeCycle.amount.toLocaleString('en-US')} Ks ${activeCycle.suffix}) via ${methodLabel}. Please confirm the official account details so I can transfer and send the payment slip.`;
  }

  function renderPlanCard(plan: PlanConfig) {
    const isCurrent = effectivePlanKey === plan.key;
    const isPro = plan.key === 'pro';

    const bullets: Array<{ label: string; enabled: boolean }> = [
      { label: formatLimit(plan.maxShops, 'restaurants'), enabled: plan.maxShops !== 0 },
      { label: formatLimit(plan.maxTablesPerShop, 'tables / shop'), enabled: plan.maxTablesPerShop !== 0 },
      { label: formatLimit(plan.maxMenuItemsPerShop, 'dishes / shop'), enabled: plan.maxMenuItemsPerShop !== 0 },
      { label: formatLimit(plan.maxOrderLinksPerShop, 'online order links / shop'), enabled: plan.maxOrderLinksPerShop !== 0 },
      {
        label: plan.features.allowCustomGalleryUpload
          ? formatLimit(plan.maxGalleryPhotos, 'custom photo uploads')
          : 'Starter gallery photos only',
        enabled: plan.features.allowCustomGalleryUpload,
      },
      {
        label: 'Guest "Call Staff" service alerts',
        enabled: plan.features.allowLiveServiceCalls,
      },
      {
        label: 'Print-ready table QR card downloads',
        enabled: plan.features.allowQrPosterDownload,
      },
      {
        label: plan.features.allowFullAnalytics
          ? '7D, 30D & All-Time analytics, daily rollup + CSV export'
          : 'Today live analytics (7D/30D & CSV on Pro)',
        enabled: true,
      },
      {
        label: 'Clean white-label guest footer',
        enabled: plan.features.hidePoweredByBadge,
      },
    ];

    return (
      <div
        key={plan.key}
        className={`rounded-2xl border p-4 flex flex-col justify-between gap-4 ${
          isPro
            ? 'bg-[#141720] dark:bg-[#1B1F29] border-amber-500/50 text-[#F5F3EE]'
            : 'bg-[#F5F4F0] dark:bg-[#1B1F29]/60 border-[#E5E3DC] dark:border-white/[0.08] text-[#141720] dark:text-[#F5F3EE]'
        }`}
      >
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                {isPro ? (
                  <Crown className="w-4 h-4 text-amber-400 shrink-0" />
                ) : (
                  <Store className="w-4 h-4 text-[#646873] dark:text-[#9499A6] shrink-0" />
                )}
                <h4 className="text-sm font-extrabold">{plan.name}</h4>
              </div>
              <p
                className={`text-[11px] mt-1 leading-relaxed ${
                  isPro ? 'text-[#C8CCD6]' : 'text-[#646873] dark:text-[#9499A6]'
                }`}
              >
                {plan.tagline}
              </p>
            </div>
            {isCurrent && (
              <span className="px-2 py-0.5 rounded-md bg-emerald-500 text-[#0B0D11] font-mono text-[10px] font-bold uppercase shrink-0">
                Current
              </span>
            )}
          </div>

          <div className="pt-1">
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono text-xl font-extrabold tabular-nums">
                {plan.monthlyPriceMmk === 0
                  ? 'Free'
                  : `${plan.monthlyPriceMmk.toLocaleString('en-US')} Ks`}
              </span>
              {plan.monthlyPriceMmk > 0 && (
                <span className="text-[11px] text-[#C8CCD6]">/ month</span>
              )}
            </div>
            {plan.yearlyPriceMmk > 0 && (
              <p className="text-[11px] font-mono text-amber-400 mt-0.5 tabular-nums">
                or {plan.yearlyPriceMmk.toLocaleString('en-US')} Ks / year
              </p>
            )}
            {plan.lifetimePriceMmk > 0 && (
              <p className="text-[11px] font-mono text-emerald-400 mt-0.5 tabular-nums">
                or {plan.lifetimePriceMmk.toLocaleString('en-US')} Ks lifetime (one-time)
              </p>
            )}
          </div>

          <ul className="space-y-2 pt-2 border-t border-black/10 dark:border-white/10">
            {bullets.map((b) => (
              <li
                key={b.label}
                className={`flex items-start gap-2 text-xs leading-snug ${
                  b.enabled
                    ? isPro
                      ? 'text-[#F5F3EE]'
                      : 'text-[#141720] dark:text-[#F5F3EE]'
                    : isPro
                      ? 'text-white/40 line-through'
                      : 'text-[#7C808B] dark:text-[#7A808E] line-through'
                }`}
              >
                <Check
                  className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                    b.enabled
                      ? isPro
                        ? 'text-amber-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                      : 'opacity-40'
                  }`}
                />
                <span>{b.label}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  }

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      maxWidthClass="sm:max-w-2xl"
      handleStyle="bar"
      ariaLabel="Plans & Limits"
    >
      <div
        data-sheet-drag-handle="true"
        className="px-5 py-3.5 border-b border-[#EFECE6] dark:border-white/[0.06] flex items-center justify-between gap-3 shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
      >
        <div className="min-w-0">
          <h3 className="text-base font-bold text-[#141720] dark:text-[#F5F3EE] truncate">
            {t.plansSheetTitle}
          </h3>
          <p className="text-xs text-[#646873] dark:text-[#9499A6] truncate">
            Compare {plans.free.name} and {plans.pro.name}
          </p>
        </div>
        <button
          type="button"
          aria-label={t.close}
          onClick={onClose}
          className="w-9 h-9 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29] hover:bg-[#E2DFD5] text-[#141720] dark:text-[#F5F3EE] flex items-center justify-center cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-5 pb-safe overflow-y-auto overscroll-contain space-y-4 flex-1">
        {limitReason && (
          <div className="p-3.5 rounded-2xl bg-amber-500/12 border border-amber-500/35 text-xs font-semibold text-amber-800 dark:text-amber-200 leading-relaxed">
            {limitReason}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {renderPlanCard(plans.free)}
          {renderPlanCard(plans.pro)}
        </div>

        {onOpenSupportChat && effectivePlanKey !== 'pro' && hasAnyChannel && (
          <div className="rounded-2xl border border-[#E5E3DC] dark:border-white/[0.08] bg-[#FAF9F6] dark:bg-[#141820] p-3.5 space-y-2.5">
            <div className="flex flex-nowrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <div className="flex items-center gap-1 shrink-0">
                  {kpayEnabled && <PaymentMethodIcon method="kpay" sizeClass="h-[18px] w-[18px]" />}
                  {waveEnabled && <PaymentMethodIcon method="wave" sizeClass="h-[18px] w-[18px]" />}
                </div>
                <p className="text-[11px] sm:text-xs font-extrabold text-[#141720] dark:text-[#F5F3EE] truncate whitespace-nowrap">
                  Upgrade via Chat
                </p>
              </div>

              {availableCycles.length > 1 && (
                <div className="inline-flex items-center gap-0.5 rounded-lg bg-[#ECEAE3] dark:bg-[#0F1218] p-0.5 shrink-0">
                  {availableCycles.map((cycle) => {
                    const active = cycle.id === activeCycle.id;
                    return (
                      <button
                        key={cycle.id}
                        type="button"
                        onClick={() => setSelectedCycle(cycle.id)}
                        className={`px-1.5 sm:px-2.5 py-1 rounded-md text-[10px] sm:text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                          active
                            ? 'bg-white dark:bg-[#1E232E] text-[#141720] dark:text-[#F5F3EE] shadow-xs'
                            : 'text-[#646873] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
                        }`}
                      >
                        {cycle.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {kpayEnabled && (
                <button
                  type="button"
                  onClick={() => onOpenSupportChat(buildPaymentDraft('kpay'))}
                  className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${getPaymentMethodMeta('kpay').buttonClass}`}
                >
                  <PaymentMethodIcon method="kpay" sizeClass="h-4 w-4" className="ring-white/40" />
                  <span>KBZPay</span>
                  <span className="font-mono text-[11px] opacity-90 tabular-nums">
                    {activeCycle.amount.toLocaleString('en-US')} Ks
                  </span>
                </button>
              )}
              {waveEnabled && (
                <button
                  type="button"
                  onClick={() => onOpenSupportChat(buildPaymentDraft('wave'))}
                  className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${getPaymentMethodMeta('wave').buttonClass}`}
                >
                  <PaymentMethodIcon method="wave" sizeClass="h-4 w-4" className="ring-black/15" />
                  <span>Wave</span>
                  <span className="font-mono text-[11px] opacity-85 tabular-nums">
                    {activeCycle.amount.toLocaleString('en-US')} Ks
                  </span>
                </button>
              )}
            </div>

            <p className="text-[11px] text-[#646873] dark:text-[#9499A6] text-center">
              Confirm official account in Support Chat before transferring.
            </p>
          </div>
        )}

        {onOpenSupportChat && (effectivePlanKey === 'pro' || !hasAnyChannel) && (
          <div className="p-3.5 sm:p-4 rounded-2xl bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <p className="text-xs font-bold text-[#141720] dark:text-[#F5F3EE]">
                {effectivePlanKey === 'pro' ? 'Your Pro Plan is Active' : `Upgrade to ${plans.pro.name}`}
              </p>
              <p className="text-[11px] text-[#646873] dark:text-[#9499A6] leading-relaxed">
                {effectivePlanKey === 'pro'
                  ? subscription?.expiresAtMs
                    ? `Active until ${new Date(subscription.expiresAtMs).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}. Need help or plan extension via KBZPay / Wave Money? Message our Admins anytime.`
                    : 'Your Lifetime Pro Plan is active with no expiry date. Message our Admins anytime for help.'
                  : `Message our platform Admins directly in live chat to ask questions and upgrade to ${plans.pro.name} (or reach ${adminContactEmail}).`}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onOpenSupportChat(effectivePlanKey === 'pro' ? undefined : buildPaymentDraft())
              }
              className="min-h-[42px] px-4 py-2 inline-flex items-center justify-center gap-2 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-[#0B0D11] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MessageSquare className="w-4 h-4 shrink-0" />
              <span>
                {effectivePlanKey === 'pro'
                  ? 'Chat with Admin'
                  : `Chat to Upgrade to ${plans.pro.name}`}
              </span>
            </button>
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
