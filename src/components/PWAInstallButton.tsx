import { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { getInitialLandingLang, type LandingLang } from '../landingI18n';
import { BottomSheet } from './BottomSheet';

interface PWAInstallGuideCopy {
  buttonIos: string;
  buttonDefault: string;
  titleIos: string;
  titleDefault: string;
  closeAria: string;
  stepsIos: [string, string, string];
  stepsDefault: [string, string, string];
  gotIt: string;
}

const PWA_INSTALL_COPY: Record<LandingLang, PWAInstallGuideCopy> = {
  my: {
    buttonIos: 'iPhone တွင် Install လုပ်ရန်',
    buttonDefault: 'App ထည့်သွင်းမည်',
    titleIos: 'iPhone / iPad တွင် Install လုပ်ရန်',
    titleDefault: 'Table Tap App ထည့်သွင်းရန်',
    closeAria: 'ပိတ်မည်',
    stepsIos: [
      'Safari အောက်ခြေ Toolbar ရှိ Share ခလုတ်ကို နှိပ်ပါ။',
      'အောက်သို့ ဆွဲချပြီး "Add to Home Screen" ကို နှိပ်ပါ။',
      'ညာဘက်အပေါ်ထောင့်ရှိ "Add" ကို နှိပ်၍ Install လုပ်ပါ။',
    ],
    stepsDefault: [
      'ဤလင့်ခ်ကို Chrome၊ Edge သို့မဟုတ် Android Chrome ဖြင့် တိုက်ရိုက်ဖွင့်ပါ။',
      'Address Bar ရှိ Install Icon သို့မဟုတ် Browser Menu (⋮) → "Install app" ကို နှိပ်ပါ။',
      'Table Tap သည် သင့် Home Screen ပေါ်တွင် သီးသန့် App တစ်ခုအဖြစ် ပွင့်လာပါမည်။',
    ],
    gotIt: 'နားလည်ပါပြီ',
  },
  en: {
    buttonIos: 'Install on iOS',
    buttonDefault: 'Install App',
    titleIos: 'Install on iPhone / iPad',
    titleDefault: 'Install Table Tap App',
    closeAria: 'Close',
    stepsIos: [
      'Tap the Share button in the Safari toolbar.',
      'Scroll down and tap "Add to Home Screen".',
      'Tap "Add" in the top-right corner to install.',
    ],
    stepsDefault: [
      'Open your deployed URL directly in Chrome, Edge, or Android Chrome.',
      'Click the Install icon in the address bar or open browser menu (⋮) → "Install app".',
      'Table Tap will launch as a standalone app right from your home screen.',
    ],
    gotIt: 'Got it',
  },
  th: {
    buttonIos: 'ติดตั้งบน iOS',
    buttonDefault: 'ติดตั้งแอป',
    titleIos: 'ติดตั้งบน iPhone / iPad',
    titleDefault: 'ติดตั้งแอป Table Tap',
    closeAria: 'ปิด',
    stepsIos: [
      'แตะปุ่ม Share ในแถบเครื่องมือของ Safari',
      'เลื่อนลงแล้วแตะ "Add to Home Screen"',
      'แตะ "Add" ที่มุมขวาบนเพื่อติดตั้ง',
    ],
    stepsDefault: [
      'เปิดลิงก์เว็บไซต์โดยตรงใน Chrome, Edge หรือ Android Chrome',
      'กดไอคอน Install บนแถบที่อยู่ หรือเปิดเมนูเบราว์เซอร์ (⋮) → "Install app"',
      'Table Tap จะเปิดใช้งานเป็นแอปบนหน้าจอหลักของคุณได้ทันที',
    ],
    gotIt: 'เข้าใจแล้ว',
  },
};

interface PWAInstallButtonProps {
  variant?: 'secondary' | 'sidebar' | 'compact' | 'overlay';
  showFallbackGuide?: boolean;
  lang?: LandingLang;
}

export function PWAInstallButton({
  variant = 'secondary',
  showFallbackGuide = false,
  lang,
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [savedLang, setSavedLang] = useState<LandingLang>(() => getInitialLandingLang());

  if (isInstalled) {
    return null;
  }

  if (!isInstallable && !isIOS && !showFallbackGuide) {
    return null;
  }

  const activeLang: LandingLang = lang ?? savedLang;
  const copy = PWA_INSTALL_COPY[activeLang];
  const buttonLabel = lang
    ? isIOS
      ? copy.buttonIos
      : copy.buttonDefault
    : isIOS
      ? 'Install on iOS'
      : 'Install App';
  const dialogTitle = isIOS ? copy.titleIos : copy.titleDefault;
  const steps = isIOS ? copy.stepsIos : copy.stepsDefault;
  const stepLineHeight =
    activeLang === 'my'
      ? 'leading-[1.8]'
      : activeLang === 'th'
        ? 'leading-[1.7]'
        : 'leading-relaxed';

  async function handleClick() {
    if (isInstallable) {
      const outcome = await install();
      if (outcome !== 'unavailable') {
        return;
      }
    }
    if (!lang) {
      setSavedLang(getInitialLandingLang());
    }
    setShowGuide(true);
  }

  const buttonClasses =
    variant === 'sidebar'
      ? 'w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#ECEAE3] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/40 dark:hover:border-amber-400/35 active:scale-[0.98] rounded-xl transition-all whitespace-nowrap cursor-pointer'
      : variant === 'overlay'
        ? 'min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] bg-white/92 dark:bg-[#13161D]/92 backdrop-blur-md border border-[#E5E3DC] dark:border-white/[0.12] hover:bg-white dark:hover:bg-[#13161D] active:scale-[0.98] rounded-xl shadow-sm transition-all whitespace-nowrap cursor-pointer'
        : variant === 'compact'
          ? 'min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#ECEAE3] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/40 dark:hover:border-amber-400/35 rounded-xl transition-colors whitespace-nowrap cursor-pointer'
          : 'min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#141720] dark:text-[#F5F3EE] bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/50 dark:hover:border-amber-400/40 rounded-xl transition-colors whitespace-nowrap cursor-pointer';

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClasses}>
        <Download className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
        <span>{buttonLabel}</span>
      </button>

      <BottomSheet
        open={showGuide}
        onClose={() => setShowGuide(false)}
        maxWidthClass="sm:max-w-sm"
        handleStyle="bar"
        panelClassName="p-0"
        ariaLabel={dialogTitle}
      >
        <div className="p-6 pt-3 sm:pt-6 pb-safe overflow-y-auto overscroll-contain">
          <div
            data-sheet-drag-handle="true"
            className="flex items-start justify-between gap-3 mb-4 touch-none select-none cursor-grab active:cursor-grabbing"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-amber-500/12 dark:bg-amber-400/12 text-amber-600 dark:text-amber-400 border border-amber-500/25 flex items-center justify-center shrink-0">
                {isIOS ? <Share className="w-4 h-4" /> : <Smartphone className="w-4 h-4" />}
              </div>
              <h3 className={`text-base font-bold text-[#141720] dark:text-[#F5F3EE] ${activeLang === 'my' ? 'leading-[1.5]' : 'leading-snug'}`}>
                {dialogTitle}
              </h3>
            </div>
            <button
              type="button"
              aria-label={copy.closeAria}
              onClick={() => setShowGuide(false)}
              className="w-9 h-9 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29] hover:bg-[#E2DFD5] dark:hover:bg-[#232836] text-[#141720] dark:text-[#F5F3EE] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <ol className={`space-y-2.5 text-sm text-[#646873] dark:text-[#9499A6] list-decimal list-inside ${stepLineHeight}`}>
            {steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>

          <button
            type="button"
            onClick={() => setShowGuide(false)}
            className="mt-5 w-full min-h-[46px] py-3 text-sm font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] rounded-xl transition-all cursor-pointer"
          >
            {copy.gotIt}
          </button>
        </div>
      </BottomSheet>
    </>
  );
}
