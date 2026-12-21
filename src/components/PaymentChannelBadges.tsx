import React, { useState } from 'react';
import { Check, Copy, ShieldCheck, MessageCircle, Smartphone } from 'lucide-react';
import type {
  PaymentChannelConfig,
  PaymentChannelMethod,
  PlatformPlansConfig,
} from '../types';

export type PaymentCopyLang = 'my' | 'en' | 'th';

export const PAYMENT_METHOD_ICON_SRC: Record<PaymentChannelMethod, string> = {
  kpay: '/assets/aistudio/id7pBOBOeh_1797725661995_bf794944.png',
  wave: '/assets/aistudio/f94b179fd74f339296157336828b47b3_icon_cda7ffbb.png',
};

const METHOD_META: Record<
  PaymentChannelMethod,
  {
    shortLabel: string;
    fullLabel: string;
    iconSrc: string;
    iconAlt: string;
    iconImgClass: string;
    badgeClass: string;
    accentBorderClass: string;
    accentBgClass: string;
    buttonClass: string;
  }
> = {
  kpay: {
    shortLabel: 'KPay',
    fullLabel: 'KBZPay (KPay)',
    iconSrc: PAYMENT_METHOD_ICON_SRC.kpay,
    iconAlt: 'KBZPay',
    iconImgClass: 'bg-white object-contain p-[1px]',
    badgeClass:
      'bg-[#0057A8]/10 text-[#0057A8] border-[#0057A8]/25 dark:bg-[#0057A8]/20 dark:text-[#6EB5FF] dark:border-[#6EB5FF]/30',
    accentBorderClass: 'border-[#0057A8]/25 dark:border-[#6EB5FF]/25',
    accentBgClass: 'bg-[#0057A8]/[0.04] dark:bg-[#0057A8]/10',
    buttonClass:
      'bg-[#0057A8] hover:bg-[#00468A] text-white border-[#0057A8]',
  },
  wave: {
    shortLabel: 'Wave',
    fullLabel: 'Wave Money (WavePay)',
    iconSrc: PAYMENT_METHOD_ICON_SRC.wave,
    iconAlt: 'Wave Money',
    iconImgClass: 'bg-[#FDE910] object-cover',
    badgeClass:
      'bg-[#F5C400]/20 text-[#5C4700] border-[#D9AA00]/40 dark:bg-[#F5C400]/15 dark:text-[#FFD84D] dark:border-[#F5C400]/35',
    accentBorderClass: 'border-[#D9AA00]/40 dark:border-[#F5C400]/30',
    accentBgClass: 'bg-[#F5C400]/[0.08] dark:bg-[#F5C400]/[0.08]',
    buttonClass:
      'bg-[#F5C400] hover:bg-[#E0B300] text-[#141720] border-[#D9AA00]',
  },
};

export function getPaymentMethodMeta(method: PaymentChannelMethod) {
  return METHOD_META[method];
}

interface PaymentMethodIconProps {
  method: PaymentChannelMethod;
  sizeClass?: string;
  className?: string;
}

export const PaymentMethodIcon: React.FC<PaymentMethodIconProps> = ({
  method,
  sizeClass = 'h-5 w-5',
  className = '',
}) => {
  const meta = METHOD_META[method];
  return (
    <img
      src={meta.iconSrc}
      alt={meta.iconAlt}
      className={`${sizeClass} shrink-0 rounded-[5px] ring-1 ring-black/10 ${meta.iconImgClass} ${className}`}
      loading="lazy"
      decoding="async"
    />
  );
};

interface PaymentMethodBadgeProps {
  method: PaymentChannelMethod;
  full?: boolean;
  className?: string;
}

