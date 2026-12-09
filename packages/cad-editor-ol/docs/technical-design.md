# cad-editor-ol 技术方案

| 项目 | 内容 |
| --- | --- |
| 包名 / 版本 | `@mlightcad/cad-editor-ol` / `1.7.8-preview.1`（`private`） |
| 产物 | `dist/cad-editor-ol.js` + `dist/cad-editor-ol.d.ts`（ES 库） |
| 上游基线 | `packages/cad-editor`（`@mlightcad/cad-editor`）裁剪副本 |
| 依赖内核 | `@mlightcad/cad-simple-viewer`、`@mlightcad/three-renderer`、`@mlightcad/data-model`、`@njbestway/acad-rust-converter` |
| 关联文档 | [技术调研报告](./technical-research-report.md)、[验证报告](./validation-report.md) |

## 1. 方案总览

```
业务应用（GIS 平台）
  └─ <MlCadViewer />                       ← 本包导出的唯一挂载点
       ├─ 外壳层  app/ · component/       Ribbon / 状态栏 / 面板 / 对话框（Vue）
       ├─ 接线层  command/ · composable/  49 个本地命令 + 51 个组合式函数
       ├─ 领域层  save/                    Route-B DWG 增量保存
       ├─ 资产层  locale/ · svg/ · style/
       └─ 依赖共享包（消费 dist）
            ├─ @mlightcad/cad-simple-viewer   AcApDocManager / 命令栈 / 输入 / jig
            ├─ @mlightcad/three-renderer      AcTrView2d（three.js 渲染）
            ├─ @mlightcad/data-model          AcDbDatabase（实体/表/序列化）
            └─ @njbestway/acad-rust-converter wasm DWG 解析与 patch_save
```

三条设计主线：

1. **外壳 fork、内核共享**：UI 与命令接线留在本包，渲染/输入/数据库一律用共享包，避免内核分叉。
2. **零侵入式本地依赖覆盖**：fork 依赖只在**本包 vite 配置**里重写，根 manifest 与上游保持字节一致。
3. **源路由保存，绝不静默降级**：保存策略由「源格式」决定，任何无法保真的情况都抛硬错误。

## 2. 包结构

`src/` 实测规模：`.ts` 179、`.vue` 97、`.svg` 185、`.scss` 3、`.css` 1。

| 目录 | 职责 | 现状 |
| --- | --- | --- |
| `src/app/` | 初始化与注册总线 | `app.ts`（`initializeCadViewer`）、`register.ts`(568 行)、`store.ts`、`cadViewerNotificationCenter.ts` |
| `src/command/` | 本地命令 | 49 个 `.ts`，含 HATCH 上下文色带、BSearch/BDetect、SaveDwg 等 fork 增量 |
| `src/component/` | UI | 7 个子目录：`common` / `dialog` / `layout` / `notification` / `palette` / `ribbon` / `statusBar`，共 97 个 `.vue` |
| `src/composable/` | 交互与状态 | 51 个（属性面板、选择过滤、Overkill、QuickSelect、图层、布局、测量、悬浮、撤销重做、视图矩形等） |
| `src/save/` | Route-B 保存 | `DwgSaveJournal.ts`(520)、`acadRustJson.ts`(969)、`jsonDiff.ts`、`RouteBError.ts`、`wireDwgSave.ts`、`index.ts` |
| `src/locale/` | i18n | `{zh,en,cs,tr,ar}/` × `{main,command,dialog,entity}.ts` |
| `src/svg/` | 图标 | 185 个 SVG（ribbon / 状态栏 / 面板共用） |
| `src/style/` | 全局样式 | `style.css`、`index.scss`、Ribbon 覆盖 |
| `src/types/`、`src/util/` | 类型与纯函数 | — |

包的公开面只有一行：`src/index.ts` 依次 `export * from './command' | './component' | './composable' | './locale' | './save'`。

## 3. 运行时装配

`initializeCadViewer(options)` 是唯一入口（`src/app/app.ts`）：

