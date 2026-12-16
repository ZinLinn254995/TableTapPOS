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
        className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-neutral-100 to-neutral-200/80 dark:from-zinc-800 dark:to-zinc-900 text-neutral-500 dark:text-zinc-400 p-4 text-center select-none"
        role="img"
        aria-label={alt}
      >
        <Utensils className="w-6 h-6 text-neutral-400 dark:text-zinc-500 mb-2" />
        <span className="text-xs font-medium text-neutral-600 dark:text-zinc-300 line-clamp-2 max-w-[16ch]">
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
