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

  if (designId === 'emerald') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F4F7F4] dark:bg-[#0C1814] border border-[#0D4A3A]/28 dark:border-[#6FD3B3]/25 p-1.5 flex flex-col gap-1.5">
        <div className="h-9 rounded-lg bg-[#0D4A3A] dark:bg-[#16392F] border border-[#B59454]/55 dark:border-[#DFC07A]/45 p-1 flex items-end justify-between shrink-0 relative overflow-hidden">
          <div className="absolute inset-x-1.5 top-1 h-4 rounded-t-full border-t border-x border-[#B59454]/45 dark:border-[#DFC07A]/40" />
          <div className="relative bg-white dark:bg-[#0C1814] rounded-md px-1.5 py-0.5 flex items-center gap-1">
            <div className="w-1.5 h-1.5 rotate-45 bg-[#B59454] dark:bg-[#DFC07A]" />
            <div className="w-8 h-1 rounded-full bg-[#0D4A3A] dark:bg-[#6FD3B3]" />
          </div>
          <div className="relative w-3 h-1.5 rounded-full bg-[#DFC07A]/90" />
        </div>
        <div className="flex-1 grid grid-cols-2 gap-1.5">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="rounded-lg bg-white dark:bg-[#12241E] border border-[#0D4A3A]/20 dark:border-[#6FD3B3]/18 p-0.5 flex flex-col gap-0.5"
            >
              <div className="flex-1 rounded-t-xl rounded-b-sm bg-[#DCEBE4] dark:bg-[#1E3B31] border-b border-[#B59454]/35" />
              <div className="flex items-center justify-between px-0.5 pb-0.5">
                <div className="w-5 h-1 rounded-full bg-[#0D4A3A]/80 dark:bg-[#EAF5F0]/80" />
                <div className="w-2.5 h-2.5 rounded-full bg-[#0D4A3A] dark:bg-[#6FD3B3]" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'sienna') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F8F2EA] dark:bg-[#17110E] border border-[#9E3E22]/28 dark:border-[#F09A74]/25 p-1.5 flex flex-col gap-1.5">
        <div className="h-9 rounded-lg overflow-hidden border border-[#DFCBB8] dark:border-[#F09A74]/25 flex shrink-0">
          <div className="w-4 bg-[#9E3E22] dark:bg-[#B84C2B] flex flex-col items-center justify-center gap-0.5 shrink-0">
            <div className="w-1.5 h-1.5 rounded-full bg-[#F8F2EA]/90" />
            <div className="w-0.5 h-3 rounded-full bg-[#F8F2EA]/50" />
          </div>
          <div className="flex-1 bg-[#FFFCF8] dark:bg-[#221915] px-1.5 flex items-center justify-between gap-1">
            <div className="space-y-1 flex-1 min-w-0">
              <div className="w-10 h-1.5 rounded-xs bg-[#2A1B14] dark:bg-[#F5ECE2]" />
              <div className="w-6 h-1 rounded-xs bg-[#9E3E22]/55 dark:bg-[#F09A74]/60" />
            </div>
            <div className="w-6 h-6 rounded-sm bg-[#E8D5C3] dark:bg-[#3A2820] border border-[#DFCBB8] dark:border-[#F09A74]/25 shrink-0" />
          </div>
        </div>
        <div className="flex-1 rounded-lg bg-[#FFFCF8] dark:bg-[#221915] border border-[#DFCBB8] dark:border-white/10 divide-y divide-dashed divide-[#DFCBB8] dark:divide-white/12 px-1.5 flex flex-col justify-between">
          {[0, 1].map((idx) => (
            <div key={idx} className="flex items-center gap-1.5 py-0.5">
              <div className="w-4 h-4 rounded-xs bg-[#E8D5C3] dark:bg-[#3A2820] border border-[#9E3E22]/25 shrink-0" />
              <div className="flex-1 h-1 rounded-full bg-[#2A1B14]/75 dark:bg-[#F5ECE2]/75" />
              <div className="w-3 h-2.5 rounded-xs bg-[#9E3E22] dark:bg-[#F09A74] shrink-0" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'blueprint') {
    return (
      <div className="w-full h-24 rounded-none overflow-hidden bg-[#F2F6FB] dark:bg-[#0B2240] border border-[#103766] dark:border-[#9EC4E8]/70 bg-[linear-gradient(to_right,rgba(16,55,102,0.09)_1px,transparent_1px),linear-gradient(to_bottom,rgba(16,55,102,0.09)_1px,transparent_1px)] dark:bg-[linear-gradient(to_right,rgba(255,255,255,0.09)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.09)_1px,transparent_1px)] bg-[size:8px_8px] flex flex-col">
        {/* Top Ruler Strip */}
        <div className="h-2.5 border-b border-[#103766] dark:border-[#9EC4E8]/60 bg-[#E6EFF8]/80 dark:bg-[#081930] px-1 flex items-end justify-between shrink-0">
          {Array.from({ length: 11 }).map((_, idx) => (
            <span
              key={idx}
              className={`w-px bg-[#103766] dark:bg-[#9EC4E8] ${idx % 5 === 0 ? 'h-2' : 'h-1 opacity-60'}`}
            />
          ))}
        </div>
        {/* CAD Title Block Split */}
        <div className="h-8 border-b border-[#103766] dark:border-[#9EC4E8]/60 flex shrink-0">
          <div className="w-[38%] border-r border-[#103766] dark:border-[#9EC4E8]/60 p-1">
            <div className="w-full h-full bg-[#BBD2EA] dark:bg-[#163C6B] border border-[#103766]/60 dark:border-[#9EC4E8]/60" />
          </div>
          <div className="flex-1 flex flex-col divide-y divide-[#103766] dark:divide-[#9EC4E8]/60">
            <div className="flex-1 px-1 flex items-center justify-between">
              <div className="w-10 h-1 bg-[#103766] dark:bg-[#EAF2FA]" />
              <div className="w-2.5 h-1 bg-[#D94E1F] dark:bg-[#F4B942]" />
            </div>
            <div className="h-3 px-1 flex items-center gap-1">
              <div className="w-5 h-0.5 bg-[#103766]/60 dark:bg-[#9EC4E8]/70" />
              <div className="w-4 h-0.5 bg-[#103766]/40 dark:bg-[#9EC4E8]/50" />
            </div>
          </div>
        </div>
        {/* Border-Collapsed Schedule Matrix */}
        <div className="flex-1 grid grid-cols-2 divide-x divide-[#103766] dark:divide-[#9EC4E8]/60">
          {[0, 1].map((idx) => (
            <div key={idx} className="p-1 flex items-center gap-1">
              <div className="w-5 h-5 bg-[#CBDCEE] dark:bg-[#173D6E] border border-[#103766]/60 dark:border-[#9EC4E8]/60 shrink-0" />
              <div className="flex-1 flex flex-col justify-between self-stretch py-0.5">
                <div className="w-6 h-1 bg-[#103766] dark:bg-[#EAF2FA]" />
                <div className="flex items-center justify-between">
                  <div className="w-3.5 h-1 bg-[#103766]/55 dark:bg-[#9EC4E8]/75" />
                  <div className="w-2.5 h-2.5 bg-[#D94E1F] dark:bg-[#F4B942]" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'platter') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#EEF0F2] dark:bg-[#14161A] border border-[#DCE0E4] dark:border-white/[0.08] flex flex-col">
        {/* Curved Horizon Cover + Overlapping Round Medallion */}
        <div className="relative h-7 bg-[#22302C] dark:bg-[#232830] rounded-b-[50%] shrink-0">
          <div className="absolute left-1/2 -translate-x-1/2 -bottom-2.5 w-6 h-6 rounded-full bg-white dark:bg-[#242830] p-0.5 shadow-sm">
            <div className="w-full h-full rounded-full bg-[#C8CED4] dark:bg-[#3A404B]" />
          </div>
        </div>
        {/* Bare Canvas Alternating Circular Plates (Zero Boxes!) */}
        <div className="flex-1 pt-3.5 pb-1.5 px-2.5 flex flex-col justify-between">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-full bg-white dark:bg-[#242830] p-0.5 shadow-sm shrink-0">
              <div className="w-full h-full rounded-full bg-[#D1D5DB] dark:bg-[#3E4552]" />
            </div>
            <div className="flex-1 space-y-1">
              <div className="w-10 h-1 rounded-full bg-[#122320] dark:bg-[#F3F4F6]" />
              <div className="w-5 h-1 rounded-full bg-[#CE5A28] dark:bg-[#F07C4A]" />
            </div>
          </div>
          <div className="flex items-center justify-end gap-2">
            <div className="flex-1 flex flex-col items-end space-y-1">
              <div className="w-9 h-1 rounded-full bg-[#122320] dark:bg-[#F3F4F6]" />
              <div className="w-4 h-1 rounded-full bg-[#CE5A28] dark:bg-[#F07C4A]" />
            </div>
            <div className="w-6 h-6 rounded-full bg-white dark:bg-[#242830] p-0.5 shadow-sm shrink-0">
              <div className="w-full h-full rounded-full bg-[#D1D5DB] dark:bg-[#3E4552]" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'rail') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F8FAFC] dark:bg-[#0D151C] border border-[#D4DFE8] dark:border-[#5BC0DE]/20 flex flex-col">
        {/* Clean Full-Width Top Band */}
        <div className="h-6 bg-[#0B4F6C] dark:bg-[#13293A] px-2 flex items-center justify-between shrink-0">
          <div className="w-12 h-1.5 rounded-full bg-white/90" />
          <div className="w-4 h-1.5 rounded-full bg-[#5BC0DE]" />
        </div>
        {/* Persistent Left Category Rail + Wide Horizontal Rows */}
        <div className="flex-1 flex min-h-0">
          <div className="w-8 bg-[#EDF2F6] dark:bg-[#13202B] border-r border-[#D4DFE8] dark:border-white/[0.08] p-1 flex flex-col gap-1 shrink-0">
            <div className="h-1.5 rounded-sm bg-[#0B4F6C] dark:bg-[#5BC0DE]" />
            <div className="h-1.5 rounded-sm bg-[#C7D6E2] dark:bg-white/20" />
            <div className="h-1.5 rounded-sm bg-[#C7D6E2] dark:bg-white/20" />
          </div>
          <div className="flex-1 p-1.5 flex flex-col justify-between divide-y divide-[#E4ECF2] dark:divide-white/[0.06]">
            {[0, 1].map((idx) => (
              <div key={idx} className="flex items-center gap-1.5 py-0.5 first:pt-0 last:pb-0">
                <div className="w-6 h-4 rounded-sm bg-[#DCE7F0] dark:bg-[#1D3242] shrink-0" />
                <div className="flex-1 space-y-1 min-w-0">
                  <div className="w-full h-1 rounded-full bg-[#0F2433]/80 dark:bg-white/80" />
                  <div className="w-6 h-1 rounded-full bg-[#0B4F6C]/45 dark:bg-[#5BC0DE]/60" />
                </div>
                <div className="w-3.5 h-2.5 rounded-sm bg-[#0B4F6C] dark:bg-[#5BC0DE] shrink-0" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'folio') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F9F8F6] dark:bg-[#121114] border border-[#E3DFE0] dark:border-[#D89BC6]/20 p-1.5 flex flex-col gap-1.5">
        {/* Widescreen Poster Dish Card */}
        <div className="flex-1 rounded-lg bg-white dark:bg-[#1B191E] overflow-hidden flex flex-col border border-[#E7E2E4] dark:border-white/[0.07]">
          <div className="flex-1 bg-gradient-to-br from-[#3C2235] via-[#6B2D5C] to-[#271824] dark:from-[#2F1B2B] dark:to-[#1C161D] relative">
            <span className="absolute bottom-1 left-1.5 w-14 h-1.5 rounded-full bg-white/90" />
          </div>
          <div className="px-1.5 py-1 flex flex-col gap-1">
            <div className="w-16 h-1 rounded-full bg-[#1C1917]/80 dark:bg-[#F7F5F2]/85" />
            <div className="flex items-center justify-between">
              <div className="w-7 h-1 rounded-full bg-[#6B2D5C]/65 dark:bg-[#D89BC6]/80" />
              <div className="w-6 h-2 rounded-full bg-[#6B2D5C] dark:bg-[#D89BC6]" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'receipt') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#ECE8DF] dark:bg-[#0E1013] p-1.5 flex items-center justify-center">
        {/* Centered Perforated Thermal Receipt Slip */}
        <div className="w-[74%] h-full bg-[#FFFDF7] dark:bg-[#181A1E] border-x border-dashed border-[#C7BEAA] dark:border-[#3A3F49] px-2 py-1.5 flex flex-col justify-between shadow-sm">
          <div className="flex flex-col items-center gap-0.5 border-b border-dashed border-[#CFC7B4] dark:border-[#3A3F49] pb-1">
            <div className="w-10 h-1 rounded-full bg-[#1E1C1A] dark:bg-[#F1EFEA]" />
            <div className="w-6 h-0.5 rounded-full bg-[#B33622] dark:bg-[#E8B85C]" />
          </div>
          {[0, 1].map((idx) => (
            <div key={idx} className="flex items-center gap-1">
              <div className="w-2 h-1 bg-[#B33622] dark:bg-[#E8B85C] shrink-0" />
              <div className="w-7 h-1 rounded-full bg-[#1E1C1A]/80 dark:bg-[#F1EFEA]/80 shrink-0" />
              <div className="flex-1 border-b border-dotted border-[#B8B09E] dark:border-white/25" />
              <div className="w-4 h-1 rounded-full bg-[#1E1C1A] dark:bg-[#F1EFEA] shrink-0" />
            </div>
          ))}
          <div className="border-t border-dashed border-[#CFC7B4] dark:border-[#3A3F49] pt-0.5 flex justify-center">
            <div className="w-8 h-0.5 rounded-full bg-[#8D8576] dark:bg-white/30" />
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'showcase') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-white dark:bg-[#121614] border border-[#D8DDD9] dark:border-white/[0.1] flex flex-col">
        {/* Top 50/50 Solid Forest Split */}
        <div className="h-8 grid grid-cols-2 shrink-0">
          <div className="bg-[#17382F] dark:bg-[#1D4439] px-1.5 flex flex-col justify-center gap-1">
            <div className="w-9 h-1.5 bg-white/90" />
            <div className="w-5 h-0.5 bg-white/50" />
          </div>
          <div className="bg-[#C9D3CE] dark:bg-[#2A3A35]" />
        </div>
        {/* Alternating 50/50 Checkerboard Rows */}
        <div className="flex-1 grid grid-cols-2">
          <div className="bg-[#DFE5E1] dark:bg-[#24302C]" />
          <div className="bg-white dark:bg-[#171C1A] px-1.5 flex flex-col justify-center gap-1">
            <div className="w-8 h-1 bg-[#17382F] dark:bg-[#E7F2EE]" />
            <div className="w-4 h-1 bg-[#17382F]/55 dark:bg-[#7CC2AC]" />
          </div>
        </div>
        <div className="flex-1 grid grid-cols-2">
          <div className="bg-[#F4F2EE] dark:bg-[#1C221F] px-1.5 flex flex-col justify-center gap-1">
            <div className="w-8 h-1 bg-[#17382F] dark:bg-[#E7F2EE]" />
            <div className="w-4 h-1 bg-[#17382F]/55 dark:bg-[#7CC2AC]" />
          </div>
          <div className="bg-[#D1D9D4] dark:bg-[#2A3732]" />
        </div>
      </div>
    );
  }

  if (designId === 'timeline') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F7F5F0] dark:bg-[#11121A] border border-[#DDD8CE] dark:border-[#A7A4F2]/20 p-2 flex flex-col">
        <div className="relative flex-1 flex flex-col justify-between pl-4">
          {/* Continuous Vertical Storyline Spine */}
          <span className="absolute left-[5px] top-1.5 bottom-1.5 w-px bg-[#2D2A5E]/40 dark:bg-[#A7A4F2]/40" />
          {/* Chapter Milestone Node */}
          <div className="relative flex items-center gap-2">
            <span className="absolute -left-4 w-3 h-3 rounded-full bg-[#2D2A5E] dark:bg-[#A7A4F2]" />
            <div className="w-14 h-1.5 rounded-full bg-[#2D2A5E] dark:bg-[#ECEBFF]" />
          </div>
          {/* Branched Open Dish Rows */}
          {[0, 1].map((idx) => (
            <div key={idx} className="relative flex items-center gap-1.5">
              <span className="absolute -left-[12px] top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-[#C46A2B] dark:bg-[#F2A365] ring-2 ring-[#F7F5F0] dark:ring-[#11121A]" />
              <div className="flex-1 space-y-1 min-w-0">
                <div className="w-11 h-1 rounded-full bg-[#2D2A5E]/80 dark:bg-[#ECEBFF]/80" />
                <div className="w-6 h-1 rounded-full bg-[#C46A2B]/80 dark:bg-[#F2A365]" />
              </div>
              <div className="w-6 h-4 rounded bg-[#DDD7CC] dark:bg-[#232538] shrink-0" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'stack') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F2EFE7] dark:bg-[#121214] border border-[#DFD8CA] dark:border-white/[0.08] p-2 flex flex-col justify-between gap-1.5">
        {/* Diagonal-Corner Overlapping Hero + Slab */}
        <div className="relative flex items-center">
          <div className="w-[58%] h-8 rounded-tl-[12px] rounded-br-[12px] bg-[#2D2A26] dark:bg-[#2D2D34]" />
          <div className="w-[52%] -ml-3 rounded-sm bg-white dark:bg-[#1E1E22] shadow-sm px-1.5 py-1 space-y-1 z-10">
            <div className="w-full h-1 bg-[#161618] dark:bg-[#F2F2F4]" />
            <div className="w-5 h-1 bg-[#C88200] dark:bg-[#F2B84B]" />
          </div>
        </div>
        {/* Flipped Overlapping Photo + Floating Caption */}
        <div className="relative flex flex-row-reverse items-center">
          <div className="w-[58%] h-8 rounded-tr-[12px] rounded-bl-[12px] bg-[#C9C1B0] dark:bg-[#32323A]" />
          <div className="w-[52%] -mr-3 rounded-sm bg-white dark:bg-[#1E1E22] shadow-sm px-1.5 py-1 space-y-1 z-10">
            <div className="w-full h-1 bg-[#161618] dark:bg-[#F2F2F4]" />
            <div className="w-5 h-1 bg-[#C88200] dark:bg-[#F2B84B]" />
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'palm') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F1F5F3] dark:bg-[#0C1210] border border-[#DCE4DF] dark:border-white/[0.08] p-2 flex flex-col gap-1.5">
        {/* Compact App Identity Row */}
        <div className="flex items-center gap-1.5">
          <div className="w-4 h-4 rounded-md bg-[#113B30] dark:bg-[#9CE0C4] shrink-0" />
          <div className="w-12 h-1.5 rounded-full bg-[#113B30] dark:bg-[#ECF6F2]" />
        </div>
        {/* Mobile Thumb-Dock Card */}
        <div className="flex-1 rounded-lg bg-white dark:bg-[#141D19] border border-[#DCE4DF]/70 dark:border-white/[0.06] p-1.5 flex flex-col justify-between gap-1">
          <div className="flex items-start justify-between gap-1.5">
            <div className="space-y-1 flex-1 min-w-0 pt-0.5">
              <div className="w-12 h-1 rounded-full bg-[#113B30]/85 dark:bg-[#ECF6F2]/85" />
              <div className="w-8 h-1 rounded-full bg-[#4D665E]/45 dark:bg-[#99B3A9]/45" />
            </div>
            <div className="w-7 h-7 rounded-md bg-[#D5E0D9] dark:bg-[#223029] shrink-0" />
          </div>
          {/* Bottom Full-Width Action Dock */}
          <div className="h-4 rounded-md bg-[#E9EFEA] dark:bg-[#1B2621] px-1 flex items-center justify-between">
            <div className="w-6 h-1 rounded-full bg-[#113B30] dark:bg-[#ECF6F2]" />
            <div className="w-6 h-2.5 rounded bg-[#E05324] dark:bg-[#FF8256]" />
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'fold') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F3F5FA] dark:bg-[#0E1119] border border-[#DCE2F0] dark:border-white/[0.08] p-2 flex flex-col gap-1.5">
        {/* Folder-Tab Header Line */}
        <div className="flex items-end border-b border-[#1B3FCC] dark:border-[#80A6FF]">
          <div className="w-7 h-2.5 rounded-t bg-[#1B3FCC] dark:bg-[#80A6FF]" />
        </div>
        {/* Featured Lead Card with Butter-Cream Apron */}
        <div className="flex-1 rounded-lg overflow-hidden bg-white dark:bg-[#151A26] border border-[#DCE2F0]/80 dark:border-white/[0.06] flex flex-col">
          <div className="flex-1 bg-[#CFD7EE] dark:bg-[#232B40]" />
          <div className="bg-[#FFF1C4] dark:bg-[#221F16] px-1.5 py-1 flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <div className="w-10 h-1 rounded-full bg-[#171E30] dark:bg-[#F2F5FC]" />
              <div className="w-5 h-1 rounded-full bg-[#1B3FCC] dark:bg-[#80A6FF]" />
            </div>
            <div className="w-full h-2.5 rounded bg-[#1B3FCC] dark:bg-[#80A6FF]" />
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'arch') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F7F4F0] dark:bg-[#0E1411] border border-[#DFD9D0] dark:border-white/[0.08] p-2 flex flex-col items-center justify-between gap-1.5">
        {/* Centered Sculpted Roman Arch */}
        <div className="w-10 h-11 rounded-t-full rounded-b-[4px] bg-[#D6CEC2] dark:bg-[#232F28] border border-[#C7BEB0]/60 dark:border-white/[0.08] shrink-0" />
        {/* Delicate Centered Caption + Hairline Plus */}
        <div className="w-full flex flex-col items-center gap-1">
          <div className="w-12 h-1 rounded-full bg-[#26332B] dark:bg-[#F2EEE7]" />
          <div className="w-full border-t border-[#DFD9D0] dark:border-white/[0.1] pt-1 flex items-center justify-between px-1">
            <div className="w-6 h-1 rounded-full bg-[#A5594B] dark:bg-[#E0A294]" />
            <div className="w-2.5 h-2.5 rounded-full border border-[#26332B]/55 dark:border-[#F2EEE7]/55" />
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'film') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#FBFBF9] dark:bg-[#070707] border border-[#DEDED8] dark:border-white/[0.1] p-2 flex flex-col justify-between gap-1">
        {/* Razor-Sharp 35mm Wide Frame */}
        <div className="flex items-center justify-between">
          <div className="w-5 h-0.5 bg-[#111110]/40 dark:bg-white/40" />
          <div className="w-3 h-0.5 bg-[#C83226] dark:bg-[#EF5A4D]" />
        </div>
        <div className="h-8 w-full bg-[#1C1C1A] dark:bg-[#222220]" />
        {/* Minimalist Exhibition Diptych Caption */}
        <div className="flex items-center gap-1.5 border-t border-[#111110]/15 dark:border-white/[0.12] pt-1">
          <div className="w-5 h-6 bg-[#D5D5CE] dark:bg-[#2A2A27] shrink-0" />
          <div className="flex-1 space-y-1">
            <div className="w-11 h-1 bg-[#111110] dark:bg-[#F3F3EF]" />
            <div className="w-6 h-0.5 bg-[#C83226] dark:bg-[#EF5A4D]" />
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'linen') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F6F2E9] dark:bg-[#14110E] border border-[#DDD4C4] dark:border-white/[0.08] p-1.5 flex flex-col">
        {/* Double-Rule Inner Book Cover */}
        <div className="flex-1 border border-[#C9BEA9] dark:border-white/[0.12] p-1.5 grid grid-cols-[1fr_1px_1fr] gap-1.5 items-center">
          {/* Left Page: Marginalia + Copy Lines */}
          <div className="space-y-1">
            <div className="w-4 h-0.5 bg-[#5E7261] dark:bg-[#9EB5A1]" />
            <div className="w-full h-1 bg-[#2E2119] dark:bg-[#EFE8DC]" />
            <div className="w-7 h-1 bg-[#2E2119]/45 dark:bg-[#EFE8DC]/45" />
            <div className="w-5 h-0.5 bg-[#5E7261] dark:bg-[#9EB5A1] mt-1" />
          </div>
          {/* Vertical Spine Crease */}
          <div className="h-full bg-[#D8CEBC] dark:bg-white/[0.12]" />
          {/* Right Page: Matted Book Plate Photo */}
          <div className="h-full bg-white dark:bg-[#1E1A16] p-1 border border-[#E2D9C9] dark:border-white/[0.06]">
            <div className="w-full h-full bg-[#D2C7B4] dark:bg-[#2F2821]" />
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'prism') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#FAF9F5] dark:bg-[#0F0D1A] border border-[#E2DFEE] dark:border-white/[0.08] flex flex-col">
        {/* Diagonal Color-Band Hero */}
        <div className="relative h-10 bg-[#1E1938] dark:bg-[#241E46] px-2 flex items-center justify-between overflow-hidden">
          <div className="w-10 h-1.5 rounded-full bg-white/90" />
          <div className="w-6 h-6 rounded-md bg-[#DF4A4A] dark:bg-[#FF7878] -rotate-6 border border-white/80" />
          <div className="absolute -bottom-2 inset-x-0 h-3 bg-[#FAF9F5] dark:bg-[#0F0D1A] -skew-y-2" />
        </div>
        {/* Alternating Soft-Tint Ribbon Rows */}
        <div className="flex-1 bg-[#DDF2EE] dark:bg-[#162928] px-2 flex items-center justify-between gap-2">
          <div className="w-6 h-6 rounded-md bg-[#B9DDD6] dark:bg-[#244341] rotate-3 shrink-0" />
          <div className="flex-1 space-y-1">
            <div className="w-12 h-1 rounded-full bg-[#1E1938] dark:bg-[#F5F3FA]" />
            <div className="w-7 h-1 rounded-full bg-[#DF4A4A] dark:bg-[#FF7878]" />
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'pane') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F4F2EE] dark:bg-[#0D1413] border border-[#D8D1C6] dark:border-white/[0.1] p-1.5 flex flex-col gap-1.5">
        {/* Greenhouse Split-Pane Hero */}
        <div className="flex-1 grid grid-cols-[1fr_1fr] gap-1.5">
          <div className="rounded-tl-[16px] rounded-br-[16px] rounded-tr-[3px] rounded-bl-[3px] bg-[#1F5652] dark:bg-[#234744]" />
          <div className="border-l border-b border-[#D8D1C6] dark:border-white/[0.12] pl-1.5 flex flex-col justify-center gap-1">
            <div className="w-9 h-1.5 rounded-full bg-[#3C2E24] dark:bg-[#F1EDE6]" />
            <div className="w-6 h-1 rounded-full bg-[#1F5652] dark:bg-[#7EC2BA]" />
          </div>
        </div>
        {/* Leaf-Drop Row */}
        <div className="flex items-center gap-1.5 pt-1 border-t border-[#D8D1C6] dark:border-white/[0.1]">
          <div className="flex-1 space-y-1">
            <div className="w-10 h-1 bg-[#3C2E24] dark:bg-[#F1EDE6]" />
            <div className="w-5 h-0.5 bg-[#1F5652] dark:bg-[#7EC2BA]" />
          </div>
          <div className="w-6 h-6 rounded-tr-[10px] rounded-bl-[10px] bg-[#C9C2B4] dark:bg-[#293B39] shrink-0" />
        </div>
      </div>
    );
  }

  if (designId === 'stamp') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F8F5EE] dark:bg-[#0E1420] border border-[#D9D3C7] dark:border-white/[0.1] flex flex-col">
        {/* Airmail Striped Trim */}
        <div className="h-1.5 w-full bg-[repeating-linear-gradient(135deg,#B83B3B_0_6px,#F8F5EE_6px_10px,#1E325C_10px_16px,#F8F5EE_16px_20px)] dark:bg-[repeating-linear-gradient(135deg,#EE8282_0_6px,#0E1420_6px_10px,#7EA4E0_10px_16px,#0E1420_16px_20px)]" />
        <div className="flex-1 p-2 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1 pt-0.5">
              <div className="w-10 h-1.5 bg-[#1E325C] dark:bg-[#F2ECE0]" />
              <div className="w-6 h-0.5 bg-[#B83B3B] dark:bg-[#EE8282]" />
            </div>
            {/* Postmark Circle Ring */}
            <div className="w-5 h-5 rounded-full border border-dashed border-[#B83B3B]/65 dark:border-[#EE8282]/65 shrink-0" />
          </div>
          {/* Dashed Stamp Row */}
          <div className="flex items-center gap-1.5 border-t border-dashed border-[#C7D0DF] dark:border-white/[0.14] pt-1.5">
            <div className="w-6 h-6 p-0.5 border border-dashed border-[#9AA6BD] bg-white dark:bg-[#161F31] shrink-0">
              <div className="w-full h-full bg-[#CCD4E0] dark:bg-[#2A3955]" />
            </div>
            <div className="flex-1 space-y-1">
              <div className="w-11 h-1 bg-[#1E325C] dark:bg-[#F2ECE0]" />
              <div className="w-5 h-0.5 bg-[#B83B3B] dark:bg-[#EE8282]" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'steps') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#FAF9F7] dark:bg-[#0F1117] border border-[#E4E0D9] dark:border-white/[0.08] p-2 flex flex-col justify-between gap-1.5">
        {/* Step 1: Left-Aligned Flat-Shadow Card */}
        <div className="w-[78%] h-5.5 bg-white dark:bg-[#181B24] border border-[#182138] dark:border-[#F4F2EC]/70 shadow-[3px_3px_0_#D96B38] dark:shadow-[3px_3px_0_#F29A6E] px-1.5 flex items-center justify-between">
          <div className="w-10 h-1 bg-[#182138] dark:bg-[#F4F2EC]" />
          <div className="w-3.5 h-3.5 bg-[#E6DDD1] dark:bg-[#2A2F3D]" />
        </div>
        {/* Step 2: Center Indented */}
        <div className="w-[78%] mx-auto h-5.5 bg-white dark:bg-[#181B24] border border-[#182138] dark:border-[#F4F2EC]/70 shadow-[3px_3px_0_#182138] dark:shadow-[3px_3px_0_#F4F2EC] px-1.5 flex items-center justify-between">
          <div className="w-10 h-1 bg-[#182138] dark:bg-[#F4F2EC]" />
          <div className="w-3.5 h-3.5 bg-[#F2DFD5] dark:bg-[#3A2B26]" />
        </div>
        {/* Step 3: Right Indented */}
        <div className="w-[78%] ml-auto h-5.5 bg-white dark:bg-[#181B24] border border-[#182138] dark:border-[#F4F2EC]/70 shadow-[3px_3px_0_#D96B38] dark:shadow-[3px_3px_0_#F29A6E] px-1.5 flex items-center justify-between">
          <div className="w-10 h-1 bg-[#182138] dark:bg-[#F4F2EC]" />
          <div className="w-3.5 h-3.5 bg-[#E6DDD1] dark:bg-[#2A2F3D]" />
        </div>
      </div>
    );
  }

  if (designId === 'halo') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F9F6F7] dark:bg-[#110D14] border border-[#E7DDE5] dark:border-white/[0.08] p-2 flex flex-col items-center justify-between">
        {/* Concentric Halo Oval Medallion */}
        <div className="relative p-1.5 rounded-full border border-dashed border-[#8A6D9C]/45 dark:border-[#C9AEDB]/40">
          <div className="p-1 rounded-full border border-[#D9CCE0] dark:border-[#C9AEDB]/30">
            <div className="w-8 h-10 rounded-full bg-[#DFD2E3] dark:bg-[#2C2033]" />
          </div>
        </div>
        {/* Poetic Centered Lines */}
        <div className="w-full flex flex-col items-center gap-1">
          <div className="w-12 h-1 rounded-full bg-[#2E1E2B] dark:bg-[#F6F1F5]" />
          <div className="w-6 h-0.5 rounded-full bg-[#8A6D9C] dark:bg-[#C9AEDB]" />
        </div>
      </div>
    );
  }

  if (designId === 'pleat') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F4F3EC] dark:bg-[#0D130F] border border-[#DAD7CB] dark:border-white/[0.1] grid grid-cols-3">
        {/* Three Alternating Byobu Folding-Screen Pleats */}
        <div className="bg-[#F4F3EC] dark:bg-[#0D130F] border-r border-[#DFDCD0] dark:border-white/[0.06] p-1.5 flex flex-col justify-between">
          <div className="w-full h-1.5 bg-[#2E4734] dark:bg-[#F1F0E7]" />
          <div className="w-4 h-0.5 bg-[#C8552E] dark:bg-[#EE8A64]" />
        </div>
        <div className="bg-[#ECEADF] dark:bg-[#131C16] border-r border-[#DFDCD0] dark:border-white/[0.06] p-1 flex flex-col justify-center">
          <div className="w-full h-10 bg-[#C7CEBD] dark:bg-[#243429]" />
        </div>
        <div className="bg-[#F4F3EC] dark:bg-[#0D130F] p-1.5 flex flex-col justify-end gap-1">
          <div className="w-full h-1 bg-[#2E4734]/75 dark:bg-[#F1F0E7]/75" />
          <div className="w-5 h-0.5 bg-[#C8552E] dark:bg-[#EE8A64]" />
        </div>
      </div>
    );
  }

  if (designId === 'eclipse') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F3F0EA] dark:bg-[#09090B] border border-[#DDD7CC] dark:border-[#D9B466]/20 flex flex-col justify-between">
        {/* Obsidian Dome + Rising Semicircle Horizon */}
        <div className="h-11 bg-[#121214] dark:bg-[#17171B] relative flex flex-col items-center justify-end overflow-hidden pt-2">
          <div className="w-11 h-5.5 rounded-t-full bg-[#D9B466]/80 dark:bg-[#D9B466]" />
        </div>
        {/* Alternating Crescent Half-Moon Rows */}
        <div className="flex-1 py-1.5 flex flex-col justify-between">
          <div className="flex items-center gap-1.5 pr-2">
            <div className="w-6 h-4 rounded-r-full bg-[#C7BEB0] dark:bg-[#2B2B31] shrink-0" />
            <div className="flex-1 h-1 bg-[#121214] dark:bg-[#F4EFE6]" />
          </div>
          <div className="flex flex-row-reverse items-center gap-1.5 pl-2">
            <div className="w-6 h-4 rounded-l-full bg-[#9A7532]/55 dark:bg-[#D9B466]/55 shrink-0" />
            <div className="flex-1 h-1 bg-[#121214]/70 dark:bg-[#F4EFE6]/70" />
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'reeldeck') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-white dark:bg-[#0B0B0D] border border-[#E6E6E2] dark:border-white/[0.08] p-2 pr-0 flex flex-col gap-1.5">
        {/* Category Header + Swipe Hint */}
        <div className="flex items-center justify-between pr-2">
          <div className="w-10 h-1.5 rounded-full bg-[#111111] dark:bg-white" />
          <div className="w-4 h-1 rounded-full bg-[#A1A1AA]/60" />
        </div>
        {/* Horizontal Swipe-Snap Tall Portrait Deck with Peeking Next Card */}
        <div className="flex-1 flex gap-1.5 overflow-hidden">
          <div className="w-[46%] h-full rounded-lg bg-[#27272A] dark:bg-[#1E1E24] p-1.5 flex flex-col justify-between shrink-0">
            <div className="self-end w-2.5 h-2.5 rounded-full bg-white/30" />
            <div className="space-y-1">
              <div className="w-full h-1 rounded-full bg-white/85" />
              <div className="w-5 h-0.5 rounded-full bg-white/55" />
            </div>
          </div>
          <div className="w-[46%] h-full rounded-lg bg-[#52525B] dark:bg-[#2A2A32] p-1.5 flex flex-col justify-between shrink-0">
            <div className="self-end w-2.5 h-2.5 rounded-full bg-white/30" />
            <div className="space-y-1">
              <div className="w-9 h-1 rounded-full bg-white/85" />
              <div className="w-5 h-0.5 rounded-full bg-white/55" />
            </div>
          </div>
          <div className="w-[14%] h-full rounded-l-lg bg-[#A1A1AA] dark:bg-[#3A3A44] shrink-0" />
        </div>
      </div>
    );
  }

  if (designId === 'broadsheet') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F0EEE6] dark:bg-[#111214] border border-[#111111]/15 dark:border-white/[0.1] p-2 flex flex-col gap-1.5">
        {/* Bold Broadsheet Category Word */}
        <div className="flex items-end justify-between">
          <div className="w-12 h-2 bg-[#111111] dark:bg-[#F5F3EC]" />
          <div className="w-3 h-1 bg-[#D4381E] dark:bg-[#FF6B4A]" />
        </div>
        {/* 3-Photo Zero-Gap Collage Header Strip */}
        <div className="h-5 grid grid-cols-3 gap-0.5">
          <div className="bg-[#C8C3B8] dark:bg-[#2A2B2E]" />
          <div className="bg-[#B0AAA0] dark:bg-[#35363B]" />
          <div className="bg-[#D5D0C6] dark:bg-[#232428]" />
        </div>
        {/* Pure Typography Zero-Thumbnail Rows */}
        <div className="flex-1 flex flex-col justify-between pt-0.5 border-t border-[#111111]/40 dark:border-white/[0.3]">
          <div className="flex items-center justify-between gap-2">
            <div className="w-14 h-1 bg-[#111111] dark:bg-[#F5F3EC]" />
            <div className="w-5 h-1 bg-[#D4381E] dark:bg-[#FF6B4A]" />
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-[#111111]/15 dark:border-white/[0.12] pt-1">
            <div className="w-11 h-1 bg-[#111111] dark:bg-[#F5F3EC]" />
            <div className="w-5 h-1 bg-[#111111]/60 dark:bg-[#F5F3EC]/60" />
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'collage') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#FAF8F4] dark:bg-[#0E0D0C] border border-[#E4DDD5] dark:border-white/[0.08] p-1.5 flex flex-col gap-1.5">
        {/* 1 Full-Width Magazine Lead Plate */}
        <div className="h-9 w-full rounded-md bg-[#4E1624]/80 dark:bg-[#2E1820] px-1.5 flex items-end pb-1">
          <div className="w-14 h-1 rounded-full bg-white/85" />
        </div>
        {/* 2 Side-by-Side Square Gallery Tiles */}
        <div className="flex-1 grid grid-cols-2 gap-1.5">
          <div className="flex flex-col gap-0.5">
            <div className="flex-1 rounded bg-[#D8CDD0] dark:bg-[#2A2024]" />
            <div className="w-8 h-1 rounded-full bg-[#4E1624]/75 dark:bg-[#F0B6C1]/75" />
          </div>
          <div className="flex flex-col gap-0.5">
            <div className="flex-1 rounded bg-[#C9BFC2] dark:bg-[#35262B]" />
            <div className="w-7 h-1 rounded-full bg-[#4E1624]/75 dark:bg-[#F0B6C1]/75" />
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'flipindex') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F5F7F8] dark:bg-[#0B0E11] border border-[#D8E0E3] dark:border-white/[0.08] p-2 flex flex-col justify-between">
        {/* Collapsed Compact Row 1 */}
        <div className="flex items-center justify-between border-b border-[#D8E0E3] dark:border-white/[0.1] pb-1">
          <div className="w-12 h-1 rounded-full bg-[#132026] dark:bg-[#EEF2F4]" />
          <div className="w-4 h-1 rounded-full bg-[#0C6B51] dark:bg-[#5CD6B2]" />
        </div>
        {/* Expanded Inline Photo Row 2 */}
        <div className="py-1 flex flex-col gap-1 border-b border-[#0C6B51]/40 dark:border-[#5CD6B2]/40">
          <div className="flex items-center justify-between">
            <div className="w-11 h-1 rounded-full bg-[#0C6B51] dark:bg-[#5CD6B2]" />
            <div className="w-2 h-1 rounded-full bg-[#0C6B51] dark:bg-[#5CD6B2]" />
          </div>
          <div className="h-7 w-full rounded bg-[#CFE0DB] dark:bg-[#192C27]" />
        </div>
        {/* Collapsed Compact Row 3 */}
        <div className="flex items-center justify-between pt-0.5">
          <div className="w-10 h-1 rounded-full bg-[#132026]/70 dark:bg-[#EEF2F4]/70" />
          <div className="w-4 h-1 rounded-full bg-[#0C6B51]/70 dark:bg-[#5CD6B2]/70" />
        </div>
      </div>
    );
  }

  if (designId === 'matchbook') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F5EFE4] dark:bg-[#0B0907] border border-[#DFD2BA] dark:border-[#2C241B] flex flex-col divide-y divide-[#9E6812]/40 dark:divide-[#F0B95A]/30">
        {/* Stacked Full-Bleed Poster Band 1 */}
        <div className="relative flex-1 bg-gradient-to-tr from-[#1A140F] via-[#3A2B1D] to-[#7D5726] dark:from-[#0A0806] dark:via-[#2D2014] dark:to-[#6E4919] px-2.5 py-1.5 flex items-end justify-between">
          <div className="space-y-0.5">
            <div className="w-12 h-1.5 rounded-full bg-[#FBF6EC]" />
            <div className="w-7 h-1 rounded-full bg-[#F0B95A]" />
          </div>
          <span className="font-mono text-[10px] font-bold text-[#FBF6EC]/55 leading-none self-start">01</span>
        </div>
        {/* Stacked Full-Bleed Poster Band 2 */}
        <div className="relative flex-1 bg-gradient-to-tr from-[#261D15] via-[#4D3B2B] to-[#946A34] dark:from-[#120E0A] dark:via-[#38291B] dark:to-[#825922] px-2.5 py-1.5 flex items-end justify-between">
          <div className="space-y-0.5">
            <div className="w-10 h-1.5 rounded-full bg-[#FBF6EC]" />
            <div className="w-6 h-1 rounded-full bg-[#F0B95A]" />
          </div>
          <span className="font-mono text-[10px] font-bold text-[#FBF6EC]/55 leading-none self-start">02</span>
        </div>
      </div>
    );
  }

  if (designId === 'chalkboard') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#EEF1EC] dark:bg-[#0E1210] border border-[#D4DCD1] dark:border-white/[0.08] p-2 grid grid-cols-2 gap-1.5">
        {/* Left Masonry Column: Tall + Short */}
        <div className="flex flex-col gap-1.5">
          <div className="relative flex-[1.5] rounded bg-white dark:bg-[#171E1A] border border-[#D8E0D5] dark:border-white/[0.08] p-1 flex flex-col gap-1">
            <span className="absolute -top-0.5 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-[#2F5D46] dark:bg-[#8AD1AE]" />
            <div className="flex-1 rounded-[3px] bg-[#C5D3C2] dark:bg-[#24342B]" />
            <div className="w-8 h-1 rounded-full bg-[#161D19]/75 dark:bg-[#E7ECE8]/75" />
          </div>
          <div className="h-4 rounded bg-white dark:bg-[#171E1A] border border-[#D8E0D5] dark:border-white/[0.08] px-1 flex items-center justify-between">
            <div className="w-6 h-1 rounded-full bg-[#161D19]/60 dark:bg-[#E7ECE8]/60" />
            <div className="w-3 h-1 rounded-full bg-[#2F5D46] dark:bg-[#8AD1AE]" />
          </div>
        </div>
        {/* Right Masonry Column: Compact + Medium */}
        <div className="flex flex-col gap-1.5">
          <div className="h-7 rounded bg-white dark:bg-[#171E1A] border border-[#D8E0D5] dark:border-white/[0.08] p-1 flex flex-col justify-between">
            <div className="w-7 h-1 rounded-full bg-[#161D19]/75 dark:bg-[#E7ECE8]/75" />
            <div className="w-4 h-1 rounded-full bg-[#2F5D46] dark:bg-[#8AD1AE]" />
          </div>
          <div className="relative flex-1 rounded bg-white dark:bg-[#171E1A] border border-[#D8E0D5] dark:border-white/[0.08] p-1 flex flex-col gap-1">
            <span className="absolute -top-0.5 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-[#2F5D46] dark:bg-[#8AD1AE]" />
            <div className="flex-1 rounded-[3px] bg-[#B8C9B6] dark:bg-[#213028]" />
            <div className="w-9 h-1 rounded-full bg-[#161D19]/70 dark:bg-[#E7ECE8]/70" />
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'carousel') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F6F5F2] dark:bg-[#0C0E12] border border-[#E2DED6] dark:border-white/[0.08] p-1.5 flex flex-col gap-1.5">
        {/* Large Spotlight Feature Stage */}
        <div className="relative flex-1 rounded-lg bg-gradient-to-tr from-[#2B201C] via-[#7A3F2B] to-[#C97B5E] dark:from-[#1B1310] dark:via-[#5E2E1D] dark:to-[#9F5137] px-2 py-1 flex items-end justify-between">
          <div className="space-y-0.5">
            <div className="w-11 h-1.5 rounded-full bg-white/95" />
            <div className="w-6 h-1 rounded-full bg-[#F09270]" />
          </div>
          <span className="font-mono text-[8px] text-white/75 self-start">01/04</span>
        </div>
        {/* Horizontal Thumbnail Filmstrip */}
        <div className="grid grid-cols-4 gap-1 h-4">
          <div className="rounded-[3px] bg-[#B04C2B] dark:bg-[#F09270] ring-1 ring-[#181A1F]/40 dark:ring-white/60" />
          <div className="rounded-[3px] bg-[#DCD6CB] dark:bg-[#232730]" />
          <div className="rounded-[3px] bg-[#CFC8BC] dark:bg-[#1E222A]" />
          <div className="rounded-[3px] bg-[#DCD6CB] dark:bg-[#232730]" />
        </div>
      </div>
    );
  }

  if (designId === 'dimsum') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#FBF8F1] dark:bg-[#0D1018] border border-[#E6DDC8] dark:border-white/[0.09] p-2 flex flex-col justify-between">
        {[0, 1, 2].map((row) => (
          <div
            key={row}
            className={`flex items-center gap-1.5 ${
              row < 2 ? 'pb-1.5 border-b border-dashed border-[#DFD4BC] dark:border-white/[0.1]' : ''
            }`}
          >
            <div className="w-4 h-4 rounded-full bg-[#D7CFC0] dark:bg-[#242B3A] shrink-0" />
            <div className="w-10 h-1 rounded-full bg-[#191A1E]/80 dark:bg-[#F0ECE4]/80" />
            <div className="flex-1 border-b border-dotted border-[#C9BEA6] dark:border-white/20" />
            <div
              className={`w-3.5 h-3.5 rounded-[3px] border shrink-0 flex items-center justify-center ${
                row === 1
                  ? 'border-[#B83227] dark:border-[#F27B72] bg-[#B83227] dark:bg-[#F27B72]'
                  : 'border-[#B83227]/55 dark:border-[#F27B72]/55'
              }`}
            >
              {row === 1 && <span className="w-1 h-1 rounded-full bg-white dark:bg-[#0D1018]" />}
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (designId === 'bentostory') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F2F3F0] dark:bg-[#0B0D0F] border border-[#DCE1DD] dark:border-white/[0.09] p-1.5 flex flex-col gap-1">
        {/* Top Feature Split Bento Tile */}
        <div className="h-9 rounded-lg bg-[#E0ECEA] dark:bg-[#152524] overflow-hidden flex items-stretch">
          <div className="w-11 bg-[#0D5C63]/28 dark:bg-[#56C2C9]/28 shrink-0" />
          <div className="flex-1 p-1.5 flex flex-col justify-between min-w-0">
            <div className="w-11 h-1.5 rounded-full bg-[#14201E]/85 dark:bg-[#EFF4F3]/85" />
            <div className="flex items-center justify-between gap-1">
              <div className="w-6 h-1 rounded-full bg-[#0D5C63] dark:bg-[#56C2C9]" />
              <div className="w-4 h-2.5 rounded bg-[#0D5C63] dark:bg-[#56C2C9]" />
            </div>
          </div>
        </div>
        {/* Bottom Dual Square Bento Pair */}
        <div className="flex-1 grid grid-cols-2 gap-1">
          {[0, 1].map((col) => (
            <div
              key={col}
              className="rounded-lg bg-white dark:bg-[#14181D] p-1 flex items-center gap-1"
            >
              <div className="w-5 h-5 rounded-md bg-[#E1E7E6] dark:bg-[#222B30] shrink-0" />
              <div className="flex-1 space-y-1 min-w-0">
                <div className="w-full h-1 rounded-full bg-[#14201E]/75 dark:bg-[#EFF4F3]/75" />
                <div className="w-4 h-1 rounded-full bg-[#0D5C63]/75 dark:bg-[#56C2C9]/80" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'swatchbook') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F9F8F6] dark:bg-[#0D0D10] border border-[#E4E1DA] dark:border-white/[0.09] flex flex-col">
        {/* 6-Color Mineral Swatch Edge Ribbon */}
        <div className="h-1.5 w-full grid grid-cols-6 shrink-0">
          <span className="bg-[#B4432C] dark:bg-[#F29B89]" />
          <span className="bg-[#2E6A4E] dark:bg-[#7FD1A6]" />
          <span className="bg-[#2A558C] dark:bg-[#8FB9F0]" />
          <span className="bg-[#9A6314] dark:bg-[#F1C26B]" />
          <span className="bg-[#6B3A6E] dark:bg-[#DDA1E0]" />
          <span className="bg-[#1B646C] dark:bg-[#76CFD6]" />
        </div>
        <div className="flex-1 p-1.5 flex flex-col gap-1.5 justify-between">
          {/* Category Bookplate Header */}
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-[3px] bg-[#B4432C] dark:bg-[#F29B89]" />
              <div className="w-11 h-1 rounded-full bg-[#1A1918]/80 dark:bg-[#F4F2EE]/80" />
            </div>
            <div className="w-3 h-1 rounded-full bg-[#B4432C]/60 dark:bg-[#F29B89]/65" />
          </div>
          {/* Twin Split Swatch Cards */}
          <div className="flex-1 grid grid-cols-2 gap-1">
            <div className="rounded-md overflow-hidden border border-[#E6D6D1] dark:border-[#F29B89]/25 flex flex-col bg-white dark:bg-[#151519]">
              <div className="flex-1 bg-[#B4432C]/22 dark:bg-[#F29B89]/22" />
              <div className="px-1 py-1 bg-[#FBF1EE] dark:bg-[#221614] flex items-center justify-between">
                <span className="w-7 h-1 rounded-full bg-[#1A1918]/75 dark:bg-[#F4F2EE]/80" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#B4432C] dark:bg-[#F29B89]" />
              </div>
            </div>
            <div className="rounded-md overflow-hidden border border-[#D4E2D8] dark:border-[#7FD1A6]/25 flex flex-col bg-white dark:bg-[#151519]">
              <div className="flex-1 bg-[#2E6A4E]/22 dark:bg-[#7FD1A6]/22" />
              <div className="px-1 py-1 bg-[#EFF5F0] dark:bg-[#131E18] flex items-center justify-between">
                <span className="w-7 h-1 rounded-full bg-[#1A1918]/75 dark:bg-[#F4F2EE]/80" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#2E6A4E] dark:bg-[#7FD1A6]" />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'diptych') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#FAF9F5] dark:bg-[#0F0F12] border border-[#141414]/25 dark:border-white/[0.12] p-2 flex flex-col justify-between gap-1.5">
        {/* Swiss Poster Hard-Shadow Tile */}
        <div className="grid grid-cols-2 gap-2 flex-1">
          {[0, 1].map((col) => (
            <div
              key={col}
              className="bg-white dark:bg-[#17171C] border-[1.5px] border-[#141414] dark:border-[#EAE6DE] shadow-[2.5px_2.5px_0_#141414] dark:shadow-[2.5px_2.5px_0_#F5C518] flex flex-col overflow-hidden"
            >
              <div className="flex items-center justify-between border-b-[1.5px] border-[#141414] dark:border-[#EAE6DE] h-3">
                <span className="w-2.5 h-1 ml-1 bg-[#141414]/65 dark:bg-[#EAE6DE]/65" />
                <span className="h-full w-6 bg-[#141414] dark:bg-[#F5C518]" />
              </div>
              <div className="flex-1 bg-[#EAE6DC] dark:bg-[#24242C]" />
              <div className={`h-3 border-t-[1.5px] border-[#141414] dark:border-[#EAE6DE] ${col === 0 ? 'bg-[#F5C518]' : 'bg-[#FAF9F5] dark:bg-[#17171C]'}`} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'pebble') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F0F4F8] dark:bg-[#0A1018] border border-[#D4DFEA] dark:border-white/[0.08] p-2 flex flex-col justify-between">
        {/* Alternating Organic Floating Pebble Zigzag Rows */}
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-[42%_58%_52%_48%/48%_40%_60%_52%] bg-[#3252C8]/25 dark:bg-[#84A4FF]/28 shrink-0" />
          <div className="flex-1 space-y-1 min-w-0">
            <div className="w-14 h-1.5 rounded-full bg-[#142130]/80 dark:bg-[#EFF4FA]/85" />
            <div className="w-8 h-1 rounded-full bg-[#3252C8] dark:bg-[#84A4FF]" />
          </div>
          <div className="w-4 h-4 rounded-full bg-[#3252C8] dark:bg-[#84A4FF] shrink-0" />
        </div>
        <div className="flex items-center gap-2 flex-row-reverse">
          <div className="w-8 h-8 rounded-[54%_46%_42%_58%/42%_54%_46%_58%] bg-[#3252C8]/20 dark:bg-[#84A4FF]/22 shrink-0" />
          <div className="flex-1 space-y-1 flex flex-col items-end min-w-0">
            <div className="w-14 h-1.5 rounded-full bg-[#142130]/80 dark:bg-[#EFF4FA]/85" />
            <div className="w-8 h-1 rounded-full bg-[#3252C8]/75 dark:bg-[#84A4FF]/75" />
          </div>
          <div className="w-4 h-4 rounded-full border border-[#3252C8] dark:border-[#84A4FF] shrink-0" />
        </div>
      </div>
    );
  }

  if (designId === 'coupon') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#EEF0EA] dark:bg-[#100B0D] border border-[#D8DCD3] dark:border-white/[0.09] p-2 flex flex-col justify-between gap-1.5">
        {[0, 1].map((row) => (
          <div
            key={row}
            className="relative flex-1 rounded-lg bg-white dark:bg-[#191215] border border-[#DFD8DC] dark:border-white/[0.1] flex items-stretch overflow-hidden"
          >
            <div className="flex-1 px-1.5 py-1 flex items-center gap-1.5 min-w-0">
              <div className="w-5 h-5 rounded-md bg-[#E2D8DC] dark:bg-[#2C1F25] shrink-0" />
              <div className="space-y-1 flex-1 min-w-0">
                <div className="w-11 h-1 rounded-full bg-[#1C1518]/80 dark:bg-[#F7F1F3]/85" />
                <div className="w-7 h-0.5 rounded-full bg-[#7A1F3D]/55 dark:bg-[#F09BB5]/60" />
              </div>
            </div>
            <div className="relative w-9 bg-[#F7EDF1] dark:bg-[#26181F] border-l border-dashed border-[#C7A6B3] dark:border-[#F09BB5]/35 flex flex-col items-center justify-center gap-0.5 shrink-0">
              <span className="absolute -top-1.5 -left-1.5 w-3 h-3 rounded-full bg-[#EEF0EA] dark:bg-[#100B0D] border border-[#DFD8DC] dark:border-white/[0.1]" />
              <span className="absolute -bottom-1.5 -left-1.5 w-3 h-3 rounded-full bg-[#EEF0EA] dark:bg-[#100B0D] border border-[#DFD8DC] dark:border-white/[0.1]" />
              <span className="w-4 h-1 rounded-full bg-[#7A1F3D] dark:bg-[#F09BB5]" />
              <span className="w-3.5 h-2 rounded-[3px] bg-[#7A1F3D] dark:bg-[#F09BB5]" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (designId === 'plaza') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#EAF3F1] dark:bg-[#091110] border border-[#CFE0DC] dark:border-white/[0.08] px-2 pt-4 pb-2 grid grid-cols-2 gap-2 items-end">
        {[0, 1].map((col) => (
          <div
            key={col}
            className="relative h-14 rounded-2xl bg-white dark:bg-[#121E1D] pt-5 px-1.5 pb-1.5 flex flex-col items-center justify-between"
          >
            <div className="absolute -top-4 w-8 h-8 rounded-full bg-[#DCE6E4] dark:bg-[#223432] ring-[3px] ring-white dark:ring-[#121E1D] shadow-sm" />
            <div className="w-10 h-1 rounded-full bg-[#122120]/80 dark:bg-[#EFF5F4]/85" />
            <div className={`w-full h-3 rounded-lg ${col === 0 ? 'bg-[#E05A2B] dark:bg-[#FF9870]' : 'bg-[#EAF3F1] dark:bg-[#1D2E2C]'}`} />
          </div>
        ))}
      </div>
    );
  }

  if (designId === 'scallop') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#FBF7EE] dark:bg-[#0B1220] border border-[#E5DEC9] dark:border-white/[0.09] flex flex-col">
        {/* Striped Scalloped Bakery Awning */}
        <div className="grid grid-cols-6 shrink-0">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <span
              key={i}
              className={`h-5 rounded-b-full ${
                i % 2 === 0
                  ? 'bg-[#C83344] dark:bg-[#FF7A8B]'
                  : 'bg-[#FFFDF8] dark:bg-[#1B2A45]'
              }`}
            />
          ))}
        </div>
        <div className="flex-1 p-2 flex flex-col justify-between gap-1.5">
          {[0, 1].map((row) => (
            <div
              key={row}
              className="flex items-center gap-1.5 bg-white dark:bg-[#121C2E] rounded-lg p-1 border border-[#E5DEC9] dark:border-white/[0.08]"
            >
              <div className="w-5 h-5 rounded-md bg-[#E6DDD0] dark:bg-[#22314D] shrink-0" />
              <div className="flex-1 space-y-1 min-w-0">
                <div className="w-11 h-1 rounded-full bg-[#182842]/85 dark:bg-[#F3F5F8]/85" />
                <div className="w-6 h-0.5 rounded-full bg-[#C83344]/65 dark:bg-[#FF7A8B]/70" />
              </div>
              <div className="w-4 h-4 rounded-full bg-[#182842] dark:bg-[#FF7A8B] shrink-0" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'chamfer') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#EAECF0] dark:bg-[#0C0E11] border border-[#CFD5DD] dark:border-white/[0.09] p-2 flex flex-col justify-between gap-1.5">
        {[0, 1].map((row) => (
          <div
            key={row}
            className="flex-1 bg-white dark:bg-[#15181E] [clip-path:polygon(0_0,calc(100%-8px)_0,100%_8px,100%_100%,8px_100%,0_calc(100%-8px))] p-1.5 flex items-center gap-2"
          >
            <div className="w-7 h-full bg-[#D5DBE3] dark:bg-[#242934] [clip-path:polygon(0_0,calc(100%-5px)_0,100%_5px,100%_100%,5px_100%,0_calc(100%-5px))] shrink-0" />
            <div className="flex-1 space-y-1 min-w-0">
              <div className="w-12 h-1 bg-[#16191D]/85 dark:bg-[#F2F4F7]/85" />
              <div className="w-7 h-0.5 bg-[#525864]/60 dark:bg-[#9BA3B0]/60" />
            </div>
            <div className="w-6 h-3.5 bg-[#DF4E14] dark:bg-[#FF7A45] [clip-path:polygon(0_0,calc(100%-4px)_0,100%_4px,100%_100%,4px_100%,0_calc(100%-4px))] shrink-0" />
          </div>
        ))}
      </div>
    );
  }

  if (designId === 'storystack') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F5F3EE] dark:bg-[#0A0B0D] border border-[#DDD8CC] dark:border-white/[0.08] p-2.5 flex items-center justify-center">
        {/* Physical Rotated Stacked Card Deck */}
        <div className="relative w-24 h-[74px]">
          <div className="absolute inset-0 rounded-xl bg-[#D8D3C6] dark:bg-[#1E2226] rotate-6 translate-x-2" />
          <div className="absolute inset-0 rounded-xl bg-[#E4E0D6] dark:bg-[#161A1D] -rotate-3 -translate-x-1.5" />
          <div className="relative w-full h-full rounded-xl bg-white dark:bg-[#121614] border border-[#1B4332]/20 dark:border-[#74C69D]/30 overflow-hidden flex flex-col">
            <div className="flex-1 bg-[#1B4332]/20 dark:bg-[#74C69D]/20 p-1.5 flex items-start gap-0.5">
              <span className="h-0.5 flex-1 rounded-full bg-white" />
              <span className="h-0.5 flex-1 rounded-full bg-white/40" />
              <span className="h-0.5 flex-1 rounded-full bg-white/40" />
            </div>
            <div className="p-1.5 space-y-1">
              <div className="w-12 h-1 rounded-full bg-[#121212]/80 dark:bg-[#F5F3EE]/85" />
              <div className="flex items-center justify-between gap-1">
                <span className="w-3 h-2 rounded-full bg-[#EAE6DC] dark:bg-[#242B28]" />
                <span className="flex-1 h-2.5 rounded-full bg-[#1B4332] dark:bg-[#74C69D]" />
                <span className="w-3 h-2 rounded-full bg-[#EAE6DC] dark:bg-[#242B28]" />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'splitbook') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-white dark:bg-[#0C0F14] border border-[#E4E1DB] dark:border-white/[0.08] p-2 grid grid-cols-[1.05fr_1fr] gap-2">
        {/* Sticky Left Live Stage */}
        <div className="flex flex-col gap-1">
          <div className="flex-1 rounded-lg bg-[#D94E28]/18 dark:bg-[#FF7F5C]/20" />
          <div className="w-10 h-1 rounded-full bg-[#141720]/80 dark:bg-[#F4F5F7]/85" />
          <div className="w-full h-2.5 rounded-md bg-[#D94E28] dark:bg-[#FF7F5C]" />
        </div>
        {/* Pure-Type Right Index Lines */}
        <div className="flex flex-col justify-between divide-y divide-[#ECE8E2] dark:divide-white/[0.08] py-0.5">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="flex items-center justify-between gap-1 py-1 first:pt-0 last:pb-0">
              <span className={`h-1 rounded-full ${row === 0 ? 'w-9 bg-[#D94E28] dark:bg-[#FF7F5C]' : 'w-8 bg-[#141720]/45 dark:bg-white/40'}`} />
              <span className="w-3 h-1 rounded-full bg-[#141720]/30 dark:bg-white/25" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'radialdial') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F6F7F4] dark:bg-[#100C15] border border-[#E2DEE8] dark:border-white/[0.08] p-2 flex flex-col items-center justify-between">
        {/* Centered Orbital Turntable Plate */}
        <div className="relative flex items-center justify-center">
          <div className="w-14 h-14 rounded-full border border-dashed border-[#7B2D5F]/45 dark:border-[#E8A4C9]/45 flex items-center justify-center">
            <div className="w-10 h-10 rounded-full bg-white dark:bg-[#1B1423] border-2 border-[#7B2D5F] dark:border-[#E8A4C9] flex items-center justify-center">
              <div className="w-7 h-7 rounded-full bg-[#7B2D5F]/20 dark:bg-[#E8A4C9]/25" />
            </div>
          </div>
          <span className="absolute -left-5 w-3.5 h-3.5 rounded-full bg-[#EDE7F1] dark:bg-[#23192D]" />
          <span className="absolute -right-5 w-3.5 h-3.5 rounded-full bg-[#7B2D5F] dark:bg-[#E8A4C9]" />
        </div>
        {/* Satellite Avatar Strip */}
        <div className="flex items-center gap-1.5">
          {[0, 1, 2, 3, 4].map((dot) => (
            <span
              key={dot}
              className={`rounded-full ${
                dot === 2
                  ? 'w-3.5 h-3.5 bg-[#7B2D5F] dark:bg-[#E8A4C9]'
                  : 'w-2.5 h-2.5 bg-[#D8D0E0] dark:bg-[#2C2138]'
              }`}
            />
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'ledgerbar') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#ECEEF1] dark:bg-[#0C0E11] border border-[#D9DDE3] dark:border-white/[0.08] px-3 pt-2 pb-1 flex flex-col items-center">
        {/* Serrated Paper Order Slip */}
        <div className="w-full max-w-[132px] flex-1 bg-[#FCFBF7] dark:bg-[#15181E] border-x border-t border-[#D6D4CC] dark:border-white/[0.1] px-2 pt-1.5 pb-1 flex flex-col justify-between">
          <div className="space-y-1.5">
            {[0, 1, 2].map((row) => (
              <div
                key={row}
                className="flex items-center gap-1 pb-1 border-b border-dashed border-[#D6D4CC] dark:border-white/[0.12]"
              >
                <span className={`h-1 rounded-full ${row === 0 ? 'w-10 bg-[#0F5C6E] dark:bg-[#5BC0D4]' : 'w-8 bg-[#191C21]/55 dark:bg-[#F3F2EE]/45'}`} />
                <span className="flex-1 border-b border-dotted border-[#B8B5AC] dark:border-white/20" />
                <span
                  className={`w-2.5 h-2.5 border shrink-0 ${
                    row === 0
                      ? 'bg-[#0F5C6E] border-[#0F5C6E] dark:bg-[#5BC0D4] dark:border-[#5BC0D4]'
                      : 'border-[#9B9990] dark:border-white/30'
                  }`}
                />
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between pt-0.5 border-t border-double border-[#191C21]/30 dark:border-white/25">
            <span className="w-6 h-1 rounded-full bg-[#191C21]/45 dark:bg-white/40" />
            <span className="w-5 h-1 rounded-full bg-[#0F5C6E] dark:bg-[#5BC0D4]" />
          </div>
        </div>
        <div className="w-full max-w-[132px] h-1.5 bg-[repeating-linear-gradient(135deg,transparent,transparent_3px,#FCFBF7_3px,#FCFBF7_6px)] dark:bg-[repeating-linear-gradient(135deg,transparent,transparent_3px,#15181E_3px,#15181E_6px)] opacity-90" />
      </div>
    );
  }

  if (designId === 'zinewall') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#FAF9F6] dark:bg-[#0D120F] border border-[#E2E4DF] dark:border-white/[0.08] p-2 flex flex-col gap-1.5">
        {/* Full-Width Lead Spread */}
        <div className="h-9 rounded-lg bg-[#2F5D3A]/20 dark:bg-[#86EFAC]/20 relative overflow-hidden flex items-end p-1">
          <span className="w-12 h-1 rounded-full bg-[#111315]/75 dark:bg-[#F2F4F1]/80" />
          <span className="absolute top-1 right-1 w-3.5 h-3.5 rounded-full bg-[#2F5D3A] dark:bg-[#86EFAC]" />
        </div>
        {/* Paired Portrait Plates */}
        <div className="flex-1 grid grid-cols-2 gap-1.5">
          {[0, 1].map((col) => (
            <div key={col} className="flex flex-col gap-1">
              <div className="flex-1 rounded-md bg-[#2F5D3A]/14 dark:bg-[#86EFAC]/14" />
              <div className="h-1 w-10 rounded-full bg-[#111315]/60 dark:bg-[#F2F4F1]/65" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'dishfeed') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-white dark:bg-[#0B0F14] border border-[#DFE4EC] dark:border-white/[0.08] p-2 flex flex-col gap-1.5">
        {/* Top Post Header: Name + Price */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <span className="w-3 h-3 rounded-full bg-[#EEF4FB] dark:bg-[#162333] border border-[#1D4E89]/25 dark:border-[#74B3F5]/30 shrink-0" />
            <span className="w-14 h-1 rounded-full bg-[#17191C]/80 dark:bg-[#F3F5F8]/85" />
          </div>
          <span className="w-6 h-1 rounded-full bg-[#1D4E89] dark:bg-[#74B3F5]" />
        </div>
        {/* Full-Width Unobstructed Photo Frame */}
        <div className="flex-1 rounded-lg bg-[#1D4E89]/14 dark:bg-[#74B3F5]/18" />
        {/* Bottom Action Bar */}
        <div className="flex items-center justify-between gap-2">
          <span className="w-12 h-3 rounded-full bg-[#1D4E89] dark:bg-[#74B3F5]" />
          <span className="w-8 h-1 rounded-full bg-[#17191C]/35 dark:bg-white/30" />
        </div>
      </div>
    );
  }

  if (designId === 'cinestrip') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F4F3EF] dark:bg-[#0B0E0D] border border-[#E0DDD4] dark:border-white/[0.08] p-2 flex flex-col justify-between gap-2">
        {[0, 1].map((row) => (
          <div key={row} className="space-y-1">
            <div className="h-5 w-full rounded bg-[#1D6B53]/20 dark:bg-[#5FD0AD]/20" />
            <div className="flex items-center justify-between gap-2">
              <span className="h-1 flex-1 rounded-full bg-[#161616]/75 dark:bg-[#F2F4F2]/80" />
              <span className="w-px h-2.5 bg-[#D4D1C8] dark:bg-white/20" />
              <span className="w-6 h-1 rounded-full bg-[#1D6B53] dark:bg-[#5FD0AD]" />
              <span className="w-3 h-3 rounded-full bg-[#1D6B53] dark:bg-[#5FD0AD]" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (designId === 'colorblock') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#FAF9F7] dark:bg-[#0D0C0B] border border-[#E6E1DA] dark:border-white/[0.08] p-2 flex flex-col gap-1.5">
        {/* Row 1: Photo Left + Sand Block Right */}
        <div className="flex-1 rounded-lg overflow-hidden grid grid-cols-[44%_56%]">
          <div className="bg-[#181614]/15 dark:bg-white/15" />
          <div className="bg-[#F4EBD9] dark:bg-[#272017] p-1.5 flex flex-col justify-between">
            <span className="w-10 h-1 rounded-full bg-[#181614]/75 dark:bg-[#F6F4F0]/80" />
            <div className="flex items-center justify-between">
              <span className="w-6 h-1 rounded-full bg-[#181614]/50 dark:bg-[#F6F4F0]/55" />
              <span className="w-3 h-2.5 rounded-sm bg-[#181614] dark:bg-[#F6F4F0]" />
            </div>
          </div>
        </div>
        {/* Row 2: Pistachio Block Left + Photo Right */}
        <div className="flex-1 rounded-lg overflow-hidden grid grid-cols-[56%_44%]">
          <div className="bg-[#E2EFE2] dark:bg-[#17261B] p-1.5 flex flex-col justify-between">
            <span className="w-10 h-1 rounded-full bg-[#181614]/75 dark:bg-[#F6F4F0]/80" />
            <div className="flex items-center justify-between">
              <span className="w-6 h-1 rounded-full bg-[#181614]/50 dark:bg-[#F6F4F0]/55" />
              <span className="w-3 h-2.5 rounded-sm bg-[#181614] dark:bg-[#F6F4F0]" />
            </div>
          </div>
          <div className="bg-[#181614]/15 dark:bg-white/15" />
        </div>
      </div>
    );
  }

  if (designId === 'dockcard') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F3F4F2] dark:bg-[#0E1110] border border-[#E0E2DE] dark:border-white/[0.08] p-2 flex flex-col items-center justify-between">
        {/* Full-Width Photo + Overlapping Floating Action Dock */}
        <div className="w-full flex flex-col items-center">
          <div className="w-full h-11 rounded-xl bg-[#B45309]/18 dark:bg-[#F5B749]/20" />
          <div className="-mt-3 w-[82%] h-5 rounded-full bg-white dark:bg-[#1A1F1D] border border-[#E2E4E0] dark:border-white/[0.12] px-2 flex items-center justify-between shadow-sm">
            <span className="w-6 h-1 rounded-full bg-[#151B18]/70 dark:bg-[#F2F4F2]/75" />
            <span className="w-5 h-2.5 rounded-full bg-[#B45309] dark:bg-[#F5B749]" />
          </div>
        </div>
        {/* Centered Caption Below */}
        <div className="flex flex-col items-center gap-1 pb-0.5">
          <span className="w-16 h-1 rounded-full bg-[#151B18]/75 dark:bg-[#F2F4F2]/80" />
          <span className="w-10 h-1 rounded-full bg-[#151B18]/35 dark:bg-[#F2F4F2]/35" />
        </div>
      </div>
    );
  }

  if (designId === 'centerfold') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#FAF7F2] dark:bg-[#110D0F] border border-[#CBBFA9] dark:border-white/[0.14] p-1">
        <div className="w-full h-full rounded-lg border border-[#CBBFA9]/70 dark:border-white/[0.1] px-2.5 py-1.5 flex flex-col items-center justify-between">
          <span className="w-12 h-1.5 rounded-full bg-[#6E1F32] dark:bg-[#DFC089]" />
          <div className="w-full h-6 rounded-md bg-[#6E1F32]/12 dark:bg-[#DFC089]/14" />
          <div className="flex flex-col items-center gap-1 w-full">
            <span className="w-16 h-1 rounded-full bg-[#1E1A18]/75 dark:bg-[#F4EFEA]/80" />
            <span className="w-10 h-1 rounded-full bg-[#6E1F32]/65 dark:bg-[#DFC089]/70" />
            <span className="w-7 h-2 rounded-full border border-[#6E1F32]/50 dark:border-[#DFC089]/55" />
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'exhibit') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F5F4F0] dark:bg-[#0D0E10] border border-[#E2E0D8] dark:border-white/[0.08] p-2 grid grid-cols-3 gap-1.5 items-start">
        <div className="space-y-1">
          <div className="w-full h-11 rounded-sm bg-[#1E40AF]/16 dark:bg-[#7CA4FF]/18" />
          <span className="block w-4/5 h-1 rounded-full bg-[#141619]/75 dark:bg-[#F4F4F2]/80" />
          <span className="block w-1/2 h-1 rounded-full bg-[#1E40AF]/70 dark:bg-[#7CA4FF]/75" />
        </div>
        <div className="space-y-1">
          <div className="w-full h-7 rounded-sm bg-[#141619]/14 dark:bg-white/15" />
          <span className="block w-3/4 h-1 rounded-full bg-[#141619]/75 dark:bg-[#F4F4F2]/80" />
          <div className="w-full h-7 rounded-sm bg-[#1E40AF]/12 dark:bg-[#7CA4FF]/14 mt-1" />
        </div>
        <div className="space-y-1">
          <div className="w-full h-9 rounded-sm bg-[#141619]/12 dark:bg-white/14" />
          <span className="block w-5/6 h-1 rounded-full bg-[#141619]/75 dark:bg-[#F4F4F2]/80" />
          <span className="block w-1/2 h-1 rounded-full bg-[#1E40AF]/70 dark:bg-[#7CA4FF]/75" />
        </div>
      </div>
    );
  }

  if (designId === 'counter') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#EEF1F4] dark:bg-[#0C1014] border border-[#DCE2E8] dark:border-white/[0.08] p-2 flex flex-col justify-between gap-1.5">
        <div className="flex gap-1.5 overflow-hidden">
          <div className="w-[54%] shrink-0 rounded-lg bg-white dark:bg-[#131920] p-1 space-y-1">
            <div className="h-6 rounded bg-[#0F5C6E]/18 dark:bg-[#5BC4DA]/20" />
            <div className="flex items-center justify-between gap-1">
              <span className="flex-1 h-1 rounded-full bg-[#142029]/75 dark:bg-[#EEF3F6]/80" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#0F5C6E] dark:bg-[#5BC4DA]" />
            </div>
          </div>
          <div className="w-[54%] shrink-0 rounded-lg bg-white dark:bg-[#131920] p-1 space-y-1 opacity-85">
            <div className="h-6 rounded bg-[#0F5C6E]/14 dark:bg-[#5BC4DA]/16" />
            <span className="block w-2/3 h-1 rounded-full bg-[#142029]/70 dark:bg-[#EEF3F6]/70" />
          </div>
        </div>
        <div className="border-t border-[#D2DBE2] dark:border-white/[0.1] pt-1 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="flex-1 h-1 rounded-full bg-[#142029]/70 dark:bg-[#EEF3F6]/75" />
            <span className="w-5 h-1 rounded-full bg-[#0F5C6E] dark:bg-[#5BC4DA]" />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="w-2/3 h-1 rounded-full bg-[#142029]/55 dark:bg-[#EEF3F6]/60" />
            <span className="w-5 h-1 rounded-full bg-[#0F5C6E]/70 dark:bg-[#5BC4DA]/70" />
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'kiosk') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#D3D0C8] dark:bg-white/[0.14] border border-[#D3D0C8] dark:border-white/[0.14] grid grid-cols-2 gap-px">
        {[0, 1].map((idx) => (
          <div key={idx} className="bg-[#F8F7F4] dark:bg-[#101011] flex flex-col justify-between">
            <div className="h-10 bg-[#171717]/12 dark:bg-white/14" />
            <div className="px-2 py-1 space-y-1">
              <span className="block w-4/5 h-1 rounded-full bg-[#171717]/75 dark:bg-[#F4F3EF]/80" />
              <span className="block w-1/2 h-1 rounded-full bg-[#C23B22]/75 dark:bg-[#FF7B63]/80" />
            </div>
            <div className="h-4 border-t border-[#D3D0C8] dark:border-white/[0.12] flex items-center justify-center">
              <span className="w-6 h-1 rounded-full bg-[#C23B22] dark:bg-[#FF7B63]" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (designId === 'matboard') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#FAF9F6] dark:bg-[#0D0E0D] border border-[#E2DFD7] dark:border-white/[0.08] p-1.5 flex gap-1.5">
        <div className="flex-1 bg-[#E7ECE8] dark:bg-[#161C19] p-1.5 flex flex-col justify-between">
          <span className="w-6 h-0.5 rounded-full bg-[#244B3C]/65 dark:bg-[#8AD4B4]/70" />
          <div className="w-full h-9 bg-[#244B3C]/18 dark:bg-[#8AD4B4]/18" />
          <div className="flex items-center justify-between gap-1">
            <span className="flex-1 h-1 rounded-full bg-[#1A211D]/75 dark:bg-[#EEF2EF]/80" />
            <span className="w-3.5 h-2 rounded-full bg-[#244B3C] dark:bg-[#8AD4B4]" />
          </div>
        </div>
        <div className="flex-1 bg-[#EFE9DF] dark:bg-[#1D1814] p-1.5 flex flex-col justify-between">
          <span className="w-6 h-0.5 rounded-full bg-[#244B3C]/65 dark:bg-[#8AD4B4]/70" />
          <div className="w-full h-9 bg-[#244B3C]/14 dark:bg-[#8AD4B4]/14" />
          <div className="flex items-center justify-between gap-1">
            <span className="flex-1 h-1 rounded-full bg-[#1A211D]/75 dark:bg-[#EEF2EF]/80" />
            <span className="w-3.5 h-2 rounded-full bg-[#244B3C] dark:bg-[#8AD4B4]" />
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'cloudcafe') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F9F6F1] dark:bg-[#111311] border border-[#E6E0D5] dark:border-white/[0.08] p-2 flex flex-col items-center justify-between gap-1.5">
        {/* Dreamy Stadium-Pill Photo + Round Thumb Add Button */}
        <div className="w-full relative">
          <div className="w-full h-11 rounded-full bg-[#3E6B48]/20 dark:bg-[#9AD29F]/22 border border-[#3E6B48]/15 dark:border-[#9AD29F]/20" />
          <span className="absolute -bottom-0.5 right-1 w-4.5 h-4.5 rounded-full bg-[#3E6B48] dark:bg-[#9AD29F] shadow-sm" />
        </div>
        {/* Centered Soft Caption Below */}
        <div className="flex flex-col items-center gap-1 pb-0.5 w-full">
          <span className="w-16 h-1.5 rounded-full bg-[#243026]/80 dark:bg-[#EEF4EE]/85" />
          <span className="w-9 h-1 rounded-full bg-[#3E6B48]/70 dark:bg-[#9AD29F]/75" />
        </div>
      </div>
    );
  }

  if (designId === 'scrapbook') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F6F2E9] dark:bg-[#101218] bg-[radial-gradient(#d5ccbc_1px,transparent_1px)] dark:bg-[radial-gradient(#2c3240_1px,transparent_1px)] [background-size:10px_10px] border border-[#E2D9C8] dark:border-white/[0.08] p-2 grid grid-cols-2 gap-2 items-center">
        <div className="relative bg-white dark:bg-[#181C24] p-1 pb-2 shadow-sm -rotate-2">
          <span className="absolute -top-1 left-1/2 -translate-x-1/2 w-6 h-1.5 bg-[#F4A261]/70 dark:bg-[#FBBF24]/60 rotate-2" />
          <div className="h-9 bg-[#1D4ED8]/18 dark:bg-[#7DD3FC]/20" />
          <span className="block w-4/5 h-1 mt-1 rounded-full bg-[#1E1A16]/75 dark:bg-[#F4F3F0]/80" />
        </div>
        <div className="relative bg-white dark:bg-[#181C24] p-1 pb-2 shadow-sm rotate-2">
          <span className="absolute -top-1 left-1/2 -translate-x-1/2 w-6 h-1.5 bg-[#6EE7B7]/75 dark:bg-[#7DD3FC]/55 -rotate-2" />
          <div className="h-9 bg-[#EA580C]/18 dark:bg-[#FBBF24]/20" />
          <span className="block w-3/4 h-1 mt-1 rounded-full bg-[#1E1A16]/75 dark:bg-[#F4F3F0]/80" />
        </div>
      </div>
    );
  }

  if (designId === 'tagbook') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F5F1EA] dark:bg-[#12100E] border border-[#E2D9C9] dark:border-white/[0.08] px-2 pb-2 pt-2.5 flex flex-col">
        {/* Horizontal Wire Rail */}
        <div className="w-full h-px bg-[#8A7B67] dark:bg-[#A69783]/60 mb-1.5" />
        <div className="flex-1 grid grid-cols-2 gap-2">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className={`rounded-b-lg rounded-t-xl ${
                idx === 0
                  ? 'bg-[#FFFDF8] dark:bg-[#1E1B17]'
                  : 'bg-[#FBF3E8] dark:bg-[#231D16]'
              } border border-[#DDD3C1] dark:border-white/[0.1] p-1 flex flex-col items-center justify-between -mt-2 pt-1.5`}
            >
              <span className="w-2 h-2 rounded-full bg-[#F5F1EA] dark:bg-[#12100E] border border-[#8A7B67] dark:border-[#A69783]/70 shrink-0" />
              <div className="w-full flex-1 mt-1 rounded-sm bg-[#8B4A2B]/18 dark:bg-[#E7A97C]/20" />
              <div className="w-full pt-1 mt-1 border-t border-dashed border-[#D3C7B3] dark:border-white/[0.14] flex items-center justify-between">
                <span className="w-6 h-1 rounded-full bg-[#2B2219]/75 dark:bg-[#F5EFE6]/80" />
                <span className="w-3 h-2 rounded-full bg-[#8B4A2B] dark:bg-[#E7A97C]" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'picnic') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#FFFBF2] dark:bg-[#0F141C] border border-[#DDE3EC] dark:border-white/[0.08] flex flex-col">
        {/* Woven French-Blue Gingham Top Runner */}
        <div className="h-4 w-full shrink-0 bg-[#EBF1F8] dark:bg-[#192536] bg-[linear-gradient(90deg,rgba(43,91,132,0.28)_50%,transparent_50%),linear-gradient(rgba(43,91,132,0.28)_50%,transparent_50%)] dark:bg-[linear-gradient(90deg,rgba(142,197,240,0.22)_50%,transparent_50%),linear-gradient(rgba(142,197,240,0.22)_50%,transparent_50%)] [background-size:12px_12px]" />
        {/* Stitched Linen Napkin Dish Mats */}
        <div className="flex-1 p-1.5 grid grid-cols-2 gap-1.5">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="rounded-lg bg-white dark:bg-[#17202B] p-1 shadow-sm border border-[#E6DFD3] dark:border-white/[0.06]"
            >
              <div className="w-full h-full rounded border border-dashed border-[#2B5B84]/40 dark:border-[#8EC5F0]/35 p-1 flex flex-col justify-between">
                <div className="h-6 rounded-sm bg-[#2B5B84]/18 dark:bg-[#8EC5F0]/20" />
                <div className="flex items-center justify-between gap-1">
                  <span className="flex-1 h-1 rounded-full bg-[#172536]/75 dark:bg-[#F3F0E8]/80" />
                  <span className="w-3 h-2 rounded-full bg-[#2B5B84] dark:bg-[#8EC5F0]" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'lacquer') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F7F5F0] dark:bg-[#0E0C0B] border border-[#D8CEBA] dark:border-[#D6B26D]/30 flex flex-col">
        {/* Urushi-Framed Beveled Top Photo Stage */}
        <div className="p-1.5 bg-[#1A1512] dark:bg-[#080706] shrink-0">
          <div className="h-8 bg-[#A8241C]/45 dark:bg-[#EC6657]/35 [clip-path:polygon(6px_0,calc(100%-6px)_0,100%_6px,100%_calc(100%-6px),calc(100%-6px)_100%,6px_100%,0_calc(100%-6px),0_6px)]" />
        </div>
        {/* Asymmetric Left-Aligned Title + Exhibition Row */}
        <div className="flex-1 px-2 py-1.5 flex items-center justify-between gap-2">
          <div className="space-y-1 flex-1 min-w-0">
            <div className="w-14 h-1.5 rounded-sm bg-[#1A1512] dark:bg-[#F5EFE6]" />
            <div className="w-9 h-1 rounded-sm bg-[#A8241C]/70 dark:bg-[#EC6657]/75" />
          </div>
          <div className="w-6 h-3.5 bg-[#1A1512] dark:bg-[#D6B26D] shrink-0" />
        </div>
      </div>
    );
  }

  if (designId === 'tapestry') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F5F6F4] dark:bg-[#0D1311] border border-[#D5DDD9] dark:border-white/[0.1] p-1.5 flex flex-col gap-1.5">
        {/* Cardless Editorial Masthead */}
        <div className="px-1 pb-1 border-b border-[#D5DDD9] dark:border-white/[0.12] flex items-baseline justify-between gap-1 shrink-0">
          <span className="w-12 h-1.5 rounded-full bg-[#1E2421]/85 dark:bg-[#F0F4F2]/85" />
          <span className="w-5 h-1 rounded-full bg-[#1F6B56] dark:bg-[#6EE0B8]" />
        </div>
        {/* Diagonal Leaf Panoramic Cover */}
        <div className="flex-1 rounded-tl-2xl rounded-br-2xl rounded-tr-sm rounded-bl-sm bg-[#1F6B56]/20 dark:bg-[#6EE0B8]/22 border border-[#1F6B56]/15 dark:border-[#6EE0B8]/20 relative">
          <span className="absolute bottom-1 right-1 w-5 h-3 rounded-tl-lg rounded-br-lg rounded-tr-xs rounded-bl-xs bg-[#1F6B56] dark:bg-[#6EE0B8]" />
        </div>
      </div>
    );
  }

  if (designId === 'lotus') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F3F7F5] dark:bg-[#0C1412] border border-[#CFE0D9] dark:border-white/[0.1] p-1.5 flex flex-col gap-1.5">
        {/* Floating Stadium-Oval Ringed Cover */}
        <div className="p-0.5 rounded-full border border-[#C6D8D0] dark:border-[#2A3F38] shrink-0">
          <div className="h-7 rounded-full bg-[#A14B62]/18 dark:bg-[#E898AE]/20" />
        </div>
        {/* Serene Oval Medallion River Row */}
        <div className="flex-1 flex items-center gap-2 px-1">
          <div className="p-0.5 rounded-full border border-[#C6D8D0] dark:border-[#2A3F38] shrink-0">
            <div className="w-9 h-7 rounded-full bg-[#172723]/15 dark:bg-[#EEF5F2]/18" />
          </div>
          <div className="flex-1 space-y-1 min-w-0">
            <span className="block w-12 h-1.5 rounded-full bg-[#172723]/80 dark:bg-[#EEF5F2]/85" />
            <div className="flex items-center justify-between gap-1">
              <span className="w-6 h-1 rounded-full bg-[#172723]/30 dark:bg-[#EEF5F2]/30" />
              <span className="w-5 h-2.5 rounded-full bg-[#A14B62] dark:bg-[#E898AE]" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'sandstone') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F6F3EC] dark:bg-[#101318] border border-[#DDD5C7] dark:border-white/[0.1] p-1.5 flex flex-col gap-1.5">
        {/* Sharp Matted Gallery Cover Frame */}
        <div className="p-1 bg-white dark:bg-[#171B22] border border-[#DDD5C7] dark:border-white/[0.1] shrink-0">
          <div className="h-7 bg-[#182230]/18 dark:bg-[#DDA06B]/22" />
        </div>
        {/* Twin Matted Courtyard Grid */}
        <div className="flex-1 grid grid-cols-2 gap-1.5 min-h-0">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="p-0.5 bg-white dark:bg-[#171B22] border border-[#DDD5C7] dark:border-white/[0.1] flex flex-col justify-between gap-0.5"
            >
              <div className="flex-1 bg-[#8C5327]/16 dark:bg-[#DDA06B]/18" />
              <div className="flex items-center justify-between px-0.5">
                <span className="w-5 h-1 bg-[#182230]/80 dark:bg-[#F4EFE6]/80" />
                <span className="w-2.5 h-2 bg-[#182230] dark:bg-[#DDA06B]" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'veranda') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#FAF9F6] dark:bg-[#12110F] border border-[#E2DAD0] dark:border-white/[0.1] p-1.5 flex flex-col gap-1.5">
        {/* Split Asymmetric Hero: Open Left Title + Right Arch Window */}
        <div className="flex items-center justify-between gap-2 px-1 pt-0.5 shrink-0">
          <div className="space-y-1 flex-1 min-w-0">
            <span className="block w-14 h-1.5 rounded-full bg-[#4F3422] dark:bg-[#F0DEC9]" />
            <span className="block w-9 h-1 rounded-full bg-[#2C5A43]/70 dark:bg-[#7AD1A6]/80" />
          </div>
          <div className="w-8 h-9 rounded-t-full rounded-b-sm bg-[#4F3422]/20 dark:bg-[#E0B892]/25 border border-[#4F3422]/20 dark:border-[#E0B892]/25 shrink-0" />
        </div>
        {/* Open Arched Portrait Row */}
        <div className="flex-1 border-t border-[#E6DFD5] dark:border-white/[0.1] pt-1.5 px-1 flex items-center gap-2 min-h-0">
          <div className="w-6 h-8 rounded-t-full rounded-b-sm bg-[#2C5A43]/18 dark:bg-[#7AD1A6]/22 shrink-0" />
          <div className="flex-1 space-y-1 min-w-0">
            <span className="block w-11 h-1.5 rounded-full bg-[#36261B]/80 dark:bg-[#F0DEC9]/80" />
            <div className="flex items-center justify-between gap-1">
              <span className="w-6 h-1 rounded-full bg-[#4F3422]/35 dark:bg-[#E0B892]/35" />
              <span className="w-5 h-2 rounded-md bg-[#2C5A43] dark:bg-[#7AD1A6]" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'monsoon') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F3F5F8] dark:bg-[#0C1118] border border-[#D4DCE6] dark:border-white/[0.1] flex flex-col">
        {/* Deep Storm-Indigo Typographic Masthead */}
        <div className="bg-[#1A2E47] dark:bg-[#132236] px-2 py-1.5 flex items-end justify-between gap-1 shrink-0">
          <span className="w-14 h-2 rounded-xs bg-white/90" />
          <span className="w-5 h-1 rounded-xs bg-[#67D4EA]" />
        </div>
        {/* Thin Panoramic Strip */}
        <div className="h-4 mx-1.5 mt-1 rounded-sm bg-[#25548A]/22 dark:bg-[#78B0EE]/22 shrink-0" />
        {/* Cool Numbered Index Row */}
        <div className="flex-1 p-1.5 flex items-center gap-1.5 min-h-0">
          <div className="flex-1 h-full rounded-md bg-white dark:bg-[#141D29] border border-[#DCE4EE] dark:border-white/[0.08] px-1.5 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-xs bg-[#25548A]/80 dark:bg-[#78B0EE]/85 shrink-0" />
            <span className="flex-1 h-1 rounded-full bg-[#1A2E47]/75 dark:bg-[#EEF3FA]/75" />
            <span className="w-4 h-2.5 rounded-sm bg-[#0E7490] dark:bg-[#67D4EA] shrink-0" />
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'bazaar') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F4F2EE] dark:bg-[#111012] border border-[#D7D2C8] dark:border-white/[0.12] flex flex-col">
        {/* Full-Bleed Dusk Poster Hero */}
        <div className="h-10 bg-gradient-to-t from-[#171619] via-[#2C2825] to-[#463F38] px-2 pb-1.5 flex items-end justify-between gap-1 shrink-0">
          <span className="w-14 h-2 bg-white/90" />
          <span className="w-4 h-1.5 bg-[#F5B841]" />
        </div>
        {/* Hairline Strip + Dotted-Leader Counter Ticket */}
        <div className="flex-1 p-1.5 flex flex-col gap-1 min-h-0">
          <div className="flex-1 bg-white dark:bg-[#1A191C] border border-[#DDD7CD] dark:border-white/[0.1] p-1 flex items-center gap-1.5">
            <span className="w-6 h-full bg-[#B45309]/22 dark:bg-[#F5B841]/25 shrink-0" />
            <div className="flex-1 space-y-1 min-w-0">
              <div className="flex items-center gap-1">
                <span className="w-7 h-1 bg-[#171619]/85 dark:bg-[#F7F4ED]/85" />
                <span className="flex-1 border-b border-dotted border-[#C7C1B7] dark:border-white/25" />
                <span className="w-3.5 h-1 bg-[#B45309] dark:bg-[#F5B841]" />
              </div>
              <span className="block w-full h-2 bg-[#171619] dark:bg-[#F5B841]" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'celadon') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F2F5F1] dark:bg-[#0F1613] border border-[#CFE0D1] dark:border-white/[0.1] p-1.5 flex flex-col gap-1.5">
        {/* Centered Porcelain Crest */}
        <div className="flex flex-col items-center gap-0.5 pt-0.5 shrink-0">
          <div className="flex items-center gap-1 w-full justify-center">
            <span className="w-4 h-px bg-[#BFD0C3] dark:bg-[#2E463B]" />
            <span className="w-1.5 h-1.5 rotate-45 bg-[#214D40] dark:bg-[#85D3B3]" />
            <span className="w-4 h-px bg-[#BFD0C3] dark:bg-[#2E463B]" />
          </div>
          <span className="w-14 h-1.5 rounded-full bg-[#1A332B]/85 dark:bg-[#EAF4EE]/85" />
        </div>
        {/* Soft Panoramic Photo + Circular Dish Tile */}
        <div className="h-5 rounded-xl bg-[#214D40]/18 dark:bg-[#85D3B3]/20 border border-white dark:border-white/[0.08] shrink-0" />
        <div className="flex-1 rounded-xl bg-white dark:bg-[#16201C] border border-[#D4E0D5] dark:border-white/[0.08] px-1.5 flex items-center gap-1.5 min-h-0">
          <span className="w-5 h-5 rounded-full bg-[#214D40]/20 dark:bg-[#85D3B3]/22 border border-[#BFD0C3] dark:border-[#2E463B] shrink-0" />
          <span className="flex-1 h-1 rounded-full bg-[#1A332B]/75 dark:bg-[#EAF4EE]/75" />
          <span className="w-4 h-2.5 rounded-full bg-[#214D40] dark:bg-[#85D3B3] shrink-0" />
        </div>
      </div>
    );
  }

  if (designId === 'bamboo') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F6F7F1] dark:bg-[#10140E] border border-[#C8BE96]/70 dark:border-[#44482E] p-1.5 flex flex-col gap-1.5">
        {/* Inset Bamboo-Framed Cover */}
        <div className="h-7 rounded-lg p-0.5 border border-[#C8BE96] dark:border-[#44482E] bg-white dark:bg-[#181E15] shrink-0">
          <div className="w-full h-full rounded-md bg-[#3F6212]/18 dark:bg-[#A8D86B]/22" />
        </div>
        {/* Bamboo-Node Divider + Alternating Horizontal Photo Trays */}
        <div className="flex items-center gap-1 px-0.5 shrink-0">
          <span className="flex-1 h-px bg-[#C8BE96] dark:bg-[#44482E]" />
          <span className="w-1.5 h-1.5 rounded-full bg-[#3F6212] dark:bg-[#A8D86B]" />
          <span className="flex-1 h-px bg-[#C8BE96] dark:bg-[#44482E]" />
        </div>
        <div className="flex-1 flex flex-col gap-1 min-h-0">
          <div className="flex-1 rounded-lg bg-white dark:bg-[#181E15] border border-[#DDD9C7] dark:border-white/[0.08] p-1 flex items-center gap-1.5">
            <span className="w-5 h-full rounded-sm bg-[#3F6212]/22 dark:bg-[#A8D86B]/22 shrink-0" />
            <span className="flex-1 h-1 rounded-full bg-[#24311E]/75 dark:bg-[#ECF2E6]/75" />
            <span className="w-3.5 h-2 rounded-sm bg-[#3F6212] dark:bg-[#A8D86B] shrink-0" />
          </div>
          <div className="flex-1 rounded-lg bg-white dark:bg-[#181E15] border border-[#DDD9C7] dark:border-white/[0.08] p-1 flex flex-row-reverse items-center gap-1.5">
            <span className="w-5 h-full rounded-sm bg-[#3F6212]/22 dark:bg-[#A8D86B]/22 shrink-0" />
            <span className="flex-1 h-1 rounded-full bg-[#24311E]/75 dark:bg-[#ECF2E6]/75" />
            <span className="w-3.5 h-2 rounded-sm bg-[#3F6212] dark:bg-[#A8D86B] shrink-0" />
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'origami') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F8F7FA] dark:bg-[#111016] border border-[#DCD7E6] dark:border-[#2F2A3E] p-1.5 flex flex-col gap-1.5">
        {/* Folded-Corner Hero Poster */}
        <div className="relative h-9 bg-white dark:bg-[#1A1822] border border-[#DCD7E6] dark:border-[#3A334B] px-2 py-1.5 flex flex-col justify-between shrink-0 [clip-path:polygon(0_0,calc(100%-8px)_0,100%_8px,100%_100%,0_100%)]">
          <span
            aria-hidden="true"
            className="absolute top-0 right-0 w-2 h-2 bg-[#EFEBF5] dark:bg-[#262233] border-b border-l border-[#D5CFE0] dark:border-[#3A334B]"
          />
          <span className="w-12 h-1.5 bg-[#1F1A2B]/85 dark:bg-[#F4F1FA]/85" />
          <span className="w-16 h-1 bg-[#6B2D5C]/65 dark:bg-[#DF95CB]/70" />
        </div>
        {/* Twin Folded Paper Dish Plates */}
        <div className="flex-1 grid grid-cols-2 gap-1.5 min-h-0">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="relative bg-white dark:bg-[#1A1822] border border-[#DCD7E6] dark:border-[#3A334B] p-1 flex flex-col justify-between [clip-path:polygon(0_0,calc(100%-6px)_0,100%_6px,100%_100%,0_100%)]"
            >
              <span
                aria-hidden="true"
                className="absolute top-0 right-0 w-1.5 h-1.5 bg-[#EFEBF5] dark:bg-[#262233] border-b border-l border-[#D5CFE0] dark:border-[#3A334B]"
              />
              <span className="flex-1 bg-[#6B2D5C]/14 dark:bg-[#DF95CB]/16 mb-1" />
              <div className="flex items-center justify-between gap-1">
                <span className="w-5 h-1 bg-[#1F1A2B]/75 dark:bg-[#F4F1FA]/75" />
                <span className="w-2.5 h-2 bg-[#6B2D5C] dark:bg-[#DF95CB]" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'marine') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F5F8FB] dark:bg-[#0A131E] border border-[#C8D8E6] dark:border-[#223A52] p-1.5 flex flex-col gap-1.5">
        {/* Double-Ruled Gazette Masthead */}
        <div className="border-t-2 border-b border-[#0F2942] dark:border-[#EDF4FB] py-1 px-0.5 flex items-center justify-between shrink-0">
          <span className="w-14 h-1.5 bg-[#0F2942] dark:bg-[#EDF4FB]" />
          <span className="w-4 h-1 bg-[#C23B2B] dark:bg-[#F27B6D]" />
        </div>
        {/* Open Salt-White Ledger Row */}
        <div className="flex-1 flex flex-col justify-between divide-y divide-[#C8D8E6] dark:divide-[#223A52] min-h-0">
          {[0, 1].map((idx) => (
            <div key={idx} className="flex items-center justify-between gap-2 py-0.5">
              <div className="flex-1 space-y-1 min-w-0">
                <span className="block w-11 h-1 bg-[#0F2942]/85 dark:bg-[#EDF4FB]/85" />
                <span className="block w-5 h-1.5 bg-[#C23B2B] dark:bg-[#F27B6D]" />
              </div>
              <span className="w-6 h-5 bg-[#0F2942]/14 dark:bg-[#7FB0DE]/20 border border-[#C8D8E6] dark:border-[#223A52] shrink-0" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'orchid') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F9F6FA] dark:bg-[#151018] border border-[#E1D2E6] dark:border-[#3A2842] p-1.5 flex flex-col gap-1.5">
        {/* Half-Moon Dome Cover */}
        <div className="h-8 rounded-t-full rounded-b-sm bg-[#832B67]/18 dark:bg-[#E993CF]/20 border border-[#E1D2E6] dark:border-[#3A2842] shrink-0" />
        {/* Twin Dome-Top Salon Cards */}
        <div className="flex-1 grid grid-cols-2 gap-1.5 min-h-0">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="rounded-t-2xl rounded-b-lg bg-white dark:bg-[#1F1824] border border-[#E1D2E6] dark:border-[#3A2842] p-0.5 flex flex-col justify-between gap-0.5"
            >
              <span className="flex-1 rounded-t-xl bg-[#832B67]/14 dark:bg-[#E993CF]/16" />
              <div className="px-1 pb-0.5 flex items-center justify-between gap-1">
                <span className="w-5 h-1 rounded-full bg-[#311B36]/80 dark:bg-[#F5EDF7]/80" />
                <span className="w-3 h-2 rounded-full bg-[#832B67] dark:bg-[#E993CF]" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'graphite') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#ECEEF0] dark:bg-[#111214] border border-[#D0D5DB] dark:border-[#2A2E35] flex flex-col">
        {/* Fused Hairline Spec Header */}
        <div className="grid grid-cols-3 border-b border-[#D0D5DB] dark:border-[#2A2E35] bg-[#F8F9FA] dark:bg-[#191B1F] divide-x divide-[#D0D5DB] dark:divide-[#2A2E35] shrink-0">
          <div className="col-span-2 px-1.5 py-1.5">
            <span className="block w-12 h-1.5 bg-[#141619] dark:bg-[#F4F6F8]" />
          </div>
          <div className="px-1.5 py-1.5 flex items-center justify-center">
            <span className="w-5 h-1 bg-[#065F46] dark:bg-[#34D399]" />
          </div>
        </div>
        {/* Fused Zero-Gap Grid Cells */}
        <div className="flex-1 grid grid-cols-2 bg-[#D0D5DB] dark:bg-[#2A2E35] gap-px min-h-0">
          {[0, 1].map((idx) => (
            <div key={idx} className="bg-[#F8F9FA] dark:bg-[#191B1F] p-1 flex flex-col gap-1">
              <span className="flex-1 bg-[#141619]/12 dark:bg-white/10" />
              <div className="flex items-center justify-between gap-1">
                <span className="w-5 h-1 bg-[#141619]/80 dark:bg-[#F4F6F8]/80" />
                <span className="w-2.5 h-2 bg-[#065F46] dark:bg-[#34D399]" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (designId === 'pomelo') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#FCF6F2] dark:bg-[#171211] border border-[#F0D8CA] dark:border-[#3A2B26] p-1.5 flex flex-col gap-1.5">
        {/* Photo-Left Split Brunch Hero */}
        <div className="flex items-center gap-2 shrink-0">
          <span className="w-8 h-8 rounded-xl bg-[#C84B31]/22 dark:bg-[#F4937A]/25 border border-[#F0D8CA] dark:border-[#3A2B26] shrink-0" />
          <div className="flex-1 space-y-1 min-w-0">
            <span className="block w-12 h-1.5 rounded-full bg-[#113D3C] dark:bg-[#EAF6F4]" />
            <span className="block w-8 h-1 rounded-full bg-[#C84B31]/70 dark:bg-[#F4937A]/75" />
          </div>
        </div>
        {/* Terrace Card with Nested Action Dock */}
        <div className="flex-1 rounded-xl bg-white dark:bg-[#221B19] border border-[#F0D8CA] dark:border-[#3A2B26] p-1 flex flex-col justify-between min-h-0">
          <span className="flex-1 rounded-lg bg-[#113D3C]/12 dark:bg-[#EAF6F4]/12 mb-1" />
          <div className="h-2.5 rounded-md bg-[#FCF6F2] dark:bg-[#171211] px-1 flex items-center justify-between">
            <span className="w-5 h-1 rounded-full bg-[#113D3C]/70 dark:bg-[#EAF6F4]/70" />
            <span className="w-4 h-1.5 rounded-sm bg-[#C84B31] dark:bg-[#F4937A]" />
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'photowall') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F7F8FA] dark:bg-[#090A0E] border border-[#DCE0E8] dark:border-white/[0.1] p-1.5 flex flex-col gap-1.5">
        {/* Tight 3x2 Square Visual Photo Matrix */}
        <div className="flex-1 grid grid-cols-3 gap-1 min-h-0">
          {[0, 1, 2, 3, 4, 5].map((idx) => (
            <div
              key={idx}
              className={`rounded-[4px] relative overflow-hidden ${
                idx === 1
                  ? 'bg-[#0B57D0]/22 dark:bg-[#7CACF8]/25 ring-[1.5px] ring-[#0B57D0] dark:ring-[#7CACF8]'
                  : 'bg-[#101218]/14 dark:bg-white/14'
              }`}
            >
              {idx === 1 && (
                <span className="absolute top-0.5 right-0.5 w-2 h-2 rounded-[2px] bg-[#0B57D0] dark:bg-[#7CACF8]" />
              )}
              <span className="absolute bottom-0.5 left-0.5 w-3.5 h-1 rounded-[1px] bg-black/45 dark:bg-white/50" />
            </div>
          ))}
        </div>
        {/* Inline Full-Width Reading & Order Drawer */}
        <div className="h-6 rounded-md bg-white dark:bg-[#13151B] border border-[#DCE0E8] dark:border-white/[0.12] px-1.5 flex items-center justify-between gap-1.5 shrink-0">
          <div className="space-y-0.5 flex-1 min-w-0">
            <span className="block w-11 h-1 rounded-full bg-[#101218] dark:bg-[#F2F4F8]" />
            <span className="block w-6 h-0.5 rounded-full bg-[#101218]/40 dark:bg-white/40" />
          </div>
          <span className="w-6 h-3 rounded-[4px] bg-[#0B57D0] dark:bg-[#7CACF8] shrink-0" />
        </div>
      </div>
    );
  }

  if (designId === 'coverflow') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F4F2EE] dark:bg-[#0E0D0C] border border-[#D8D4CC] dark:border-white/[0.1] p-1.5 flex flex-col justify-between gap-1">
        {/* Minimal Top Heading */}
        <div className="flex items-center justify-between px-0.5 shrink-0">
          <span className="w-10 h-1 rounded-full bg-[#171614]/80 dark:bg-[#F5F2EC]/80" />
          <span className="w-4 h-1 rounded-full bg-[#0F5C5A] dark:bg-[#5ED4CE]" />
        </div>
        {/* 3-Panel Perspective Coverflow Photo Stage */}
        <div className="flex-1 flex items-center justify-center relative min-h-0">
          <span className="w-8 h-9 rounded-lg bg-[#171614]/18 dark:bg-white/15 -mr-2.5 -rotate-6 scale-90 shrink-0" />
          <span className="relative z-10 w-12 h-11 rounded-xl bg-[#0F5C5A]/28 dark:bg-[#5ED4CE]/28 ring-1 ring-[#0F5C5A]/50 dark:ring-[#5ED4CE]/50 shadow-sm shrink-0" />
          <span className="w-8 h-9 rounded-lg bg-[#171614]/18 dark:bg-white/15 -ml-2.5 rotate-6 scale-90 shrink-0" />
        </div>
        {/* Centered Caption + Pill Action */}
        <div className="flex flex-col items-center gap-1 shrink-0 pb-0.5">
          <span className="w-14 h-1 rounded-full bg-[#171614]/75 dark:bg-[#F5F2EC]/75" />
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#171614]/15 dark:bg-white/15" />
            <span className="w-9 h-2.5 rounded-full bg-[#0F5C5A] dark:bg-[#5ED4CE]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#171614]/15 dark:bg-white/15" />
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'storyrings') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F7F6FC] dark:bg-[#0C0B12] border border-[#DDD7EE] dark:border-white/[0.1] p-1.5 flex flex-col gap-1.5">
        {/* Top Row of Circular Story Rings */}
        <div className="flex items-center gap-1.5 overflow-hidden px-0.5 shrink-0">
          {[0, 1, 2, 3].map((idx) => (
            <span
              key={idx}
              className={`w-6 h-6 rounded-full shrink-0 ${
                idx === 0
                  ? 'bg-[#5B21B6]/28 dark:bg-[#C4B5FD]/30 ring-[1.5px] ring-[#5B21B6] dark:ring-[#C4B5FD] ring-offset-1 ring-offset-[#F7F6FC] dark:ring-offset-[#0C0B12]'
                  : 'bg-[#19132B]/14 dark:bg-white/14'
              }`}
            />
          ))}
        </div>
        {/* Wide Featured Story Dish Card */}
        <div className="flex-1 rounded-xl bg-white dark:bg-[#15131E] border border-[#DDD7EE] dark:border-white/[0.1] overflow-hidden flex flex-col min-h-0">
          <div className="flex-1 bg-[#5B21B6]/16 dark:bg-[#C4B5FD]/18 relative">
            <span className="absolute top-1 left-1.5 right-1.5 h-0.5 rounded-full bg-[#5B21B6]/35 dark:bg-[#C4B5FD]/35" />
          </div>
          <div className="px-1.5 py-1 flex items-center justify-between gap-1 shrink-0">
            <span className="w-11 h-1 rounded-full bg-[#19132B]/80 dark:bg-[#F3F0FA]/80" />
            <span className="w-5 h-2.5 rounded-full bg-[#5B21B6] dark:bg-[#C4B5FD]" />
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'photoslices') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F6F4F6] dark:bg-[#0D0B0E] border border-[#DDD4DF] dark:border-white/[0.1] p-1.5 flex flex-col gap-1">
        {/* Expanded Featured Photo Slice */}
        <div className="flex-1 min-h-0 rounded-lg overflow-hidden bg-white dark:bg-[#17121A] border border-[#DDD4DF] dark:border-white/[0.1] flex flex-col">
          <div className="flex-1 min-h-0 bg-[#701A45]/30 dark:bg-[#F9A8D4]/26" />
          <div className="px-1.5 py-1 flex items-center justify-between gap-1 shrink-0">
            <span className="w-10 h-1 rounded-full bg-[#1C141A]/80 dark:bg-[#F5EEF3]/80" />
            <span className="w-5 h-2 rounded-full bg-[#701A45] dark:bg-[#F9A8D4]" />
          </div>
        </div>
        {/* Collapsed Horizontal Photo Ribbons */}
        <div className="h-3.5 rounded-md bg-[#701A45]/62 dark:bg-[#4A2538] px-1.5 flex items-center justify-between shrink-0">
          <span className="w-9 h-1 rounded-full bg-white/90" />
          <span className="w-2 h-2 rounded-full bg-white/85" />
        </div>
        <div className="h-3.5 rounded-md bg-[#2E222B]/72 dark:bg-[#32222C] px-1.5 flex items-center justify-between shrink-0">
          <span className="w-7 h-1 rounded-full bg-white/85" />
          <span className="w-2 h-2 rounded-full bg-white/80" />
        </div>
      </div>
    );
  }

  if (designId === 'dishpager') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F4F7FB] dark:bg-[#0A0F14] border border-[#D6DFEA] dark:border-white/[0.1] p-1.5 flex flex-col gap-1">
        {/* Top Horizontal Underline Dish Tabs */}
        <div className="flex items-center gap-2 border-b border-[#D6DFEA] dark:border-white/[0.1] pb-1 px-0.5 shrink-0">
          <span className="w-7 h-1 rounded-full bg-[#1E3A8A] dark:bg-[#93C5FD]" />
          <span className="w-6 h-1 rounded-full bg-[#64748B]/40 dark:bg-white/25" />
          <span className="w-5 h-1 rounded-full bg-[#64748B]/30 dark:bg-white/20" />
        </div>
        {/* Full-Width Single Dish Showcase Card */}
        <div className="flex-1 min-h-0 rounded-lg overflow-hidden bg-white dark:bg-[#121A24] border border-[#D6DFEA] dark:border-white/[0.08] flex flex-col">
          <div className="flex-1 min-h-0 bg-[#1E3A8A]/24 dark:bg-[#93C5FD]/22" />
          <div className="p-1 flex items-center justify-between gap-1 shrink-0">
            <span className="w-10 h-1 rounded-full bg-[#0F172A]/80 dark:bg-[#F1F5F9]/80" />
            <span className="w-5 h-2 rounded-full bg-[#1E3A8A] dark:bg-[#93C5FD]" />
          </div>
        </div>
        <div className="flex items-center justify-between px-0.5 shrink-0">
          <span className="w-9 h-0.5 rounded-full bg-[#1E3A8A]/60 dark:bg-[#93C5FD]/60" />
          <span className="w-3 h-0.5 rounded-full bg-[#64748B]/40 dark:bg-white/25" />
        </div>
      </div>
    );
  }

  if (designId === 'swipestrip') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F3F6F3] dark:bg-[#0C0F0D] border border-[#D5DDD5] dark:border-white/[0.1] p-1.5 flex flex-col gap-1">
        <div className="flex items-center justify-between px-0.5 shrink-0">
          <span className="w-9 h-1 rounded-full bg-[#142018]/80 dark:bg-[#EEF4EF]/80" />
          <span className="w-4 h-1 rounded-full bg-[#1F513F] dark:bg-[#86EFAC]" />
        </div>
        {/* Horizontal Peek-Edge Landscape Card Strip */}
        <div className="flex-1 min-h-0 flex gap-1.5 overflow-hidden">
          <div className="w-[74%] shrink-0 rounded-lg overflow-hidden bg-white dark:bg-[#141C17] border border-[#D5DDD5] dark:border-white/[0.08] flex flex-col">
            <div className="flex-1 min-h-0 bg-[#1F513F]/26 dark:bg-[#86EFAC]/22" />
            <div className="p-1 flex items-center justify-between gap-1 shrink-0">
              <span className="w-9 h-1 rounded-full bg-[#142018]/80 dark:bg-[#EEF4EF]/80" />
              <span className="w-3 h-2.5 rounded-full bg-[#1F513F] dark:bg-[#86EFAC]" />
            </div>
          </div>
          <div className="flex-1 rounded-lg overflow-hidden bg-white dark:bg-[#141C17] border border-[#D5DDD5] dark:border-white/[0.08] flex flex-col opacity-75">
            <div className="flex-1 min-h-0 bg-[#1F513F]/18 dark:bg-[#86EFAC]/16" />
            <div className="p-1 shrink-0">
              <span className="block w-full h-1 rounded-full bg-[#142018]/50 dark:bg-[#EEF4EF]/50" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'cardfan') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#F2EFF0] dark:bg-[#0C0B0F] border border-[#DBD3D6] dark:border-white/[0.1] p-1.5 flex flex-col items-center justify-between gap-1">
        {/* Curved 5-Card Fanned Photo Hand */}
        <div className="relative w-full h-13 flex items-end justify-center shrink-0">
          <span className="absolute w-7 h-9 rounded-md bg-[#B33220]/22 dark:bg-[#FF8A75]/20 -rotate-[22deg] -translate-x-8 translate-y-1 ring-1 ring-white/80 dark:ring-black/40" />
          <span className="absolute w-8 h-10 rounded-md bg-[#B33220]/34 dark:bg-[#FF8A75]/30 -rotate-[11deg] -translate-x-4 translate-y-0.5 ring-1 ring-white/80 dark:ring-black/40" />
          <span className="absolute w-7 h-9 rounded-md bg-[#B33220]/22 dark:bg-[#FF8A75]/20 rotate-[22deg] translate-x-8 translate-y-1 ring-1 ring-white/80 dark:ring-black/40" />
          <span className="absolute w-8 h-10 rounded-md bg-[#B33220]/34 dark:bg-[#FF8A75]/30 rotate-[11deg] translate-x-4 translate-y-0.5 ring-1 ring-white/80 dark:ring-black/40" />
          <span className="relative z-10 w-10 h-12 rounded-lg bg-[#B33220]/62 dark:bg-[#FF8A75]/58 ring-2 ring-white dark:ring-[#1E1A1E] shadow-sm" />
        </div>
        {/* Open-Air Centered Myanmar Type + Action */}
        <div className="flex flex-col items-center gap-0.5 w-full shrink-0">
          <span className="w-14 h-1 rounded-full bg-[#1C1618]/80 dark:bg-[#F4EFF0]/80" />
          <span className="w-10 h-0.5 rounded-full bg-[#5F5357]/45 dark:bg-white/30" />
          <span className="mt-0.5 w-9 h-2 rounded-full bg-[#B33220] dark:bg-[#FF8A75]" />
        </div>
      </div>
    );
  }

  if (designId === 'halfplate') {
    return (
      <div className="w-full h-24 rounded-xl overflow-hidden bg-[#ECEFED] dark:bg-[#0A0D0E] border border-[#D3DBD7] dark:border-white/[0.1] p-1.5 flex flex-col gap-1.5">
        {/* Graphic Poster Slab 1 with Half-Bleeding Circle */}
        <div className="relative flex-1 min-h-0 rounded-lg overflow-hidden bg-white dark:bg-[#141A1D] border border-[#D3DBD7] dark:border-white/[0.08] px-2 flex items-center">
          <div className="space-y-1 w-[62%]">
            <span className="block w-11 h-1 rounded-full bg-[#11181C]/85 dark:bg-[#EEF2F0]/85" />
            <span className="block w-8 h-0.5 rounded-full bg-[#52605C]/45 dark:bg-white/30" />
            <span className="block w-6 h-2 rounded-full bg-[#C2410C] dark:bg-[#FB923C]" />
          </div>
          <span className="absolute -right-3.5 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-[#C2410C]/32 dark:bg-[#FB923C]/28 ring-4 ring-[#ECEFED] dark:ring-[#0A0D0E]" />
        </div>
        {/* Graphic Poster Slab 2 with Half-Bleeding Circle */}
        <div className="relative flex-1 min-h-0 rounded-lg overflow-hidden bg-white dark:bg-[#141A1D] border border-[#D3DBD7] dark:border-white/[0.08] px-2 flex items-center">
          <div className="space-y-1 w-[62%]">
            <span className="block w-9 h-1 rounded-full bg-[#11181C]/80 dark:bg-[#EEF2F0]/80" />
            <span className="block w-6 h-0.5 rounded-full bg-[#52605C]/40 dark:bg-white/25" />
            <span className="block w-5 h-2 rounded-full bg-[#11181C] dark:bg-[#EEF2F0]" />
          </div>
          <span className="absolute -right-3.5 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-[#1E3A34]/28 dark:bg-[#6EE7B7]/22 ring-4 ring-[#ECEFED] dark:ring-[#0A0D0E]" />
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