```ts
AcApDocManager.createInstance({
  ...options,
  simpleUi: false,                       // 关掉共享包内置的 simple-ui 外壳
  notificationCenter: {
    showDefaultUi: false,                // 保留事件桥，DOM UI 交给 Vue
    host: options.busyIndicatorHost ?? options.container
  }
})
registerCadViewerNotificationCenter()
registerCmds()        // 命令
registerDialogs()     // 对话框组件注册
registerMTextColorPicker()
registerLazyPlugins() // cad-script-plugin 等按需动态加载
```

**为什么必须 `simpleUi: false`**：共享包内置的 `AcApSimpleUiChrome` 会自动加载，画出第二条停靠工具条、强制 `isShowRibbon=false`（把 Vue ribbon 顶掉），并重复注册 `layer/find/markuppanel/measurementpanel`（与 `registerCmds()` 冲突）。

`MlCadViewer.vue`（818 行）在该基础上组织布局、事件与 viewer 生命周期；DWG 保存的文档级绑定由 `wireDwgSave()` 单独挂接（见 §7）。

## 4. 构建与运行时资源

### 4.1 双模式

| 模式 | 入口 | 产物 |
| --- | --- | --- |
| `vite`（dev） | `index.html` → `dev/main.ts` | dev server（内存） |
| `vite build`（lib） | `build.lib.entry = src/index.ts` | `dist/cad-editor-ol.js` + `.d.ts` |

### 4.2 库构建要点（`vite.config.ts`）

- `peerDepsExternal()`：`cad-simple-viewer` / `three-renderer` / `data-model` / `three` / `vue` / `element-plus` 等不打包，由宿主提供 —— 因此**运行时覆盖（§5.2）只在本包的 dev/preview 生效**。
- `@mlightcad/cad-script-plugin` 额外 `external`（含 `/register` 与 `/style.css`），运行时动态 import。
- `vite-plugin-dts` 把 `dist/index.d.ts` 重命名为 `dist/cad-editor-ol.d.ts` 并修正 sourcemap 注释，使 `exports.types` 与产物一致。
- `vite-plugin-lib-inject-css` 让 `.vue` 内样式随库入口注入，避免消费者漏引 CSS。
- `quietDistImportWarnings()`：只静音共享包 dist 中「dynamic import cannot be analyzed」的两类已知无害告警（其 `@vite-ignore` 注释被压缩掉）。
- `analyze` 模式追加 `rollup-plugin-visualizer`。

### 4.3 worker / wasm 资源

三类二进制由 `vite-plugin-static-copy` 复制到产物 `assets/`：

| 资源 | 来源 |
| --- | --- |
| `mtext-renderer-worker.js` | 本地 mtext checkout（若启用覆盖）否则 `cad-simple-viewer/dist/` |
| acadrust `parser-worker.js` | `node_modules/@njbestway/acad-rust-converter/dist/` |
| acadrust `*.wasm` | 同上（不存在则跳过，支持主线程模式） |

文件名常量集中在 `tools/worker-assets.mjs`，与 `tools/copy-workers.mjs` 共用，避免两处硬编码漂移。注意 `viteStaticCopy` 底层是 fast-glob，Windows 绝对路径必须先转正斜杠。

### 4.4 本地 CAD 资源

`caddata/` 检出（fonts / templates / samples）由自定义中间件映射到 `/cad-data/*`，dev 与 preview 都生效：带扩展名 MIME 白名单、`no-cache`、并用 `path.resolve` 前缀校验阻断 `..` 穿越。目录缺失时只告警不失败。

### 4.5 ui-components 源码别名

`@mlightcad/ui-components` 的发布产物是单文件预打包，会无条件注入 `MlToolBar` 的 CSS。vite 中把该说明符指向其 `src/index.ts`，Rollup 才能 tree-shake 掉未使用组件；同时 `optimizeDeps.exclude` 排除它，避免预打包把 locale 模块分叉（否则 `provideLocale/setLocale` 传不到组件，界面回落英文）。

## 5. 依赖治理

### 5.1 声明面与供给面分离

`package.json` 里声明的仍是**上游版本号**：

