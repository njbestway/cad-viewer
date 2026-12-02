export default {
  ACAD: {
    hatch: {
      description: '通过 Ribbon 上下文标签创建填充图案'
    },
    layer: {
      description: '图层属性管理器'
    },
    md: {
      description: '打开缺失/外部资源面板以处理字体、图片和外部参照'
    },
    xref: {
      description: '打开缺失/外部资源面板并定位到外部参照标签'
    },
    properties: {
      description: '图元属性面板'
    },
    find: {
      description: '打开查找面板，在各布局中搜索文字、多行文字、属性，以及块、标注、引线和表格中的文字'
    },
    countlist: {
      description: '打开计数面板以显示并管理块计数'
    },
    mem: {
      description: '打开内存分析面板以排查图纸内存占用'
    },
    pttype: {
      description: '设置点的显示样式和尺寸'
    },
    qselect: {
      description: '按对象类型与属性条件筛选图元并创建选择集'
    },
    units: {
      description: '设置长度与角度单位格式、精度、角度方向及插入内容缩放所用单位'
    },
    style: {
      description: '创建、修改或指定文字与多行文字的文字样式'
    },
    mleaderstyle: {
      description: '创建和修改多重引线对象的多重引线样式'
    },
    attedit: {
      description: '编辑块参照的属性值及其显示特性'
    },
    bsearch: {
      description: '智能块：查找相同的几何图形并将其转换为块',
      prompt: '选择要搜索的对象'
    },
    bdetect: {
      description: '智能块：查找图形中的重复对象并将其转换为块'
    },
    attdef: {
      description: '创建用于块的属性定义'
    },
    classicgroup: {
      description: '打开对象编组对话框以创建和管理编组'
    },
    matchprop: {
      description: '将选中源对象的特性应用到目标对象',
      writeRequired: '请以编辑模式打开图纸后使用 MATCHPROP',
      sourcePrompt: '选择源对象: ',
      destPrompt: '选择目标对象或 [设置(S)]: ',
      settingsKeyword: '设置',
      applied: '已将特性应用到 {count} 个对象'
    },
    purge: {
      description: '清理未使用的项目，如块定义、图层、线型、文字样式和标注样式',
      writeRequired: '请以编辑模式打开图纸后使用 PURGE'
    },
    layerstate: {
      description: '保存、恢复和管理命名图层状态'
    },
    selectsimilar: {
      description: '选择与选中对象同类型、同图层的所有对象',
      prompt: '选择要匹配的对象: ',
      selected: '已选择 {count} 个相似对象'
    },
    centermark: {
      description: '在选中圆和圆弧的圆心处创建中心标记',
      writeRequired: '请以编辑模式打开图纸后使用 CENTERMARK',
      prompt: '选择圆或圆弧: ',
      none: '选择集中没有圆或圆弧',
      created: '已创建 {count} 个中心标记'
    },
    centerline: {
      description: '在两个圆、圆弧或平行线之间创建中心线',
      writeRequired: '请以编辑模式打开图纸后使用 CENTERLINE',
      prompt: '选择两个圆、圆弧或平行线: ',
      needTwo: '请恰好选择两个对象',
      created: '已创建中心线',
      invalid: '选择集必须是两个圆/圆弧或两条平行线'
    },
    break: {
      description: '在两点处打断对象，删除两点之间的部分',
      writeRequired: '请以编辑模式打开图纸后使用 BREAK',
      promptSelect: '选择要打断的对象: ',
      invalidCurve: '所选对象不是可打断的曲线',
      lockedLayer: '对象位于锁定图层上',
      promptSecond: '指定第二个打断点或',
      firstPoint: '第一点(F)',
      promptFirst: '指定第一个打断点: ',
      promptSecondPoint: '指定第二个打断点: ',
      done: '对象已打断',
      noop: '打断点未删除对象的任何部分'
    },
    lengthen: {
      description: '修改对象的长度和圆弧的包含角',
      writeRequired: '请以编辑模式打开图纸后使用 LENGTHEN',
      promptSelect: '选择对象或',
      promptSelectObject: '选择要拉长的对象: ',
      invalidCurve: '所选对象不是可拉长的曲线',
      lockedLayer: '对象位于锁定图层上',
      closedCurve: '闭合对象无法拉长',
      modeDelta: '增量(DE)',
      modePercent: '百分比(P)',
      modeTotal: '总计(T)',
      promptDelta: '输入增量长度: ',
      promptPercent: '输入百分比长度: ',
      promptTotal: '指定总长度: ',
      done: '对象已拉长',
      failed: '无法将对象拉长到指定值'
    },
    divide: {
      description: '沿对象按相等间隔放置点对象',
      writeRequired: '请以编辑模式打开图纸后使用 DIVIDE',
      promptSelect: '选择要定数等分的对象: ',
      invalidCurve: '所选对象不是曲线',
      lockedLayer: '对象位于锁定图层上',
      promptSegments: '输入线段数目: ',
      done: '已放置 {count} 个点'
    },
    measure: {
      description: '沿对象按指定距离放置点对象',
      writeRequired: '请以编辑模式打开图纸后使用 MEASURE',
      promptSelect: '选择要定距等分的对象: ',
      invalidCurve: '所选对象不是曲线',
      lockedLayer: '对象位于锁定图层上',
      promptDistance: '指定线段长度: ',
      tooMany: '线段长度过小，将产生过多的点',
      done: '已放置 {count} 个点'
    },
    align: {
      description: '在二维中将对象与其他对象对齐',
      writeRequired: '请以编辑模式打开图纸后使用 ALIGN',
      promptSelect: '选择对象: ',
      promptSrc1: '指定第一个源点: ',
      promptDst1: '指定第一个目标点: ',
      promptSrc2: '指定第二个源点或按 ENTER 继续: ',
      promptDst2: '指定第二个目标点: ',
      promptScale: '是否基于对齐点缩放对象?',
      yes: '是(Y)',
      no: '否(N)',
      done: '对象已对齐',
      degenerate: '源点不能重合'
    },
    filter: {
      description: '按多个特性条件过滤对象以创建选择集'
    },
    addselected: {
      description: '创建与选定对象类型和图层相同的新对象',
      writeRequired: '请以编辑模式打开图纸后使用 ADDSELECTED',
      prompt: '选择源对象: ',
      unsupported: '无法使用 ADDSELECTED 创建类型为“{type}”的对象'
    },
    draworder: {
      description: '更改对象的显示顺序，将其移到其他对象之前或之后',
      writeRequired: '请以编辑模式打开图纸后使用 DRAWORDER',
      promptSelect: '选择对象: ',
      promptMode: '输入对象排序选项',
      front: '前置',
      back: '后置',
      above: '对象之上',
      under: '对象之下',
      promptReference: '选择参照对象: ',
      done: '已更改 {count} 个对象的绘图次序'
    },
    boundary: {
      description: '根据包围内部点的边界创建闭合多段线',
      writeRequired: '请以编辑模式打开图纸后使用 BOUNDARY',
      promptPoint: '指定内部点: ',
      noBoundary: '在拾取点周围找不到边界',
      done: '已创建 {count} 条边界多段线'
    },
    overkill: {
      description: '删除重复或完全重叠的对象',
      writeRequired: '请以编辑模式打开图纸后使用 OVERKILL',
      promptSelect: '选择对象: ',
      none: '未找到重复对象',
      done: '已删除 {count} 个重复对象'
    },
    quickproperties: {
      description: '切换当前选择集的紧凑浮动特性面板'
    },
    activityinsights: {
      description: '打开活动见解面板，显示命令与图形修改的时间轴'
    },
    bedit: {
      description: '打开块编辑器以修改块定义',
      writeRequired: '请以编辑模式打开图形后再使用 BEDIT',
      prompt: '选择块参照：',
      notBlock: '所选对象不是块参照',
      notFound: '未找到块定义',
      protected: '该块定义不可编辑',
      alreadyEditing: '已有块编辑器会话正在打开',
      started: '正在编辑块“{name}”——请在编辑栏中保存或放弃'
    },
    dataextraction: {
      description: '提取对象工程量与特性，导出为 Excel 或 CSV 表格'
    }
  },
  USER: {}
}
