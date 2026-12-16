import { WifiOff } from 'lucide-react';
import type { Lang } from '../types';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface OfflineIndicatorProps {
  lang: Lang;
}

export function OfflineIndicator({ lang }: OfflineIndicatorProps) {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 inline-flex items-center gap-2 rounded-lg bg-[#111827] border border-neutral-700 px-3.5 py-2 text-xs font-medium text-white shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
      <span>
        {lang === 'my'
          ? 'အင်တာနက်ပြတ်တောက်နေပါသည် — သိမ်းထားသောအချက်အလက်များ ပြသနေသည်'
          : 'Offline mode — showing cached app resources'}
      </span>
    </div>
  );
}
