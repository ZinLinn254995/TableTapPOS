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

  if (designId === 'spotlight') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F5F4F0] dark:bg-[#0F1218] border border-[#E5E3DC]/80 dark:border-white/[0.06] p-1.5 flex flex-col gap-1.5">
        <div className={`rounded-lg ${cardBg} p-1 flex items-center gap-1.5`}>
          <div className={`w-7 h-7 rounded-md ${softBlock} shrink-0`} />
          <div className="space-y-1 flex-1 min-w-0">
            <div className="w-11 h-1.5 rounded-full bg-[#141720]/80 dark:bg-white/80" />
            <div className={`w-8 h-1 rounded-full ${mutedLine}`} />
          </div>
          <div className={`w-4 h-4 rounded-full ${accentBar} shrink-0`} />
        </div>
        <div className="grid grid-cols-2 gap-1.5 flex-1">
          {[0, 1].map((idx) => (
            <div key={idx} className={`rounded-lg overflow-hidden ${cardBg} flex flex-col`}>
              <div className={`flex-1 ${softBlock}`} />
              <div className="px-1 py-0.5 flex items-center justify-between">
                <div className="w-6 h-1 rounded-full bg-[#141720]/70 dark:bg-white/65" />
                <div className={`w-2.5 h-2.5 rounded-full ${accentBar}`} />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'express') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F5F4F0] dark:bg-[#0F1218] border border-[#E5E3DC]/80 dark:border-white/[0.06] p-1.5 flex flex-col gap-1.5">
        <div className={`rounded-lg ${cardBg} overflow-hidden shrink-0`}>
          <div className={`h-1 w-full ${accentBar}`} />
          <div className="px-1.5 py-1 flex items-center justify-between gap-1">
            <div className="w-11 h-1.5 rounded-full bg-[#141720]/80 dark:bg-white/80" />
            <div className="w-5 h-1.5 rounded-full bg-emerald-500/70" />
          </div>
        </div>
        <div className={`flex-1 rounded-lg ${cardBg} divide-y divide-[#EFECE6] dark:divide-white/[0.06] px-1.5 flex flex-col justify-between`}>
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="flex items-center gap-1.5 py-0.5">
              <div className={`w-3.5 h-3.5 rounded ${softBlock} shrink-0`} />
              <div className="flex-1 h-1 rounded-full bg-[#141720]/70 dark:bg-white/65" />
              <div className={`w-3 h-3 rounded-md ${accentBar} shrink-0`} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'gallery') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F5F4F0] dark:bg-[#0F1218] border border-[#E5E3DC]/80 dark:border-white/[0.06] p-1.5 flex flex-col gap-1.5">
        <div className="flex items-center justify-between px-0.5">
          <div className="w-12 h-1.5 rounded-full bg-[#141720]/80 dark:bg-white/80" />
          <div className="w-3.5 h-1.5 rounded-full bg-emerald-500/75" />
        </div>
        <div className={`h-6 rounded-md ${softBlock} shrink-0`} />
        <div className="flex gap-1.5 flex-1 overflow-hidden">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className={`w-[38%] shrink-0 rounded-lg overflow-hidden ${cardBg} flex flex-col`}
            >
              <div className={`flex-1 ${softBlock} relative`}>
                <span className="absolute top-1 right-1 w-4 h-1.5 rounded-full bg-white/85 dark:bg-[#0B0D11]/80" />
              </div>
              <div className="px-1 py-0.5 flex items-center justify-between gap-0.5">
                <div className="w-6 h-1 rounded-full bg-[#141720]/70 dark:bg-white/65" />
                <div className={`w-2 h-2 rounded-full ${accentBar} shrink-0`} />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'notebook') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#FAF8F2] dark:bg-[#15181F] border border-[#E2DDD0] dark:border-white/[0.1] p-2 flex flex-col gap-1.5">
        <div className="flex flex-col items-center gap-0.5 border-b border-double border-[#C9C2B2] dark:border-white/20 pb-1">
          <div className={`w-3.5 h-3.5 rounded-full ${accentBar} opacity-90`} />
          <div className="w-10 h-1 rounded-full bg-[#141720]/80 dark:bg-white/80" />
        </div>
        <div className="flex-1 flex flex-col justify-between py-0.5">
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="flex items-center gap-1">
              <div className="w-8 h-1 rounded-full bg-[#141720]/75 dark:bg-white/70 shrink-0" />
              <div className="flex-1 border-b border-dotted border-[#B8B09E] dark:border-white/25" />
              <div className={`w-4 h-1 rounded-full ${accentBar} shrink-0`} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'split') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F5F4F0] dark:bg-[#0F1218] border border-[#E5E3DC]/80 dark:border-white/[0.06] p-1.5 flex flex-col gap-1.5">
        <div className="border-l-2 border-amber-500 pl-1.5 py-0.5 space-y-0.5 shrink-0">
          <div className="w-12 h-1.5 rounded-full bg-[#141720]/80 dark:bg-white/80" />
          <div className={`w-8 h-1 rounded-full ${mutedLine}`} />
        </div>
        <div className={`flex-1 rounded-lg overflow-hidden ${cardBg} flex`}>
          <div className={`w-[42%] ${softBlock}`} />
          <div className="flex-1 p-1 flex flex-col justify-between">
            <div className="w-8 h-1 rounded-full bg-[#141720]/70 dark:bg-white/65" />
            <div className={`w-5 h-1.5 rounded ${accentBar}`} />
          </div>
        </div>
        <div className={`flex-1 rounded-lg overflow-hidden ${cardBg} flex flex-row-reverse`}>
          <div className={`w-[42%] ${softBlock}`} />
          <div className="flex-1 p-1 flex flex-col justify-between">
            <div className="w-8 h-1 rounded-full bg-[#141720]/70 dark:bg-white/65" />
            <div className={`w-5 h-1.5 rounded ${accentBar}`} />
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'zen') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F5F4F0] dark:bg-[#0F1218] border border-[#E5E3DC]/80 dark:border-white/[0.06] p-1.5 flex flex-col gap-1.5">
        <div className="h-6 rounded-lg bg-[#141720] dark:bg-[#1F2430] px-1.5 flex items-center justify-between shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-white/85" />
          <div className={`w-3.5 h-3.5 rounded ${softBlock} opacity-40`} />
        </div>
        <div className="grid grid-cols-2 gap-1.5 flex-1">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="rounded-lg bg-[#1B1F29] dark:bg-[#232836] relative overflow-hidden p-1 flex flex-col justify-end"
            >
              <div className="flex items-center justify-between gap-1">
                <div className="space-y-0.5 flex-1 min-w-0">
                  <div className="w-8 h-1 rounded-full bg-white/85" />
                  <div className="w-5 h-1 rounded-full bg-amber-400" />
                </div>
                <div className="w-2.5 h-2.5 rounded-full bg-amber-400 shrink-0" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'polaroid') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F5F4F0] dark:bg-[#0F1218] border border-[#E5E3DC]/80 dark:border-white/[0.06] p-1.5 flex flex-col gap-1.5">
        <div className="flex flex-col items-center gap-0.5 shrink-0">
          <div className={`w-5 h-5 rounded-full ${softBlock} border border-amber-500/40`} />
          <div className="w-10 h-1 rounded-full bg-[#141720]/80 dark:bg-white/80" />
        </div>
        <div className="grid grid-cols-2 gap-1.5 flex-1">
          {[0, 1].map((idx) => (
            <div key={idx} className={`rounded-lg ${cardBg} p-1 flex flex-col gap-1`}>
              <div className={`flex-1 rounded ${softBlock}`} />
              <div className="flex flex-col items-center gap-0.5">
                <div className="w-7 h-1 rounded-full bg-[#141720]/70 dark:bg-white/65" />
                <div className={`w-4 h-1 rounded-full ${accentBar}`} />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'ribbon') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F5F4F0] dark:bg-[#0F1218] border border-[#E5E3DC]/80 dark:border-white/[0.06] p-1.5 flex flex-col gap-1.5">
        <div className={`rounded-lg ${cardBg} px-1.5 py-1 border-b border-dashed border-[#C9C2B2] flex items-center justify-between shrink-0`}>
          <div className="w-10 h-1.5 rounded-full bg-[#141720]/80 dark:bg-white/80" />
          <div className={`w-4 h-1.5 rounded ${accentBar}`} />
        </div>
        <div className={`flex-1 rounded-lg ${cardBg} divide-y divide-[#EFECE6] dark:divide-white/[0.06] px-1.5 flex flex-col justify-between`}>
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="flex items-center gap-1.5 py-0.5">
              <div className={`w-2.5 h-1.5 rounded-sm ${accentBar} shrink-0`} />
              <div className="flex-1 h-1 rounded-full bg-[#141720]/70 dark:bg-white/65" />
              <div className={`w-3.5 h-3.5 rounded ${softBlock} shrink-0`} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'tasting') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#FAF8F3] dark:bg-[#14171E] border border-[#E2DDD0] dark:border-white/[0.08] p-1.5 flex flex-col gap-1.5">
        <div className="rounded-lg border border-double border-[#CFC7B5] dark:border-white/20 px-2 py-1 flex flex-col items-center gap-0.5 shrink-0">
          <div className="w-5 h-0.5 rounded-full bg-amber-500/80" />
          <div className="w-12 h-1.5 rounded-full bg-[#141720]/80 dark:bg-white/80" />
        </div>
        <div className="flex-1 flex flex-col justify-between gap-1">
          {[0, 1].map((idx) => (
            <div key={idx} className={`flex-1 rounded-lg ${cardBg} px-1.5 py-1 flex items-center gap-1.5`}>
              <div className={`w-6 h-6 rounded-full ${softBlock} border border-amber-500/35 shrink-0`} />
              <div className="flex-1 space-y-1 min-w-0">
                <div className="w-10 h-1 rounded-full bg-[#141720]/75 dark:bg-white/70" />
                <div className={`w-6 h-1 rounded-full ${mutedLine}`} />
              </div>
              <div className={`w-4 h-1.5 rounded-full ${accentBar} shrink-0`} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'mosaic') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F5F4F0] dark:bg-[#0F1218] border border-[#E5E3DC]/80 dark:border-white/[0.06] p-1.5 flex flex-col gap-1.5">
        <div className={`rounded-lg ${cardBg} p-1 flex items-center justify-between gap-1.5 shrink-0`}>
          <div className="flex items-center gap-1 min-w-0">
            <div className="w-1.5 h-3 rounded-full bg-amber-500 shrink-0" />
            <div className="w-10 h-1.5 rounded-full bg-[#141720]/80 dark:bg-white/80" />
          </div>
          <div className={`w-6 h-3 rounded ${softBlock} shrink-0`} />
        </div>
        <div className={`rounded-lg overflow-hidden ${cardBg} h-7 flex shrink-0`}>
          <div className={`w-[42%] ${softBlock}`} />
          <div className="flex-1 p-1 flex items-center justify-between gap-1">
            <div className="space-y-0.5 flex-1">
              <div className="w-9 h-1 rounded-full bg-[#141720]/75 dark:bg-white/70" />
              <div className={`w-6 h-1 rounded-full ${mutedLine}`} />
            </div>
            <div className={`w-3 h-3 rounded-full ${accentBar} shrink-0`} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-1.5 flex-1">
          {[0, 1].map((idx) => (
            <div key={idx} className={`rounded-lg overflow-hidden ${cardBg} flex`}>
              <div className={`w-[40%] ${softBlock}`} />
              <div className="flex-1 p-1 flex flex-col justify-between">
                <div className="w-6 h-1 rounded-full bg-[#141720]/70 dark:bg-white/65" />
                <div className={`w-4 h-1 rounded-full ${accentBar}`} />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'slate') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#0E1117] border border-white/[0.1] p-1.5 flex flex-col gap-1.5">
        <div className="rounded-lg bg-[#171B24] border border-white/[0.08] overflow-hidden shrink-0">
          <div className="h-0.5 w-full bg-amber-400" />
          <div className="px-1.5 py-1 flex items-center justify-between gap-1">
            <div className="w-11 h-1.5 rounded-full bg-white/85" />
            <div className="w-4 h-3 rounded bg-white/15 shrink-0" />
          </div>
        </div>
        <div className="flex-1 flex flex-col justify-between gap-1">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="flex-1 rounded-lg bg-[#171B24] border border-white/[0.08] px-1.5 py-1 flex items-center gap-1.5"
            >
              <div className="w-5 h-5 rounded-md bg-white/12 shrink-0" />
              <div className="flex-1 space-y-1 min-w-0">
                <div className="w-10 h-1 rounded-full bg-white/80" />
                <div className="w-6 h-1 rounded-full bg-amber-400/90" />
              </div>
              <div className="w-3.5 h-3.5 rounded-md bg-amber-400 shrink-0" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'lookbook') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-white dark:bg-[#11141B] border border-[#E5E3DC]/80 dark:border-white/[0.06] p-1.5 flex flex-col gap-1.5">
        <div className="border-b border-[#E5E3DC] dark:border-white/[0.1] pb-1 px-0.5 flex items-end justify-between shrink-0">
          <div className="w-12 h-1.5 rounded-full bg-[#141720]/85 dark:bg-white/85" />
          <div className="w-3 h-2 rounded-sm bg-amber-500/80" />
        </div>
        <div className="grid grid-cols-2 gap-1.5 flex-1">
          {[0, 1].map((idx) => (
            <div key={idx} className="flex flex-col gap-1">
              <div className={`flex-1 rounded-lg ${softBlock} relative`}>
                <span className="absolute bottom-1 left-1 w-5 h-1.5 rounded-full bg-white/90 dark:bg-[#0B0D11]/85" />
              </div>
              <div className="flex items-center justify-between gap-1 px-0.5">
                <div className="w-7 h-1 rounded-full bg-[#141720]/75 dark:bg-white/70" />
                <div className={`w-2.5 h-2.5 rounded-full ${accentBar} shrink-0`} />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'nordic') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F1F5FB] dark:bg-[#0F1623] border border-[#D4DFEF] dark:border-blue-900/50 p-1.5 flex flex-col gap-1.5">
        <div className="rounded-lg bg-[#0F2447] px-1.5 py-1 flex items-center justify-between shrink-0">
          <div className="w-11 h-1.5 rounded-full bg-white/90" />
          <div className="w-4 h-1.5 rounded-full bg-blue-400" />
        </div>
        <div className="flex-1 flex flex-col gap-1 justify-between">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="flex-1 rounded-lg bg-white dark:bg-[#151F30] border border-[#D8E2F0] dark:border-blue-900/40 px-1.5 py-1 flex items-center gap-1.5"
            >
              <div className="flex-1 space-y-1 min-w-0">
                <div className="w-10 h-1 rounded-full bg-[#0F2447]/80 dark:bg-blue-100/80" />
                <div className="w-6 h-1.5 rounded-full bg-blue-600/20 dark:bg-blue-400/30" />
              </div>
              <div className="w-5 h-5 rounded-md bg-[#DCE6F5] dark:bg-blue-950/80 shrink-0" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'pop') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#FFF6F3] dark:bg-[#181415] border-2 border-[#141720] dark:border-white/75 p-1.5 flex flex-col gap-1.5">
        <div className="rounded-md bg-[#E14D3A] border border-[#141720] px-1.5 py-1 flex items-center justify-between shrink-0 shadow-[2px_2px_0_#141720]">
          <div className="w-11 h-1.5 rounded-sm bg-white" />
          <div className="w-4 h-1.5 rounded-sm bg-[#141720]" />
        </div>
        <div className="flex-1 flex flex-col gap-1 justify-between">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="flex-1 rounded-md bg-white dark:bg-[#231C1E] border border-[#141720] dark:border-white/70 px-1 py-0.5 flex items-center gap-1.5 shadow-[2px_2px_0_#141720] dark:shadow-[2px_2px_0_rgba(255,255,255,0.2)]"
            >
              <div className="w-5 h-5 rounded-sm bg-[#F2D5CF] dark:bg-rose-900/50 border border-[#141720] shrink-0 relative">
                <span className="absolute -bottom-0.5 -left-0.5 w-3 h-1.5 bg-[#E14D3A] border border-[#141720]" />
              </div>
              <div className="flex-1 h-1 rounded-sm bg-[#141720] dark:bg-white/85" />
              <div className="w-4 h-3 rounded-sm bg-[#E14D3A] border border-[#141720] shrink-0" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'sakura') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#FDF6F7] dark:bg-[#1A1316] border border-[#EED8DD] dark:border-rose-900/45 p-1.5 flex flex-col gap-1.5">
        <div className="rounded-xl bg-white dark:bg-[#23191D] border border-[#EED8DD] dark:border-rose-900/40 px-2 py-1 flex items-center justify-between shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-[#6E263B] dark:bg-rose-200" />
          <div className="w-3.5 h-3.5 rounded-full bg-[#F7E0E6] dark:bg-rose-900/60" />
        </div>
        <div className="grid grid-cols-2 gap-1.5 flex-1">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="rounded-xl bg-white dark:bg-[#23191D] border border-[#EED8DD] dark:border-rose-900/40 p-1 flex flex-col gap-1"
            >
              <div className="flex-1 rounded-lg bg-[#F4E1E6] dark:bg-rose-950/70 relative">
                <span className="absolute top-1 right-1 w-4 h-1.5 rounded-full bg-white/95 dark:bg-[#1A1316]/85" />
              </div>
              <div className="w-full h-2 rounded-full bg-[#C24163]/20 dark:bg-rose-400/30" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'saffron') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#FCF7F2] dark:bg-[#191310] border border-[#E9D6C5] dark:border-orange-900/45 p-1.5 flex flex-col gap-1.5">
        <div className="rounded-lg bg-white dark:bg-[#221914] border border-[#E9D6C5] dark:border-orange-900/40 border-l-[3px] border-l-[#C2410C] px-1.5 py-1 flex items-center justify-between shrink-0">
          <div className="w-11 h-1.5 rounded-full bg-[#431407] dark:bg-orange-100" />
          <div className="w-4 h-1.5 rounded bg-[#C2410C]/20 dark:bg-orange-500/30" />
        </div>
        <div className="flex-1 rounded-lg overflow-hidden bg-white dark:bg-[#221914] border border-[#E9D6C5] dark:border-orange-900/40 flex flex-col">
          <div className="h-7 bg-[#EEDAC9] dark:bg-orange-950/70 relative">
            <span className="absolute -bottom-1.5 right-1.5 w-3.5 h-3.5 rounded-full bg-[#C2410C] border border-white dark:border-[#221914]" />
          </div>
          <div className="flex-1 px-1.5 py-1 flex flex-col justify-center gap-0.5">
            <div className="w-12 h-1 rounded-full bg-[#431407]/80 dark:bg-orange-100/80" />
            <div className="w-6 h-1 rounded-full bg-[#C2410C]" />
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'lavender') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F7F5FC] dark:bg-[#15121D] border border-[#E2DAF2] dark:border-violet-900/50 p-1.5 flex flex-col gap-1.5">
        <div className="rounded-lg bg-white dark:bg-[#1E1929] border border-[#E2DAF2] dark:border-violet-900/40 p-1 flex items-center gap-1.5 shrink-0">
          <div className="w-5 h-5 rounded-md bg-[#4C1D95] shrink-0" />
          <div className="flex-1 space-y-0.5 min-w-0">
            <div className="w-10 h-1.5 rounded-full bg-[#2E1065] dark:bg-violet-100" />
            <div className="w-6 h-1 rounded-full bg-[#C4B5FD] dark:bg-violet-600" />
          </div>
        </div>
        <div className="flex-1 flex flex-col gap-1 justify-between">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="flex-1 rounded-lg bg-white dark:bg-[#1E1929] border border-[#E7E0F4] dark:border-violet-900/40 px-1.5 py-0.5 flex items-center gap-1.5"
            >
              <div className="w-4 h-4 rounded-lg bg-[#E4DBF7] dark:bg-violet-950 shrink-0" />
              <div className="flex-1 h-1 rounded-full bg-[#2E1065]/75 dark:bg-violet-100/75" />
              <div className="w-3 h-3 rounded-md bg-[#6D28D9] dark:bg-violet-400 shrink-0" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'citrus') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#FFFBEF] dark:bg-[#1B170F] border border-[#F1DFAA] dark:border-amber-900/45 p-1.5 flex flex-col gap-1.5">
        <div className="rounded-lg bg-[#F5C542] px-2 py-1 flex items-center justify-between shrink-0">
          <div className="w-11 h-1.5 rounded-full bg-[#2B2118]" />
          <div className="w-3.5 h-3.5 rounded-full bg-white/85" />
        </div>
        <div className="grid grid-cols-2 gap-1.5 flex-1">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="rounded-lg overflow-hidden border border-[#F1DFAA] dark:border-amber-900/40 flex flex-col"
            >
              <div className="flex-1 bg-[#F7E8BD] dark:bg-amber-950/60" />
              <div className="bg-[#FFF4D2] dark:bg-[#282115] px-1 py-0.5 flex items-center justify-between gap-1">
                <div className="w-6 h-1 rounded-full bg-[#2B2118]/80 dark:bg-amber-100/80" />
                <div className="w-2.5 h-2.5 rounded bg-[#2B2118] dark:bg-amber-400 shrink-0" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'obsidian') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F0F8F8] dark:bg-[#0D191B] border border-[#CBE4E2] dark:border-teal-900/50 p-1.5 flex flex-col gap-1.5">
        <div className="rounded-t-lg rounded-b-2xl bg-[#115E59] px-2 py-1.5 flex items-center justify-between shrink-0">
          <div className="w-11 h-1.5 rounded-full bg-white/90" />
          <div className="w-4 h-4 rounded-full bg-teal-300/30 border border-teal-200/40" />
        </div>
        <div className="grid grid-cols-2 gap-1.5 flex-1">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="rounded-xl overflow-hidden bg-white dark:bg-[#132426] border border-[#CBE4E2] dark:border-teal-900/45 flex flex-col justify-between p-1"
            >
              <div className="w-6 h-5 rounded-br-xl rounded-tl-md bg-[#CFE8E6] dark:bg-teal-900/60" />
              <div className="flex items-center justify-between gap-1">
                <div className="w-6 h-1 rounded-full bg-[#134E4A]/80 dark:bg-teal-100/80" />
                <div className="w-2.5 h-2.5 rounded-full bg-[#0F766E] dark:bg-teal-400 shrink-0" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'espresso') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F6F1EA] dark:bg-[#181410] border border-[#DED2C2] dark:border-stone-700/60 p-1.5 flex flex-col gap-1.5">
        <div className="border-y border-[#BFA98E] dark:border-stone-600 py-1 flex flex-col items-center gap-0.5 shrink-0">
          <div className="w-12 h-1.5 rounded-full bg-[#3E2723] dark:bg-[#F3E7D8]" />
          <div className="w-6 h-0.5 rounded-full bg-[#8D6E63]" />
        </div>
        <div className="flex-1 flex flex-col gap-1 justify-between">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="flex-1 rounded-lg bg-white dark:bg-[#231D18] border border-[#E2D6C7] dark:border-stone-700/50 px-1.5 py-0.5 flex items-center gap-1.5"
            >
              <div className="w-4 h-4 rounded bg-[#E6D9C9] dark:bg-stone-700 shrink-0" />
              <div className="flex-1 h-1 rounded-full bg-[#3E2723]/75 dark:bg-[#EFE2D2]/75" />
              <div className="w-6 h-2.5 rounded-full bg-[#3E2723] dark:bg-[#D7B899] shrink-0" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'monochrome') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-white dark:bg-[#0D0D0E] border border-[#141414] dark:border-white/70 flex flex-col">
        <div className="px-2 py-1.5 border-b border-[#141414] dark:border-white/40 flex items-center justify-between shrink-0">
          <div className="w-12 h-1.5 bg-[#0A0A0A] dark:bg-white" />
          <div className="w-4 h-1.5 bg-[#0A0A0A]/30 dark:bg-white/30" />
        </div>
        <div className="flex-1 grid grid-cols-2 divide-x divide-[#141414]/20 dark:divide-white/20">
          {[0, 1].map((idx) => (
            <div key={idx} className="p-1.5 flex flex-col gap-1">
              <div className="flex-1 bg-[#EAEAEA] dark:bg-white/10" />
              <div className="flex items-center justify-between gap-1">
                <div className="w-7 h-1 bg-[#0A0A0A] dark:bg-white/90" />
                <div className="w-2.5 h-2.5 bg-[#0A0A0A] dark:bg-white shrink-0" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'jade') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#FBF6EF] dark:bg-[#191211] border border-[#C8A252] dark:border-[#C8A252]/55 p-1.5 flex flex-col gap-1.5">
        <div className="rounded-md bg-[#8C1D18] border border-[#C8A252]/70 px-2 py-1 flex items-center justify-between shrink-0">
          <div className="w-11 h-1.5 rounded-full bg-[#FBF6EF]" />
          <div className="w-3.5 h-1.5 rounded-sm bg-[#E6C97E]" />
        </div>
        <div className="flex-1 flex flex-col gap-1 justify-between">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="flex-1 rounded-md bg-white dark:bg-[#231918] border border-[#DEC99A] dark:border-[#C8A252]/35 px-1.5 py-0.5 flex items-center gap-1.5"
            >
              <div className="w-4 h-4 rounded-sm bg-[#F2E4CE] dark:bg-[#3A2825] border border-[#C8A252]/60 shrink-0" />
              <div className="flex-1 h-1 rounded-full bg-[#4A1715]/80 dark:bg-[#F5E6D3]/80" />
              <div className="w-3.5 h-2.5 rounded-sm bg-[#8C1D18] shrink-0" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'indigo') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F4F4FC] dark:bg-[#111221] border border-[#D7D9F2] dark:border-indigo-900/50 p-1.5 flex flex-col gap-1.5">
        <div className="rounded-lg bg-white dark:bg-[#191B30] border border-[#D7D9F2] dark:border-indigo-900/45 p-1 flex items-center gap-1.5 shrink-0">
          <div className="w-5 h-5 rounded-md bg-[#4338CA] shrink-0" />
          <div className="flex-1 h-1.5 rounded-full bg-[#1E1B4B]/85 dark:bg-indigo-100/85" />
        </div>
        <div className="grid grid-cols-2 gap-1.5 flex-1">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="rounded-lg bg-white dark:bg-[#191B30] border border-[#D7D9F2] dark:border-indigo-900/45 p-1 flex flex-col gap-1"
            >
              <div className="flex-1 rounded bg-[#E0E2F8] dark:bg-indigo-950/70" />
              <div className="h-2.5 rounded overflow-hidden flex">
                <div className="flex-1 bg-[#EEF0FC] dark:bg-indigo-950" />
                <div className="w-3 bg-[#4338CA] dark:bg-indigo-400" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'sand') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F5F2EC] dark:bg-[#161513] border border-[#DED8CE] dark:border-stone-700/60 p-1.5 flex flex-col gap-1.5">
        <div className="border-b border-[#CFC7B9] dark:border-stone-600 pb-1 px-0.5 flex items-center justify-between shrink-0">
          <div className="w-12 h-1.5 rounded-full bg-[#3F3A32] dark:bg-stone-100" />
          <div className="w-4 h-1 rounded-full bg-[#8A6D46]" />
        </div>
        <div className="flex-1 flex flex-col gap-1 justify-between">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="flex-1 rounded-lg bg-[#FCFBF8] dark:bg-[#1F1D1A] border border-[#E2DCD1] dark:border-stone-700/50 px-1.5 py-0.5 flex items-center gap-1.5"
            >
              <div className="flex-1 space-y-1 min-w-0">
                <div className="w-10 h-1 rounded-full bg-[#3F3A32]/80 dark:bg-stone-100/80" />
                <div className="w-5 h-1 rounded-full bg-[#8A6D46]" />
              </div>
              <div className="w-7 h-5 rounded bg-[#E6E0D6] dark:bg-stone-700 shrink-0" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'olive') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F8F7F2] dark:bg-[#171813] border border-[#DDDCD0] dark:border-stone-700/60 p-1.5 flex flex-col gap-1.5">
        <div className="rounded-xl bg-white dark:bg-[#21231C] border border-[#DDDCD0] dark:border-stone-700/50 px-2 py-1 flex items-center gap-1.5 shrink-0">
          <div className="w-3 h-3 rounded-full bg-[#4D5D2E] dark:bg-[#9CB268] shrink-0" />
          <div className="w-11 h-1.5 rounded-full bg-[#2B311D] dark:bg-[#F2F0E8]" />
        </div>
        <div className="flex-1 flex flex-col gap-1 justify-between">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="flex-1 rounded-lg bg-white dark:bg-[#21231C] border border-[#E2E0D4] dark:border-stone-700/45 border-l-[3px] border-l-[#4D5D2E] dark:border-l-[#9CB268] px-1.5 py-0.5 flex items-center gap-1.5"
            >
              <div className="w-4 h-4 rounded bg-[#E6E5D8] dark:bg-[#313429] shrink-0" />
              <div className="flex-1 h-1 rounded-full bg-[#2B311D]/80 dark:bg-[#F2F0E8]/80" />
              <div className="w-3 h-2.5 rounded-full bg-[#4D5D2E] dark:bg-[#9CB268] shrink-0" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'vermilion') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#FBF8F3] dark:bg-[#181312] border border-[#E6DDD1] dark:border-stone-700/60 p-1.5 flex flex-col gap-1.5">
        <div className="flex items-center justify-between px-1 py-0.5 border-b border-[#1C1917]/15 dark:border-white/15 shrink-0">
          <div className="w-12 h-1.5 rounded-sm bg-[#1C1917] dark:bg-[#FBF8F3]" />
          <div className="w-4 h-4 rounded-sm border border-[#D93829] bg-[#D93829]/12 shrink-0" />
        </div>
        <div className="grid grid-cols-2 gap-1.5 flex-1">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="rounded-lg bg-white dark:bg-[#231B19] border border-[#E6DDD1] dark:border-stone-700/50 overflow-hidden flex flex-col"
            >
              <div className="flex-1 bg-[#EDE4D8] dark:bg-[#332724] relative">
                <span className="absolute top-0.5 left-0.5 w-2.5 h-1.5 rounded-xs bg-[#D93829]" />
              </div>
              <div className="px-1 py-0.5 flex items-center justify-between gap-1">
                <div className="w-6 h-1 rounded-full bg-[#1C1917]/80 dark:bg-[#FBF8F3]/80" />
                <div className="w-2.5 h-2.5 rounded-full bg-[#D93829] shrink-0" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'copper') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#FAF6F1] dark:bg-[#161210] border border-[#E5D7C8] dark:border-stone-700/60 border-t-[3px] border-t-[#B4532A] dark:border-t-[#E0895F] p-1.5 flex flex-col gap-1.5">
        <div className="flex items-center justify-between px-1 py-0.5 border-b border-dashed border-[#B4532A]/35 shrink-0">
          <div className="w-11 h-1.5 rounded-full bg-[#2B1D16] dark:bg-[#F7EFE7]" />
          <div className="w-3.5 h-3.5 rounded-full border border-[#B4532A] dark:border-[#E0895F] bg-[#B4532A]/12 shrink-0" />
        </div>
        <div className="grid grid-cols-2 gap-1.5 flex-1">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="rounded-t-[10px] rounded-b-md bg-white dark:bg-[#221B17] border border-[#E5D7C8] dark:border-stone-700/50 overflow-hidden flex flex-col"
            >
              <div className="flex-1 bg-[#EFE1D2] dark:bg-[#342822]" />
              <div className="px-1 py-0.5 border-t border-dashed border-[#B4532A]/35 flex items-center justify-between gap-1">
                <div className="w-6 h-1 rounded-full bg-[#2B1D16]/75 dark:bg-[#F7EFE7]/80" />
                <div className="w-2.5 h-2 rounded-full border border-[#B4532A] dark:border-[#E0895F] shrink-0" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'harbor') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F4F8FA] dark:bg-[#0C161B] border border-[#CFE0E6] dark:border-slate-700/60 p-1.5 flex flex-col gap-1.5">
        <div className="rounded-lg bg-gradient-to-r from-white via-white to-[#DCEEF3] dark:from-[#13222A] dark:via-[#13222A] dark:to-[#1B3A46] border border-[#CFE0E6] dark:border-slate-700/50 px-1.5 py-1 flex items-center gap-1.5 shrink-0">
          <div className="w-3.5 h-3.5 rounded bg-[#0F5C73] dark:bg-[#5CC1D8] shrink-0" />
          <div className="w-11 h-1.5 rounded-full bg-[#0D2229] dark:bg-[#ECF6F9]" />
        </div>
        <div className="flex-1 flex flex-col gap-1 justify-between">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="flex-1 rounded-lg bg-white dark:bg-[#13222A] border border-[#D4E3E9] dark:border-slate-700/50 overflow-hidden flex items-stretch"
            >
              <div className="w-6 bg-[#D6E9EF] dark:bg-[#1E3B46] border-r border-[#0F5C73]/25 shrink-0" />
              <div className="flex-1 px-1.5 flex items-center justify-between gap-1">
                <div className="w-8 h-1 rounded-full bg-[#0D2229]/80 dark:bg-[#ECF6F9]/80" />
                <div className="w-2.5 h-2.5 rounded-full bg-[#0F5C73] dark:bg-[#5CC1D8] shrink-0" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'pistachio') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F5FAF4] dark:bg-[#121812] border border-[#CBE0CC] dark:border-emerald-900/50 p-1.5 flex flex-col gap-1.5">
        <div className="rounded-lg overflow-hidden bg-white dark:bg-[#1A241B] border border-[#CBE0CC] dark:border-emerald-900/45 shrink-0">
          <div className="h-1.5 bg-[repeating-linear-gradient(90deg,#2E7D4F_0,#2E7D4F_6px,#FFFFFF_6px,#FFFFFF_12px)] dark:bg-[repeating-linear-gradient(90deg,#7BD49A_0,#7BD49A_6px,#1A241B_6px,#1A241B_12px)]" />
          <div className="py-1 flex justify-center">
            <div className="w-11 h-1.5 rounded-full bg-[#1C3B26] dark:bg-[#ECF8EE]" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-1.5 flex-1">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="rounded-xl bg-white dark:bg-[#1A241B] border border-[#CBE0CC] dark:border-emerald-900/45 p-1 flex flex-col gap-1"
            >
              <div className="flex-1 rounded-md bg-[#E0F0E2] dark:bg-[#263628]" />
              <div className="h-2 rounded-full bg-[#E5F4E7] dark:bg-[#243B28] border border-[#2E7D4F]/25" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'amber') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#FBF7F0] dark:bg-[#121110] border border-[#E6DAC6] dark:border-amber-900/40 p-1.5 flex flex-col gap-1.5">
        <div className="rounded-lg bg-[#1A1714] border-l-[3px] border-l-[#E5A13E] px-2 py-1 flex items-center justify-between shrink-0">
          <div className="w-11 h-1.5 rounded-full bg-[#FBF6EC]" />
          <div className="w-2 h-2 rounded-full bg-[#E5A13E]" />
        </div>
        <div className="flex-1 flex flex-col gap-1 justify-between">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="flex-1 rounded-lg bg-white dark:bg-[#1D1A17] border border-[#E6DAC6] dark:border-stone-700/60 px-1.5 py-0.5 flex items-center justify-between gap-1.5"
            >
              <div className="space-y-0.5 flex-1">
                <div className="w-6 h-1 rounded-full bg-[#C47E19] dark:bg-[#F3C068]" />
                <div className="w-10 h-1 rounded-full bg-[#1C1917]/80 dark:bg-[#FBF6EC]/80" />
              </div>
              <div className="w-4 h-4 rounded bg-[#E6DAC6] dark:bg-[#2F2924] shrink-0" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'berry') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#FBF5F7] dark:bg-[#181014] border border-[#E7CFD8] dark:border-rose-900/45 p-1.5 flex flex-col gap-1.5">
        <div className="rounded-lg bg-white dark:bg-[#24171E] border border-[#E7CFD8] dark:border-rose-900/40 p-1 flex items-center gap-1.5 shrink-0">
          <div className="w-4 h-5 rounded-md bg-[#7B1E43]/25 dark:bg-[#F07AA7]/30 shrink-0" />
          <div className="space-y-0.5 flex-1">
            <div className="w-10 h-1.5 rounded-full bg-[#7B1E43] dark:bg-[#F07AA7]" />
            <div className="w-6 h-1 rounded-full bg-[#7B1E43]/35 dark:bg-[#F07AA7]/35" />
          </div>
        </div>
        <div className="flex-1 flex flex-col gap-1 justify-between">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="flex-1 rounded-lg bg-white dark:bg-[#24171E] border border-[#E7CFD8] dark:border-rose-900/40 px-1.5 py-0.5 flex items-center gap-1.5"
            >
              <div className="w-3.5 h-5 rounded-full bg-[#EAD2DB] dark:bg-[#3A222E] ring-1 ring-[#7B1E43]/25 shrink-0" />
              <div className="flex-1 h-1 rounded-full bg-[#3A1624]/80 dark:bg-[#FBF0F4]/80" />
              <div className="w-3.5 h-2 rounded-full border border-[#7B1E43] dark:border-[#F07AA7] shrink-0" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'cocoa') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F7F3ED] dark:bg-[#161411] border border-[#DDD2C3] dark:border-stone-700/60 p-1.5 flex flex-col gap-1.5">
        <div className="rounded-md bg-white dark:bg-[#221E19] border border-[#5B3A29]/30 p-0.5 shrink-0">
          <div className="rounded-xs border border-dashed border-[#5B3A29]/30 px-1.5 py-0.5 flex items-center justify-between">
            <div className="w-10 h-1.5 rounded-sm bg-[#3E271B] dark:bg-[#F4EAE0]" />
            <div className="w-2.5 h-2.5 rounded-xs bg-[#C2412D]" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-1.5 flex-1">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="rounded-md bg-white dark:bg-[#221E19] border border-[#DDD2C3] dark:border-stone-700/50 p-1 flex flex-col gap-1"
            >
              <div className="flex-1 rounded-xs bg-[#E6DBCC] dark:bg-[#332C24] relative">
                <span className="absolute bottom-0 left-0 w-4 h-1.5 bg-[#5B3A29]" />
              </div>
              <div className="flex items-center justify-between gap-1">
                <div className="w-6 h-1 rounded-full bg-[#3E271B]/75 dark:bg-[#F4EAE0]/75" />
                <div className="w-2 h-2 rounded-full bg-[#5B3A29] dark:bg-[#D9A787] shrink-0" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'mint') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F2F8F7] dark:bg-[#0F1616] border border-[#CFE2DF] dark:border-teal-900/50 p-1.5 flex flex-col gap-1.5">
        <div className="rounded-lg bg-white dark:bg-[#162121] border border-[#CFE2DF] dark:border-teal-900/45 px-2 py-1 flex items-center justify-between shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-[#163A36] dark:bg-[#E7F5F3]" />
          <div className="w-3.5 h-3.5 rotate-45 border border-[#1F6E66] dark:border-[#66C9BE] bg-[#1F6E66]/10 shrink-0" />
        </div>
        <div className="grid grid-cols-2 gap-1.5 flex-1">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="rounded-lg bg-white dark:bg-[#162121] border border-[#CFE2DF] dark:border-teal-900/45 overflow-hidden flex flex-col items-center pb-1"
            >
              <div className="w-full flex-1 bg-[#DCECE9] dark:bg-[#213333]" />
              <div className="w-6 h-1 rounded-full bg-[#163A36]/75 dark:bg-[#E7F5F3]/75 mt-1" />
              <div className="w-4 h-1 rounded-full bg-[#1F6E66] dark:bg-[#66C9BE] mt-0.5" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'bronze') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#FFFBF2] dark:bg-[#181512] border border-[#E6DAC2] dark:border-stone-700/60 p-1.5 flex flex-col gap-1.5">
        <div className="rounded-lg overflow-hidden border border-[#1B2430]/20 bg-[#E65D1F] shrink-0">
          <div className="h-1 bg-[repeating-linear-gradient(90deg,#1B2430_0,#1B2430_5px,#FFFBF2_5px,#FFFBF2_10px)]" />
          <div className="px-2 py-1 flex items-center justify-between">
            <div className="w-11 h-1.5 rounded-sm bg-white" />
            <div className="w-4 h-2 rounded-xs bg-[#1B2430]" />
          </div>
        </div>
        <div className="flex-1 flex flex-col gap-1 justify-between">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="flex-1 rounded-lg bg-white dark:bg-[#231F1B] border border-[#1B2430]/20 border-b-[2px] border-b-[#1B2430] dark:border-b-[#FF8B52]/70 px-1.5 py-0.5 flex items-center gap-1.5"
            >
              <div className="w-4 h-4 rounded-full bg-[#F3E5CE] dark:bg-[#3A3027] ring-1 ring-[#E65D1F] shrink-0" />
              <div className="flex-1 h-1 rounded-full bg-[#1B2430]/80 dark:bg-[#FFF8EB]/80" />
              <div className="w-2.5 h-2.5 rounded-sm bg-[#E65D1F] dark:bg-[#FF8B52] shrink-0" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'terracotta') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#FAF4EE] dark:bg-[#171210] border border-[#E5D3C5] dark:border-stone-700/60 p-1.5 flex flex-col gap-1.5">
        <div className="rounded-lg bg-white dark:bg-[#231B17] border border-[#E5D3C5] dark:border-stone-700/50 px-2 pt-1 flex items-end justify-between shrink-0">
          <div className="pb-1 space-y-0.5">
            <div className="w-10 h-1.5 rounded-full bg-[#33211A] dark:bg-[#FAF0E8]" />
            <div className="w-6 h-1 rounded-full bg-[#B85D3B]/55 dark:bg-[#E89270]/55" />
          </div>
          <div className="w-5 h-5 rounded-t-full bg-[#E8CFC0] dark:bg-[#3A2B24] border border-b-0 border-[#B85D3B]/35 shrink-0" />
        </div>
        <div className="flex-1 flex flex-col gap-1 justify-between">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="flex-1 rounded-lg bg-white dark:bg-[#231B17] border border-[#E5D3C5] dark:border-stone-700/50 overflow-hidden flex items-stretch relative"
            >
              <div className="w-5.5 bg-[#EBD7C9] dark:bg-[#3A2B24] rounded-tr-[8px] shrink-0" />
              <div className="flex-1 px-1.5 flex items-center justify-between gap-1">
                <div className="w-8 h-1 rounded-full bg-[#33211A]/80 dark:bg-[#FAF0E8]/80" />
                <div className="w-3 h-2 rounded-full bg-[#B85D3B] dark:bg-[#E89270] shrink-0" />
              </div>
              <span className="absolute top-0 right-0 w-3.5 h-1.5 bg-[#B85D3B]/20 dark:bg-[#E89270]/25 rounded-bl-xs" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'cobalt') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F6F7FA] dark:bg-[#101319] border border-[#1E40AF]/25 dark:border-[#6B92FF]/30 p-1.5 flex flex-col gap-1.5">
        <div className="bg-white dark:bg-[#161B24] border-t-2 border-t-[#1E40AF] dark:border-t-[#6B92FF] border-b border-[#111827]/15 dark:border-white/15 py-1 flex justify-center shrink-0">
          <div className="w-12 h-1.5 rounded-none bg-[#111827] dark:bg-[#F5F7FC]" />
        </div>
        <div className="flex-1 grid grid-cols-2 gap-px bg-[#111827]/15 dark:bg-white/15 border border-[#111827]/15 dark:border-white/15">
          {[0, 1].map((idx) => (
            <div key={idx} className="bg-white dark:bg-[#161B24] flex flex-col overflow-hidden">
              <div className="flex-1 bg-[#E5EAF6] dark:bg-[#1E2A45] relative">
                <span className="absolute top-0.5 left-0.5 w-2.5 h-1.5 bg-[#1E40AF] dark:bg-[#6B92FF]" />
              </div>
              <div className="px-1 py-0.5 flex items-center justify-between gap-1">
                <div className="w-6 h-1 bg-[#111827]/80 dark:bg-[#F5F7FC]/80" />
                <div className="w-2 h-2 bg-[#1E40AF] dark:bg-[#6B92FF] shrink-0" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'atelier') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F8F5EF] dark:bg-[#0E0D0C] border border-[#C8A25A]/45 p-1.5 flex flex-col gap-1.5">
        <div className="relative rounded-md bg-[#121110] border border-[#C8A25A]/55 px-2 py-1.5 flex flex-col items-center justify-center gap-0.5 shrink-0">
          <span className="absolute top-0.5 left-0.5 w-1.5 h-1.5 border-t border-l border-[#E3C582]" />
          <span className="absolute top-0.5 right-0.5 w-1.5 h-1.5 border-t border-r border-[#E3C582]" />
          <span className="absolute bottom-0.5 left-0.5 w-1.5 h-1.5 border-b border-l border-[#E3C582]" />
          <span className="absolute bottom-0.5 right-0.5 w-1.5 h-1.5 border-b border-r border-[#E3C582]" />
          <div className="w-12 h-1.5 rounded-full bg-[#FBF6EC]" />
          <div className="w-6 h-px bg-[#C8A25A]" />
        </div>
        <div className="flex-1 rounded-md bg-[#121110] border border-[#C8A25A]/35 overflow-hidden relative flex items-end p-1.5">
          <div className="absolute inset-0 bg-gradient-to-tr from-[#121110] via-[#2A241B] to-[#3B301E]" />
          <div className="relative w-full flex items-center justify-between gap-1">
            <div className="space-y-0.5">
              <div className="w-5 h-1 rounded-full bg-[#E3C582]" />
              <div className="w-11 h-1.5 rounded-full bg-[#FBF6EC]/90" />
            </div>
            <div className="w-5 h-2.5 rounded-full bg-[#C8A25A] shrink-0" />
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'kyoto') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F4F1EA] dark:bg-[#101211] border border-[#D4CFC2] dark:border-emerald-900/50 flex flex-col">
        <div className="h-8 bg-gradient-to-r from-[#144A3D] via-[#1C5E4E] to-[#113D32] relative shrink-0" />
        <div className="-mt-3 mx-1.5 rounded-lg bg-white dark:bg-[#171B19] border border-[#D4CFC2] dark:border-white/10 border-l-[3px] border-l-[#144A3D] dark:border-l-[#7CC4AE] px-1.5 py-1 shadow-xs relative z-10 flex items-center justify-between shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-[#132923] dark:bg-[#F3F0E8]" />
          <div className="w-4 h-1 rounded-full bg-[#B08D57]" />
        </div>
        <div className="flex-1 p-1.5 grid grid-cols-2 gap-1">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="rounded-md bg-white dark:bg-[#171B19] border border-[#DCD7CB] dark:border-white/10 overflow-hidden flex flex-col"
            >
              <div className="flex-1 bg-[#DDE4DF] dark:bg-[#222C28] relative">
                <span className="absolute bottom-0.5 left-0.5 w-4 h-1.5 rounded-xs bg-white/90 dark:bg-[#101211]/85" />
              </div>
              <div className="px-1 py-0.5 flex items-center justify-between gap-1">
                <div className="w-6 h-1 rounded-full bg-[#132923]/75 dark:bg-[#F3F0E8]/75" />
                <div className="w-2.5 h-2.5 rounded-full bg-[#144A3D] dark:bg-[#7CC4AE] shrink-0" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'riviera') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#FDFAF4] dark:bg-[#0D1520] border border-[#134E8E]/25 dark:border-[#7CB2F5]/30 flex flex-col">
        <div className="h-2 bg-[repeating-linear-gradient(90deg,#134E8E_0,#134E8E_8px,#FDFAF4_8px,#FDFAF4_16px)] dark:bg-[repeating-linear-gradient(90deg,#7CB2F5_0,#7CB2F5_8px,#0D1520_8px,#0D1520_16px)] shrink-0" />
        <div className="p-1.5 flex-1 flex flex-col gap-1.5">
          <div className="h-7 rounded-md bg-gradient-to-r from-[#134E8E] to-[#266BB5] px-1.5 flex items-end pb-1 justify-between shrink-0">
            <div className="w-11 h-1.5 rounded-full bg-[#FDFAF4]" />
            <div className="w-3 h-3 rounded-full bg-[#D89A2B] shrink-0" />
          </div>
          <div className="flex-1 grid grid-cols-2 gap-1">
            {[0, 1].map((idx) => (
              <div
                key={idx}
                className="rounded-md bg-white dark:bg-[#142030] border border-[#134E8E]/20 dark:border-white/10 p-0.5 flex flex-col gap-0.5"
              >
                <div className="flex-1 rounded-xs bg-[#DCE7F2] dark:bg-[#1E324B] relative">
                  <span className="absolute -bottom-0.5 right-0.5 w-2.5 h-2.5 rounded-full bg-[#D89A2B]" />
                </div>
                <div className="w-7 h-1 rounded-full bg-[#134E8E]/75 dark:bg-[#7CB2F5]/80 mt-0.5" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'nocturne') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F7F3F2] dark:bg-[#0D0C10] border border-[#DF9B80]/40 p-1.5 flex flex-col gap-1.5">
        <div className="rounded-lg bg-[#121116] border border-[#DF9B80]/35 px-2 py-1.5 flex items-center justify-between gap-1.5 shrink-0">
          <div className="space-y-0.5 flex-1">
            <div className="w-6 h-1 rounded-full bg-[#DF9B80]" />
            <div className="w-11 h-1.5 rounded-full bg-[#FAF4F1]" />
          </div>
          <div className="w-5 h-5 rounded-full bg-[#2B2327] ring-1 ring-[#DF9B80] shrink-0" />
        </div>
        <div className="flex-1 rounded-lg bg-[#17151C] border border-[#DF9B80]/25 px-1.5 py-1 flex items-center justify-between gap-1.5">
          <div className="space-y-0.5 flex-1">
            <div className="w-5 h-1 rounded-full bg-[#DF9B80]/90" />
            <div className="w-12 h-1.5 rounded-full bg-[#FAF4F1]/85" />
          </div>
          <div className="w-5 h-5 rounded-md bg-[#2F282C] ring-1 ring-[#DF9B80]/40 shrink-0" />
        </div>
      </div>
    );
  }

  if (designId === 'palazzo') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-gradient-to-br from-[#F7F5F2] via-white to-[#EFEAE2] dark:from-[#171513] dark:via-[#1F1C19] dark:to-[#141210] border border-[#9E7342]/35 p-1.5 flex flex-col gap-1.5">
        <div className="rounded-md border border-[#9E7342]/30 p-0.5 flex flex-col items-center justify-center gap-0.5 bg-white/80 dark:bg-[#1E1B18]/80 shrink-0">
          <div className="w-4 h-4 rounded-full border border-[#9E7342] dark:border-[#D8AE78] bg-[#9E7342]/10" />
          <div className="w-12 h-1.5 rounded-full bg-[#1F1C1A] dark:bg-[#F7F2EA]" />
        </div>
        <div className="flex-1 grid grid-cols-2 gap-1.5">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="rounded-md border border-[#9E7342]/28 bg-white dark:bg-[#1E1B18] p-0.5 flex flex-col gap-0.5"
            >
              <div className="flex-1 rounded-t-[8px] rounded-b-xs bg-[#E8E0D4] dark:bg-[#312B25]" />
              <div className="flex items-center justify-between px-0.5 pb-0.5 gap-1">
                <div className="w-6 h-1 rounded-full bg-[#1F1C1A]/75 dark:bg-[#F7F2EA]/75" />
                <div className="w-2.5 h-2 rounded-full bg-[#9E7342] dark:bg-[#D8AE78] shrink-0" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'aurora') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-gradient-to-br from-[#EAF4F2] via-[#F3F7F6] to-[#E5F0F5] dark:from-[#0C191C] dark:via-[#0B1214] dark:to-[#112327] border border-[#176B63]/25 dark:border-[#66D6C7]/25 p-1.5 flex flex-col gap-1.5">
        <div className="h-9 rounded-lg bg-gradient-to-r from-[#176B63] via-[#2B857C] to-[#236A80] relative overflow-hidden flex items-end p-1 shrink-0">
          <div className="w-full h-3.5 rounded-md bg-white/80 dark:bg-[#0E181B]/80 backdrop-blur-sm px-1.5 flex items-center justify-between">
            <div className="w-10 h-1 rounded-full bg-[#112A2E] dark:bg-[#ECF8F6]" />
            <div className="w-2 h-2 rounded-full bg-[#176B63] dark:bg-[#66D6C7]" />
          </div>
        </div>
        <div className="flex-1 grid grid-cols-2 gap-1.5">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="rounded-lg bg-white/80 dark:bg-[#132024]/80 border border-white/80 dark:border-white/10 overflow-hidden relative flex items-end p-0.5"
            >
              <div className="w-full h-2.5 rounded-sm bg-[#DCEAE8] dark:bg-[#1E3438] flex items-center justify-between px-1">
                <div className="w-6 h-1 rounded-full bg-[#112A2E]/75 dark:bg-[#ECF8F6]/75" />
                <div className="w-1.5 h-1.5 rounded-full bg-[#176B63] dark:bg-[#66D6C7]" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'deco') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#FBF7EF] dark:bg-[#0B1A20] border border-[#B89143]/45 p-1.5 flex flex-col gap-1.5">
        <div className="h-9 rounded-sm bg-[#102830] dark:bg-[#132C35] border border-[#B89143]/70 relative flex flex-col items-center justify-center gap-0.5 shrink-0">
          <div className="w-3 h-3 rotate-45 border border-[#DFBC70] bg-[#102830]" />
          <div className="w-14 h-1 rounded-full bg-[#F7F1E5]/90" />
        </div>
        <div className="flex-1 grid grid-cols-2 gap-1.5">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="rounded-sm bg-white dark:bg-[#10242B] border border-[#B89143]/40 p-0.5 flex flex-col gap-0.5"
            >
              <div className="flex-1 bg-[#E7DFCD] dark:bg-[#1B3741]" />
              <div className="flex items-center justify-between px-0.5 pb-0.5 gap-1">
                <div className="w-6 h-1 bg-[#102830]/75 dark:bg-[#F7F1E5]/75" />
                <div className="w-2.5 h-2 bg-[#B89143] dark:bg-[#DFBC70] shrink-0" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'rosewood') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#FBF5F4] dark:bg-[#1A1013] border border-[#B8787B]/30 p-1.5 flex flex-col gap-1.5">
        <div className="h-9 flex items-center gap-1.5 shrink-0">
          <div className="flex-1 space-y-1 pl-0.5">
            <div className="w-10 h-1.5 rounded-full bg-[#4A1F2A] dark:bg-[#FAF1F2]" />
            <div className="w-7 h-1 rounded-full bg-[#B8787B]/65 dark:bg-[#E6ACB0]/65" />
          </div>
          <div className="w-8 h-9 rounded-t-full rounded-b-md bg-gradient-to-b from-[#DFC3C3] to-[#C69A9C] dark:from-[#5D333B] dark:to-[#3E2127] border border-[#B8787B]/50 shrink-0" />
        </div>
        <div className="flex-1 grid grid-cols-2 gap-1.5">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="rounded-lg bg-white dark:bg-[#24161A] border border-[#B8787B]/25 p-1 flex flex-col items-center gap-0.5"
            >
              <div className="w-full flex-1 rounded-md bg-[#F2E3E2] dark:bg-[#3A2229]" />
              <div className="w-7 h-1 rounded-full bg-[#4A1F2A]/75 dark:bg-[#FAF1F2]/75" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'sumi') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F6F2E9] dark:bg-[#171614] border border-[#1B1A17]/20 dark:border-[#E8E1D3]/20 p-1.5 flex flex-col gap-1.5">
        <div className="h-9 flex flex-col justify-between shrink-0">
          <div className="flex items-center justify-between gap-1">
            <div className="w-3 h-3 bg-[#B5332A] dark:bg-[#D9554C] shrink-0" />
            <div className="flex-1 h-1.5 bg-[#1B1A17] dark:bg-[#F3EDE0]" />
          </div>
          <div className="h-4.5 border border-[#1B1A17]/25 dark:border-[#E8E1D3]/25 bg-[#DED7C8] dark:bg-[#2A2722]" />
        </div>
        <div className="flex-1 grid grid-cols-2 gap-1.5">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="bg-white/75 dark:bg-[#201E1B] border border-[#1B1A17]/15 dark:border-[#E8E1D3]/15 p-0.5 flex flex-col gap-0.5"
            >
              <div className="flex-1 bg-[#E1DACB] dark:bg-[#312D27]" />
              <div className="flex items-center justify-between px-0.5 pb-0.5">
                <div className="w-6 h-1 bg-[#1B1A17]/75 dark:bg-[#F3EDE0]/75" />
                <div className="w-2 h-2 bg-[#1B1A17] dark:bg-[#D9554C]" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'solstice') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#FAF6EE] dark:bg-[#141A22] border border-[#D87A4A]/30 dark:border-[#E6A15C]/25 p-1.5 flex flex-col gap-1.5">
        <div className="h-9 rounded-t-full rounded-b-md bg-gradient-to-b from-[#E6A15C] via-[#D87A4A] to-[#8C4D36] relative overflow-hidden flex items-end justify-center pb-1 shrink-0">
          <div className="w-10 h-1 rounded-full bg-[#FAF6EE]/90" />
        </div>
        <div className="flex-1 grid grid-cols-2 gap-1.5">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="rounded-xl bg-white dark:bg-[#1C2530] border border-[#1C2B3A]/10 dark:border-white/10 p-0.5 flex flex-col items-center gap-0.5"
            >
              <div className="w-full flex-1 rounded-t-full rounded-b-sm bg-[#EFE4D3] dark:bg-[#2B3746]" />
              <div className="w-6 h-1 rounded-full bg-[#1C2B3A]/75 dark:bg-[#F5EFE6]/75" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'cinema') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F5F1E8] dark:bg-[#111013] border border-[#141317]/20 dark:border-white/15 p-1.5 flex flex-col gap-1.5">
        <div className="h-9 rounded-sm bg-[#141317] p-1 flex items-center gap-1 shrink-0">
          <div className="flex flex-col justify-between h-full py-0.5">
            <div className="w-1 h-1 rounded-xs bg-[#F5F1E8]/45" />
            <div className="w-1 h-1 rounded-xs bg-[#F5F1E8]/45" />
          </div>
          <div className="flex-1 h-full bg-[#3A2B2E] flex items-end p-0.5">
            <div className="w-8 h-1 bg-[#E45864]" />
          </div>
          <div className="flex flex-col justify-between h-full py-0.5">
            <div className="w-1 h-1 rounded-xs bg-[#F5F1E8]/45" />
            <div className="w-1 h-1 rounded-xs bg-[#F5F1E8]/45" />
          </div>
        </div>
        <div className="flex-1 grid grid-cols-2 gap-1.5">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="rounded-sm bg-white dark:bg-[#1A181D] border border-[#141317]/15 dark:border-white/10 p-0.5 flex flex-col justify-between"
            >
              <div className="flex-1 bg-[#DFD8CB] dark:bg-[#2B262D]" />
              <div className="border-t border-dashed border-[#141317]/25 dark:border-white/20 pt-0.5 mt-0.5 flex items-center justify-between px-0.5">
                <div className="w-5 h-1 bg-[#141317]/75 dark:bg-[#F5F1E8]/75" />
                <div className="w-2 h-2 bg-[#B92634] dark:bg-[#E45864]" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'chalet') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F4EFE6] dark:bg-[#161310] border border-[#9C5E2D]/30 dark:border-[#D69862]/25 p-1.5 flex flex-col gap-1.5">
        <div className="h-9 rounded-lg overflow-hidden border border-[#1E4335]/20 dark:border-[#78B89E]/20 flex shrink-0">
          <div className="w-3.5 bg-[#1E4335] dark:bg-[#224A3B] flex items-center justify-center shrink-0">
            <div className="w-1.5 h-1.5 rounded-full bg-[#D69862]" />
          </div>
          <div className="flex-1 bg-[#E5DCCB] dark:bg-[#27211B] p-1 flex items-end">
            <div className="w-10 h-1.5 rounded-full bg-[#1E4335]/85 dark:bg-[#F4EFE6]/85" />
          </div>
        </div>
        <div className="flex-1 grid grid-cols-2 gap-1.5">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="rounded-lg bg-[#FDFBF7] dark:bg-[#1F1A15] border border-[#9C5E2D]/20 dark:border-white/10 p-0.5 flex flex-col gap-0.5"
            >
              <div className="flex-1 rounded-sm bg-[#E5DCCB] dark:bg-[#312920]" />
              <div className="flex items-center justify-between px-0.5 pb-0.5">
                <div className="w-5 h-1 rounded-full bg-[#1E4335]/75 dark:bg-[#F4EFE6]/75" />
                <div className="w-2.5 h-2 rounded-xs bg-[#1E4335] dark:bg-[#78B89E]" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'opera') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#FBF8F3] dark:bg-[#120A0E] border border-[#B88D4A]/40 dark:border-[#E2BA74]/30 p-1.5 flex flex-col gap-1.5">
        <div className="h-9 rounded-t-full bg-[#5A1B2C] dark:bg-[#3A121D] border border-[#B88D4A]/65 dark:border-[#E2BA74]/55 flex flex-col items-center justify-end pb-1 gap-0.5 shrink-0">
          <div className="w-1.5 h-1.5 rotate-45 bg-[#E2BA74]" />
          <div className="w-10 h-1 rounded-full bg-[#FBF8F3]/90" />
        </div>
        <div className="flex-1 grid grid-cols-2 gap-1.5">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="rounded-t-2xl rounded-b-sm bg-white dark:bg-[#1C1016] border border-[#B88D4A]/35 dark:border-[#E2BA74]/22 p-0.5 flex flex-col gap-0.5"
            >
              <div className="flex-1 rounded-t-xl bg-[#EADFE2] dark:bg-[#341A24]" />
              <div className="flex items-center justify-between px-0.5 pb-0.5">
                <div className="w-5 h-1 rounded-full bg-[#5A1B2C]/75 dark:bg-[#F7EFEA]/75" />
                <div className="w-2 h-2 rotate-45 bg-[#B88D4A] dark:bg-[#E2BA74]" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'delft') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F6F8FB] dark:bg-[#0D1520] border border-[#1B3E80]/30 dark:border-[#8AB4F8]/25 p-1.5 flex flex-col gap-1.5">
        <div className="h-9 rounded-lg bg-white dark:bg-[#132032] border border-[#1B3E80]/35 dark:border-[#8AB4F8]/30 px-1.5 flex items-center gap-1.5 shrink-0">
          <div className="w-6 h-6 rounded-full bg-[#DCE6F5] dark:bg-[#1E3352] border border-[#1B3E80]/45 dark:border-[#8AB4F8]/45 shrink-0" />
          <div className="flex-1 space-y-1">
            <div className="w-10 h-1.5 rounded-xs bg-[#1B3E80] dark:bg-[#8AB4F8]" />
            <div className="w-6 h-1 rounded-xs bg-[#1B3E80]/35 dark:bg-[#8AB4F8]/35" />
          </div>
        </div>
        <div className="flex-1 grid grid-cols-2 gap-1.5">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="rounded-lg bg-white dark:bg-[#132032] border border-[#1B3E80]/22 dark:border-[#8AB4F8]/20 p-1 flex items-center gap-1"
            >
              <div className="w-5 h-5 rounded-full bg-[#DCE6F5] dark:bg-[#1E3352] border border-[#1B3E80]/35 dark:border-[#8AB4F8]/35 shrink-0" />
              <div className="flex-1 space-y-1 min-w-0">
                <div className="w-full h-1 rounded-xs bg-[#142333]/75 dark:bg-[#EDF4F4]/75" />
                <div className="w-3 h-1.5 rounded-xs bg-[#1B3E80] dark:bg-[#8AB4F8]" />
              </div>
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
