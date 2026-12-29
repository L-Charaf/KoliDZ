import { ParcelStatusKey } from '../types/parcel';

export interface StatusInfo {
  label: string;
  shortLabel: string;
  explanation: string;
  advice: string;
}

export interface TranslationDict {
  brand: string;
  tagline: string;
  nav: {
    parcels: string;
    archive: string;
    guide: string;
    settings: string;
    addParcel: string;
  };
  hero: {
    title: string;
    subtitle: string;
    activeCount: string;
    inAlgeriaCount: string;
    alertCount: string;
    deliveredCount: string;
    addFirst: string;
    refresh: string;
  };
  filters: {
    searchPlaceholder: string;
    all: string;
    active: string;
    algeria: string;
    delivered: string;
    alert: string;
    allStores: string;
    aliexpress: string;
    temu: string;
    other: string;
    sortLabel: string;
    sortUpdated: string;
    sortOldest: string;
    sortDays: string;
    sortName: string;
  };
  stages: {
    china: string;
    transit: string;
    algeria: string;
    delivered: string;
  };
  card: {
    daysOnWay: string;
    daySingular: string;
    noUpdateAlert: string;
    daysAgo: string;
    today: string;
    yesterday: string;
    copied: string;
    copyNumber: string;
    openDetails: string;
    lastUpdate: string;
  };
  empty: {
    title: string;
    desc: string;
    archiveTitle: string;
    archiveDesc: string;
    noResultsTitle: string;
    noResultsDesc: string;
    clearFilters: string;
  };
  addModal: {
    title: string;
    subtitle: string;
    pasteLabel: string;
    pastePlaceholder: string;
    autoDetected: string;
    useDetected: string;
    trackingLabel: string;
    trackingPlaceholder: string;
    scanBarcode: string;
    nameLabel: string;
    namePlaceholder: string;
    storeLabel: string;
    orderDateLabel: string;
    photoLabel: string;
    photoHint: string;
    removePhoto: string;
    tagsLabel: string;
    tagsPlaceholder: string;
    notesLabel: string;
    notesPlaceholder: string;
    submit: string;
    cancel: string;
    errorRequired: string;
    errorDuplicate: string;
  };
  scanner: {
    title: string;
    instruction: string;
    unsupported: string;
    permissionDenied: string;
    close: string;
    torch: string;
    manualHint: string;
    detected: string;
  };
  detail: {
    timelineTitle: string;
    whatItMeans: string;
    whatToDo: string;
    infoTitle: string;
    orderDate: string;
    daysElapsed: string;
    carrier: string;
    tags: string;
    notes: string;
    noNotes: string;
    edit: string;
    save: string;
    cancel: string;
    markDelivered: string;
    archive: string;
    unarchive: string;
    delete: string;
    eventsHistory: string;
  };
  toast: {
    deleted: string;
    undo: string;
    added: string;
    updated: string;
    archived: string;
    restored: string;
    delivered: string;
    refreshed: string;
    noUpdates: string;
    quotaReached: string;
  };
  settings: {
    title: string;
    appearance: string;
    theme: string;
    dark: string;
    light: string;
    auto: string;
    accentColor: string;
    language: string;
    accessibility: string;
    reducedMotion: string;
    reducedMotionDesc: string;
    installApp: string;
    installDesc: string;
    installBtn: string;
    installIosHint: string;
    iosStep1: string;
    iosStep2: string;
    stageNote: string;
    close: string;
  };
  guide: {
    title: string;
    subtitle: string;
    whatItMeans: string;
    whatToDo: string;
  };
  offline: {
    banner: string;
    savedNote: string;
  };
  footer: {
    note: string;
  };
  statuses: Record<ParcelStatusKey, StatusInfo>;
}

