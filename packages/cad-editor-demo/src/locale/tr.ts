export default {
  command: {
    ACAD: {
      quit: {
        description: 'Uygulamadan çıkar ve tüm açık çizimleri kapatır'
      },
      exit: {
        description: 'Uygulamadan çıkar ve tüm açık çizimleri kapatır'
      }
    }
  },

  example: {
    fileUpload: {
      productMark: 'M',
      productName: 'MLightCAD',
      productAccent: 'Editör',
      versionTag: 'v{version}',
      title: 'DWG ve DXF çizimlerini tarayıcıda açın',
      subtitle: 'Yerel ayrıştırma — CAD sunucusu gerekmez',
      fontCdnNotice:
        'Ağ erişimi kısıtlı bir ülke veya bölgedeyseniz lütfen bir VPN açın. Varsayılan yazı tipi dosyaları GitHub üzerinde barındırılır; erişim kısıtlıyken çok yavaş yüklenirler, bu da çizimlerin geç açılmasına veya metinlerin doğru görüntülenmemesine neden olabilir.',
      newDrawing: 'Yeni Çizim',
      or: 'veya',
      dropFile: 'Dosyayı bırakın veya',
      browse: 'göz atın',

      language: 'Dil',
      website: 'Resmi Web Sitesi',
      docs: 'Belgeler',
      github: 'GitHub',
      copyright: '© MLightCAD',

      tagline: 'CAD geliştiricileri için',
      navLabel: 'Ana gezinme',
      navHome: 'Ana sayfa',
      navOptions: 'Seçenekler',
      collapseSidebar: 'Kenar çubuğunu daralt',
      expandSidebar: 'Kenar çubuğunu genişlet',
      openDrawing: 'Çizim aç...',
      recentTitle: 'Son açılanlar',
      recentEmpty: 'Henüz bir çizim açılmadı',
      recentClear: 'Kayıtları temizle',
      recentLocal: 'Bu cihazda',
      recentRemove: 'Listeden kaldır',
      recentMore: 'Diğer işlemler',
      recentBrowserHint:
        'Bu tarayıcı, yeniden yüklendikten sonra Son açılanlar listesindeki yerel dosyaları otomatik olarak geri yükleyemez. Chrome veya Edge kullanın (File System Access API) ya da istendiğinde dosyayı yeniden seçin.',
      groupDisplay: 'Görüntü',
      groupPerformance: 'Performans',
      groupInterface: 'Arayüz',
      groupMouse: 'Fare',
      groupOsnap: 'Nesne yakalama',
      optionsLead: 'Bu ayarlar bir sonraki çizim açılışında uygulanır.',
      colorTheme: 'Renk teması',
      themeDark: 'Koyu',
      themeLight: 'Açık',
      themeDarkHint: 'Koyu tuval görünümü',
      themeLightHint: 'Açık tuval görünümü',
      showCommandLine: 'Komut satırı',
      showCoordinate: 'Koordinatlar',
      showEntityInfo: 'Üzerinde bekleme ipuçları',
      showEntityInfoHint:
        'İmleç bir nesnenin üzerinde durduğunda ayrıntıları göster',
      showLanguageSelector: 'Dil seçici',
      showRibbon: 'Şerit',
      showToolbar: 'Araç çubuğu',
      showShortcutToolbar: 'Kısayol araç çubuğu',
      showShortcutToolbarHint:
        'Telefon ve tablette geri al, yinele ve sil düğmelerini gösterir',
      showViewCubeCompass: 'ViewCube pusulası',
      showViewCubeCompassHint:
        'Masaüstünde model alanında ViewCube çevresinde pusulayı gösterir',
      showStats: 'Performans istatistikleri',
      simulatedMouse: 'Dokunarak nokta seçme',
      simulatedMouseOn: 'Artı imleç',
      simulatedMouseOff: 'Parmak',
      simulatedMouseHint:
        'Artı imleç parmak ucunun üstünden alır; parmak temas noktasını alır',
      osnapPerpendicular: 'Dik',
      osnapTangent: 'Teğet',
      osnapCentroid: 'Ağırlık merkezi',
      osnapHint: 'Çizerken imlecin yakaladığı geometrik noktalar',

      openOptions: 'Açma seçenekleri',

      initialView: 'İlk görünüm',
      auto: 'Otomatik',
      autoHint: 'Erişim moduna göre',
      extents: 'Kapsam',
      extentsHint: 'Çizimi sığdır',
      saved: 'Kayıtlı',
      savedHint: 'AutoCAD kayıtlı görünümü',

      accessMode: 'Erişim modu',
      read: 'Oku',
      readHint: 'Yalnızca görüntüle',
      review: 'İnceleme',
      reviewHint: 'Görüntüle ve incele',
      write: 'Yaz',
      writeHint: 'Tam erişim',

      textRendering: 'Metin oluşturma',
      worker: 'İşçi',
      workerHint: 'Daha hızlı, daha fazla bellek',
      mainThread: 'Ana iş parçacığı',
      mainThreadHint: 'Daha yavaş, daha az bellek',

      progressive: 'Aşamalı',
      progressiveRendering: 'Aşamalı oluşturma',
      on: 'Açık',
      progressiveOnHint:
        'Ayrıştırma/dönüşüm bitene kadar arayüzü kilitle; sonra sahne yüklenirken pan/zoom',
      off: 'Kapalı',
      progressiveOffHint: 'Varlık ve metin geometrisi dönüşene kadar bekle',

      nonPlottable: 'Yazdırılamayan',
      nonPlottableLayers: 'Yazdırılamayan katmanlar',
      hide: 'Gizle',
      hideHint: 'Web görüntüleyici varsayılanı',
      show: 'Göster',
      showHint: 'AutoCAD düzenleyici semantiği',

      curveQuality: 'Eğri kalitesi',
      navigationQuality: 'Kaydırma ve yörünge',
      navigationPerformance: 'Performans',
      navigationBalanced: 'Dengeli',
      navigationFullDetail: 'Kalite',
      navigationPerformanceHint:
        'Gezinme sırasında küçük ayrıntıları gizler, durunca geri getirir',
      navigationBalancedHint:
        'Gezinme sırasında yalnızca çok küçük ayrıntıları gizler',
      navigationFullDetailHint:
        'Kaydırma ve yörünge hareketi sırasında tüm ayrıntıları korur',
      curveDraft: 'Bellek',
      curveDraftHint: 'Daha az tepe noktası, daha küçük dosyalar',
      curveStandard: 'Standart',
      curveStandardHint: 'Dengeli (daire başına 100 kenar)',
      curveHigh: 'Kalite',
      curveHighHint: 'Daha pürüzsüz eğriler, daha fazla bellek',

      paperSpaceBackground: 'Kağıt arka planı',
      paperSpaceWhite: 'Beyaz',
      paperSpaceWhiteHint: 'Masaüstü CAD / yazdırma önizlemesi',
      paperSpaceBlack: 'Siyah',
      paperSpaceBlackHint: 'Web görüntüleyici tercihi',

      export: 'Dışa aktarma',
      exportEnable: 'Etkin',
      exportEnableHint: 'DXF/HTML/PDF/SVG/PNG dışa aktarmaya izin ver',
      exportDisable: 'Devre dışı',
      exportDisableHint:
        'Dışa aktarma komutlarını ve File menü öğelerini gizle',

      invalidFileType:
        'Geçersiz dosya türü. Lütfen DWG veya DXF dosyaları yükleyin.'
    }
  }
}
