---
title: 'سجل تغييرات الترقية حسب الإصدار'
---

# سجل تغييرات الترقية حسب الإصدار

تسجّل هذه الصفحة تغييرات ترقية واجهات API البرمجية والوحدات في `@mlightcad/cad-simple-viewer` و`@mlightcad/cad-editor` والحزم المرتبطة بها، مرتّبة حسب الإصدار. لمعرفة كيفية ترقية مجموعة الحزم كاملة إلى إصدار مستهدف، راجع [دليل الترقية المتزامنة](./upgrade-guide).

## 1.8.4: دورة حياة فتح العارض المباشر

::: info حدث قراءة المستند في العارض المباشر وربط العمليات
يُطلق `AcApDocManager.events.documentRead` بعد نجاح القراءة أو القراءة الجزئية القابلة للاسترداد، وقبل إعداد التخطيط اللاحق للقراءة. تميّز العلامة `recoveredPartialContent` المحتوى المسترد عن القراءة الناجحة بالكامل. تتضمن حمولات `documentToBeOpened` و`documentRead` وحدث `documentActivated` المقابل قيمة `operationId`، بينما يحمل `open-file-progress` المعرّف الحالي لوحدة التحكم في التقدم. تتم تصفية التقدم حسب قاعدة البيانات، لا حسب رمز العملية؛ لذلك لا يمكن ربط عمليات الفتح المتزامنة التي تعيد استخدام قاعدة البيانات نفسها ربطًا لا لبس فيه. `documentRead` نفسه ليس إشارة لجاهزية المشهد أو فشل الفتح؛ استخدم `initialSceneReady` / `openFailed` / `openCancelled` لذلك. تلتقط مسارات الفتح `operationId` عند `documentToBeOpened` وتعيد استخدام القيمة نفسها في `documentRead` / `documentActivated` المقابلين، لذا لا يمكن لـ `reset()` متداخل لاحق أن يعيد وسم عملية فتح أسبق. لا تستنتج النجاح أو الجاهزية من ظهور مؤشر التقدم.
:::

::: info دورة حياة المشهد الأولي في العارض المباشر
يمكن للمضيف الاستماع إلى `initialSceneReady` و`openFailed` و`openCancelled` في `AcApDocManager.events` وربطها بحدث `documentToBeOpened` عبر `operationId`. تأتي الجاهزية بعد إصلاح التخطيط الأولي وضبط الإطار وانتهاء التحويل والهندسة المؤجلة ونجاح رسم التخطيط. لا يضمن ذلك عرض المتصفح أو اكتمال التخطيطات الأخرى أو الأنسجة غير المتزامنة أو الدقة الكاملة. تشير `recoveredPartialContent` إلى استرداد محتوى بعد فشل القراءة، وتشير `partialGeometry` إلى أخطاء تحويل الكيانات أو الهندسة المؤجلة المكتشفة. لا تضمن القيمة `false` للأخيرة دعم كل الكيانات.

تظل نتيجة Promise لطريقة الفتح نتيجة القراءة قبل جاهزية المشهد. توضع عمليات فتح العناوين والملفات والمستندات الجديدة المتداخلة في قائمة انتظار حتى يصبح المشهد السابق جاهزًا أو يفشل أو يُلغى. أبقِ العارض قابلًا للرسم وبأبعاد غير صفرية تحت طبقة تحميل المضيف: اللوحة التي تبقى بعرض/ارتفاع 0 تفشل بـ `openFailed` (`phase: 'timeout'`) بعد مهلة قصيرة حتى لا تُحجب عمليات الفتح اللاحقة في الطابور طوال مهلة الجاهزية الكاملة. تميّز `openFailed.phase` بين أخطاء القراءة والإعداد والرسم والمهلة، وتوضح `openCancelled.reason` الاستبدال أو الإغلاق أو الإتلاف أو تغيير العرض. تبقى الجلسة الجديدة مفتوحة عند استرداد محتوى، حتى إذا كانت نتيجة القراءة `false`.
:::

::: info يمكن تحميل النصوص في الخلفية بعد الفتح
يضيف `AcApOpenDatabaseOptions` الخيار `textLoading: 'blocking' | 'background'` (النوع `AcApTextLoadingMode`). يحافظ `'blocking'` على السلوك السابق، وهو الافتراضي في `AcApDocManager` وواجهة سطر الأوامر ومسارات التصدير. مع `'background'` تختفي طبقة الفتح بمجرد دخول الخطوط إلى المشهد، ثم تظهر النصوص تدريجيًا؛ ويُبلغ حدث ناقل الأحداث الجديد `open-text-loading` بالقيمة `{ loading: true, operationId }` ثم `{ loading: false, operationId }` (نفس معرّف الفتح في `documentToBeOpened`). **أصبح `MlCadViewer` يستخدم افتراضيًا `textLoading: 'background'`** ويعرض "جارٍ تحميل النصوص" في شريط الحالة؛ مرّر `text-loading="blocking"` للإبقاء على الطبقة القديمة. يُتجاهل عند تفعيل `progressiveRendering`. ما زال `initialSceneReady` وطابور الفتح ينتظران النص المؤجّل — تصبح الطبقة / شريط الحالة فقط قابلة للتفاعل مبكرًا. كذلك لم تعد النصوص تنتظر مجموعة الخطوط المسبقة كاملة، بل الخطوط التي تستخدمها أنماط النص فعلًا فقط (إضافة إلى الخطوط الاحتياطية عندما تحتوي النصوص على أحرف لا تغطيها). يجب على الشيفرة التي تقرأ المشهد مباشرة بعد اختفاء الطبقة أن تنتظر `open-text-loading` `{ loading: false }` أو `AcTrView2d.waitUntilIdle()` بدلًا من ذلك.
:::

## 1.8.3: الخيارات وPICKBOX وجودة التنقل الافتراضية

::: info تقدّم فتح الملف بلا علامة تجارية (اختياري)
يتحكم `AcApDocManagerOptions.openFileProgressShowBrand` (الافتراضي **`true`**) في إظهار شعار mlightcad على طبقة تقدّم فتح الملف. عيّنه إلى `false` للاستضافات ذات العلامة البيضاء. مؤشر الانشغال العام لا يتأثر.
:::

