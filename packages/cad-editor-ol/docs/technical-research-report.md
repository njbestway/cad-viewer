# cad-editor-ol 技术调研报告

| 项目 | 内容 |
| --- | --- |
| 包名 | `@mlightcad/cad-editor-ol` |
| 当前版本 | `1.7.8-preview.1`（`private: true`，不参与上游发布） |
| 上游基线 | `packages/cad-editor`（`@mlightcad/cad-editor`），本仓库同树 fork |
| 调研结论 | 采用「上游 Vue 外壳 + 本地裁剪 + 替换 DWG 解析/保存内核」路线，均已落地并通过验证 |
| 文档定位 | 说明为什么这样选型，以及与备选方案相比的取舍 |

## 1. 背景

GIS 业务需要在 Web 端直接查看并轻量编辑 DWG/DXF 图纸，同时满足以下现实条件：

- 图纸来源以 DWG 为主（R2004–R2018 占比最高），不能要求用户先转 DXF；
- 浏览器端运行，不希望为「看图」引入一套后端渲染服务；
- 商业分发场景对许可证敏感，不能把 GPL 代码编进前端产物；
- 交付切面要窄：只要浏览、图层、属性、测量、查找、标注与基础编辑，不需要 AI 助手、云盘、多格式导出等外围能力；
- 后续要持续吸收上游修 bug，所以**不能把上游代码当成一次性快照**。

`cad-editor-ol` 就是在这个背景下从 `packages/cad-editor` 派生出来的私有 fork。

## 2. 目标与约束

### 2.1 功能目标

| 目标 | 说明 |
| --- | --- |
| 打开 DWG/DXF | 工具条 `Open` 或组件 `url` / `local-file`；默认不自动打开图纸 |
| 浏览与导航 | 平移、缩放、视图立方、命名视图、UCS、布局页签 |
| 查询与检查 | 图层、属性、测量（距离/角度/面积）、查找、快速选择、选择过滤 |
| 基础编辑 | 修改几何、夹点、撤销重做、标注与引线样式、HATCH 上下文色带 |
| 输出 | DXF 导出（File → Export → Convert）；DWG 增量保存（Route-B） |
| 中文化 | 强制中文优先，同时保留 en/cs/tr/ar |

### 2.2 非功能约束

- **许可**：前端产物不得包含 GPL 代码；DWG 解析器必须是宽松许可（MPL-2.0 可接受，文件级 copyleft，不要求运行时隔离）。
- **性能**：大图打开不能冻结 UI；文字（MTEXT）排版必须可后台化；16ms 合并窗口内到达的异步绘制批次不能丢。
- **可维护**：与上游差异必须可枚举、可重放，合并上游时能靠审计脚本发现「接线被冲掉」。
- **可构建**：CI 与没有本地 checkout 的机器必须能干净构建（`--frozen-lockfile`）。

## 3. 关键调研问题

调研围绕六个决定性问题展开，每个问题都存在「省事但留坑」的选项，这里记录取舍依据。

1. 应用形态：直接用上游包，还是 fork 一份？
2. DWG 解析：用 GPL 的 libredwg，还是 MPL-2.0 的 acadrust，还是后端转换？
3. 渲染内核：是否引入 OpenLayers？包名里的 `ol` 到底代表什么？
4. DWG 写回：DXF 中转、后端重写，还是原字节增量补丁？
5. UI 层：自研组件还是复用 `@mlightcad/ribbon` + `element-plus`？
6. 依赖供给：发布私有包，还是 workspace 内 pin 住 fork 产物？

## 4. 方案对比

### 4.1 应用形态

| 方案 | 优点 | 缺点 | 结论 |
| --- | --- | --- | --- |
| 直接依赖上游 `@mlightcad/cad-editor` | 零维护成本，跟随上游发布 | 无法移除 AI/云盘/多格式导出；无法替换 DWG 内核；品牌与信息架构不可控 | 否决 |
| **fork 裁剪（本方案）** | 可裁剪功能面、可替换内核、可强制语种；上游修 bug 仍可合并 | 需要维护同步纪律与裁剪清单 | **采纳** |
| 完全自研 UI 壳 | 信息架构完全自由 | 命令/对话框/图层面板要从零实现，成本以人年计 | 否决 |