```jsonc
"@mlightcad/data-model": "1.15.22"      // peer + dev
```

实际安装由根 `pnpm-workspace.yaml` 的 override 决定：

```yaml
overrides:
  '@mlightcad/data-model': file:./vendor/njbestway-data-model-1.16.19.tgz
```

好处：合并上游时 `package.json` 不冲突；fork 版本升级只发生在 override 与 `vendor/forks.json` 两处。

`vendor/forks.json` 钉住四类依赖（pnpm 三条 + cargo 一条）：`branch` + `commit`。`tools/sync-forks.mjs` 负责镜像到 gitignored 的 `.forks/`、重打包 data-model tarball、更新 override、并对齐 `rust/Cargo.lock` 中的 acadrust 提交。

### 5.2 `localMlightcad.ts` 本地旁路

仅在本包 vite 生效，把三族依赖指向兄弟 checkout（`../../../realdwg-web`、`../../../mtext-renderer/packages/mtext-renderer`、`../../../mtext-parser`）：

| 环境变量 | 作用 |
| --- | --- |
| `CAD_LOCAL_REALDWG` | checkout 根，默认兄弟目录；`0/false/off/no` 关闭 |
| `CAD_LOCAL_REALDWG_SRC` | `1/true/yes/on` 时别名到 `src/index.ts`（免 build） |
| `CAD_LOCAL_MTEXT` | `0/false/off/no` 关闭 mtext 覆盖 |

约束（均已实现并有注释说明）：

- **每个包名只重写一次**，且用 `exact` 正则（`/^@mlightcad\/data-model$/`），深路径导入仍走 package.json exports；
- `mtext-renderer` 与 `mtext-parser` **必须成对**重写，否则 renderer 会从自己的 `node_modules` 找到第二个 parser 实例；
- `three` 一并指向本包解析到的那份，保证跨边界 `instanceof THREE.*` 成立（0.186 的 CJS shim 会碰 `process`，因此优先取 `three.module.js`）；
- mtext worker 是独立 bundle，alias 管不到，**直接复制 checkout 的产物**，保证主线程与 worker 同源；
- checkout 缺失自动回退 `node_modules`（CI 安全）；同时设置 `server.fs.allow`、`server.watch.ignored`（避免 checkout 重建反复触发 HMR）与 `optimizeDeps.exclude`（避免 `504 Outdated Optimize Dep`）。

### 5.3 同步与校验命令

```bash
pnpm sync:forks          # prebuild 自动跑：镜像 fork、重打包 tarball、对齐 lock
pnpm sync:forks:check
pnpm sync:versions:check # 全仓版本一致性
```

## 6. 国际化

### 6.1 语种与命名空间

`src/locale/{zh,en,cs,tr,ar}` × 4 个命名空间（`main` / `command` / `dialog` / `entity`）。
`ar` 不重复维护：以 `...en` spread 继承，再覆盖少量阿语条目（脚本按「生效对象」审计）。

### 6.2 上游为基 + ol overlay

`scripts/locale-merge.cjs`（`pnpm locale:audit` / `locale:merge`）定义合并规则：

| 键类别 | 处理 |
| --- | --- |
| 共享键 | 取上游值（上游是翻译权威源） |
| `KEEP_OL` 登记的共享键 | 保留 ol 值（有意修复上游误译） |
| ol-only 键/子树 | 原样保留（bsearch / bdetect / save / export 等 fork 增量） |
| up-only 键/子树 | 整体吸收（上游新增键） |
| 键序 | 上游顺序在前，ol-only 追加到所属对象末尾（diff 最小） |

例外常量现状：

- `KEEP_OL`：`main/verticalToolbar.pan.text`（上游把 PAN 译成「移动」，ol 用「平移」）、`main/ribbon.group.annotation`（与 `verticalToolbar.annotation.text` 的「批注」保持一致）。
- `EXCLUDE_UP`：`mainMenu.about`、`ribbon.tab.ai`、`statusBar.setting.languageSelector`（对应功能已裁剪，不吸收）。