export const PaymentMethodBadge: React.FC<PaymentMethodBadgeProps> = ({
  method,
  full = false,
  className = '',
}) => {
  const meta = METHOD_META[method];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border pl-1.5 pr-2 py-0.5 text-[11px] font-bold tracking-tight whitespace-nowrap ${meta.badgeClass} ${className}`}
    >
      <PaymentMethodIcon method={method} sizeClass="h-5 w-5" />
      <span>{full ? meta.fullLabel : meta.shortLabel}</span>
    </span>
  );
};

interface PaymentChannelsInlineRowProps {
  kpayEnabled?: boolean;
  waveEnabled?: boolean;
  full?: boolean;
  label?: string;
  className?: string;
}

export const PaymentChannelsInlineRow: React.FC<PaymentChannelsInlineRowProps> = ({
  kpayEnabled = true,
  waveEnabled = true,
  full = false,
  label,
  className = '',
}) => {
  if (!kpayEnabled && !waveEnabled) return null;

  const items: Array<{
    key: string;
    node: React.ReactNode;
  }> = [];

  if (kpayEnabled) {
    items.push({
      key: 'kpay',
      node: (
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-8 w-8 rounded-lg bg-white ring-1 ring-[#E5E3DC] dark:ring-white/15 shadow-[0_1px_2px_rgba(20,23,32,0.06)] flex items-center justify-center shrink-0 overflow-hidden p-0.5">
            <img
              src={PAYMENT_METHOD_ICON_SRC.kpay}
              alt="KBZPay"
              className="h-full w-full object-contain rounded-[5px]"
              loading="lazy"
              decoding="async"
            />
          </div>
          <div className="leading-tight min-w-0">
            <div className="text-[12.5px] font-bold tracking-tight text-[#141720] dark:text-[#F5F3EE] whitespace-nowrap">
              {full ? 'KBZPay' : 'KPay'}
            </div>
            {full && (
              <div className="text-[10.5px] font-medium text-[#646873] dark:text-[#9499A6] whitespace-nowrap">
                KPay
              </div>
            )}
          </div>
        </div>
      ),
    });
  }

  if (waveEnabled) {
    items.push({
      key: 'wave',
      node: (
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-8 w-8 rounded-lg bg-[#FDE910] ring-1 ring-[#D9AA00]/45 shadow-[0_1px_2px_rgba(20,23,32,0.08)] flex items-center justify-center shrink-0 overflow-hidden">
            <img
              src={PAYMENT_METHOD_ICON_SRC.wave}
              alt="Wave Money"
              className="h-full w-full object-cover"
              loading="lazy"
              decoding="async"
            />
          </div>
          <div className="leading-tight min-w-0">
            <div className="text-[12.5px] font-bold tracking-tight text-[#141720] dark:text-[#F5F3EE] whitespace-nowrap">
              {full ? 'Wave Money' : 'Wave'}
            </div>
            {full && (
              <div className="text-[10.5px] font-medium text-[#646873] dark:text-[#9499A6] whitespace-nowrap">
                WavePay
              </div>
            )}
          </div>
        </div>
      ),
    });
  }

  if (label) {
    items.push({
      key: 'channel',
      node: (
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-8 w-8 rounded-lg bg-amber-500/12 dark:bg-amber-400/15 ring-1 ring-amber-500/25 dark:ring-amber-400/25 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
            <MessageCircle className="h-4 w-4" />
          </div>
          <div className="leading-tight min-w-0">
            <div className="text-[12.5px] font-bold tracking-tight text-[#141720] dark:text-[#F5F3EE] whitespace-nowrap">
              {label}
            </div>
            <div className="text-[10.5px] font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
              Verified Channel
            </div>
          </div>
        </div>
      ),
    });
  }

  return (
    <div
      className={`inline-flex max-w-full flex-wrap items-center gap-x-4 gap-y-2.5 rounded-xl bg-[#FAF9F6] dark:bg-[#181C24] border border-[#E5E3DC] dark:border-white/[0.08] px-3.5 py-2.5 ${className}`}
    >
      {items.map((item, idx) => (
        <React.Fragment key={item.key}>
          {idx > 0 && (
            <span
              aria-hidden="true"
              className="hidden sm:block h-7 w-px bg-[#E5E3DC] dark:bg-white/[0.1] shrink-0"
            />
          )}
          {item.node}
        </React.Fragment>
      ))}
    </div>
  );
};

interface PaymentAccountCardProps {
  method: PaymentChannelMethod;
  config: PaymentChannelConfig;
  lang?: PaymentCopyLang;
  compact?: boolean;
}

const CARD_COPY: Record<
  PaymentCopyLang,
  {
    accountName: string;
    phone: string;
    copy: string;
    copied: string;
    confirmInChat: string;
  }
> = {
  my: {
    accountName: 'အကောင့်အမည်',
    phone: 'ဖုန်းနံပါတ်',
    copy: 'ကူးယူရန်',
    copied: 'ကူးယူပြီး',
    confirmInChat:
      'ငွေမလွှဲမီ Admin Support Chat တွင် တရားဝင်အတည်ပြုပြီးသား အကောင့်နံပါတ်ကို တောင်းယူအတည်ပြုပါ။',
  },
  en: {
    accountName: 'Account Name',
    phone: 'Phone Number',
    copy: 'Copy',
    copied: 'Copied',
    confirmInChat:
      'Ask Admin in Support Chat for our official verified account before transferring.',
  },
  th: {
    accountName: 'ชื่อบัญชี',
    phone: 'เบอร์โทรศัพท์',
    copy: 'คัดลอก',
    copied: 'คัดลอกแล้ว',
    confirmInChat:
      'กรุณาสอบถามแอดมินในแชทซัพพอร์ตเพื่อรับเลขบัญชีทางการที่ยืนยันแล้วก่อนโอนเงิน',
  },
};

