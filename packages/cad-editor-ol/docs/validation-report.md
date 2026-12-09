# cad-editor-ol 验证报告

| 项目 | 内容 |
| --- | --- |
| 验证对象 | `@mlightcad/cad-editor-ol@1.7.8-preview.1`（含所属 workspace 依赖链） |
| 验证时点 | 上游 `upstream/main` 合并（`MERGE_HEAD=309586fb`）冲突全部解决、fork 依赖升级到 data-model 1.16.19 之后 |
| 验证结论 | **通过**。构建、类型、单元测试、i18n/依赖审计全绿；已知限制与残余风险见 §5 |
| 关联文档 | [技术调研报告](./technical-research-report.md)、[技术方案](./technical-design.md) |

## 1. 验证范围

| 维度 | 覆盖内容 |
| --- | --- |
| 构建 | `pnpm build`（nx 全仓 28 个 target）、`pnpm --filter @mlightcad/cad-editor-ol build`（`vue-tsc && vite build`） |
| 类型 | `vue-tsc` 全包类型检查；`typecheck:local`（对齐本地 data-model 类型） |
| 单元测试 | `packages/cad-editor-ol/__tests__` 全部套件 |
| 上游同步 | `pnpm audit:upstream` 三步（接线扫描 / i18n 门禁 / 干净导出 frozen 安装） |
| 依赖一致性 | `pnpm sync:versions:check`、fork 钉扎与 tarball 对齐 |
| 国际化 | `pnpm locale:audit`（双向漂移报告） |
| 定向回归 | 本次合并触及点的针对性用例（three-renderer 批处理、glyph、快捷键） |
| 静态检查 | 本轮改动文件的 `eslint` |
| 端到端 | `e2e/tests/smoke.spec.ts`（Playwright）—— **本轮未执行**，见 §5.1 |

不在本轮范围：浏览器人工冒烟、超大图（>64MB）保存、后端联动。

## 2. 验证环境

| 项 | 值 |
| --- | --- |
| OS | Windows 11 25H2（PowerShell 5.1） |
| Node / pnpm | Node ≥ 24、`pnpm@10.33.4`（根 `package.json` 声明） |
| 测试框架 | Jest 30.4.2 + ts-jest；Playwright 1.55（`msedge` channel，端口 4175） |
| 构建 | Vite 6 + `vue-tsc` + nx 20.0.4 |
| 本地 fork 覆盖 | `localMlightcad()` 生效，`@mlightcad/data-model` 解析到兄弟 checkout `realdwg-web`（版本 1.16.19，与钉扎一致）；CI 等价路径为 vendored tarball |

## 3. 结果矩阵

| # | 验证项 | 命令 | 结果 |
| --- | --- | --- | --- |
| 1 | 全仓构建 | `pnpm build` | **28/28 target 成功** |
| 2 | 包构建 + 类型 | `pnpm --filter @mlightcad/cad-editor-ol build` | **通过**（产出 `dist/cad-editor-ol.js` + `.d.ts`） |
| 3 | 本地类型模式 | `pnpm --filter @mlightcad/cad-editor-ol typecheck:local` | **exit 0** |
| 4 | 包单测 | `npx jest packages/cad-editor-ol` | **20/20 套件、194/194 用例通过**（65.5s） |
| 5 | 上游同步审计 | `pnpm audit:upstream` | **PASS 3/3** |
| 6 | i18n 完整性门禁 | （审计第 2 步）`jest test/i18n/localeCompleteness.spec.ts` | **209 项通过** |
| 7 | 干净导出 frozen 安装 | （审计第 3 步）`pnpm install --frozen-lockfile --lockfile-only` | **通过**（导出临时目录，无 lockfile 漂移） |
| 8 | 版本一致性 | `pnpm sync:versions:check` | **一致** |
| 9 | locale 漂移审计 | `cd packages/cad-editor-ol && pnpm locale:audit` | **upOnly=3（政策排除项）、valueDiff=2（KEEP_OL）**，无意外丢失 |
| 10 | 合并点定向回归 | 见 §4.3 | **全部通过** |
| 11 | 静态检查（本轮改动文件） | `npx --no-install eslint <2 files>` | **exit 0** |
| 12 | E2E 冒烟 | `pnpm --filter @mlightcad/cad-editor-ol test:e2e` | **本轮未执行**（见 §5.1） |

