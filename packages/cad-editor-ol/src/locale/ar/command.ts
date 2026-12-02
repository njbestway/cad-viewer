import enCommand from '../en/command'

export default {
  ...enCommand,

  ACAD: {
    ...enCommand.ACAD,
    bsearch: {
      description: 'الكتل الذكية: يبحث عن الأشكال المتطابقة ويحولها إلى كتل',
      prompt: 'حدد الكائنات المراد البحث عنها'
    },
    bdetect: {
      description: 'الكتل الذكية: يبحث عن الكائنات المتكررة في الرسم ويحولها إلى كتل'
    },
    mleaderstyle: {
      description: 'إنشاء وتعديل أنماط الخطوط المتعددة للبيانات'
    },
    classicgroup: {
      description: 'فتح مربع حوار تجميع الكائنات لإنشاء المجموعات وإدارتها'
    },
    break: {
      description: 'يكسر الكائن عند نقطتين ويزيل الجزء الواقع بينهما',
      writeRequired: 'افتح الرسم في وضع التحرير لاستخدام BREAK',
      promptSelect: 'حدد الكائن المراد كسره: ',
      invalidCurve: 'الكائن المحدد ليس منحنى قابلاً للكسر',
      lockedLayer: 'الكائن موجود على طبقة مقفلة',
      promptSecond: 'حدد نقطة الكسر الثانية أو',
      firstPoint: 'النقطة الأولى',
      promptFirst: 'حدد نقطة الكسر الأولى: ',
      promptSecondPoint: 'حدد نقطة الكسر الثانية: ',
      done: 'تم كسر الكائن',
      noop: 'نقطتا الكسر لا تزيلان أي جزء من الكائن'
    },
    lengthen: {
      description: 'يغيّر أطوال الكائنات والزاوية المحصورة للأقواس',
      writeRequired: 'افتح الرسم في وضع التحرير لاستخدام LENGTHEN',
      promptSelect: 'حدد كائنًا أو',
      promptSelectObject: 'حدد الكائن المراد إطالته: ',
      invalidCurve: 'الكائن المحدد ليس منحنى قابلاً للإطالة',
      lockedLayer: 'الكائن موجود على طبقة مقفلة',
      closedCurve: 'لا يمكن إطالة الكائنات المغلقة',
      modeDelta: 'فرق',
      modePercent: 'نسبة مئوية',
      modeTotal: 'إجمالي',
      promptDelta: 'أدخل طول الفرق: ',
      promptPercent: 'أدخل الطول بالنسبة المئوية: ',
      promptTotal: 'حدد الطول الإجمالي: ',
      done: 'تمت إطالة الكائن',
      failed: 'لا يمكن إطالة الكائن إلى القيمة المطلوبة'
    },
    divide: {
      description: 'يضع كائنات نقطية على مسافات متساوية على طول الكائن',
      writeRequired: 'افتح الرسم في وضع التحرير لاستخدام DIVIDE',
      promptSelect: 'حدد الكائن المراد تقسيمه: ',
      invalidCurve: 'الكائن المحدد ليس منحنى',
      lockedLayer: 'الكائن موجود على طبقة مقفلة',
      promptSegments: 'أدخل عدد الأجزاء: ',
      done: 'تم وضع {count} نقطة'
    },
    measure: {
      description: 'يضع كائنات نقطية على مسافات مقاسة على طول الكائن',
      writeRequired: 'افتح الرسم في وضع التحرير لاستخدام MEASURE',
      promptSelect: 'حدد الكائن المراد قياسه: ',
      invalidCurve: 'الكائن المحدد ليس منحنى',
      lockedLayer: 'الكائن موجود على طبقة مقفلة',
      promptDistance: 'حدد طول الجزء: ',
      tooMany: 'طول الجزء سينشئ عددًا كبيرًا جدًا من النقاط',
      done: 'تم وضع {count} نقطة'
    },
    align: {
      description: 'يحاذي الكائنات مع كائنات أخرى في ثنائي الأبعاد',
      writeRequired: 'افتح الرسم في وضع التحرير لاستخدام ALIGN',
      promptSelect: 'حدد الكائنات: ',
      promptSrc1: 'حدد نقطة المصدر الأولى: ',
      promptDst1: 'حدد نقطة الوجهة الأولى: ',
      promptSrc2: 'حدد نقطة المصدر الثانية أو اضغط ENTER للمتابعة: ',
      promptDst2: 'حدد نقطة الوجهة الثانية: ',
      promptScale: 'هل تريد تحجيم الكائنات استنادًا إلى نقاط المحاذاة؟',
      yes: 'نعم',
      no: 'لا',
      done: 'تمت محاذاة الكائنات',
      degenerate: 'يجب ألا تتطابق نقطتا المصدر'
    },

    hatch: {
      ...enCommand.ACAD.hatch,
      description:
        'إنشاء تعبئة تهشير باستخدام سير عمل سياقي عبر الشريط'
    },

    layer: {
      ...enCommand.ACAD.layer,
      description:
        'فتح مدير خصائص الطبقات'
    },

    md: {
      ...enCommand.ACAD.md,
      description:
        'فتح لوحة الموارد المفقودة والخارجية للخطوط والصور والمراجع الخارجية'
    },

    xref: {
      ...enCommand.ACAD.xref,
      description:
        'فتح لوحة الموارد المفقودة والخارجية على تبويب المراجع الخارجية'
    },

    properties: {
      ...enCommand.ACAD.properties,
      description:
        'فتح لوحة خصائص العناصر'
    },

    find: {
      description:
        'فتح لوحة البحث للبحث عن النصوص والنصوص متعددة الأسطر والسمات والنص داخل الكتل والأبعاد وخطوط الإشارة والجداول عبر التخطيطات'
    },

    countlist: {
      ...enCommand.ACAD.countlist,
      description:
        'فتح لوحة العد لعرض الكتل التي تم عدها وإدارتها'
    },

    mem: {
      ...enCommand.ACAD.mem,
      description:
        'فتح لوحة ملف تعريف الذاكرة لتحليل استخدام الرسم للذاكرة'
    },

    pttype: {
      ...enCommand.ACAD.pttype,
      description:
        'تحديد نمط عرض عناصر النقاط وحجمها'
    },

    qselect: {
      ...enCommand.ACAD.qselect,
      description:
        'إنشاء مجموعة تحديد عن طريق تصفية العناصر وفق النوع وشروط الخصائص'
    },

    units: {
      ...enCommand.ACAD.units,
      description:
        'تحديد تنسيقات وحدات الطول والزوايا والدقة واتجاه الزاوية ووحدات مقياس الإدراج'
    },

    style: {
      ...enCommand.ACAD.style,
      description:
        'إنشاء أنماط النص وتعديلها وتحديدها للنص والنص متعدد الأسطر'
    },

    attedit: {
      ...enCommand.ACAD.attedit,
      description:
        'تعديل قيم السمات وخصائص عرض سمات مرجع الكتلة'
    },

    attdef: {
      ...enCommand.ACAD.attdef,
      description:
        'إنشاء تعريف سمة لاستخدامه داخل كتلة'
    },

    filter: {
      description: 'تصفية العناصر وفق عدة شروط خصائص لإنشاء مجموعة تحديد'
    },

    addselected: {
      description: 'إنشاء عنصر جديد من نفس نوع وطبقة العنصر المحدد',
      writeRequired: 'افتح الرسم في وضع التحرير لاستخدام ADDSELECTED',
      prompt: 'حدد العنصر المصدر: ',
      unsupported: 'لا يمكن إنشاء عناصر من النوع "{type}" باستخدام ADDSELECTED'
    },

    draworder: {
      description: 'تغيير ترتيب عرض العناصر بنقلها أمام عناصر أخرى أو خلفها',
      writeRequired: 'افتح الرسم في وضع التحرير لاستخدام DRAWORDER',
      promptSelect: 'حدد العناصر: ',
      promptMode: 'أدخل خيار ترتيب العناصر',
      front: 'إلى الأمام',
      back: 'إلى الخلف',
      above: 'فوق العنصر',
      under: 'تحت العنصر',
      promptReference: 'حدد العنصر المرجعي: ',
      done: 'تم تغيير ترتيب الرسم لـ {count} عنصر'
    },

    boundary: {
      description: 'إنشاء خط متعدد مغلق من الحدود المحيطة بنقطة داخلية',
      writeRequired: 'افتح الرسم في وضع التحرير لاستخدام BOUNDARY',
      promptPoint: 'حدد نقطة داخلية: ',
      noBoundary: 'لم يتم العثور على حدود حول النقطة المحددة',
      done: 'تم إنشاء {count} خط متعدد للحدود'
    },

    overkill: {
      description: 'حذف العناصر المكررة أو المتطابقة تماماً',
      writeRequired: 'افتح الرسم في وضع التحرير لاستخدام OVERKILL',
      promptSelect: 'حدد العناصر: ',
      none: 'لم يتم العثور على عناصر مكررة',
      done: 'تم حذف {count} عنصر مكرر'
    },

    quickproperties: {
      description: 'تبديل لوحة الخصائص العائمة المدمجة للتحديد الحالي'
    }
  },

  USER: {
    ...enCommand.USER
  }
}