关键判断：**ol 的短板从来不是引擎能力，而是上游 Vue 外壳的接线**。共享包 `cad-simple-viewer` 在 `AcApDocManager` 初始化时已注册上百个系统命令，fork 需要做的是「裁剪 + 接线」，不是「重写」。

### 4.2 DWG 解析与许可

| 方案 | 许可 | 能力 | 结论 |
| --- | --- | --- | --- |
| libredwg converter | GPL-3.0 | 读 DWG 成熟 | 否决：GPL 传染性不可接受 |
| **acad-rust（acadrust）** | **MPL-2.0** | 读 DWG R13–R2018+，读 DXF，且可写 DWG | **采纳** |
| 后端转换服务 | 无前端许可问题 | 需部署与带宽，首屏延迟高 | 仅作为超限兜底（>64MB 保存） |

落地事实：

- DWG 解析链路是 `DWG --(wasm dwg_to_dxf)--> DXF --(TS 解析)--> AcDbDatabase` 的**双跳**；
- worker 的真实理由是**性能与内存**（不冻结 UI、wasm 堆可 terminate 回收），不是许可隔离；
- 转换器保留 `useWorker: false` 的主线程 opt-in 路径，用于排障；
- **不加载** GPL 的 libredwg converter：注册层只给 DWG 槽挂 acad-rust 转换器。

### 4.3 渲染内核与「ol」命名

包名里的 `ol`（OpenLayers）是历史命名，**当前实现并未引入 OpenLayers**：

- 渲染链为 `three-renderer` + `cad-simple-viewer` 的 `AcTrView2d`（three.js）；
- 绘制命令、`AcEdInputManager`、jig 预览机制都在共享包内；
- 因此排查渲染/拾取问题应直接看 `packages/cad-simple-viewer` 与 `packages/three-renderer`，不要在 ol 包内找 view 实现。

若未来需要与 OpenLayers 底图叠加，正确做法是在**应用层**做坐标同步（把 AcTrView2d 的视口变换映射到 OL 视图），而不是替换渲染内核。

### 4.4 DWG 写回

| 方案 | 保真度 | 复杂度 | 结论 |
| --- | --- | --- | --- |
| DXF 导出 | 读侧无损，**但不能回写 DWG** | 低 | 仅用于 DXF 源/新图 |
| DXF → DWG 中转 | **有损**：DXF 读取器对未建模实体只存 `raw_dxf_codes`，`raw_dwg_data` 恒为 `None`，写出时整类实体被丢弃（内部大图语料单图最高丢 3 万余个实体） | 中 | 否决 |
| 后端重写 DWG | 可做到高保真 | 需把整库上送后端，服务化成本高 | 备选 |
| **Route-B 原字节增量补丁** | 未编辑记录 verbatim 直通，只重编码 touched 记录 | 高（需打开时快照 + 变更集 + 保真审计） | **采纳** |

Route-B 的核心洞察：**既然「库→DWG」这条路有损，就不要走它**。保存时把变更集以 RFC6902 形式施加到「打开时的原始字节」上，未触碰的记录原样保留，因此保真度由「读侧逆序列化能力」决定，而不是由「写侧建模覆盖率」决定。

### 4.5 UI 组件与布局

| 方案 | 结论 |
| --- | --- |
| `@mlightcad/ribbon` + `@mlightcad/ui-components` + `element-plus` | **采纳**：Ribbon/面板/对话框与上游同构，合并上游时 UI 层 diff 最小 |
| 自研设计系统 | 否决：与上游分叉过大，后续无法吸收 UI 修复 |

一处必要的构建调整：`@mlightcad/ui-components` 的发布产物会无条件注入 `MlToolBar` 的 CSS，因此本包在 vite 中把它**别名到源码入口**，让 Rollup 能 tree-shake 掉未使用组件。