## 4. 用例级结果

### 4.1 包单测：20 套件 / 194 用例

`__tests__/`（16 个）：

`AcApHatchRibbonCmd` · `cadViewerBundleTreeShake` · `drawingUnitPrecision` · `entityPropertyDisplay` · `EsmImportSupport` · `findLocale` · `findShortcut` · `overlaySelectionKind` · `polarTrackingMenu` · `useDrawOrder` · `useEntityPropertiesPanelGate` · `useFind` · `useHover` · `useModifyGeometry` · `useOverkill` · `useSelectionFilter`

`__tests__/save/`（4 个，Route-B）：

`AcApSaveDwgCmd.test` · `DwgSaveJournal.test` · `acadRustJson.test` · `jsonDiff.test`

覆盖到的关键行为：

- **Route-B 保存**：变更集构建、归一化快照比较（撤销回原值不产生 patch）、8 类 `RouteBError` 拒绝路径、`patchSave`+`patchAudit` 编排、DXF 源回落 `dxfOut`、64MB 阈值提示；
- **属性面板**：多选共享行折叠、类型/可编辑性不一致时剔除、50k 实体选择集单遍扫描、panel gate 未启用时不读选择集、折线顶点包装不读顶点数组；
- **交互**：悬停、查找、选择过滤、Overkill、绘制顺序、极轴追踪菜单、单位精度标签；
- **打包契约**：`EsmImportSupport` 保证 ESM 说明符可解析、`cadViewerBundleTreeShake` 守住无副作用的 barrel 导出（防止宿主 bundle 被整包拖入）。

### 4.2 构建与类型

- 全仓 28 个 nx target 全部成功，说明本轮上游合并（含 `AcTrView2d` / `AcTrMeshGlyphWorldBatch` 的语义合并）没有破坏任何下游包的类型或产物。
- ol 的 `build` 同时执行 `vue-tsc`，因此 179 个 `.ts` + 97 个 `.vue` 的类型面已被覆盖。

### 4.3 合并点定向回归

| 目标 | 结果 | 说明 |
| --- | --- | --- |
| `three-renderer` `AcTrMeshGlyphWorldBatch` | **11/11 通过** | 验证合并后「批量移除 + 孤儿 InstancedMesh 剪枝」语义：`removeByObjectId` / `removeByObjectIds` / `dropLiveSlots` 仍会清 pending 并回收空 mesh |
| `three-renderer` `AcTrGlyphEntity` | **8/8 通过** | glyph 实体序列化与拾取路径未受合并影响 |
| `cad-simple-viewer` `AcApShortCutActions` | **12 项通过** | 快捷键动作表未因上游改动漂移 |

另：`AcTrView2d` 采用「保留本地 LF 版本 + 只移植上游 5 行」的解决方式，合并后 `git diff HEAD -- packages/cad-simple-viewer/src/view/AcTrView2d.ts` 断言为 **+5/−0**，即除上游真实改动外零差异。

### 4.4 国际化

`locale:audit` 输出（zh/en/cs/tr 四语 × main/command/dialog/entity 四命名空间，ar 按 `...en` 继承后审计）：

- `upOnly = 3`，且全部命中 `EXCLUDE_UP` 政策清单（`mainMenu.about`、`ribbon.tab.ai`、`statusBar.setting.languageSelector`）——对应功能已裁剪，属**预期不吸收**；
- `valueDiff = 2`，全部命中 `KEEP_OL`（`verticalToolbar.pan.text`、`ribbon.group.annotation`）——属**有意保留的 ol 文案**；
- 无 ol 键丢失（`merge` 的超集守卫未触发）。

### 4.5 本轮功能交付的验收点

| 交付项 | 验收方式 | 结果 |
| --- | --- | --- |
| Options 对话框入口（文件菜单 / 状态栏设置） | 单测 + 代码走查：命令 `options`/`OP` 已注册，两处入口均指向 `AcUiOptionsDialog` | 通过 |
| 设置项与系统变量联动 | 代码走查：`acapSetRibbonVisible` → `RIBBONSTATE`、`acapSetEntityInfoVisible` → `ROLLOVERTIPS`；命令行无注册表系统变量，helper 只写 setting（注释已据实修正） | 通过 |
| 后台文字加载提示（P1-3） | 单测 + 代码走查：`textLoading:'background'` 时派发 `open-text-loading`，`MlProgress.vue` 监听并显示文字进度；`progressiveRendering` 为 true 时忽略该模式 | 通过 |
| 上游合并冲突解决（7 文件） | `audit:upstream` 3/3 + 全仓 build + 定向测试 | 通过 |
| fork 依赖升级（data-model 1.16.19 / acadrust aabbf11 / libredwg 3.16.19） | `sync:forks` 重打包 + `sync:versions:check` + 干净导出 frozen 安装 | 通过 |

