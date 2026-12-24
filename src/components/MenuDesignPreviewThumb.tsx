import type { MenuDesignId } from '../types';

interface MenuDesignPreviewThumbProps {
  designId: MenuDesignId;
  active?: boolean;
}

export function MenuDesignPreviewThumb({
  designId,
  active = false,
}: MenuDesignPreviewThumbProps) {
  const accentBar = active
    ? 'bg-amber-500 dark:bg-amber-400'
    : 'bg-[#141720]/75 dark:bg-white/60';
  const mutedLine = 'bg-[#D8D4CA] dark:bg-white/15';
  const softBlock = 'bg-[#E5E3DC] dark:bg-white/10';
  const cardBg = 'bg-white dark:bg-[#181C24] border border-[#E5E3DC] dark:border-white/[0.08]';

  if (designId === 'editorial') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F5F4F0] dark:bg-[#0F1218] border border-[#E5E3DC]/80 dark:border-white/[0.06] p-1.5 flex flex-col gap-1.5">
        <div className="h-9 rounded-lg bg-[#141720] dark:bg-[#1F2430] relative flex flex-col items-center justify-center gap-1 px-2">
          <div className="w-12 h-1.5 rounded-full bg-white/90" />
          <div className="w-5 h-0.5 rounded-full bg-amber-400" />
          <div className="w-8 h-1 rounded-full bg-white/45" />
        </div>
        <div className="flex items-center justify-center gap-2 border-b border-[#E5E3DC] dark:border-white/[0.08] pb-0.5">
          <div className={`w-6 h-0.5 rounded-full ${accentBar}`} />
          <div className={`w-5 h-0.5 rounded-full ${mutedLine}`} />
          <div className={`w-5 h-0.5 rounded-full ${mutedLine}`} />
        </div>
        <div className={`flex-1 rounded-lg overflow-hidden ${cardBg} flex flex-col`}>
          <div className={`h-5 ${softBlock}`} />
          <div className="px-1.5 py-1 flex items-center justify-between">
            <div className="w-10 h-1 rounded-full bg-[#141720]/70 dark:bg-white/65" />
            <div className={`w-5 h-1.5 rounded-full ${accentBar}`} />
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'grid') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F5F4F0] dark:bg-[#0F1218] border border-[#E5E3DC]/80 dark:border-white/[0.06] p-1.5 flex flex-col gap-1.5">
        <div className="flex items-center gap-1.5 px-0.5">
          <div className={`w-5 h-5 rounded-md ${accentBar} shrink-0`} />
          <div className="space-y-1 flex-1 min-w-0">
            <div className="w-10 h-1.5 rounded-full bg-[#141720]/75 dark:bg-white/75" />
            <div className={`w-7 h-1 rounded-full ${mutedLine}`} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-1.5 flex-1">
          {[0, 1].map((idx) => (
            <div key={idx} className={`rounded-lg overflow-hidden ${cardBg} flex flex-col`}>
              <div className={`flex-1 ${softBlock} relative`}>
                <span className={`absolute bottom-1 right-1 w-3 h-3 rounded-full ${accentBar}`} />
              </div>
              <div className="p-1 space-y-0.5">
                <div className="w-8 h-1 rounded-full bg-[#141720]/70 dark:bg-white/65" />
                <div className={`w-5 h-1 rounded-full ${mutedLine}`} />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'minimal') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-white dark:bg-[#11141B] border border-[#E5E3DC]/80 dark:border-white/[0.06] p-2 flex flex-col gap-1.5">
        <div className="border-y border-[#141720]/20 dark:border-white/15 py-1 flex flex-col items-center gap-0.5">
          <div className="w-11 h-1.5 rounded-full bg-[#141720]/80 dark:bg-white/80" />
          <div className={`w-7 h-0.5 rounded-full ${mutedLine}`} />
        </div>
        <div className="flex-1 divide-y divide-[#EFECE6] dark:divide-white/[0.06] flex flex-col justify-between">
          {[0, 1].map((idx) => (
            <div key={idx} className="flex items-center justify-between gap-2 py-0.5">
              <div className="space-y-1 flex-1 min-w-0">
                <div className="w-10 h-1.5 rounded-full bg-[#141720]/75 dark:bg-white/70" />
                <div className={`w-7 h-1 rounded-full ${mutedLine}`} />
              </div>
              <div className={`w-5 h-5 rounded-md ${softBlock} shrink-0`} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Classic (Default)
  return (
    <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F5F4F0] dark:bg-[#0F1218] border border-[#E5E3DC]/80 dark:border-white/[0.06] p-1.5 flex flex-col gap-1.5">
      <div className="h-7 rounded-lg bg-[#141720]/85 dark:bg-[#232836] px-2 flex items-end pb-1">
        <div className="w-10 h-1.5 rounded-full bg-white/85" />
      </div>
      <div className={`flex-1 rounded-lg ${cardBg} p-1.5 flex flex-col justify-between`}>
        <div className="flex items-center gap-1.5">
          <div className={`w-6 h-6 rounded-md ${softBlock} shrink-0`} />
          <div className="space-y-1 flex-1 min-w-0">
            <div className="w-10 h-1.5 rounded-full bg-[#141720]/75 dark:bg-white/70" />
            <div className={`w-7 h-1 rounded-full ${mutedLine}`} />
          </div>
        </div>
        <div className="flex items-center justify-between pt-0.5 border-t border-[#EFECE6] dark:border-white/[0.06]">
          <div className={`w-6 h-1 rounded-full ${mutedLine}`} />
          <div className={`w-6 h-2 rounded ${accentBar}`} />
        </div>
      </div>
    </div>
  );
}
