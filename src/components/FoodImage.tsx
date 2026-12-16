import { useEffect, useState } from 'react';
import { Utensils } from 'lucide-react';
import {
  getCachedGalleryDataUrl,
  isGalleryRef,
  resolveGalleryImageUrl,
} from '../services/firestoreService';

interface FoodImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export function FoodImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackTitle,
}: FoodImageProps) {
  const isGallery = isGalleryRef(src);
  const [resolvedSrc, setResolvedSrc] = useState<string | null>(() => {
    if (!src) return null;
    if (!isGallery) return src;
    return getCachedGalleryDataUrl(src);
  });
  const [loadingGallery, setLoadingGallery] = useState<boolean>(() => {
    if (!src || !isGallery) return false;
    return !getCachedGalleryDataUrl(src);
  });
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);

    if (!src) {
      setResolvedSrc(null);
      setLoadingGallery(false);
      return;
    }

    if (!isGalleryRef(src)) {
      setResolvedSrc(src);
      setLoadingGallery(false);
      return;
    }

    const cached = getCachedGalleryDataUrl(src);
    if (cached) {
      setResolvedSrc(cached);
      setLoadingGallery(false);
      return;
    }

    let cancelled = false;
    setResolvedSrc(null);
    setLoadingGallery(true);

    void resolveGalleryImageUrl(src).then((dataUrl) => {
      if (cancelled) return;
      setResolvedSrc(dataUrl);
      setLoadingGallery(false);
      if (!dataUrl) {
        setFailed(true);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [src]);

  if (loadingGallery) {
    return (
      <div
        className="w-full h-full bg-[#ECEAE3] dark:bg-[#1B1F29] animate-pulse"
        role="img"
        aria-label={alt}
      />
    );
  }

  if (!resolvedSrc || failed) {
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
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