export const ar: TranslationDict = {
  brand: 'كولي ديزاد',
  tagline: 'تتبع طرود AliExpress و Temu في الجزائر',
  nav: {
    parcels: 'طرودي',
    archive: 'الأرشيف',
    guide: 'دليل الحالات',
    settings: 'الإعدادات',
    addParcel: 'إضافة طرد',
  },
  hero: {
    title: 'كل طرودك من الصين إلى باب بيتك',
    subtitle: 'واجهة واحدة سريعة لتتبع شحنات AliExpress و Temu مع شرح واضح لكل مرحلة وتنبيهات التأخر.',
    activeCount: 'قيد الشحن',
    inAlgeriaCount: 'في الجزائر',
    alertCount: 'متأخرة (+10 أيام)',
    deliveredCount: 'تم التسليم',
    addFirst: 'أضف أول طرد',
    refresh: 'تحديث',
  },
  filters: {
    searchPlaceholder: 'ابحث باسم الطرد، رقم التتبع أو الوسم...',
    all: 'الكل',
    active: 'قيد الشحن',
    algeria: 'في الجزائر',
    delivered: 'تم التسليم',
    alert: 'تنبيه تأخر',
    allStores: 'كل المتاجر',
    aliexpress: 'AliExpress',
    temu: 'Temu',
    other: 'أخرى',
    sortLabel: 'ترتيب',
    sortUpdated: 'آخر تحديث',
    sortOldest: 'الأقدم طلباً',
    sortDays: 'أكثر أيام انتظار',
    sortName: 'الاسم (أ-ي)',
  },
  stages: {
    china: 'الصين',
    transit: 'العبور',
    algeria: 'الجزائر',
    delivered: 'التسليم',
  },
  card: {
    daysOnWay: 'يوماً في الطريق',
    daySingular: 'يوم في الطريق',
    noUpdateAlert: 'لا يوجد تحديث منذ',
    daysAgo: 'يوم',
    today: 'اليوم',
    yesterday: 'أمس',
    copied: 'تم النسخ',
    copyNumber: 'نسخ رقم التتبع',
    openDetails: 'عرض التفاصيل',
    lastUpdate: 'آخر تحديث',
  },
  empty: {
    title: 'لا توجد طرود بعد',
    desc: 'الصق رقم التتبع أو امسح الباركود بالكاميرا لبدء متابعة طرودك من هنا.',
    archiveTitle: 'الأرشيف فارغ',
    archiveDesc: 'الطرود التي تقوم بأرشفتها بعد استلامها ستظهر هنا للرجوع إليها لاحقاً.',
    noResultsTitle: 'لا توجد نتائج مطابقة',
    noResultsDesc: 'جرّب تغيير كلمات البحث أو إعادة تعيين الفلاتر.',
    clearFilters: 'مسح الفلاتر',
  },
  addModal: {
    title: 'إضافة طرد جديد',
    subtitle: 'الصق رقم التتبع أو نص الرسالة الكامل لاكتشاف الرقم تلقائياً.',
    pasteLabel: 'لصق سريع من AliExpress أو Temu',
    pastePlaceholder: 'مثال: رقم التتبع الخاص بك هو LP00654128947210 ...',
    autoDetected: 'تم اكتشاف رقم تتبع:',
    useDetected: 'اعتماد الرقم',
    trackingLabel: 'رقم التتبع',
    trackingPlaceholder: 'LP00... / RB...DZ / YT...',
    scanBarcode: 'مسح الباركود',
    nameLabel: 'اسم الطرد',
    namePlaceholder: 'مثال: سماعات لاسلكية، ساعة ذكية...',
    storeLabel: 'المتجر',
    orderDateLabel: 'تاريخ الطلب',
    photoLabel: 'صورة المنتج (اختياري)',
    photoHint: 'اختر صورة تُحفظ على جهازك فقط',
    removePhoto: 'حذف الصورة',
    tagsLabel: 'الوسوم (مفصولة بفاصلة)',
    tagsPlaceholder: 'تقنية، هدية، ضروري',
    notesLabel: 'ملاحظات شخصية',
    notesPlaceholder: 'اسم البائع، مواصفات أو أي تذكير...',
    submit: 'حفظ الطرد',
    cancel: 'إلغاء',
    errorRequired: 'يرجى إدخال رقم التتبع واسم الطرد.',
    errorDuplicate: 'رقم التتبع هذا مسجل لديك بالفعل.',
  },
  scanner: {
    title: 'مسح الباركود بالكاميرا',
    instruction: 'وجّه الكاميرا نحو باركود الشحنة أو رمز QR داخل الإطار.',
    unsupported: 'متصفحك الحالي لا يدعم المسح المباشر للباركود. يمكنك لصق الرقم يدوياً.',
    permissionDenied: 'تعذر الوصول إلى الكاميرا. اسمح باستخدام الكاميرا من إعدادات المتصفح.',
    close: 'إغلاق',
    torch: 'الفلاش',
    manualHint: 'المسح يعمل محلياً على جهازك دون إرسال أي صور.',
    detected: 'تم قراءة الرمز',
  },
  detail: {
    timelineTitle: 'مسار الشحنة',
    whatItMeans: 'ماذا تعني هذه الحالة؟',
    whatToDo: 'ماذا أفعل الآن؟',
    infoTitle: 'بيانات الطرد',
    orderDate: 'تاريخ الطلب',
    daysElapsed: 'المدة في الطريق',
    carrier: 'شركة الشحن',
    tags: 'الوسوم',
    notes: 'الملاحظات',
    noNotes: 'لا توجد ملاحظات مسجلة.',
    edit: 'تعديل البيانات',
    save: 'حفظ التغييرات',
    cancel: 'إلغاء',
    markDelivered: 'تحديد كمُستلم',
    archive: 'أرشفة',
    unarchive: 'استعادة من الأرشيف',
    delete: 'حذف',
    eventsHistory: 'سجل التحديثات',
  },
  toast: {
    deleted: 'تم حذف الطرد',
    undo: 'تراجع',
    added: 'تمت إضافة الطرد بنجاح',
    updated: 'تم تحديث بيانات الطرد',
    archived: 'تم نقل الطرد إلى الأرشيف',
    restored: 'تمت استعادة الطرد',
    delivered: 'مبروك! تم تسليم طردك',
    refreshed: 'تم تحديث حالات الطرود',
    noUpdates: 'لا توجد تحديثات جديدة حالياً',
    quotaReached: 'تم بلوغ الحد الشهري للتحديثات التلقائية. نعرض لك آخر حالة معروفة لكل طرد.',
  },
  settings: {
    title: 'الإعدادات',
    appearance: 'المظهر',
    theme: 'السمة',
    dark: 'داكن',
    light: 'فاتح',
    auto: 'تلقائي',
    accentColor: 'لون التمييز',
    language: 'اللغة',
    accessibility: 'سهولة الاستخدام والأداء',
    reducedMotion: 'تقليل الحركة',
    reducedMotionDesc: 'يقلل المؤثرات الحركية لتوفير البطارية وأداء أسرع على الهواتف الاقتصادية.',
    installApp: 'تثبيت التطبيق',
    installDesc: 'أضف «كولي ديزاد» إلى شاشتك الرئيسية لتصفح أسرع حتى بدون إنترنت.',
    installBtn: 'تثبيت على الجهاز',
    installIosHint: 'على iPhone / iPad:',
    iosStep1: '1. اضغط على زر المشاركة (Share) في Safari.',
    iosStep2: '2. اختر «إضافة إلى الشاشة الرئيسية».',
    stageNote: 'تُحفظ بيانات طرودك الشخصية محلياً على جهازك فقط.',
    close: 'إغلاق',
  },
  guide: {
    title: 'دليل حالات الشحن',
    subtitle: 'شرح مبسط لأكثر حالات التتبع شيوعاً في AliExpress و Temu وبريد الجزائر.',
    whatItMeans: 'المعنى',
    whatToDo: 'ماذا تفعل',
  },
  offline: {
    banner: 'أنت غير متصل بالإنترنت — يتم عرض الطرود المحفوظة وآخر حالة معروفة.',
    savedNote: 'متاح دون إنترنت',
  },
  footer: {
    note: 'بياناتك محفوظة محلياً على جهازك فقط بدون حسابات مستخدمين.',
  },
  statuses: {
    order_placed: {
      label: 'تم تأكيد الطلب',
      shortLabel: 'طلب مؤكد',
      explanation: 'تم تسجيل طلبك لدى المتجر وتوليد رقم تتبع مبدئي، لكن الطرد لم يُسلّم بعد إلى شركة الشحن.',
      advice: 'انتظر من 2 إلى 5 أيام عمل حتى يجهز البائع الطلب ويسلمه للمستودع.',
    },
    warehouse_processing: {
      label: 'قيد التجهيز في المستودع',
      shortLabel: 'تجهيز الصين',
      explanation: 'الطرد موجود حالياً في مركز الفرز بالصين حيث يتم فحصه وتغليفه استعداداً للشحن الدولي.',
      advice: 'لا يلزم أي إجراء حالياً. قد تتكرر بعض رسائل الفرز خلال أول أسبوع.',
    },
    departed_origin: {
      label: 'غادر بلد المنشأ',
      shortLabel: 'غادر الصين',
      explanation: 'تم تحميل الشحنة وغادرت الصين جواً أو بحراً باتجاه محطة عبور أو مباشرة إلى الجزائر.',
      advice: 'هذه المرحلة هي الأكثر هدوءاً؛ توقف التحديثات لعدة أيام أثناء الرحلة أمر طبيعي.',
    },
    in_transit: {
      label: 'في مرحلة العبور الدولي',
      shortLabel: 'عبور دولي',
      explanation: 'الطرد يتحرك بين مراكز فرز دولية قبل الدخول إلى شبكة التوزيع في الجزائر.',
      advice: 'تابع التاريخ: إذا لم يتغير أي تحديث لمدة 10 أيام متتالية، راجع مدة حماية المشتري.',
    },
    arrived_algeria: {
      label: 'وصل إلى الجزائر',
      shortLabel: 'وصل الجزائر',
      explanation: 'وصل الطرد إلى المطار أو مركز الفرز الوطني في الجزائر وبانتظار المعالجة والتوزيع الداخلي.',
      advice: 'يمكنك متابعة التوجيه نحو ولايتك. عادةً لا تحتاج للتنقل قبل ظهور حالة الوصول لمكتب البريد.',
    },
    customs_clearance: {
      label: 'قيد المعاينة الجمركية',
      shortLabel: 'جمارك',
      explanation: 'تتم حالياً إجراءات الفحص والتخليص الجمركي المعتادة قبل تسليم الشحنة لشركة التوزيع المحلية.',
      advice: 'تحقق من وصول إشعار بريدي أو رسالة نصية إذا كان هناك أي طلب معلومات إضافية.',
    },
    post_office_ready: {
      label: 'جاهز للاستلام في مكتب البريد',
      shortLabel: 'في مكتب البريد',
      explanation: 'وصل طردك إلى مكتب البريد المحلي وهو جاهز للتسليم لصاحب الاسم المسجل.',
      advice: 'توجه إلى مكتب البريد مصطحباً بطاقة التعريف الوطنية ورقم التتبع لتجنب إرجاع الطرد.',
    },
    out_for_delivery: {
      label: 'خارج للتسليم',
      shortLabel: 'قيد التسليم',
      explanation: 'الطرد مع الموزع المحلي وفي طريقه إلى العنوان المسجل في الطلب.',
      advice: 'أبقِ هاتفك متاحاً ومفعلاً للرد على اتصال الموزع.',
    },
    delivered: {
      label: 'تم التسليم بنجاح',
      shortLabel: 'تم التسليم',
      explanation: 'تم تأكيد استلام الطرد وإنهاء رحلة الشحن من الصين إلى الجزائر.',
      advice: 'افحص محتوى الطرد وتأكد من سلامته قبل تأكيد الاستلام في AliExpress أو Temu.',
    },
    exception: {
      label: 'تحديث يتطلب الانتباه',
      shortLabel: 'تنبيه',
      explanation: 'حدث تأخير غير معتاد أو تعثّر مؤقت في تسليم الشحنة أو عنوان المستلم.',
      advice: 'راجع مكتب البريد المحلي برقم التتبع، وتأكد من عدم انتهاء مدة حماية المشتري.',
    },
  },
};
