export type LandingLang = 'my' | 'en' | 'th';

export type PolicyId = 'privacy' | 'terms' | 'billing' | 'acceptableUse';

export interface PolicyClause {
  heading: string;
  body: string;
}

export interface PolicyDocument {
  id: PolicyId;
  title: string;
  shortSummary: string;
  effectiveLabel: string;
  clauses: [PolicyClause, PolicyClause, PolicyClause, ...PolicyClause[]];
}

export interface PolicyPlainSummary {
  title: string;
  subtitle: string;
  promises: [string, string, string];
}

export interface PolicyChangeHighlights {
  title: string;
  bullets: [string, string, string];
}

export interface PolicyReconsentBanner {
  badge: string;
  title: string;
  description: string;
  previousLabel: string;
  newLabel: string;
}

export interface GuestOrderNoticeCopy {
  footerPrefix: string;
  termsLink: string;
  andWord: string;
  privacyLink: string;
  footerSuffix: string;
  sheetTitle: string;
  sheetSubtitle: string;
  closeLabel: string;
}

export interface PolicyBundle {
  plainSummary: PolicyPlainSummary;
  changeHighlights: PolicyChangeHighlights;
  reconsentBanner: PolicyReconsentBanner;
  guestOrderNotice: GuestOrderNoticeCopy;
  documents: Record<PolicyId, PolicyDocument>;
}

export interface LandingCopy {
  langCode: LandingLang;
  htmlLang: string;
  ogLocale: string;
  nativeName: string;
  seo: {
    title: string;
    description: string;
  };
  nav: {
    capabilities: string;
    workflow: string;
    pricing: string;
    about: string;
    signIn: string;
    signingIn: string;
  };
  hero: {
    eyebrow: string;
    headlinePart1: string;
    headlinePart2: string;
    subheadline: string;
    primaryCta: string;
    quickValues: [string, string, string];
    secondaryNote: string;
    imageAlt: string;
    summaryStrip: Array<{
      value: string;
      label: string;
      detail: string;
    }>;
  };
  smartUpgrade: {
    sectionLabel: string;
    heading: string;
    subheading: string;
    roleWins: Array<{
      num: string;
      role: string;
      outcome: string;
      detail: string;
    }>;
    positioningOldLabel: string;
    positioningOldText: string;
    positioningNewLabel: string;
    positioningNewText: string;
    matrixHeading: string;
    matrixProblemCol: string;
    matrixSolutionCol: string;
    matrixRows: Array<{
      problem: string;
      solution: string;
      detail: string;
    }>;
    fearsHeading: string;
    fearsSubheading: string;
    fears: Array<{
      question: string;
      answer: string;
    }>;
    zeroRiskEyebrow: string;
    zeroRiskHeading: string;
    zeroRiskBody: string;
    zeroRiskSteps: Array<{
      num: string;
      text: string;
    }>;
    zeroRiskCta: string;
    zeroRiskNote: string;
  };
  capabilities: {
    sectionLabel: string;
    heading: string;
    lead: string;
    items: Array<{
      num: string;
      title: string;
      description: string;
      meta: string;
    }>;
  };
  workflow: {
    sectionLabel: string;
    heading: string;
    steps: Array<{
      stepNum: string;
      title: string;
      description: string;
    }>;
  };
  customerExperience: {
    badge: string;
    headline: string;
    subheadline: string;
    mobileTabOld: string;
    mobileTabNew: string;
    oldTitle: string;
    oldItems: string[];
    newTitle: string;
    newItems: string[];
    benefits: Array<{
      id: 'zeroLogin' | 'stressFree' | 'liveStatus' | 'oneTapService' | 'accuracy' | 'billClarity';
      title: string;
      description: string;
    }>;
    statusSteps: string[];
    serviceChips: string[];
  };
  ownerProfit: {
    badge: string;
    headline: string;
    subheadline: string;
    highlights: Array<{
      num: string;
      title: string;
      description: string;
    }>;
    calculatorTitle: string;
    waitersLabel: string;
    waitersUnit: string;
    costPerStaffLabel: string;
    monthlySavingsLabel: string;
    yearlySavingsLabel: string;
    perMonthSuffix: string;
    perYearSuffix: string;
    microNote: string;
    ctaButton: string;
  };
  pricing: {
    sectionLabel: string;
    heading: string;
    lead: string;
    cycleMonthly: string;
    cycleYearly: string;
    cycleLifetime: string;
    mostPopularBadge: string;
    valueAnchor: {
      oldLabel: string;
      oldPrice: string;
      oldNote: string;
      vsLabel: string;
      proLabel: string;
      proHighlight: string;
      proNote: string;
    };
    freeName: string;
    freeTagline: string;
    proName: string;
    proTagline: string;
    freeCta: string;
    proCta: string;
    freeValue: string;
    perMonth: string;
    perYear: string;
    oneTimeLabel: string;
    formatDailyCost: (dailyFormatted: string) => string;
    lifetimeZeroFeeNote: string;
    unlimited: string;
    formatYearly: (yearlyFormatted: string) => string;
    formatLifetime: (lifetimeFormatted: string) => string;
    formatShops: (count: number) => string;
    formatTables: (count: number) => string;
    formatDishes: (count: number) => string;
    formatOrderLinks: (count: number) => string;
    formatGallery: (count: number, allowed: boolean) => string;
    featureServiceCalls: string;
    featureQrDownload: string;
    formatAnalytics: (allowFullAnalytics: boolean) => string;
    featureWhiteLabel: string;
    reassuranceItems: [string, string, string];
    paymentBanner: {
      title: string;
      subtitle: string;
      steps: [string, string, string];
      note: string;
      ctaLabel: string;
    };
  };
  company: {
    sectionLabel: string;
    heading: string;
    companyName: string;
    subtitle: string;
    storyLead: string;
    storyBody: string;
    facts: Array<{
      label: string;
      value: string;
    }>;
  };
  policiesSection: {
    sectionLabel: string;
    heading: string;
    lead: string;
    readAction: string;
    closeLabel: string;
    documents: Record<PolicyId, PolicyDocument>;
  };
  faq: {
    badge: string;
    headline: string;
    subheadline: string;
    items: Array<{
      question: string;
      answer: string;
    }>;
    reassuranceText: string;
    reassuranceCta: string;
  };
  mobileStickyCta: {
    title: string;
    subtitle: string;
    ctaLabel: string;
  };
  agreementModal: {
    title: string;
    subtitle: string;
    intro: string;
    checkboxLabel: string;
    agreeContinueBtn: string;
    existingUserLink: string;
    readFullBtn: string;
    backBtn: string;
    closeBtn: string;
  };
  footer: {
    attribution: string;
    commercialRights: string;
    guestHint: string;
  };
}

export const LANDING_LANGUAGES: Array<{ code: LandingLang; label: string }> = [
  { code: 'my', label: 'မြန်မာ' },
  { code: 'en', label: 'English' },
  { code: 'th', label: 'ไทย' },
];

export const POLICY_ORDER: PolicyId[] = ['privacy', 'terms', 'billing', 'acceptableUse'];

