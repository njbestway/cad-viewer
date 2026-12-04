export default {
  ACAD: {
    bsearch: {
      description: 'Akıllı Bloklar: aynı geometriyi bulur ve bloklara dönüştürür',
      prompt: 'Aranacak nesneleri seçin'
    },
    bdetect: {
      description: 'Akıllı Bloklar: çizimdeki yinelenen nesneleri bulur ve bloklara dönüştürür'
    },
    hatch: {
      description: 'Şerit tabanlı bağlamsal iş akışıyla tarama dolgusu oluşturur'
    },
    layer: {
      description: 'Katman özellikleri yöneticisi'
    },
    md: {
      description: 'Yazı tipi, görsel ve xref’ler için Eksik / Harici Kaynaklar paletini açar'
    },
    xref: {
      description: 'Eksik / Harici Kaynaklar paletini Xref sekmesinde açar'
    },
    properties: {
      description: 'Varlık özellikleri paleti'
    },
    find: {
      description: 'Yerleşimler arasında metin, çok satırlı metin, öznitelikler ile blok, ölçü, kılavuz ve tablolardaki metni aramak için Bul paletini açar'
    },
    countlist: {
      description: 'Sayılan blokları görüntülemek ve yönetmek için Sayım paletini açar'
    },
    mem: {
      description: 'Çizim bellek kullanımını analiz etmek için Bellek profili paletini açar'
    },
    pttype: {
      description: 'Nokta nesnelerinin görüntü stilini ve boyutunu belirler'
    },
    qselect: {
      description: 'Tür ve özellik koşullarına göre nesneleri filtreleyerek bir seçim kümesi oluşturur'
    },
    units: {
      description: 'Doğrusal ve açısal birim biçimlerini, hassasiyeti, açı yönünü ve ekleme ölçek birimlerini ayarlar'
    },
    style: {
      description: 'Metin ve çok satırlı metin için metin stilleri oluşturur, değiştirir veya belirler'
    },
    mleaderstyle: {
      description: 'Çoklu önder stilleri oluşturur ve çoklu önder nesneleri için değiştirir'
    },
    attedit: {
      description: 'Bir blok referansının öznitelik değerlerini ve görüntü özelliklerini düzenler'
    },
    attdef: {
      description: 'Bir blok için öznitelik tanımı oluşturur'
    },
    classicgroup: {
      description: 'Grup oluşturmak ve yönetmek için Nesne Gruplama iletişim kutusunu açar'
    },
    matchprop: {
      description: 'Seçilen kaynak nesnenin özelliklerini hedef nesnelere uygular',
      writeRequired: 'MATCHPROP kullanmak için çizimi düzenleme modunda açın',
      sourcePrompt: 'Kaynak nesneyi seçin: ',
      destPrompt: 'Hedef nesneleri seçin veya [Ayarlar]: ',
      settingsKeyword: 'Ayarlar',
      applied: 'Özellikler {count} nesneye uygulandı'
    },
    purge: {
      description: 'Blok tanımları, katmanlar, çizgi tipleri, metin stilleri ve ölçü stilleri gibi kullanılmayan öğeleri kaldırır',
      writeRequired: 'PURGE kullanmak için çizimi düzenleme modunda açın'
    },
    layerstate: {
      description: 'Adlandırılmış katman durumlarını kaydeder, geri yükler ve yönetir'
    },
    selectsimilar: {
      description: 'Seçilen nesnelerle aynı tür ve katmandaki tüm nesneleri seçer',
      prompt: 'Eşleştirilecek nesneleri seçin: ',
      selected: '{count} benzer nesne seçildi'
    },
    centermark: {
      description: 'Seçilen daire ve yayların merkezlerinde merkez işaretleri oluşturur',
      writeRequired: 'CENTERMARK kullanmak için çizimi düzenleme modunda açın',
      prompt: 'Daireleri veya yayları seçin: ',
      none: 'Seçimde daire veya yay yok',
      created: '{count} merkez işareti oluşturuldu'
    },
    centerline: {
      description: 'İki daire, yay veya paralel çizgi arasında merkez çizgisi oluşturur',
      writeRequired: 'CENTERLINE kullanmak için çizimi düzenleme modunda açın',
      prompt: 'İki daire, yay veya paralel çizgi seçin: ',
      needTwo: 'Tam olarak iki nesne seçin',
      created: 'Merkez çizgisi oluşturuldu',
      invalid: 'Seçim iki daire/yay veya iki paralel çizgi olmalıdır'
    },
    break: {
      description: 'Nesneyi iki noktada böler ve aradaki parçayı kaldırır',
      writeRequired: 'BREAK kullanmak için çizimi düzenleme modunda açın',
      promptSelect: 'Bölünecek nesneyi seçin: ',
      invalidCurve: 'Seçilen nesne bölünebilir bir eğri değil',
      lockedLayer: 'Nesne kilitli bir katmanda',
      promptSecond: 'İkinci bölme noktasını belirtin veya',
      firstPoint: 'İlk nokta',
      promptFirst: 'İlk bölme noktasını belirtin: ',
      promptSecondPoint: 'İkinci bölme noktasını belirtin: ',
      done: 'Nesne bölündü',
      noop: 'Bölme noktaları nesnenin hiçbir parçasını kaldırmıyor'
    },
    lengthen: {
      description: 'Nesnelerin uzunluğunu ve yayların iç açısını değiştirir',
      writeRequired: 'LENGTHEN kullanmak için çizimi düzenleme modunda açın',
      promptSelect: 'Bir nesne seçin veya',
      promptSelectObject: 'Uzatılacak nesneyi seçin: ',
      invalidCurve: 'Seçilen nesne uzatılabilir bir eğri değil',
      lockedLayer: 'Nesne kilitli bir katmanda',
      closedCurve: 'Kapalı nesneler uzatılamaz',
      modeDelta: 'Fark',
      modePercent: 'Yüzde',
      modeTotal: 'Toplam',
      promptDelta: 'Fark uzunluğunu girin: ',
      promptPercent: 'Yüzde uzunluğunu girin: ',
      promptTotal: 'Toplam uzunluğu belirtin: ',
      done: 'Nesne uzatıldı',
      failed: 'Nesne istenen değere uzatılamıyor'
    },
    divide: {
      description: 'Nesne boyunca eşit aralıklarla nokta nesneleri yerleştirir',
      writeRequired: 'DIVIDE kullanmak için çizimi düzenleme modunda açın',
      promptSelect: 'Bölünecek nesneyi seçin: ',
      invalidCurve: 'Seçilen nesne bir eğri değil',
      lockedLayer: 'Nesne kilitli bir katmanda',
      promptSegments: 'Parça sayısını girin: ',
      done: '{count} nokta yerleştirildi'
    },
    measure: {
      description: 'Nesne boyunca ölçülen aralıklarla nokta nesneleri yerleştirir',
      writeRequired: 'MEASURE kullanmak için çizimi düzenleme modunda açın',
      promptSelect: 'Ölçülecek nesneyi seçin: ',
      invalidCurve: 'Seçilen nesne bir eğri değil',
      lockedLayer: 'Nesne kilitli bir katmanda',
      promptDistance: 'Parça uzunluğunu belirtin: ',
      tooMany: 'Parça uzunluğu çok fazla nokta oluşturur',
      done: '{count} nokta yerleştirildi'
    },
    align: {
      description: 'Nesneleri 2B ortamında diğer nesnelerle hizalar',
      writeRequired: 'ALIGN kullanmak için çizimi düzenleme modunda açın',
      promptSelect: 'Nesneleri seçin: ',
      promptSrc1: 'İlk kaynak noktayı belirtin: ',
      promptDst1: 'İlk hedef noktayı belirtin: ',
      promptSrc2: 'İkinci kaynak noktayı belirtin veya devam etmek için ENTER tuşuna basın: ',
      promptDst2: 'İkinci hedef noktayı belirtin: ',
      promptScale: 'Nesneler hizalama noktalarına göre ölçeklensin mi?',
      yes: 'Evet',
      no: 'Hayır',
      done: 'Nesneler hizalandı',
      degenerate: 'Kaynak noktalar çakışmamalıdır'
    },
    filter: {
      description: 'Nesneleri birden çok özellik koşuluna göre filtreleyerek seçim kümesi oluşturur'
    },
    addselected: {
      description: 'Seçili nesneyle aynı tür ve katmanda yeni bir nesne oluşturur',
      writeRequired: 'ADDSELECTED kullanmak için çizimi düzenleme modunda açın',
      prompt: 'Kaynak nesneyi seçin: ',
      unsupported: "\"{type}\" türündeki nesneler ADDSELECTED ile oluşturulamaz"
    },
    draworder: {
      description: 'Nesnelerin görüntü sırasını değiştirir; diğer nesnelerin önüne veya arkasına taşır',
      writeRequired: 'DRAWORDER kullanmak için çizimi düzenleme modunda açın',
      promptSelect: 'Nesneleri seçin: ',
      promptMode: 'Nesne sıralama seçeneğini girin',
      front: 'Öne',
      back: 'Arkaya',
      above: 'Nesnenin üstüne',
      under: 'Nesnenin altına',
      promptReference: 'Referans nesneyi seçin: ',
      done: '{count} nesnenin çizim sırası değiştirildi'
    },
    boundary: {
      description: 'Bir iç noktayı çevreleyen sınırdan kapalı çoklu çizgi oluşturur',
      writeRequired: 'BOUNDARY kullanmak için çizimi düzenleme modunda açın',
      promptPoint: 'İç noktayı belirtin: ',
      noBoundary: 'Seçilen noktanın çevresinde sınır bulunamadı',
      done: '{count} sınır çoklu çizgisi oluşturuldu'
    },
    overkill: {
      description: 'Yinelenen veya tamamen çakışan nesneleri siler',
      writeRequired: 'OVERKILL kullanmak için çizimi düzenleme modunda açın',
      promptSelect: 'Nesneleri seçin: ',
      none: 'Yinelenen nesne bulunamadı',
      done: '{count} yinelenen nesne silindi'
    },
    quickproperties: {
      description: 'Geçerli seçim için kompakt yüzen özellik panelini açıp kapatır'
    },
    activityinsights: {
      description: 'Komutların ve çizim değişikliklerinin zaman çizelgesini gösteren Etkinlik Öngörüleri panelini açar'
    },
    bedit: {
      description: 'Blok tanımını değiştirmek için blok düzenleyiciyi açar',
      writeRequired: 'BEDIT kullanmak için çizimi düzenleme modunda açın',
      prompt: 'Blok başvurusu seçin: ',
      notBlock: 'Seçilen nesne bir blok başvurusu değil',
      notFound: 'Blok tanımı bulunamadı',
      protected: 'Bu blok tanımı düzenlenemez',
      alreadyEditing: 'Bir blok düzenleyici oturumu zaten açık',
      started: '“{name}” bloğu düzenleniyor — düzenleyici çubuğundan kaydedin veya atın'
    },
    dataextraction: {
      description: 'Nesne miktarlarını ve özelliklerini Excel veya CSV tablosuna çıkarır'
    }
  },
  USER: {}
}
