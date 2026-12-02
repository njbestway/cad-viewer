#!/usr/bin/env node
/**
 * 上游同步标准三步审计 —— 每次 `git merge upstream/main` 后必跑一次。
 *
 *   [1/3] package.json 本地接线扫描
 *         防自动合并把与上游修改相邻的 fork 依赖行当同一 hunk 吞掉
 *         （历史事故：CLI / cad-simple-viewer-demo / cad-diff-viewer-example
 *         的 @njbestway/acad-rust-converter 依赖被静默删除）。
 *         校验 EXPECTED_DEPS 基线 + pnpm-workspace.yaml fork overrides +
 *         vendor tarball 存在性 + acadrust cargo git 钉扎（Cargo.toml branch /
 *         Cargo.lock SHA ↔ vendor/forks.json），并列出相对 HEAD 变更的
 *         manifest 供人工复核。
 *
 *   [2/3] i18n 完整性门禁
 *         jest test/i18n/localeCompleteness.spec.ts（上游 v1.8.1 起要求
 *         en/ar/cs/zh/ja/ko/tr 七语种键齐平；本地新增键必须七语种同步补齐）。
 *
 *   [3/3] 干净导出 frozen 校验
 *         git checkout-index 干净导出（仅跟踪文件）后在导出目录跑
 *         pnpm install --frozen-lockfile --lockfile-only。
 *         mtext fork 依赖现为 file:./.forks/ 镜像 override：导出目录内
 *         先建 .forks junction 指向主仓镜像（避免重复克隆构建）再校验。
 *         注意：checkout-index 导出的是 INDEX（暂存态）——审计前先 git add。
 *
 * 用法：
 *   node tools/audit-upstream-sync.mjs            # 全量三步
 *   node tools/audit-upstream-sync.mjs --step 1   # 只跑某一步
 *   node tools/audit-upstream-sync.mjs --skip-frozen
 *   pnpm audit:upstream
 *
 * 配套（ol locale 双向漂移，独立机制）：
 *   cd packages/cad-editor-ol && pnpm locale:audit   # scripts/locale-merge.cjs
 *
 * 退出码 = 失败步数（0 = 全过）。
 */
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

// ---------- [1/3] 本地接线基线（2026-12 核实；fork 接线演进时更新此处） ----------
/**
 * 各包必须存在的 fork 依赖行（dependencies 或 devDependencies 均可）。
 * CLI 用 '0.1.0'（发布面走 npm 存档独立仓），其余本地消费者走 workspace:*
 * （由 pnpm-workspace.yaml override 统一链接到在树 private 源码）。
 */
const EXPECTED_DEPS = {
  'cad-simple-viewer-cli': { '@njbestway/acad-rust-converter': '0.1.0' },
  'cad-simple-viewer-demo': { '@njbestway/acad-rust-converter': 'workspace:*' },
  'cad-diff-viewer-example': {
    '@njbestway/acad-rust-converter': 'workspace:*'
  },
  'cad-editor-ol': { '@njbestway/acad-rust-converter': 'workspace:*' }
}
/** pnpm-workspace.yaml 必须保留的 fork overrides（值为正则或精确串） */
const EXPECTED_OVERRIDES = {
  '@mlightcad/data-model':
    /^file:\.\/vendor\/njbestway-data-model-[\d.]+\.tgz$/,
  '@mlightcad/mtext-parser': 'file:./.forks/mtext-parser',
  '@mlightcad/mtext-renderer':
    'file:./.forks/mtext-renderer/packages/mtext-renderer',
  '@njbestway/acad-rust-converter': 'workspace:*'
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'))
}