export const POLICY_BUNDLES: Record<LandingLang, PolicyBundle> = {
  my: {
    plainSummary: {
      title: 'အမြန်အနှစ်ချုပ် — အဓိက ကတိကဝတ် ၃ ချက်',
      subtitle: 'စတင်အသုံးမပြုမီ သိထားသင့်သည့် အရေးကြီးဆုံးအချက်များ',
      promises: [
        'သင့်ဆိုင်ဒေတာကို သင်သာပိုင်ဆိုင်သည် — မည်သည့်ပြင်ပကြော်ငြာသမားထံမျှ မရောင်းချပါ၊ အချိန်မရွေး Export/Delete တောင်းဆိုနိုင်ပါသည်။',
        'ရက်ပေါင်း ၃၀ ဆက်တိုက် Active မဖြစ်သည့် Free အကောင့်များကိုသာ Admin မှ Manual စစ်ဆေးပြီး ပိတ်သိမ်း၍ Database ထဲမှ အပြီးပိုင်ဖယ်ရှားနိုင်ပါသည် (ထို Gmail ဖြင့်ပင် အကောင့်အသစ် ပြန်ဖွင့်နိုင်ပါသည်)။',
        'ဧည့်သည်များ App ဒေါင်းရန်၊ Login ဝင်ရန် မလိုဘဲ QR စကင်န်ဖတ်ရုံဖြင့် စက္ကန့်ပိုင်းအတွင်း မှာယူနိုင်ပါသည်။',
      ],
    },
    changeHighlights: {
      title: 'ယခုဗားရှင်းတွင် အဓိက တိုးမြှင့်ထားသော အချက်များ',
      bullets: [
        'ရက်ပေါင်း ၃၀ အတွင်း Active မဖြစ်သည့် Free အကောင့်များကိုသာ Admin မှ Manual ပိတ်သိမ်း/ဖယ်ရှားနိုင်ပြီး၊ ထို Gmail ဖြင့်ပင် အကောင့်အသစ် ပြန်လည်ဖွင့်လှစ်နိုင်ကြောင်း တိကျစွာ သတ်မှတ်ထားပါသည်။',
        'Online Order Link များ (အမည်၊ ဖုန်းနံပါတ်၊ ပို့ဆောင်ရန်လိပ်စာ/Maps လင့်ခ်)၊ Expense မှတ်တမ်းနှင့် Browser အသိပေးချက် (Notifications) ဆိုင်ရာ ကိုယ်ရေးအချက်အလက် ရှင်းလင်းချက်များ ဖြည့်စွက်ထားပါသည်။',
        'Free / Pro Plan ကန့်သတ်ချက်များ (Online Order Link Free=4 / Pro=Unlimited)၊ MMK ၇ ရက်အတွင်း စိစစ်ဖြေရှင်းမှုနှင့် PDPA Data Export/Delete အခွင့်အရေးများကို တိကျစွာ ဖော်ပြထားပါသည်။',
      ],
    },
    reconsentBanner: {
      badge: 'မူဝါဒ အသစ်ပြင်ဆင်ချက်',
      title: 'စည်းမျဉ်းနှင့် မူဝါဒများ အဆင့်မြှင့်တင်ထားပါသည်',
      description: 'သင့်ဆိုင်ဝန်ဆောင်မှု ဆက်လက်အသုံးပြုနိုင်ရန် အောက်ပါ မူဝါဒအသစ်များကို စစ်ဆေးပြီး ထပ်မံအတည်ပြုပေးပါ။',
      previousLabel: 'ယခင်လက်ခံခဲ့သည့်ဗားရှင်း',
      newLabel: 'ဗားရှင်းအသစ်',
    },
    guestOrderNotice: {
      footerPrefix: 'အော်ဒါတင်ခြင်းဖြင့် Table Tap ၏',
      termsLink: 'ဝန်ဆောင်မှုစည်းကမ်း',
      andWord: 'နှင့်',
      privacyLink: 'ကိုယ်ရေးအချက်အလက်မူဝါဒ',
      footerSuffix: 'တို့ကို သဘောတူပြီးဖြစ်ပါသည်။',
      sheetTitle: 'ဧည့်သည်များအတွက် စည်းကမ်းနှင့် ကိုယ်ရေးအချက်အလက်',
      sheetSubtitle: 'Table Tap QR Ordering · Simple Way Technology Company Limited',
      closeLabel: 'ပိတ်မည်',
    },
    documents: {
      privacy: {
        id: 'privacy',
        title: 'ကိုယ်ရေးအချက်အလက် မူဝါဒ (Privacy Policy)',
        shortSummary: 'ဆိုင်ရှင် Google အကောင့်ဒေတာနှင့် ဧည့်သည်အော်ဒါအချက်အလက်များကို လုံခြုံစွာ ထိန်းသိမ်းပုံ',
        effectiveLabel: 'Simple Way Technology Company Limited · Privacy Policy',
        clauses: [
          {
            heading: '၁။ စုဆောင်းသော အချက်အလက်များ',
            body: 'ဆိုင်ရှင်များအနေဖြင့် Google Sign-In ဖြင့် ဝင်ရောက်သည့်အခါ အမည်နှင့် အီးမေးလ်လိပ်စာတို့ကို အကောင့်အတည်ပြုရန်နှင့် ဆိုင်စီမံခန့်ခွဲရန်အတွက်သာ သိမ်းဆည်းပါသည်။ ဆိုင်တွင်း QR စကင်န်ဖတ်၍ မှာယူသော ဧည့်သည်များသည် အကောင့်ဖွင့်ရန် မလိုအပ်ဘဲ မှာယူသည့် ဟင်းပွဲနှင့် စားပွဲနံပါတ်ကိုသာ ပေးပို့ပါသည်။ Online Order Link မှတစ်ဆင့် ပို့ဆောင်ရန် (Delivery) မှာယူသော ဧည့်သည်များအတွက်မူ အော်ဒါပို့ဆောင်ပေးနိုင်ရန် ဧည့်သည်ထည့်သွင်းသော အမည်၊ ဖုန်းနံပါတ်၊ ပို့ဆောင်ရန်လိပ်စာ (သို့မဟုတ် Google Maps လင့်ခ်) နှင့် မှတ်ချက်တို့ကို သက်ဆိုင်ရာဆိုင်ထံသို့သာ ပေးပို့ပါသည်။',
          },
          {
            heading: '၂။ ဒေတာအသုံးပြုမှုနှင့် ပြင်ပသို့ မမျှဝေခြင်း',
            body: 'စုဆောင်းထားသော ဆိုင်မီနူး၊ အော်ဒါမှတ်တမ်း၊ Online Order Link များ၊ ဆိုင်အသုံးစရိတ်မှတ်တမ်း (Expenses)၊ နေ့စဉ်ရောင်းအား/အမြတ် ခွဲခြမ်းစိတ်ဖြာမှု (Sales Analytics) နှင့် Support Chat အချက်အလက်များကို ဝန်ဆောင်မှုပေးရန်နှင့် နည်းပညာပံ့ပိုးမှုပေးရန်အတွက်သာ အသုံးပြုပါသည်။ မည်သည့် ပြင်ပကြော်ငြာကုမ္ပဏီ သို့မဟုတ် တတိယအဖွဲ့အစည်းထံသို့မျှ ရောင်းချခြင်း၊ ငှားရမ်းခြင်း မပြုပါ။',
          },
          {
            heading: '၃။ ဒေတာပိုင်ဆိုင်မှုနှင့် ဖျက်ပစ်ပိုင်ခွင့်',
            body: 'ဆိုင်ရှင်များသည် မိမိတို့ထည့်သွင်းထားသော ဆိုင်အချက်အလက်၊ မီနူး၊ စားပွဲဒေတာ၊ Online Order Link များ၊ အသုံးစရိတ်မှတ်တမ်း (Expenses) နှင့် ရောင်းအားမှတ်တမ်းများကို အပြည့်အဝ ပိုင်ဆိုင်ပါသည်။ Order History မှ ဘောက်ချာအဟောင်းများကို Safe Archive (သိမ်းဆည်းဖွက်ထားခြင်း) ပြုလုပ်ပါက History စာရင်းရှင်းလင်းသွားသော်လည်း Analytics ရောင်းအားကိန်းဂဏန်းများ ၁၀၀% မပျက်ဘဲ ကျန်ရှိနေမည်ဖြစ်ပြီး၊ Permanent Delete ဖြင့် အပြီးဖျက်မှသာ History နှင့် Analytics နှစ်ခုလုံးမှ ဖယ်ရှားပေးမည်ဖြစ်ပါသည်။ Settings > My Restaurants မှတစ်ဆင့် ဆိုင်နှင့် ဒေတာအားလုံးကိုလည်း အချိန်မရွေး အပြီးတိုင် ဖျက်ပစ်နိုင်ပါသည်။',
          },
          {
            heading: '၄။ လုံခြုံရေး၊ Browser Local Storage နှင့် အသိပေးချက်များ',
            body: 'စနစ်တစ်ခုလုံးကို HTTPS စာဝှက်စနစ်နှင့် Firebase Authentication လုံခြုံရေးစည်းမျဉ်းများဖြင့် ကာကွယ်ထားပါသည်။ Landing Page ဘာသာစကားရွေးချယ်မှု၊ Theme၊ အော်ဒါအသံသတိပေးချက် ချိန်ညှိမှုနှင့် ဧည့်သည်အော်ဒါမှတ်တမ်း အတိုချုပ်တို့ကိုသာ Browser ၏ localStorage တွင် သိမ်းဆည်းပါသည်။ Browser / System Push Notifications များကို ဆိုင်ရှင်မှ ကိုယ်တိုင် ခွင့်ပြုချက် (Permission) ပေးထားမှသာ အော်ဒါအသစ်နှင့် ဧည့်သည်ခေါ်ဆိုမှုများအတွက် ပြသပေးပါမည်။',
          },
          {
            heading: '၅။ ဒေတာပြန်လည်တောင်းယူခွင့်၊ အကောင့်အပြီးဖျက်သိမ်းခွင့်နှင့် ရက် ၃၀ Active မဖြစ်သည့် Free အကောင့်များ',
            body: 'ဆိုင်ရှင်များသည် မိမိတို့ဆိုင်၏ ဒေတာများကို ပြန်လည်တောင်းယူခြင်း (Data Export) သို့မဟုတ် အကောင့်နှင့်တကွ ဒေတာအားလုံး အပြီးတိုင်ဖျက်သိမ်းပေးရန် App အတွင်းရှိ Support Chat မှတစ်ဆင့် တောင်းဆိုနိုင်ပြီး ရက်ပေါင်း ၃၀ အတွင်း အပြီးသတ် ဆောင်ရွက်ပေးပါမည်။ ထို့အပြင် ရက်ပေါင်း ၃၀ ဆက်တိုက် Active မဖြစ်သော Free Plan အကောင့်များကိုသာ Admin မှ လူကိုယ်တိုင်စစ်ဆေးပြီး ပိတ်သိမ်း၍ Database ထဲမှ အပြီးပိုင်ဖယ်ရှားပိုင်ခွင့်ရှိပါသည် (Active Pro နှင့် Lifetime အကောင့်များကို မဖယ်ရှားပါ)။ ဖယ်ရှားပြီးသော ဆိုင်၊ မီနူး၊ စားပွဲ၊ Order Link၊ အော်ဒါမှတ်တမ်း၊ ဓာတ်ပုံနှင့် Chat ဒေတာများကို ပြန်လည်ရယူနိုင်မည် မဟုတ်သော်လည်း၊ ထို Gmail ဖြင့်ပင် အချိန်မရွေး ပြန်လည်ဝင်ရောက်၍ အကောင့်အသစ်အဖြစ် စတင်ဖွင့်လှစ်နိုင်ပါသည်။ (မူဝါဒသဘောတူညီချက် စာရင်းစစ်မှတ်တမ်း audit log ကိုသာ ဥပဒေအရ ဆက်လက်ထိန်းသိမ်းထားပါမည်။)',
          },
          {
            heading: '၆။ ငွေပေးချေမှု စလစ်ဓာတ်ပုံ (KPay / Wave Slip) လုံခြုံစွာ ထိန်းသိမ်းပုံ',
            body: 'Admin Support Chat မှတစ်ဆင့် ပေးပို့သော KBZPay (KPay) သို့မဟုတ် Wave Money (WavePay) ငွေလွှဲစလစ် ဓာတ်ပုံများကို Pro Plan ငွေပေးချေမှု အတည်ပြုရန်အတွက်သာ ဆိုင်ရှင်နှင့် Admin သာမြင်နိုင်သော သီးသန့် Chat အခန်းတွင် အသုံးပြုပါသည်။ ပြင်ပသို့ မျှဝေခြင်း၊ ကြော်ငြာခြင်း သို့မဟုတ် ရောင်းချခြင်း လုံးဝမပြုဘဲ အတည်ပြုပြီးနောက် Support Chat မှတစ်ဆင့် Archive / ဖျက်သိမ်းပေးရန် တောင်းဆိုနိုင်ပါသည်။',
          },
        ],
      },
      terms: {
        id: 'terms',
        title: 'ဝန်ဆောင်မှု စည်းကမ်းသတ်မှတ်ချက်များ (Terms of Service)',
        shortSummary: 'စီးပွားဖြစ် Table Tap SaaS အသုံးပြုခွင့်လိုင်စင်နှင့် ဆိုင်ရှင်၏ တာဝန်ဝတ္တရားများ',
        effectiveLabel: 'Simple Way Technology Company Limited · Terms of Service',
        clauses: [
          {
            heading: '၁။ စီးပွားဖြစ် အသုံးပြုခွင့်လိုင်စင်',
            body: 'Simple Way Technology Company Limited သည် စာရင်းသွင်းအသုံးပြုသူ ဆိုင်ရှင်များအား ရွေးချယ်ထားသော Free (Today တိုက်ရိုက် Analytics နှင့် Online Order Link အများဆုံး ၄ ခု ပါဝင်) သို့မဟုတ် Pro Plan (7D, 30D, All-Time Analytics၊ CSV Export နှင့် Online Order Link အကန့်အသတ်မရှိ ပါဝင်) ကန့်သတ်ချက်များအတွင်း Table Tap စနစ်နှင့် Expense မှတ်တမ်းတင်စနစ်ကို စီးပွားဖြစ် ဆိုင်လုပ်ငန်းများတွင် အသုံးပြုခွင့် ပေးအပ်ပါသည်။ Application စနစ်မျက်နှာပြင်တစ်ခုလုံးကို English Default ဘာသာစကားဖြင့် တည်ဆောက်ထားပြီး ဆိုင်ရှင်များအနေဖြင့် မီနူးအမည်များကို မိမိတို့နှစ်သက်ရာ ဘာသာစကားဖြင့် ထည့်သွင်းအသုံးပြုနိုင်ပါသည်။',
          },
          {
            heading: '၂။ ဆိုင်ရှင်၏ တာဝန်ဝတ္တရားများ',
            body: 'ဆိုင်ရှင်သည် မီနူးပါ အစားအသောက်အမည်များ၊ ဈေးနှုန်းများ၊ ဓာတ်ပုံမူပိုင်ခွင့်များ၊ အစားအသောက်ဘေးကင်းရေးနှင့် သက်ဆိုင်ရာ အခွန်အခဥပဒေများကို လိုက်နာဆောင်ရွက်ရန် တာဝန်ရှိပါသည်။ မိမိ Google အကောင့်လုံခြုံရေးကိုလည်း ကိုယ်တိုင်ထိန်းသိမ်းရပါမည်။',
          },
          {
            heading: '၃။ စနစ်အဆင့်မြှင့်တင်မှုနှင့် ဝန်ဆောင်မှုရပ်ဆိုင်းခြင်း',
            body: 'ကုမ္ပဏီသည် စနစ်ပိုင်းဆိုင်ရာ တိုးတက်ကောင်းမွန်စေရန် အဆင့်မြှင့်တင်မှုများ ပြုလုပ်ပိုင်ခွင့်ရှိပါသည်။ စည်းကမ်းချက် ချိုးဖောက်မှု သို့မဟုတ် တရားမဝင်လုပ်ငန်းများတွင် အသုံးပြုကြောင်း တွေ့ရှိပါက အသုံးပြုခွင့်ကို ယာယီ သို့မဟုတ် အပြီးတိုင် ရပ်ဆိုင်းနိုင်ပါသည်။ ထို့အပြင် ရက်ပေါင်း ၃၀ ဆက်တိုက် Active မဖြစ်သည့် Free Plan အကောင့်များကို Admin မှ Manual စစ်ဆေးပြီး ပိတ်သိမ်း၍ Database ထဲမှ အပြီးပိုင်ဖယ်ရှားနိုင်ပါသည် — ဖယ်ရှားခံရသော်လည်း ထို Gmail ဖြင့်ပင် အကောင့်အသစ် ပြန်လည်ဖွင့်လှစ်နိုင်ပါသည်။',
          },
          {
            heading: '၄။ မူပိုင်ခွင့်နှင့် တာဝန်ခံမှုကန့်သတ်ချက်',
            body: 'Table Tap ဆော့ဖ်ဝဲလ်၊ ဒီဇိုင်းနှင့် စနစ်နည်းပညာများ၏ မူပိုင်ခွင့်အားလုံးကို Simple Way Technology Company Limited က ပိုင်ဆိုင်ပါသည်။ စနစ်အသုံးပြုမှုကြောင့် ဖြစ်ပေါ်လာနိုင်သည့် မမျှော်မှန်းနိုင်သော ဆုံးရှုံးမှုများအတွက် တာဝန်ခံမှုသည် လက်ရှိသက်တမ်းအတွင်း ပေးချေထားသော ဝန်ဆောင်မှုကြေး ပမာဏထက် မကျော်လွန်စေရပါ။',
          },
          {
            heading: '၅။ ဝန်ဆောင်မှုတည်ငြိမ်မှုနှင့် ငွေရှင်းမှုတိကျခြင်း',
            body: 'Cloud စနစ်ကို ၂၄ နာရီ တည်ငြိမ်စွာ အသုံးပြုနိုင်ရန် အကောင်းဆုံး ထိန်းသိမ်းပေးထားသော်လည်း ဆိုင်တွင်း Wi-Fi/အင်တာနက်ပြတ်တောက်မှု၊ Thermal Printer စက်ချို့ယွင်းမှု သို့မဟုတ် အသုံးပြုသူ၏ Browser Notification ကန့်သတ်ချက်များအတွက် ကုမ္ပဏီမှ တာဝန်မယူပါ။ Analytics ရောင်းအား/အမြတ်စာရင်း၊ Expense မှတ်တမ်းနှင့် CSV Export များသည် ဆိုင်လုပ်ငန်းစီမံခန့်ခွဲမှုအတွက်ဖြစ်ပြီး ဧည့်သည်နှင့် ငွေရှင်းခြင်းဆိုင်ရာ အခွန်နှင့် စာရင်းကိုက်ညီမှုတို့ကို ဆိုင်ရှင်မှသာ အတည်ပြုစီမံရပါမည်။',
          },
        ],
      },
      billing: {
        id: 'billing',
        title: 'ငွေပေးချေမှုနှင့် ပြန်အမ်းငွေ မူဝါဒ (Billing & Refund Policy)',
        shortSummary: 'Free/Pro Plan စျေးနှုန်း၊ သက်တမ်းတိုးခြင်း၊ သက်တမ်းကုန်ဆုံးခြင်းနှင့် ငွေပြန်အမ်းခြင်း',
        effectiveLabel: 'Simple Way Technology Company Limited · Billing & Refund Policy',
        clauses: [
          {
            heading: '၁။ Plan စျေးနှုန်းနှင့် စာရင်းသွင်းခြင်း',
            body: 'Free နှင့် Pro Plan တို့၏ လစဉ်၊ နှစ်စဉ်နှင့် တစ်သက်တာ (Lifetime) ဈေးနှုန်းများအပြင် ဆိုင်/စားပွဲ/မီနူး/Online Order Link/ဓာတ်ပုံ ကန့်သတ်ချက်များနှင့် Analytics & CSV Export ခွင့်ပြုချက်များကို Admin Plan Settings မှ သတ်မှတ်ထားသည့်အတိုင်း Landing Page နှင့် Settings တို့တွင် ပွင့်လင်းမြင်သာစွာ ဖော်ပြထားပါသည်။',
          },
          {
            heading: '၂။ Pro Plan ဖွင့်လှစ်ခြင်းနှင့် သက်တမ်းကုန်ဆုံးခြင်း',
            body: 'Pro Plan (လစဉ် / နှစ်စဉ် / Lifetime) အသုံးပြုလိုပါက Dashboard အတွင်းရှိ Admin Support Chat မှတစ်ဆင့် ငွေပေးချေမှုအတည်ပြုပြီး ချက်ချင်းဖွင့်လှစ်နိုင်ပါသည်။ လစဉ် သို့မဟုတ် နှစ်စဉ် Pro သက်တမ်းကုန်ဆုံးသည့်အခါ ထည့်သွင်းထားသော ဆိုင်၊ စားပွဲ၊ ဟင်းပွဲ၊ Online Order Link များ၊ Expense မှတ်တမ်းနှင့် ရောင်းအား Analytics မှတ်တမ်းအဟောင်းများကို မဖျက်ပစ်ဘဲ Free Plan ကန့်သတ်ချက် (Today Live Analytics) အတွင်းသာ ဆက်လက်ဖွင့်လှစ်ပေးပြီး 7D/30D/All-Time Analytics၊ CSV Export၊ Link အသစ်ဖန်တီးခွင့်နှင့် ကျော်လွန်နေသော အပိုဆိုင်/စားပွဲ/ဟင်းပွဲများကို သက်တမ်းပြန်မတိုးမချင်း ယာယီပိတ်ထားပေးမည်ဖြစ်ပါသည်။',
          },
          {
            heading: '၃။ ပယ်ဖျက်ခြင်းနှင့် ငွေပြန်အမ်းခြင်း စည်းမျဉ်း',
            body: 'နောက်လ/နောက်နှစ် သက်တမ်းတိုးခြင်းကို အချိန်မရွေး ရပ်နားနိုင်ပါသည်။ စနစ်ချို့ယွင်းချက်ကြောင့် ဝန်ဆောင်မှုကို အသုံးမပြုနိုင်သည့် ကိစ္စရပ်များတွင် ငွေပေးချေပြီး ၇ ရက်အတွင်း Admin Support Chat မှတစ်ဆင့် ငွေပြန်အမ်းရန် တောင်းဆိုစစ်ဆေးနိုင်ပါသည်။ ဝန်ဆောင်မှု စတင်အသုံးပြုပြီးနောက် စိတ်ပြောင်း၍ ပယ်ဖျက်ခြင်းအတွက် ကျန်ရှိရက်များကို ငွေပြန်အမ်းမည် မဟုတ်ပါ။',
          },
          {
            heading: '၄။ ရက် ၃၀ Active မဖြစ်သည့် Free အကောင့်များနှင့် MMK ပြန်အမ်းငွေ ရှင်းလင်းချက်',
            body: 'Active ဖြစ်နေသော Pro Plan နှင့် Lifetime Plan အကောင့်များကို ရက် ၃၀ မဝင်ရုံဖြင့် ဖယ်ရှားမည်မဟုတ်ပါ။ Pro သက်တမ်းကုန်ဆုံး၍ Free Plan သို့ ပြန်ရောက်သွားသော အကောင့်များ အပါအဝင် မည်သည့် Free Plan အကောင့်မဆို ရက်ပေါင်း ၃၀ ဆက်တိုက် Active မဖြစ်ပါက Admin မှ လူကိုယ်တိုင်စစ်ဆေးပြီး ပိတ်သိမ်း၍ Database ထဲမှ အပြီးပိုင်ဖယ်ရှားနိုင်ပါသည်။ ဖယ်ရှားပြီးနောက်ပိုင်း ထို Gmail ဖြင့်ပင် အချိန်မရွေး အကောင့်အသစ် ပြန်ဖွင့်၍ ဆိုင်အသစ် စတင်နိုင်ပါသည်။ MMK ဖြင့် ပေးသွင်းပြီးသား သက်တမ်းတိုးကြေးများကို ဝန်ဆောင်မှုစတင်ဖွင့်လှစ်ပြီးနောက် ပြန်အမ်းငွေ (Refund) မပေးသော်လည်း စနစ်ချို့ယွင်းမှုကြောင့် ဖြစ်ပေါ်သော ကိစ္စရပ်များကို ၇ ရက်အတွင်း စိစစ်ဖြေရှင်းပေးပါမည်။',
          },
          {
            heading: '၅။ လက်ခံသော ပြည်တွင်းငွေပေးချေမှု စနစ်များ (KBZPay & Wave Money)',
            body: 'Pro Plan အတွက် နိုင်ငံတကာ ဘဏ်ကတ် မလိုအပ်ဘဲ မြန်မာနိုင်ငံသုံး KBZPay (KPay) နှင့် Wave Money (WavePay) တို့ဖြင့် Admin Support Chat မှတစ်ဆင့် လွယ်ကူစွာ ပေးချေနိုင်ပါသည်။ အလိုအလျောက်ငွေဖြတ်စနစ် (Auto-Debit) လုံးဝမရှိပါ။',
          },
          {
            heading: '၆။ စလစ်အတည်ပြုခြင်းနှင့် မှားလွှဲငွေ / လိမ်လည်မှု ကာကွယ်ရေး မူဝါဒ',
            body: 'ငွေလွှဲပြီးနောက် ပမာဏ၊ ရက်စွဲ/အချိန် နှင့် Transaction ID ထင်ရှားစွာပါရှိသော ငွေလွှဲစလစ်ကို App အတွင်းရှိ Admin Support Chat သို့ ပေးပို့အတည်ပြုရပါမည်။ လုံခြုံရေးအရ Facebook / Telegram သို့မဟုတ် ပြင်ပလူပုဂ္ဂိုလ် DM များသို့ ငွေလုံးဝမလွှဲဘဲ App အတွင်း Admin Support Chat မှ အတည်ပြုပေးထားသော တရားဝင်အကောင့်နံပါတ်သို့သာ လွှဲပေးပါရန် သတိပေးအပ်ပါသည်။ ပေးပို့သူဘက်မှ ဖုန်းနံပါတ်မှားရိုက်၍ ပြင်ပအခြားသူထံ မှားလွှဲမိခြင်းအတွက် ကုမ္ပဏီမှ တာဝန်မယူပါ။ တရားဝင်အကောင့်သို့ နှစ်ခါထပ်လွှဲမိခြင်း သို့မဟုတ် ပိုလွှဲမိခြင်းများကိုမူ စလစ်အထောက်အထားဖြင့် ၇ ရက်အတွင်း ပြန်အမ်းငွေ သို့မဟုတ် သက်တမ်းပေါင်းထည့်ပေးပါမည်။',
          },
        ],
      },
      acceptableUse: {
        id: 'acceptableUse',
        title: 'သင့်လျော်စွာ အသုံးပြုမှုနှင့် ပံ့ပိုးမှု မူဝါဒ (Acceptable Use & Support)',
        shortSummary: 'တရားဝင် ဆိုင်လုပ်ငန်းသုံး စည်းကမ်းနှင့် Admin Support ဝန်ဆောင်မှု စံနှုန်းများ',
        effectiveLabel: 'Simple Way Technology Company Limited · Acceptable Use & Support',
        clauses: [
          {
            heading: '၁။ ခွင့်ပြုထားသော စီးပွားရေးလုပ်ငန်းများ',
            body: 'Table Tap ကို တရားဝင် စားသောက်ဆိုင်များ၊ ကော်ဖီဆိုင်များ၊ လက်ဖက်ရည်ဆိုင်များ၊ Bar နှင့် Food Court လုပ်ငန်းများတွင် ဆိုင်တွင်း QR မီနူးနှင့် Online Delivery/Pickup Order Link အော်ဒါစီမံခန့်ခွဲမှုအတွက် အသုံးပြုရန် ရည်ရွယ်ပါသည်။',
          },
          {
            heading: '၂။ တားမြစ်ထားသော လုပ်ဆောင်ချက်များ',
            body: 'တရားမဝင် ပစ္စည်းများ ရောင်းချခြင်း၊ မသင့်တော်သော ဓာတ်ပုံ/စာသားများ တင်ခြင်း၊ Online Order Link မှ ရရှိထားသော ဧည့်သည်၏ ဖုန်းနံပါတ်/လိပ်စာကို အော်ဒါပို့ဆောင်မှုမှလွဲ၍ အလွဲသုံးစားပြုခြင်း သို့မဟုတ် Spam မက်ဆေ့ခ်ျပို့ခြင်း၊ ပြုပြင်ထားသော သို့မဟုတ် အတုအပပြုလုပ်ထားသော KBZPay / Wave Money ငွေလွှဲစလစ်များ ပေးပို့ခြင်း၊ Plan ကန့်သတ်ချက်များကို နည်းပညာဖြင့် ကျော်လွှားရန် ကြိုးပမ်းခြင်းနှင့် Server ဝန်ပိစေမည့် Spam အော်ဒါပို့ခြင်းများကို တင်းကျပ်စွာ တားမြစ်ပါသည်။ စလစ်အတုပေးပို့မှု တွေ့ရှိပါက အကောင့်ကို ချက်ချင်း ယာယီ သို့မဟုတ် အပြီးတိုင် ရပ်ဆိုင်းပါမည်။',
          },
          {
            heading: '၃။ စီးပွားဖြစ် နည်းပညာပံ့ပိုးမှုနှင့် ငွေပေးချေမှု အတည်ပြုချိန်',
            body: 'ဆိုင်အသစ်ဖွင့်လှစ်ခြင်း၊ QR ပရင့်ထုတ်ခြင်း၊ KBZPay / Wave Money ဖြင့် Plan အဆင့်မြှင့်ခြင်းနှင့် အသုံးပြုပုံ မေးမြန်းလိုသည်များအတွက် Dashboard အတွင်းရှိ တိုက်ရိုက် Admin Support Chat မှတစ်ဆင့် ဆက်သွယ်အကူအညီ ရယူနိုင်ပါသည်။ ငွေလွှဲစလစ် အတည်ပြုခြင်းကို သတ်မှတ်ထားသော Support အချိန်အတွင်း အမြန်ဆုံး ဆောင်ရွက်ပေးပါမည်။',
          },
        ],
      },
    },
  },
  en: {
    plainSummary: {
      title: 'Quick Summary — 3 Key Promises',
      subtitle: 'What matters most before you open your Table Tap shop',
      promises: [
        'You own your restaurant data — we never sell it to advertisers, and you can request export or deletion anytime.',
        'Only Free Plan accounts inactive for 30 consecutive days may be closed and permanently removed from the database by manual Admin review — and you can always register again using the same Gmail.',
        'Diners scan and order in seconds with zero app downloads, zero guest logins, and no extra friction.',
      ],
    },
    changeHighlights: {
      title: 'What changed in this policy update',
      bullets: [
        'Clarified 30-day inactivity policy: applies ONLY to Free Plan accounts (active Pro/Lifetime accounts are protected), removed manually by Admin, and the same Gmail may re-register anytime as a fresh account.',
        'Disclosed Online Order Link delivery fields (name, phone, address/Maps link), Expense Tracking records, and optional browser order notifications.',
        'Clarified plan quotas (including Online Order Links: Free=4 / Pro=Unlimited), MMK 7-day verification rules, and 30-day PDPA export/deletion rights.',
      ],
    },
    reconsentBanner: {
      badge: 'Policy Updated',
      title: 'Updated Commercial Policies Ready for Review',
      description: 'We clarified retention, refund protection, and data deletion rights. Please review and re-confirm to keep managing your restaurant.',
      previousLabel: 'Previous version',
      newLabel: 'Current version',
    },
    guestOrderNotice: {
      footerPrefix: 'By placing an order, you agree to Table Tap’s',
      termsLink: 'Terms of Service',
      andWord: 'and',
      privacyLink: 'Privacy Policy',
      footerSuffix: '.',
      sheetTitle: 'Guest Terms & Privacy Notice',
      sheetSubtitle: 'Table Tap QR Ordering · Simple Way Technology Company Limited',
      closeLabel: 'Close',
    },
    documents: {
      privacy: {
        id: 'privacy',
        title: 'Privacy Policy',
        shortSummary: 'How we protect owner account credentials, shop catalogs, and accountless guest orders.',
        effectiveLabel: 'Simple Way Technology Company Limited · Privacy Policy',
        clauses: [
          {
            heading: '1. Information We Collect',
            body: 'When shop owners sign in via Google Authentication, we store their verified name and email address solely for account identity, multi-branch ownership, and subscription management. Dine-in QR guests do not create accounts; only table codes, ordered items, and optional kitchen notes are transmitted. For online delivery orders placed through shareable Online Order Links, customer-entered name, phone number, delivery address (or optional Google Maps link), and order notes are collected solely so the restaurant can fulfill the order.',
          },
          {
            heading: '2. Purpose & Non-Disclosure',
            body: 'Merchant menus, order tickets, online order links, expense logs, daily sales & profit analytics, dish/table rollups, archived order records, and support conversations are used strictly to operate Table Tap services and provide customer support. Simple Way Technology Company Limited never sells, rents, or brokers merchant or diner data to third-party advertisers.',
          },
          {
            heading: '3. Data Ownership, Safe Archiving & Permanent Deletion',
            body: 'Merchants retain full ownership of their restaurant profiles, menus, operational orders, online order links, expense logs, and analytics records. Using Safe Archive in Order History hides older receipts from the History tab while preserving 100% of your Sales Analytics totals, whereas Permanent Deletion removes selected orders from both History and Analytics. Owners can also permanently delete any restaurant and its subcollections (menu items, tables, order links, expenses, orders, service requests, and archived history) anytime from Settings > My Restaurants.',
          },
          {
            heading: '4. Encryption, Local Storage & Optional Notifications',
            body: 'All traffic uses HTTPS encryption with server-forced Firestore security rules. Browser localStorage is used strictly for landing page language selection, interface theme preferences, audio alert preferences, and temporary guest receipt tracking. Optional browser/system push notifications run via a local service worker only after explicit permission is granted by the merchant.',
          },
          {
            heading: '5. Data Export, Deletion Rights & 30-Day Inactive Free Accounts (PDPA Alignment)',
            body: 'Merchants may request a structured export of their shop data or permanent deletion of their account and all associated records at any time via In-App Support Chat; verified requests are completed within 30 calendar days. In addition, Free Plan accounts with no recorded activity for 30 consecutive calendar days may be closed and permanently deleted from the database following manual review by an administrator (active Pro and Lifetime accounts are excluded). Removed shop profiles, menus, tables, order links, orders, uploaded images, and support chat records cannot be recovered, but the owner may sign back in anytime using the same Gmail to start a brand-new account. Immutable policy consent audit logs are retained solely as legal compliance records.',
          },
          {
            heading: '6. Payment Screenshot Privacy (KBZPay & Wave Money)',
            body: 'KBZPay (KPay) and Wave Money (WavePay) transfer screenshots sent in Admin Support Chat are visible strictly to the merchant and authorized administrators and used solely to verify Pro Plan upgrades. They are never published or sold, and merchants may request archival or redaction after verification completes.',
          },
        ],
      },
      terms: {
        id: 'terms',
        title: 'Terms of Service',
        shortSummary: 'Commercial SaaS license scope, merchant responsibilities, and intellectual property.',
        effectiveLabel: 'Simple Way Technology Company Limited · Terms of Service',
        clauses: [
          {
            heading: '1. Commercial License Grant',
            body: 'Simple Way Technology Company Limited grants subscribing merchants a non-exclusive, non-transferable license to use the Table Tap web application—including expense logging, live Today analytics and up to 4 Online Order Links on Free, or 7D/30D/All-Time analytics, CSV export, and unlimited Online Order Links on Pro—across the shops, tables, menu items, and features permitted by their active plan. The application interface operates in English by default, while merchants may enter menu items and notes in any Unicode script.',
          },
          {
            heading: '2. Merchant Obligations',
            body: 'Merchants are solely responsible for menu item accuracy, displayed pricing, local tax compliance, food safety disclosures, and ensuring they hold rights to uploaded food photography. Owners are responsible for securing access to their Google sign-in credentials.',
          },
          {
            heading: '3. Service Updates & Account Enforcement',
            body: 'We continuously maintain and improve platform reliability. Simple Way Technology Company Limited reserves the right to suspend or terminate accounts engaged in unlawful commerce, fraud, or attempts to circumvent plan limits or security controls. Free Plan accounts that remain inactive for 30 consecutive calendar days may also be closed and permanently removed from the database after manual Admin review; owners may re-register anytime using the same Gmail to start fresh.',
          },
          {
            heading: '4. Intellectual Property & Limitation of Liability',
            body: 'All platform software, interface systems, and trademarks belong to Simple Way Technology Company Limited. To the maximum extent permitted by law, total aggregate liability for any claim arising out of commercial service use shall not exceed the subscription fees paid during the active billing cycle.',
          },
          {
            heading: '5. Platform Availability, Analytics & Pricing Accuracy',
            body: 'While we maintain high-availability cloud hosting, Simple Way Technology Company Limited is not liable for dining room Wi-Fi outages, local ISP disruptions, third-party thermal printer hardware faults, or browser/OS notification restrictions. Sales Analytics dashboards, Expense/Net Profit calculations, daily revenue rollups, and CSV exports are provided as operational reporting tools; merchants remain responsible for verifying order totals, statutory tax filings, and final payment collection.',
          },
        ],
      },
      billing: {
        id: 'billing',
        title: 'Billing & Refund Policy',
        shortSummary: 'Transparent pricing sync, manual admin upgrade verification, expiry behavior, and refund rules.',
        effectiveLabel: 'Simple Way Technology Company Limited · Billing & Refund Policy',
        clauses: [
          {
            heading: '1. Live Pricing & Plan Quotas',
            body: 'Monthly, yearly, and one-time Lifetime pricing in MMK—along with shop, table, menu item, online order link, gallery quotas, and Multi-Day Analytics / CSV Export toggles—reflect the active rates published in the platform Admin Plan Settings.',
          },
          {
            heading: '2. Activation, Renewal & Expiry',
            body: 'Pro plan upgrades (Monthly, Yearly, or Lifetime) are confirmed directly through the in-dashboard Admin Support Chat. If a timed paid period expires without renewal, all existing restaurant records, online order links, expense logs, order history, and historical sales analytics stay safely preserved while guest ordering returns to Free plan limits, multi-day analytics & CSV export pause back to Today live metrics, creating new order links beyond the Free quota pauses, and excess shops, tables, or dishes remain temporarily paused until renewal.',
          },
          {
            heading: '3. Cancellation & Refunds',
            body: 'Merchants may choose not to renew at the end of any billing cycle. Refund requests are honored within 7 calendar days of activation if a verified platform defect prevents core ordering functionality. Change-of-mind cancellations after commercial service activation are non-refundable for the current cycle.',
          },
          {
            heading: '4. 30-Day Inactive Free Accounts & MMK Refund Clarity',
            body: 'Active Pro and Lifetime accounts are never deleted for 30-day inactivity. Only Free Plan accounts (including expired Pro accounts reverted to Free) that show no activity for 30 consecutive calendar days may be closed and permanently removed from the database upon manual Admin review. After removal, owners may sign back in anytime with the same Gmail to open a fresh Free account. Activated MMK subscription fees are non-refundable for partial periods, except verified billing or critical technical errors reported within 7 days.',
          },
          {
            heading: '5. Accepted Local Payment Methods (KBZPay & Wave Money)',
            body: 'Merchants in Myanmar can pay easily for Pro Plan upgrades using KBZPay (KPay) or Wave Money (WavePay) through the in-dashboard Admin Support Chat—no international credit card and no automatic recurring debit required.',
          },
          {
            heading: '6. Slip Verification, Anti-Scam & Wrong Transfer Policy',
            body: 'After transferring, send a clear payment screenshot showing amount, date/time, and Transaction ID in Admin Support Chat. For your safety, only transfer to the official account confirmed directly inside the in-app Admin Support Chat—never pay third-party social media DMs. Simple Way Technology Company Limited is not liable for transfers sent to an incorrect third-party phone number entered by the sender. Verified duplicate transfers or overpayments to our official account are refunded or credited within 7 calendar days.',
          },
        ],
      },
      acceptableUse: {
        id: 'acceptableUse',
        title: 'Acceptable Use & Support Policy',
        shortSummary: 'Permitted hospitality operations, prohibited abuse, and direct commercial support channels.',
        effectiveLabel: 'Simple Way Technology Company Limited · Acceptable Use & Support',
        clauses: [
          {
            heading: '1. Permitted Hospitality Operations',
            body: 'Table Tap is designed exclusively for legitimate restaurants, cafes, teahouses, bars, bakeries, and food courts operating dine-in QR ordering or shareable online delivery/pickup order links.',
          },
          {
            heading: '2. Prohibited Conduct',
            body: 'Users must not list prohibited or illegal goods, upload abusive media, misuse or spam customer phone numbers or delivery addresses collected via Online Order Links, submit forged or altered KBZPay/Wave Money payment screenshots, conduct automated scraping, generate fake spam orders, or attempt unauthorized access to another merchant’s tenant data. Fraudulent payment slips result in immediate suspension or termination.',
          },
          {
            heading: '3. Commercial Merchant Support & Verification Hours',
            body: 'Signed-in merchants receive direct onboarding assistance, KBZPay/Wave Money upgrade verification, and technical issue resolution via the built-in Support Chat inside the Owner Dashboard during published support hours.',
          },
        ],
      },
    },
  },
  th: {
    plainSummary: {
      title: 'สรุปย่อ — 3 คำมั่นสัญญาหลัก',
      subtitle: 'สิ่งสำคัญที่เจ้าของร้านควรรู้ก่อนเริ่มใช้งาน Table Tap',
      promises: [
        'ข้อมูลร้านค้าเป็นของคุณ 100% — เราไม่ขายข้อมูลให้ผู้ลงโฆษณา และคุณสามารถขอส่งออกหรือลบข้อมูลได้ตลอดเวลา',
        'เฉพาะบัญชี Free Plan ที่ไม่มีการใช้งานติดต่อกัน 30 วันเท่านั้นที่อาจถูกปิดและลบออกจากฐานข้อมูลถาวรหลังการตรวจสอบโดย Admin (สามารถใช้ Gmail เดิมสมัครใหม่ได้ตลอดเวลา)',
        'ลูกค้าสแกน QR สั่งอาหารได้ทันทีในไม่กี่วินาที ไม่ต้องโหลดแอปและไม่ต้องสมัครบัญชี',
      ],
    },
    changeHighlights: {
      title: 'สรุปการอัปเดตในนโยบายฉบับนี้',
      bullets: [
        'ระบุเงื่อนไขบัญชีไม่เคลื่อนไหว 30 วันอย่างชัดเจน: ใช้เฉพาะบัญชี Free Plan เท่านั้น (บัญชี Pro/Lifetime ที่ยังใช้งานอยู่จะไม่ถูกลบ) ดำเนินการโดย Admin และใช้ Gmail เดิมเปิดบัญชีใหม่ได้ตลอดเวลา',
        'ระบุรายละเอียดข้อมูลการจัดส่งจาก Online Order Link (ชื่อ เบอร์โทร ที่อยู่/ลิงก์ Maps) บันทึกค่าใช้จ่าย (Expenses) และการแจ้งเตือนผ่านเบราว์เซอร์',
        'ระบุความชัดเจนของโควตาแพ็กเกจ (รวม Online Order Link Free=4 / Pro=ไม่จำกัด) การตรวจสอบ MMK 7 วัน และสิทธิ์ Data Export/ลบข้อมูลตาม PDPA ภายใน 30 วัน',
      ],
    },
    reconsentBanner: {
      badge: 'อัปเดตนโยบาย',
      title: 'นโยบายและข้อกำหนดมีการปรับปรุงใหม่',
      description: 'เราได้เพิ่มความชัดเจนเรื่องการเก็บรักษาข้อมูล สิทธิ์การลบข้อมูล และการคืนเงิน โปรดตรวจสอบและยืนยันอีกครั้งเพื่อใช้งานต่อ',
      previousLabel: 'เวอร์ชันเดิมที่ยอมรับ',
      newLabel: 'เวอร์ชันล่าสุด',
    },
    guestOrderNotice: {
      footerPrefix: 'การส่งคำสั่งซื้อถือว่าคุณยอมรับ',
      termsLink: 'ข้อกำหนดการใช้งาน',
      andWord: 'และ',
      privacyLink: 'นโยบายความเป็นส่วนตัว',
      footerSuffix: 'ของ Table Tap',
      sheetTitle: 'ข้อกำหนดและความเป็นส่วนตัวสำหรับลูกค้า',
      sheetSubtitle: 'Table Tap QR Ordering · Simple Way Technology Company Limited',
      closeLabel: 'ปิด',
    },
    documents: {
      privacy: {
        id: 'privacy',
        title: 'นโยบายความเป็นส่วนตัว (Privacy Policy)',
        shortSummary: 'การปกป้องข้อมูลบัญชีเจ้าของร้าน รายการเมนู และข้อมูลคำสั่งซื้อของลูกค้า',
        effectiveLabel: 'Simple Way Technology Company Limited · Privacy Policy',
        clauses: [
          {
            heading: '1. ข้อมูลที่เราจัดเก็บ',
            body: 'เมื่อเจ้าของร้านเข้าสู่ระบบด้วย Google ระบบจะจัดเก็บชื่อและอีเมลเพื่อยืนยันตัวตนและจัดการสิทธิ์ร้านค้าเท่านั้น สำหรับลูกค้าที่สแกน QR บนโต๊ะไม่จำเป็นต้องสมัครบัญชี ระบบส่งเฉพาะหมายเลขโต๊ะ รายการอาหาร และหมายเหตุถึงห้องครัวของร้านนั้นๆ ส่วนคำสั่งซื้อเดลิเวอรีผ่าน Online Order Link จะเก็บชื่อ เบอร์โทรศัพท์ ที่อยู่จัดส่ง (หรือลิงก์ Google Maps) และหมายเหตุที่ลูกค้ากรอกไว้เพื่อใช้จัดส่งให้ลูกค้าเท่านั้น',
          },
          {
            heading: '2. วัตถุประสงค์และการไม่เปิดเผยข้อมูล',
            body: 'ข้อมูลเมนู ออเดอร์ ลิงก์สั่งออนไลน์ บันทึกค่าใช้จ่าย (Expenses) ข้อมูลวิเคราะห์ยอดขายและกำไร (Sales Analytics) ประวัติออเดอร์ที่จัดเก็บ และแชตช่วยเหลือใช้เพื่อการให้บริการและสนับสนุนการใช้งาน Table Tap เท่านั้น Simple Way Technology Company Limited จะไม่จำหน่าย ให้เช่า หรือเผยแพร่ข้อมูลแก่ผู้ลงโฆษณาภายนอก',
          },
          {
            heading: '3. กรรมสิทธิ์ การจัดเก็บอย่างปลอดภัย และสิทธิ์ในการลบข้อมูล',
            body: 'เจ้าของร้านเป็นเจ้าของข้อมูลร้าน เมนู ลิงก์สั่งออนไลน์ บันทึกค่าใช้จ่าย ประวัติออเดอร์ และข้อมูล Analytics ทั้งหมด การใช้ฟีเจอร์ Safe Archive ในหน้า Order History จะซ่อนบิลเก่าออกจากหน้า History โดยยังคงตัวเลขยอดขายใน Analytics ไว้ครบถ้วน 100% ส่วนการลบถาวร (Permanent Delete) จะลบข้อมูลที่เลือกออกจากทั้ง History และ Analytics นอกจากนี้สามารถลบร้านและข้อมูลย่อยทั้งหมดออกจากระบบได้ถาวรทุกเมื่อผ่าน Settings > My Restaurants',
          },
          {
            heading: '4. การเข้ารหัส การจัดเก็บในเบราว์เซอร์ และการแจ้งเตือน',
            body: 'การเชื่อมต่อทั้งหมดใช้การเข้ารหัส HTTPS และกฎความปลอดภัยระดับเซิร์ฟเวอร์ ส่วน localStorage ใช้บันทึกค่าภาษาของหน้าแรก ธีมสี ค่าเสียงแจ้งเตือน และใบเสร็จออเดอร์ชั่วคราวของลูกค้า การแจ้งเตือนผ่านเบราว์เซอร์/ระบบ (Push Notifications) จะทำงานเฉพาะเมื่อเจ้าของร้านอนุญาตสิทธิ์ด้วยตนเองเท่านั้น',
          },
          {
            heading: '5. สิทธิ์ในการขอรับข้อมูล การลบบัญชีถาวร และบัญชี Free ไม่เคลื่อนไหว 30 วัน (PDPA)',
            body: 'เจ้าของร้านสามารถขอส่งออกข้อมูลร้านค้า (Data Export) หรือขอลบบัญชีและข้อมูลทั้งหมดอย่างถาวรได้ทุกเมื่อผ่าน Support Chat ภายในแอป โดยคำขอที่ยืนยันตัวตนแล้วจะดำเนินการให้แล้วเสร็จภายใน 30 วัน นอกจากนี้ เฉพาะบัญชี Free Plan ที่ไม่มีการใช้งานหรือกิจกรรมใดๆ ติดต่อกัน 30 วันอาจถูกปิดและลบออกจากฐานข้อมูลอย่างถาวรหลังการตรวจสอบด้วยตนเองโดย Admin (บัญชี Pro และ Lifetime ที่ยังไม่หมดอายุจะไม่ถูกลบ) ข้อมูลที่ลบแล้วจะไม่สามารถกู้คืนได้ แต่สามารถใช้ Gmail เดิมเข้าสู่ระบบเพื่อเปิดบัญชีใหม่ได้ตลอดเวลา (บันทึกการยินยอมนโยบายที่แก้ไขไม่ได้จะถูกเก็บไว้เพื่อการตรวจสอบเท่านั้น)',
          },
          {
            heading: '6. ความเป็นส่วนตัวของสลิปการโอนเงิน (KBZPay & Wave Money)',
            body: 'รูปภาพสลิปโอนเงิน KBZPay (KPay) หรือ Wave Money (WavePay) ที่ส่งผ่าน Admin Support Chat จะมองเห็นได้เฉพาะเจ้าของร้านและผู้ดูแลระบบเท่านั้น เพื่อใช้ตรวจสอบการเปิดใช้งาน Pro Plan เท่านั้น จะไม่มีการเผยแพร่หรือจำหน่าย และสามารถขอจัดเก็บหรือลบหลังตรวจสอบเสร็จได้',
          },
        ],
      },
      terms: {
        id: 'terms',
        title: 'ข้อกำหนดการใช้งาน (Terms of Service)',
        shortSummary: 'สิทธิ์การใช้งานเชิงพาณิชย์ ความรับผิดชอบของร้านค้า และทรัพย์สินทางปัญญา',
        effectiveLabel: 'Simple Way Technology Company Limited · Terms of Service',
        clauses: [
          {
            heading: '1. สิทธิ์การใช้งานเชิงพาณิชย์',
            body: 'Simple Way Technology Company Limited มอบสิทธิ์การใช้งานระบบ Table Tap รวมถึงการบันทึกค่าใช้จ่าย (Expenses) Analytics ยอดขายแบบเรียลไทม์ และลิงก์สั่งออนไลน์ (Free: Today + สูงสุด 4 ลิงก์ หรือ Pro: 7D/30D/All-Time, CSV Export + ไม่จำกัดลิงก์) แก่เจ้าของร้านตามขอบเขตจำนวนร้าน โต๊ะ รายการอาหาร และฟีเจอร์ของแพ็กเกจที่ใช้งานอยู่ โดยอินเทอร์เฟซใช้ภาษาอังกฤษเป็นค่าเริ่มต้น และร้านค้าสามารถกรอกชื่อเมนูหรือหมายเหตุเป็นภาษาใดก็ได้',
          },
          {
            heading: '2. ความรับผิดชอบของผู้ประกอบการ',
            body: 'เจ้าของร้านรับผิดชอบความถูกต้องของรายการอาหาร ราคา ภาษีอากร มาตรฐานสุขอนามัย รวมถึงลิขสิทธิ์ภาพอาหารที่อัปโหลด และต้องดูแลความปลอดภัยของบัญชี Google ที่ใช้เข้าสู่ระบบ',
          },
          {
            heading: '3. การอัปเดตระบบและการระงับบัญชี',
            body: 'บริษัทมีสิทธิ์ปรับปรุงและอัปเดตระบบอย่างต่อเนื่อง และขอสงวนสิทธิ์ในการระงับหรือยกเลิกบัญชีหากพบการใช้งานที่ผิดกฎหมาย ฉ้อโกง หรือพยายามหลีกเลี่ยงข้อจำกัดของแพ็กเกจ รวมถึงบัญชี Free Plan ที่ไม่มีการใช้งานติดต่อกัน 30 วันซึ่งอาจถูกปิดและลบออกจากฐานข้อมูลถาวรหลังการตรวจสอบโดย Admin โดยเจ้าของยังสามารถใช้ Gmail เดิมเปิดบัญชีใหม่ได้ตลอดเวลา',
          },
          {
            heading: '4. ทรัพย์สินทางปัญญาและข้อจำกัดความรับผิด',
            body: 'ซอฟต์แวร์ ระบบงาน และเครื่องหมายการค้าทั้งหมดเป็นทรัพย์สินของ Simple Way Technology Company Limited ความรับผิดชอบสูงสุดต่อความเสียหายใดๆ จะไม่เกินยอดค่าบริการที่ชำระจริงในรอบบิลปัจจุบัน',
          },
          {
            heading: '5. ความเสถียรของระบบ รายงาน Analytics และความถูกต้องในการคิดเงิน',
            body: 'บริษัทดูแลระบบคลาวด์ให้พร้อมใช้งานอย่างเต็มความสามารถ แต่ไม่รับผิดชอบต่อปัญหาอินเทอร์เน็ตภายในร้าน ความขัดข้องของเครื่องพิมพ์ความร้อน หรือข้อจำกัดการแจ้งเตือนของเบราว์เซอร์/อุปกรณ์ รายงาน Sales Analytics รายวัน การคำนวณกำไรสุทธิจาก Expenses และไฟล์ส่งออก CSV จัดทำขึ้นเพื่อช่วยบริหารจัดการร้าน โดยเจ้าของร้านเป็นผู้ตรวจสอบความถูกต้องของยอดบิล ภาษี และเอกสารทางบัญชีด้วยตนเอง',
          },
        ],
      },
      billing: {
        id: 'billing',
        title: 'นโยบายการชำระเงินและการคืนเงิน (Billing & Refund Policy)',
        shortSummary: 'อัตราค่าบริการแบบเรียลไทม์ การเปิดใช้งาน การหมดอายุ และการขอคืนเงิน',
        effectiveLabel: 'Simple Way Technology Company Limited · Billing & Refund Policy',
        clauses: [
          {
            heading: '1. อัตราค่าบริการและโควตาแพ็กเกจ',
            body: 'ราคาแพ็กเกจแบบรายเดือน รายปี และตลอดชีพ (Lifetime) ในสกุลเงิน MMK รวมถึงโควตาจำนวนร้าน โต๊ะ เมนู ลิงก์สั่งออนไลน์ ภาพถ่าย และสิทธิ์ใช้งาน Multi-Day Analytics & CSV Export แสดงผลตรงตามค่าที่กำหนดล่าสุดในระบบ Admin Plan Settings',
          },
          {
            heading: '2. การเปิดใช้งานและการหมดอายุ',
            body: 'การอัปเกรดหรือต่ออายุ Pro Plan (รายเดือน / รายปี / ตลอดชีพ) ดำเนินการผ่าน Admin Support Chat ภายในแดชบอร์ด หากแพ็กเกจแบบมีกำหนดระยะเวลาหมดอายุ ข้อมูลร้าน เมนู ลิงก์สั่งออนไลน์ บันทึกค่าใช้จ่าย ประวัติออเดอร์ และข้อมูลยอดขาย Analytics เดิมจะไม่ถูกลบ โดยสิทธิ์การใช้งานจะกลับสู่โควตา Free Plan (ดู Analytics แบบเรียลไทม์เฉพาะวันนี้) และฟีเจอร์ 7D/30D/All-Time, CSV การสร้างลิงก์ใหม่เกินโควตา Free รวมถึงร้าน โต๊ะ หรือรายการอาหารที่เกินโควตาจะถูกพักการใช้งานชั่วคราวจนกว่าจะต่ออายุ',
          },
          {
            heading: '3. การยกเลิกและการคืนเงิน',
            body: 'ร้านค้าสามารถหยุดต่ออายุในรอบถัดไปได้ทุกเมื่อ หากเกิดข้อผิดพลาดทางเทคนิคของระบบจนไม่สามารถใช้งานได้ สามารถแจ้งตรวจสอบเพื่อขอคืนเงินภายใน 7 วันนับจากวันที่เปิดใช้งาน ส่วนกรณีเปลี่ยนใจหลังเปิดใช้งานแล้วจะไม่สามารถขอคืนเงินสำหรับรอบบิลปัจจุบันได้',
          },
          {
            heading: '4. บัญชี Free ไม่เคลื่อนไหว 30 วันและการคืนเงิน MMK',
            body: 'บัญชี Pro และ Lifetime ที่ยังใช้งานอยู่จะไม่ถูกลบจากการไม่มีการใช้งาน 30 วัน เฉพาะบัญชี Free Plan (รวมถึง Pro ที่หมดอายุและกลับสู่แพ็กเกจ Free) ที่ไม่มีการใช้งานติดต่อกัน 30 วันเท่านั้นที่อาจถูกปิดและลบออกจากฐานข้อมูลอย่างถาวรหลังการตรวจสอบด้วยตนเองโดย Admin และเจ้าของสามารถใช้ Gmail เดิมกลับมาเปิดบัญชีใหม่ได้ตลอดเวลา ค่าบริการที่เปิดใช้งานแล้วไม่สามารถขอคืนเงินบางส่วนได้ ยกเว้นกรณีระบบขัดข้องหรือเรียกเก็บเงินผิดพลาดที่แจ้งภายใน 7 วัน',
          },
          {
            heading: '5. ช่องทางการชำระเงินที่รองรับ (KBZPay & Wave Money)',
            body: 'ร้านค้าสามารถชำระค่าแพ็กเกจ Pro ได้อย่างสะดวกผ่าน KBZPay (KPay) และ Wave Money (WavePay) ทาง Admin Support Chat ภายในแดชบอร์ด โดยไม่ต้องใช้บัตรเครดิตระหว่างประเทศและไม่มีการหักเงินอัตโนมัติ',
          },
          {
            heading: '6. การตรวจสลิป การป้องกันมิจฉาชีพ และการโอนผิดบัญชี',
            body: 'หลังโอนเงิน กรุณาส่งสลิปที่แสดงยอดเงิน วันที่/เวลา และ Transaction ID ให้ชัดเจนใน Admin Support Chat เพื่อความปลอดภัย กรุณาโอนเข้าบัญชีทางการที่ยืนยันโดยแอดมินภายในแชทของแอปเท่านั้น ห้ามโอนให้บุคคลภายนอกทางโซเชียล บริษัทไม่รับผิดชอบกรณีผู้โอนกรอกหมายเลขปลายทางผิดเอง หากโอนซ้ำหรือโอนเกินมายังบัญชีทางการ จะดำเนินการคืนเงินหรือเพิ่มเครดิตให้ภายใน 7 วันเมื่อตรวจสอบหลักฐานครบถ้วน',
          },
        ],
      },
      acceptableUse: {
        id: 'acceptableUse',
        title: 'นโยบายการใช้งานที่เหมาะสมและการสนับสนุน (Acceptable Use)',
        shortSummary: 'ประเภทธุรกิจที่อนุญาต ข้อห้ามด้านการใช้งาน และช่องทางช่วยเหลือร้านค้า',
        effectiveLabel: 'Simple Way Technology Company Limited · Acceptable Use & Support',
        clauses: [
          {
            heading: '1. ธุรกิจที่รองรับ',
            body: 'Table Tap ออกแบบมาสำหรับร้านอาหาร คาเฟ่ ร้านน้ำชา เบเกอรี่ บาร์ และศูนย์อาหารที่ให้บริการสั่งอาหารผ่าน QR ในร้านหรือ Online Order Link แบบถูกกฎหมาย',
          },
          {
            heading: '2. พฤติกรรมต้องห้าม',
            body: 'ห้ามจำหน่ายสินค้าผิดกฎหมาย อัปโหลดสื่อที่ไม่เหมาะสม นำเบอร์โทรหรือที่อยู่จัดส่งของลูกค้าจาก Online Order Link ไปใช้ในทางที่ผิดหรือส่งสแปม ส่งสลิปปลอมหรือดัดแปลงสลิป KBZPay/Wave Money ใช้บอตดูดข้อมูล สร้างออเดอร์สแปม หรือพยายามเข้าถึงข้อมูลของร้านค้าอื่นโดยไม่ได้รับอนุญาต การส่งสลิปปลอมจะถูกระงับหรือยกเลิกบัญชีทันที',
          },
          {
            heading: '3. การสนับสนุนลูกค้าธุรกิจและเวลาตรวจสอบการชำระเงิน',
            body: 'เจ้าของร้านที่เข้าสู่ระบบแล้วสามารถติดต่อทีม Admin ผ่าน Live Support Chat ในแดชบอร์ดเพื่อขอคำแนะนำการตั้งค่า ตรวจสอบการโอนเงิน KBZPay/Wave Money และแก้ไขปัญหาทางเทคนิคตามเวลาให้บริการที่ระบุ',
          },
        ],
      },
    },
  },
};