`merge` 带**超集守卫**：只要 ol 的键路径在合并结果中丢失即 `FATAL` 退出，避免裁剪被上游覆盖。

### 6.3 命令提示词

本地命令通过 `AcApI18n.sysCmdPrompt` 取 `command.ACAD.<key>.prompt`，因此新增命令必须同步在 `locale/*/command.ts` 补条目，否则提示回落到原始 key。

## 7. Route-B DWG 保存

### 7.1 数据流

```
open  DWG ──(converter hooks)──► 模块级 pending capture
                                   ├─ onOriginalBytes      原始 DWG 字节（补丁基座）
                                   ├─ onEntitySnapshot     每个实体的 serde JSON（按 handle）
                                   └─ onSectionSnapshot    header / tables / blockrecord
                                          │
                        documentActivated ▼ consumeDwgCapture()
                                   DwgSaveJournal(db, capture)      ← WeakMap 绑定到 database
                                          │
   entityAppended / Modified / Erased ───┤ 维护 dirty 候选集（ATTRIB 归并到所属 INSERT）
                                          │
   SAVE  ▼ buildChanges()  ──► AcadRustChanges（RFC6902 风格）
          ▼ converter.patchSave(originalBytes, json)   → 新 DWG 字节
          ▼ converter.patchAudit(originalBytes, json)   → 保真审计（强制）
          ▼ audit.ok ? 浏览器下载 : throw RouteBError('audit-failed')
```

### 7.2 变更集构建规则

- **实体**：只处理 dirty 候选；每个候选逆序列化后与其**归一化后的打开快照**比较 —— 被撤销回原值的编辑不产生 patch（幂等，抗事件丢失/重复）。
- **ATTRIB**：编辑解析到所属 `INSERT`，按 handle 一一对应；数量变化或顺序改变直接拒绝。
- **表与头**：不做事件簿记，直接与 section 快照全量 diff（layer / ltype / style / header）。
- **新增实体**：路由到 `*Model_Space` 的 block record handle；拿不到即 `missing-baseline`。

### 7.3 错误码（`RouteBError`）

| code | 触发条件 |
| --- | --- |
| `no-original-bytes` | 无原始字节（DXF 源或捕获丢失） |
| `unsupported-version` | 源版本不在 AC1018–AC1032（同版本保存窗口） |
| `unsupported-entity` | 实体类型不在 MVP 逆映射集，或类型被改写 |
| `unsupported-edit` | 无法表达为 patch 的编辑（ATTRIB 增删、块内/图纸空间编辑等） |
| `missing-baseline` | 缺少打开时快照 |
| `new-table-entry` | 新建图层/线型/文字样式（Rust 侧 `patch_table` 不支持新增） |
| `version-mismatch` | 变更集版本与常驻库版本不一致 |
| `audit-failed` | 保存后保真审计报硬错误 |

UI 侧把 code 原样透出（`main.message.saveDwgFailed`），**不做静默降级**。

### 7.4 硬边界

- 仅同版本保存：AC1018 / AC1021 / AC1024 / AC1027 / AC1032；
- 浏览器 wasm 内存上限：`WASM_SAVE_SIZE_LIMIT = 64MB`（原始 + 中间 + 输出约 3× 文件大小），超限提示走 native/后端路径；
- MVP 拒绝：新建表项、INSERT 的 ATTRIB 增删、块定义/图纸空间内的编辑、类型改写。

### 7.5 非 DWG 源

- DXF 源或未命名新图：走 `dxfOut`（`AcApDxfConvertor`，读侧无损）；
- DWG 源但**没有** journal（例如捕获失效）：若文件名是 `.dwg` 则直接报 `no-original-bytes`，绝不偷偷导出 DXF 让用户以为保存成功。

## 8. 属性面板与选择

