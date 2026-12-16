import { useEffect, useRef, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';

interface CreatableSelectFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly string[];
  required?: boolean;
  allowEmpty?: boolean;
  maxLength: number;
  newPlaceholder?: string;
}

export function CreatableSelectField({
  label,
  value,
  onChange,
  options,
  required = false,
  allowEmpty = false,
  maxLength,
  newPlaceholder = 'Enter new name...',
}: CreatableSelectFieldProps) {
  const trimmedValue = value.trim();
  const normalizedSet = new Map<string, string>();
  for (const raw of options) {
    const clean = raw.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!normalizedSet.has(key)) {
      normalizedSet.set(key, clean);
    }
  }
  const uniqueOptions = Array.from(normalizedSet.values());
  const matchesExisting =
    trimmedValue.length > 0 && normalizedSet.has(trimmedValue.toLowerCase());

  const [creatingNew, setCreatingNew] = useState(
    uniqueOptions.length === 0 || (trimmedValue.length > 0 && !matchesExisting)
  );
  const prevValueBeforeNewRef = useRef<string>(value);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (uniqueOptions.length === 0) {
      setCreatingNew(true);
    } else if (trimmedValue.length > 0 && !matchesExisting) {
      setCreatingNew(true);
    }
  }, [uniqueOptions.length, trimmedValue, matchesExisting]);

  function handleSelectExisting(opt: string) {
    const isSame = trimmedValue.toLowerCase() === opt.toLowerCase();
    setCreatingNew(false);
    if (allowEmpty && isSame) {
      onChange('');
    } else {
      onChange(opt);
    }
  }

  function handleStartNew() {
    prevValueBeforeNewRef.current = value;
    setCreatingNew(true);
    if (matchesExisting || allowEmpty) {
      onChange('');
    }
    window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  }

  function handleCancelNew() {
    setCreatingNew(false);
    const prev = prevValueBeforeNewRef.current;
    if (prev && normalizedSet.has(prev.trim().toLowerCase())) {
      onChange(prev);
    } else if (!allowEmpty && uniqueOptions.length > 0) {
      onChange(uniqueOptions[0]);
    } else {
      onChange('');
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6]">
          {label}
          {required ? ' *' : ''}
        </label>
        {!creatingNew && allowEmpty && trimmedValue && (
          <button
            type="button"
            onClick={() => onChange('')}
            className="text-[11px] font-medium text-[#7C808B] dark:text-[#7A808E] hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
          >
            Clear
          </button>
        )}
      </div>

      {uniqueOptions.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {uniqueOptions.map((opt) => {
            const active =
              !creatingNew && trimmedValue.toLowerCase() === opt.toLowerCase();
            return (
              <button
                key={opt}
                type="button"
                onClick={() => handleSelectExisting(opt)}
                className={`h-8 inline-flex items-center gap-1 px-2.5 text-xs rounded-lg border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11] border-[#141720] dark:border-amber-400 font-semibold'
                    : 'bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#4A4E59] dark:text-[#C8CCD6] border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/45 font-medium'
                }`}
              >
                {active && <Check className="w-3 h-3 shrink-0 stroke-[2.5]" />}
                <span>{opt}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={creatingNew ? handleCancelNew : handleStartNew}
            className={`h-8 inline-flex items-center gap-1 px-2.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
              creatingNew
                ? 'bg-amber-500/12 text-amber-800 dark:text-amber-300 border-amber-500/40'
                : 'bg-transparent border-dashed border-[#D8D4CA] dark:border-white/20 text-[#646873] dark:text-[#9499A6] hover:text-amber-600 dark:hover:text-amber-400 hover:border-amber-500/50'
            }`}
          >
            <Plus className="w-3 h-3 shrink-0" />
            <span>New</span>
          </button>
        </div>
      )}

      {creatingNew ? (
        <div className={uniqueOptions.length > 0 ? 'mt-2 flex items-center gap-1.5' : ''}>
          <input
            ref={inputRef}
            type="text"
            required={required}
            maxLength={maxLength}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={newPlaceholder}
            className="w-full min-h-[48px] px-3.5 py-1.5 leading-[2] text-base sm:text-sm bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] placeholder:text-[#7C808B] dark:placeholder:text-[#7A808E] border border-amber-500/60 dark:border-amber-400/60 rounded-xl focus:outline-none focus:border-amber-500 dark:focus:border-amber-400 transition-colors"
          />
          {uniqueOptions.length > 0 && (
            <button
              type="button"
              aria-label="Use existing option"
              onClick={handleCancelNew}
              className="w-10 h-[48px] rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29] hover:bg-[#E2DFD5] dark:hover:bg-[#232836] text-[#646873] dark:text-[#9499A6] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      ) : (
        required && (
          <input
            type="text"
            tabIndex={-1}
            required
            value={value}
            onChange={() => {}}
            aria-hidden="true"
            className="sr-only"
          />
        )
      )}
    </div>
  );
}