export const LANDING_COPY: Record<LandingLang, LandingCopy> = {
  my: {
    langCode: 'my',
    htmlLang: 'my',
    ogLocale: 'my_MM',
    nativeName: 'မြန်မာ',
    seo: {
      title: 'Table Tap — ဒစ်ဂျစ်တယ် မီနူးနှင့် စားပွဲတင် QR အော်ဒါစနစ် | Simple Way Technology',
      description:
        'Simple Way Technology Company Limited မှ ဝန်ဆောင်မှုပေးသော Table Tap သည် စားသုံးသူများ အကောင့်မလိုဘဲ QR စကင်န်ဖတ်၍ မှာယူနိုင်ပြီး Live ရောင်းအား Analytics နှင့် 80mm ဘောက်ချာပရင့်ပါဝင်သော စီးပွားဖြစ် ဒစ်ဂျစ်တယ် မီနူးစနစ် ဖြစ်ပါသည်။',
    },
    nav: {
      capabilities: 'အဓိကလုပ်ဆောင်ချက်များ',
      workflow: 'အသုံးပြုပုံ',
      pricing: 'စျေးနှုန်း',
      about: 'ကုမ္ပဏီနှင့် မူဝါဒများ',
      signIn: 'Google ဖြင့် ဝင်ရန်',
      signingIn: 'ဝင်ရောက်နေပါသည်...',
    },
    hero: {
      eyebrow: 'Table Tap POS — သင့်ဆိုင်အတွက် Smart Upgrade',
      headlinePart1: 'ဆိုင်ကို ပြောင်းလဲဖို့မလိုပါဘူး၊',
      headlinePart2: 'စွမ်းဆောင်ရည်ကိုပဲ မြှင့်တင်လိုက်ပါ',
      subheadline:
        'ဝန်ထမ်းတွေကို အစားထိုးဖို့မဟုတ်ပါဘူး — ဝန်ထမ်းတွေရဲ့ အလုပ်ကို ပိုလွယ်ကူစေပြီး လစ်ဟာမှုတွေကို ဖြည့်ဆည်းပေးဖို့ပါ။ လက်ရှိလုပ်နေကျ ပုံစံအတိုင်း စားပွဲအနည်းငယ်မှာ အရင်စမ်းသုံးနိုင်ပြီး Customer ပိုအဆင်ပြေ၊ ဝန်ထမ်းအလုပ်ပိုတွင်၊ ဆိုင်ရှင် ပိုမိုစီမံနိုင်စေပါတယ်။',
      primaryCta: 'စားပွဲအနည်းငယ်ဖြင့် အခမဲ့စမ်းမည်',
      quickValues: [
        'လက်ရှိစနစ်ကို ချက်ချင်းမပြောင်းရ',
        'စားပွဲ ၄ ခုထိ အခမဲ့ စမ်းသုံးနိုင်',
        'App ဒေါင်းစရာမလို (Zero-Login)',
      ],
      secondaryNote: 'Simple Way Technology Company Limited မှ စီးပွားဖြစ် ဝန်ဆောင်မှုပေးသည်',
      imageAlt: 'Table Tap စားပွဲတင် QR မီနူးနှင့် အစားအသောက်ပွဲတော်ပြင်ဆင်ထားပုံ',
      summaryStrip: [
        {
          value: 'PWA',
          label: 'ဖုန်းနှင့် ကွန်ပျူတာတွင် App လို ထည့်သုံးနိုင်',
          detail: 'Android, iOS နှင့် Desktop Home Screen တွင် တိုက်ရိုက် Install လုပ်နိုင်သည်',
        },
        {
          value: '80mm',
          label: 'Wi-Fi / LAN ဘောက်ချာပရင့်',
          detail: 'Order History မှ 58mm / 80mm Thermal Printer ဖြင့် ထုတ်နိုင်သည်',
        },
        {
          value: 'QR',
          label: 'ပရင့်ထုတ်ရန် အသင့်ကတ်များ',
          detail: 'စားပွဲနံပါတ်အလိုက် QR ကတ်များ အလိုအလျောက် ထုတ်ပေးသည်',
        },
        {
          value: '0 Ks',
          label: 'ဘဏ်ကတ်မလို Free Plan',
          detail: 'အခမဲ့ စတင်နိုင်ပြီး လိုအပ်မှ Monthly / Yearly / Lifetime သို့ မြှင့်နိုင်သည်',
        },
      ],
    },
    smartUpgrade: {
      sectionLabel: 'Smart Upgrade · အစားထိုးခြင်း မဟုတ်ပါ',
      heading: 'ဝန်ထမ်းတွေကို အစားထိုးဖို့မဟုတ်ပါဘူး။ ဝန်ထမ်းတွေရဲ့ လစ်ဟာမှုကို ဖြည့်ဆည်းပေးဖို့ပါ။',
      subheading:
        'ဆိုင်အများစုမှာ စနစ်အသစ်ပြောင်းဖို့ စိုးရိမ်ကြတာ သဘာဝပါ။ Table Tap က လက်ရှိဆိုင်လည်ပတ်ပုံကို မပျက်စေဘဲ အရေးကြီးဆုံး အပိုင်းတွေကိုသာ ချောမွေ့အောင် ကူညီပေးပါတယ်။',
      roleWins: [
        {
          num: '01',
          role: 'Customer တွေ',
          outcome: 'ပိုအဆင်ပြေမယ်',
          detail: 'စောင့်စရာမလိုဘဲ QR ဖတ်ရုံနဲ့ မီနူးကြည့်၊ စိတ်ကြိုက်မှာယူ၊ ဝန်ထမ်းခေါ်နိုင်တယ်။',
        },
        {
          num: '02',
          role: 'ဝန်ထမ်းတွေ',
          outcome: 'အလုပ်ပိုတွင်မယ်',
          detail: 'လူကျချိန် Order လိုက်ကောက်ရတာ လျော့ပြီး အမှားနည်းလို့ စိတ်ဖိစီးမှု သက်သာတယ်။',
        },
        {
          num: '03',
          role: 'ဆိုင်ရှင်တွေ',
          outcome: 'ပိုမိုစီမံနိုင်မယ်',
          detail: 'အော်ဒါ၊ မီးဖိုချောင်နဲ့ နေ့စဉ်ရောင်းအားကို တစ်နေရာတည်းက ရှင်းလင်းစွာ သိနိုင်တယ်။',
        },
      ],
      positioningOldLabel: 'အရင်အမြင် (စိုးရိမ်စရာ)',
      positioningOldText: 'POS System အသစ်တစ်ခုလုံး ပြောင်းသုံးပြီး လက်ရှိပုံစံကို စွန့်လွှတ်ရမယ်။',
      positioningNewLabel: 'Table Tap Smart Upgrade',
      positioningNewText: 'လက်ရှိဆိုင်ကို မပြောင်းလဲဘဲ ပိုမိုစနစ်ကျအောင် အဆင့်မြှင့်တင်လိုက်ပါ။',
      matrixHeading: 'လက်ရှိပြဿနာတွေကို ချက်ချင်း ဖြေရှင်းပေးပုံ',
      matrixProblemCol: 'လက်ရှိပြဿနာ',
      matrixSolutionCol: 'Table Tap ရဲ့ ဖြေရှင်းချက်',
      matrixRows: [
        {
          problem: 'ဝန်ထမ်းမအားလို့ Order ယူမပေးနိုင်',
          solution: 'Customer ကိုယ်တိုင် QR မှာယူနိုင်',
          detail: 'လူကျချိန်မှာတောင် စားပွဲတိုင်း ချက်ချင်း မှာယူနိုင်လို့ အော်ဒါလွတ်မသွားပါဘူး။',
        },
        {
          problem: 'Order မှားယွင်းခြင်း',
          solution: 'Digital Order',
          detail: 'လက်ရေးမရှင်းတာ၊ ပါးစပ်ပြောလွဲတာမျိုး မရှိတော့ဘဲ စာရင်းအတိအကျ ရောက်ပါတယ်။',
        },
        {
          problem: 'မီးဖိုချောင်နဲ့ ဆက်သွယ်မှုလွဲခြင်း',
          solution: 'Kitchen Order Management',
          detail: 'Pending → Preparing → Ready အဆင့်တိုင်းကို အချိန်နဲ့တစ်ပြေးညီ မြင်ရပါတယ်။',
        },
        {
          problem: 'Customer က ဝန်ထမ်းခေါ်ရခက်ခြင်း',
          solution: 'Call Staff',
          detail: 'ရေထပ်ယူ၊ ဘေလ်ရှင်း၊ အကူအညီလိုတာကို ဖုန်းတစ်ချက်နှိပ်ရုံနဲ့ အသိပေးနိုင်တယ်။',
        },
        {
          problem: 'ဆိုင်ရှင် ရောင်းအားမသိခြင်း',
          solution: 'Sales Report',
          detail: 'နေ့စဉ်/အပတ်စဉ် ရောင်းအားနဲ့ ရောင်းအကောင်းဆုံး ဟင်းပွဲတွေကို ရှင်းရှင်းမြင်ရတယ်။',
        },
      ],
      fearsHeading: 'ဆိုင်ရှင်တွေ အမေးများတဲ့ စိုးရိမ်ချက် ၅ ခု',
      fearsSubheading: 'စနစ်အသစ် မစမ်းမီ သင့်စိတ်ထဲရှိနိုင်တဲ့ မေးခွန်းတွေကို ပွင့်ပွင့်လင်းလင်း ဖြေပေးထားပါတယ်။',
      fears: [
        {
          question: 'ဝန်ထမ်းတွေ သုံးတတ်ပါ့မလား။',
          answer:
            'သုံးရတာ အရမ်းလွယ်ပါတယ်။ အော်ဒါအသစ်ဝင်တာကို ကြည့်ပြီး Preparing / Ready / Served ခလုတ်နှိပ်ရုံပဲမို့ စာရင်းဇယားရှုပ်ထွေးမှု မရှိပါဘူး။ မိနစ်အနည်းငယ်အတွင်း ဝန်ထမ်းတိုင်း ကျွမ်းကျင်သွားပါမယ်။',
        },
        {
          question: 'လက်ရှိအလုပ်လုပ်နေတဲ့ပုံစံ ပျက်သွားမလား။',
          answer:
            'လုံးဝမပျက်ပါဘူး။ လက်ရှိလက်ခံနေကျ ပါးစပ်ပြောအော်ဒါ၊ ကောင်တာအော်ဒါတွေကို ဆက်သုံးထားနိုင်ပြီး Table Tap ကို လူကျချိန်နဲ့ လစ်ဟာမှုရှိတဲ့ စားပွဲတွေမှာ အားဖြည့်ကူညီပေးတဲ့ စနစ်အဖြစ် တွဲသုံးနိုင်ပါတယ်။',
        },
        {
          question: 'ဆိုင်မှာ အလုပ်ပိုရှုပ်သွားမလား။',
          answer:
            'အလုပ်ပိုရှုပ်မယ့်အစား ပိုသက်သာသွားပါတယ်။ စာရွက်လိုက်ရေးတာ၊ မီးဖိုချောင်ကို အော်ပြောရတာ၊ အော်ဒါမှားလို့ ပြန်လုပ်ရတာတွေ လျော့သွားတဲ့အတွက် ဆိုင်အတွင်း ပိုတိတ်ဆိတ်ပြီး စနစ်ကျလာပါမယ်။',
        },
        {
          question: 'ငွေကုန်ပြီး အကျိုးမရှိဖြစ်မလား။',
          answer:
            'ဘဏ်ကတ်မလိုဘဲ Free Plan နဲ့ ၀ ကျပ်ကနေ အရင်စမ်းသုံးနိုင်ပါတယ်။ ဆိုင်မှာ တကယ်အလုပ်တွင်ပြီး အကျိုးရှိတာ သေချာမှသာ Pro Plan ကို KBZPay / Wave Money ဖြင့် အဆင့်မြှင့်နိုင်လို့ ဆုံးရှုံးနိုင်ခြေ လုံးဝမရှိပါဘူး။',
        },
        {
          question: 'Customer တွေ လက်ခံပါ့မလား။',
          answer:
            'App ဒေါင်းစရာမလို၊ အကောင့်ဖွင့်စရာမလိုဘဲ ကင်မရာနဲ့ QR ဖတ်လိုက်တာနဲ့ ဓာတ်ပုံပါတဲ့ မီနူးတန်းပေါ်လာတာမို့ လူတိုင်း လွယ်လွယ်ကူကူ သုံးနိုင်ပါတယ်။ မဖတ်ချင်တဲ့ ဧည့်သည်တွေအတွက်လည်း ဝန်ထမ်းက ပုံမှန်အတိုင်း ကူညီမှာပေးနိုင်ပါတယ်။',
        },
      ],
      zeroRiskEyebrow: 'ဆုံးရှုံးနိုင်ခြေ သုညနီးပါး',
      zeroRiskHeading: 'တစ်ဆိုင်လုံး ချက်ချင်းမပြောင်းဘဲ စားပွဲအနည်းငယ်မှာ အရင်စမ်းပါ',
      zeroRiskBody:
        'လက်ရှိစနစ်ကို စွန့်လွှတ်စရာ မလိုပါဘူး။ စားပွဲ ၂ ခုကနေ ၄ ခုမှာပဲ QR ကတ်တင်ပြီး အလုပ်ဖြစ်မဖြစ် ကိုယ်တိုင် မြင်တွေ့စမ်းသပ်လိုက်ပါ။',
      zeroRiskSteps: [
        { num: '01', text: 'လက်ရှိဆိုင်လည်ပတ်ပုံကို ပုံမှန်အတိုင်း ဆက်ထားပါ' },
        { num: '02', text: 'စားပွဲ ၂ ခုမှ ၄ ခုမှာ Free Plan QR ကတ်တင်ပြီး စမ်းသုံးပါ' },
        { num: '03', text: 'ဝန်ထမ်းနဲ့ ဧည့်သည် အဆင်ပြေမှ တစ်ဆိုင်လုံး တိုးချဲ့ပါ' },
      ],
      zeroRiskCta: 'Free Plan ဖြင့် စမ်းသုံးကြည့်မည်',
      zeroRiskNote: 'ဘဏ်ကတ်မလို · အချိန်မရွေး ရပ်နားနိုင် · Auto-Debit မရှိ',
    },
    capabilities: {
      sectionLabel: 'စနစ်၏ စွမ်းဆောင်ရည်များ',
      heading: 'ဆိုင်လည်ပတ်မှု မြန်ဆန်ချောမွေ့စေရန် အခြေခံမှ တည်ဆောက်ထားသည်',
      lead: 'ရှုပ်ထွေးသော စက်ပစ္စည်းများ မလိုအပ်ဘဲ ဖုန်း သို့မဟုတ် တက်ဘလက် တစ်လုံးရှိရုံဖြင့် ဆိုင်တစ်ဆိုင်လုံးကို စီမံခန့်ခွဲနိုင်ပါသည်။',
      items: [
        {
          num: '01',
          title: 'အကောင့်မလိုသော QR စားပွဲမီနူး',
          description:
            'စားသုံးသူများသည် စားပွဲပေါ်ရှိ QR ကုဒ်ကို စကင်န်ဖတ်လိုက်ရုံဖြင့် အစားအသောက်ဓာတ်ပုံများ၊ ဈေးနှုန်းနှင့် မှတ်ချက်များကို ကြည့်ရှုပြီး ချက်ချင်းမှာယူနိုင်ပါသည်။',
          meta: 'အမျိုးအစားခွဲခြင်း · ရှာဖွေခြင်း · ဟင်းပွဲမှတ်ချက်ထည့်သွင်းခြင်း',
        },
        {
          num: '02',
          title: 'အချိန်နှင့်တပြေးညီ မီးဖိုချောင်နှင့် Order History',
          description:
            'အော်ဒါအသစ်ဝင်လာသည်နှင့် အသံဖြင့် အချက်ပေးပြီး Pending မှ Paid အထိ ချိတ်ဆက်ပြသပေးပါသည်။ Order History တွင် ရက်စွဲ/အခြေအနေဖြင့် ရှာဖွေနိုင်ပြီး Analytics မပျက်ဘဲ Safe Archive ဖြင့် ရှင်းလင်းထားနိုင်ပါသည်။',
          meta: 'အသံအချက်ပေးစနစ် · 80mm ဘောက်ချာ · Safe Archive History',
        },
        {
          num: '03',
          title: 'ဝန်ဆောင်မှုခေါ်ဆိုခလုတ်နှင့် QR ကတ် ပရင့်ထုတ်ခြင်း',
          description:
            'စားပွဲထိုးခေါ်ရန်၊ ဘေလ်ရှင်းရန်၊ ရေ/တစ်ရှူးတောင်းရန် ဧည့်သည်ဘက်မှ နှိပ်နိုင်သလို ဆိုင်ရှင်ဘက်မှလည်း စားပွဲ QR ကတ်များကို တစ်ခါတည်း ပရင့်ထုတ်နိုင်ပါသည်။',
          meta: 'ဝန်ဆောင်မှုတောင်းဆိုမှုများ · A4/ကတ် ပရင့်အဆင်သင့်',
        },
        {
          num: '04',
          title: 'ရောင်းအား Analytics၊ ဆိုင်ခွဲများနှင့် ဓာတ်ပုံပြခန်း',
          description:
            'နေ့စဉ်ဝင်ငွေ၊ လူကြိုက်အများဆုံး ဟင်းပွဲများနှင့် ရောင်းအားကောင်းချိန်များကို Analytics (Today, 7D, 30D, All-Time + CSV Export) ဖြင့် စစ်ဆေးနိုင်ပြီး Google အကောင့်တစ်ခုတည်းဖြင့် ဆိုင်ခွဲများစွာ စီမံနိုင်ပါသည်။',
          meta: 'Live Analytics & CSV · ဆိုင်ခွဲစီမံခန့်ခွဲမှု · ကိုယ်ပိုင်မီနူးပြခန်း',
        },
      ],
    },
    workflow: {
      sectionLabel: 'စတင်အသုံးပြုပုံ ၃ ဆင့်',
      heading: 'မိနစ်ပိုင်းအတွင်း သင့်ဆိုင်ကို အွန်လိုင်း QR မီနူးအဖြစ် ဖွင့်လှစ်ပါ',
      steps: [
        {
          stepNum: '1',
          title: 'Google အကောင့်ဖြင့် ဝင်ရောက်ပါ',
          description: 'စကားဝှက်အသစ် မှတ်စရာမလိုဘဲ Google ဖြင့် ဝင်ရောက်ကာ ဆိုင်အမည်နှင့် ငွေကြေးစနစ်ကို သတ်မှတ်ပါ။',
        },
        {
          stepNum: '2',
          title: 'မီနူးထည့်ပြီး QR ကတ် ပရင့်ထုတ်ပါ',
          description: 'ဟင်းပွဲများနှင့် စားပွဲနံပါတ်များကို ထည့်သွင်းပြီး စားပွဲတင် QR ကတ်များကို တစ်ခါတည်း ထုတ်ယူပါ။',
        },
        {
          stepNum: '3',
          title: 'အော်ဒါများကို တိုက်ရိုက်လက်ခံပါ',
          description: 'ဧည့်သည်များ စကင်န်ဖတ်မှာယူသည်နှင့် မီးဖိုချောင်စာမျက်နှာတွင် ချက်ချင်းမြင်တွေ့ စီမံနိုင်ပါပြီ။',
        },
      ],
    },
    customerExperience: {
      badge: 'စားသုံးသူများအတွက် အကောင်းဆုံးအတွေ့အကြုံ',
      headline: 'စားသုံးသူတိုင်း သဘောကျမယ့် စောင့်စရာမလိုတဲ့ မှာယူမှုပုံစံ',
      subheadline:
        'App ဒေါင်းစရာမလို၊ ဝိတ်တာအော်ခေါ်စရာမလို၊ အော်ဒါမှားမှာမပူရဘဲ QR ဖတ်ရုံနဲ့ စက္ကန့်ပိုင်းအတွင်း စိတ်ကြိုက်မှာယူနိုင်ပါပြီ။',
      mobileTabOld: 'အရင်ပုံစံ',
      mobileTabNew: 'Table Tap နဲ့ဆိုရင်',
      oldTitle: 'အရင်လို ကြုံနေကျ အခက်အခဲများ',
      oldItems: [
        'လူကျချိန် ဝိတ်တာခေါ်မရလို့ အကြာကြီးစောင့်ရခြင်း',
        'ဆူညံနေလို့ အော်ဒါမှားတာ၊ အစပ်လျှော့/အချိုပေါ့ မေ့ကျန်ခြင်း',
        'သူငယ်ချင်းဝိုင်းမှာ Menu စာအုပ်တစ်အုပ်တည်း လုကြည့်နေရခြင်း',
        'မှာထားတဲ့ဟင်းပွဲ ချက်နေပြီလား၊ မေ့သွားပြီလား မသိရခြင်း',
      ],
      newTitle: 'Table Tap နဲ့ဆိုရင်',
      newItems: [
        'QR ဖတ်ပြီး စက္ကန့်ပိုင်းအတွင်း မှာနိုင်သလို ရေ၊ ဘေလ်၊ ဝန်ထမ်းကို တစ်ချက်နှိပ်ခေါ်နိုင်ခြင်း',
        'ကိုယ်တိုင်ရွေးချယ်မှာရလို့ အထူးမှာကြားချက်တွေ မီးဖိုချောင်ဆီ တိတိကျကျရောက်ခြင်း',
        'ဝိုင်းထဲက လူတိုင်း ကိုယ့်ဖုန်းနဲ့ကိုယ် တစ်ပြိုင်တည်း အေးဆေးကြည့်မှာနိုင်ခြင်း',
        'ဟင်းပွဲအခြေအနေကို Pending မှ Served အထိ Real-time ကြည့်နိုင်ခြင်း',
      ],
      benefits: [
        {
          id: 'zeroLogin',
          title: 'App ဒေါင်းစရာမလို၊ အကောင့်ဖွင့်စရာမလို',
          description:
            'ဖုန်းကင်မရာနဲ့ QR ဖတ်လိုက်တာနဲ့ Browser ကနေ ချက်ချင်းမှာနိုင်လို့ လူတိုင်းအတွက် လွယ်ကူမြန်ဆန်ပါတယ်။',
        },
        {
          id: 'stressFree',
          title: 'စိတ်အေးလက်အေး ရွေးချယ်မှာယူနိုင်မှု',
          description:
            'ဝိတ်တာ ဘေးမှာရပ်စောင့်နေလို့ အလျင်စလိုမှာရတာမျိုး မရှိဘဲ Search bar ကနေ အေးဆေးရှာမှာနိုင်ပါတယ်။',
        },
        {
          id: 'liveStatus',
          title: 'အော်ဒါအခြေအနေ Real-Time ကြည့်နိုင်မှု',
          description:
            'ကိုယ့်ဟင်းပွဲ ချက်နေပြီလား၊ လာချခါနီးပြီလား ဖုန်းထဲကနေ တိုက်ရိုက်မြင်နေရလို့ စောင့်ရတာ စိတ်မပူရတော့ပါဘူး။',
        },
        {
          id: 'oneTapService',
          title: 'ခလုတ်တစ်ချက်နှိပ်ပြီး ဝန်ဆောင်မှုခေါ်ယူနိုင်မှု',
          description:
            'ရေထပ်လိုတာ၊ ဘေလ်ရှင်းချင်တာတွေအတွက် အော်ခေါ်နေစရာမလိုဘဲ တစ်ချက်နှိပ်ရုံနဲ့ ဝန်ထမ်းဆီ ချက်ချင်းရောက်ပါတယ်။',
        },
        {
          id: 'accuracy',
          title: 'အော်ဒါတိကျပြီး စိတ်ကြိုက်ပြင်ဆင်နိုင်မှု',
          description:
            'အစပ်လျှော့၊ အချိုပေါ့ စတဲ့ အထူးမှာကြားချက်တွေကို ကိုယ်တိုင်ထည့်မှာနိုင်လို့ မှားယွင်းမှု မရှိတော့ပါဘူး။',
        },
        {
          id: 'billClarity',
          title: 'ဈေးနှုန်းရှင်းလင်းပြီး ဘေလ်အမြန်ရှင်းနိုင်မှု',
          description:
            'ကိုယ်မှာထားတဲ့ စာရင်းနဲ့ ကျသင့်ငွေကို ဖုန်းထဲမှာ အချိန်မရွေး စစ်ဆေးနိုင်ပြီး ဘေလ်ရှင်းချိန် မကြာတော့ပါဘူး။',
        },
      ],
      statusSteps: ['Pending', 'Preparing', 'Ready', 'Served'],
      serviceChips: ['Water', 'Bill', 'Staff'],
    },
    ownerProfit: {
      badge: 'ဆိုင်ရှင်များအတွက် အမြတ်ပိုမိုရရှိစေမယ့် စနစ်',
      headline: 'ဝိတ်တာလိုအပ်ချက်ကို လျှော့ချပြီး ဆိုင်အတွက် အသားတင်အမြတ် ပိုမိုကျန်ရှိစေပါ',
      subheadline:
        'အော်ဒါလိုက်ကောက်ဖို့ ဝန်ထမ်းအပိုခန့်စရာမလိုတော့ဘဲ ရှိပြီးသားဝန်ထမ်းအင်အားနဲ့ စားပွဲပိုများများကို မြန်မြန်ဆန်ဆန် ဝန်ဆောင်မှုပေးနိုင်လို့ လစာစရိတ်သက်သာပြီး အမြတ်ပိုကျန်စေပါတယ်။',
      highlights: [
        {
          num: '01',
          title: 'ဝိတ်တာအရေအတွက် လျှော့ချနိုင်မှု',
          description:
            'စားပွဲတိုင်းမှာ စာအုပ်ကိုင်ပြီး အော်ဒါလိုက်ကောက်မယ့် ဝန်ထမ်းအပို မလိုတော့ပါဘူး။ ရှိပြီးသားဝန်ထမ်းတွေက ဟင်းပွဲချပေးဖို့နဲ့ ဧည့်ခံဖို့ပဲ အာရုံစိုက်နိုင်ပါတယ်။',
        },
        {
          num: '02',
          title: 'လစာနဲ့ စားစရိတ် တိုက်ရိုက်သက်သာမှု',
          description:
            'ဝိတ်တာ ၁ ဦးကနေ ၂ ဦးစာ လစာနဲ့ နေထိုင်စားသောက်စရိတ် သက်သာသွားတာဟာ ဆိုင်ရှင်ရဲ့ အိတ်ကပ်ထဲ တိုက်ရိုက်အမြတ်ပိုကျန်လာတာပါပဲ။',
        },
        {
          num: '03',
          title: 'အော်ဒါမလွတ်ဘဲ ရောင်းအား၊ Expense နှင့် အသားတင်အမြတ် စောင့်ကြည့်နိုင်မှု',
          description:
            'လူကျချိန် စားပွဲအဝင်အထွက် မြန်ဆန်ပြီး Online Order Link များမှပါ Delivery အော်ဒါလက်ခံနိုင်သလို နေ့စဉ်ဝင်ငွေ၊ အသုံးစရိတ် (Expenses) နှင့် အသားတင်အမြတ်ကို Analytics မှ တိုက်ရိုက်စစ်ဆေးနိုင်ပါသည်။',
        },
        {
          num: '04',
          title: 'ဝန်ထမ်းရှားပါးမှုဒဏ် ခံနိုင်ရည်ရှိမှု',
          description:
            'ဝန်ထမ်းရုတ်တရက် ခွင့်ယူတာ၊ အလုပ်ထွက်သွားတာမျိုး ကြုံရတဲ့နေ့တွေမှာတောင် ဆိုင်လည်ပတ်မှု မပျက်ဘဲ ပုံမှန်အတိုင်း ရောင်းချနိုင်ပါတယ်။',
        },
      ],
      calculatorTitle: 'သင့်ဆိုင်အတွက် အမြတ်ပိုကျန်နိုင်မည့် ပမာဏ တွက်ကြည့်ပါ',
      waitersLabel: 'လျှော့ချနိုင်မည့် ဝိတ်တာအရေအတွက်',
      waitersUnit: 'ဦး',
      costPerStaffLabel: 'ဝန်ထမ်း ၁ ဦးစာ လစဉ်ကုန်ကျစရိတ် (လစာ + စားစရိတ်)',
      monthlySavingsLabel: 'လစဉ် အမြတ်ပိုကျန်နိုင်ငွေ',
      yearlySavingsLabel: 'တစ်နှစ်စာ စုစုပေါင်း သက်သာငွေ',
      perMonthSuffix: '/ လ',
      perYearSuffix: '/ နှစ်',
      microNote:
        'Table Tap အသုံးပြုခက ဝန်ထမ်းတစ်ယောက်ရဲ့ လစာထက် အဆများစွာ သက်သာတာကြောင့် သုံးလိုက်တာနဲ့ တန်းပြီး အမြတ်ကျန်ပါတယ်။',
      ctaButton: 'အခမဲ့ စတင်စမ်းသပ်ပြီး ကုန်ကျစရိတ် လျှော့ချမည်',
    },
    pricing: {
      sectionLabel: 'ရှင်းလင်းပြီး တန်ဖိုးအရှိဆုံး ဈေးနှုန်းများ',
      heading: 'ဝန်ထမ်းတစ်ယောက် လစာထက် အဆများစွာ သက်သာတဲ့ ရင်းနှီးမြှုပ်နှံမှု',
      lead: 'Free Plan နဲ့ အခမဲ့ စတင်စမ်းသပ်နိုင်ပြီး Pro Plan ကို အဆင့်မြှင့်ရင်တောင် ဝန်ထမ်းစရိတ်ထက် အဆများစွာ သက်သာလို့ ဆိုင်အတွက် အမြတ်ပိုကျန်စေပါတယ်။',
      cycleMonthly: 'လစဉ် (Monthly)',
      cycleYearly: 'နှစ်စဉ် (Yearly)',
      cycleLifetime: 'တစ်သက်တာ (Lifetime)',
      mostPopularBadge: 'ဆိုင်ရှင်အများစု ရွေးချယ်မှု',
      valueAnchor: {
        oldLabel: 'ဝိတ်တာအပို ၁ ဦး ခန့်ထားပါက',
        oldPrice: '၂၅၀,၀၀၀ – ၄၀၀,၀၀၀+ MMK / လ',
        oldNote: 'လစာ + စားစရိတ် + လူကျချိန် အော်ဒါမှားနိုင်ခြေ',
        vsLabel: 'VS',
        proLabel: 'Table Tap Pro Plan',
        proHighlight: 'ဝန်ထမ်း ၁ ဦးစရိတ်ထက် ၈၀%+ သက်သာ',
        proNote: 'စားပွဲတိုင်းမှာ ၂၄ နာရီ မပင်ပန်းဘဲ တိကျစွာ အော်ဒါလက်ခံပေးနိုင်',
      },
      freeName: 'Free Plan (အခမဲ့)',
      freeTagline: 'ဆိုင်မှာ စတင်စမ်းသပ်အသုံးပြုကြည့်ဖို့ အသင့်တော်ဆုံး',
      proName: 'Pro Plan',
      proTagline: 'စားပွဲနှင့် မီနူးအကန့်အသတ်မရှိ လိုအပ်သော ဆိုင်များအတွက်',
      freeCta: 'အခမဲ့ စတင်ရန်',
      proCta: 'Pro ဖြင့် စတင်ရန်',
      freeValue: 'အခမဲ့',
      perMonth: '/ လ',
      perYear: '/ နှစ်',
      oneTimeLabel: 'တစ်ကြိမ်တည်း',
      formatDailyCost: (dailyFormatted) =>
        `တစ်ရက်လျှင် ~${dailyFormatted} MMK သာ (လက်ဖက်ရည်တစ်ခွက်ဖိုးခန့်)`,
      lifetimeZeroFeeNote: 'တစ်ကြိမ်သာ ပေးသွင်းပြီး လစဉ်ကြေး လုံးဝပေးစရာမလို',
      unlimited: 'အကန့်အသတ်မရှိ',
      formatYearly: (yearlyFormatted) => `နှစ်စဉ်ပေးချေပါက ${yearlyFormatted} / နှစ်`,
      formatLifetime: (lifetimeFormatted) => `တစ်သက်တာ (Lifetime) ${lifetimeFormatted} · တစ်ကြိမ်တည်း`,
      formatShops: (count) =>
        count < 0 ? 'ဆိုင်ခွဲအရေအတွက် အကန့်အသတ်မရှိ' : `ဆိုင် ${count} ဆိုင်အထိ ဖွင့်လှစ်စီမံခွင့်`,
      formatTables: (count) =>
        count < 0 ? 'စားပွဲအရေအတွက် အကန့်အသတ်မရှိ QR ထုတ်နိုင်မှု' : `တစ်ဆိုင်လျှင် စားပွဲ ${count} ဝိုင်းအထိ QR ထုတ်နိုင်မှု`,
      formatDishes: (count) =>
        count < 0 ? 'ဟင်းပွဲအရေအတွက် အကန့်အသတ်မရှိ' : `တစ်ဆိုင်လျှင် ဟင်းပွဲ ${count} မျိုးအထိ`,
      formatOrderLinks: (count) =>
        count < 0
          ? 'အွန်လိုင်းအော်ဒါ Link အကန့်အသတ်မရှိ ဖန်တီးနိုင်မှု'
          : `တစ်ဆိုင်လျှင် အွန်လိုင်းအော်ဒါ Link ${count} ခုအထိ ဖန်တီးနိုင်မှု`,
      formatGallery: (count, allowed) =>
        !allowed
          ? 'အခြေခံ မီနူးဓာတ်ပုံများသာ အသုံးပြုနိုင်မှု'
          : count < 0
            ? 'ကိုယ်ပိုင်မီနူးဓာတ်ပုံ အကန့်အသတ်မရှိ တင်နိုင်မှု'
            : `ကိုယ်ပိုင်မီနူးဓာတ်ပုံ ${count} ပုံအထိ တင်နိုင်မှု`,
      featureServiceCalls: 'ဧည့်သည် စားပွဲဝန်ဆောင်မှုခေါ်ဆိုခလုတ် (Call Staff)',
      featureQrDownload: 'စားပွဲတင် QR ကတ် ဒေါင်းလုဒ်နှင့် ပရင့်ထုတ်နိုင်မှု',
      formatAnalytics: (allowFullAnalytics) =>
        allowFullAnalytics
          ? '7D, 30D & All-Time ရောင်းအား Analytics နှင့် CSV Export'
          : 'Today တိုက်ရိုက်ရောင်းအား Analytics (7D/30D & CSV အတွက် Pro)',
      featureWhiteLabel: 'White-label ဧည့်သည် မီနူးစာမျက်နှာ',
      reassuranceItems: [
        'KBZPay (KPay) နှင့် Wave Money ဖြင့် လွယ်ကူစွာ ငွေချေနိုင် — ဘဏ်ကတ်မလို',
        'သက်တမ်းကုန်လျှင် အလိုအလျောက်ငွေဖြတ်ခြင်း မရှိ (Graceful Pause)',
        'Admin Support Chat တွင် စလစ်ပို့ပြီး မြန်မြန်ဆန်ဆန် Pro ဖွင့်နိုင်',
      ],
      paymentBanner: {
        title: 'KBZPay နှင့် Wave Money ဖြင့် Pro Plan အလွယ်တကူ ဝယ်ယူနိုင်ပါသည်',
        subtitle:
          'နိုင်ငံတကာ ဘဏ်ကတ်မလိုဘဲ မြန်မာနိုင်ငံသုံး Mobile Wallet များဖြင့် Dashboard အတွင်းရှိ Admin Support Chat မှတစ်ဆင့် လုံခြုံစွာ ငွေချေဖွင့်လှစ်နိုင်ပါသည်။',
        steps: [
          '၁။ Free အကောင့်ဖြင့် ဝင်ပြီး Admin Support Chat ကို ဖွင့်ပါ',
          '၂။ တရားဝင် KBZPay / Wave Money အကောင့်သို့ ငွေလွှဲပါ',
          '၃။ ငွေလွှဲစလစ် Screenshot ပို့ပြီး Pro Plan ကို ချက်ချင်းဖွင့်ပါ',
        ],
        note: 'လုံခြုံရေးအတွက် App အတွင်းရှိ Admin Support Chat မှ အတည်ပြုပေးထားသော တရားဝင်အကောင့်သို့သာ ငွေလွှဲပါ။',
        ctaLabel: 'Free အကောင့်ဖွင့်ပြီး စတင်မည်',
      },
    },
    company: {
      sectionLabel: 'စီးပွားဖြစ် ဝန်ဆောင်မှုနှင့် စနစ်ယုံကြည်စိတ်ချရမှု',
      heading: 'Simple Way Technology Company Limited',
      companyName: 'Simple Way Technology Company Limited',
      subtitle: 'စီးပွားဖြစ် စားသောက်ဆိုင် SaaS နည်းပညာ ဝန်ဆောင်မှု',
      storyLead:
        'Simple Way Technology Company Limited မှ စားသောက်ဆိုင်များ၊ ကော်ဖီဆိုင်များနှင့် လုပ်ငန်းခွဲများအတွက် ယုံကြည်စိတ်ချရသော Cloud-based QR ordering SaaS စနစ်ကို စီးပွားဖြစ် ဝန်ဆောင်မှုပေးလျက်ရှိပါသည်။',
      storyBody:
        'ဆိုင်တစ်ဆိုင်ချင်းစီ၏ မီနူး၊ အော်ဒါမှတ်တမ်းနှင့် ဓာတ်ပုံဒေတာများကို သီးခြားစီ လုံခြုံစွာ သိမ်းဆည်းပေးထားပြီး စနစ်အသုံးပြုမှုအတွက် တိုက်ရိုက် Admin Support Chat ဖြင့် အကူအညီပေးပါသည်။',
      facts: [
        { label: 'ဝန်ဆောင်မှုပေးသည့် ကုမ္ပဏီ', value: 'Simple Way Technology Company Limited' },
        { label: 'စီးပွားဖြစ် စနစ်အမျိုးအစား', value: 'Cloud QR Menu & Live Kitchen SaaS' },
        { label: 'လက်ခံသော ငွေပေးချေမှု', value: 'KBZPay (KPay) · Wave Money (WavePay) via Support Chat' },
        { label: 'ဒေတာသီးခြားလုံခြုံမှု', value: 'ဆိုင်ရှင်အလိုက် သီးခြား Tenant Isolation' },
      ],
    },
    policiesSection: {
      sectionLabel: 'စည်းမျဉ်းနှင့် မူဝါဒများ (Policies & Legal)',
      heading: 'စီးပွားဖြစ် အသုံးပြုသူများအတွက် ရှင်းလင်းသော မူဝါဒများ',
      lead: 'ဝန်ဆောင်မှု အသုံးပြုသူ ဆိုင်ရှင်များနှင့် ဧည့်သည်များအတွက် ဒေတာလုံခြုံရေး၊ စည်းကမ်းသတ်မှတ်ချက်၊ ငွေပေးချေမှုနှင့် ပြန်အမ်းငွေ မူဝါဒများကို အပြည့်အစုံ ဖတ်ရှုနိုင်ပါသည်။',
      readAction: 'အပြည့်အစုံ ဖတ်ရှုရန်',
      closeLabel: 'ပိတ်မည်',
      documents: POLICY_BUNDLES.my.documents,
    },
    faq: {
      badge: 'ဆိုင်ရှင်များ မေးလေ့ရှိသော မေးခွန်းများ',
      headline: 'စတင်အသုံးမပြုမီ သိထားသင့်သည့် အရေးကြီးမေးခွန်းများ',
      subheadline:
        'စက်ပစ္စည်းကုန်ကျစရိတ်၊ ဘာသာစကားပံ့ပိုးမှုနှင့် Pro Plan သက်တမ်းပိုင်းဆိုင်ရာ သံသယများကို ရှင်းလင်းစွာ ဖတ်ရှုနိုင်ပါသည်။',
      items: [
        {
          question: 'ဆိုင်ဖွင့်ပြီး ဟင်းပွဲနှင့် စားပွဲ QR ကတ်များ ပြင်ဆင်ရန် အချိန်ဘယ်လောက်ကြာပါသလဲ။',
          answer:
            'မိနစ်အနည်းငယ်အတွင်း အဆင်သင့်ဖြစ်ပါသည်။ ဆိုင်အချက်အလက်နှင့် ဟင်းပွဲများထည့်သွင်းပြီးသည်နှင့် Dashboard မှ စားပွဲနံပါတ်အလိုက် Print-ready QR ကတ်များကို ဖုန်း Gallery ထဲသို့ Save လုပ်နိုင်သလို စားပွဲအော်ဒါလင့်ခ်ကို Copy ကူးပြီးလည်း ချက်ချင်း မျှဝေနိုင်ပါသည်။',
        },
        {
          question: 'စျေးကြီးသည့် POS စက်များ အသစ်ဝယ်ရန် လိုအပ်ပါသလား။',
          answer:
            'မလိုအပ်ပါ။ Table Tap သည် PWA စနစ်ဖြစ်သောကြောင့် ဆိုင်တွင်ရှိပြီးသား Android, iPhone, Tablet သို့မဟုတ် Laptop Browser များတွင် Home Screen ပေါ်သို့ တိုက်ရိုက် Install လုပ်၍ အသုံးပြုနိုင်ပါသည်။ ဘောက်ချာထုတ်လိုပါကလည်း ရှိပြီးသား Wi-Fi / LAN (58mm နှင့် 80mm) Thermal Printer များနှင့် ချိတ်ဆက်ထုတ်ယူနိုင်ပါသည်။',
        },
        {
          question: 'ဟင်းပွဲစျေးနှုန်းပြောင်းလဲခြင်း သို့မဟုတ် ပစ္စည်းကုန် (Sold Out) သတ်မှတ်ပါက QR ကတ်အသစ် ပြန်ထုတ်ရပါသလား။',
          answer:
            'လုံးဝမလိုပါ။ စားပွဲ QR ကတ်တစ်ခုချင်းစီသည် ဆိုင်၏ Live Menu Link နှင့် ချိတ်ဆက်ထားသောကြောင့် ဟင်းပွဲအသစ်ထည့်ခြင်း၊ စျေးနှုန်း/လျှော့စျေးပြောင်းခြင်း၊ ဓာတ်ပုံလဲခြင်းနှင့် Sold Out ပိတ်ခြင်းများသည် စက္ကန့်ပိုင်းအတွင်း ဧည့်သည်များမြင်ရသည့် မီနူးပေါ်တွင် အလိုအလျောက် အပ်ဒိတ်ဖြစ်သွားပါသည်။',
        },
        {
          question: 'Pro Plan သက်တမ်းကုန်သွားပါက ထည့်သွင်းထားသော ဟင်းပွဲ၊ စားပွဲနှင့် ရောင်းအားမှတ်တမ်းများ ပျက်သွားပါသလား။',
          answer:
            'မပျက်သွားပါ။ Pro Plan သက်တမ်းကုန်ဆုံးသည့်အခါ သင့်ဆိုင်ဒေတာ၊ Online Order Link များ၊ Expense မှတ်တမ်း၊ Order History နှင့် ယခင်ရောင်းအား Analytics မှတ်တမ်းအားလုံးကို လုံခြုံစွာ သိမ်းဆည်းပေးထားပါသည်။ Free Plan ကန့်သတ်ချက်အတွင်းရှိ စားပွဲ၊ ဟင်းပွဲ၊ Link များနှင့် Today Live Analytics ကို ဆက်လက်သုံးနိုင်ပြီး 7D/30D/All-Time Analytics၊ CSV Export နှင့် ကျော်လွန်နေသော အပိုင်းများကိုသာ သက်တမ်းပြန်မတိုးမချင်း ယာယီပိတ်ထားပေးမည်ဖြစ်ပါသည်။ Monthly, Yearly သို့မဟုတ် Lifetime Plan ဖြင့် အချိန်မရွေး ပြန်ဖွင့်နိုင်ပါသည်။',
        },
        {
          question: 'Online Order Links (Delivery/Pickup) နှင့် အရေအတွက် ကန့်သတ်ချက်က ဘယ်လိုလဲ။',
          answer:
            'Facebook, Viber သို့မဟုတ် Telegram တွင် မျှဝေရန် သက်တမ်းသတ်မှတ်ချက်ပါသော Online Order Link များ ဖန်တီးနိုင်ပြီး ဧည့်သည်က အမည်၊ ဖုန်းနံပါတ်နှင့် ပို့ဆောင်ရန်လိပ်စာ (သို့မဟုတ် Google Maps လင့်ခ်) ထည့်၍ အော်ဒါတင်နိုင်ပါသည်။ Free Plan တွင် တစ်ဆိုင်လျှင် Link 4 ခုအထိ ဖန်တီးနိုင်ပြီး Pro Plan တွင် အကန့်အသတ်မရှိ ဖန်တီးနိုင်ပါသည်။',
        },
        {
          question: 'Sales Analytics၊ Expenses နှင့် Order History Archive လုပ်ခြင်းက ဘယ်လိုအလုပ်လုပ်ပါသလဲ။',
          answer:
            'ဆိုင်အသုံးစရိတ်များကို Expenses တွင် မှတ်တမ်းတင်၍ ရောင်းအားနှင့် ချိန်ကိုက်ကာ အသားတင်အမြတ်ကို ကြည့်နိုင်ပါသည်။ Free Plan တွင် ယနေ့ (Today) တိုက်ရိုက်ရောင်းအားနှင့် လူကြိုက်အများဆုံး ဟင်းပွဲများကို ကြည့်နိုင်ပြီး Pro Plan တွင် 7D, 30D, All-Time ဇယားများ၊ နေ့စဉ်ဝင်ငွေစာရင်းနှင့် CSV Export တို့ပါ ရရှိပါမည်။ Order History တွင် ဘောက်ချာအဟောင်းများကို Safe Archive ဖြင့် ဖွက်ထားနိုင်ပြီး Analytics ရောင်းအားကိန်းဂဏန်းများ ၁၀၀% မထိခိုက်ဘဲ ကျန်ရှိနေမည်ဖြစ်ပါသည်။',
        },
        {
          question: 'Landing Page နှင့် App စနစ်တွင် မည်သည့် ဘာသာစကားကို အသုံးပြုထားပါသလဲ။',
          answer:
            'ဤ Landing Page ကို မြန်မာ၊ English နှင့် ထိုင်း (ไทย) ဘာသာစကား ၃ မျိုးဖြင့် ဖတ်ရှုနိုင်ပြီး Dashboard နှင့် ဧည့်သည်မီနူး Interface ကိုမူ ရှင်းလင်းသော English Default စနစ်ဖြင့် တည်ဆောက်ထားပါသည်။ ဟင်းပွဲအမည်၊ အမျိုးအစား၊ ဖော်ပြချက်နှင့် အော်ဒါမှတ်ချက်များကိုမူ မြန်မာ၊ English၊ ထိုင်း စသည့် Unicode ဘာသာစကားအားလုံးဖြင့် စိတ်ကြိုက်ရေးသားနိုင်ပါသည်။',
        },
        {
          question: 'KBZPay (KPay) သို့မဟုတ် Wave Money ဖြင့် Pro Plan ကို ဘယ်လိုဝယ်ယူရပါသလဲ။',
          answer:
            'အဆင့် ၃ ဆင့်သာ လိုအပ်ပါသည်။ (၁) Free အကောင့်ဖြင့် ဝင်ရောက်ပြီး Dashboard အတွင်းရှိ Admin Support Chat ကို ဖွင့်ပါ။ (၂) မိမိရွေးချယ်ထားသော Monthly / Yearly / Lifetime ပမာဏအတွက် Admin မှ အတည်ပြုပေးထားသော တရားဝင် KBZPay သို့မဟုတ် Wave Money အကောင့်သို့ ငွေလွှဲပါ။ (၃) ပမာဏ၊ ရက်စွဲ/အချိန် နှင့် Transaction ID ပါဝင်သော စလစ် Screenshot ကို Support Chat သို့ ပေးပို့လိုက်ရုံဖြင့် Admin မှ စစ်ဆေးအတည်ပြုပြီး Pro Plan ကို ချက်ချင်းဖွင့်ပေးပါမည်။ လုံခြုံရေးအတွက် App အတွင်းရှိ Support Chat ပြင်ပမှ အကောင့်များသို့ ငွေလုံးဝမလွှဲပါနှင့်။',
        },
        {
          question: 'မည်သည့်ကုမ္ပဏီမှ ဝန်ဆောင်မှုပေးပြီး ဆိုင်ခွဲများနှင့် အကူအညီလိုလျှင် ဘယ်လိုဆက်သွယ်ရမလဲ။',
          answer:
            'Table Tap ကို Simple Way Technology Company Limited မှ စီးပွားဖြစ် ဝန်ဆောင်မှုပေးထားပြီး မူဝါဒ ၄ ခုလုံးကို ဤစာမျက်နှာတွင် ဖတ်ရှုနိုင်ပါသည်။ Pro Plan တွင် ဆိုင်ခွဲအများအပြားကို အကောင့်တစ်ခုတည်းဖြင့် စီမံနိုင်ပြီး Dashboard အတွင်းရှိ Support Chat မှတစ်ဆင့် Admin အဖွဲ့ထံ တိုက်ရိုက်ဆက်သွယ်နိုင်ပါသည်။',
        },
      ],
      reassuranceText: 'သင့်ဆိုင်နှင့် ကိုက်ညီမှုရှိမရှိ Free Plan ဖြင့် အခမဲ့ စမ်းသပ်ကြည့်နိုင်ပါပြီ။',
      reassuranceCta: 'အခမဲ့ စတင်အသုံးပြုမည်',
    },
    mobileStickyCta: {
      title: 'ဝန်ထမ်းစရိတ်သက်သာ၊ အမြတ်ပိုကျန်',
      subtitle: 'Free Plan • ဘဏ်ကတ်မလို',
      ctaLabel: 'အခမဲ့ စတင်မည်',
    },
    agreementModal: {
      title: 'အကောင့်ဖွင့်ရန် မူဝါဒသဘောတူညီချက်',
      subtitle: 'Simple Way Technology Company Limited · Platform v2026-12',
      intro:
        'Table Tap စနစ်ဖြင့် ဆိုင်အကောင့်ဖွင့်လှစ် အသုံးပြုခြင်းမပြုမီ အောက်ပါ စည်းကမ်းချက်နှင့် မူဝါဒ ၄ ခုကို ဖတ်ရှုစစ်ဆေးပြီး သဘောတူကြောင်း အတည်ပြုပေးပါ။',
      checkboxLabel:
        'Privacy Policy, Terms of Service, Billing & Refund Policy နှင့် Acceptable Use Policy တို့ကို ဖတ်ရှုနားလည်ပြီး အပြည့်အဝ လိုက်နာဆောင်ရွက်ရန် သဘောတူပါသည်။',
      agreeContinueBtn: 'သဘောတူပြီး Google ဖြင့် ဆက်လက်မည်',
      existingUserLink: 'အကောင့်ရှိပြီးသားလား? Google ဖြင့် တိုက်ရိုက်ဝင်မည်',
      readFullBtn: 'အပြည့်အစုံ ဖတ်မည်',
      backBtn: 'သဘောတူညီချက်သို့ ပြန်သွားမည်',
      closeBtn: 'ပိတ်မည်',
    },
    footer: {
      attribution: '© Simple Way Technology Company Limited',
      commercialRights: 'မူပိုင်ခွင့်အားလုံး ထိန်းသိမ်းထားသည် · Commercial Hospitality SaaS',
      guestHint: 'ဧည့်သည်များသည် စားပွဲ QR ကုဒ်ကို စကင်န်ဖတ်၍ တိုက်ရိုက်မှာယူနိုင်ပါသည်',
    },
  },
  en: {
    langCode: 'en',
    htmlLang: 'en',
    ogLocale: 'en_US',
    nativeName: 'English',
    seo: {
      title: 'Table Tap — Digital Menu & QR Ordering | Simple Way Technology',
      description:
        'Table Tap by Simple Way Technology Company Limited offers instant QR table menus, real-time kitchen ordering, live sales analytics & CSV export, printable table QR cards, and thermal receipt printing.',
    },
    nav: {
      capabilities: 'Features',
      workflow: 'How it works',
      pricing: 'Pricing',
      about: 'Company & Policies',
      signIn: 'Continue with Google',
      signingIn: 'Signing in...',
    },
    hero: {
      eyebrow: 'Table Tap POS — A Smart Upgrade for Your Shop',
      headlinePart1: 'Don’t change how your shop runs.',
      headlinePart2: 'Just upgrade its performance.',
      subheadline:
        'Built to support your staff—never replace them. Fill rush-hour gaps without disrupting your daily routine. Start on just a few tables first so guests order faster, staff work easier, and owners stay in clear control.',
      primaryCta: 'Try Free on a Few Tables',
      quickValues: [
        'Keep your current workflow',
        'Start free on up to 4 tables',
        'No app or login needed',
      ],
      secondaryNote: 'Commercial SaaS platform provided by Simple Way Technology Company Limited',
      imageAlt: 'Restaurant dining table featuring Table Tap QR menu standee and freshly served noodle dishes',
      summaryStrip: [
        {
          value: 'PWA',
          label: 'Install on Phone or PC',
          detail: 'Add directly to Android, iOS, or desktop home screens without app stores',
        },
        {
          value: '80mm',
          label: 'Thermal Voucher Print',
          detail: 'Print 58mm / 80mm receipts directly via Wi-Fi or LAN printers',
        },
        {
          value: 'QR',
          label: 'Print-Ready Tent Cards',
          detail: 'Generate and print table-specific QR standees in seconds',
        },
        {
          value: '0 Ks',
          label: 'Free Plan · No Card Needed',
          detail: 'Start free immediately and upgrade Monthly, Yearly, or Lifetime anytime',
        },
      ],
    },
    smartUpgrade: {
      sectionLabel: 'Smart Upgrade · Not a Replacement',
      heading: 'Not here to replace your staff—here to fill the gaps and make their work easier.',
      subheading:
        'It is completely normal to hesitate before trying new software. Table Tap works alongside your existing routine so you get smoother service without chaos.',
      roleWins: [
        {
          num: '01',
          role: 'For Guests',
          outcome: 'Smoother experience',
          detail: 'Scan the table QR to browse dishes, order anytime, and call staff without waving.',
        },
        {
          num: '02',
          role: 'For Staff',
          outcome: 'Get more done',
          detail: 'Less frantic order-taking and fewer mistakes during peak hours means calmer shifts.',
        },
        {
          num: '03',
          role: 'For Owners',
          outcome: 'Clearer control',
          detail: 'See live orders, kitchen progress, and daily sales reports from one dashboard.',
        },
      ],
      positioningOldLabel: 'Old Mindset',
      positioningOldText: 'Rip out your current process and switch to a completely new POS.',
      positioningNewLabel: 'Table Tap Smart Upgrade',
      positioningNewText: 'Keep your shop as it is—simply upgrade its speed and organization.',
      matrixHeading: 'Every everyday gap, solved clearly',
      matrixProblemCol: 'Current Challenge',
      matrixSolutionCol: 'Table Tap Solution',
      matrixRows: [
        {
          problem: 'Staff too busy to take orders',
          solution: 'Self-Service QR Ordering',
          detail: 'Guests order directly from their table even during rush hours—no missed tables.',
        },
        {
          problem: 'Wrong or misheard orders',
          solution: 'Digital Order',
          detail: 'No unreadable handwriting or verbal mix-ups; every note arrives accurately.',
        },
        {
          problem: 'Kitchen communication slips',
          solution: 'Kitchen Order Management',
          detail: 'Live Pending → Preparing → Ready tracking keeps kitchen and floor aligned.',
        },
        {
          problem: 'Hard for guests to call staff',
          solution: 'Call Staff',
          detail: 'One tap for water, bill, or assistance notifies your team immediately.',
        },
        {
          problem: 'No clear view of daily sales',
          solution: 'Sales Report',
          detail: 'Track daily/weekly totals and top-selling dishes without manual guesswork.',
        },
      ],
      fearsHeading: '5 Honest Concerns Every Owner Asks',
      fearsSubheading: 'Clear answers to the worries that matter most before you start.',
      fears: [
        {
          question: 'Will my staff know how to use it?',
          answer:
            'Yes. The board is intentionally simple—staff only tap Pending, Preparing, Ready, or Served. No complicated menus or long training sessions needed.',
        },
        {
          question: 'Will it break how we currently work?',
          answer:
            'Not at all. You can keep taking walk-up and counter orders the way you always have, using Table Tap alongside your routine to relieve busy-hour pressure.',
        },
        {
          question: 'Will it make the shop more chaotic?',
          answer:
            'Quite the opposite. Fewer paper slips, less shouting toward the kitchen, and fewer wrong dishes mean a noticeably calmer, better-organized floor.',
        },
        {
          question: 'What if I spend money and it doesn’t pay off?',
          answer:
            'Start on the Free Plan (0 Ks, no credit card). Only upgrade to Pro via KBZPay or Wave Money once you see real results in your own shop.',
        },
        {
          question: 'Will customers actually accept QR ordering?',
          answer:
            'There is zero app download and zero sign-up—the photo menu opens straight in their phone camera. And staff can still take orders manually for any guest who prefers it.',
        },
      ],
      zeroRiskEyebrow: 'Lowest-Risk Way to Start',
      zeroRiskHeading: 'Test on a few tables first—never abandon your system overnight.',
      zeroRiskBody:
        'Place QR cards on just 2 to 4 tables to see how smoothly your team and guests respond before rolling it out across your whole shop.',
      zeroRiskSteps: [
        { num: '01', text: 'Keep your existing shop workflow running normally' },
        { num: '02', text: 'Try Free Plan QR cards on 2–4 tables first' },
        { num: '03', text: 'Expand to all tables only when your team loves it' },
      ],
      zeroRiskCta: 'Start Free on 2–4 Tables',
      zeroRiskNote: 'No credit card · Pause anytime · Zero auto-charges',
    },
    capabilities: {
      sectionLabel: 'Core Capabilities',
      heading: 'Built for fast dining rooms and calm kitchens',
      lead: 'Run every table from a phone, tablet, or laptop with zero dedicated POS hardware required.',
      items: [
        {
          num: '01',
          title: 'Accountless QR Table Menus',
          description:
            'Guests scan their table QR code to view dish photography, prices, category filters, and search—then add special prep notes and order in seconds without downloads or logins.',
          meta: 'Category filters · Instant search · Guest order tracking',
        },
        {
          num: '02',
          title: 'Real-Time Kitchen Board & Smart History',
          description:
            'New orders arrive with audible alerts across Pending, Preparing, Ready, Served, and Paid. Browse paginated Order History with search, thermal receipt printing, and Safe Archive cleanup.',
          meta: 'Live status stream · 80mm thermal print · Safe Archive history',
        },
        {
          num: '03',
          title: 'Service Requests & Printable Table QRs',
          description:
            'Diners can call a waiter, ask for the bill, or request water and napkins from their table screen. Staff generate print-ready QR tent cards for every table.',
          meta: 'Waiter call · Bill request · Ready-to-print QR cards',
        },
        {
          num: '04',
          title: 'Sales Analytics, Multi-Branch & Photo Gallery',
          description:
            'Track daily revenue, peak hours, and top dishes with Sales Analytics (Today, 7D, 30D, All-Time + 1-click CSV export), manage multiple branches, and organize reusable dish photos.',
          meta: 'Live Analytics & CSV · Multi-shop switcher · Reusable gallery',
        },
      ],
    },
    workflow: {
      sectionLabel: '3-Step Launch',
      heading: 'Go from sign-in to live table QR ordering in minutes',
      steps: [
        {
          stepNum: '1',
          title: 'Sign in with Google',
          description: 'Open your owner workspace using your Google account and configure your shop name and currency.',
        },
        {
          stepNum: '2',
          title: 'Publish menu & print table QRs',
          description: 'Add categories, dishes, and table numbers, then print or download your table QR cards.',
        },
        {
          stepNum: '3',
          title: 'Receive live orders',
          description: 'Guests scan and order at the table while your kitchen tracks tickets and service calls in real time.',
        },
      ],
    },
    customerExperience: {
      badge: 'BUILT FOR DINERS',
      headline: 'Why Customers Love Ordering with Table Tap',
      subheadline:
        'No app downloads, no waving for waiters, and no wrong orders—just scan, tap, and enjoy.',
      mobileTabOld: 'The Old Frustration',
      mobileTabNew: 'With Table Tap',
      oldTitle: 'The Old Frustration',
      oldItems: [
        'Waving for busy waiters during rush hour',
        'Misheard orders & missed notes in noisy shops',
        'Passing around one menu book at group tables',
        'No idea if your food is cooking or forgotten',
      ],
      newTitle: 'With Table Tap',
      newItems: [
        'Scan QR & order in seconds, plus 1-tap water/bill/staff call',
        'Custom notes sent straight to the kitchen display accurately',
        'Everyone browses & orders on their own phone simultaneously',
        'Live real-time tracking from Pending to Served',
      ],
      benefits: [
        {
          id: 'zeroLogin',
          title: 'Zero-Login, Zero-App',
          description:
            'Scan with any phone camera and order straight from the browser—no sign-ups required.',
        },
        {
          id: 'stressFree',
          title: 'Browse at Your Own Pace',
          description:
            'No waiter hovering over your table. Search dishes and customize without pressure.',
        },
        {
          id: 'liveStatus',
          title: 'Live Order Tracking',
          description:
            'Watch your meal move from Pending to Ready right on your phone—zero guessing.',
        },
        {
          id: 'oneTapService',
          title: '1-Tap Service Requests',
          description:
            'Need water, the bill, or help? Tap once instead of waving across the room.',
        },
        {
          id: 'accuracy',
          title: '100% Accurate Customization',
          description:
            'Less spicy, no ice, extra toppings—your exact notes go straight to the kitchen.',
        },
        {
          id: 'billClarity',
          title: 'Instant Bill Clarity',
          description:
            'See everything your table ordered and the running total anytime for faster checkout.',
        },
      ],
      statusSteps: ['Pending', 'Preparing', 'Ready', 'Served'],
      serviceChips: ['Water', 'Bill', 'Staff'],
    },
    ownerProfit: {
      badge: 'HIGHER PROFIT FOR OWNERS',
      headline: 'Need Fewer Waiters. Keep More Profit Every Month.',
      subheadline:
        'Let guests place their own orders so your lean team focuses on serving food faster—cutting monthly payroll costs while boosting table turnover.',
      highlights: [
        {
          num: '01',
          title: 'Cut Extra Order-Taking Staff',
          description:
            'Eliminate manual order-taking rounds. A smaller team handles more tables smoothly by focusing strictly on food delivery and hospitality.',
        },
        {
          num: '02',
          title: 'Direct Payroll & Meal Cost Savings',
          description:
            'Saving even 1–2 staff salaries and meal allowances every month flows straight into your net profit margin.',
        },
        {
          num: '03',
          title: 'Online Order Links, Expense Tracking & Net Profit Analytics',
          description:
            'Turn tables faster during rush hour, accept delivery orders via shareable Online Order Links, and track daily revenue minus expenses in real-time Analytics.',
        },
        {
          num: '04',
          title: 'Resilient Against Staff Shortages',
          description:
            'Even when staff call in sick or turnover hits, your shop keeps running smoothly without chaos.',
        },
      ],
      calculatorTitle: 'Estimate Your Extra Monthly Profit',
      waitersLabel: 'Extra waiters saved',
      waitersUnit: 'staff',
      costPerStaffLabel: 'Avg. monthly cost per staff (MMK)',
      monthlySavingsLabel: 'Estimated Monthly Extra Profit',
      yearlySavingsLabel: 'Yearly Extra Profit',
      perMonthSuffix: '/ mo',
      perYearSuffix: '/ yr',
      microNote:
        'Table Tap costs a fraction of a single staff salary—paying for itself from week one.',
      ctaButton: 'Start Free & Boost Your Profit',
    },
    pricing: {
      sectionLabel: 'TRANSPARENT & HIGH-ROI PRICING',
      heading: 'A Fraction of One Staff Salary. Unlimited Order Precision.',
      lead: 'Start free with zero risk. Upgrading to Pro costs far less than hiring one extra waiter—paying for itself in days.',
      cycleMonthly: 'Monthly',
      cycleYearly: 'Yearly',
      cycleLifetime: 'Lifetime',
      mostPopularBadge: 'MOST POPULAR',
      valueAnchor: {
        oldLabel: 'Hiring 1 Extra Waiter',
        oldPrice: '250,000 – 400,000+ MMK / mo',
        oldNote: 'Salary + meals + rush-hour mistakes & turnover',
        vsLabel: 'VS',
        proLabel: 'Table Tap Pro Plan',
        proHighlight: 'Save 80%+ vs. Extra Staff',
        proNote: 'Works nonstop at every table with 100% order accuracy',
      },
      freeName: 'Free Plan',
      freeTagline: 'Best for testing Table Tap in your shop risk-free',
      proName: 'Pro Plan',
      proTagline: 'Built for busy restaurants and multi-branch hospitality teams',
      freeCta: 'Start Free with Google',
      proCta: 'Launch with Google',
      freeValue: 'Free',
      perMonth: '/ month',
      perYear: '/ year',
      oneTimeLabel: 'one-time',
      formatDailyCost: (dailyFormatted) =>
        `Only ~${dailyFormatted} MMK / day — less than a cup of tea`,
      lifetimeZeroFeeNote: 'Pay once — zero monthly fees forever',
      unlimited: 'Unlimited',
      formatYearly: (yearlyFormatted) => `Or ${yearlyFormatted} billed yearly`,
      formatLifetime: (lifetimeFormatted) => `Or ${lifetimeFormatted} one-time Lifetime`,
      formatShops: (count) =>
        count < 0 ? 'Unlimited restaurants or branches' : `Up to ${count} ${count === 1 ? 'restaurant' : 'restaurants'}`,
      formatTables: (count) =>
        count < 0 ? 'Unlimited QR-enabled tables' : `Up to ${count} QR tables / shop`,
      formatDishes: (count) =>
        count < 0 ? 'Unlimited digital menu items' : `Up to ${count} dishes / shop`,
      formatOrderLinks: (count) =>
        count < 0
          ? 'Unlimited online order links'
          : `Up to ${count} online order links / shop`,
      formatGallery: (count, allowed) =>
        !allowed
          ? 'Starter gallery photos only'
          : count < 0
            ? 'Unlimited custom gallery photos'
            : `Up to ${count} custom gallery photos`,
      featureServiceCalls: 'Guest "Call Staff" service alerts',
      featureQrDownload: 'Print-ready table QR card downloads',
      formatAnalytics: (allowFullAnalytics) =>
        allowFullAnalytics
          ? '7D, 30D & All-Time analytics, daily rollup + CSV export'
          : 'Today live analytics (7D/30D & CSV on Pro)',
      featureWhiteLabel: 'White-label guest menu experience',
      reassuranceItems: [
        'Easy payment via KBZPay & Wave Money — no credit card required',
        'No surprise auto-charges on expiry',
        'Fast Pro activation via in-app Admin Support Chat',
      ],
      paymentBanner: {
        title: 'Pay Easily for Pro Plan with KBZPay & Wave Money',
        subtitle:
          'No international credit card needed. Upgrade safely using Myanmar’s trusted mobile wallets directly inside Admin Support Chat.',
        steps: [
          '1. Sign in Free and open Admin Support Chat',
          '2. Transfer to our verified KBZPay / Wave Money account',
          '3. Send your payment slip screenshot for fast activation',
        ],
        note: 'For your safety, only transfer to the official account confirmed inside Admin Support Chat.',
        ctaLabel: 'Start Free & Open Chat',
      },
    },
    company: {
      sectionLabel: 'Commercial Operations & Trust',
      heading: 'Simple Way Technology Company Limited',
      companyName: 'Simple Way Technology Company Limited',
      subtitle: 'Commercial Hospitality SaaS Provider',
      storyLead:
        'Simple Way Technology Company Limited develops and licenses Table Tap as a commercial cloud ordering platform for restaurants, cafes, and multi-branch food businesses.',
      storyBody:
        'Every merchant workspace operates with strict tenant data isolation, transparent plan enforcement, and direct in-app Administrator Support Chat for commercial onboarding and subscription management.',
      facts: [
        { label: 'Service Provider', value: 'Simple Way Technology Company Limited' },
        { label: 'Platform Architecture', value: 'Cloud QR Menu & Live Kitchen SaaS' },
        { label: 'Accepted Payments', value: 'KBZPay (KPay) · Wave Money (WavePay) via Support Chat' },
        { label: 'Data Isolation', value: 'Per-Owner Tenant Security & Rules' },
      ],
    },
    policiesSection: {
      sectionLabel: 'Legal & Commercial Policies',
      heading: 'Clear governance for commercial merchants and guests',
      lead: 'Review our complete Privacy Policy, Terms of Service, Billing & Refund Policy, and Acceptable Use standards before deploying across your dining rooms.',
      readAction: 'Read Policy',
      closeLabel: 'Close',
      documents: POLICY_BUNDLES.en.documents,
    },
    faq: {
      badge: 'COMMON QUESTIONS',
      headline: 'Clear answers before you set up your shop',
      subheadline:
        'Everything restaurant, cafe, and teashop owners ask about hardware, languages, Pro expiry, and daily operations.',
      items: [
        {
          question: 'How long does it take to set up dishes and generate table QR cards?',
          answer:
            'Just a few minutes. Add your shop details and dishes, then save print-ready QR cards straight to your gallery—or copy any table’s direct ordering link to share in chat anytime.',
        },
        {
          question: 'Do we need to buy expensive POS terminals to use Table Tap?',
          answer:
            'No special hardware is required. Table Tap runs as an installable Progressive Web App (PWA) so you can add it directly to Android, iPhone, tablets, or desktop browsers. If you print paper bills, it connects to standard 58mm and 80mm Wi-Fi/LAN thermal receipt printers.',
        },
        {
          question: 'If I change prices or mark a dish Sold Out, do I need to reprint QR cards?',
          answer:
            'Never. Every table QR points to your live digital menu link. Updating dish prices, promo discounts, photos, or Sold Out availability refreshes instantaneously on guests’ phones without ever reprinting a single card.',
        },
        {
          question: 'What happens to our menu, order history, and analytics if our Pro Plan expires?',
          answer:
            'Your shop data, online order links, expense logs, order history, and historical sales analytics stay completely safe. When a Pro Plan expires, tables, dishes, and links within the Free quota plus Today live analytics remain active, while 7D/30D/All-Time analytics, CSV export, creating new links past the Free limit, and excess branches, tables, or dishes gracefully pause without deletion until you renew.',
        },
        {
          question: 'How do Online Order Links work, and what are the Free vs Pro limits?',
          answer:
            'Create shareable ordering links with custom expiry times (1 hour to No expiry) for Facebook, Viber, or Telegram delivery orders. Customers enter their name, phone number, and delivery address (or Google Maps link) directly on your menu. Free Plan includes up to 4 online order links per shop, while Pro Plan unlocks unlimited links.',
        },
        {
          question: 'How do Expense Tracking, Sales Analytics, and Safe History Archiving work together?',
          answer:
            'Log daily shop costs in Expenses to track real Net Profit alongside live sales. Free includes live Today revenue, order totals, and top-dish metrics; Pro unlocks 7D, 30D, and All-Time trends, daily summary rollups, and 1-click CSV export. When your Order History grows large, Safe Archive hides older receipts while preserving 100% of your Sales Analytics figures—whereas Permanent Delete removes records from both.',
        },
        {
          question: 'Which languages are used on the landing page versus inside the app?',
          answer:
            'This overview landing page supports Myanmar (မြန်မာ), English, and Thai (ไทย). Inside the app, the Owner Dashboard, Kitchen Board, and guest interface buttons use clean English by default, while all dish names, categories, descriptions, and customer order notes support full Unicode text in any language.',
        },
        {
          question: 'How do I pay for Pro Plan with KBZPay (KPay) or Wave Money?',
          answer:
            'It takes 3 simple steps: (1) Sign in to your Free dashboard and open Admin Support Chat. (2) Confirm the official verified KBZPay or Wave Money account and transfer your chosen Monthly, Yearly, or Lifetime MMK amount. (3) Upload your transfer screenshot showing the amount, date/time, and Transaction ID—our Admins verify it and activate Pro right away. Never transfer to unverified third-party social media DMs.',
        },
        {
          question: 'Who operates Table Tap, and can we manage multiple branches with live support?',
          answer:
            'Table Tap is operated commercially by Simple Way Technology Company Limited with all four platform policies available directly on this page. Pro accounts support multiple shop branches under one login, and every owner has direct access to Support Chat inside the Owner Dashboard.',
        },
      ],
      reassuranceText: 'Still weighing it up? Create your Free shop in minutes with zero commitment.',
      reassuranceCta: 'Start Free Today',
    },
    mobileStickyCta: {
      title: 'Save Staff Costs, Boost Profit',
      subtitle: 'Free Plan • No card required',
      ctaLabel: 'Start Free',
    },
    agreementModal: {
      title: 'Account & Policy Agreement',
      subtitle: 'Simple Way Technology Company Limited · Platform v2026-12',
      intro:
        'Before creating your Table Tap merchant account, please review and agree to comply with the four commercial platform policies below.',
      checkboxLabel:
        'I have read and agree to comply with the Privacy Policy, Terms of Service, Billing & Refund Policy, and Acceptable Use Policy.',
      agreeContinueBtn: 'Agree & Continue with Google',
      existingUserLink: 'Already have an account? Continue to Google Sign-In',
      readFullBtn: 'Read policy',
      backBtn: 'Back to agreement',
      closeBtn: 'Close',
    },
    footer: {
      attribution: '© Simple Way Technology Company Limited',
      commercialRights: 'All rights reserved · Commercial Hospitality SaaS',
      guestHint: 'Customers order directly by scanning your table QR codes',
    },
  },
  th: {
    langCode: 'th',
    htmlLang: 'th',
    ogLocale: 'th_TH',
    nativeName: 'ไทย',
    seo: {
      title: 'Table Tap — เมนูดิจิทัลและระบบสั่งอาหารผ่าน QR | Simple Way Technology',
      description:
        'Table Tap โดย Simple Way Technology Company Limited ให้บริการเมนูดิจิทัลผ่าน QR โต๊ะอาหาร ส่งออเดอร์เข้าครัวแบบเรียลไทม์ พร้อมรายงานยอดขาย Analytics ส่งออก CSV และระบบพิมพ์บิลความร้อน',
    },
    nav: {
      capabilities: 'ฟีเจอร์หลัก',
      workflow: 'วิธีใช้งาน',
      pricing: 'ราคา',
      about: 'บริษัทและนโยบาย',
      signIn: 'เข้าสู่ระบบด้วย Google',
      signingIn: 'กำลังเข้าสู่ระบบ...',
    },
    hero: {
      eyebrow: 'Table Tap POS — Smart Upgrade สำหรับร้านของคุณ',
      headlinePart1: 'ไม่ต้องเปลี่ยนระบบเดิมของร้าน',
      headlinePart2: 'แค่อัปเกรดประสิทธิภาพให้ดีขึ้น',
      subheadline:
        'ออกแบบมาเพื่อช่วยงานพนักงาน ไม่ได้มาแทนที่พนักงาน เติมเต็มช่วงที่งานยุ่งโดยไม่กระทบการทำงานเดิม เริ่มทดลองแค่ไม่กี่โต๊ะก่อนได้ เพื่อให้ลูกค้าสะดวกขึ้น พนักงานทำงานง่ายขึ้น และเจ้าของร้านดูแลร้านได้ชัดเจนยิ่งขึ้น',
      primaryCta: 'ทดลองฟรีแค่ไม่กี่โต๊ะก่อน',
      quickValues: [
        'ไม่กระทบการทำงานเดิม',
        'ทดลองฟรีได้สูงสุด 4 โต๊ะ',
        'ไม่ต้องโหลดแอป ไม่ต้องล็อกอิน',
      ],
      secondaryNote: 'แพลตฟอร์ม SaaS เชิงพาณิชย์โดย Simple Way Technology Company Limited',
      imageAlt: 'โต๊ะอาหารพร้อมป้ายตั้งสแกน QR เมนูของ Table Tap และอาหารจานพิเศษ',
      summaryStrip: [
        {
          value: 'PWA',
          label: 'ติดตั้งได้ทั้งมือถือและคอมพิวเตอร์',
          detail: 'เพิ่มลงหน้าจอหลักของ Android, iPhone และเดสก์ท็อปได้โดยไม่ต้องผ่าน Store',
        },
        {
          value: '80mm',
          label: 'พิมพ์บิลความร้อน Wi-Fi / LAN',
          detail: 'สั่งพิมพ์ใบเสร็จขนาด 58mm / 80mm จากประวัติออเดอร์ได้ทันที',
        },
        {
          value: 'QR',
          label: 'การ์ด QR พร้อมพิมพ์',
          detail: 'สร้างและสั่งพิมพ์ป้าย QR แยกตามหมายเลขโต๊ะได้ทันที',
        },
        {
          value: '0 Ks',
          label: 'เริ่มต้นฟรี ไม่ต้องใช้บัตร',
          detail: 'ทดลองเปิดร้านได้ฟรี และอัปเกรดเป็นรายเดือน รายปี หรือตลอดชีพได้ทุกเมื่อ',
        },
      ],
    },
    smartUpgrade: {
      sectionLabel: 'Smart Upgrade · ไม่ใช่การแทนที่',
      heading: 'ไม่ได้มาแทนที่พนักงาน แต่มาช่วยเติมเต็มช่วงที่งานยุ่งให้ราบรื่นขึ้น',
      subheading:
        'การลังเลก่อนเริ่มใช้ระบบใหม่เป็นเรื่องธรรมดา Table Tap ทำงานควบคู่กับขั้นตอนเดิมของร้านได้ทันทีโดยไม่ทำให้หน้าร้านวุ่นวาย',
      roleWins: [
        {
          num: '01',
          role: 'ลูกค้า',
          outcome: 'สะดวกมากขึ้น',
          detail: 'สแกน QR ดูเมนูพร้อมรูป สั่งอาหารเอง และเรียกพนักงานได้ทันทีไม่ต้องรอ',
        },
        {
          num: '02',
          role: 'พนักงาน',
          outcome: 'ทำงานคล่องขึ้น',
          detail: 'ลดภาระจดออเดอร์ช่วงคนเยอะและลดความผิดพลาด ทำให้ทำงานได้สบายใจขึ้น',
        },
        {
          num: '03',
          role: 'เจ้าของร้าน',
          outcome: 'บริหารง่ายขึ้น',
          detail: 'ติดตามออเดอร์ สถานะในครัว และสรุปยอดขายได้ครบจากหน้าจอเดียว',
        },
      ],
      positioningOldLabel: 'มุมมองเดิม',
      positioningOldText: 'ต้องรื้อระบบเดิมทิ้งทั้งหมดเพื่อเปลี่ยนไปใช้ POS ใหม่',
      positioningNewLabel: 'Table Tap Smart Upgrade',
      positioningNewText: 'ไม่ต้องเปลี่ยนร้านเดิม แค่อัปเกรดความรวดเร็วและความเป็นระบบให้ดีขึ้น',
      matrixHeading: 'แก้ปัญหาหน้าร้านที่เจอบ่อยให้ชัดเจน',
      matrixProblemCol: 'ปัญหาที่พบปัจจุบัน',
      matrixSolutionCol: 'ทางออกด้วย Table Tap',
      matrixRows: [
        {
          problem: 'พนักงานไม่ว่างรับออเดอร์',
          solution: 'ลูกค้าสแกน QR สั่งเองได้',
          detail: 'แม้ช่วงคนแน่นทุกโต๊ะก็สั่งได้ทันที ไม่เสียออเดอร์เพราะรอนาน',
        },
        {
          problem: 'ออเดอร์ผิดพลาดหรือตกหล่น',
          solution: 'Digital Order',
          detail: 'หมดปัญหาลายมืออ่านยากหรือฟังคลาดเคลื่อน ข้อมูลถึงครัวครบทุกหมายเหตุ',
        },
        {
          problem: 'สื่อสารกับครัวคลาดเคลื่อน',
          solution: 'Kitchen Order Management',
          detail: 'อัปเดตสถานะ Pending → Preparing → Ready ให้ครัวและหน้าร้านเข้าใจตรงกัน',
        },
        {
          problem: 'ลูกค้าเรียกพนักงานยาก',
          solution: 'Call Staff',
          detail: 'กดเรียกจากโต๊ะครั้งเดียวเพื่อขอน้ำ เช็กบิล หรือขอความช่วยเหลือ',
        },
        {
          problem: 'เจ้าของร้านไม่เห็นยอดขายชัดเจน',
          solution: 'Sales Report',
          detail: 'ดูยอดขายรายวัน รายสัปดาห์ และเมนูขายดีได้ทันทีโดยไม่ต้องนั่งรวมเอง',
        },
      ],
      fearsHeading: '5 ข้อกังวลที่เจ้าของร้านถามบ่อย',
      fearsSubheading: 'คำตอบตรงไปตรงมาสำหรับสิ่งที่คุณอาจกังวลก่อนตัดสินใจเริ่มใช้',
      fears: [
        {
          question: 'พนักงานจะใช้เป็นไหม?',
          answer:
            'ใช้ง่ายมากครับ หน้าระบบถูกออกแบบให้กดแค่สถานะ Pending, Preparing, Ready และ Served ไม่ซับซ้อน ใช้เวลาสอนไม่กี่นาทีก็คล่องแล้ว',
        },
        {
          question: 'จะทำให้ขั้นตอนการทำงานเดิมพังไหม?',
          answer:
            'ไม่กระทบเลยครับ ร้านยังคงรับออเดอร์หน้าร้านหรือแบบเดิมได้ตามปกติ และใช้ Table Tap เสริมเฉพาะช่วงที่คนเยอะหรือโต๊ะที่ต้องการความเร็ว',
        },
        {
          question: 'ร้านจะวุ่นวายกว่าเดิมไหม?',
          answer:
            'กลับกันเลยครับ ลดใบจดกระดาษ ลดการตะโกนส่งออเดอร์เข้าครัว และลดการทำอาหารผิด ทำให้หน้าร้านสงบและเป็นระเบียบมากขึ้น',
        },
        {
          question: 'จะเสียเงินฟรีโดยไม่คุ้มไหม?',
          answer:
            'เริ่มจาก Free Plan ได้ฟรีโดยไม่ต้องใช้บัตร เมื่อเห็นผลลัพธ์จริงแล้วค่อยอัปเกรดเป็น Pro ผ่าน KBZPay หรือ Wave Money ได้ทุกเมื่อ',
        },
        {
          question: 'ลูกค้าจะยอมใช้ไหม?',
          answer:
            'ไม่ต้องโหลดแอปและไม่ต้องสมัครสมาชิก แค่เปิดกล้องสแกน QR เมนูก็ขึ้นทันที ส่วนลูกค้าที่ไม่สะดวกสแกน พนักงานก็ยังรับออเดอร์ให้ได้เหมือนเดิมครับ',
        },
      ],
      zeroRiskEyebrow: 'เริ่มต้นแบบความเสี่ยงต่ำที่สุด',
      zeroRiskHeading: 'ไม่ต้องเปลี่ยนทั้งร้านทันที เริ่มทดลองแค่ไม่กี่โต๊ะก่อน',
      zeroRiskBody:
        'วางการ์ด QR แค่ 2–4 โต๊ะเพื่อดูว่าพนักงานและลูกค้าตอบรับดีแค่ไหนก่อนขยายไปทั้งร้าน',
      zeroRiskSteps: [
        { num: '01', text: 'ใช้ขั้นตอนเดิมของร้านต่อไปได้ตามปกติ' },
        { num: '02', text: 'วางการ์ด QR ฟรีแค่ 2–4 โต๊ะเพื่อทดลองจริง' },
        { num: '03', text: 'มั่นใจและทีมชอบแล้วค่อยขยายครบทุกโต๊ะ' },
      ],
      zeroRiskCta: 'เริ่มทดลองฟรี 2–4 โต๊ะ',
      zeroRiskNote: 'ไม่ต้องใช้บัตร · หยุดใช้ได้ทุกเมื่อ · ไม่ตัดเงินอัตโนมัติ',
    },
    capabilities: {
      sectionLabel: 'ความสามารถหลัก',
      heading: 'ออกแบบมาเพื่อความคล่องตัวของหน้าร้านและห้องครัว',
      lead: 'บริหารจัดการทั้งร้านผ่านสมาร์ตโฟน แท็บเล็ต หรือคอมพิวเตอร์ โดยไม่ต้องลงทุนอุปกรณ์ POS ราคาแพง',
      items: [
        {
          num: '01',
          title: 'เมนู QR ที่โต๊ะแบบไม่ต้องล็อกอิน',
          description:
            'ลูกค้าสแกน QR เพื่อดูภาพอาหาร ราคา หมวดหมู่ ค้นหาเมนู และระบุหมายเหตุเพิ่มเติมได้ทันทีโดยไม่ต้องดาวน์โหลดแอป',
          meta: 'กรองตามหมวดหมู่ · ค้นหาเมนู · ติดตามสถานะออเดอร์',
        },
        {
          num: '02',
          title: 'บอร์ดครัวเรียลไทม์และประวัติออเดอร์อัจฉริยะ',
          description:
            'แจ้งเตือนด้วยเสียงเมื่อมีออเดอร์ใหม่ พร้อมอัปเดตสถานะไปยังจอลูกค้าทันที ค้นหา Order History พิมพ์บิล 80mm และเคลียร์หน้าจอด้วย Safe Archive โดยไม่กระทบยอด Analytics',
          meta: 'เสียงแจ้งเตือน · พิมพ์บิล 80mm · Safe Archive ประวัติออเดอร์',
        },
        {
          num: '03',
          title: 'ปุ่มเรียกพนักงานและการ์ด QR พร้อมพิมพ์',
          description:
            'ลูกค้ากดเรียกพนักงาน ขอเช็กบิล หรือขอน้ำและกระดาษทิชชู่จากหน้าจอบนโต๊ะได้ ส่วนร้านค้าสามารถพิมพ์ป้าย QR ประจำโต๊ะได้ทันที',
          meta: 'เรียกพนักงาน · เช็กบิล · การ์ด QR พร้อมพิมพ์',
        },
        {
          num: '04',
          title: 'รายงานยอดขาย Analytics หลายสาขา และคลังภาพ',
          description:
            'ดูยอดขายรายวัน ช่วงเวลาพีค และเมนูขายดีผ่าน Sales Analytics (Today, 7D, 30D, All-Time + ส่งออก CSV) พร้อมดูแลหลายสาขาและคลังภาพอาหารในบัญชีเดียว',
          meta: 'Live Analytics & CSV · สลับสาขา · คลังภาพเมนู',
        },
      ],
    },
    workflow: {
      sectionLabel: 'เริ่มต้นใน 3 ขั้นตอน',
      heading: 'เปิดใช้งานระบบสั่งอาหาร QR สำหรับร้านของคุณภายในไม่กี่นาที',
      steps: [
        {
          stepNum: '1',
          title: 'เข้าสู่ระบบด้วย Google',
          description: 'เข้าสู่พื้นที่จัดการร้านค้าด้วยบัญชี Google จากนั้นตั้งชื่อร้านและสกุลเงินที่ใช้งาน',
        },
        {
          stepNum: '2',
          title: 'เพิ่มเมนูและพิมพ์การ์ด QR',
          description: 'สร้างหมวดหมู่อาหาร รายการเมนู และหมายเลขโต๊ะ แล้วสั่งพิมพ์การ์ด QR วางบนโต๊ะ',
        },
        {
          stepNum: '3',
          title: 'รับออเดอร์แบบเรียลไทม์',
          description: 'ลูกค้าสแกนสั่งอาหารที่โต๊ะ ขณะที่ทีมครัวติดตามออเดอร์และคำขอบริการได้ทันที',
        },
      ],
    },
    customerExperience: {
      badge: 'ออกแบบเพื่อลูกค้าของคุณ',
      headline: 'ทำไมลูกค้าถึงหลงรักการสั่งอาหารผ่าน Table Tap',
      subheadline:
        'ไม่ต้องโหลดแอป ไม่ต้องโบกมือเรียกพนักงาน ไม่ต้องกลัวออเดอร์ผิด แค่สแกนแล้วสั่งได้ทันที',
      mobileTabOld: 'ปัญหาแบบเดิมๆ',
      mobileTabNew: 'เมื่อใช้ Table Tap',
      oldTitle: 'ปัญหาแบบเดิมๆ',
      oldItems: [
        'ช่วงคนเยอะ เรียกพนักงานไม่ได้ ต้องรอนาน',
        'ร้านเสียงดัง ออเดอร์ตกหล่นหรือไม่ตรงตามที่สั่ง',
        'ต้องแย่งกันดูเล่มเมนูเมื่อมากันหลายคน',
        'ไม่รู้ว่าอาหารกำลังทำอยู่หรือถูกลืม',
      ],
      newTitle: 'เมื่อใช้ Table Tap',
      newItems: [
        'สแกนสั่งได้ทันที พร้อมปุ่มเรียกน้ำ เช็กบิล หรือพนักงานในคลิกเดียว',
        'ระบุรายละเอียดเอง ส่งตรงถึงจอครัวอย่างแม่นยำ',
        'ทุกคนเปิดดูเมนูและสั่งจากมือถือตัวเองพร้อมกันได้ทันที',
        'ติดตามสถานะอาหารแบบเรียลไทม์ตั้งแต่รับออเดอร์จนเสิร์ฟ',
      ],
      benefits: [
        {
          id: 'zeroLogin',
          title: 'ไม่ต้องโหลดแอป ไม่ต้องล็อกอิน',
          description: 'สแกน QR แล้วสั่งผ่านเบราว์เซอร์ได้ทันที สะดวกสำหรับทุกคน',
        },
        {
          id: 'stressFree',
          title: 'เลือกสั่งได้แบบไม่กดดัน',
          description: 'ไม่ต้องรีบสั่งเพราะพนักงานยืนรอ ค้นหาและปรับแต่งเมนูได้ตามสบาย',
        },
        {
          id: 'liveStatus',
          title: 'ติดตามสถานะเรียลไทม์',
          description: 'เช็กได้ทันทีว่าอาหารกำลังปรุงหรือพร้อมเสิร์ฟ ลดความกังวลระหว่างรอ',
        },
        {
          id: 'oneTapService',
          title: 'เรียกบริการในคลิกเดียว',
          description: 'ขอน้ำ ขอเช็กบิล หรือเรียกพนักงานได้ทันทีผ่านหน้าจอ',
        },
        {
          id: 'accuracy',
          title: 'สั่งปรับแต่งแม่นยำ 100%',
          description: 'เผ็ดน้อย หวานน้อย หรือไม่ใส่ผัก ข้อมูลส่งตรงถึงครัว ไม่มีพลาด',
        },
        {
          id: 'billClarity',
          title: 'เช็กยอดบิลโปร่งใสทันที',
          description: 'ดูรายการที่สั่งและยอดรวมทั้งหมดบนมือถือได้ตลอดเวลา จ่ายเงินไว',
        },
      ],
      statusSteps: ['Pending', 'Preparing', 'Ready', 'Served'],
      serviceChips: ['Water', 'Bill', 'Staff'],
    },
    ownerProfit: {
      badge: 'เพิ่มกำไรให้เจ้าของร้าน',
      headline: 'ลดภาระการจ้างพนักงาน เพิ่มกำไรสุทธิให้ร้านทุกเดือน',
      subheadline:
        'ให้ลูกค้าสั่งอาหารเองผ่าน QR เพื่อให้ทีมงานที่มีอยู่โฟกัสกับการเสิร์ฟและดูแลลูกค้า ลดต้นทุนค่าแรงแต่รับลูกค้าได้มากขึ้น',
      highlights: [
        {
          num: '01',
          title: 'ลดจำนวนพนักงานรับออเดอร์',
          description:
            'ไม่ต้องจ้างคนเพิ่มเพื่อเดินจดออเดอร์ ทีมงานเดิมดูแลโต๊ะได้มากขึ้นโดยโฟกัสที่การเสิร์ฟ',
        },
        {
          num: '02',
          title: 'ประหยัดค่าแรงและสวัสดิการทันที',
          description:
            'ลดค่าจ้างพนักงานได้แม้เพียง 1-2 คนต่อเดือน เงินส่วนนั้นจะกลายเป็นกำไรสุทธิของร้านทันที',
        },
        {
          num: '03',
          title: 'รับออเดอร์ออนไลน์ บันทึกค่าใช้จ่าย และดูกำไรสุทธิแบบเรียลไทม์',
          description:
            'หมุนเวียนโต๊ะได้ไวขึ้น รับออเดอร์เดลิเวอรีผ่าน Online Order Link พร้อมบันทึกค่าใช้จ่ายรายวัน (Expenses) เพื่อดูยอดขายและกำไรสุทธิใน Analytics ได้ตลอดเวลา',
        },
        {
          num: '04',
          title: 'หมดกังวลปัญหาขาดแคลนพนักงาน',
          description:
            'แม้วันที่พนักงานลาหยุดหรือลาออกกะทันหัน ร้านก็ยังรันออเดอร์ต่อได้อย่างราบรื่น',
        },
      ],
      calculatorTitle: 'คำนวณกำไรที่เพิ่มขึ้นต่อเดือนของคุณ',
      waitersLabel: 'จำนวนพนักงานที่ประหยัดได้',
      waitersUnit: 'คน',
      costPerStaffLabel: 'ต้นทุนพนักงานเฉลี่ยต่อคน/เดือน (MMK)',
      monthlySavingsLabel: 'กำไรเพิ่มขึ้นโดยประมาณ/เดือน',
      yearlySavingsLabel: 'ประหยัดได้ต่อปี',
      perMonthSuffix: '/ เดือน',
      perYearSuffix: '/ ปี',
      microNote:
        'ค่าบริการ Table Tap ถูกกว่าค่าจ้างพนักงานเพียงคนเดียวหลายเท่า คุ้มค่าตั้งแต่วันแรกที่เริ่มใช้',
      ctaButton: 'เริ่มต้นใช้งานฟรีเพื่อเพิ่มกำไร',
    },
    pricing: {
      sectionLabel: 'ราคาโปร่งใส คุ้มค่าเกินราคา',
      heading: 'ถูกกว่าค่าจ้างพนักงานหนึ่งคนหลายเท่า คุ้มค่าตั้งแต่วันแรก',
      lead: 'เริ่มต้นใช้งานฟรีได้ทันที และเมื่ออัปเกรดเป็น Pro ก็ยังประหยัดกว่าจ้างพนักงานเพิ่มหลายเท่า',
      cycleMonthly: 'รายเดือน (Monthly)',
      cycleYearly: 'รายปี (Yearly)',
      cycleLifetime: 'ตลอดชีพ (Lifetime)',
      mostPopularBadge: 'ยอดนิยม',
      valueAnchor: {
        oldLabel: 'จ้างพนักงานเพิ่ม 1 คน',
        oldPrice: '250,000 – 400,000+ MMK / เดือน',
        oldNote: 'ค่าแรง + สวัสดิการ + โอกาสรับออเดอร์ผิดช่วงพีค',
        vsLabel: 'VS',
        proLabel: 'Table Tap Pro Plan',
        proHighlight: 'ประหยัดกว่าจ้างคนเพิ่มกว่า 80%',
        proNote: 'รับออเดอร์แม่นยำ 100% ทุกโต๊ะตลอดเวลา ไม่มีเหนื่อย',
      },
      freeName: 'Free Plan (ฟรี)',
      freeTagline: 'เหมาะสำหรับทดลองใช้งานจริงที่ร้านของคุณแบบฟรีๆ',
      proName: 'Pro Plan',
      proTagline: 'สำหรับร้านอาหารที่มีลูกค้าหนาแน่นและต้องการขยายหลายสาขา',
      freeCta: 'เริ่มต้นใช้งานฟรี',
      proCta: 'เริ่มต้นใช้งาน Pro',
      freeValue: 'ฟรี',
      perMonth: '/ เดือน',
      perYear: '/ ปี',
      oneTimeLabel: 'จ่ายครั้งเดียว',
      formatDailyCost: (dailyFormatted) =>
        `เฉลี่ยเพียง ~${dailyFormatted} MMK / วัน ถูกกว่าชากาแฟหนึ่งแก้ว`,
      lifetimeZeroFeeNote: 'จ่ายครั้งเดียว ไร้ค่ารายเดือนตลอดชีพ',
      unlimited: 'ไม่จำกัด',
      formatYearly: (yearlyFormatted) => `หรือแบบรายปี ${yearlyFormatted} / ปี`,
      formatLifetime: (lifetimeFormatted) => `หรือแบบตลอดชีพ (Lifetime) ${lifetimeFormatted}`,
      formatShops: (count) =>
        count < 0 ? 'จัดการร้านอาหารหรือสาขาได้ไม่จำกัด' : `จัดการร้านอาหารหรือสาขาได้สูงสุด ${count} แห่ง`,
      formatTables: (count) =>
        count < 0 ? 'สร้าง QR ประจำโต๊ะได้ไม่จำกัดจำนวน' : `สร้าง QR ได้สูงสุด ${count} โต๊ะ / ร้าน`,
      formatDishes: (count) =>
        count < 0 ? 'เพิ่มรายการเมนูได้ไม่จำกัด' : `เพิ่มรายการเมนูได้สูงสุด ${count} รายการ / ร้าน`,
      formatOrderLinks: (count) =>
        count < 0
          ? 'สร้างลิงก์สั่งออนไลน์ได้ไม่จำกัด'
          : `สร้างลิงก์สั่งออนไลน์ได้สูงสุด ${count} ลิงก์ / ร้าน`,
      formatGallery: (count, allowed) =>
        !allowed
          ? 'ใช้ได้เฉพาะคลังภาพเริ่มต้น'
          : count < 0
            ? 'อัปโหลดภาพในคลังได้ไม่จำกัด'
            : `อัปโหลดภาพในคลังได้สูงสุด ${count} ภาพ`,
      featureServiceCalls: 'ปุ่มเรียกพนักงานและแจ้งเตือนโต๊ะแบบเรียลไทม์',
      featureQrDownload: 'ดาวน์โหลดและพิมพ์การ์ด QR ประจำโต๊ะ',
      formatAnalytics: (allowFullAnalytics) =>
        allowFullAnalytics
          ? 'Analytics ยอดขาย 7D, 30D, All-Time + ส่งออก CSV'
          : 'Analytics ยอดขายวันนี้แบบเรียลไทม์ (7D/30D และ CSV ใน Pro)',
      featureWhiteLabel: 'หน้าเมนูลูกค้าแบบ White-label',
      reassuranceItems: [
        'ชำระสะดวกผ่าน KBZPay และ Wave Money ไม่ต้องใช้บัตรเครดิต',
        'ไม่มีการหักเงินอัตโนมัติเมื่อหมดอายุ',
        'ส่งสลิปผ่าน Admin Support Chat เพื่อเปิดใช้ Pro ได้รวดเร็ว',
      ],
      paymentBanner: {
        title: 'อัปเกรด Pro Plan ง่ายๆ ผ่าน KBZPay และ Wave Money',
        subtitle:
          'ไม่ต้องใช้บัตรเครดิตระหว่างประเทศ ชำระผ่าน Mobile Wallet ในเมียนมาได้อย่างปลอดภัยทาง Admin Support Chat ภายในแดชบอร์ด',
        steps: [
          '1. เข้าสู่ระบบฟรี แล้วเปิด Admin Support Chat',
          '2. โอนเงินเข้าบัญชี KBZPay / Wave Money ทางการที่แอดมินยืนยัน',
          '3. ส่งสลิปการโอนเงินเพื่อให้แอดมินเปิดใช้งาน Pro ทันที',
        ],
        note: 'เพื่อความปลอดภัย กรุณาโอนเงินเข้าบัญชีทางการที่ยืนยันภายใน Admin Support Chat เท่านั้น',
        ctaLabel: 'เริ่มฟรีและเปิดแชท',
      },
    },
    company: {
      sectionLabel: 'การดำเนินงานเชิงพาณิชย์และความน่าเชื่อถือ',
      heading: 'Simple Way Technology Company Limited',
      companyName: 'Simple Way Technology Company Limited',
      subtitle: 'ผู้ให้บริการแพลตฟอร์ม SaaS สำหรับธุรกิจร้านอาหาร',
      storyLead:
        'Simple Way Technology Company Limited พัฒนาและให้บริการ Table Tap ในรูปแบบแพลตฟอร์มคลาวด์เชิงพาณิชย์สำหรับร้านอาหาร คาเฟ่ และธุรกิจอาหารหลายสาขา',
      storyBody:
        'ทุกร้านค้ามีระบบแยกข้อมูลอย่างปลอดภัย (Tenant Isolation) พร้อมระบบ Admin Support Chat ภายในแอปสำหรับการเปิดใช้งานแพ็กเกจและการดูแลลูกค้าธุรกิจโดยตรง',
      facts: [
        { label: 'บริษัทผู้ให้บริการ', value: 'Simple Way Technology Company Limited' },
        { label: 'สถาปัตยกรรมระบบ', value: 'Cloud QR Menu & Live Kitchen SaaS' },
        { label: 'ช่องทางการชำระเงิน', value: 'KBZPay (KPay) · Wave Money (WavePay) ผ่านแชทซัพพอร์ต' },
        { label: 'ความปลอดภัยข้อมูล', value: 'แยกข้อมูลร้านค้าแต่ละบัญชีอย่างเข้มงวด' },
      ],
    },
    policiesSection: {
      sectionLabel: 'นโยบายและข้อกำหนดทางกฎหมาย (Policies & Legal)',
      heading: 'นโยบายที่ชัดเจนสำหรับผู้ประกอบการและผู้ใช้บริการ',
      lead: 'ศึกษาข้อมูลครบถ้วนเกี่ยวกับนโยบายความเป็นส่วนตัว ข้อกำหนดการใช้งาน การชำระเงินและการคืนเงิน รวมถึงแนวทางการใช้งานที่เหมาะสม',
      readAction: 'อ่านรายละเอียด',
      closeLabel: 'ปิด',
      documents: POLICY_BUNDLES.th.documents,
    },
    faq: {
      badge: 'คำถามที่เจ้าของร้านพบบ่อย',
      headline: 'คำตอบที่ชัดเจนก่อนเริ่มใช้งานจริง',
      subheadline:
        'ไขข้อสงสัยเรื่องอุปกรณ์ ภาษาที่รองรับ การจัดการพนักงาน และเงื่อนไขเมื่อแพ็กเกจ Pro หมดอายุ',
      items: [
        {
          question: 'ใช้เวลาตั้งค่ารายการอาหารและสร้างการ์ด QR ประจำโต๊ะนานแค่ไหน',
          answer:
            'เสร็จได้ภายในไม่กี่นาทีครับ เพียงเพิ่มข้อมูลร้านและเมนูอาหาร ก็สามารถบันทึกรูปการ์ด QR พร้อมพิมพ์ประจำแต่ละโต๊ะลงคลังภาพ หรือกดคัดลอกลิงก์สั่งอาหารประจำโต๊ะไปแชร์ให้ผู้อื่นได้ทันที',
        },
        {
          question: 'ต้องซื้อเครื่อง POS ราคาแพงเพิ่มหรือไม่',
          answer:
            'ไม่จำเป็นครับ Table Tap ทำงานผ่านเว็บเบราว์เซอร์และติดตั้งแบบ PWA บนหน้าจอหลักของ Android, iPhone, แท็บเล็ต หรือโน้ตบุ๊กที่มีอยู่แล้วได้ทันที และหากต้องการพิมพ์ใบเสร็จ ยังรองรับเครื่องพิมพ์ความร้อน Wi-Fi / LAN ขนาด 58mm และ 80mm อีกด้วย',
        },
        {
          question: 'หากเปลี่ยนราคาเมนูหรือตั้งเป็น Sold Out ต้องพิมพ์การ์ด QR ใหม่ไหม',
          answer:
            'ไม่ต้องพิมพ์ใหม่เลยครับ เพราะ QR ของแต่ละโต๊ะเชื่อมกับลิงก์เมนูแบบเรียลไทม์ การเพิ่มเมนูใหม่ แก้ราคา/โปรโมชัน เปลี่ยนรูป หรือกด Sold Out จะอัปเดตบนมือถือลูกค้าทันทีโดยอัตโนมัติ',
        },
        {
          question: 'หากแพ็กเกจ Pro หมดอายุ ข้อมูลเมนู โต๊ะ และสถิติยอดขายจะหายหรือไม่',
          answer:
            'ข้อมูลร้านค้า ลิงก์สั่งออนไลน์ บันทึกค่าใช้จ่าย ประวัติออเดอร์ และสถิติยอดขาย Analytics เดิมจะไม่สูญหายครับ เมื่อแพ็กเกจ Pro หมดอายุ โต๊ะ เมนู และลิงก์ในโควตา Free รวมถึง Analytics วันนี้แบบเรียลไทม์ยังใช้งานได้ตามปกติ ส่วนรายงาน 7D/30D/All-Time, CSV Export การสร้างลิงก์เพิ่มเกินโควตา และรายการที่เกินโควตา Free จะถูกพักชั่วคราวโดยไม่ถูกลบจนกว่าจะต่ออายุ',
        },
        {
          question: 'Online Order Links ทำงานอย่างไร และจำกัดจำนวนเท่าไรในแพ็กเกจ Free/Pro',
          answer:
            'สามารถสร้างลิงก์สั่งอาหารแบบกำหนดวันหมดอายุได้สำหรับแชร์ทาง Facebook, LINE หรือแชตลูกค้า โดยลูกค้ากรอกชื่อ เบอร์โทร และที่อยู่จัดส่ง (หรือลิงก์ Google Maps) ได้ทันที แพ็กเกจ Free สร้างได้สูงสุด 4 ลิงก์ต่อร้าน และแพ็กเกจ Pro สร้างได้ไม่จำกัดครับ',
        },
        {
          question: 'ระบบบันทึกค่าใช้จ่าย (Expenses), Sales Analytics และ Safe Archive ทำงานอย่างไร',
          answer:
            'เจ้าของร้านบันทึกต้นทุนรายวันใน Expenses เพื่อดูยอดขายหักค่าใช้จ่ายเป็นกำไรสุทธิได้ทันที แพ็กเกจ Free ดูยอดขายและเมนูขายดีวันนี้ (Today) แบบเรียลไทม์ ส่วน Pro ปลดล็อกกราฟ 7D, 30D, All-Time และส่งออก CSV ในหน้า Order History สามารถใช้ Safe Archive ซ่อนบิลเก่าโดยไม่กระทบตัวเลขยอดขายใน Analytics เลยครับ',
        },
        {
          question: 'หน้าแรกและตัวแอปพลิเคชันใช้งานภาษาใด และพิมพ์เมนูเป็นภาษาไทยได้หรือไม่',
          answer:
            'หน้า Landing Page นี้รองรับ 3 ภาษา ได้แก่ เมียนมา (မြန်မာ) อังกฤษ และไทย ส่วนแดชบอร์ดร้านค้าและหน้าสั่งอาหารใช้ภาษาอังกฤษเป็นค่าเริ่มต้น โดยร้านค้าสามารถพิมพ์ชื่อเมนู หมวดหมู่ และข้อความหมายเหตุเป็นภาษาไทย เมียนมา หรืออังกฤษได้อย่างอิสระ',
        },
        {
          question: 'ชำระค่าแพ็กเกจ Pro ด้วย KBZPay (KPay) หรือ Wave Money ได้อย่างไร?',
          answer:
            'ทำได้ง่ายๆ ใน 3 ขั้นตอน: (1) เข้าสู่ระบบแดชบอร์ด Free และเปิด Admin Support Chat (2) ตรวจสอบบัญชี KBZPay หรือ Wave Money ทางการที่แอดมินยืนยัน แล้วโอนตามรอบรายเดือน รายปี หรือตลอดชีพ (3) ส่งสลิปที่เห็นยอดเงิน วันที่/เวลา และ Transaction ID ชัดเจนในแชท เพื่อให้แอดมินตรวจสอบและเปิดใช้งาน Pro ทันที ห้ามโอนให้บุคคลภายนอกทางแชทโซเชียลอื่นโดยเด็ดขาด',
        },
        {
          question: 'บริษัทใดเป็นผู้ให้บริการ และรองรับการขยายสาขาหรือติดต่อทีมช่วยเหลืออย่างไร',
          answer:
            'ให้บริการเชิงพาณิชย์โดย Simple Way Technology Company Limited พร้อมนโยบายครบทั้ง 4 ฉบับบนหน้านี้ แพ็กเกจ Pro รองรับการบริหารหลายสาขาในบัญชีเดียว และเจ้าของร้านทุกคนสามารถแชตติดต่อทีมงานได้โดยตรงผ่าน Support Chat ภายในแดชบอร์ด',
        },
      ],
      reassuranceText: 'ยังตัดสินใจอยู่ใช่ไหม? ทดลองเปิดร้านแบบ Free ได้ทันทีโดยไม่มีค่าใช้จ่าย',
      reassuranceCta: 'เริ่มต้นใช้งานฟรีวันนี้',
    },
    mobileStickyCta: {
      title: 'ลดต้นทุนพนักงาน เพิ่มกำไรร้าน',
      subtitle: 'แพ็กเกจฟรี • ไม่ต้องใช้บัตร',
      ctaLabel: 'เริ่มใช้ฟรี',
    },
    agreementModal: {
      title: 'ข้อตกลงและนโยบายการเปิดบัญชี',
      subtitle: 'Simple Way Technology Company Limited · Platform v2026-12',
      intro:
        'ก่อนเปิดใช้งานบัญชีร้านค้า Table Tap โปรดตรวจสอบและยืนยันการยอมรับนโยบายการใช้งานเชิงพาณิชย์ทั้ง 4 ฉบับด้านล่าง',
      checkboxLabel:
        'ข้าพเจ้าได้อ่านและตกลงที่จะปฏิบัติตามนโยบายความเป็นส่วนตัว ข้อกำหนดการใช้งาน นโยบายการชำระเงินและคืนเงิน และนโยบายการใช้งานที่เหมาะสมทุกประการ',
      agreeContinueBtn: 'ยอมรับและดำเนินการต่อด้วย Google',
      existingUserLink: 'มีบัญชีอยู่แล้วใช่ไหม? เข้าสู่ระบบด้วย Google โดยตรง',
      readFullBtn: 'อ่านฉบับเต็ม',
      backBtn: 'กลับไปยังหน้ายอมรับข้อตกลง',
      closeBtn: 'ปิด',
    },
    footer: {
      attribution: '© Simple Way Technology Company Limited',
      commercialRights: 'สงวนลิขสิทธิ์ · Commercial Hospitality SaaS',
      guestHint: 'ลูกค้าสามารถสแกนรหัส QR ที่โต๊ะเพื่อสั่งอาหารได้โดยตรง',
    },
  },
};

const STORAGE_KEY = 'tabletap_landing_lang';

export function getInitialLandingLang(): LandingLang {
  if (typeof window === 'undefined') return 'my';
  try {
    const params = new URLSearchParams(window.location.search);
    const qp = params.get('lang');
    if (qp === 'my' || qp === 'en' || qp === 'th') {
      return qp;
    }
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'my' || saved === 'en' || saved === 'th') {
      return saved;
    }
    const navLang = (navigator.language || '').toLowerCase();
    if (navLang.startsWith('my')) return 'my';
    if (navLang.startsWith('th')) return 'th';
    if (navLang.startsWith('en')) return 'en';
  } catch {
    // Ignore storage access errors
  }
  return 'my';
}

export function hasExplicitLandingLangParam(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const params = new URLSearchParams(window.location.search);
    const qp = params.get('lang');
    return qp === 'my' || qp === 'en' || qp === 'th';
  } catch {
    return false;
  }
}

export function saveLandingLang(lang: LandingLang): void {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // Ignore storage access errors
  }
}
