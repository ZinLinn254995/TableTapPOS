import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Crown,
  Eye,
  Moon,
  Search,
  Sun,
  X,
} from 'lucide-react';
import {
  canUseMenuDesign,
  type MenuDefaultTheme,
  type MenuDesignId,
  type MenuDesignMeta,
} from '../types';
import { MenuDesignPreviewThumb } from './MenuDesignPreviewThumb';

type DesignTierFilter = 'all' | 'default' | 'pro' | 'lifetime';

interface OwnerMenuDesignsPageProps {
  shopName: string;
  designs: MenuDesignMeta[];
  activeDesignId: MenuDesignId;
  isProPlan: boolean;
  isLifetimePro: boolean;
  savingDesignId: MenuDesignId | null;
  savedNotice: boolean;
  errorMsg: string | null;
  onClose: () => void;
  onSelectDesign: (designId: MenuDesignId) => void | Promise<void>;
  onPreviewDesign: (designId: MenuDesignId) => void;
  onOpenUpgrade?: (reason?: string) => void;
  defaultMenuTheme?: MenuDefaultTheme;
  savingDefaultTheme?: boolean;
  onChangeDefaultTheme?: (theme: MenuDefaultTheme) => void | Promise<void>;
}

export function OwnerMenuDesignsPage({
  shopName,
  designs,
  activeDesignId,
  isProPlan,
  isLifetimePro,
  savingDesignId,
  savedNotice,
  errorMsg,
  onClose,
  onSelectDesign,
  onPreviewDesign,
  onOpenUpgrade,
  defaultMenuTheme = 'light',
  savingDefaultTheme = false,
  onChangeDefaultTheme,
}: OwnerMenuDesignsPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [tierFilter, setTierFilter] = useState<DesignTierFilter>('all');

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const counts = useMemo(() => {
    let defaultCount = 0;
    let proCount = 0;
    let lifetimeCount = 0;
    for (const d of designs) {
      if (d.tier === 'lifetime') lifetimeCount += 1;
      else if (d.tier === 'pro') proCount += 1;
      else defaultCount += 1;
    }
    return { all: designs.length, defaultCount, proCount, lifetimeCount };
  }, [designs]);

  const activeDesignName = useMemo(() => {
    return designs.find((d) => d.id === activeDesignId)?.name || 'Classic';
  }, [designs, activeDesignId]);

  const filteredDesigns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return designs.filter((d) => {
      if (tierFilter === 'lifetime' && d.tier !== 'lifetime') return false;
      if (tierFilter === 'pro' && d.tier !== 'pro') return false;
      if (tierFilter === 'default' && d.tier !== 'default') return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.subtitle.toLowerCase().includes(q) ||
        d.id.toLowerCase().includes(q)
      );
    });
  }, [designs, searchQuery, tierFilter]);

  const hasActiveFilters = Boolean(searchQuery.trim()) || tierFilter !== 'all';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Menu Designs"
      className="fixed inset-0 z-40 h-[100dvh] bg-[#F5F4F0] dark:bg-[#0B0D11] text-[#141720] dark:text-[#F5F3EE] flex flex-col overflow-hidden overscroll-none"
    >
      {/* Top Header */}
      <header className="shrink-0 bg-white/95 dark:bg-[#13161D]/95 backdrop-blur-xl border-b border-[#E5E3DC] dark:border-white/[0.08] pt-safe">
        <div className="max-w-5xl mx-auto h-14 px-3.5 sm:px-6 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              aria-label="Back to Settings"
              className="w-9 h-9 rounded-full hover:bg-[#F5F4F0] dark:hover:bg-[#1B1F29] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-sm sm:text-base font-extrabold text-[#141720] dark:text-[#F5F3EE] truncate leading-[1.45]">
                Menu Designs
              </h1>
              <p className="text-[11px] text-[#646873] dark:text-[#9499A6] truncate leading-[1.4]">
                {shopName} · Active: <span className="font-semibold text-[#141720] dark:text-[#F5F3EE]">{activeDesignName}</span>
              </p>
            </div>
          </div>

          <div className="shrink-0">
            {savedNotice ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold whitespace-nowrap">
                <Check className="w-3 h-3 stroke-[2.5]" />
                <span>Saved</span>
              </span>
            ) : (
              <span className="font-mono text-[11px] font-semibold text-[#646873] dark:text-[#9499A6] tabular-nums whitespace-nowrap">
                {designs.length} {designs.length === 1 ? 'style' : 'styles'}
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Search & Tier Filter Bar */}
      <div className="shrink-0 bg-[#F5F4F0]/95 dark:bg-[#0B0D11]/95 backdrop-blur-xl border-b border-[#E5E3DC]/70 dark:border-white/[0.06]">
        <div className="max-w-5xl mx-auto px-3.5 sm:px-6 py-2.5 space-y-2.5">
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 text-[#7C808B] dark:text-[#7A808E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search designs..."
                aria-label="Search designs"
                className="w-full h-9 pl-9 pr-8 text-xs bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] placeholder:text-[#7C808B] dark:placeholder:text-[#7A808E] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500 dark:focus:border-amber-400 transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearchQuery('')}
                  className="w-6 h-6 rounded-lg text-[#7C808B] hover:text-[#141720] dark:hover:text-[#F5F3EE] hover:bg-[#ECEAE3] dark:hover:bg-[#1B1F29] flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {onChangeDefaultTheme && (
              <div
                role="radiogroup"
                aria-label="Default menu theme"
                title="Default theme for customers"
                className="h-9 inline-flex items-center p-0.5 rounded-xl bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] shrink-0"
              >
                {(
                  [
                    { id: 'light', label: 'Light', icon: Sun },
                    { id: 'dark', label: 'Dark', icon: Moon },
                  ] as const
                ).map((opt) => {
                  const Icon = opt.icon;
                  const active = defaultMenuTheme === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      aria-label={`Default ${opt.label} mode`}
                      title={`Default ${opt.label} mode`}
                      disabled={savingDefaultTheme}
                      onClick={() => void onChangeDefaultTheme(opt.id)}
                      className={`h-full px-2.5 rounded-lg inline-flex items-center gap-1 text-[11px] font-semibold transition-all cursor-pointer disabled:opacity-60 whitespace-nowrap ${
                        active
                          ? 'bg-[#141720] dark:bg-amber-500 text-[#F5F3EE] dark:text-[#0B0D11]'
                          : 'text-[#646873] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="hidden sm:inline">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'all', label: `All (${counts.all})` },
                  { id: 'default', label: `Free (${counts.defaultCount})` },
                  { id: 'pro', label: `Pro (${counts.proCount})` },
                  { id: 'lifetime', label: `Lifetime (${counts.lifetimeCount})` },
                ] as const
              ).map((tab) => {
                const active = tierFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTierFilter(tab.id)}
                    className={`h-8 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                      active
                        ? tab.id === 'lifetime'
                          ? 'bg-violet-600 text-white border-violet-600'
                          : 'bg-[#141720] dark:bg-amber-500 text-[#F5F3EE] dark:text-[#0B0D11] border-[#141720] dark:border-amber-500'
                        : 'bg-white dark:bg-[#13161D] text-[#646873] dark:text-[#9499A6] border-[#E5E3DC] dark:border-white/[0.08] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <span className="hidden md:inline text-[11px] font-medium text-[#646873] dark:text-[#9499A6] whitespace-nowrap shrink-0">
              {isLifetimePro
                ? `All ${counts.all} designs unlocked`
                : isProPlan
                  ? 'Free & Pro unlocked · Preview Lifetime'
                  : 'Free unlocked · Preview Pro & Lifetime'}
            </span>
          </div>
        </div>
      </div>

      {/* Scrollable Design Gallery */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
        <div className="max-w-5xl mx-auto px-3.5 sm:px-6 py-4 space-y-3.5 pb-6">
          {errorMsg && (
            <p className="text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl px-3.5 py-2.5 leading-[1.6]">
              {errorMsg}
            </p>
          )}

          {filteredDesigns.length === 0 ? (
            <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-8 text-center space-y-2.5">
              <p className="text-sm font-bold text-[#141720] dark:text-[#F5F3EE]">
                No matching designs
              </p>
              <p className="text-xs text-[#646873] dark:text-[#9499A6]">
                Try a different search keyword or filter.
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setTierFilter('all');
                  }}
                  className="mt-1 h-8 px-3.5 rounded-lg text-xs font-semibold bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/45 transition-colors cursor-pointer"
                >
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 gap-2.5 sm:gap-3.5">
              {filteredDesigns.map((design) => {
                const isApplied = activeDesignId === design.id;
                const isSavingThis = savingDesignId === design.id;
                const canApplyThis = canUseMenuDesign(design.id, isProPlan, isLifetimePro);
                return (
                  <div
                    key={design.id}
                    className={`rounded-2xl border transition-all overflow-hidden flex flex-col bg-white dark:bg-[#13161D] ${
                      isApplied
                        ? 'border-amber-500 dark:border-amber-400 ring-1 ring-amber-500/20'
                        : 'border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/45'
                    }`}
                  >
                    <button
                      type="button"
                      disabled={savingDesignId !== null}
                      onClick={() => void onSelectDesign(design.id)}
                      className="w-full p-2.5 sm:p-3 text-left flex flex-col gap-2.5 cursor-pointer disabled:opacity-65 flex-1"
                    >
                      <MenuDesignPreviewThumb designId={design.id} active={isApplied} />
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs sm:text-[13px] font-bold text-[#141720] dark:text-[#F5F3EE] truncate leading-[1.5]">
                            {design.name}
                          </span>
                          {isApplied ? (
                            <span className="inline-flex items-center gap-0.5 font-mono text-[10px] font-bold text-amber-700 dark:text-amber-400 shrink-0">
                              <Check className="w-3 h-3 stroke-[2.5]" />
                              <span>Active</span>
                            </span>
                          ) : design.tier === 'lifetime' ? (
                            <span className="px-1.5 py-0.5 rounded bg-violet-500/12 text-violet-700 dark:text-violet-300 font-mono text-[9.5px] font-bold uppercase leading-none shrink-0">
                              Lifetime
                            </span>
                          ) : design.tier === 'pro' ? (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/12 text-amber-700 dark:text-amber-300 font-mono text-[9.5px] font-bold uppercase leading-none shrink-0">
                              Pro
                            </span>
                          ) : (
                            <span className="font-mono text-[10px] font-semibold text-[#7C808B] dark:text-[#9499A6] shrink-0">
                              Free
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#646873] dark:text-[#9499A6] leading-[1.55] line-clamp-2">
                          {isSavingThis ? 'Saving...' : design.subtitle}
                        </p>
                      </div>
                    </button>

                    <div className="px-2.5 sm:px-3 py-2 border-t border-[#EFECE6] dark:border-white/[0.06] flex items-center justify-between gap-2 bg-[#FAF9F6] dark:bg-white/[0.02]">
                      <button
                        type="button"
                        onClick={() => onPreviewDesign(design.id)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4A4E59] dark:text-[#C8CCD6] hover:text-amber-600 dark:hover:text-amber-400 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Eye className="w-3 h-3 shrink-0" />
                        <span>Preview</span>
                      </button>

                      {!canApplyThis ? (
                        <button
                          type="button"
                          onClick={() => onPreviewDesign(design.id)}
                          className={`text-[11px] font-bold hover:underline cursor-pointer whitespace-nowrap ${
                            design.tier === 'lifetime'
                              ? 'text-violet-600 dark:text-violet-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          Try it
                        </button>
                      ) : isApplied ? (
                        <span className="text-[10.5px] font-medium text-[#7C808B] dark:text-[#7A808E]">
                          In use
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={savingDesignId !== null}
                          onClick={() => void onSelectDesign(design.id)}
                          className="text-[11px] font-bold text-[#141720] dark:text-[#F5F3EE] hover:text-amber-600 dark:hover:text-amber-400 cursor-pointer whitespace-nowrap disabled:opacity-50"
                        >
                          Apply
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Sticky Upgrade Bar (Free or Timed Pro) */}
      {!isLifetimePro && (
        <div className="shrink-0 bg-white dark:bg-[#13161D] border-t border-[#E5E3DC] dark:border-white/[0.08] pb-safe">
          <div className="max-w-5xl mx-auto px-3.5 sm:px-6 py-2.5 flex items-center justify-between gap-3">
            {isProPlan ? (
              <>
                <p className="text-[11px] sm:text-xs text-[#646873] dark:text-[#9499A6] leading-[1.5] min-w-0">
                  Pro Plan unlocks <span className="font-semibold text-[#141720] dark:text-[#F5F3EE]">{counts.proCount} Pro</span> designs. Upgrade to Lifetime Pro to apply all <span className="font-semibold text-violet-700 dark:text-violet-300">{counts.lifetimeCount} Lifetime</span> designs.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    onOpenUpgrade?.(
                      `Upgrade to Lifetime Pro Plan to unlock all ${counts.lifetimeCount} exclusive Lifetime menu designs forever.`
                    )
                  }
                  className="h-9 px-3.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.98] transition-all"
                >
                  <Crown className="w-3.5 h-3.5 shrink-0" />
                  <span>Get Lifetime</span>
                </button>
              </>
            ) : (
              <>
                <p className="text-[11px] sm:text-xs text-[#646873] dark:text-[#9499A6] leading-[1.5] min-w-0">
                  Customers currently see <span className="font-semibold text-[#141720] dark:text-[#F5F3EE]">{activeDesignName}</span>. Preview any Pro or Lifetime design with your real menu first.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    onOpenUpgrade?.(
                      `Upgrade to Pro (${counts.proCount} designs) or Lifetime Pro (all ${counts.all} designs) to apply premium styles to your live menu.`
                    )
                  }
                  className="h-9 px-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0B0D11] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.98] transition-all"
                >
                  <Crown className="w-3.5 h-3.5 shrink-0" />
                  <span>Upgrade to Apply</span>
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