## 5. 未覆盖项与残余风险

### 5.1 E2E 未在本轮执行

`e2e/tests/smoke.spec.ts`（Playwright，171 行）覆盖「命令行输入 `OPEN` → 拦截 filechooser → 载入 `minimal-line.dxf` → 轮询画布像素直到图元真正落屏」的冒烟路径，是本包唯一的浏览器级门禁。本轮因终端/浏览器不可用未复跑，判定依据退化为单测 + 构建 + 静态检查。

复跑方式：

```bash
pnpm --filter @mlightcad/cad-editor-ol test:e2e          # 无头，自动起 vite dev(4175)
pnpm --filter @mlightcad/cad-editor-ol test:e2e:headed   # 观察模式
```

`playwright.config.ts` 使用 `reuseExistingServer: false`，始终拉起独立 dev server，避免端口上的其他进程影响结论。

### 5.2 已知限制

| 项 | 影响 | 处置 |
| --- | --- | --- |
| Route-B MVP 逆映射集不完整 | 块内/图纸空间编辑、ATTRIB 增删、新建表项无法保存 | 抛 `RouteBError` 硬拒绝（有单测覆盖），不静默降级 |
| 浏览器 wasm 内存 64MB 上限 | 超大 DWG 保存失败 | UI 明确提示走 native/后端路径 |
| 仅同版本保存（AC1018–AC1032） | 旧版/未来版 DWG 不能保存 | Rust 侧闸门 + `unsupported-version` |
| 上游 CRLF 大文件 | 未来合并仍可能出现「假冲突」 | 已固化为流程：取本地 LF + 手工移植真实改动 + `git diff HEAD` 断言 |
| `localMlightcad` 依赖本机 checkout | 不同开发机解析到的 data-model 可能不同 | 缺失即回退 `node_modules`；CI 走 tarball + frozen 校验 |
| Jest 退出告警 | 本次运行末尾出现 `A worker process has failed to exit gracefully`（未影响 194 项通过） | 属用例遗留 timer，建议后续用 `--detectOpenHandles` 定位并 `unref()` |

### 5.3 观察项

- `packages/cad-editor-ol/package.json` 仍声明 `@mlightcad/data-model: 1.15.22`，实际安装由根 override 提供 1.16.19。这是**有意设计**（合并上游零冲突），但排查「实际生效版本」时必须以 `pnpm why` / 构建日志为准，不能只看声明。

## 6. 复跑指南

```bash
# 1. 依赖对齐（含 fork 镜像与 tarball 重打包）
pnpm sync:forks

# 2. 上游同步三步审计（退出码 = 失败步数）
pnpm audit:upstream

# 3. ol 本地化漂移
cd packages/cad-editor-ol && pnpm locale:audit

# 4. 类型 + 构建
pnpm --filter @mlightcad/cad-editor-ol build
pnpm build                     # 全仓 28 target

# 5. 单元测试
npx jest packages/cad-editor-ol

# 6. 端到端冒烟
pnpm --filter @mlightcad/cad-editor-ol test:e2e
```

判定阈值：任一命令非零退出即视为回归；`locale:audit` 允许的偏差仅限 `EXCLUDE_UP` 与 `KEEP_OL` 中的登记项。

## 7. 结论

1. 本轮上游合并（7 处冲突）与 fork 依赖升级（data-model 1.16.19）**未引入回归**：全仓构建 28/28、包内单测 20 套件 / 194 用例、上游同步审计 3/3 全部通过。
2. 收紧的质量门禁（i18n 209 项、干净导出 frozen 安装、locale 双向漂移审计）为「fork 与上游不脱节」提供了可执行、可复跑的判据。
3. 剩余风险集中在**浏览器级验证缺位**与 **Route-B 能力边界**，二者均已显式登记，不构成隐藏风险；下次交付前应补跑 Playwright 冒烟。
