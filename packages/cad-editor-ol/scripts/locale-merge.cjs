#!/usr/bin/env node
/**
 * locale-merge.cjs — cad-editor(upstream) → cad-editor-ol locale drift治理
 *
 * 策略：上游为基 + ol 增量 overlay。
 *   - 共享键：取上游值（上游是翻译权威源）；例外登记在 KEEP_OL（ol 有意修复的标签）。
 *   - ol-only 键/子树：原样保留（bsearch/bdetect/save 等 fork 增量）。
 *   - up-only 键/子树：整体吸收（hatch/entity 等新键）。
 *   - 键序：上游顺序在前，ol-only 键追加在所属对象末尾 → 与上游 diff 最小且稳定。
 *
 * 用法（每次上游合并后跑一次 audit）：
 *   node scripts/locale-merge.cjs audit [--json <report.json>]
 *   node scripts/locale-merge.cjs merge [--json <report.json>]
 *   pnpm locale:audit / pnpm locale:merge
 *
 * 范围：zh/en/cs/tr 四个独立语种 × main/command/dialog/entity（纯对象字面量，
 * 可无 TS 依赖求值）。ar 已改为全显式目录（无 ...en* spread），由根
 * test/i18n/localeCompleteness.spec.ts 门禁保证完整翻译；merge 不重写 ar
 * 文件，仅在 audit 中按生效对象报告缺口。ja/ko 为上游独有语种，ol 不引入。
 *
 * 输出风格对齐 .prettierrc.js（2空格/单引号/无尾逗号/无分号），
 * 写完跑包内 pnpm lint:fix 做最终规范化。
 */
const fs = require('fs')
const path = require('path')

const ROOT = path.resolve(__dirname, '../../..')
const OL_DIR = path.join(ROOT, 'packages/cad-editor-ol/src/locale')
const UP_DIR = path.join(ROOT, 'packages/cad-editor/src/locale')
const LANGS = ['zh', 'en', 'cs', 'tr']
const NAMESPACES = ['main', 'command', 'dialog', 'entity']

/**
 * 共享键中 ol 值优先的例外清单（审计 valueDiff 后人工登记）。
 * 格式：'ns/dotted.path'（全语种）或 'lang/ns/dotted.path'（单语种）；
 * 末尾 '.*' 表示整个子树。例：'zh/command.ACAD.bsearch.prompt'
 */
const KEEP_OL = [
  // zh '平移'；上游 '移动' 是 PAN 误译（批次1 已修），ol 值优先
  'main/verticalToolbar.pan.text',
  // zh '批注'：与 verticalToolbar.annotation.text '批注' 保持一致（上游自身不一致）
  'main/ribbon.group.annotation'
]

/**
 * 上游新增但 ol 明确排除的功能键（不吸收）：
 * About 菜单（用户决策）、AI tab、语言选择器（ol 强制中文）。
 * 格式同 KEEP_OL；末尾 '.*' 表示子树。
 */
const EXCLUDE_UP = [
  'main/mainMenu.about',
  'main/ribbon.tab.ai',
  'main/statusBar.setting.languageSelector'
]

// ---------- 求值加载（纯对象字面量 + ar 的 import/spread） ----------
const loadCache = new Map()
function loadObj(file) {
  file = path.resolve(file)
  if (loadCache.has(file)) return loadCache.get(file)
  let src = fs.readFileSync(file, 'utf8')
  src = src.replace(/import\s+type[^;]+;?/g, '')
  const deps = {}
  src = src.replace(
    /import\s+(\w+)\s+from\s+'([^']+)'/g,
    (_m, name, spec) => {
      deps[name] = loadObj(path.resolve(path.dirname(file), spec) + '.ts')
      return ''
    }
  )
  src = src.replace(/export\s+default\s*/, 'module.exports = ')
  const mod = { exports: {} }
  // eslint-disable-next-line no-new-func
  new Function('module', 'exports', ...Object.keys(deps), src)(
    mod,
    mod.exports,
    ...Object.values(deps)
  )
  loadCache.set(file, mod.exports)
  return mod.exports
}

