import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bike,
  Building2,
  Megaphone,
  MoreHorizontal,
  Package,
  Plus,
  Search,
  ShoppingBasket,
  Trash2,
  Users,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  EXPENSE_CATEGORIES,
  formatCurrency,
  getExpenseCategoryLabel,
  type Expense,
  type ExpenseCategory,
  type Restaurant,
} from '../types';
import { t } from '../i18n';
import {
  createExpense,
  deleteExpense,
  updateExpense,
} from '../services/firestoreService';
import { BottomSheet } from './BottomSheet';
import { CustomSelect } from './CustomSelect';

interface OwnerExpensesPanelProps {
  restaurant: Restaurant;
  ownerId: string;
  expenses: Expense[];
  loading: boolean;
  onRefresh: () => Promise<void>;
}

type DateRangeFilter = 'today' | '7d' | '30d' | 'all';

function getLocalDateKey(date: Date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function getDateKeyOffset(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return getLocalDateKey(d);
}

function formatDateLabel(dateKey: string, todayKey: string, yesterdayKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const dt = new Date(y, m - 1, d);
  const shortDate = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  if (dateKey === todayKey) return `Today · ${shortDate}`;
  if (dateKey === yesterdayKey) return `Yesterday · ${shortDate}`;
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function getCategoryMeta(category: ExpenseCategory) {
  switch (category) {
    case 'ingredients':
      return {
        icon: ShoppingBasket,
        badge: 'bg-amber-500/12 text-amber-800 dark:text-amber-300 border-amber-500/25',
      };
    case 'packaging':
      return {
        icon: Package,
        badge: 'bg-sky-500/12 text-sky-800 dark:text-sky-300 border-sky-500/25',
      };
    case 'delivery':
      return {
        icon: Bike,
        badge: 'bg-indigo-500/12 text-indigo-800 dark:text-indigo-300 border-indigo-500/25',
      };
    case 'utilities':
      return {
        icon: Zap,
        badge: 'bg-cyan-500/12 text-cyan-800 dark:text-cyan-300 border-cyan-500/25',
      };
    case 'rent':
      return {
        icon: Building2,
        badge: 'bg-violet-500/12 text-violet-800 dark:text-violet-300 border-violet-500/25',
      };
    case 'salary':
      return {
        icon: Users,
        badge: 'bg-emerald-500/12 text-emerald-800 dark:text-emerald-300 border-emerald-500/25',
      };
    case 'marketing':
      return {
        icon: Megaphone,
        badge: 'bg-rose-500/12 text-rose-800 dark:text-rose-300 border-rose-500/25',
      };
    default:
      return {
        icon: MoreHorizontal,
        badge: 'bg-[#ECEAE3] dark:bg-[#1B1F29] text-[#4A4E59] dark:text-[#C8CCD6] border-[#E5E3DC] dark:border-white/[0.08]',
      };
  }
}

export function OwnerExpensesPanel({
  restaurant,
  ownerId,
  expenses,
  loading,
  onRefresh,
}: OwnerExpensesPanelProps) {
  const todayKey = useMemo(() => getLocalDateKey(), []);
  const yesterdayKey = useMemo(() => getDateKeyOffset(1), []);
  const monthPrefix = todayKey.slice(0, 7);

  const [rangeFilter, setRangeFilter] = useState<DateRangeFilter>('30d');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ExpenseCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Add / Edit BottomSheet state
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('ingredients');
  const [amountInput, setAmountInput] = useState('');
  const [expenseDate, setExpenseDate] = useState(todayKey);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const tableScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!confirmDeleteId) return;
    const scroller = tableScrollRef.current;
    if (!scroller) return;
    const frameId = window.requestAnimationFrame(() => {
      scroller.scrollTo({
        left: scroller.scrollWidth,
        behavior: 'smooth',
      });
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [confirmDeleteId]);

  const summary = useMemo(() => {
    let todayTotal = 0;
    let monthTotal = 0;
    let todayCount = 0;
    let monthCount = 0;

    for (const exp of expenses) {
      if (exp.expenseDate === todayKey) {
        todayTotal += exp.amount;
        todayCount += 1;
      }
      if (exp.expenseDate.startsWith(monthPrefix)) {
        monthTotal += exp.amount;
        monthCount += 1;
      }
    }

    return { todayTotal, monthTotal, todayCount, monthCount };
  }, [expenses, todayKey, monthPrefix]);

  const filteredExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const minDate =
      rangeFilter === 'today'
        ? todayKey
        : rangeFilter === '7d'
          ? getDateKeyOffset(6)
          : rangeFilter === '30d'
            ? getDateKeyOffset(29)
            : null;

    return expenses.filter((exp) => {
      if (minDate && exp.expenseDate < minDate) return false;
      if (categoryFilter !== 'all' && exp.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        exp.title.toLowerCase().includes(q) ||
        getExpenseCategoryLabel(exp.category).toLowerCase().includes(q) ||
        (exp.note || '').toLowerCase().includes(q) ||
        exp.expenseDate.includes(q)
      );
    });
  }, [expenses, rangeFilter, categoryFilter, searchQuery, todayKey]);

  const filteredTotal = useMemo(
    () => filteredExpenses.reduce((sum, e) => sum + e.amount, 0),
    [filteredExpenses]
  );

  const sortedExpenses = useMemo(
    () =>
      [...filteredExpenses].sort((a, b) => {
        const byDate = b.expenseDate.localeCompare(a.expenseDate);
        if (byDate !== 0) return byDate;
        const aMs = typeof a.createdAt?.toMillis === 'function' ? a.createdAt.toMillis() : 0;
        const bMs = typeof b.createdAt?.toMillis === 'function' ? b.createdAt.toMillis() : 0;
        return bMs - aMs;
      }),
    [filteredExpenses]
  );

  function openAddSheet() {
    setEditingExpense(null);
    setTitle('');
    setCategory('ingredients');
    setAmountInput('');
    setExpenseDate(todayKey);
    setNote('');
    setFormError(null);
    setSheetOpen(true);
  }

  function openEditSheet(exp: Expense) {
    setEditingExpense(exp);
    setTitle(exp.title);
    setCategory(exp.category);
    setAmountInput(String(exp.amount));
    setExpenseDate(exp.expenseDate);
    setNote(exp.note || '');
    setFormError(null);
    setSheetOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    const cleanTitle = title.trim();
    const parsedAmount = Number(amountInput.replace(/,/g, '').trim());
    if (!cleanTitle) {
      setFormError('Please enter an expense title.');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setFormError('Please enter a valid amount greater than 0.');
      return;
    }
    if (parsedAmount > BLUEPRINT_LIMITS.TOTAL_AMOUNT_MAX) {
      setFormError('Amount exceeds maximum supported limit.');
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      if (editingExpense) {
        await updateExpense(restaurant.id, editingExpense.id, {
          title: cleanTitle,
          category,
          amount: parsedAmount,
          expenseDate: expenseDate || todayKey,
          note: note.trim(),
        });
      } else {
        await createExpense(restaurant.id, ownerId, {
          title: cleanTitle,
          category,
          amount: parsedAmount,
          currency: restaurant.currency,
          expenseDate: expenseDate || todayKey,
          note: note.trim(),
        });
      }
      await onRefresh();
      setSheetOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save expense.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(expenseId: string) {
    if (deletingId) return;
    setDeletingId(expenseId);
    setActionError(null);
    try {
      await deleteExpense(restaurant.id, expenseId);
      setConfirmDeleteId(null);
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to delete expense.');
    } finally {
      setDeletingId(null);
    }
  }

  const inputClass =
    'w-full min-h-[46px] px-3.5 py-2 text-base sm:text-sm bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] placeholder:text-[#7C808B] dark:placeholder:text-[#7A808E] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500 dark:focus:border-amber-400 transition-colors';

  const categoryOptions = EXPENSE_CATEGORIES.map((c) => ({
    value: c.id,
    label: c.label,
  }));

  return (
    <div className="flex-1 flex flex-col space-y-3">
      {/* Header Summary Strip */}
      <div className="flex items-center">
        <div className="grid grid-cols-2 gap-3 sm:gap-6 bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl px-3.5 py-2 w-full">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[#646873] dark:text-[#9499A6] truncate">
              Today&apos;s Expenses
            </p>
            <p className="font-mono text-sm font-bold tabular-nums text-rose-600 dark:text-rose-400 truncate">
              {formatCurrency(summary.todayTotal, restaurant.currency)}
            </p>
          </div>
          <div className="border-l border-[#EFECE6] dark:border-white/[0.08] pl-3 sm:pl-5 min-w-0">
            <p className="text-[11px] font-medium text-[#646873] dark:text-[#9499A6] truncate">
              This Month
            </p>
            <p className="font-mono text-sm font-bold tabular-nums text-[#141720] dark:text-[#F5F3EE] truncate">
              {formatCurrency(summary.monthTotal, restaurant.currency)}
            </p>
          </div>
        </div>
      </div>

      {actionError && (
        <p className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 rounded-xl p-3">
          {actionError}
        </p>
      )}

      {/* Sticky Header-Push Search & Filter Bar */}
      <div
        data-sticky-filter-bar="true"
        className="sticky top-0 z-20 shrink-0 -mx-3.5 px-3.5 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 py-2 bg-[#F5F4F0]/92 dark:bg-[#0B0D11]/92 backdrop-blur-xl border-b border-[#E5E3DC]/60 dark:border-white/[0.06] space-y-2"
      >
        <div className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 text-[#7C808B] dark:text-[#7A808E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search expenses..."
              aria-label="Search expenses"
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

          <button
            type="button"
            onClick={openAddSheet}
            className="h-9 px-3 sm:px-3.5 inline-flex items-center justify-center gap-1.5 text-xs font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] rounded-xl transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>
              Add<span className="hidden sm:inline"> Expense</span>
            </span>
          </button>
        </div>

        {/* Date Range & Category Filter Strip */}
        <div className="-mx-3.5 px-3.5 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {(
            [
              { id: 'today', label: 'Today' },
              { id: '7d', label: '7 Days' },
              { id: '30d', label: '30 Days' },
              { id: 'all', label: 'All' },
            ] as Array<{ id: DateRangeFilter; label: string }>
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setRangeFilter(opt.id)}
              className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold shrink-0 transition-colors cursor-pointer ${
                rangeFilter === opt.id
                  ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11]'
                  : 'bg-transparent text-[#646873] dark:text-[#9499A6] hover:bg-white/70 dark:hover:bg-[#13161D]'
              }`}
            >
              {opt.label}
            </button>
          ))}
          <span
            aria-hidden="true"
            className="h-4 w-px bg-[#DFDDD6] dark:bg-white/[0.1] shrink-0 mx-0.5"
          />
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold shrink-0 transition-colors cursor-pointer ${
              categoryFilter === 'all'
                ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11]'
                : 'bg-white/75 dark:bg-[#13161D] text-[#646873] dark:text-[#9499A6] border border-[#E5E3DC] dark:border-white/[0.06]'
            }`}
          >
            All Categories
          </button>
          {EXPENSE_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() =>
                setCategoryFilter((prev) => (prev === cat.id ? 'all' : cat.id))
              }
              className={`h-7 px-2.5 rounded-lg text-[11px] font-medium shrink-0 transition-colors cursor-pointer ${
                categoryFilter === cat.id
                  ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11] font-semibold'
                  : 'bg-white/75 dark:bg-[#13161D] text-[#646873] dark:text-[#9499A6] border border-[#E5E3DC] dark:border-white/[0.06]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content List */}
      <div className="flex-1 flex flex-col min-h-[calc(var(--vvh,100dvh)-5rem)] space-y-4">
        {loading && expenses.length === 0 ? (
          <div className="flex-1 flex items-center justify-center py-12">
            <div className="flex items-center gap-2 text-xs font-medium text-[#646873] dark:text-[#9499A6]">
              <div className="w-4 h-4 rounded-full border-2 border-[#D8D4CA] dark:border-white/15 border-t-amber-500 animate-spin" />
              <span>Loading expenses...</span>
            </div>
          </div>
        ) : filteredExpenses.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-6 sm:p-8 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#F5F4F0] dark:bg-[#1B1F29] text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
              <Wallet className="w-5 h-5" />
            </div>
            <div className="space-y-1 max-w-sm mx-auto">
              <h3 className="text-base font-bold text-[#141720] dark:text-[#F5F3EE]">
                {expenses.length === 0 ? 'No expenses recorded yet' : 'No matching expenses'}
              </h3>
              <p className="text-xs sm:text-sm text-[#646873] dark:text-[#9499A6]">
                {expenses.length === 0
                  ? 'Record ingredients, packaging, delivery, rent, and other costs to track net profit in Analytics.'
                  : 'Try adjusting your search, date range, or category filter.'}
              </p>
            </div>
            {expenses.length === 0 && (
              <button
                type="button"
                onClick={openAddSheet}
                className="min-h-[42px] px-5 py-2 inline-flex items-center gap-1.5 text-xs font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 rounded-xl transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add First Expense</span>
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between px-1 text-xs text-[#646873] dark:text-[#9499A6]">
              <span className="font-mono tabular-nums">
                {filteredExpenses.length}{' '}
                {filteredExpenses.length === 1 ? 'record' : 'records'}
              </span>
              <span className="font-mono font-bold tabular-nums text-rose-600 dark:text-rose-400">
                Total: -{formatCurrency(filteredTotal, restaurant.currency)}
              </span>
            </div>

            <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl overflow-hidden mb-2">
              <div ref={tableScrollRef} className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="bg-[#F5F4F0] dark:bg-[#1B1F29]/70 border-b border-[#EFECE6] dark:border-white/[0.06] text-[10px] lg:text-[11px] font-bold uppercase tracking-wider text-[#646873] dark:text-[#9499A6]">
                      <th className="px-3.5 py-2 lg:px-4 lg:py-2.5 font-bold whitespace-nowrap">
                        Expense
                      </th>
                      <th className="px-3.5 py-2 lg:px-4 lg:py-2.5 font-bold whitespace-nowrap border-l border-[#EFECE6] dark:border-white/[0.06]">
                        Category
                      </th>
                      <th className="px-3.5 py-2 lg:px-4 lg:py-2.5 font-bold whitespace-nowrap border-l border-[#EFECE6] dark:border-white/[0.06]">
                        Amount
                      </th>
                      <th className="px-3.5 py-2 lg:px-4 lg:py-2.5 font-bold whitespace-nowrap border-l border-[#EFECE6] dark:border-white/[0.06]">
                        Date
                      </th>
                      <th className="px-3.5 py-2 lg:px-4 lg:py-2.5 font-bold whitespace-nowrap text-right">
                        Action
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-[#EFECE6] dark:divide-white/[0.06]">
                    {sortedExpenses.map((exp) => {
                      const meta = getCategoryMeta(exp.category);
                      const CatIcon = meta.icon;
                      const isConfirmingDelete = confirmDeleteId === exp.id;
                      const isDeleting = deletingId === exp.id;

                      return (
                        <tr
                          key={exp.id}
                          className="hover:bg-[#FAF9F6] dark:hover:bg-white/[0.02] transition-colors"
                        >
                          {/* 1. Expense Icon + Title + Optional Note (Single Line) */}
                          <td className="px-3.5 py-2 lg:px-4 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openEditSheet(exp)}
                              className="inline-flex items-center gap-2.5 text-left cursor-pointer group"
                            >
                              <div
                                className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${meta.badge}`}
                              >
                                <CatIcon className="w-4 h-4" />
                              </div>

                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-bold text-[#141720] dark:text-[#F5F3EE] py-0.5 leading-[1.7] group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors lg:max-w-[200px] lg:truncate">
                                  {exp.title}
                                </span>

                                {exp.note && (
                                  <span
                                    title={exp.note}
                                    className="text-[11px] font-normal text-[#7C808B] dark:text-[#7A808E] max-w-[160px] truncate"
                                  >
                                    · {exp.note}
                                  </span>
                                )}
                              </div>
                            </button>
                          </td>

                          {/* 2. Category */}
                          <td className="px-3.5 py-2 lg:px-4 whitespace-nowrap border-l border-[#EFECE6] dark:border-white/[0.06]">
                            <span className="text-xs font-medium text-[#4A4E59] dark:text-[#C8CCD6] py-0.5 leading-[1.7]">
                              {getExpenseCategoryLabel(exp.category)}
                            </span>
                          </td>

                          {/* 3. Amount */}
                          <td className="px-3.5 py-2 lg:px-4 whitespace-nowrap border-l border-[#EFECE6] dark:border-white/[0.06]">
                            <span className="font-mono text-xs font-bold tabular-nums text-rose-600 dark:text-rose-400">
                              -{formatCurrency(exp.amount, exp.currency)}
                            </span>
                          </td>

                          {/* 4. Date */}
                          <td className="px-3.5 py-2 lg:px-4 whitespace-nowrap border-l border-[#EFECE6] dark:border-white/[0.06]">
                            <span className="text-xs font-medium text-[#4A4E59] dark:text-[#C8CCD6]">
                              {formatDateLabel(exp.expenseDate, todayKey, yesterdayKey)}
                            </span>
                          </td>

                          {/* 5. Compact Action Buttons */}
                          <td className="px-3.5 py-2 lg:px-4 whitespace-nowrap text-right">
                            {isConfirmingDelete ? (
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  disabled={isDeleting}
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="h-7 px-2 text-[11px] font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#ECEAE3] dark:bg-[#1B1F29] rounded-lg cursor-pointer"
                                >
                                  {t.cancel}
                                </button>
                                <button
                                  type="button"
                                  disabled={isDeleting}
                                  onClick={() => void handleDelete(exp.id)}
                                  className="h-7 px-2.5 text-[11px] font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-lg disabled:opacity-50 cursor-pointer"
                                >
                                  {isDeleting ? 'Deleting...' : 'Delete'}
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEditSheet(exp)}
                                  className="h-7 px-2.5 inline-flex items-center text-[11px] font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/45 rounded-lg transition-colors cursor-pointer"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Delete ${exp.title}`}
                                  onClick={() => setConfirmDeleteId(exp.id)}
                                  className="w-7 h-7 rounded-lg text-[#7C808B] dark:text-[#7A808E] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 active:scale-95 inline-flex items-center justify-center transition-all cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Add / Edit Expense BottomSheet */}
      <BottomSheet
        open={sheetOpen}
        onClose={() => {
          if (!saving) setSheetOpen(false);
        }}
        maxWidthClass="sm:max-w-md"
        handleStyle="bar"
        ariaLabel={editingExpense ? 'Edit Expense' : 'Add Expense'}
      >
        <div
          data-sheet-drag-handle="true"
          className="px-5 py-3.5 border-b border-[#EFECE6] dark:border-white/[0.06] flex items-center justify-between shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
        >
          <h3 className="text-base font-bold text-[#141720] dark:text-[#F5F3EE]">
            {editingExpense ? 'Edit Expense' : 'Add Expense'}
          </h3>
          <button
            type="button"
            aria-label={t.close}
            onClick={() => {
              if (!saving) setSheetOpen(false);
            }}
            className="w-9 h-9 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="flex flex-col flex-1 min-h-0">
          <div className="p-5 overflow-y-auto overscroll-contain space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1">
                Expense Title *
              </label>
              <input
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.EXPENSE_TITLE_MAX}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Chicken, rice, takeaway boxes..."
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1">
                  Amount ({restaurant.currency}) *
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  step="any"
                  inputMode="decimal"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder="0"
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1">
                  Date *
                </label>
                <input
                  type="date"
                  required
                  value={expenseDate}
                  onChange={(e) => setExpenseDate(e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1">
                Category
              </label>
              <CustomSelect
                ariaLabel="Expense category"
                value={category}
                options={categoryOptions}
                onChange={(val) => setCategory(val as ExpenseCategory)}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1">
                Note <span className="font-normal text-[#7C808B] dark:text-[#7A808E]">(Optional)</span>
              </label>
              <textarea
                rows={2}
                maxLength={BLUEPRINT_LIMITS.EXPENSE_NOTE_MAX}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Supplier name, receipt reference, or details..."
                className="w-full min-h-[76px] px-3.5 py-2.5 leading-[2] text-base sm:text-sm bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] placeholder:text-[#7C808B] dark:placeholder:text-[#7A808E] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500 resize-none"
              />
            </div>

            {formError && (
              <p className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 rounded-xl p-3">
                {formError}
              </p>
            )}
          </div>

          <div className="px-5 py-3.5 pb-safe border-t border-[#EFECE6] dark:border-white/[0.06] grid grid-cols-2 gap-2.5 shrink-0">
            <button
              type="button"
              disabled={saving}
              onClick={() => setSheetOpen(false)}
              className="min-h-[44px] px-4 text-xs sm:text-sm font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#ECEAE3] dark:bg-[#1B1F29] rounded-xl cursor-pointer"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={saving || !title.trim() || !amountInput.trim()}
              className="min-h-[44px] px-4 text-xs sm:text-sm font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 disabled:opacity-50 rounded-xl cursor-pointer"
            >
              {saving ? 'Saving...' : editingExpense ? 'Save Changes' : 'Save Expense'}
            </button>
          </div>
        </form>
      </BottomSheet>
    </div>
  );
}
