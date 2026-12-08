export default {
  command: {
    ACAD: {
      quit: {
        description: '退出应用程序并关闭所有打开的图纸'
      },
      exit: {
        description: '退出应用程序并关闭所有打开的图纸'
      }
    }
  },

  example: {
    fileUpload: {
      productMark: 'M',
      productName: 'MLightCAD',
      productAccent: '编辑器',
      versionTag: 'v{version}',
      title: '在浏览器中打开 DWG 与 DXF 图纸',
      subtitle: '本地解析渲染，无需 CAD 服务器',
      fontCdnNotice:
        '如果您所在的国家或地区存在网络访问限制，请记得打开 VPN。默认字库文件托管在 GitHub 上，网络受限时访问字体会非常慢，可能导致打开图纸缓慢或图纸中的文字无法正常显示。',
      newDrawing: '新建图纸',
      or: '或',
      dropFile: '拖放文件或',
      browse: '浏览',

      language: '语言',
      website: '官方网站',
      docs: '文档中心',
      github: 'GitHub',
      copyright: '© MLightCAD',

      tagline: '为 CAD 开发者而生',
      navLabel: '主导航',
      navHome: '首页',
      navOptions: '选项',
      collapseSidebar: '收起侧栏',
      expandSidebar: '展开侧栏',
      openDrawing: '打开图纸...',
      recentTitle: '最近打开',
      recentEmpty: '还没有打开过图纸',
      recentClear: '清空记录',
      recentLocal: '本机文件',
      recentRemove: '从列表中移除',
      recentMore: '更多操作',
      recentBrowserHint:
        '当前浏览器无法在刷新后自动重新打开「最近打开」中的本地文件。请使用 Chrome 或 Edge（支持 File System Access API），或在提示时重新选择文件。',
      groupDisplay: '显示',
      groupPerformance: '性能',
      groupInterface: '界面',
      groupMouse: '鼠标',
      groupOsnap: '对象捕捉',
      optionsLead: '这些设置在下次打开图纸时生效。',
      colorTheme: '颜色主题',
      themeDark: '深色',
      themeLight: '浅色',
      themeDarkHint: '深色画布界面',
      themeLightHint: '浅色画布界面',
      showCommandLine: '命令行',
      showCoordinate: '坐标',
      showEntityInfo: '悬停提示',
      showEntityInfoHint: '光标在对象上停留时显示图元信息',
      showLanguageSelector: '语言菜单',
      showRibbon: '功能区',
      showToolbar: '工具栏',
      showShortcutToolbar: '快捷工具栏',
      showShortcutToolbarHint: '在手机和平板上显示撤销、重做和删除',
      showViewCubeCompass: 'ViewCube 指南针',
      showViewCubeCompassHint: '在桌面端模型空间的 ViewCube 周围显示指南针',
      showStats: '性能统计',
      simulatedMouse: '触摸取点',
      simulatedMouseOn: '十字光标',
      simulatedMouseOff: '指尖',
      simulatedMouseHint: '十字光标在指尖上方取样；指尖模式则取触摸点',
      osnapPerpendicular: '垂足',
      osnapTangent: '切点',
      osnapCentroid: '几何中心',
      osnapHint: '绘图时十字光标可以捕捉的几何点',

      openOptions: '打开选项',

      initialView: '初始视图',
      auto: '自动',
      autoHint: '根据访问模式决定',
      extents: '范围',
      extentsHint: '缩放到整图',
      saved: '保存的视图',
      savedHint: 'AutoCAD 保存的视图',

      accessMode: '访问模式',
      read: '只读',
      readHint: '仅查看',
      review: '审阅',
      reviewHint: '查看和审阅',
      write: '可写',
      writeHint: '完整权限',

      textRendering: '文字渲染',
      worker: '工作线程',
      workerHint: '更快，占用更多内存',
      mainThread: '主线程',
      mainThreadHint: '更慢，占用更少内存',

      progressive: '渐进显示',
      progressiveRendering: '渐进渲染',
      on: '开',
      progressiveOnHint:
        '解析与转换完成前锁定界面；之后可平移缩放，场景继续加载',
      off: '关',
      progressiveOffHint: '实体和文字都转换完成后再显示',

      nonPlottable: '不打印图层',
      nonPlottableLayers: '不打印图层',
      hide: '隐藏',
      hideHint: 'Web 查看器默认',
      show: '显示',
      showHint: 'AutoCAD 编辑器语义',

      curveQuality: '曲线精度',
      navigationQuality: '平移和三维动态观察',
      navigationPerformance: '性能优先',
      navigationBalanced: '均衡',
      navigationFullDetail: '质量优先',
      navigationPerformanceHint: '导航时隐藏微小细节，停止后恢复显示',
      navigationBalancedHint: '导航时仅隐藏极小的细节',
      navigationFullDetailHint: '平移和三维动态观察时保留完整细节',
      curveDraft: '省内存',
      curveDraftHint: '顶点更少，文件更小',
      curveStandard: '标准',
      curveStandardHint: '均衡（整圆约 100 边）',
      curveHigh: '高精度',
      curveHighHint: '曲线更光滑，占用更多内存',

      paperSpaceBackground: '图纸空间背景',
      paperSpaceWhite: '白色',
      paperSpaceWhiteHint: '桌面 CAD / 打印预览',
      paperSpaceBlack: '黑色',
      paperSpaceBlackHint: 'Web 查看器常用',

      export: '导出',
      exportEnable: '启用',
      exportEnableHint: '允许 DXF/HTML/PDF/SVG/PNG 导出',
      exportDisable: '禁用',
      exportDisableHint: '隐藏导出命令与 File 菜单项',

      invalidFileType: '文件类型无效，请上传 DWG 或 DXF 文件。'
    }
  }
}
