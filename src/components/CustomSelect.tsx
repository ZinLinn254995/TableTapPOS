import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

export interface CustomSelectOption {
  value: string;
  label: string;
  sublabel?: string;
}

interface CustomSelectProps {
  ariaLabel: string;
  value: string;
  options: CustomSelectOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  leading?: ReactNode;
  surface?: 'muted' | 'card';
  wrapperClassName?: string;
  triggerClassName?: string;
  showSublabelInTrigger?: boolean;
  size?: 'default' | 'compact';
}

interface MenuPosition {
  top?: number;
  bottom?: number;
  left: number;
  minWidth: number;
  maxHeight: number;
}

export function CustomSelect({
  ariaLabel,
  value,
  options,
  onChange,
  disabled = false,
  leading,
  surface = 'muted',
  wrapperClassName = '',
  triggerClassName = '',
  showSublabelInTrigger = false,
  size = 'default',
}: CustomSelectProps) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<MenuPosition | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const listboxId = useId();

  const selectedOption = options.find((opt) => opt.value === value) ?? options[0];

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const gap = 6;
    const margin = 12;
    const menuWidth = Math.min(Math.max(rect.width, 200), window.innerWidth - margin * 2);
    const left = Math.min(Math.max(margin, rect.left), window.innerWidth - menuWidth - margin);

    const spaceBelow = window.innerHeight - rect.bottom - gap - margin;
    const spaceAbove = rect.top - gap - margin;
    const openUpward = spaceBelow < 180 && spaceAbove > spaceBelow;

    if (openUpward) {
      setPosition({
        bottom: window.innerHeight - rect.top + gap,
        left,
        minWidth: menuWidth,
        maxHeight: Math.min(260, Math.max(140, spaceAbove)),
      });
    } else {
      setPosition({
        top: rect.bottom + gap,
        left,
        minWidth: menuWidth,
        maxHeight: Math.min(260, Math.max(140, spaceBelow)),
      });
    }
  }, []);

  useLayoutEffect(() => {
    if (!open) {
      setPosition(null);
      return;
    }
    updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      const target = event.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      setOpen(false);
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    function handleViewportChange() {
      updatePosition();
    }

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('scroll', handleViewportChange, true);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('scroll', handleViewportChange, true);
    };
  }, [open, updatePosition]);

  const surfaceClass =
    surface === 'card'
      ? 'bg-white dark:bg-[#13161D] hover:bg-[#FAF9F6] dark:hover:bg-[#1B1F29]'
      : 'bg-[#ECEAE3] dark:bg-[#1B1F29] hover:bg-[#E3E0D6] dark:hover:bg-[#232836]';

  return (
    <div className={`relative inline-flex items-center ${wrapperClassName}`}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        onClick={() => {
          if (disabled) return;
          setOpen((prev) => !prev);
        }}
        className={`inline-flex items-center justify-between border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed font-mono font-bold text-[#141720] dark:text-[#F5F3EE] tabular-nums focus:outline-none ${
          size === 'compact'
            ? 'gap-1.5 h-8 px-2.5 rounded-lg text-[11px]'
            : 'gap-2 min-h-[38px] pl-3 pr-2.5 py-1 rounded-xl text-xs'
        } ${surfaceClass} ${
          open
            ? 'border-amber-500 dark:border-amber-400 ring-2 ring-amber-500/20'
            : 'border-[#E5E3DC] dark:border-white/[0.08]'
        } ${triggerClassName}`}
      >
        <span className="inline-flex items-center gap-1.5 min-w-0">
          {leading}
          <span className={`truncate ${size === 'compact' ? 'leading-none' : 'leading-[1.9]'}`}>
            {selectedOption
              ? showSublabelInTrigger && selectedOption.sublabel
                ? `${selectedOption.label} — ${selectedOption.sublabel}`
                : selectedOption.label
              : value}
          </span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[#646873] dark:text-[#9499A6] shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180 text-amber-600 dark:text-amber-400' : ''
          }`}
        />
      </button>

      {open &&
        position &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            style={{
              top: position.top,
              bottom: position.bottom,
              left: position.left,
              minWidth: position.minWidth,
              maxHeight: position.maxHeight,
            }}
            className="fixed z-[60] p-1.5 rounded-2xl bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.1] shadow-[0_14px_34px_rgba(20,23,32,0.16)] dark:shadow-[0_16px_40px_rgba(0,0,0,0.6)] overflow-y-auto overscroll-contain animate-sheet-up"
          >
            {options.map((opt) => {
              const selected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                    triggerRef.current?.focus();
                  }}
                  className={`w-full min-h-[40px] px-3 py-1.5 rounded-xl flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'bg-amber-500/12 text-[#141720] dark:text-[#F5F3EE]'
                      : 'text-[#4A4E59] dark:text-[#C8CCD6] hover:bg-[#F5F4F0] dark:hover:bg-[#1B1F29]'
                  }`}
                >
                  <div className="min-w-0 flex items-baseline gap-2">
                    <span className="font-mono text-xs font-bold tabular-nums shrink-0 text-[#141720] dark:text-[#F5F3EE] leading-[1.9]">
                      {opt.label}
                    </span>
                    {opt.sublabel && (
                      <span className="text-[11px] font-medium text-[#646873] dark:text-[#9499A6] truncate leading-[1.9]">
                        {opt.sublabel}
                      </span>
                    )}
                  </div>
                  {selected && (
                    <Check className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 stroke-[2.5]" />
                  )}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
}
