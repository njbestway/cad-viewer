export default {
  command: {
    ACAD: {
      quit: {
        description: 'الخروج من التطبيق وإغلاق جميع الرسومات المفتوحة'
      },
      exit: {
        description: 'الخروج من التطبيق وإغلاق جميع الرسومات المفتوحة'
      }
    }
  },

  example: {
    fileUpload: {
      productMark: 'M',
      productName: 'MLightCAD',
      productAccent: 'المحرر',
      versionTag: 'v{version}',
      title: 'افتح رسومات DWG و DXF في المتصفح',
      subtitle: 'تحليل محلي — دون الحاجة إلى خادم CAD',
      fontCdnNotice:
        'إذا كنت في بلد أو منطقة تفرض قيودًا على الوصول إلى الشبكة، فيرجى تشغيل VPN. ملفات الخطوط الافتراضية مستضافة على GitHub؛ وعند تقييد الوصول يكون تحميلها بطيئًا جدًا، مما قد يبطئ فتح الرسومات أو يمنع عرض النصوص بشكل صحيح.',
      newDrawing: 'رسم جديد',
      or: 'أو',
      dropFile: 'أسقط الملف هنا أو',
      browse: 'تصفح',

      language: 'اللغة',
      website: 'الموقع الرسمي',
      docs: 'مركز التوثيق',
      github: 'GitHub',
      copyright: '© MLightCAD',

      tagline: 'مصمم لمطوري CAD',
      navLabel: 'التنقل الرئيسي',
      navHome: 'الرئيسية',
      navOptions: 'خيارات',
      collapseSidebar: 'طي الشريط الجانبي',
      expandSidebar: 'توسيع الشريط الجانبي',
      openDrawing: 'فتح رسم...',
      recentTitle: 'الملفات الأخيرة',
      recentEmpty: 'لم يتم فتح أي رسم بعد',
      recentClear: 'مسح السجل',
      recentLocal: 'على هذا الجهاز',
      recentRemove: 'إزالة من القائمة',
      recentMore: 'مزيد من الإجراءات',
      recentBrowserHint:
        'لا يستطيع هذا المتصفح استعادة الملفات المحلية من «الملفات الأخيرة» بعد إعادة التحميل. استخدم Chrome أو Edge (واجهة File System Access)، أو اختر الملف مرة أخرى عند المطالبة.',
      groupDisplay: 'العرض',
      groupPerformance: 'الأداء',
      groupInterface: 'الواجهة',
      groupMouse: 'الماوس',
      groupOsnap: 'جذب الكائنات',
      optionsLead: 'تُطبق هذه الإعدادات في المرة التالية التي يُفتح فيها رسم.',
      colorTheme: 'سمة اللون',
      themeDark: 'داكن',
      themeLight: 'فاتح',
      themeDarkHint: 'مظهر لوحة قماشية داكن',
      themeLightHint: 'مظهر لوحة قماشية فاتح',
      showCommandLine: 'سطر الأوامر',
      showCoordinate: 'الإحداثيات',
      showEntityInfo: 'تلميحات التمرير',
      showEntityInfoHint: 'إظهار تفاصيل العنصر عند توقف المؤشر فوق كائن',
      showLanguageSelector: 'اختيار اللغة',
      showRibbon: 'الشريط',
      showToolbar: 'شريط الأدوات',
      showShortcutToolbar: 'شريط الاختصارات',
      showShortcutToolbarHint:
        'إظهار التراجع والإعادة والحذف على الهاتف واللوحي',
      showViewCubeCompass: 'بوصلة ViewCube',
      showViewCubeCompassHint:
        'إظهار البوصلة حول ViewCube في حيز النموذج على سطح المكتب',
      showStats: 'إحصاءات الأداء',
      simulatedMouse: 'التقاط النقاط باللمس',
      simulatedMouseOn: 'علامة التقاطع',
      simulatedMouseOff: 'الإصبع',
      simulatedMouseHint:
        'علامة التقاطع تلتقط فوق طرف الإصبع، والإصبع يلتقط نقطة التلامس',
      osnapPerpendicular: 'عمودي',
      osnapTangent: 'مماس',
      osnapCentroid: 'مركز هندسي',
      osnapHint: 'النقاط الهندسية التي ينجذب إليها المؤشر أثناء الرسم',

      openOptions: 'خيارات الفتح',

      initialView: 'العرض الأولي',
      auto: 'تلقائي',
      autoHint: 'استنادًا إلى وضع الوصول',
      extents: 'حدود الرسم',
      extentsHint: 'ملاءمة الرسم للعرض',
      saved: 'محفوظ',
      savedHint: 'العرض المحفوظ في AutoCAD',

      accessMode: 'وضع الوصول',
      read: 'قراءة',
      readHint: 'عرض فقط',
      review: 'مراجعة',
      reviewHint: 'عرض ومراجعة',
      write: 'تحرير',
      writeHint: 'وصول كامل',

      textRendering: 'عرض النص',
      worker: 'عامل خلفي',
      workerHint: 'أسرع ويستخدم ذاكرة أكثر',
      mainThread: 'المسار الرئيسي',
      mainThreadHint: 'أبطأ ويستخدم ذاكرة أقل',

      progressive: 'العرض التدريجي',
      progressiveRendering: 'العرض التدريجي',
      on: 'تشغيل',
      progressiveOnHint:
        'قفل الواجهة حتى انتهاء التحليل/التحويل؛ ثم التحريك/التكبير أثناء تحميل المشهد',
      off: 'إيقاف',
      progressiveOffHint: 'الانتظار حتى اكتمال تحويل الكيانات والنص',

      nonPlottable: 'غير قابل للطباعة',
      nonPlottableLayers: 'الطبقات غير القابلة للطباعة',
      hide: 'إخفاء',
      hideHint: 'الإعداد الافتراضي لعارض الويب',
      show: 'إظهار',
      showHint: 'سلوك محرر AutoCAD',

      curveQuality: 'جودة المنحنيات',
      navigationQuality: 'التحريك والدوران المداري',
      navigationPerformance: 'الأداء',
      navigationBalanced: 'متوازن',
      navigationFullDetail: 'الجودة',
      navigationPerformanceHint:
        'إخفاء التفاصيل الصغيرة أثناء التنقل واستعادتها عند التوقف',
      navigationBalancedHint: 'إخفاء التفاصيل الدقيقة جدًا فقط أثناء التنقل',
      navigationFullDetailHint:
        'الاحتفاظ بجميع التفاصيل أثناء التحريك والدوران المداري',
      curveDraft: 'ذاكرة',
      curveDraftHint: 'رؤوس أقل وملفات أصغر',
      curveStandard: 'قياسي',
      curveStandardHint: 'متوازن (100 ضلع لكل دائرة)',
      curveHigh: 'جودة',
      curveHighHint: 'منحنيات أنعم وذاكرة أكبر',

      paperSpaceBackground: 'خلفية الورق',
      paperSpaceWhite: 'أبيض',
      paperSpaceWhiteHint: 'سطح المكتب CAD / معاينة الطباعة',
      paperSpaceBlack: 'أسود',
      paperSpaceBlackHint: 'تفضيل عارض الويب',

      export: 'تصدير',
      exportEnable: 'تمكين',
      exportEnableHint: 'السماح بتصدير DXF/HTML/PDF/SVG/PNG',
      exportDisable: 'تعطيل',
      exportDisableHint: 'إخفاء أوامر التصدير وعناصر قائمة File',

      invalidFileType: 'نوع الملف غير صالح. يرجى اختيار ملف DWG أو DXF.'
    }
  }
}