function parseOverrides(yamlPath) {
  const overrides = {}
  let inOverrides = false
  for (const line of fs.readFileSync(yamlPath, 'utf8').split(/\r?\n/)) {
    if (!inOverrides) {
      if (/^overrides:\s*$/.test(line)) inOverrides = true
      continue
    }
    if (/^[^\s#]/.test(line)) break
    const m = line.match(/^\s+'?([^':\s]+)'?:\s*'?(.+?)'?\s*$/)
    if (m) overrides[m[1]] = m[2]
  }
  return overrides
}

function step1() {
  const failures = []
  const ok = msg => console.log('  ok   ' + msg)
  const bad = msg => {
    failures.push(msg)
    console.log('  FAIL ' + msg)
  }

  // 1a. 各包 fork 依赖行
  for (const [pkg, deps] of Object.entries(EXPECTED_DEPS)) {
    const manifestPath = path.join(rootDir, 'packages', pkg, 'package.json')
    if (!fs.existsSync(manifestPath)) {
      bad(`${pkg}: package.json 不存在`)
      continue
    }
    const manifest = readJson(manifestPath)
    const all = { ...manifest.dependencies, ...manifest.devDependencies }
    for (const [name, spec] of Object.entries(deps)) {
      if (all[name] === spec) ok(`${pkg}: ${name}@${spec}`)
      else if (all[name] === undefined)
        bad(
          `${pkg}: 缺失 ${name}（应为 '${spec}'）——疑似自动合并吞行，手动补回`
        )
      else bad(`${pkg}: ${name}  specifier '${all[name]}' ≠ 期望 '${spec}'`)
    }
  }

  // 1b. workspace overrides + vendor tarball
  const overrides = parseOverrides(path.join(rootDir, 'pnpm-workspace.yaml'))
  for (const [name, expect] of Object.entries(EXPECTED_OVERRIDES)) {
    const actual = overrides[name]
    const pass =
      expect instanceof RegExp ? expect.test(actual ?? '') : actual === expect
    if (pass) ok(`override ${name}: ${actual}`)
    else
      bad(`pnpm-workspace.yaml override ${name}: '${actual}' 不满足 ${expect}`)
  }
  const dm = overrides['@mlightcad/data-model'] ?? ''
  if (dm.startsWith('file:./')) {
    const tgz = path.join(rootDir, dm.slice('file:./'.length))
    if (fs.existsSync(tgz)) ok(`vendor tarball 存在: ${path.basename(tgz)}`)
    else bad(`vendor tarball 缺失: ${tgz}`)
  }

  // 1c. 在树 converter 源码包
  const convPkg = path.join(
    rootDir,
    'packages/acad-rust-converter/package.json'
  )
  if (fs.existsSync(convPkg) && readJson(convPkg).private === true)
    ok('packages/acad-rust-converter 在树且 private')
  else bad('packages/acad-rust-converter 缺失或非 private')

  // 1c2. acadrust cargo git 钉扎：Cargo.toml branch ↔ 清单，Cargo.lock SHA ↔ 清单
  const forks = readJson(path.join(rootDir, 'vendor/forks.json'))
  for (const [name, entry] of Object.entries(forks)) {
    if (entry.kind !== 'cargo') continue
    const crateDir = path.join(rootDir, entry.crateDir)
    const toml = fs.readFileSync(path.join(crateDir, 'Cargo.toml'), 'utf8')
    const dep = toml.match(
      new RegExp(`^${name} = \\{ git = "([^"]+)", branch = "([^"]+)"`, 'm')
    )
    const wantRepo = entry.repo.replace(/\.git$/, '')
    if (!dep) bad(`Cargo.toml 缺失 ${name} git+branch 依赖行`)
    else if (dep[1] !== wantRepo || dep[2] !== entry.branch)
      bad(
        `Cargo.toml ${name} git='${dep[1]}' branch='${dep[2]}' ≠ 清单 ${wantRepo}#${entry.branch}`
      )
    else ok(`Cargo.toml ${name}: ${dep[1]}#${dep[2]}`)
    const lock = fs.readFileSync(path.join(crateDir, 'Cargo.lock'), 'utf8')
    const pin = lock.match(
      new RegExp(
        `\\[\\[package\\]\\]\\nname = "${name}"\\nversion = "[^"]+"\\nsource = "git\\+([^#]+)#([0-9a-f]{40})"`
      )
    )
    if (!pin) bad(`Cargo.lock 未找到 ${name} 的 git 钉扎`)
    else if (
      pin[1] !== `${wantRepo}?branch=${entry.branch}` ||
      pin[2] !== entry.commit
    )
      bad(
        `Cargo.lock ${name} '${pin[1]}#${pin[2].slice(0, 7)}' ≠ 清单 '${wantRepo}?branch=${entry.branch}#${entry.commit.slice(0, 7)}'`
      )
    else ok(`Cargo.lock ${name} 钉扎 ${pin[2].slice(0, 7)} 与清单一致`)
  }

  // 1d. 信息性：相对 HEAD 变更的 manifest（人工复核自动合并结果）
  const diff = spawnSync(
    'git',
    [
      'diff',
      '--name-only',
      'HEAD',
      '--',
      '*package.json',
      'pnpm-workspace.yaml'
    ],
    { cwd: rootDir, encoding: 'utf8' }
  )
  const changed = (diff.stdout ?? '').trim().split('\n').filter(Boolean)
  if (changed.length) {
    console.log('  info 相对 HEAD 变更的 manifest（复核是否吞行/误升级）:')
    for (const f of changed) console.log('       ' + f)
  }

  // 1e. 信息性：全仓 fork 标记依赖全景（发现未登记的新接线）
  const pkgsDir = path.join(rootDir, 'packages')
  const registered = new Set(
    Object.entries(EXPECTED_DEPS).flatMap(([p, d]) =>
      Object.keys(d).map(n => `${p}/${n}`)
    )
  )
  for (const dir of fs.readdirSync(pkgsDir)) {
    const mf = path.join(pkgsDir, dir, 'package.json')
    if (!fs.existsSync(mf)) continue
    const all = {
      ...readJson(mf).dependencies,
      ...readJson(mf).devDependencies
    }
    for (const [name, spec] of Object.entries(all)) {
      if (/@njbestway\//.test(name) && !registered.has(`${dir}/${name}`))
        console.log(`  info 未登记 fork 依赖: ${dir}: ${name}@${spec}`)
    }
  }
  return failures
}

// ---------- [2/3] i18n 门禁 ----------
function step2() {
  console.log('  jest test/i18n/localeCompleteness.spec.ts ...')
  const r = spawnSync(
    'pnpm',
    ['exec', 'jest', 'test/i18n/localeCompleteness.spec.ts'],
    { cwd: rootDir, shell: true, stdio: 'inherit', timeout: 600000 }
  )
  return r.status === 0 ? [] : ['localeCompleteness 门禁未通过（见上方输出）']
}

// ---------- [3/3] 干净导出 frozen 校验 ----------
function step3() {
  const failures = []
  const tmp = path.join(os.tmpdir(), 'cad-viewer-frozen-' + Date.now())
  const prefix = tmp.replace(/\\/g, '/') + '/'
  console.log(`  git checkout-index 干净导出 -> ${tmp}`)
  const co = spawnSync('git', ['checkout-index', `--prefix=${prefix}`, '-a'], {
    cwd: rootDir,
    encoding: 'utf8',
    timeout: 300000
  })
  if (co.status !== 0) {
    return ['checkout-index 失败: ' + (co.stderr ?? '').trim()]
  }
  try {
    // file: 镜像 override 要求 .forks 目录存在；junction 复用主仓已构建
    // 镜像，避免在导出目录重复克隆/构建。
    const forksSrc = path.join(rootDir, '.forks')
    const forksDst = path.join(tmp, '.forks')
    if (fs.existsSync(forksSrc)) {
      fs.symlinkSync(forksSrc, forksDst, 'junction')
    } else {
      console.log('  warn 主仓 .forks 镜像缺失，先运行 pnpm sync:forks')
    }
    console.log(
      '  pnpm install --frozen-lockfile --lockfile-only（导出目录）...'
    )
    const r = spawnSync(
      'pnpm',
      ['install', '--frozen-lockfile', '--lockfile-only'],
      { cwd: tmp, shell: true, stdio: 'inherit', timeout: 1200000 }
    )
    if (r.status !== 0)
      failures.push(
        '干净导出 frozen 校验失败（锁与 manifest 不一致，见上方输出）'
      )
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true })
  }
  return failures
}

// ---------- 主流程 ----------
const args = process.argv.slice(2)
const stepArg = args.indexOf('--step')
const onlyStep = stepArg > -1 ? Number(args[stepArg + 1]) : null
const skipFrozen = args.includes('--skip-frozen')

const steps = [
  { n: 1, name: 'package.json 本地接线扫描', run: step1 },
  { n: 2, name: 'i18n 完整性门禁', run: step2 },
  { n: 3, name: '干净导出 frozen 校验', run: step3 }
]
let failed = 0
for (const s of steps) {
  if (onlyStep !== null && s.n !== onlyStep) continue
  if (s.n === 3 && skipFrozen) {
    console.log(`[3/3] ${s.name} —— 跳过（--skip-frozen）`)
    continue
  }
  console.log(`[${s.n}/3] ${s.name}`)
  const failures = s.run()
  if (failures.length) {
    failed++
    for (const f of failures) console.log('  ✗ ' + f)
  } else {
    console.log(`  ✓ 通过`)
  }
}
console.log(failed === 0 ? 'AUDIT PASS' : `AUDIT FAIL (${failed} step(s))`)
process.exit(failed)
