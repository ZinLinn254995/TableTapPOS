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
  clauses: PolicyClause[];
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
    headline: string;
    subheadline: string;
    primaryCta: string;
    secondaryNote: string;
    imageAlt: string;
    summaryStrip: Array<{
      value: string;
      label: string;
      detail: string;
    }>;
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
  pricing: {
    sectionLabel: string;
    heading: string;
    lead: string;
    freeName: string;
    freeTagline: string;
    proName: string;
    proTagline: string;
    freeCta: string;
    proCta: string;
    freeValue: string;
    perMonth: string;
    unlimited: string;
    formatYearly: (yearlyFormatted: string) => string;
    formatLifetime: (lifetimeFormatted: string) => string;
    formatShops: (count: number) => string;
    formatTables: (count: number) => string;
    formatDishes: (count: number) => string;
    formatGallery: (count: number, allowed: boolean) => string;
    featureServiceCalls: string;
    featureQrDownload: string;
    featureWhiteLabel: string;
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
    sectionLabel: string;
    heading: string;
    items: Array<{
      question: string;
      answer: string;
    }>;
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

export const LANDING_COPY: Record<LandingLang, LandingCopy> = {
  my: {
    langCode: 'my',
    htmlLang: 'my',
    ogLocale: 'my_MM',
    nativeName: 'မြန်မာ',
    seo: {
      title: 'Table Tap — ဒစ်ဂျစ်တယ် မီနူးနှင့် စားပွဲတင် QR အော်ဒါစနစ် | Simple Way Technology',
      description:
        'Simple Way Technology Company Limited မှ ဝန်ဆောင်မှုပေးသော Table Tap သည် စားသုံးသူများ အကောင့်မလိုဘဲ QR စကင်န်ဖတ်၍ မှာယူနိုင်သော စီးပွားဖြစ် ဒစ်ဂျစ်တယ် မီနူးစနစ် ဖြစ်ပါသည်။',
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
      eyebrow: 'Simple Way Technology Company Limited · စားသောက်ဆိုင်နှင့် ကော်ဖီဆိုင်သုံး QR မီနူးစနစ်',
      headline: 'စားပွဲပေါ်က QR ကို စကင်န်ဖတ်ပြီး ချက်ချင်းမှာယူနိုင်မည့် ဒစ်ဂျစ်တယ် မီနူးစနစ်',
      subheadline:
        'ဧည့်သည်များ App ဒေါင်းလုဒ်ဆွဲရန်၊ အကောင့်ဖွင့်ရန် မလိုဘဲ မီနူးကြည့်ရှု မှာယူနိုင်ပါသည်။ ဆိုင်ရှင်များအနေဖြင့် မီးဖိုချောင် အော်ဒါများ၊ စားပွဲ QR ကတ်များနှင့် ဆိုင်ခွဲများကို တစ်နေရာတည်းမှ အချိန်နှင့်တပြေးညီ စီမံနိုင်ပါသည်။',
      primaryCta: 'Google ဖြင့် စတင်အသုံးပြုရန်',
      secondaryNote: 'Simple Way Technology Company Limited မှ စီးပွားဖြစ် ဝန်ဆောင်မှုပေးသည်',
      imageAlt: 'Table Tap စားပွဲတင် QR မီနူးနှင့် အစားအသောက်ပွဲတော်ပြင်ဆင်ထားပုံ',
      summaryStrip: [
        {
          value: '0s',
          label: 'ဧည့်သည် အကောင့်ဖွင့်ရန် မလို',
          detail: 'QR စကင်န်ဖတ်ရုံဖြင့် မီနူးဖွင့်ပြီး မှာယူနိုင်သည်',
        },
        {
          value: '80mm',
          label: 'Wi-Fi / LAN ဘောက်ချာပရင့်',
          detail: 'Order History မှ 58mm / 80mm Thermal Printer ဖြင့် ထုတ်နိုင်သည်',
        },
        {
          value: '5',
          label: 'မီးဖိုချောင် အဆင့်ဆင့် ပြသမှု',
          detail: 'Pending မှ Paid အထိ အချိန်နှင့်တပြေးညီ ချိတ်ဆက်မှု',
        },
        {
          value: 'QR',
          label: 'ပရင့်ထုတ်ရန် အသင့်ကတ်များ',
          detail: 'စားပွဲနံပါတ်အလိုက် QR ကတ်များ အလိုအလျောက် ထုတ်ပေးသည်',
        },
      ],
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
          title: 'အချိန်နှင့်တပြေးညီ မီးဖိုချောင် အော်ဒါဘုတ်',
          description:
            'အော်ဒါအသစ်ဝင်လာသည်နှင့် အသံဖြင့် အချက်ပေးပြီး Pending, Preparing, Ready, Served နှင့် Paid အဆင့်များအဖြစ် ဧည့်သည်ဘက်သို့ပါ တစ်ပြိုင်နက် ပြသပေးပါသည်။',
          meta: 'အသံအချက်ပေးစနစ် · အော်ဒါအဆင့် ချက်ချင်းပြောင်းလဲမှု',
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
          title: 'ဆိုင်ခွဲများစွာနှင့် ဓာတ်ပုံပြခန်း စီမံခန့်ခွဲမှု',
          description:
            'Google အကောင့်တစ်ခုတည်းဖြင့် ဆိုင်ခွဲများစွာကို တစ်ပြိုင်နက် စီမံနိုင်ပြီး ဟင်းပွဲဓာတ်ပုံများကိုလည်း ကိုယ်တိုင်စိတ်ကြိုက် တင်သိမ်းထားနိုင်ပါသည်။',
          meta: 'ဆိုင်ခွဲစီမံခန့်ခွဲမှု · ကိုယ်ပိုင်မီနူးဓာတ်ပုံပြခန်း',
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
    pricing: {
      sectionLabel: 'ပွင့်လင်းမြင်သာသော စျေးနှုန်း',
      heading: 'ဆိုင်သေးမှ ဆိုင်ခွဲကြီးများအထိ သင့်တော်သော အစီအစဉ်ကို ရွေးချယ်ပါ',
      lead: 'Admin Plan Setting မှ သတ်မှတ်ထားသော စျေးနှုန်းနှင့် ကန့်သတ်ချက်များအတိုင်း အချိန်နှင့်တပြေးညီ ပြသပေးပါသည်။',
      freeName: 'Free Plan (အခမဲ့)',
      freeTagline: 'ဆိုင်အသစ်စတင်သူများနှင့် စမ်းသပ်အသုံးပြုလိုသူများအတွက်',
      proName: 'Pro Plan',
      proTagline: 'စားပွဲနှင့် မီနူးအကန့်အသတ်မရှိ လိုအပ်သော ဆိုင်များအတွက်',
      freeCta: 'အခမဲ့ စတင်ရန်',
      proCta: 'Pro ဖြင့် စတင်ရန်',
      freeValue: 'အခမဲ့',
      perMonth: '/ လ',
      unlimited: 'အကန့်အသတ်မရှိ',
      formatYearly: (yearlyFormatted) => `နှစ်စဉ်ပေးချေပါက ${yearlyFormatted} / နှစ်`,
      formatLifetime: (lifetimeFormatted) => `တစ်သက်တာ (Lifetime) ${lifetimeFormatted} · တစ်ကြိမ်တည်း`,
      formatShops: (count) =>
        count < 0 ? 'ဆိုင်ခွဲအရေအတွက် အကန့်အသတ်မရှိ' : `ဆိုင် ${count} ဆိုင်အထိ ဖွင့်လှစ်စီမံခွင့်`,
      formatTables: (count) =>
        count < 0 ? 'စားပွဲအရေအတွက် အကန့်အသတ်မရှိ QR ထုတ်နိုင်မှု' : `တစ်ဆိုင်လျှင် စားပွဲ ${count} ဝိုင်းအထိ QR ထုတ်နိုင်မှု`,
      formatDishes: (count) =>
        count < 0 ? 'ဟင်းပွဲအရေအတွက် အကန့်အသတ်မရှိ' : `တစ်ဆိုင်လျှင် ဟင်းပွဲ ${count} မျိုးအထိ`,
      formatGallery: (count, allowed) =>
        !allowed
          ? 'အခြေခံ မီနူးဓာတ်ပုံများသာ အသုံးပြုနိုင်မှု'
          : count < 0
            ? 'ကိုယ်ပိုင်မီနူးဓာတ်ပုံ အကန့်အသတ်မရှိ တင်နိုင်မှု'
            : `ကိုယ်ပိုင်မီနူးဓာတ်ပုံ ${count} ပုံအထိ တင်နိုင်မှု`,
      featureServiceCalls: 'ဧည့်သည် စားပွဲဝန်ဆောင်မှုခေါ်ဆိုခလုတ် (Call Staff)',
      featureQrDownload: 'စားပွဲတင် QR ကတ် ဒေါင်းလုဒ်နှင့် ပရင့်ထုတ်နိုင်မှု',
      featureWhiteLabel: 'White-label ဧည့်သည် မီနူးစာမျက်နှာ',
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
        { label: 'ဒေတာသီးခြားလုံခြုံမှု', value: 'ဆိုင်ရှင်အလိုက် သီးခြား Tenant Isolation' },
      ],
    },
    policiesSection: {
      sectionLabel: 'စည်းမျဉ်းနှင့် မူဝါဒများ (Policies & Legal)',
      heading: 'စီးပွားဖြစ် အသုံးပြုသူများအတွက် ရှင်းလင်းသော မူဝါဒများ',
      lead: 'ဝန်ဆောင်မှု အသုံးပြုသူ ဆိုင်ရှင်များနှင့် ဧည့်သည်များအတွက် ဒေတာလုံခြုံရေး၊ စည်းကမ်းသတ်မှတ်ချက်၊ ငွေပေးချေမှုနှင့် ပြန်အမ်းငွေ မူဝါဒများကို အပြည့်အစုံ ဖတ်ရှုနိုင်ပါသည်။',
      readAction: 'အပြည့်အစုံ ဖတ်ရှုရန်',
      closeLabel: 'ပိတ်မည်',
      documents: {
        privacy: {
          id: 'privacy',
          title: 'ကိုယ်ရေးအချက်အလက် မူဝါဒ (Privacy Policy)',
          shortSummary: 'ဆိုင်ရှင် Google အကောင့်ဒေတာနှင့် ဧည့်သည်အော်ဒါအချက်အလက်များကို လုံခြုံစွာ ထိန်းသိမ်းပုံ',
          effectiveLabel: 'Simple Way Technology Company Limited · Privacy Policy',
          clauses: [
            {
              heading: '၁။ စုဆောင်းသော အချက်အလက်များ',
              body: 'ဆိုင်ရှင်များအနေဖြင့် Google Sign-In ဖြင့် ဝင်ရောက်သည့်အခါ အမည်နှင့် အီးမေးလ်လိပ်စာတို့ကို အကောင့်အတည်ပြုရန်နှင့် ဆိုင်စီမံခန့်ခွဲရန်အတွက်သာ သိမ်းဆည်းပါသည်။ ဧည့်သည်များသည် QR စကင်န်ဖတ်၍ မှာယူရာတွင် ကိုယ်ရေးအကောင့်ဖွင့်ရန် မလိုအပ်ဘဲ မှာယူသည့် ဟင်းပွဲနှင့် စားပွဲနံပါတ်ကိုသာ သက်ဆိုင်ရာဆိုင်၏ မီးဖိုချောင်သို့ ပေးပို့ပါသည်။',
            },
            {
              heading: '၂။ ဒေတာအသုံးပြုမှုနှင့် ပြင်ပသို့ မမျှဝေခြင်း',
              body: 'စုဆောင်းထားသော ဆိုင်မီနူး၊ အော်ဒါမှတ်တမ်းနှင့် Support Chat အချက်အလက်များကို ဝန်ဆောင်မှုပေးရန်နှင့် နည်းပညာပံ့ပိုးမှုပေးရန်အတွက်သာ အသုံးပြုပါသည်။ မည်သည့် ပြင်ပကြော်ငြာကုမ္ပဏီ သို့မဟုတ် တတိယအဖွဲ့အစည်းထံသို့မျှ ရောင်းချခြင်း၊ ငှားရမ်းခြင်း မပြုပါ။',
            },
            {
              heading: '၃။ ဒေတာပိုင်ဆိုင်မှုနှင့် ဖျက်ပစ်ပိုင်ခွင့်',
              body: 'ဆိုင်ရှင်များသည် မိမိတို့ထည့်သွင်းထားသော ဆိုင်အချက်အလက်၊ မီနူးနှင့် စားပွဲဒေတာများကို အပြည့်အဝ ပိုင်ဆိုင်ပါသည်။ Settings > My Restaurants မှတစ်ဆင့် မလိုအပ်တော့သော ဆိုင်နှင့် ယင်းဆိုင်အောက်ရှိ ဒေတာအားလုံးကို အချိန်မရွေး အပြီးတိုင် ဖျက်ပစ်နိုင်ပါသည်။',
            },
            {
              heading: '၄။ လုံခြုံရေးနှင့် Browser Local Storage',
              body: 'စနစ်တစ်ခုလုံးကို HTTPS စာဝှက်စနစ်နှင့် Firebase Authentication လုံခြုံရေးစည်းမျဉ်းများဖြင့် ကာကွယ်ထားပါသည်။ Landing Page ဘာသာစကားရွေးချယ်မှု၊ Theme နှင့် ဧည့်သည်အော်ဒါမှတ်တမ်း အတိုချုပ်တို့ကိုသာ Browser ၏ localStorage တွင် ယာယီသိမ်းဆည်းပါသည်။',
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
              body: 'Simple Way Technology Company Limited သည် စာရင်းသွင်းအသုံးပြုသူ ဆိုင်ရှင်များအား ရွေးချယ်ထားသော Free သို့မဟုတ် Pro Plan ကန့်သတ်ချက်များအတွင်း Table Tap စနစ်ကို စီးပွားဖြစ် ဆိုင်လုပ်ငန်းများတွင် အသုံးပြုခွင့် ပေးအပ်ပါသည်။ Application စနစ်မျက်နှာပြင်တစ်ခုလုံးကို English Default ဘာသာစကားဖြင့် တည်ဆောက်ထားပြီး ဆိုင်ရှင်များအနေဖြင့် မီနူးအမည်များကို မိမိတို့နှစ်သက်ရာ ဘာသာစကားဖြင့် ထည့်သွင်းအသုံးပြုနိုင်ပါသည်။',
            },
            {
              heading: '၂။ ဆိုင်ရှင်၏ တာဝန်ဝတ္တရားများ',
              body: 'ဆိုင်ရှင်သည် မီနူးပါ အစားအသောက်အမည်များ၊ ဈေးနှုန်းများ၊ ဓာတ်ပုံမူပိုင်ခွင့်များ၊ အစားအသောက်ဘေးကင်းရေးနှင့် သက်ဆိုင်ရာ အခွန်အခဥပဒေများကို လိုက်နာဆောင်ရွက်ရန် တာဝန်ရှိပါသည်။ မိမိ Google အကောင့်လုံခြုံရေးကိုလည်း ကိုယ်တိုင်ထိန်းသိမ်းရပါမည်။',
            },
            {
              heading: '၃။ စနစ်အဆင့်မြှင့်တင်မှုနှင့် ဝန်ဆောင်မှုရပ်ဆိုင်းခြင်း',
              body: 'ကုမ္ပဏီသည် စနစ်ပိုင်းဆိုင်ရာ တိုးတက်ကောင်းမွန်စေရန် အဆင့်မြှင့်တင်မှုများ ပြုလုပ်ပိုင်ခွင့်ရှိပါသည်။ စည်းကမ်းချက် ချိုးဖောက်မှု သို့မဟုတ် တရားမဝင်လုပ်ငန်းများတွင် အသုံးပြုကြောင်း တွေ့ရှိပါက အသုံးပြုခွင့်ကို ယာယီ သို့မဟုတ် အပြီးတိုင် ရပ်ဆိုင်းနိုင်ပါသည်။',
            },
            {
              heading: '၄။ မူပိုင်ခွင့်နှင့် တာဝန်ခံမှုကန့်သတ်ချက်',
              body: 'Table Tap ဆော့ဖ်ဝဲလ်၊ ဒီဇိုင်းနှင့် စနစ်နည်းပညာများ၏ မူပိုင်ခွင့်အားလုံးကို Simple Way Technology Company Limited က ပိုင်ဆိုင်ပါသည်။ စနစ်အသုံးပြုမှုကြောင့် ဖြစ်ပေါ်လာနိုင်သည့် မမျှော်မှန်းနိုင်သော ဆုံးရှုံးမှုများအတွက် တာဝန်ခံမှုသည် လက်ရှိသက်တမ်းအတွင်း ပေးချေထားသော ဝန်ဆောင်မှုကြေး ပမာဏထက် မကျော်လွန်စေရပါ။',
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
              body: 'Free နှင့် Pro Plan တို့၏ လစဉ်၊ နှစ်စဉ်နှင့် တစ်သက်တာ (Lifetime) ဈေးနှုန်းများအပြင် ကန့်သတ်ချက်များကို Admin Plan Settings မှ သတ်မှတ်ထားသည့်အတိုင်း Landing Page နှင့် Settings တို့တွင် ပွင့်လင်းမြင်သာစွာ ဖော်ပြထားပါသည်။',
            },
            {
              heading: '၂။ Pro Plan ဖွင့်လှစ်ခြင်းနှင့် သက်တမ်းကုန်ဆုံးခြင်း',
              body: 'Pro Plan (လစဉ် / နှစ်စဉ် / Lifetime) အသုံးပြုလိုပါက Dashboard အတွင်းရှိ Admin Support Chat မှတစ်ဆင့် ငွေပေးချေမှုအတည်ပြုပြီး ချက်ချင်းဖွင့်လှစ်နိုင်ပါသည်။ လစဉ် သို့မဟုတ် နှစ်စဉ် Pro သက်တမ်းကုန်ဆုံးသည့်အခါ ထည့်သွင်းထားသော ဆိုင်၊ စားပွဲနှင့် ဟင်းပွဲဒေတာများကို မဖျက်ပစ်ဘဲ Free Plan ကန့်သတ်ချက်အတွင်းသာ ဆက်လက်ဖွင့်လှစ်ပေးပြီး ကျော်လွန်နေသော အပိုဆိုင်/စားပွဲ/ဟင်းပွဲများကို သက်တမ်းပြန်မတိုးမချင်း ယာယီပိတ်ထားပေးမည်ဖြစ်ပါသည်။',
            },
            {
              heading: '၃။ ပယ်ဖျက်ခြင်းနှင့် ငွေပြန်အမ်းခြင်း စည်းမျဉ်း',
              body: 'နောက်လ/နောက်နှစ် သက်တမ်းတိုးခြင်းကို အချိန်မရွေး ရပ်နားနိုင်ပါသည်။ စနစ်ချို့ယွင်းချက်ကြောင့် ဝန်ဆောင်မှုကို အသုံးမပြုနိုင်သည့် ကိစ္စရပ်များတွင် ငွေပေးချေပြီး ၇ ရက်အတွင်း Admin Support Chat မှတစ်ဆင့် ငွေပြန်အမ်းရန် တောင်းဆိုစစ်ဆေးနိုင်ပါသည်။ ဝန်ဆောင်မှု စတင်အသုံးပြုပြီးနောက် စိတ်ပြောင်း၍ ပယ်ဖျက်ခြင်းအတွက် ကျန်ရှိရက်များကို ငွေပြန်အမ်းမည် မဟုတ်ပါ။',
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
              body: 'Table Tap ကို တရားဝင် စားသောက်ဆိုင်များ၊ ကော်ဖီဆိုင်များ၊ လက်ဖက်ရည်ဆိုင်များ၊ Bar နှင့် Food Court လုပ်ငန်းများတွင် ဧည့်သည်မီနူးနှင့် အော်ဒါစီမံခန့်ခွဲမှုအတွက် အသုံးပြုရန် ရည်ရွယ်ပါသည်။',
            },
            {
              heading: '၂။ တားမြစ်ထားသော လုပ်ဆောင်ချက်များ',
              body: 'တရားမဝင် ပစ္စည်းများ ရောင်းချခြင်း၊ မသင့်တော်သော ဓာတ်ပုံ/စာသားများ တင်ခြင်း၊ Plan ကန့်သတ်ချက်များကို နည်းပညာဖြင့် ကျော်လွှားရန် ကြိုးပမ်းခြင်းနှင့် Server ဝန်ပိစေမည့် Spam အော်ဒါပို့ခြင်းများကို တင်းကျပ်စွာ တားမြစ်ပါသည်။',
            },
            {
              heading: '၃။ စီးပွားဖြစ် နည်းပညာပံ့ပိုးမှု',
              body: 'ဆိုင်အသစ်ဖွင့်လှစ်ခြင်း၊ QR ပရင့်ထုတ်ခြင်း၊ Plan အဆင့်မြှင့်ခြင်းနှင့် အသုံးပြုပုံ မေးမြန်းလိုသည်များအတွက် Dashboard အတွင်းရှိ တိုက်ရိုက် Admin Support Chat မှတစ်ဆင့် ဆက်သွယ်အကူအညီ ရယူနိုင်ပါသည်။',
            },
          ],
        },
      },
    },
    faq: {
      sectionLabel: 'မကြာခဏ မေးလေ့ရှိသော မေးခွန်းများ',
      heading: 'သိလိုသည်များကို ရှင်းလင်းစွာ ဖတ်ရှုနိုင်ပါသည်',
      items: [
        {
          question: 'ဧည့်သည်များ အစားအသောက်မှာယူရန် App ဒေါင်းလုဒ်ဆွဲရန် လိုအပ်ပါသလား။',
          answer:
            'မလိုအပ်ပါ။ ဧည့်သည်များသည် မည်သည့်စမတ်ဖုန်းကင်မရာဖြင့်မဆို စားပွဲပေါ်ရှိ QR ကုဒ်ကို စကင်န်ဖတ်လိုက်ရုံဖြင့် Web browser မှတစ်ဆင့် မီနူးကြည့်ရှုပြီး ချက်ချင်းမှာယူနိုင်ပါသည်။',
        },
        {
          question: 'Landing Page နှင့် App စနစ်တွင် မည်သည့် ဘာသာစကားကို အသုံးပြုထားပါသလဲ။',
          answer:
            'ဤ Landing Page ကိုသာ မြန်မာ၊ English နှင့် ထိုင်း (ไทย) ဘာသာစကား ၃ မျိုးဖြင့် ဖတ်ရှုနိုင်ရန် ပံ့ပိုးထားပါသည်။ Table Tap Application စနစ်အတွင်းပိုင်း (Dashboard နှင့် ဧည့်သည်မီနူးစနစ်) မှာမူ English Default ဘာသာစကား တစ်မျိုးတည်းဖြင့်သာ အလုပ်လုပ်ပါသည်။ သို့သော် ဟင်းပွဲအမည်နှင့် မှတ်ချက်များကို မိမိတို့နှစ်သက်ရာ ဘာသာစကားဖြင့် ရေးသားနိုင်ပါသည်။',
        },
        {
          question: 'မည်သည့်ကုမ္ပဏီမှ ဝန်ဆောင်မှုပေးပြီး မူဝါဒများ မည်သို့ရှိပါသလဲ။',
          answer:
            'Simple Way Technology Company Limited မှ စီးပွားဖြစ် ဝန်ဆောင်မှုပေးထားခြင်းဖြစ်ပြီး Privacy Policy, Terms of Service, Billing & Refund Policy နှင့် Acceptable Use Policy များကို ဤစာမျက်နှာတွင် အပြည့်အစုံ ဖတ်ရှုနိုင်ပါသည်။',
        },
        {
          question: 'ဖုန်းတွင် App အဖြစ် ထည့်သွင်းအသုံးပြုနိုင်ပါသလား။',
          answer:
            'ရပါသည်။ Table Tap သည် PWA စနစ်ဖြင့် တည်ဆောက်ထားသောကြောင့် Android, iOS နှင့် ကွန်ပျူတာ Browser များတွင် Home Screen ပေါ်သို့ တိုက်ရိုက် Install လုပ်၍ အသုံးပြုနိုင်ပါသည်။',
        },
      ],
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
        'Table Tap by Simple Way Technology Company Limited offers instant QR table menus, real-time kitchen ordering, printable table QR cards, and thermal receipt printing.',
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
      eyebrow: 'Simple Way Technology Company Limited · QR Table Ordering & Kitchen Sync',
      headline: 'QR table ordering that works the instant guests sit down.',
      subheadline:
        'Customers scan the table QR code to browse dishes, customize notes, and order without creating an account. Owners manage digital menus, printable QR cards, and live kitchen tickets from one clean workspace.',
      primaryCta: 'Continue with Google',
      secondaryNote: 'Commercial SaaS platform provided by Simple Way Technology Company Limited',
      imageAlt: 'Restaurant dining table featuring Table Tap QR menu standee and freshly served noodle dishes',
      summaryStrip: [
        {
          value: '0s',
          label: 'Zero Guest Sign-Up',
          detail: 'Scan table QR and order straight from any mobile browser',
        },
        {
          value: '80mm',
          label: 'Thermal Voucher Print',
          detail: 'Print 58mm / 80mm receipts directly via Wi-Fi or LAN printers',
        },
        {
          value: '5',
          label: 'Live Kitchen Stages',
          detail: 'Synced from Pending through Preparing, Ready, Served, and Paid',
        },
        {
          value: 'QR',
          label: 'Print-Ready Tent Cards',
          detail: 'Generate and print table-specific QR standees in seconds',
        },
      ],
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
          title: 'Real-Time Kitchen Order Board',
          description:
            'New orders arrive with audible alerts and move cleanly across Pending, Preparing, Ready, Served, and Paid while updating the diner’s live order receipt automatically.',
          meta: 'Live status stream · Audio chimes · Instant updates',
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
          title: 'Multi-Branch Control & Custom Photo Gallery',
          description:
            'Operate multiple restaurant or cafe branches under a single Google owner sign-in, with a reusable dish photo gallery and flexible currency settings.',
          meta: 'Multi-shop switcher · Reusable gallery · MMK, THB, USD',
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
    pricing: {
      sectionLabel: 'Transparent Plans',
      heading: 'Start free, upgrade only when your tables grow',
      lead: 'Prices and limits sync directly with the Admin Dashboard Plan Settings in real time.',
      freeName: 'Free Plan',
      freeTagline: 'Ideal for single cafes and testing live table QR ordering',
      proName: 'Pro Plan',
      proTagline: 'Built for busy restaurants and multi-branch hospitality teams',
      freeCta: 'Start Free with Google',
      proCta: 'Launch with Google',
      freeValue: 'Free',
      perMonth: '/ month',
      unlimited: 'Unlimited',
      formatYearly: (yearlyFormatted) => `Or ${yearlyFormatted} billed yearly`,
      formatLifetime: (lifetimeFormatted) => `Or ${lifetimeFormatted} one-time Lifetime`,
      formatShops: (count) =>
        count < 0 ? 'Unlimited restaurants or branches' : `Up to ${count} ${count === 1 ? 'restaurant' : 'restaurants'}`,
      formatTables: (count) =>
        count < 0 ? 'Unlimited QR-enabled tables' : `Up to ${count} QR tables / shop`,
      formatDishes: (count) =>
        count < 0 ? 'Unlimited digital menu items' : `Up to ${count} dishes / shop`,
      formatGallery: (count, allowed) =>
        !allowed
          ? 'Starter gallery photos only'
          : count < 0
            ? 'Unlimited custom gallery photos'
            : `Up to ${count} custom gallery photos`,
      featureServiceCalls: 'Guest "Call Staff" service alerts',
      featureQrDownload: 'Print-ready table QR card downloads',
      featureWhiteLabel: 'White-label guest menu experience',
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
        { label: 'Data Isolation', value: 'Per-Owner Tenant Security & Rules' },
      ],
    },
    policiesSection: {
      sectionLabel: 'Legal & Commercial Policies',
      heading: 'Clear governance for commercial merchants and guests',
      lead: 'Review our complete Privacy Policy, Terms of Service, Billing & Refund Policy, and Acceptable Use standards before deploying across your dining rooms.',
      readAction: 'Read Policy',
      closeLabel: 'Close',
      documents: {
        privacy: {
          id: 'privacy',
          title: 'Privacy Policy',
          shortSummary: 'How we protect owner account credentials, shop catalogs, and accountless guest orders.',
          effectiveLabel: 'Simple Way Technology Company Limited · Privacy Policy',
          clauses: [
            {
              heading: '1. Information We Collect',
              body: 'When shop owners sign in via Google Authentication, we store their verified name and email address solely for account identity, multi-branch ownership, and subscription management. Dining guests do not create accounts; only table codes, ordered items, and optional kitchen notes are transmitted to the restaurant.',
            },
            {
              heading: '2. Purpose & Non-Disclosure',
              body: 'Merchant menus, order tickets, and support conversations are used strictly to operate Table Tap services and provide customer support. Simple Way Technology Company Limited never sells, rents, or brokers merchant or diner data to third-party advertisers.',
            },
            {
              heading: '3. Data Ownership & Permanent Deletion',
              body: 'Merchants retain full ownership of their restaurant profiles, menus, and operational order records. Owners can permanently delete any restaurant and its associated subcollections (menu items, tables, orders, service requests, and customer history) at any time from Settings > My Restaurants.',
            },
            {
              heading: '4. Encryption & Local Storage',
              body: 'All traffic uses HTTPS encryption with server-enforced Firestore security rules. Browser localStorage is used strictly for landing page language selection, interface theme preferences, and temporary guest receipt tracking.',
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
              body: 'Simple Way Technology Company Limited grants subscribing merchants a non-exclusive, non-transferable license to use the Table Tap web application across the number of shops, tables, menu items, and features permitted by their active Free or Pro plan. The application interface operates in English by default, while merchants may enter menu items and notes in any Unicode script.',
            },
            {
              heading: '2. Merchant Obligations',
              body: 'Merchants are solely responsible for menu item accuracy, displayed pricing, local tax compliance, food safety disclosures, and ensuring they hold rights to uploaded food photography. Owners are responsible for securing access to their Google sign-in credentials.',
            },
            {
              heading: '3. Service Updates & Account Enforcement',
              body: 'We continuously maintain and improve platform reliability. Simple Way Technology Company Limited reserves the right to suspend or terminate accounts engaged in unlawful commerce, fraud, or attempts to circumvent plan limits or security controls.',
            },
            {
              heading: '4. Intellectual Property & Limitation of Liability',
              body: 'All platform software, interface systems, and trademarks belong to Simple Way Technology Company Limited. To the maximum extent permitted by law, total aggregate liability for any claim arising out of commercial service use shall not exceed the subscription fees paid during the active billing cycle.',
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
              body: 'Monthly, yearly, and one-time Lifetime pricing in MMK, along with shop, table, menu item, and gallery quotas, reflect the active rates published in the platform Admin Plan Settings.',
            },
            {
              heading: '2. Activation, Renewal & Expiry',
              body: 'Pro plan upgrades (Monthly, Yearly, or Lifetime) are confirmed directly through the in-dashboard Admin Support Chat. If a timed paid period expires without renewal, all existing restaurant records stay safely preserved while guest ordering stays within Free plan limits and excess shops, tables, or dishes remain temporarily paused until renewal.',
            },
            {
              heading: '3. Cancellation & Refunds',
              body: 'Merchants may choose not to renew at the end of any billing cycle. Refund requests are honored within 7 calendar days of activation if a verified platform defect prevents core ordering functionality. Change-of-mind cancellations after commercial service activation are non-refundable for the current cycle.',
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
              body: 'Table Tap is designed exclusively for legitimate restaurants, cafes, teahouses, bars, bakeries, and food courts operating dine-in or pickup QR ordering.',
            },
            {
              heading: '2. Prohibited Conduct',
              body: 'Users must not list prohibited or illegal goods, upload abusive media, conduct automated scraping, generate fake spam orders, or attempt unauthorized access to another merchant’s tenant data.',
            },
            {
              heading: '3. Commercial Merchant Support',
              body: 'Signed-in merchants receive direct onboarding assistance, plan upgrade processing, and technical issue resolution via the built-in Support Chat inside the Owner Dashboard.',
            },
          ],
        },
      },
    },
    faq: {
      sectionLabel: 'Frequently Asked Questions',
      heading: 'Everything owners ask before getting started',
      items: [
        {
          question: 'Do guests need to download an app or create an account to order?',
          answer:
            'No. Customers scan your table QR code using their phone camera, view the live digital menu in their browser, customize notes, and place orders directly without signing up.',
        },
        {
          question: 'Which languages are used on the landing page versus inside the app?',
          answer:
            'Only this landing page is presented in Myanmar (မြန်မာ), English, and Thai (ไทย) for regional visitors. The Table Tap application itself (Owner Dashboard, Kitchen Board, and Guest Ordering interface) uses English by default, while supporting Unicode text so restaurants can enter menu items in any language.',
        },
        {
          question: 'Which company operates Table Tap and what policies apply?',
          answer:
            'Table Tap is operated commercially by Simple Way Technology Company Limited. You can review our full Privacy Policy, Terms of Service, Billing & Refund Policy, and Acceptable Use Policy directly on this page.',
        },
        {
          question: 'Can I install Table Tap as an app on Android, iPhone, or desktop?',
          answer:
            'Yes. Table Tap is an installable Progressive Web App (PWA), so owners and kitchen staff can add it directly to their home screen or desktop.',
        },
      ],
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
        'Table Tap โดย Simple Way Technology Company Limited ให้บริการเมนูดิจิทัลผ่าน QR โต๊ะอาหาร ส่งออเดอร์เข้าครัวแบบเรียลไทม์ พร้อมการ์ด QR และระบบพิมพ์บิลความร้อน',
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
      eyebrow: 'Simple Way Technology Company Limited · ระบบเมนู QR และจัดการครัวเรียลไทม์',
      headline: 'เมนูดิจิทัลสแกน QR ที่โต๊ะ สั่งอาหารได้ทันทีโดยไม่ต้องสมัครสมาชิก',
      subheadline:
        'ลูกค้าเพียงสแกน QR บนโต๊ะเพื่อดูเมนูและส่งออเดอร์ได้ทันที เจ้าของร้านจัดการเมนู พิมพ์การ์ด QR ประจำโต๊ะ และติดตามสถานะครัวแบบเรียลไทม์ได้ครบในหน้าจอเดียว',
      primaryCta: 'เริ่มต้นด้วย Google',
      secondaryNote: 'แพลตฟอร์ม SaaS เชิงพาณิชย์โดย Simple Way Technology Company Limited',
      imageAlt: 'โต๊ะอาหารพร้อมป้ายตั้งสแกน QR เมนูของ Table Tap และอาหารจานพิเศษ',
      summaryStrip: [
        {
          value: '0s',
          label: 'ลูกค้าไม่ต้องสมัครบัญชี',
          detail: 'สแกน QR บนโต๊ะและสั่งอาหารผ่านเบราว์เซอร์ได้ทันที',
        },
        {
          value: '80mm',
          label: 'พิมพ์บิลความร้อน Wi-Fi / LAN',
          detail: 'สั่งพิมพ์ใบเสร็จขนาด 58mm / 80mm จากประวัติออเดอร์ได้ทันที',
        },
        {
          value: '5',
          label: 'สถานะครัวแบบเรียลไทม์',
          detail: 'ซิงก์สถานะตั้งแต่รอดำเนินการ ปรุง เสิร์ฟ จนถึงชำระเงิน',
        },
        {
          value: 'QR',
          label: 'การ์ด QR พร้อมพิมพ์',
          detail: 'สร้างและสั่งพิมพ์ป้าย QR แยกตามหมายเลขโต๊ะได้ทันที',
        },
      ],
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
          title: 'บอร์ดรับออเดอร์ในครัวแบบเรียลไทม์',
          description:
            'แจ้งเตือนด้วยเสียงเมื่อมีออเดอร์ใหม่ พร้อมอัปเดตสถานะ รอรับ กำลังทำ พร้อมเสิร์ฟ เสิร์ฟแล้ว และชำระเงิน ไปยังหน้าจอลูกค้าโดยอัตโนมัติ',
          meta: 'เสียงแจ้งเตือน · อัปเดตสถานะทันที · เชื่อมต่อหน้าร้าน',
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
          title: 'จัดการหลายสาขาและคลังภาพอาหารส่วนตัว',
          description:
            'ดูแลร้านอาหารหรือคาเฟ่หลายสาขาภายใต้บัญชี Google เดียว พร้อมคลังภาพอาหารส่วนตัวและตัวเลือกสกุลเงินที่ยืดหยุ่น',
          meta: 'สลับสาขาได้ทันที · คลังภาพเมนู · รองรับ MMK, THB, USD',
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
    pricing: {
      sectionLabel: 'แพ็กเกจที่ชัดเจน',
      heading: 'เริ่มต้นใช้งานฟรี และอัปเกรดเมื่อร้านเติบโต',
      lead: 'ราคาและเงื่อนไขแพ็กเกจซิงก์ตรงจากการตั้งค่า Plan ใน Admin Dashboard แบบเรียลไทม์',
      freeName: 'Free Plan (ฟรี)',
      freeTagline: 'เหมาะสำหรับร้านขนาดเล็กและผู้ที่ต้องการทดลองระบบ QR เมนู',
      proName: 'Pro Plan',
      proTagline: 'สำหรับร้านอาหารที่มีลูกค้าหนาแน่นและต้องการขยายหลายสาขา',
      freeCta: 'เริ่มต้นใช้งานฟรี',
      proCta: 'เริ่มต้นใช้งาน Pro',
      freeValue: 'ฟรี',
      perMonth: '/ เดือน',
      unlimited: 'ไม่จำกัด',
      formatYearly: (yearlyFormatted) => `หรือแบบรายปี ${yearlyFormatted} / ปี`,
      formatLifetime: (lifetimeFormatted) => `หรือแบบตลอดชีพ (Lifetime) ${lifetimeFormatted}`,
      formatShops: (count) =>
        count < 0 ? 'จัดการร้านอาหารหรือสาขาได้ไม่จำกัด' : `จัดการร้านอาหารหรือสาขาได้สูงสุด ${count} แห่ง`,
      formatTables: (count) =>
        count < 0 ? 'สร้าง QR ประจำโต๊ะได้ไม่จำกัดจำนวน' : `สร้าง QR ได้สูงสุด ${count} โต๊ะ / ร้าน`,
      formatDishes: (count) =>
        count < 0 ? 'เพิ่มรายการเมนูได้ไม่จำกัด' : `เพิ่มรายการเมนูได้สูงสุด ${count} รายการ / ร้าน`,
      formatGallery: (count, allowed) =>
        !allowed
          ? 'ใช้ได้เฉพาะคลังภาพเริ่มต้น'
          : count < 0
            ? 'อัปโหลดภาพในคลังได้ไม่จำกัด'
            : `อัปโหลดภาพในคลังได้สูงสุด ${count} ภาพ`,
      featureServiceCalls: 'ปุ่มเรียกพนักงานและแจ้งเตือนโต๊ะแบบเรียลไทม์',
      featureQrDownload: 'ดาวน์โหลดและพิมพ์การ์ด QR ประจำโต๊ะ',
      featureWhiteLabel: 'หน้าเมนูลูกค้าแบบ White-label',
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
        { label: 'ความปลอดภัยข้อมูล', value: 'แยกข้อมูลร้านค้าแต่ละบัญชีอย่างเข้มงวด' },
      ],
    },
    policiesSection: {
      sectionLabel: 'นโยบายและข้อกำหนดทางกฎหมาย (Policies & Legal)',
      heading: 'นโยบายที่ชัดเจนสำหรับผู้ประกอบการและผู้ใช้บริการ',
      lead: 'ศึกษาข้อมูลครบถ้วนเกี่ยวกับนโยบายความเป็นส่วนตัว ข้อกำหนดการใช้งาน การชำระเงินและการคืนเงิน รวมถึงแนวทางการใช้งานที่เหมาะสม',
      readAction: 'อ่านรายละเอียด',
      closeLabel: 'ปิด',
      documents: {
        privacy: {
          id: 'privacy',
          title: 'นโยบายความเป็นส่วนตัว (Privacy Policy)',
          shortSummary: 'การปกป้องข้อมูลบัญชีเจ้าของร้าน รายการเมนู และข้อมูลคำสั่งซื้อของลูกค้า',
          effectiveLabel: 'Simple Way Technology Company Limited · Privacy Policy',
          clauses: [
            {
              heading: '1. ข้อมูลที่เราจัดเก็บ',
              body: 'เมื่อเจ้าของร้านเข้าสู่ระบบด้วย Google ระบบจะจัดเก็บชื่อและอีเมลเพื่อยืนยันตัวตนและจัดการสิทธิ์ร้านค้าเท่านั้น สำหรับลูกค้าที่สแกน QR บนโต๊ะไม่จำเป็นต้องสมัครบัญชี ระบบส่งเฉพาะหมายเลขโต๊ะ รายการอาหาร และหมายเหตุถึงห้องครัวของร้านนั้นๆ',
            },
            {
              heading: '2. วัตถุประสงค์และการไม่เปิดเผยข้อมูล',
              body: 'ข้อมูลเมนู ออเดอร์ และแชตช่วยเหลือใช้เพื่อการให้บริการและสนับสนุนการใช้งาน Table Tap เท่านั้น Simple Way Technology Company Limited จะไม่จำหน่าย ให้เช่า หรือเผยแพร่ข้อมูลแก่ผู้ลงโฆษณาภายนอก',
            },
            {
              heading: '3. กรรมสิทธิ์และสิทธิ์ในการลบข้อมูล',
              body: 'เจ้าของร้านเป็นเจ้าของข้อมูลร้าน เมนู และประวัติออเดอร์ทั้งหมด สามารถลบข้อมูลร้านและรายการย่อยทั้งหมดออกจากระบบได้ถาวรทุกเมื่อผ่านเมนู Settings > My Restaurants',
            },
            {
              heading: '4. การเข้ารหัสและการจัดเก็บในเบราว์เซอร์',
              body: 'การเชื่อมต่อทั้งหมดใช้การเข้ารหัส HTTPS และกฎความปลอดภัยระดับเซิร์ฟเวอร์ ส่วน localStorage ใช้บันทึกค่าภาษาของหน้าแรก ธีมสี และใบเสร็จออเดอร์ชั่วคราวของลูกค้า',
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
              body: 'Simple Way Technology Company Limited มอบสิทธิ์การใช้งานระบบ Table Tap แก่เจ้าของร้านตามขอบเขตจำนวนร้าน โต๊ะ รายการอาหาร และฟีเจอร์ของแพ็กเกจ Free หรือ Pro ที่ใช้งานอยู่ โดยอินเทอร์เฟซของแอปพลิเคชันใช้ภาษาอังกฤษเป็นค่าเริ่มต้น และร้านค้าสามารถกรอกชื่อเมนูหรือหมายเหตุเป็นภาษาใดก็ได้',
            },
            {
              heading: '2. ความรับผิดชอบของผู้ประกอบการ',
              body: 'เจ้าของร้านรับผิดชอบความถูกต้องของรายการอาหาร ราคา ภาษีอากร มาตรฐานสุขอนามัย รวมถึงลิขสิทธิ์ภาพอาหารที่อัปโหลด และต้องดูแลความปลอดภัยของบัญชี Google ที่ใช้เข้าสู่ระบบ',
            },
            {
              heading: '3. การอัปเดตระบบและการระงับบัญชี',
              body: 'บริษัทมีสิทธิ์ปรับปรุงและอัปเดตระบบอย่างต่อเนื่อง และขอสงวนสิทธิ์ในการระงับหรือยกเลิกบัญชีหากพบการใช้งานที่ผิดกฎหมาย ฉ้อโกง หรือพยายามหลีกเลี่ยงข้อจำกัดของแพ็กเกจ',
            },
            {
              heading: '4. ทรัพย์สินทางปัญญาและข้อจำกัดความรับผิด',
              body: 'ซอฟต์แวร์ ระบบงาน และเครื่องหมายการค้าทั้งหมดเป็นทรัพย์สินของ Simple Way Technology Company Limited ความรับผิดชอบสูงสุดต่อความเสียหายใดๆ จะไม่เกินยอดค่าบริการที่ชำระจริงในรอบบิลปัจจุบัน',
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
              body: 'ราคาแพ็กเกจแบบรายเดือน รายปี และตลอดชีพ (Lifetime) ในสกุลเงิน MMK รวมถึงโควตาจำนวนร้าน โต๊ะ เมนู และภาพถ่าย แสดงผลตรงตามค่าที่กำหนดล่าสุดในระบบ Admin Plan Settings',
            },
            {
              heading: '2. การเปิดใช้งานและการหมดอายุ',
              body: 'การอัปเกรดหรือต่ออายุ Pro Plan (รายเดือน / รายปี / ตลอดชีพ) ดำเนินการผ่าน Admin Support Chat ภายในแดชบอร์ด หากแพ็กเกจแบบมีกำหนดระยะเวลาหมดอายุ ข้อมูลร้านและเมนูเดิมจะไม่ถูกลบ แต่สิทธิ์การใช้งานจะถูกจำกัดให้อยู่ภายใต้โควตาของ Free Plan โดยร้าน โต๊ะ หรือรายการอาหารที่เกินโควตาจะถูกพักการใช้งานชั่วคราวจนกว่าจะต่ออายุ',
            },
            {
              heading: '3. การยกเลิกและการคืนเงิน',
              body: 'ร้านค้าสามารถหยุดต่ออายุในรอบถัดไปได้ทุกเมื่อ หากเกิดข้อผิดพลาดทางเทคนิคของระบบจนไม่สามารถใช้งานได้ สามารถแจ้งตรวจสอบเพื่อขอคืนเงินภายใน 7 วันนับจากวันที่เปิดใช้งาน ส่วนกรณีเปลี่ยนใจหลังเปิดใช้งานแล้วจะไม่สามารถขอคืนเงินสำหรับรอบบิลปัจจุบันได้',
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
              body: 'Table Tap ออกแบบมาสำหรับร้านอาหาร คาเฟ่ ร้านน้ำชา เบเกอรี่ บาร์ และศูนย์อาหารที่ให้บริการสั่งอาหารผ่าน QR อย่างถูกกฎหมาย',
            },
            {
              heading: '2. พฤติกรรมต้องห้าม',
              body: 'ห้ามจำหน่ายสินค้าผิดกฎหมาย อัปโหลดสื่อที่ไม่เหมาะสม ใช้บอตดูดข้อมูล สร้างออเดอร์สแปม หรือพยายามเข้าถึงข้อมูลของร้านค้าอื่นโดยไม่ได้รับอนุญาต',
            },
            {
              heading: '3. การสนับสนุนลูกค้าธุรกิจ',
              body: 'เจ้าของร้านที่เข้าสู่ระบบแล้วสามารถติดต่อทีม Admin ผ่าน Live Support Chat ในแดชบอร์ดเพื่อขอคำแนะนำการตั้งค่า การอัปเกรด และแก้ไขปัญหาทางเทคนิค',
            },
          ],
        },
      },
    },
    faq: {
      sectionLabel: 'คำถามที่พบบ่อย',
      heading: 'คำตอบสำหรับเจ้าของร้านก่อนเริ่มต้นใช้งาน',
      items: [
        {
          question: 'ลูกค้าต้องดาวน์โหลดแอปหรือสมัครสมาชิกก่อนสั่งอาหารหรือไม่',
          answer:
            'ไม่ต้องครับ ลูกค้าเพียงสแกน QR บนโต๊ะด้วยกล้องมือถือ เปิดดูเมนูผ่านเว็บเบราว์เซอร์ ใส่หมายเหตุ และกดสั่งอาหารได้ทันที',
        },
        {
          question: 'หน้าแรกและตัวแอปพลิเคชันใช้งานภาษาใดเป็นหลัก',
          answer:
            'เฉพาะหน้า Landing Page นี้เท่านั้นที่รองรับ 3 ภาษา ได้แก่ เมียนมา (မြန်မာ) อังกฤษ และไทย (ไทย) ส่วนตัวระบบแอปพลิเคชัน Table Tap (แดชบอร์ดร้านค้าและหน้าสั่งอาหาร) ใช้ภาษาอังกฤษเป็นค่าเริ่มต้นเพียงภาษาเดียว โดยร้านค้าสามารถพิมพ์ชื่อเมนูและหมายเหตุเป็นภาษาใดก็ได้',
        },
        {
          question: 'บริษัทใดเป็นผู้ให้บริการและมีนโยบายรองรับอย่างไร',
          answer:
            'ให้บริการเชิงพาณิชย์โดย Simple Way Technology Company Limited พร้อมนโยบายความเป็นส่วนตัว ข้อกำหนดการใช้งาน การชำระเงิน/คืนเงิน และการใช้งานที่เหมาะสมให้ตรวจสอบครบถ้วนบนหน้านี้',
        },
        {
          question: 'สามารถติดตั้งใช้งานแบบแอปบนมือถือหรือคอมพิวเตอร์ได้หรือไม่',
          answer:
            'ได้ครับ ระบบสร้างขึ้นด้วยมาตรฐาน PWA สามารถติดตั้งไว้บนหน้าจอหลักของ Android, iPhone และเดสก์ท็อปได้ทันที',
        },
      ],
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

export function saveLandingLang(lang: LandingLang): void {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // Ignore storage access errors
  }
}