export const PaymentAccountCard: React.FC<PaymentAccountCardProps> = ({
  method,
  config,
  lang = 'en',
  compact = false,
}) => {
  const [copied, setCopied] = useState(false);
  const meta = METHOD_META[method];
  const copy = CARD_COPY[lang];
  const phone = config.phoneNumber.trim();
  const accountName = config.accountName.trim();
  const note = config.note.trim();
  const hasDetails = Boolean(phone || accountName);
  const isMy = lang === 'my';

  const handleCopy = async () => {
    if (!phone) return;
    try {
      await navigator.clipboard.writeText(phone);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted browsers
    }
  };

  return (
    <div
      className={`rounded-xl border ${meta.accentBorderClass} ${meta.accentBgClass} ${
        compact ? 'p-3' : 'p-3.5'
      } transition-colors`}
    >
      <div className="flex items-center justify-between gap-2">
        <PaymentMethodBadge method={method} full />
        {phone && (
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 rounded-lg border border-stone-300/80 dark:border-stone-700 bg-white dark:bg-stone-900 px-2.5 py-1 text-[11px] font-bold text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                <span className="text-emerald-700 dark:text-emerald-300">{copy.copied}</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                <span>{copy.copy}</span>
              </>
            )}
          </button>
        )}
      </div>

      {hasDetails ? (
        <div className="mt-2.5 space-y-1.5">
          {accountName && (
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className={`text-stone-500 dark:text-stone-400 shrink-0 ${isMy ? 'leading-relaxed' : ''}`}>
                {copy.accountName}
              </span>
              <span className="font-bold text-stone-900 dark:text-stone-100 text-right break-words">
                {accountName}
              </span>
            </div>
          )}
          {phone && (
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className={`text-stone-500 dark:text-stone-400 shrink-0 ${isMy ? 'leading-relaxed' : ''}`}>
                {copy.phone}
              </span>
              <span className="font-mono text-[13px] font-bold tracking-wide text-stone-900 dark:text-stone-100 select-all">
                {phone}
              </span>
            </div>
          )}
          {note && (
            <p
              className={`pt-1 text-[11px] text-stone-600 dark:text-stone-300 border-t border-stone-200/70 dark:border-stone-700/60 ${
                isMy ? 'leading-[1.75]' : 'leading-relaxed'
              }`}
            >
              {note}
            </p>
          )}
        </div>
      ) : (
        <div
          className={`mt-2.5 flex items-start gap-2 rounded-lg border border-dashed border-stone-300 dark:border-stone-700 bg-white/70 dark:bg-stone-900/50 p-2.5 text-[11px] text-stone-600 dark:text-stone-300 ${
            isMy ? 'leading-[1.8]' : 'leading-relaxed'
          }`}
        >
          <ShieldCheck className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <span>{copy.confirmInChat}</span>
        </div>
      )}
    </div>
  );
};

export function hasAnyPaymentChannelAccount(plans?: PlatformPlansConfig): boolean {
  const ch = plans?.paymentChannels;
  if (!ch) return false;
  return Boolean(
    (ch.kpay.enabled && (ch.kpay.phoneNumber.trim() || ch.kpay.accountName.trim())) ||
      (ch.wave.enabled && (ch.wave.phoneNumber.trim() || ch.wave.accountName.trim())),
  );
}

export function formatPaymentDetailsMessage(plans: PlatformPlansConfig): string {
  const ch = plans.paymentChannels;
  const pro = plans.pro;
  const priceParts: string[] = [
    `Monthly: ${pro.monthlyPriceMmk.toLocaleString('en-US')} Ks`,
  ];
  if (pro.yearlyPriceMmk > 0) {
    priceParts.push(`Yearly: ${pro.yearlyPriceMmk.toLocaleString('en-US')} Ks`);
  }
  if (pro.lifetimePriceMmk > 0) {
    priceParts.push(`Lifetime: ${pro.lifetimePriceMmk.toLocaleString('en-US')} Ks`);
  }
  const lines: string[] = [
    `${pro.name} — Official Payment Info (KBZPay / Wave Money)`,
    priceParts.join(' | '),
    '',
  ];

  const pushChannel = (label: string, cfg?: PaymentChannelConfig) => {
    if (!cfg?.enabled) return;
    lines.push(`• ${label}`);
    if (cfg.accountName.trim()) lines.push(`  Account Name: ${cfg.accountName.trim()}`);
    if (cfg.phoneNumber.trim()) lines.push(`  Phone Number: ${cfg.phoneNumber.trim()}`);
    if (!cfg.accountName.trim() && !cfg.phoneNumber.trim()) {
      lines.push('  (Reply with official verified account name & number before customer transfers)');
    }
    if (cfg.note.trim()) lines.push(`  Note: ${cfg.note.trim()}`);
    lines.push('');
  };

  pushChannel('KBZPay (KPay)', ch?.kpay);
  pushChannel('Wave Money (WavePay)', ch?.wave);

  lines.push('After transferring, please send your payment screenshot here showing:');
  lines.push('1) Amount  2) Date & Time  3) Transaction ID');
  if (ch?.verificationSlaNote?.trim()) {
    lines.push(`Verification: ${ch.verificationSlaNote.trim()}`);
  }
  if (ch?.supportHoursNote?.trim()) {
    lines.push(`Support Hours: ${ch.supportHoursNote.trim()}`);
  }
  return lines.join('\n');
}

export const PaymentPhoneHintIcon = Smartphone;