::: info تقييد منتقي لغة الواجهة البسيطة
يتيح `AcUiSimpleUiOptions.localeChoices` للمضيف تقييد قائمة اللغة المدمجة (مثل `simpleUi: { localeChoices: ['en', 'ja'] }`) دون إزالة كتالوجات الترجمة أو منع `AcApI18n.setCurrentLocale`. عند الحذف تبقى اللغات السبع كلها. القوائم غير الصالحة (فارغة أو مكررة أو برموز غير معروفة) ترمي أثناء تطبيع chrome / `start`.
:::

::: info عناصر تحكم مضيف عارض HTML وإجراءات الاختصار المباشرة
يضيف جسر مضيف HTML أوامر إضافية `set-orbit` و`set-chrome` و`set-background`، و`zoom.step` اختياريًا لـ `in`/`out`، وحقول الحالة `orbit` و`chrome` و`settings.backgroundColor` و`settings.backgroundOverride`. المضيفون الحاليون يستمرون بالعمل؛ اربط الحقول الجديدة عند الحاجة إلى المدار أو الواجهة المستقلة أو خلفيات RGB. ما زال `toggle-background` يبدّل لون التخطيط الطبيعي، ومع تجاوز RGB يعكس ذلك اللون في مكانه. راجع [جسر مضيف عارض HTML](./html-viewer-host-bridge#4-كتالوج-الأوامر).

يمكن للتضمينات المباشرة تشغيل إجراءات التراجع / الإعادة / المسح نفسها عبر `acapGetShortCutActionState` و`acapRunShortCutAction` و`acapSubscribeShortCutActionState` في `@mlightcad/cad-simple-viewer` دون إظهار الشريط الأصلي. ما زال المسح يفضّل طبقات التعليق/القياس المحددة ولا يضع مسح كيانات CAD في قائمة الانتظار في الاستدعاء نفسه.
:::

::: info إشارات دورة حياة مضيف عارض HTML
تتلقى التضمينات لدى مضيف موثوق الآن أحداث `lifecycle` `postMessage` إضافية (`AcExHtmlHostLifecycleState` في `@mlightcad/cad-html-core`) لبدء التشغيل وبوابات الوصول وجاهزية الأوامر وأول مشهد مرسوم وفشل التحميل. يعيد `hello` تشغيل دورة الحياة الحالية. جاهزية المشهد لا تنتظر التخطيطات الأخرى أو OSNAP أو القوام غير المتزامن. أبقِ iframe بأبعاد محددة تحت التراكب. حركة `ready` / الأوامر الحالية بلا تغيير. راجع [جسر مضيف عارض HTML](./html-viewer-host-bridge#lifecycle-stages).
:::

::: info تنقل HTML ثلاثي الأبعاد اختياري
يحصل تصدير HTML على **`enable3DNavigation`** (الافتراضي **`false`**). عند true يمكن للعارض دون اتصال التبديل من ثنائي الأبعاد إلى المدار في مساحة النموذج مع ViewCube/البوصلة المشتركة؛ لا يزال الملف يُفتح في وضع ثنائي الأبعاد. عيّنه عبر `AcApHtmlExportOptions` / مُصدِّر HTML، أو تبويب العرض في حوار `chtml`، أو موجه Yes/No الجديد في `-chtml` بعد وضع العارض. حدّث أي نصوص `.scr` تجيب عن موجهات `-chtml` (أدرج `No` أو `Yes` بعد `Measure`/`View`) — أمثلة CLI المرفقة تتضمن بالفعل `No`. حذف العلم يبقي HTML القديم ثنائي الأبعاد فقط.
:::

::: info جسر مضيف عارض HTML اختياري
يمكن لعارضات HTML دون اتصال المُصدَّرة الاشتراك في جسر `postMessage` يتحقق من الأصل لتضمينها في تطبيق أب. مرّر `hostBridge: { parentOrigin }` إلى `AcApHtmlExportOptions` / مصدّر HTML (أصل `http:` / `https:` دقيق فقط). التصدير المستقل يحذف الخيار ويبقى كما كان. يمكن للمضيف إلحاق `?toolbar=host` لإخفاء شريط الأدوات المدمج بعد اتصال ناجح. راجع [جسر مضيف عارض HTML](./html-viewer-host-bridge).
:::

::: info رسم PDF لمخطط الورق وتأطير Smart في مساحة النموذج
تستخدم صفحات PDF في مساحة الورق **حجم الورق** من إعداد الصفحة عند توافره (AutoCAD Plot Area = Layout: MediaBox من `plotPaperSize`، وحدات الورق 1:1، الأصل عند `(0,0)` في المخطط). يتطلب `@mlightcad/libredwg-web` / `@mlightcad/libredwg-converter` اللذين يستوردان `LAYOUT.plotsettings`. عند غياب حجم الورق يُرجع إلى نطاق الرسم المجمّع (أُزيل مرشّح INSERT لإطار العرض 1.5× القديم الذي كان يقتطع كتل العنوان).

`AcExPdfExportOptions.modelSpaceFit` أصبح `'display' | 'extents' | 'smart'`. **`'extents'`** اتحاد هندسي حقيقي (AutoCAD Extents). **`'smart'`** هو سلوك تجميع القيم الشاذة السابق وهو **الافتراضي** (يحل محل الافتراضي القديم المسمّى خطأً `'extents'`). إن كنت تعتمد على التجميع تحت الاسم القديم `'extents'` فمرّر `'smart'` صراحةً.
:::

::: info وضع Write مع Auto يتراجع عن عروض النموذج المحفوظة خارج الشاشة
عند **حذف** `openViewMode` وحل وضع Write إلى Saved (خيار **Auto** في العرض التوضيحي)، إذا كان VPORT `*ACTIVE` في مساحة النموذج **خارج** نطاق الرسم المحوَّل بالكامل، يُعاد التأطير إلى ذلك النطاق بعد جاهزية الهندسة. تمرير `openViewMode: AcApOpenViewMode.Saved` صراحةً ما زال يستعيد العرض المحفوظ حتى لو كان خارج الشاشة. إعدادات Read/Review الافتراضية (Extents) لم تتغير. راجع [دمج عارض CAD البسيط](./integrate-simple-cad-viewer.md#viewer-options).
:::

::: info `PICKBOX` يتوافق مع معنى الارتفاع في AutoCAD
بدءًا من الإصدار الذي يتضمن هذا التغيير (ومع `@mlightcad/data-model` المطابق)، يمثّل `PICKBOX` **الارتفاع الكامل** لهدف تحديد الكائنات بالبكسل — بنفس معنى AutoCAD — وليس نصف الحجم. تتغير القيمة الافتراضية من **10** إلى **3** كما في AutoCAD (النطاق **0–50**). تتبع معاينة مربع الحوار «خيارات»، ومربع التقاط المؤشر المتقاطع، ونصف قطر إصابة الالتقاط (`selectionBoxSize` = `PICKBOX / 2`) هذه القيمة. إذا كنت قد خزّنت `PICKBOX` كبيرًا وفق تفسير نصف الحجم القديم، فأعد ضبطه بعد الترقية.
:::

::: info الجودة الافتراضية للتحريك/الدوران المداري هي التفاصيل الكاملة
بدءًا من الإصدار الذي يتضمن هذا التغيير، أصبحت القيمة الافتراضية لـ **`AcApSettings.navigationQuality`** هي **`quality`** (كانت `performance`) حتى يبقى كل التفاصيل أثناء السحب بالزر الأوسط. ما زال الأداء / المتوازن يخفيان الكائنات الأصغر من 6 / 3 بكسلات أثناء الإيماءة. يشترك خيارات ← العرض وقائمة Orbit في شريط الحالة في التحكم الثلاثي نفسه.

المضيفون الذين اعتمدوا على التبسيط الدائم السابق:

- استدعِ `configure({ defaults: { navigationQuality: 'performance' } })` قبل أول وصول إلى `AcApSettingManager.instance`.
- احذف أي استخدام لإعداد `isNavigationLodEnabled` القصير الأمد إن وُجد؛ تُزال القيم المخزّنة عند التحميل.
  :::

::: info تعيينات ماوس قابلة للتخصيص
يضيف الإصدار أيضًا `AcApSettings.mouseBindings`. تحافظ الإيماءات المضمنة على عناصر التحكم السابقة. يجب على الشيفرة التي تنشئ كائن `AcApSettings` كاملًا إضافة `mouseBindings`، مثل `mouseBindings: acapDefaultMouseBindings()`؛ ولا يحتاج مستخدمو `Partial<AcApSettings>` إلى تعديل. يمكن للمضيف التحقق من القيم الافتراضية الجزئية باستخدام `acapResolveMouseBindings` قبل تمريرها إلى `configure`. تتقدم تفضيلات الفأرة المحفوظة على قيم المضيف، وعند استعادة القيم المضمنة وحفظها في مربع الحوار تصبح تفضيل المستخدم.
:::


## 1.8.2: تفضيلات التنقل وUCS

يضيف هذا الإصدار تفضيل `AcApSettings.navigationQuality`، إضافةً إلى القيم الافتراضية التي يحددها المضيف عبر `AcApSettingManager.configure({ defaults })`. لا يحتاج المضيفون الحاليون إلى ترحيل: تُطبّق القيم الافتراضية المضمنة تلقائيًا، وتتقدم تفضيلات المستخدم على القيم الافتراضية للمضيف، كما أن أساليب الدوران الحر الجديدة في `AcTrView2d` إضافية. اضبط قيم المضيف قبل أول وصول إلى `AcApSettingManager.instance`. راجع أيضًا ملاحظة **الجودة الافتراضية للتحريك/الدوران المداري هي التفاصيل الكاملة** أعلاه لتغيير الافتراضي اللاحق.

::: info ترحيل الإعدادات
يتم ترحيل الإعداد المنطقي القديم `navigationPerformance` تلقائيًا إلى `navigationQuality` (`true` → `'performance'`، `false` → `'quality'`)، وتُزال المفاتيح المهجورة `ucsIconVisible` / `ucsIconOpacity`. لا يحتاج المستخدمون إلى مسح `localStorage` يدويًا.
:::

::: info تنقل ViewCube وعرض UCS وأوامر الواجهة
يضيف هذا الإصدار تنقل ViewCube ثلاثي الأبعاد بأسلوب AutoCAD (26 وجهًا / حرفًا / زاوية قابلة للنقر، وتدوير بالسحب، والعودة إلى SW متساوي القياس)، ويضيف إلى `AcTrView2d` واجهات API إضافية مثل `canOrbit` و`isFreeOrbit` و`setFreeOrbitEnabled`، ويعرض محور Z في أيقونة UCS عندما يكون العرض مائلًا.

تسجّل `@mlightcad/cad-simple-viewer` أيضًا `COMMANDLINE` / `COMMANDLINEHIDE` و`RIBBON` / `RIBBONCLOSE` و`SHORTCUTTOOLBAR` / `SHORTCUTTOOLBARHIDE`، وتضيف متغير النظام للقراءة فقط `RIBBONSTATE` (يبقى دائمًا متزامنًا مع `isShowRibbon`).

أصبح `isShowShortCutToolbar` فعّالًا على الأجهزة المحمولة فقط، و`isShowViewCubeCompass` على متصفحات سطح المكتب فقط؛ ويستخدم كلاهما نوع الجهاز بدلًا من عرض منطقة العرض. لا يحتاج المضيفون الحاليون إلى ترحيل.
:::

## 1.8.1: الأنماط المرئية والتظليل

::: info `SHADEMODE` / `VSCURRENT`
يسجّل هذا الإصدار `SHADEMODE` (الاسم المستعار `SHADE`) و`VSCURRENT` (الاسم المستعار `VS`)، ويبدّل رسم الشبكات الفرعية بين `2Dwireframe` / `3Dwireframe` / `Gouraud`، ويضيف `AcApVisualStyleService` و`ACAP_MESH_VISUAL_STYLE_PRESETS` في `@mlightcad/cad-simple-viewer`. يُكتب النمط المرئي في قاموس `ACAD_VISUALSTYLE` الخاص بالرسم وفي `renderMode` لمنفذ العرض النشط، ويُحفظ ويُستعاد عبر DXF.

أصبح لون خلفية التهشير `HPBACKGROUNDCOLOR` ينتقل عبر العارض وتصدير PDF وHTML. لا توجد تغييرات كاسرة في واجهات API الخاصة بالمضيف في هذا الإصدار؛ وتُرقّى `data-model` / `libredwg-converter` / `libredwg-web` معًا إلى `1.16.9` / `3.16.9` / `0.9.6`.
:::

## 1.8.0: واجهة الإضافات، واستيراد/تصدير PDF، والمجموعات والمصفوفات

::: info واجهة الإضافات تأتي من `AcApUiRegistry`
بدءًا من الإصدار الذي يتضمن هذا التغيير، مجموعات الشريط وصفوف ملف ← تصدير وأزرار شريط الأدوات في الواجهة البسيطة وألسنة اللوحة التي تخص إضافةً ما تُعلَن من وحدة `/register` الخاصة بتلك الإضافة عبر **`AcApUiRegistry`**. المضيف يرسم ما هو مسجّل فقط. الحزمة غير المثبّتة لا تُظهر واجهة.

الترحيل:

- لم يعد `@mlightcad/cad-editor` يضم أزرار الوكيل وإعدادات النموذج والسكريبت وPDF وHTML وSVG. يحمّل `@mlightcad/cad-pdf-plugin/register` و`@mlightcad/cad-html-plugin/register` و`@mlightcad/cad-svg-plugin/register` عبر `import()` الديناميكي، كما يفعل مع الوكيل وLLM والسكريبت وPaddleOCR. أبقِ هذه المحدّدات external عند تجميع المحرّر.
- أُزيلت أعلام `store.features` (`agentPlugin` و`llmPlugin` و`paddleOcrPlugin` و`scriptPlugin`).
- تستدعي الإضافة `AcApUiRegistry.register` من `/register` مع مجموعات الشريط وصفوف قائمة `file.export` ودالة `mount` للوحة ورسائل اللغات. يظهر الزر فور تنفيذ `/register`، وتُحمَّل الوحدة الثقيلة عند الأمر.
- تبني الواجهة البسيطة قائمة التصدير وأزرار شريط الأدوات الإضافية من السجل نفسه. أزل أزرار الوكيل والسكريبت المكتوبة يدويًا.
- تبقى `setAgentPaletteOpener` و`setCadScriptPaletteOpener` للمضيفين الذين لا يفتحون معرّفات لوحات السجل. يفتح `cad-editor` والواجهة البسيطة هذه المعرّفات بنفسيهما.
- يفتح `chtml` و`cpdf` حوارات بلا إطار واجهة داخل `cad-html-plugin` و`cad-pdf-plugin`. في المتصفح تسجّلهما وحدة `/register`، وعند التأكيد يُحمَّل الملحق عبر `-chtml` / `-cpdf`. تمرّر البيئات بلا واجهة `dialog: false` ليبقى `chtml` و`cpdf` موجهَي سطر أوامر. حُذف حوارا Vue `MlExportHtmlDlg` / `MlExportPdfDlg` وفئتا الأمر في المحرّر.
  :::

::: info واجهة Simple UI أصبحت داخل `cad-simple-viewer`
بدءًا من الإصدار الذي يتضمن هذا التغيير، **تمت إزالة `@mlightcad/cad-simple-ui-plugin`**. شريط الأدوات وعلامات الإرساء و`AcApPaletteHost` الافتراضي موجودة في **`@mlightcad/cad-simple-viewer`**. فعّل عبر `simpleUi` (مفعّل افتراضيًا)؛ ولـ `cad-editor` / CLI استخدم `simpleUi: false`. تمت إزالة المسار الفرعي `@mlightcad/cad-simple-viewer/find`؛ استورد واجهات البحث من `@mlightcad/cad-simple-viewer`. أُزيلت المسارات الفرعية `/simple-ui` و`/find`.
:::

::: info نقل واجهة لوحة الإرساء إلى `cad-simple-viewer`
تعيش واجهة **لوحة الإرساء** (`AcUiDockPanel`) في **`@mlightcad/cad-simple-viewer`**. تُركّب واجهة simple UI المدمجة محتوى التبويبات (الطبقات / البحث / المراجعة / القياسات) على هذا الـ dock وتسجّل `AcApPaletteHost`؛ بينما يسجّل `cad-editor` مضيف لوحة أدوات Vue.

الترحيل:

- استورد `AcUiDockPanel` و`AcUiDockPanelTab` و`AcUiDockPanelSide` من `@mlightcad/cad-simple-viewer`.
- مفاتيح الترجمة ضمن **`main.dockPanel.*`**.
- بدون مضيف يستخدم `AcApPaletteService.open` لوحة `AcUiDockPanel` (إرساء يمين / ورقة هاتف).
- التبويبات المسماة عبر `AcApPaletteService.openNamedTab` / `ACAP_PALETTE_NAMED_TAB` و**تتطلب مضيفاً مسجّلاً** (لا يوجد مسار احتياطي للإرساء للتبويبات المسماة). لوحات `HTMLElement` المستضافة ما زالت تستخدم `AcApPaletteService.open`.
  :::

::: info PaddleOCR المحلي (`@mlightcad/cad-paddleocr-plugin`)
بدءًا من الإصدار الذي يتضمن هذا التغيير، يمكن للمضيف تثبيت **`@mlightcad/cad-paddleocr-plugin`** للتعرّف البصري على النص المفكّك من PDF داخل المتصفح (`pdftext` / OCR عند الاستيراد). تسجّل معرّف `paddleocr` في `AcApTextRecognitionService`؛ وتُحمَّل ملفات Wasm ونماذج ONNX عند أول طلب OCR فقط. تعرض قائمة «التعرّف على النص المفكّك» عند الاستيراد كل خيار OCR _متاح_: PaddleOCR المحلي وكل **نموذج** LLM مُعدّ ويدعم الصور (مثل `kkidc — model-id`)، وليس صفًا واحدًا لكل مزوّد.

الترحيل:

- ثبّت `@mlightcad/cad-paddleocr-plugin` واستدعِ `registerLazyPaddleOcrPlugin` **قبل** `registerLazyLlmPlugin` حتى تعود الأسطر غير المقروءة إلى نموذج الرؤية. تقوم `@mlightcad/cad-editor` بذلك تلقائيًا عند تثبيت الحزمة.
- قدّم ملفات wasm الخاصة بـ ONNX Runtime Web من نفس المنشأ (تستخدم العروض التوضيحية `./vendor/onnxruntime/`) ومرّر `wasmPaths`.
- يمكن التحقق من تسجيل معرّف معيّن عبر `AcApTextRecognitionService.has(id)` (مثلًا تخطّي تلميح «OCR غير مُعدّ» الخاص بـ LLM عند وجود `paddleocr`).

```ts
import { registerLazyPaddleOcrPlugin } from '@mlightcad/cad-paddleocr-plugin/register'
import { registerLazyLlmPlugin } from '@mlightcad/cad-llm-plugin/register'

registerLazyPaddleOcrPlugin(pluginManager, {
  wasmPaths: './vendor/onnxruntime/'
})
registerLazyLlmPlugin(pluginManager)
```

:::

::: info إعدادات نموذج الذكاء الاصطناعي المشتركة (`@mlightcad/cad-llm-plugin`)
بدءًا من الإصدار الذي يتضمن هذا التغيير، تنتقل إعدادات مزودي LLM من `@mlightcad/cad-agent-plugin` إلى الحزمة الجديدة **`@mlightcad/cad-llm-plugin`**، فيتشارك وكيل CAD والتعرف على النص في `pdftext` (OCR) إعدادًا واحدًا. تضيف الحزمة الجديدة الأمر **LLMSETTINGS** ومربع حوار إعدادات لا يعتمد على إطار واجهة مستخدم (متاح أيضًا من علامة تبويب AI في الشريط ضمن `@mlightcad/cad-editor`)، وتضيف `@mlightcad/cad-simple-viewer` الخدمة `AcApLlmSettingsService` حتى تتمكن أي ميزة من فتح مربع الحوار أو التحقق من إعداد نموذج يدعم الصور.

ترحيل التطبيقات المضيفة:

- ثبّت `@mlightcad/cad-llm-plugin` (أصبحت تبعية peer للحزمة `@mlightcad/cad-agent-plugin`) واستدعِ `registerLazyLlmPlugin` بجانب `registerLazyAgentPlugin`. تقوم `@mlightcad/cad-editor` بذلك تلقائيًا عند تثبيت الحزمة.
- لم تعد `registerLazyAgentPlugin` تسجّل أداة التعرف على النص. أصبح معرّف الأداة `cad-llm` (كان `cad-agent`) وتسجّلها `registerLazyLlmPlugin`. أصبحت `acapAgentRecognizeText` / `cleanRecognizedText` الآن `acapLlmRecognizeText` / `acapLlmCleanRecognizedText` في `@mlightcad/cad-llm-plugin`.
- حلّ مربع الحوار محل بطاقة الإعدادات المضمنة في لوحة الوكيل، ويفتح زر الترس الأمر LLMSETTINGS.
- تبقى الإعدادات المحفوظة كما هي: لم يتغير مفتاح `localStorage` المسمى `cad-agent-plugin.llm-config`.
- عندما يدعم النموذج المستخدم النص فقط، يستخدم OCR أول نموذج مُعدّ يدعم الصور.

```ts
import { registerLazyAgentPlugin } from '@mlightcad/cad-agent-plugin/register'
import { registerLazyLlmPlugin } from '@mlightcad/cad-llm-plugin/register'

registerLazyLlmPlugin(pluginManager)
registerLazyAgentPlugin(pluginManager)
```

:::

::: info استيراد PDF: أصبح `ipdf` الآن `PDFIMPORT` / `-PDFIMPORT`
بدءًا من الإصدار الذي يتضمن هذا التغيير (1.8.0)، يستخدم أمر استيراد PDF في `@mlightcad/cad-pdf-plugin` أسماء AutoCAD:

- يفتح **PDFIMPORT** مربع الحوار **استيراد PDF** (`AcUiPdfImportDialog`) بعد اختيار الملف: الصفحة مع معاينة، ونقطة الإدراج (X/Y أو على الشاشة)، والمقياس، والوضع (استعادة الرسم / الحفاظ على مظهر PDF).
- يحتفظ **-PDFIMPORT** بمطالبات سطر الأوامر التي كانت في `ipdf` (رقم الصفحة، ونقطة الإدراج مع الخيارين **مقياس** و**الوضع**). فئته هي `AcApImportPdfPromptCmd`.

الترحيل: لم يعد `ipdf` موجودًا. يجب أن تستخدم البرامج النصية التي كانت تشغّل `executeCommand('ipdf')` وتجيب عن المطالبات الأمر `-pdfimport`؛ ويجب أن تستخدم التطبيقات المضيفة التي ترسم شريطها الخاص `pdfimport` (معرّف عنصر الشريط في cad-editor أصبح `cmd-pdfimport`). انتقلت أوصاف الأوامر من `command.ACAD.ipdf` إلى `command.ACAD.pdfimport` / `command.ACAD.-pdfimport`، ونصوص المطالبات من `jig.ipdf` إلى `jig.pdfimport` (نصوص مربع الحوار ضمن `jig.pdfimport.dialog`). يعرض `AcApPdfImportConvertor.importFromFilePicker` الآن مربع الحوار، و`importFromCommandLine` هو مسار المطالبات.
:::

::: info الكتل الذكية: بحث وتحويل (`BSEARCH`)
بدءًا من الإصدار الذي يتضمن هذا التغيير، يسجّل `@mlightcad/cad-simple-viewer` الأمر **-BSEARCH** ويضيف `@mlightcad/cad-editor` الأمر **BSEARCH** (الاسم البديل `BCONVERT`) مع علامة تبويب «بحث وتحويل» في لوحة الأدوات (قائمة بالنسخ التي تم العثور عليها) ومربع حوار التحويل إلى كتلة (في علامتي التبويب إدراج وAI).

انتقلت مطابقة الأشكال من `@mlightcad/cad-pdf-plugin` إلى `@mlightcad/cad-simple-viewer`. انقل الاستيرادات:

| `@mlightcad/cad-pdf-plugin` (مهمل)                                         | `@mlightcad/cad-simple-viewer`                                                   |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `findPdfShapeMatches`                                                      | `acedFindShapeMatches`                                                           |
| `applyPdfAffine`                                                           | `acedApplyAffine2d`                                                              |
| `pdfEntityToFeature`                                                       | `acedEntityToShapeFeature(entity, id, { matchLayer: false })`                    |
| `PdfMatchFeature` / `PdfAffine` / `PdfShapeMatch` / `PdfShapeMatchOptions` | `AcEdShapeFeature` / `AcEdAffine2d` / `AcEdShapeMatch` / `AcEdShapeMatchOptions` |

تبقى الأسماء القديمة متاحة كأسماء بديلة مهملة. انتقل نص الكتابة من `kind` إلى `label`. أُزيل أمر `pdfblock` من `@mlightcad/cad-pdf-plugin`؛ استخدم `BSEARCH` / `-BSEARCH` بدلًا منه (بعد استيراد PDF أوقف مطابقة الطبقة — طبقات PDF حسب اللون).
:::

::: info مجموعات AutoCAD (`GROUP` / `PICKSTYLE` / `GROUPDISPLAYMODE`)
بدءًا من الإصدار الذي يتضمن هذا التغيير، يسجّل `@mlightcad/cad-simple-viewer` أوامر **GROUP** و**-GROUP** و**UNGROUP** و**GROUPEDIT**، ويوسّع التحديد عندما يكون `PICKSTYLE` بقيمة `1` أو `3`، ويطبّق مقابض `GROUPDISPLAYMODE` للمجموعات القابلة للتحديد. يضيف `@mlightcad/cad-editor` أمر **CLASSICGROUP** (مربع حوار تجميع الكائنات) ولوحة الشريط الرئيسية → المجموعات.

يتطلب `@mlightcad/data-model` الذي يسجّل `PICKSTYLE` (0–3، الافتراضي `1`) و`GROUPDISPLAYMODE` (0–2، الافتراضي `2`). يوسّع التحديد المشترك للتهشير الارتباطي (`PICKSTYLE` 2/3) مؤشرات التهشير ↔ الحدود الناعمة (DXF 97/330) المخزّنة على `AcDbHatch`.
:::

::: info مؤشرات التهشير الارتباطي الناعمة (DXF 71 / 97 / 330)
بدءًا من الإصدار الذي يتضمن هذا التغيير، يخزّن `@mlightcad/data-model` معرّفات كائنات الحدود المصدرية لكل مسار على `AcDbHatch` (`pathSourceIds` / `setPathSourceIds`)، ويعيد تمريرها عبر مجموعات DXF **71** و**97** و**330**، ويعيد بناء حلقات التهشير عند تعديل حد مرتبط عبر `AcDbDatabase.hatchAssociationIndex` (أو يلغي الارتباط عند حذف آخر مصدر). يرفق `AcApHatchCmd` معرّفات المصدر عند إنشاء تهشير ارتباطي من حدود محددة؛ ويبقى وضع انتقاء النقاط دون مصادر قابلة للاستعادة غير ارتباطي.
:::

::: info المصفوفات المرتبطة (`ARRAY` / `ARRAYRECT` / `ARRAYPOLAR` / `ARRAYPATH` / `ARRAYEDIT` / `ARRAYCLOSE`)
بدءًا من الإصدار الذي يتضمن هذا التغيير، يضيف `@mlightcad/data-model` إطارًا ارتباطيًا بأسلوب ObjectARX تحت `object/assoc/` (`AcDbAssocNetwork` و`AcDbAssocAction` و`AcDbAssocDependency` و`AcDbAssocArrayActionBody` ومعاملات مستطيلة / قطبية / مسار). تُرسَم المصفوفات المرتبطة ما زال كـ `AcDbBlockReference` لكتلة مجهولة `*U`؛ ويملك جسم الإجراء المعاملات ويعيد بناء تحويلات العناصر عند التقييم.

يسجّل `@mlightcad/cad-simple-viewer` أوامر **ARRAY** و**-ARRAY** و**ARRAYRECT** و**ARRAYPOLAR** و**ARRAYPATH** و**ARRAYEDIT** و**ARRAYCLOSE** (الاسم المستعار `AR` → `ARRAY`). الافتراضيات: **`ARRAYASSOCIATIVITY`** (`0` / `1`، الافتراضي `1`)، **`ARRAYTYPE`** (`0` مستطيل / `1` مسار / `2` قطبي، الافتراضي `0`)، و**`ARRAYEDITSTATE`** للقراءة فقط (`0` / `1`، الافتراضي `0`؛ المضيفون يستخدمون `setArrayEditState`). إلى أن يُنفَّذ وضع مصدر ARRAYEDIT، يُبلغ ARRAYCLOSE أن الرسم ليس في حالة تحرير المصفوفة. يؤدي EXPLODE لمصفوفة مرتبطة إلى كيانات ورقية مستقلة وإزالة رسم الإجراءات؛ وتضبط مقابض المصفوفة عدد الأعمدة / الصفوف / العناصر. يضيف `@mlightcad/cad-editor` قائمة منسدلة **مصفوفة** في الرئيسية → تعديل (مستطيل / قطبي / مسار).

ترحيل المضيفين:

- ارفع `@mlightcad/data-model` (و`libredwg-converter` عند فتح DWG) مع `@mlightcad/cad-simple-viewer` / `@mlightcad/cad-editor` — يستدعي العارض `AcDbAssocManager.evaluateTopLevelNetwork` في نهاية أوامر الكتابة.
- تشمل واجهات API العامة الجديدة `AcDbAssocArray.createArray` / `AcDbAssocArrayActionBody.createInstance` و`acdbAllocateAnonymousUserBlockName` ومساعدي المنحنى `getPointAtDist` / `getFirstDeriv` على `AcDbCurve`.
- **ملاحظة DWG:** قد لا يُرجع LibreDWG الكائنات المرتبطة ذهابًا وإيابًا بعد؛ قد تظهر مصفوفة مفتوحة من DWG كـ INSERT عادي بلا جسم إجراء. فضّل DXF لاستمرارية المصفوفات المرتبطة حتى يتوسع استيراد DWG.
  :::

::: info معاينة التحديد في `cad.view.capturePreview`
بدءًا من الإصدار الذي يتضمن هذا التغيير، يقبل `CadSession.capturePreview` كائن خيارات بدل رقم `longSide` منفرد:

```ts
capturePreview?(options?: {
  longSide?: number
  selection?: boolean
}): Promise<CaptureDrawingPreviewResult>
```

في السكربت استخدم `cad.view.capturePreview({ longSide?, selection? })`. بعد `cad.selection.replace(ids)` مرّر `selection: true` لاستخراج الكيانات المحددة عبر مسار معاينة الدفعات نفسه المستخدم في ENTPREVIEW (حدود المشهد، وليس `geometricExtents` في قاعدة البيانات) وإرفاق PNG بنتيجة الأداة. التحديد الفارغ يعيد `reason: 'no-selection'`. ما زال `createDatabaseSession` بدون عارض يتخطى المعاينات.
:::

::: info معاينة الطبقات في `cad.view.capturePreview`
ابتداءً من الإصدار الذي يتضمن هذا التغيير، يضيف `CadCapturePreviewOptions` الخيار `layers?: string | string[]`، ويضيف `CaptureDrawingPreviewFailure` القيمة `'no-layers'`:

```ts
cad.view.capturePreview({ layers: ['WALL', 'DOOR'], longSide: 1024 })
```

تُرسم عناصر فضاء النموذج الموجودة على هذه الطبقات فقط (يساهم INSERT بأجزائه الموجودة على هذه الطبقات فقط)، وتُؤطَّر الصورة على النطاق المجمّع للطبقات بدلًا من الرسم كله. أسماء الطبقات غير حساسة لحالة الأحرف؛ الأسماء غير الموجودة ترمي خطأ أثناء تشغيل السكربت؛ ولا يمكن الجمع بين `layers` و`selection: true`. يُرجع `normalizeCadCapturePreviewOptions` الآن `NormalizedCadCapturePreviewOptions` (حيث `layers` مصفوفة `string[]` بلا تكرار). يجب على تطبيقات `CadSession.capturePreview` المخصّصة معالجة `options.layers` أو إرجاع `reason: 'no-layers'`. يستخدم تطبيق العارض الدالة الجديدة `AcApEntityPreviewConvertor.captureLayers(layerNames, longSide)`.
:::

::: info مدخل خفيف لصفحة فتح الملفات
بدءًا من **1.8.0**، يوفّر `@mlightcad/cad-simple-viewer` مسارًا فرعيًا خاليًا من DocManager لصفحات الهبوط. فضّل **`acuiCreateFileOpenSession`** (`createDocManager` كسول + فتح تلقائي / `attachSourcesTo`). استخدم `AcUiFileOpenLanding` عندما تفتح الرسومات بنفسك (مثل Vue `MlCadViewer`):

```ts
import { acuiCreateFileOpenSession } from '@mlightcad/cad-simple-viewer/file-open-panel'
```

استخدمه في الصفحة الرئيسية / منتقي الملفات حتى يبقى العارض الكامل كسولًا حتى فتح رسم. مقابل محرر Vue هو `@mlightcad/cad-editor/locale` لاستخدام i18n دون تركيب `MlCadViewer`.

الشرح الكامل: [لوحة فتح الملفات](./file-open-panel). عقود مصادر السحابة: [إضافة مصدر البيانات](./data-source-plugin).
:::

::: warning تمت إعادة تسمية الحزمة: `@mlightcad/cad-viewer` → `@mlightcad/cad-editor`
بدءًا من الإصدار **1.8.0**، أصبحت الحزمة التي كانت تُنشر باسم `@mlightcad/cad-viewer` تُسمى `@mlightcad/cad-editor`، ليعبّر اسمها عن وظيفتها الحقيقية.

- **الحزمة القديمة لم تعد تُحدَّث.** تتوقف `@mlightcad/cad-viewer` عند 1.7.x ولن يظهر أي إصدار لاحق في السجل، لذا فإن `pnpm add @mlightcad/cad-viewer@1.8.0` سيفشل بخطأ 404. المشروع ما زال قائمًا — لكن باسم جديد.
- **لم يتغيّر أي شيء آخر.** تحوّل اسم الحزمة وأسماء الملفات الناتجة فقط؛ أما الصادرات (`MlCadViewer` و`i18n` وغيرها) وطريقة استخدامها فلم تتغيّر.
- **أعِد التسمية ضمن الترقية نفسها**، ليبقى العارض على الإصدار نفسه الذي تستخدمه بقية الحزم:

```diff
  {
    "dependencies": {
-     "@mlightcad/cad-viewer": "1.7.8",
+     "@mlightcad/cad-editor": "1.8.0",
      "@mlightcad/cad-simple-viewer": "1.8.0"
    }
  }
```

```diff
- import { MlCadViewer, i18n } from '@mlightcad/cad-viewer'
+ import { MlCadViewer, i18n } from '@mlightcad/cad-editor'
```

إذا كنت تثبّت ملفات CDN على إصدار محدد (jsDelivr أو unpkg أو غيرهما)، فحدّث أسماء الملفات أيضًا:

```diff
- https://cdn.jsdelivr.net/npm/@mlightcad/cad-viewer@1.7.8/dist/cad-viewer.js
- https://cdn.jsdelivr.net/npm/@mlightcad/cad-viewer@1.7.8/dist/cad-viewer.css
+ https://cdn.jsdelivr.net/npm/@mlightcad/cad-editor@1.8.0/dist/cad-editor.js
+ https://cdn.jsdelivr.net/npm/@mlightcad/cad-editor@1.8.0/dist/cad-editor.css
```

::: tip اسم المستودع لم يتغيّر
مستودع GitHub أصبح الآن [`mlightcad/mlightcad`](https://github.com/mlightcad/mlightcad) (كان سابقًا `mlightcad/cad-viewer`). مسار عرض CAD Editor الحي هو `/mlightcad/cad-editor/` (العنوان القديم `/mlightcad/cad-viewer/` يعيد التوجيه). في 1.8.0 تغيّر **اسم حزمة npm** فقط؛ روابط المستودع والمشكلات في هذا الدليل تستخدم عنوان المستودع الحالي.
:::
:::

::: warning إعادة تسمية واجهة HTML العامة للتصدير (`AcExHtml` / `acexHtml`)
بدءًا من **1.8.0**، تستخدم الأنواع والدوال العامة في `@mlightcad/cad-html-core` (والتي يعيد تصديرها `@mlightcad/cad-html-plugin`) بادئات الطبقة `AcExHtml*` (للأنواع) و`acexHtml*` (للدوال)، بما يتوافق مع اصطلاح التسمية في بقية المستودع.

السلوك لم يتغيّر؛ تغيّرت أسماء الرموز فقط. حدّث الاستيرادات عند الترقية من 1.7.x:

```diff
  import {
-   type AcExSnapshot,
-   buildAcExPackage,
-   zipAcExPackageFiles,
-   unzipAcExPackageFiles,
-   packHtml,
-   packHtmlPackage
+   type AcExHtmlSnapshot,
+   acexHtmlBuildPackage,
+   acexHtmlZipPackageFiles,
+   acexHtmlUnzipPackageFiles,
+   acexHtmlPackHtml,
+   acexHtmlPackHtmlPackage
  } from '@mlightcad/cad-html-plugin'
```

ينطبق نفس التغيير على بقية مساعدات HTML-core (مثل `captureAcExSavedViewExtents` → `acexHtmlCaptureSavedViewExtents` و`buildOsnapCatalog` → `acexHtmlBuildOsnapCatalog`). واجهات مستوى الأوامر مثل `AcApHtmlConvertor` و`chtml` / `-chtml` غير متأثرة. أدلة التطوير التي تعرض الأسماء الجديدة تستهدف **1.8.0+**؛ وعلى 1.7.x استمر في استخدام الرموز القديمة.
:::

::: tip مضيف السكربت: إنشاء كيانات بُعد حقيقية (`drawDim*`)
بدءًا من الإصدار الذي يلي **1.8.0-preview.2**، يمكن لـ `cad.edit.transaction` في `@mlightcad/cad-script-core` إنشاء كيانات أبعاد — وليس قراءتها فقط:

- `drawDimAligned`، `drawDimLinear`، `drawDimDiameter`، `drawDimRadius`
- `drawDimAngular`، `drawDimArc`، `drawDimOrdinate`

يجب على الوكلاء والسكربتات استدعاء هذه الواجهات بدل تقليد الأبعاد بخطوط وأسهم ونص. القطر/نصف القطر يقبلان `center` + `radius` لتمرير لقطة الدائرة مباشرة. انظر [واجهة السكربت](../guide/script/api.md).
:::

::: tip مضيف السكربت: إحصاءات لكل كتلة على `cad.blocks`
بدءًا من الإصدار الذي يتضمن هذا التغيير، يعرض `cad.blocks` لكل كتلة `entityCount` / `typeCounts` دون مصفوفة `entities` كاملة. فضّل هذه الحقول أو `count(pred)` للتعداد. اللقطات عبر `where` / `inBlock(id, pred)` — لقطة مساحة كاملة تتوقف عند نحو 500 بمُعرّف `too_many_matches`. `where` / `count` / `inBox` تمسح مساحة النموذج والورق فقط.
:::

::: info SVG File → Open
بدءًا من **1.8.0** يمكن فتح `.svg` كرسم عبر File → Open / `openDocument` / `openUrl`. التحويل في الحزمة الجديدة [`@mlightcad/cad-svg-converter`](https://github.com/mlightcad/mlightcad/tree/main/packages/cad-svg-converter). يسجّله `initializeCadViewer` في `cad-editor` تلقائيًا؛ ومع `cad-simple-viewer` فقط استدعِ `registerSvgConverter()` مرة عند البدء. التصدير يبقى `csvg` في `cad-svg-plugin`.
:::

::: info تصدير HTML/PDF يتخطى المخططات الفارغة افتراضيًا
بدءًا من الإصدار الذي يتضمن هذا التغيير، يضيف تصدير HTML وPDF الخيار **`exportEmptyLayouts`** (الافتراضي **`false`**). تُحذف مخططات مساحة الورق التي تحتوي فقط على منفذ العرض الافتراضي لـ AutoCAD `*Paper_Space` ما لم تضبط الخيار على `true`. تُبقى مساحة النموذج دائمًا عند تصدير المخططات.

الترحيل: مرّر `exportEmptyLayouts: true` (مفتاح مربع حوار التصدير، مطالبة `-chtml` / `-cpdf`، أو السكربت `cad.file.saveHtml` / `savePdf`، أو علم CLI للمصدّر `--export-empty-layouts`) إذا احتجت علامات تبويب ورق فارغة في الناتج.
:::

::: info تقسيم تصدير PDF إلى نواة مشتركة (المتصفح + Node)
بدءًا من **1.8.0**، يستخدم تصدير PDF نفس التقسيم الطبقي لتصدير HTML. المنطق المشترك في `@mlightcad/cad-pdf-core` (نموذج الخيارات ومسار database → PDF، **بدون** اعتماد على `cad-simple-viewer` / DOM). يستهلكه واجهتان أماميتان:

| الحزمة                        | الدور                                                               |
| ----------------------------- | ------------------------------------------------------------------- |
| `@mlightcad/cad-pdf-plugin`   | أوامر المتصفح `cpdf` / `-cpdf` / `pdfimport` (وحوار التصدير في Vue) |
| `@mlightcad/cad-pdf-exporter` | DXF/DWG → PDF بلا واجهة في Node — **بدون متصفح**                    |

**مدمجو المتصفح — دون تغيير يُذكر.** استمر في استخدام `cpdf` / `-cpdf` / `pdfimport` و`AcApPdfConvertor` و`AcApPdfExportOptions` و`resolveAcApPdfExportOptions`. ثبّت الـ peer الجديد `@mlightcad/cad-pdf-core` بجانب الإضافة (نفس إصدار `cad-simple-viewer`).

**فروق واجهة / سلوك تؤثر على المستخدم:**

- خيار جديد `colorMode: 'color' | 'monochrome'` (الافتراضي `'color'`). متاح في حوار `cpdf`، وكـ**آخر** موجه لـ `-cpdf` (`Color` / `Monochrome`)، وعلى `AcApPdfExportOptions`. يجب أن تجيب سكربتات `-cpdf` الحالية عن هذا الموجه بعد إجابة وضع النص (أو ترسل سطرًا فارغًا للافتراضي).
- خادم / CI بلا متصفح: استخدم `@mlightcad/cad-pdf-exporter` (`exportFileToPdf` و`convertDatabaseToPdf`) بدل تشغيل `cpdf` عبر Playwright.

```ts
// المتصفح (الأسماء لم تتغيّر)
import {
  AcApPdfConvertor,
  resolveAcApPdfExportOptions
} from '@mlightcad/cad-pdf-plugin'

await new AcApPdfConvertor().convert(
  context,
  resolveAcApPdfExportOptions({ colorMode: 'monochrome' })
)

// Node، بدون متصفح
import { exportFileToPdf } from '@mlightcad/cad-pdf-exporter'

await exportFileToPdf('drawing.dwg', 'drawing.pdf', {
  colorMode: 'monochrome'
})
```

للاستدعاء المتقدم للمسار المشترك مباشرة، استخدم `acexPdfExportDatabase` / `acexPdfResolveExportOptions` من `@mlightcad/cad-pdf-core`. تفاصيل الخطوط والتخطيطات ووضع النص في ملفات README للحزم.
:::
