import { useState } from 'react';
import { Utensils } from 'lucide-react';

interface FoodImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export function FoodImage({ src, alt, className = 'w-full h-full object-cover', fallbackTitle }: FoodImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#ECEAE3] to-[#E2DFD5] dark:from-[#1B1F29] dark:to-[#13161D] text-[#646873] dark:text-[#9499A6] p-3 text-center select-none"
        role="img"
        aria-label={alt}
      >
        <Utensils className="w-5 h-5 text-amber-600/70 dark:text-amber-400/70 mb-1.5 shrink-0" />
        <span className="text-[11px] font-semibold text-[#4A4E59] dark:text-[#C8CCD6] line-clamp-2 max-w-[16ch]">
          {fallbackTitle || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
