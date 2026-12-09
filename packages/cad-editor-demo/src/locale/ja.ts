export default {
  command: {
    ACAD: {
      quit: {
        description:
          'アプリケーションを終了し、開いているすべての図面を閉じます'
      },
      exit: {
        description:
          'アプリケーションを終了し、開いているすべての図面を閉じます'
      }
    }
  },

  example: {
    fileUpload: {
      productMark: 'M',
      productName: 'MLightCAD',
      productAccent: 'エディター',
      versionTag: 'v{version}',
      title: 'ブラウザで DWG / DXF 図面を開く',
      subtitle: 'ローカルで解析・表示。CAD サーバーは不要です',
      fontCdnNotice:
        'ネットワーク アクセスが制限されている国または地域にいる場合は、VPN をオンにしてください。既定のフォント ファイルは GitHub でホストされています。アクセスが制限されていると読み込みが非常に遅くなり、図面を開くのに時間がかかったり、文字が正しく表示されなかったりすることがあります。',
      newDrawing: '新規図面',
      or: 'または',
      dropFile: 'ここにファイルをドロップ、または',
      browse: '参照',

      language: '言語',
      website: '公式サイト',
      docs: 'ドキュメント',
      github: 'GitHub',
      copyright: '© MLightCAD',

      tagline: 'CAD 開発者のために',
      navLabel: 'メイン',
      navHome: 'ホーム',
      navOptions: 'オプション',
      collapseSidebar: 'サイドバーを折りたたむ',
      expandSidebar: 'サイドバーを展開',
      openDrawing: '図面を開く...',
      recentTitle: '最近開いたファイル',
      recentEmpty: 'まだ図面を開いていません',
      recentClear: '履歴をクリア',
      recentLocal: 'このデバイス',
      recentRemove: '一覧から削除',
      recentMore: 'その他の操作',
      recentBrowserHint:
        'このブラウザーでは、再読み込み後に「最近開いたファイル」のローカル図面を自動で復元できません。Chrome または Edge（File System Access API）を使うか、表示されたときにファイルを選び直してください。',
      groupDisplay: '表示',
      groupPerformance: 'パフォーマンス',
      groupInterface: 'インタフェース',
      groupMouse: 'マウス',
      groupOsnap: 'オブジェクト スナップ',
      optionsLead: 'これらの設定は、次に図面を開くときに適用されます。',
      colorTheme: '色テーマ',
      themeDark: 'ダーク',
      themeLight: 'ライト',
      themeDarkHint: '暗いキャンバスの外観',
      themeLightHint: '明るいキャンバスの外観',
      showCommandLine: 'コマンド ライン',
      showCoordinate: '座標',
      showEntityInfo: 'ロールオーバー ツールチップ',
      showEntityInfoHint: 'カーソルをオブジェクト上で止めると詳細を表示します',
      showLanguageSelector: '言語選択',
      showRibbon: 'リボン',
      showToolbar: 'ツールバー',
      showShortcutToolbar: 'ショートカット ツールバー',
      showShortcutToolbarHint:
        '電話とタブレットに元に戻す、やり直し、削除を表示します',
      showViewCubeCompass: 'ViewCube コンパス',
      showViewCubeCompassHint:
        'デスクトップのモデル空間で ViewCube の周囲にコンパスを表示します',
      showStats: 'パフォーマンス統計',
      simulatedMouse: 'タッチによる点指定',
      simulatedMouseOn: 'クロスヘア',
      simulatedMouseOff: '指',
      simulatedMouseHint:
        'クロスヘアは指先の上で拾います。指は接触点を拾います',
      osnapPerpendicular: '垂線',
      osnapTangent: '接線',
      osnapCentroid: '図心',
      osnapHint: '作図中にカーソルがスナップする幾何点',

      openOptions: '開くオプション',

      initialView: '初期ビュー',
      auto: '自動',
      autoHint: 'アクセス モードに基づく',
      extents: 'オブジェクト範囲',
      extentsHint: '図面全体を表示',
      saved: '保存済み',
      savedHint: 'AutoCAD で保存したビュー',

      accessMode: 'アクセス モード',
      read: '読み取り',
      readHint: '表示のみ',
      review: 'レビュー',
      reviewHint: '表示とレビュー',
      write: '書き込み',
      writeHint: 'フル アクセス',

      textRendering: '文字の描画',
      worker: 'ワーカー',
      workerHint: '高速、メモリ使用量大',
      mainThread: 'メイン スレッド',
      mainThreadHint: '低速、メモリ使用量小',

      progressive: '段階的',
      progressiveRendering: '段階的レンダリング',
      on: 'オン',
      progressiveOnHint:
        '解析/変換が完了するまで UI をロックし、その後シーンの読み込み中に画面移動/ズームできます',
      off: 'オフ',
      progressiveOffHint: 'オブジェクトと文字の変換がすべて完了するまで待機',

      nonPlottable: '印刷しない',
      nonPlottableLayers: '印刷しない画層',
      hide: '非表示',
      hideHint: 'Web ビューアの既定',
      show: '表示',
      showHint: 'AutoCAD エディタと同じ動作',

      curveQuality: '曲線の品質',
      navigationQuality: '画面移動とオービット',
      navigationPerformance: 'パフォーマンス優先',
      navigationBalanced: 'バランス',
      navigationFullDetail: '品質優先',
      navigationPerformanceHint:
        '操作中は細部を非表示にし、操作終了時に再表示します',
      navigationBalancedHint: '操作中はごく小さな細部だけを非表示にします',
      navigationFullDetailHint:
        '画面移動とオービット中もすべての詳細を表示します',
      curveDraft: '省メモリ',
      curveDraftHint: '頂点数が少なく、ファイルが小さい',
      curveStandard: '標準',
      curveStandardHint: 'バランス (円 1 つにつき 100 辺)',
      curveHigh: '高品質',
      curveHighHint: '滑らかな曲線、メモリ使用量大',

      paperSpaceBackground: '用紙の背景',
      paperSpaceWhite: '白',
      paperSpaceWhiteHint: 'デスクトップ CAD / 印刷プレビュー',
      paperSpaceBlack: '黒',
      paperSpaceBlackHint: 'Web ビューアの好み',

      export: '書き出し',
      exportEnable: '有効',
      exportEnableHint: 'DXF/HTML/PDF/SVG/PNG の書き出しを許可',
      exportDisable: '無効',
      exportDisableHint: '書き出しコマンドとファイル メニュー項目を非表示',

      invalidFileType:
        '無効なファイル形式です。DWG または DXF ファイルをアップロードしてください。'
    }
  }
}
