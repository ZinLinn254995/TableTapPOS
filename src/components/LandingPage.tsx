import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BellRing,
  Building2,
  Check,
  ChevronDown,
  FileText,
  Globe,
  LogIn,
  QrCode,
  ShieldCheck,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import {
  DEFAULT_PLATFORM_PLANS,
  GENERATED_ASSETS,
  type PlanConfig,
  type PlatformPlansConfig,
  type ThemeMode,
} from '../types';
import {
  markPendingPreAuthPolicyAgreement,
  subscribeToPlatformPlans,
} from '../services/firestoreService';
import { t } from '../i18n';
import {
  LANDING_COPY,
  LANDING_LANGUAGES,
  POLICY_ORDER,
  getInitialLandingLang,
  saveLandingLang,
  type LandingLang,
  type PolicyId,
} from '../landingI18n';
import { BottomSheet } from './BottomSheet';
import { PWAInstallButton } from './PWAInstallButton';
import { ThemeSelector } from './ThemeSelector';

interface LandingPageProps {
  themeMode: ThemeMode;
  onChangeTheme: (mode: ThemeMode) => void;
  signingIn: boolean;
  authError: string | null;
  onSignIn: () => void;
}

function DishImage({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex items-center justify-center bg-[#ECEAE3] dark:bg-[#1B1F29] text-[#646873] dark:text-[#9499A6] ${className ?? ''}`}
      >
        <UtensilsCrossed className="w-6 h-6 opacity-50" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function LandingPage({
  themeMode,
  onChangeTheme,
  signingIn,
  authError,
  onSignIn,
}: LandingPageProps) {
  const [lang, setLang] = useState<LandingLang>(() => getInitialLandingLang());
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [activePolicyId, setActivePolicyId] = useState<PolicyId | null>(null);
  const [agreementOpen, setAgreementOpen] = useState(false);
  const [agreementChecked, setAgreementChecked] = useState(false);
  const [agreementPreviewPolicyId, setAgreementPreviewPolicyId] = useState<PolicyId | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [platformPlans, setPlatformPlans] = useState<PlatformPlansConfig>(
    DEFAULT_PLATFORM_PLANS
  );

  const copy = LANDING_COPY[lang];

  useEffect(() => {
    let active = true;
    const unsub = subscribeToPlatformPlans((plans) => {
      if (active) {
        setPlatformPlans(plans);
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = copy.htmlLang;
    document.title = copy.seo.title;

    const updateMeta = (selector: string, content: string) => {
      const el = document.querySelector(selector);
      if (el) {
        el.setAttribute('content', content);
      }
    };

    updateMeta('meta[name="description"]', copy.seo.description);
    updateMeta('meta[property="og:title"]', copy.seo.title);
    updateMeta('meta[property="og:description"]', copy.seo.description);
    updateMeta('meta[property="og:locale"]', copy.ogLocale);
    updateMeta('meta[name="twitter:title"]', copy.seo.title);
    updateMeta('meta[name="twitter:description"]', copy.seo.description);
  }, [copy]);

  function handleSelectLang(nextLang: LandingLang) {
    setLang(nextLang);
    saveLandingLang(nextLang);
  }

  function handleOpenAgreementGate() {
    if (signingIn) return;
    setAgreementChecked(false);
    setAgreementPreviewPolicyId(null);
    setAgreementOpen(true);
  }

  function handleAgreeAndContinueSignIn() {
    if (!agreementChecked || signingIn) return;
    markPendingPreAuthPolicyAgreement();
    setAgreementOpen(false);
    onSignIn();
  }

  function handleDirectReturningSignIn() {
    if (signingIn) return;
    setAgreementOpen(false);
    onSignIn();
  }

  const freePlan = platformPlans.free;
  const proPlan = platformPlans.pro;
  const formatKs = (n: number) => `${n.toLocaleString('en-US')} Ks`;

  function resolvePlanDisplayName(
    plan: PlanConfig,
    defaultPlan: PlanConfig,
    localizedFallback: string
  ): string {
    return plan.name.trim() !== defaultPlan.name ? plan.name : localizedFallback;
  }

  function resolvePlanTagline(
    plan: PlanConfig,
    defaultPlan: PlanConfig,
    localizedFallback: string
  ): string {
    return plan.tagline.trim() !== defaultPlan.tagline ? plan.tagline : localizedFallback;
  }

  function buildPlanBullets(plan: PlanConfig): Array<{ label: string; enabled: boolean }> {
    return [
      {
        label: copy.pricing.formatShops(plan.maxShops),
        enabled: plan.maxShops !== 0,
      },
      {
        label: copy.pricing.formatTables(plan.maxTablesPerShop),
        enabled: plan.maxTablesPerShop !== 0,
      },
      {
        label: copy.pricing.formatDishes(plan.maxMenuItemsPerShop),
        enabled: plan.maxMenuItemsPerShop !== 0,
      },
      {
        label: copy.pricing.formatGallery(
          plan.maxGalleryPhotos,
          plan.features.allowCustomGalleryUpload
        ),
        enabled: plan.features.allowCustomGalleryUpload,
      },
      {
        label: copy.pricing.featureServiceCalls,
        enabled: plan.features.allowLiveServiceCalls,
      },
      {
        label: copy.pricing.featureQrDownload,
        enabled: plan.features.allowQrPosterDownload,
      },
      {
        label: copy.pricing.featureWhiteLabel,
        enabled: plan.features.hidePoweredByBadge,
      },
    ];
  }

  const freeBullets = buildPlanBullets(freePlan);
  const proBullets = buildPlanBullets(proPlan);

  const h1Typo =
    lang === 'my'
      ? 'leading-[1.72] tracking-normal'
      : lang === 'th'
        ? 'leading-[1.42] tracking-normal'
        : 'leading-[1.15] tracking-tight';

  const h2Typo =
    lang === 'my'
      ? 'leading-[1.62] tracking-normal'
      : lang === 'th'
        ? 'leading-[1.42] tracking-normal'
        : 'leading-[1.28] tracking-tight';

  const h3Typo =
    lang === 'my'
      ? 'leading-[1.6] tracking-normal'
      : lang === 'th'
        ? 'leading-[1.45] tracking-normal'
        : 'leading-[1.35]';

  return (
    <div
      id="top"
      className="min-h-[100dvh] bg-[#F5F4F0] dark:bg-[#0B0D11] text-[#141720] dark:text-[#F5F3EE] pt-safe pb-safe"
    >
      {/* Strict 3-Zone Top Bar: Brand Left · Nav Center · Single CTA Right */}
      <header className="sticky top-0 z-40 border-b border-[#E5E3DC] dark:border-white/[0.08] bg-[#F5F4F0]/90 dark:bg-[#0B0D11]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="flex items-center gap-2.5 shrink-0 focus:outline-none"
          >
            <img
              src="/icon.svg?v=3"
              alt={t.brand}
              className="w-8 h-8 rounded-xl shadow-xs shrink-0"
            />
            <span className="font-display text-[15px] font-extrabold tracking-tight whitespace-nowrap text-[#141720] dark:text-[#F5F3EE]">
              {t.brand}
            </span>
          </a>

          <nav
            aria-label="Primary"
            className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#565A66] dark:text-[#A3A8B5]"
          >
            <a
              href="#capabilities"
              className="hover:text-[#141720] dark:hover:text-[#F5F3EE] transition-colors whitespace-nowrap shrink-0"
            >
              {copy.nav.capabilities}
            </a>
            <a
              href="#workflow"
              className="hover:text-[#141720] dark:hover:text-[#F5F3EE] transition-colors whitespace-nowrap shrink-0"
            >
              {copy.nav.workflow}
            </a>
            <a
              href="#pricing"
              className="hover:text-[#141720] dark:hover:text-[#F5F3EE] transition-colors whitespace-nowrap shrink-0"
            >
              {copy.nav.pricing}
            </a>
            <a
              href="#about"
              className="hover:text-[#141720] dark:hover:text-[#F5F3EE] transition-colors whitespace-nowrap shrink-0"
            >
              {copy.nav.about}
            </a>
          </nav>

          <button
            type="button"
            disabled={signingIn}
            onClick={handleOpenAgreementGate}
            className="min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] disabled:opacity-60 rounded-xl transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
          >
            <LogIn className="w-4 h-4 shrink-0" />
            <span>{signingIn ? copy.nav.signingIn : copy.nav.signIn}</span>
          </button>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-6 pb-16 sm:pt-8 sm:pb-20">
          {/* Language Switcher (Myanmar · English · Thai) + Theme Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-8 sm:pb-10">
            <div
              role="group"
              aria-label="Language selection"
              className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08]"
            >
              <span className="pl-2 pr-1 text-[#646873] dark:text-[#9499A6]" aria-hidden="true">
                <Globe className="w-3.5 h-3.5" />
              </span>
              {LANDING_LANGUAGES.map((item) => {
                const active = item.code === lang;
                return (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => handleSelectLang(item.code)}
                    aria-pressed={active}
                    className={`min-h-[34px] px-3 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] shadow-xs border border-[#E5E3DC] dark:border-white/[0.1]'
                        : 'text-[#565A66] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <ThemeSelector
              themeMode={themeMode}
              onChangeTheme={onChangeTheme}
              variant="compact"
            />
          </div>

          {/* Hero Split: Single Focal Anchor Left + Crisp Showcase Visual Right */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <p className="font-mono text-xs font-medium tracking-wide text-amber-700 dark:text-amber-400 leading-relaxed">
                {copy.hero.eyebrow}
              </p>

              <h1
                className={`font-display font-extrabold text-[#141720] dark:text-[#F5F3EE] text-[clamp(2rem,3.8vw,3.35rem)] ${h1Typo}`}
              >
                {copy.hero.headline}
              </h1>

              <p className="text-[15px] sm:text-base text-[#565A66] dark:text-[#A3A8B5] leading-[1.85] max-w-xl">
                {copy.hero.subheadline}
              </p>

              {authError && (
                <p
                  role="alert"
                  className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 rounded-xl p-3.5 max-w-xl"
                >
                  {authError}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={handleOpenAgreementGate}
                  className="min-h-[48px] inline-flex items-center justify-center gap-2.5 px-6 py-3 text-sm font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] disabled:opacity-60 rounded-xl transition-all cursor-pointer whitespace-nowrap shadow-xs"
                >
                  <LogIn className="w-4 h-4 shrink-0" />
                  <span>{signingIn ? copy.nav.signingIn : copy.hero.primaryCta}</span>
                </button>

                <PWAInstallButton variant="secondary" showFallbackGuide />
              </div>

              <p className="text-xs text-[#646873] dark:text-[#8E94A3] pt-1">
                {copy.hero.secondaryNote}
              </p>
            </div>

            <div className="lg:col-span-6">
              <div className="aspect-[16/10] w-full rounded-2xl overflow-hidden border border-[#E5E3DC] dark:border-white/[0.08] bg-[#ECEAE3] dark:bg-[#13161D] shadow-[0_20px_50px_rgba(20,23,32,0.08)] dark:shadow-none">
                {heroImgFailed ? (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-8 text-[#646873] dark:text-[#9499A6]">
                    <QrCode className="w-12 h-12 text-amber-600 dark:text-amber-400" />
                    <span className="font-display text-base font-bold text-[#141720] dark:text-[#F5F3EE]">
                      {t.brand}
                    </span>
                  </div>
                ) : (
                  <img
                    src={GENERATED_ASSETS.hero}
                    alt={copy.hero.imageAlt}
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
            </div>
          </div>

          {/* Full-Width 4-Column Editorial Summary Strip */}
          <div className="mt-14 pt-8 border-t border-[#E5E3DC] dark:border-white/[0.08] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-0 lg:divide-x divide-[#E5E3DC] dark:divide-white/[0.08]">
            {copy.hero.summaryStrip.map((item) => (
              <div key={item.label} className="lg:px-6 first:lg:pl-0 last:lg:pr-0">
                <div className="font-mono text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400 mb-1">
                  {item.value}
                </div>
                <div className="text-sm font-bold text-[#141720] dark:text-[#F5F3EE] mb-1">
                  {item.label}
                </div>
                <p className="text-xs text-[#646873] dark:text-[#9499A6] leading-relaxed">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Capabilities Asymmetric Bento Grid */}
        <section
          id="capabilities"
          className="border-t border-[#E5E3DC] dark:border-white/[0.08] py-16 sm:py-20"
        >
          <div className="max-w-7xl mx-auto px-5 sm:px-8">
            <div className="max-w-2xl mb-12">
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-amber-700 dark:text-amber-400 mb-2">
                {copy.capabilities.sectionLabel}
              </p>
              <h2 className={`font-display text-2xl sm:text-3xl font-extrabold text-[#141720] dark:text-[#F5F3EE] mb-3 ${h2Typo}`}>
                {copy.capabilities.heading}
              </h2>
              <p className="text-sm sm:text-base text-[#565A66] dark:text-[#A3A8B5] leading-relaxed">
                {copy.capabilities.lead}
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* 01 - Wide Card with Culinary Menu Imagery */}
              <article className="lg:col-span-7 bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
                <div>
                  <div className="font-mono text-xs font-semibold text-amber-700 dark:text-amber-400 mb-2">
                    {copy.capabilities.items[0].num}
                  </div>
                  <h3 className={`font-display text-lg sm:text-xl font-bold text-[#141720] dark:text-[#F5F3EE] mb-2.5 ${h3Typo}`}>
                    {copy.capabilities.items[0].title}
                  </h3>
                  <p className="text-sm text-[#565A66] dark:text-[#A3A8B5] leading-[1.8] mb-3">
                    {copy.capabilities.items[0].description}
                  </p>
                  <p className="font-mono text-xs text-[#646873] dark:text-[#8E94A3]">
                    {copy.capabilities.items[0].meta}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="aspect-[16/10] rounded-xl overflow-hidden border border-[#E5E3DC] dark:border-white/[0.06]">
                    <DishImage
                      src={GENERATED_ASSETS.mohinga}
                      alt="Mohinga digital menu item"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="aspect-[16/10] rounded-xl overflow-hidden border border-[#E5E3DC] dark:border-white/[0.06]">
                    <DishImage
                      src={GENERATED_ASSETS.teaLeafSalad}
                      alt="Tea leaf salad digital menu item"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              </article>

              {/* 02 - Real-Time Kitchen Board */}
              <article className="lg:col-span-5 bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
                <div>
                  <div className="font-mono text-xs font-semibold text-amber-700 dark:text-amber-400 mb-2">
                    {copy.capabilities.items[1].num}
                  </div>
                  <h3 className={`font-display text-lg sm:text-xl font-bold text-[#141720] dark:text-[#F5F3EE] mb-2.5 ${h3Typo}`}>
                    {copy.capabilities.items[1].title}
                  </h3>
                  <p className="text-sm text-[#565A66] dark:text-[#A3A8B5] leading-[1.8] mb-3">
                    {copy.capabilities.items[1].description}
                  </p>
                  <p className="font-mono text-xs text-[#646873] dark:text-[#8E94A3]">
                    {copy.capabilities.items[1].meta}
                  </p>
                </div>

                <div className="pt-4 border-t border-[#E5E3DC] dark:border-white/[0.06] font-mono text-xs text-[#4A4E59] dark:text-[#C8CCD6] flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                  <span className="text-amber-700 dark:text-amber-400 font-semibold">Pending</span>
                  <span aria-hidden="true">·</span>
                  <span>Preparing</span>
                  <span aria-hidden="true">·</span>
                  <span>Ready</span>
                  <span aria-hidden="true">·</span>
                  <span>Served</span>
                  <span aria-hidden="true">·</span>
                  <span>Paid</span>
                </div>
              </article>

              {/* 03 - Service Calls & Printable Table QR */}
              <article className="lg:col-span-5 bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
                <div>
                  <div className="flex items-center justify-between gap-3 mb-2">
                    <span className="font-mono text-xs font-semibold text-amber-700 dark:text-amber-400">
                      {copy.capabilities.items[2].num}
                    </span>
                    <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
                      <BellRing className="w-4 h-4" />
                      <QrCode className="w-4 h-4" />
                    </div>
                  </div>
                  <h3 className={`font-display text-lg sm:text-xl font-bold text-[#141720] dark:text-[#F5F3EE] mb-2.5 ${h3Typo}`}>
                    {copy.capabilities.items[2].title}
                  </h3>
                  <p className="text-sm text-[#565A66] dark:text-[#A3A8B5] leading-[1.8]">
                    {copy.capabilities.items[2].description}
                  </p>
                </div>

                <p className="pt-4 border-t border-[#E5E3DC] dark:border-white/[0.06] font-mono text-xs text-[#646873] dark:text-[#8E94A3]">
                  {copy.capabilities.items[2].meta}
                </p>
              </article>

              {/* 04 - Multi-Branch & Custom Photo Gallery */}
              <article className="lg:col-span-7 bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
                <div>
                  <div className="flex items-center justify-between gap-3 mb-2">
                    <span className="font-mono text-xs font-semibold text-amber-700 dark:text-amber-400">
                      {copy.capabilities.items[3].num}
                    </span>
                    <Building2 className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  </div>
                  <h3 className={`font-display text-lg sm:text-xl font-bold text-[#141720] dark:text-[#F5F3EE] mb-2.5 ${h3Typo}`}>
                    {copy.capabilities.items[3].title}
                  </h3>
                  <p className="text-sm text-[#565A66] dark:text-[#A3A8B5] leading-[1.8] mb-3">
                    {copy.capabilities.items[3].description}
                  </p>
                  <p className="font-mono text-xs text-[#646873] dark:text-[#8E94A3]">
                    {copy.capabilities.items[3].meta}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="aspect-[16/10] rounded-xl overflow-hidden border border-[#E5E3DC] dark:border-white/[0.06]">
                    <DishImage
                      src={GENERATED_ASSETS.shanNoodles}
                      alt="Shan noodles menu item"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="aspect-[16/10] rounded-xl overflow-hidden border border-[#E5E3DC] dark:border-white/[0.06]">
                    <DishImage
                      src={GENERATED_ASSETS.icedBurmeseTea}
                      alt="Iced Burmese tea menu item"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* 3-Step Workflow */}
        <section
          id="workflow"
          className="border-t border-[#E5E3DC] dark:border-white/[0.08] py-16 sm:py-20"
        >
          <div className="max-w-7xl mx-auto px-5 sm:px-8">
            <div className="max-w-2xl mb-12">
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-amber-700 dark:text-amber-400 mb-2">
                {copy.workflow.sectionLabel}
              </p>
              <h2 className={`font-display text-2xl sm:text-3xl font-extrabold text-[#141720] dark:text-[#F5F3EE] ${h2Typo}`}>
                {copy.workflow.heading}
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {copy.workflow.steps.map((step) => (
                <div
                  key={step.stepNum}
                  className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-6 sm:p-7"
                >
                  <div className="w-9 h-9 rounded-xl bg-amber-500/15 dark:bg-amber-400/15 text-amber-700 dark:text-amber-400 font-mono text-sm font-bold flex items-center justify-center mb-5 tabular-nums">
                    {step.stepNum}
                  </div>
                  <h3 className={`font-display text-base sm:text-lg font-bold text-[#141720] dark:text-[#F5F3EE] mb-2 ${h3Typo}`}>
                    {step.title}
                  </h3>
                  <p className="text-sm text-[#565A66] dark:text-[#A3A8B5] leading-[1.8]">
                    {step.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing Section (Live-synced with Admin Dashboard Plan Settings) */}
        <section
          id="pricing"
          className="border-t border-[#E5E3DC] dark:border-white/[0.08] py-16 sm:py-20"
        >
          <div className="max-w-7xl mx-auto px-5 sm:px-8">
            <div className="max-w-2xl mx-auto text-center mb-12">
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-amber-700 dark:text-amber-400 mb-2">
                {copy.pricing.sectionLabel}
              </p>
              <h2 className={`font-display text-2xl sm:text-3xl font-extrabold text-[#141720] dark:text-[#F5F3EE] mb-3 ${h2Typo}`}>
                {copy.pricing.heading}
              </h2>
              <p className="text-sm sm:text-base text-[#565A66] dark:text-[#A3A8B5] leading-relaxed">
                {copy.pricing.lead}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto items-stretch">
              {/* Free Plan */}
              <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-7 sm:p-8 flex flex-col justify-between">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#141720] dark:text-[#F5F3EE] mb-1">
                    {resolvePlanDisplayName(
                      freePlan,
                      DEFAULT_PLATFORM_PLANS.free,
                      copy.pricing.freeName
                    )}
                  </h3>
                  <p className="text-xs text-[#646873] dark:text-[#9499A6] mb-6 leading-relaxed">
                    {resolvePlanTagline(
                      freePlan,
                      DEFAULT_PLATFORM_PLANS.free,
                      copy.pricing.freeTagline
                    )}
                  </p>

                  <div className="mb-6 pb-6 border-b border-[#E5E3DC] dark:border-white/[0.08]">
                    <div className="flex items-baseline gap-2">
                      <span className="font-display text-3xl font-extrabold tabular-nums text-[#141720] dark:text-[#F5F3EE]">
                        {freePlan.monthlyPriceMmk === 0
                          ? formatKs(0)
                          : formatKs(freePlan.monthlyPriceMmk)}
                      </span>
                      <span className="text-xs text-[#646873] dark:text-[#9499A6]">
                        {copy.pricing.perMonth}
                      </span>
                    </div>
                    {freePlan.yearlyPriceMmk > 0 && (
                      <p className="text-xs font-mono text-amber-700 dark:text-amber-400 mt-1.5 tabular-nums">
                        {copy.pricing.formatYearly(formatKs(freePlan.yearlyPriceMmk))}
                      </p>
                    )}
                    {freePlan.lifetimePriceMmk > 0 && (
                      <p className="text-xs font-mono text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
                        {copy.pricing.formatLifetime(formatKs(freePlan.lifetimePriceMmk))}
                      </p>
                    )}
                  </div>

                  <ul className="space-y-3 text-sm mb-8">
                    {freeBullets.map((feat) => (
                      <li
                        key={feat.label}
                        className={`flex items-start gap-2.5 ${
                          feat.enabled
                            ? 'text-[#4A4E59] dark:text-[#C8CCD6]'
                            : 'text-[#8C909B] dark:text-[#686E7D] line-through'
                        }`}
                      >
                        <Check
                          className={`w-4 h-4 shrink-0 mt-1 ${
                            feat.enabled
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'opacity-40'
                          }`}
                        />
                        <span>{feat.label}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={signingIn}
                  onClick={handleOpenAgreementGate}
                  className="w-full min-h-[46px] py-3 px-4 text-sm font-bold text-[#141720] dark:text-[#F5F3EE] bg-[#ECEAE3] dark:bg-[#1B1F29] hover:bg-[#E2DFD5] dark:hover:bg-[#232836] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl transition-colors cursor-pointer"
                >
                  {copy.pricing.freeCta}
                </button>
              </div>

              {/* Pro Plan */}
              <div className="bg-white dark:bg-[#13161D] border border-amber-500/60 dark:border-amber-400/45 rounded-2xl p-7 sm:p-8 flex flex-col justify-between shadow-[0_12px_32px_rgba(245,158,11,0.08)] dark:shadow-none">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#141720] dark:text-[#F5F3EE] mb-1">
                    {resolvePlanDisplayName(
                      proPlan,
                      DEFAULT_PLATFORM_PLANS.pro,
                      copy.pricing.proName
                    )}
                  </h3>
                  <p className="text-xs text-[#646873] dark:text-[#9499A6] mb-6 leading-relaxed">
                    {resolvePlanTagline(
                      proPlan,
                      DEFAULT_PLATFORM_PLANS.pro,
                      copy.pricing.proTagline
                    )}
                  </p>

                  <div className="mb-6 pb-6 border-b border-[#E5E3DC] dark:border-white/[0.08]">
                    <div className="flex items-baseline gap-2">
                      <span className="font-display text-3xl font-extrabold tabular-nums text-[#141720] dark:text-[#F5F3EE]">
                        {formatKs(proPlan.monthlyPriceMmk)}
                      </span>
                      <span className="text-xs text-[#646873] dark:text-[#9499A6]">
                        {copy.pricing.perMonth}
                      </span>
                    </div>
                    {proPlan.yearlyPriceMmk > 0 && (
                      <p className="text-xs font-mono text-amber-700 dark:text-amber-400 mt-1.5 tabular-nums">
                        {copy.pricing.formatYearly(formatKs(proPlan.yearlyPriceMmk))}
                      </p>
                    )}
                    {proPlan.lifetimePriceMmk > 0 && (
                      <p className="text-xs font-mono text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
                        {copy.pricing.formatLifetime(formatKs(proPlan.lifetimePriceMmk))}
                      </p>
                    )}
                  </div>

                  <ul className="space-y-3 text-sm mb-8">
                    {proBullets.map((feat) => (
                      <li
                        key={feat.label}
                        className={`flex items-start gap-2.5 ${
                          feat.enabled
                            ? 'text-[#4A4E59] dark:text-[#C8CCD6]'
                            : 'text-[#8C909B] dark:text-[#686E7D] line-through'
                        }`}
                      >
                        <Check
                          className={`w-4 h-4 shrink-0 mt-1 ${
                            feat.enabled
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'opacity-40'
                          }`}
                        />
                        <span>{feat.label}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={signingIn}
                  onClick={handleOpenAgreementGate}
                  className="w-full min-h-[46px] py-3 px-4 text-sm font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] disabled:opacity-60 rounded-xl transition-all cursor-pointer shadow-xs"
                >
                  {copy.pricing.proCta}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Commercial Operations, Legal Policies & Interactive FAQ */}
        <section
          id="about"
          className="border-t border-[#E5E3DC] dark:border-white/[0.08] py-16 sm:py-20"
        >
          <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-16">
            {/* Simple Way Technology Company Limited — Commercial Operations */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
              <div className="lg:col-span-6 space-y-4">
                <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-amber-700 dark:text-amber-400">
                  {copy.company.sectionLabel}
                </p>
                <h2 className={`font-display text-2xl sm:text-3xl font-extrabold text-[#141720] dark:text-[#F5F3EE] ${h2Typo}`}>
                  {copy.company.heading}
                </h2>
                <p className="text-base font-semibold text-[#141720] dark:text-[#F5F3EE] leading-[1.75]">
                  {copy.company.storyLead}
                </p>
                <p className="text-sm text-[#565A66] dark:text-[#A3A8B5] leading-[1.85]">
                  {copy.company.storyBody}
                </p>
              </div>

              <div className="lg:col-span-6 bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-6 sm:p-8">
                <div className="flex items-center gap-3 pb-5 mb-5 border-b border-[#E5E3DC] dark:border-white/[0.08]">
                  <div className="w-11 h-11 rounded-xl bg-amber-500/15 dark:bg-amber-400/15 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-display text-base font-bold text-[#141720] dark:text-[#F5F3EE]">
                      {copy.company.companyName}
                    </div>
                    <div className="text-xs text-[#646873] dark:text-[#9499A6]">
                      {copy.company.subtitle}
                    </div>
                  </div>
                </div>

                <dl className="divide-y divide-[#E5E3DC] dark:divide-white/[0.06]">
                  {copy.company.facts.map((fact) => (
                    <div
                      key={fact.label}
                      className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4"
                    >
                      <dt className="text-xs font-medium text-[#646873] dark:text-[#8E94A3]">
                        {fact.label}
                      </dt>
                      <dd className="text-sm font-semibold text-[#141720] dark:text-[#F5F3EE]">
                        {fact.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>

            {/* Legal & Commercial Policies Directory */}
            <div id="policies" className="pt-12 border-t border-[#E5E3DC] dark:border-white/[0.08]">
              <div className="max-w-2xl mb-8">
                <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-amber-700 dark:text-amber-400 mb-2">
                  {copy.policiesSection.sectionLabel}
                </p>
                <h2 className={`font-display text-2xl sm:text-3xl font-extrabold text-[#141720] dark:text-[#F5F3EE] mb-3 ${h2Typo}`}>
                  {copy.policiesSection.heading}
                </h2>
                <p className="text-sm sm:text-base text-[#565A66] dark:text-[#A3A8B5] leading-relaxed">
                  {copy.policiesSection.lead}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {POLICY_ORDER.map((policyId) => {
                  const policy = copy.policiesSection.documents[policyId];
                  return (
                    <button
                      key={policy.id}
                      type="button"
                      onClick={() => setActivePolicyId(policy.id)}
                      className="text-left bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/50 dark:hover:border-amber-400/45 rounded-2xl p-5 flex flex-col justify-between gap-4 transition-colors cursor-pointer group"
                    >
                      <div>
                        <div className="w-9 h-9 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] text-amber-600 dark:text-amber-400 flex items-center justify-center mb-4">
                          <FileText className="w-4 h-4" />
                        </div>
                        <h3 className={`font-display text-sm sm:text-base font-bold text-[#141720] dark:text-[#F5F3EE] group-hover:text-amber-700 dark:group-hover:text-amber-400 transition-colors mb-2 ${h3Typo}`}>
                          {policy.title}
                        </h3>
                        <p className="text-xs text-[#646873] dark:text-[#9499A6] leading-relaxed">
                          {policy.shortSummary}
                        </p>
                      </div>
                      <span className="font-mono text-xs font-semibold text-amber-700 dark:text-amber-400">
                        {copy.policiesSection.readAction} →
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* FAQ Accordion */}
            <div id="faq" className="pt-12 border-t border-[#E5E3DC] dark:border-white/[0.08]">
              <div className="max-w-2xl mb-8">
                <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-amber-700 dark:text-amber-400 mb-2">
                  {copy.faq.sectionLabel}
                </p>
                <h2 className={`font-display text-2xl sm:text-3xl font-extrabold text-[#141720] dark:text-[#F5F3EE] ${h2Typo}`}>
                  {copy.faq.heading}
                </h2>
              </div>

              <div className="divide-y divide-[#E5E3DC] dark:divide-white/[0.08] border-y border-[#E5E3DC] dark:border-white/[0.08]">
                {copy.faq.items.map((item, idx) => {
                  const isOpen = openFaqIndex === idx;
                  return (
                    <div key={item.question}>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                        className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer group"
                      >
                        <span className="font-display text-sm sm:text-base font-bold text-[#141720] dark:text-[#F5F3EE] group-hover:text-amber-700 dark:group-hover:text-amber-400 transition-colors leading-[1.6]">
                          {item.question}
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 shrink-0 text-[#646873] dark:text-[#9499A6] transition-transform duration-200 ${
                            isOpen ? 'rotate-180 text-amber-600 dark:text-amber-400' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <p className="pb-5 text-sm text-[#565A66] dark:text-[#A3A8B5] leading-[1.85] max-w-3xl">
                          {item.answer}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Editorial Footer with Policy Links */}
      <footer className="border-t border-[#E5E3DC] dark:border-white/[0.08] py-10">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 flex flex-col gap-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2.5">
                <img
                  src="/icon.svg?v=3"
                  alt={t.brand}
                  className="w-6 h-6 rounded-lg shrink-0"
                />
                <span className="font-display text-sm font-extrabold text-[#141720] dark:text-[#F5F3EE]">
                  {t.brand}
                </span>
                <span className="text-xs text-[#646873] dark:text-[#8E94A3]">
                  · {copy.footer.attribution}
                </span>
              </div>
              <p className="text-xs text-[#565A66] dark:text-[#9499A6]">
                {copy.footer.commercialRights}
              </p>
              <p className="text-xs text-[#7C808B] dark:text-[#7A808E]">
                {copy.footer.guestHint}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {LANDING_LANGUAGES.map((item) => {
                const active = item.code === lang;
                return (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => handleSelectLang(item.code)}
                    className={`min-h-[32px] px-2.5 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#ECEAE3] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] font-semibold'
                        : 'text-[#646873] dark:text-[#8E94A3] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-5 border-t border-[#E5E3DC] dark:border-white/[0.06] flex flex-wrap items-center gap-x-5 gap-y-2">
            {POLICY_ORDER.map((policyId) => {
              const docItem = copy.policiesSection.documents[policyId];
              return (
                <button
                  key={policyId}
                  type="button"
                  onClick={() => setActivePolicyId(policyId)}
                  className="text-xs font-medium text-[#565A66] dark:text-[#9499A6] hover:text-amber-700 dark:hover:text-amber-400 transition-colors cursor-pointer text-left"
                >
                  {docItem.title}
                </button>
              );
            })}
          </div>
        </div>
      </footer>

      {/* Interactive Trilingual Policy Reader Sheet */}
      <BottomSheet
        open={activePolicyId !== null}
        onClose={() => setActivePolicyId(null)}
        maxWidthClass="sm:max-w-2xl"
        handleStyle="bar"
        ariaLabel={
          activePolicyId ? copy.policiesSection.documents[activePolicyId].title : 'Policy'
        }
      >
        {activePolicyId && (
          <>
            <div
              data-sheet-drag-handle="true"
              className="px-5 py-4 border-b border-[#EFECE6] dark:border-white/[0.08] flex items-start justify-between gap-3 shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
            >
              <div className="min-w-0">
                <p className="font-mono text-[11px] font-semibold text-amber-700 dark:text-amber-400 truncate">
                  {copy.policiesSection.documents[activePolicyId].effectiveLabel}
                </p>
                <h3 className="font-display text-base sm:text-lg font-extrabold text-[#141720] dark:text-[#F5F3EE] mt-0.5 leading-[1.4]">
                  {copy.policiesSection.documents[activePolicyId].title}
                </h3>
              </div>

              <button
                type="button"
                aria-label={copy.policiesSection.closeLabel}
                onClick={() => setActivePolicyId(null)}
                className="w-9 h-9 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29] hover:bg-[#E2DFD5] dark:hover:bg-[#232836] text-[#141720] dark:text-[#F5F3EE] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Policy Switcher Tabs */}
            <div className="px-5 py-2.5 border-b border-[#EFECE6] dark:border-white/[0.06] bg-[#F5F4F0] dark:bg-[#0B0D11]/60 flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
              {POLICY_ORDER.map((id) => {
                const selected = id === activePolicyId;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActivePolicyId(id)}
                    className={`min-h-[34px] px-3 py-1 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      selected
                        ? 'bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] border border-[#E5E3DC] dark:border-white/[0.1] shadow-xs'
                        : 'text-[#646873] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
                    }`}
                  >
                    {copy.policiesSection.documents[id].title}
                  </button>
                );
              })}
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto overscroll-contain space-y-5 flex-1">
              {copy.policiesSection.documents[activePolicyId].clauses.map((clause) => (
                <div key={clause.heading} className="space-y-1.5">
                  <h4 className="font-display text-sm font-bold text-[#141720] dark:text-[#F5F3EE] leading-[1.5]">
                    {clause.heading}
                  </h4>
                  <p className="text-sm text-[#565A66] dark:text-[#A3A8B5] leading-[1.85]">
                    {clause.body}
                  </p>
                </div>
              ))}
            </div>

            <div className="px-5 py-3.5 pb-safe border-t border-[#EFECE6] dark:border-white/[0.08] bg-[#F5F4F0] dark:bg-[#0B0D11] flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setActivePolicyId(null)}
                className="min-h-[42px] px-5 py-2 text-xs font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 rounded-xl transition-colors cursor-pointer"
              >
                {copy.policiesSection.closeLabel}
              </button>
            </div>
          </>
        )}
      </BottomSheet>

      {/* Account Opening Policy Agreement Sheet */}
      <BottomSheet
        open={agreementOpen}
        onClose={() => {
          setAgreementOpen(false);
          setAgreementPreviewPolicyId(null);
        }}
        maxWidthClass="sm:max-w-lg"
        handleStyle="bar"
        ariaLabel={copy.agreementModal.title}
      >
        {agreementPreviewPolicyId ? (
          <>
            <div
              data-sheet-drag-handle="true"
              className="px-5 py-3.5 border-b border-[#EFECE6] dark:border-white/[0.08] flex items-center justify-between gap-3 shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
            >
              <button
                type="button"
                onClick={() => setAgreementPreviewPolicyId(null)}
                className="min-h-[36px] inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29] hover:bg-[#E2DFD5] dark:hover:bg-[#232836] text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                <span>{copy.agreementModal.backBtn}</span>
              </button>

              <button
                type="button"
                aria-label={copy.agreementModal.closeBtn}
                onClick={() => {
                  setAgreementOpen(false);
                  setAgreementPreviewPolicyId(null);
                }}
                className="w-9 h-9 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29] hover:bg-[#E2DFD5] dark:hover:bg-[#232836] text-[#141720] dark:text-[#F5F3EE] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 py-2.5 border-b border-[#EFECE6] dark:border-white/[0.06] bg-[#F5F4F0] dark:bg-[#0B0D11]/60 flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
              {POLICY_ORDER.map((id) => {
                const selected = id === agreementPreviewPolicyId;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setAgreementPreviewPolicyId(id)}
                    className={`min-h-[34px] px-3 py-1 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      selected
                        ? 'bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] border border-[#E5E3DC] dark:border-white/[0.1] shadow-xs'
                        : 'text-[#646873] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
                    }`}
                  >
                    {copy.policiesSection.documents[id].title}
                  </button>
                );
              })}
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto overscroll-contain space-y-5 flex-1">
              <div>
                <p className="font-mono text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                  {copy.policiesSection.documents[agreementPreviewPolicyId].effectiveLabel}
                </p>
                <h3 className="font-display text-base sm:text-lg font-extrabold text-[#141720] dark:text-[#F5F3EE] mt-0.5 leading-[1.45]">
                  {copy.policiesSection.documents[agreementPreviewPolicyId].title}
                </h3>
              </div>

              {copy.policiesSection.documents[agreementPreviewPolicyId].clauses.map((clause) => (
                <div key={clause.heading} className="space-y-1.5">
                  <h4 className="font-display text-sm font-bold text-[#141720] dark:text-[#F5F3EE] leading-[1.5]">
                    {clause.heading}
                  </h4>
                  <p className="text-sm text-[#565A66] dark:text-[#A3A8B5] leading-[1.85]">
                    {clause.body}
                  </p>
                </div>
              ))}
            </div>

            <div className="px-5 py-3.5 pb-safe border-t border-[#EFECE6] dark:border-white/[0.08] bg-[#F5F4F0] dark:bg-[#0B0D11] flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setAgreementPreviewPolicyId(null)}
                className="min-h-[44px] px-5 py-2 text-xs font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 rounded-xl transition-colors cursor-pointer"
              >
                {copy.agreementModal.backBtn}
              </button>
            </div>
          </>
        ) : (
          <>
            <div
              data-sheet-drag-handle="true"
              className="px-5 py-4 border-b border-[#EFECE6] dark:border-white/[0.08] flex items-start justify-between gap-3 shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 dark:bg-amber-400/15 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="font-mono text-[11px] font-medium text-[#646873] dark:text-[#9499A6] truncate">
                    {copy.agreementModal.subtitle}
                  </p>
                  <h3 className="font-display text-base sm:text-lg font-extrabold text-[#141720] dark:text-[#F5F3EE] mt-0.5 leading-[1.4]">
                    {copy.agreementModal.title}
                  </h3>
                </div>
              </div>

              <button
                type="button"
                aria-label={copy.agreementModal.closeBtn}
                onClick={() => setAgreementOpen(false)}
                className="w-9 h-9 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29] hover:bg-[#E2DFD5] dark:hover:bg-[#232836] text-[#141720] dark:text-[#F5F3EE] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto overscroll-contain space-y-4 flex-1">
              <p className="text-xs sm:text-sm text-[#565A66] dark:text-[#A3A8B5] leading-[1.75]">
                {copy.agreementModal.intro}
              </p>

              <div className="bg-[#FAF9F6] dark:bg-[#0B0D11]/60 border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl overflow-hidden divide-y divide-[#E5E3DC] dark:divide-white/[0.06]">
                {POLICY_ORDER.map((id) => {
                  const docItem = copy.policiesSection.documents[id];
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setAgreementPreviewPolicyId(id)}
                      className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-white dark:hover:bg-white/[0.03] transition-colors cursor-pointer group min-h-[52px]"
                    >
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-[#141720] dark:text-[#F5F3EE] group-hover:text-amber-700 dark:group-hover:text-amber-400 transition-colors">
                          {docItem.title}
                        </p>
                        <p className="text-[11px] text-[#646873] dark:text-[#9499A6] line-clamp-1 mt-0.5">
                          {docItem.shortSummary}
                        </p>
                      </div>
                      <span className="font-mono text-[11px] font-semibold text-amber-700 dark:text-amber-400 shrink-0 whitespace-nowrap">
                        {copy.agreementModal.readFullBtn} →
                      </span>
                    </button>
                  );
                })}
              </div>

              <label className="flex items-start gap-3 p-3.5 rounded-2xl border border-[#E5E3DC] dark:border-white/[0.08] bg-white dark:bg-[#13161D] cursor-pointer min-h-[48px] select-none">
                <input
                  type="checkbox"
                  checked={agreementChecked}
                  onChange={(e) => setAgreementChecked(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-[#C9C6BC] dark:border-white/25 text-amber-500 accent-amber-500 shrink-0 cursor-pointer"
                />
                <span className="text-xs sm:text-[13px] font-medium text-[#141720] dark:text-[#F5F3EE] leading-[1.65]">
                  {copy.agreementModal.checkboxLabel}
                </span>
              </label>
            </div>

            <div className="px-5 py-4 pb-safe border-t border-[#EFECE6] dark:border-white/[0.08] bg-[#F5F4F0] dark:bg-[#0B0D11] space-y-2.5 shrink-0">
              <button
                type="button"
                disabled={!agreementChecked || signingIn}
                onClick={handleAgreeAndContinueSignIn}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed rounded-xl transition-all cursor-pointer shadow-xs"
              >
                <LogIn className="w-4 h-4 shrink-0" />
                <span>
                  {signingIn ? copy.nav.signingIn : copy.agreementModal.agreeContinueBtn}
                </span>
              </button>

              <button
                type="button"
                disabled={signingIn}
                onClick={handleDirectReturningSignIn}
                className="w-full min-h-[38px] py-1.5 text-xs font-medium text-[#565A66] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE] transition-colors cursor-pointer text-center"
              >
                {copy.agreementModal.existingUserLink}
              </button>
            </div>
          </>
        )}
      </BottomSheet>
    </div>
  );
}
