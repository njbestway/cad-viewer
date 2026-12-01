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