// ---------- 工具 ----------
function isObj(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v)
}
function flatten(obj, prefix, out) {
  out = out || new Map()
  for (const [k, v] of Object.entries(obj)) {
    const p = prefix ? prefix + '.' + k : k
    if (isObj(v)) flatten(v, p, out)
    else out.set(p, v)
  }
  return out
}
/** 子树级差异：对方完全缺失的节点只报根路径一次 */
function subtreeDiff(a, b, prefix, out) {
  out = out || []
  for (const [k, av] of Object.entries(a)) {
    const p = prefix ? prefix + '.' + k : k
    if (b === undefined || !(k in b)) {
      out.push(p)
      continue
    }
    const bv = b[k]
    if (isObj(av) && isObj(bv)) subtreeDiff(av, bv, p, out)
    else if (isObj(av) !== isObj(bv)) out.push(p + ' [type-mismatch]')
  }
  return out
}
function keepOlHit(keepSet, lang, ns, p) {
  return pathSetHit(keepSet, lang, ns, p)
}
function pathSetHit(set, lang, ns, p) {
  for (const e of set) {
    const full = lang + '/' + ns + '/' + p
    const generic = ns + '/' + p
    if (e.endsWith('.*')) {
      const base = e.slice(0, -2)
      if (full.startsWith(base + '.') || generic.startsWith(base + '.'))
        return true
    } else if (e === full || e === generic) return true
  }
  return false
}

// ---------- 审计 ----------
function auditPair(olObj, upObj) {
  const olFlat = flatten(olObj, '', null)
  const upFlat = flatten(upObj, '', null)
  const valueDiff = []
  for (const [p, ov] of olFlat) {
    if (upFlat.has(p) && upFlat.get(p) !== ov)
      valueDiff.push({ path: p, ol: ov, up: upFlat.get(p) })
  }
  return {
    olOnly: subtreeDiff(olObj, upObj, '', null),
    upOnly: subtreeDiff(upObj, olObj, '', null),
    valueDiff,
    olKeys: olFlat.size,
    upKeys: upFlat.size
  }
}

// ---------- 合并 ----------
function mergeObj(up, ol, prefix, ctx) {
  const out = {}
  for (const [k, uv] of Object.entries(up)) {
    const p = prefix ? prefix + '.' + k : k
    if (pathSetHit(ctx.excludeSet, ctx.lang, ctx.ns, p)) {
      ctx.excluded++
      continue
    }
    const ov = isObj(ol) && k in ol ? ol[k] : undefined
    if (isObj(uv)) {
      out[k] = mergeObj(uv, isObj(ov) ? ov : {}, p, ctx)
    } else if (
      ov !== undefined &&
      !isObj(ov) &&
      keepOlHit(ctx.keepSet, ctx.lang, ctx.ns, p)
    ) {
      out[k] = ov
      ctx.kept++
    } else {
      out[k] = uv
    }
  }
  // ol-only 增量追加（保留 fork 键，如 bsearch/bdetect/save）
  if (isObj(ol)) {
    for (const [k, ov] of Object.entries(ol)) {
      if (!(k in up)) {
        out[k] = ov
        ctx.overlay++
      }
    }
  }
  return out
}

// ---------- 序列化（递归 ser，风格对齐 prettier） ----------
function keyStr(k) {
  return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(k) ? k : "'" + k + "'"
}
function strLit(s) {
  const json = JSON.stringify(s)
  // 内容无单引号时转单引号定界（prettier singleQuote）；含单引号保留双引号定界
  const inner = json.slice(1, -1)
  if (!inner.includes("'") && !inner.includes('\\"')) return "'" + inner + "'"
  return json
}
function ser(value, indent) {
  if (isObj(value)) {
    const entries = Object.entries(value)
    if (entries.length === 0) return '{}'
    const body = entries
      .map(
        ([k, v]) => indent + '  ' + keyStr(k) + ': ' + ser(v, indent + '  ')
      )
      .join(',\n')
    return '{\n' + body + '\n' + indent + '}'
  }
  if (typeof value === 'string') return strLit(value)
  return JSON.stringify(value)
}
function serialize(obj) {
  return 'export default ' + ser(obj, '') + '\n'
}