### 4.6 依赖供给

| 方案 | 结论 |
| --- | --- |
| 发布私有 npm 包 | 否决：fork 产物不该有发布面，版本语义与上游冲突 |
| **workspace 内 pin + vendored tarball + 本地旁路 alias** | **采纳** |

具体三层：

1. `vendor/forks.json` + `tools/sync-forks.mjs` 钉住 fork 仓库/branch/commit，生成 gitignored 的 `.forks/` 镜像并重打包 `vendor/njbestway-data-model-<ver>.tgz`；
2. 根 `pnpm-workspace.yaml` 用 `file:` override 把 `@mlightcad/data-model` 指到 tarball，保证全 workspace 只有一个实例；
3. `localMlightcad.ts` **只在本包的 vite 配置里**把 `@mlightcad/data-model` / `mtext-*` / `three` 重写到兄弟 checkout，根配置与其他包保持与上游一致 —— 这是「合并上游不冲突」的关键设计。

## 5. 裁剪范围与依据

| 移除项 | 依据 |
| --- | --- |
| CAD Agent（`cad-agent-plugin` / LLM） | 业务不需要，且会拖入庞大的 AI SDK 依赖图 |
| HTML / PDF / SVG / PNG 导出 | 交付面不含，且各自带一整条渲染管线 |
| OneDrive / Google Drive | 存储由业务后端负责 |
| ja / ko 语种 | 交付语种为 zh/en/cs/tr/ar 五语种 |

| 保留项 | 说明 |
| --- | --- |
| CAD Script 面板 | `@mlightcad/cad-script-plugin`，作为运行时 peer 动态加载 |
| DXF 导出 | File → Export → Convert（`AcApDxfConvertor`） |
| 图层 / 属性 / 测量 / 查找 | 核心编辑能力 |
| Route-B DWG 保存 | `SAVEDWG` / `QSAVE` |

## 6. 风险登记

| 风险 | 影响 | 缓解措施 |
| --- | --- | --- |
| 上游漂移导致接线丢失 | 新功能无入口、菜单缺项 | `pnpm audit:upstream` 三步审计 + 合并后 `locale:audit` |
| 上游以 CRLF 提交大文件（如 `AcTrView2d.ts`） | 合并时出现「上万行假冲突」 | 已在流程中识别：取本地 LF 版本后**只移植真实改动行**，用 `git diff HEAD` 校验为 +N/−0 |
| 浏览器 wasm 保存内存上限 | 超大图保存失败 | 64MB 硬阈值 + 明确错误提示，超大图走后端 native 路径 |
| Route-B MVP 逆映射集不完整 | 部分编辑无法保存 | `RouteBError` **硬拒绝**，绝不静默降级成有损输出 |
| 本地旁路目录依赖 checkout | 不同机器构建结果不一致 | checkout 缺失自动回退 node_modules；CI 走 tarball 并做 frozen 校验 |
| fork 包不参与发布 | 版本语义与上游脱节 | 依赖 `sync:forks` + `sync:versions:check` 统一对齐 |

## 7. 结论

1. **形态**：fork `packages/cad-editor` 做裁剪，是唯一能同时满足「功能面可控 + 可吸收上游修复 + 内核可替换」的选项。
2. **解析**：acadrust（MPL-2.0）替代 libredwg（GPL），DWG 走双跳解析；worker 是性能手段而非合规手段。
3. **保存**：Route-B 原字节增量补丁是当前唯一既保真又可浏览器落地的 DWG 写回方案；DXF 中转因未建模实体丢失被明确否决。
4. **渲染**：沿用 three-renderer/AcTrView2d，「ol」仅为历史命名；与 OpenLayers 的集成应放在应用层坐标同步。
5. **依赖**：fork 产物不发布，靠 vendored tarball + 本地旁路 alias 供给，保证根仓与上游字节一致、合并低冲突。

上述结论对应的实现细节与验证数据，分别见 [技术方案](./technical-design.md) 与 [验证报告](./validation-report.md)。