- `MlPaletteManager.vue` 是面板宿主，`MlEntityProperties.vue` 是表格实现。
- 子组件 emit **整组属性副本 + `entityIndex` + `commitVersion`**，父组件统一委托 `doc.entityService.setEntityProperty(...)`，随后 `bumpDatabaseRevision()` 并 `observeDatabase()`。
- 多选时共享行的解析由 `entityPropertyEdit.ts` 完成（`mlResolvePropertyEditTargets`），并对大选择集做流式折叠（50k 实体仍保持单遍扫描）。
- 面板有 gate：未启用时不读选择集，避免无谓的图元遍历。
- 快捷键受焦点守卫约束：焦点必须在 `.ml-cad-container` 内，否则不劫持宿主页面的按键。

## 9. 命令与 UI 接线

- `registerCmds()` 注册 49 个本地命令（含 `SAVEDWG`/`QSAVE`、`HATCH` 色带、`BSEARCH`/`BDETECT`、`OVERKILL`、`QSELECT`、`DRAWORDER`、`UCSMAN` 等），共享包另有上百个系统命令在 `AcApDocManager` 初始化时可用。
- `registerDialogs()` 注册 19 个对话框组件；`useDialogManager()` 统一管理打开/关闭。
- 三处合并上游时最易被冲掉的接线：
  - `src/app/register.ts`（命令/对话框注册）
  - `src/component/ribbon/MlRibbonCommands.vue`（File 菜单与 Export 子菜单）
  - `src/component/palette/MlPaletteManager.vue`（面板页签）
- 设置类开关统一走 `acapSet*Visible` 系列：`acapSetRibbonVisible` → `RIBBONSTATE`，`acapSetEntityInfoVisible` → `ROLLOVERTIPS`；命令行可见性**没有**注册表系统变量，其 helper 只写 setting（保持单一代码路径）。

## 10. 上游同步与质量门禁

```bash
git merge upstream/main           # 1. 合并
# 2. 冲突处理：注意 CRLF 假冲突（见下）
pnpm audit:upstream               # 3. 三步审计（退出码 = 失败步数）
cd packages/cad-editor-ol && pnpm locale:audit
pnpm build
npx jest packages/cad-editor-ol
```

`audit:upstream` 三步（`tools/audit-upstream-sync.mjs`）：

1. **接线扫描**：按 `EXPECTED_DEPS` / `EXPECTED_OVERRIDES` 基线校验 fork 依赖行与 override 目标（含 tarball 是否存在、converter 是否 private）；
2. **i18n 门禁**：`jest test/i18n/localeCompleteness.spec.ts`（上游七语种齐平）；
3. **干净导出**：`git checkout-index` 导出暂存态到系统临时目录 → 建 `.forks` 链接 → `pnpm install --frozen-lockfile --lockfile-only`，验证「干净检出可安装」。

**CRLF 陷阱**：上游对 `packages/cad-simple-viewer/src/view/AcTrView2d.ts` 以 CRLF 提交，而本地 HEAD 已全 LF，导致整文件被判改写、冲突块上万行。正确解法是取本地版本后**只手工移植上游真实改动行**（本次为 5 行），并用 `git diff HEAD -- <file>` 校验为 `+5/−0`，而不是去「解决」那 8000 行假冲突。

## 11. 扩展指引

新增一个本地命令的最小闭环：

1. `src/command/AcApXxxCmd.ts` 继承 `AcEdCommand`（或 `AcApXxxCmd` 基类）；
2. `src/command/index.ts` 导出；
3. `src/app/register.ts` 在 `registerCmds()` 里 `registry.add(...)`（注意别名去重，必要时先 `removeCmd`）；
4. 对话框：`src/component/dialog/MlXxxDlg.vue` → `registerDialogs()`；
5. 文案：`src/locale/*/command.ts`（`command.ACAD.xxx.prompt`）与 `main.ts`（菜单/ribbon 标签）；
6. 入口：`MlRibbonCommands.vue`（菜单/ribbon）或 `MlPaletteManager.vue`（页签）；
7. 验证：`npx jest packages/cad-editor-ol` + `pnpm --filter @mlightcad/cad-editor-ol build`。

**边界纪律**：除非确有必要，改动只落在本包；共享包（`cad-simple-viewer` / `three-renderer`）的修改必须重建其 dist 才能被 dev 加载，且会进入上游合并的冲突面。