// ---------- 主流程 ----------
function main() {
  const mode = process.argv[2]
  if (mode !== 'audit' && mode !== 'merge') {
    console.error('usage: node locale-merge.cjs audit|merge [--json <file>]')
    process.exit(1)
  }
  const ji = process.argv.indexOf('--json')
  const jsonOut = ji > 0 ? process.argv[ji + 1] : null
  const keepSet = new Set(KEEP_OL)
  const excludeSet = new Set(EXCLUDE_UP)
  const report = { mode, keepOl: KEEP_OL, excludeUp: EXCLUDE_UP, pairs: {}, ar: {} }
  let totals = { olOnly: 0, upOnly: 0, valueDiff: 0 }

  for (const lang of LANGS) {
    for (const ns of NAMESPACES) {
      const olObj = loadObj(path.join(OL_DIR, lang, ns + '.ts'))
      const upObj = loadObj(path.join(UP_DIR, lang, ns + '.ts'))
      const a = auditPair(olObj, upObj)
      report.pairs[lang + '/' + ns] = a
      totals.olOnly += a.olOnly.length
      totals.upOnly += a.upOnly.length
      totals.valueDiff += a.valueDiff.length
      console.log(
        `${lang}/${ns}: ol=${a.olKeys} up=${a.upKeys} | olOnly=${a.olOnly.length} upOnly=${a.upOnly.length} valueDiff=${a.valueDiff.length}`
      )
      if (mode === 'merge') {
        const ctx = { lang, ns, keepSet, excludeSet, kept: 0, overlay: 0, excluded: 0 }
        const merged = mergeObj(upObj, olObj, '', ctx)
        // 超集守卫：ol 全部键路径必须在合并结果中存活
        const mergedFlat = flatten(merged, '', null)
        const lost = [...flatten(olObj, '', null).keys()].filter(
          p => !mergedFlat.has(p)
        )
        if (lost.length) {
          console.error(`FATAL ${lang}/${ns}: ol keys lost: ${lost.join(', ')}`)
          process.exit(2)
        }
        const file = path.join(OL_DIR, lang, ns + '.ts')
        const before = fs.readFileSync(file, 'utf8').split('\n').length
        fs.writeFileSync(file, serialize(merged), 'utf8')
        const after = fs.readFileSync(file, 'utf8').split('\n').length
        console.log(
          `  merged -> ${mergedFlat.size} keys (overlay=${ctx.overlay} keepOl=${ctx.kept} excluded=${ctx.excluded}), lines ${before} -> ${after}`
        )
        report.pairs[lang + '/' + ns].merge = {
          keys: mergedFlat.size,
          overlay: ctx.overlay,
          kept: ctx.kept,
          excluded: ctx.excluded,
          linesBefore: before,
          linesAfter: after
        }
      }
    }
  }

  // ar：全显式目录，不重写；按生效对象审计（缺口由根 localeCompleteness 门禁拦截）
  for (const ns of NAMESPACES) {
    const olAr = loadObj(path.join(OL_DIR, 'ar', ns + '.ts'))
    const upAr = loadObj(path.join(UP_DIR, 'ar', ns + '.ts'))
    const a = auditPair(olAr, upAr)
    report.ar[ns] = a
    console.log(
      `ar/${ns} (effective): olOnly=${a.olOnly.length} upOnly=${a.upOnly.length} valueDiff=${a.valueDiff.length}`
    )
  }

  console.log(
    `TOTAL: olOnly=${totals.olOnly} upOnly=${totals.upOnly} valueDiff=${totals.valueDiff}`
  )
  if (jsonOut) {
    fs.mkdirSync(path.dirname(path.resolve(jsonOut)), { recursive: true })
    fs.writeFileSync(path.resolve(jsonOut), JSON.stringify(report, null, 2), 'utf8')
    console.log('report -> ' + jsonOut)
  }
}

main()