#!/usr/bin/env node
/**
 * Fork dependency sync —— 四个 njbestway fork 的单一事实源对齐工具。
 *
 * 消费形式：
 *   pnpm 镜像（见 pnpm-workspace.yaml overrides）：
 *   - @mlightcad/mtext-parser   → file:./.forks/mtext-parser（镜像构建产物）
 *   - @mlightcad/mtext-renderer → file:./.forks/mtext-renderer/packages/mtext-renderer
 *   - @mlightcad/data-model     → file:./vendor/njbestway-data-model-<ver>.tgz（预编译 tar 包）
 *   cargo git 依赖（kind: "cargo"，无镜像）：
 *   - acadrust → packages/acad-rust-converter/rust/Cargo.toml git+branch，
 *     钉扎事实源 = rust/Cargo.lock 解析 SHA（cargo 自管 CARGO_HOME/git checkout）。
 *     远程前进 → cargo update -p acadrust 刷新 lock；wasm/dist 由后续 nx build
 *     重建（Cargo.lock 在 converter 的 nx inputs 内，lock 变更即缓存失效）。
 *
 * 镜像目录 .forks/ 为 gitignored、脚本所有（只读消费，勿手改）；
 * vendor/forks.json 提交每个 fork 的 repo/branch/commit 钉扎清单。
 *
 * 模式：
 *   默认（prebuild 钩子）  git ls-remote 对比清单；远程有更新 → 拉取、重建、
 *                          重打包 data-model、cargo update、更新清单/override。
 *                          凡本次发生重建/重打包（或上次 install 失败残留）即自动重装。
 *                          离线时告警降级用现有镜像/lock（--strict 则失败）。
 *   --check                只报告是否落后（落后 exit 1），不改任何文件；
 *                          CI/frozen 环境下同样执行远程对比。
 *   --frozen               pnpm 条目严格按清单 SHA 检出并构建；cargo 条目只校验
 *                          lock SHA == 清单（纯文件检查，不调 cargo，CI 的 sync 步
 *                          先于 Rust 工具链安装）。禁止自动 bump（CI 用）。
 *   --strict               ls-remote 失败即 exit 1（仅作用于远程对比路径；
 *                          frozen 下离线由 clone/fetch 失败兜底）。
 *   CI=true 环境自动等同 --frozen（发布可复现，远端漂移不悄悄进产物）。
 *
 * 团队工作流：改本机 fork 开发仓库 → push origin → 本脚本拉取对齐。
 * 退出码：0 = 对齐；1 = 落后（--check）/ 失败 / 版本失配需手工 bump。
 */
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const manifestPath = path.join(rootDir, 'vendor', 'forks.json')
const forksDir = path.join(rootDir, '.forks')
const installPendingPath = path.join(forksDir, 'install-pending')
const workspaceYamlPath = path.join(rootDir, 'pnpm-workspace.yaml')

const argv = process.argv.slice(2)
const checkOnly = argv.includes('--check')
const strict = argv.includes('--strict')
const frozen = argv.includes('--frozen') || process.env.CI === 'true'

/** 每个 fork 的构建配方（install 一律在镜像根执行）。 */
const BUILD_RECIPES = {
  'mtext-parser': {
    artifacts: ['dist'],
    build: [['pnpm', ['build']]]
  },
  'mtext-renderer': {
    artifacts: ['packages/mtext-renderer/dist', 'packages/mtext-renderer/lib'],
    build: [['pnpm', ['--filter', '@mlightcad/mtext-renderer', 'build']]]
  },
  'realdwg-web': {
    artifacts: ['packages/data-model/dist', 'packages/data-model/lib'],
    build: [['pnpm', ['--filter', '@mlightcad/data-model...', 'build']]]
  }
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'))
}

/** UTF-8 无 BOM 写回（PS 5.1 BOM 会致 Invalid package.json）。 */
function writeJson(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n', 'utf8')
}

function run(cmd, args, cwd, timeout = 1200000) {
  // 单字符串 + shell：避免 Node 24 DEP0190（shell:true + args 数组）；
  // 含空格的参数（如临时 staging 路径）必须引号包裹，防 shell 切分。
  const quoted = args.map(a => (/\s/.test(a) ? `"${a}"` : a))
  const r = spawnSync([cmd, ...quoted].join(' '), {
    cwd,
    shell: true,
    stdio: 'inherit',
    timeout
  })
  if (r.status !== 0) {
    throw new Error(
      `${cmd} ${args.join(' ')} 失败（exit ${r.status}，cwd ${cwd}）`
    )
  }
}

function git(args, cwd, timeout = 600000) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', timeout })
  if (r.status !== 0) {
    throw new Error(`git ${args.join(' ')} 失败: ${(r.stderr ?? '').trim()}`)
  }
  return (r.stdout ?? '').trim()
}

function lsRemoteSha(repo, branch) {
  const r = spawnSync('git', ['ls-remote', repo, `refs/heads/${branch}`], {
    encoding: 'utf8',
    timeout: 60000
  })
  if (r.status !== 0) return null
  const sha = (r.stdout ?? '').trim().split(/\s+/)[0]
  return /^[0-9a-f]{40}$/.test(sha) ? sha : null
}

/**
 * cargo git 依赖的钉扎事实源：Cargo.lock 中该 crate 的 git source SHA。
 * 同时返回 source URL（含 ?branch=），供清单 repo/branch 一致性校验。
 */
function cargoLockPin(crateDir, crateName) {
  const lock = fs.readFileSync(path.join(crateDir, 'Cargo.lock'), 'utf8')
  const re = new RegExp(
    `\\[\\[package\\]\\]\\nname = "${crateName}"\\nversion = "[^"]+"\\nsource = "git\\+([^#]+)#([0-9a-f]{40})"`
  )
  const m = lock.match(re)
  if (!m) throw new Error(`Cargo.lock 未找到 ${crateName} 的 git 钉扎`)
  return { url: m[1], sha: m[2] }
}

/**
 * kind: "cargo" 条目（acadrust）：不建镜像，钉扎 = Cargo.lock SHA。
 * 默认模式远程前进时 cargo update -p 刷新 lock（wasm/dist 由后续 nx build
 * 重建，无需在此编译，也无需 pnpm install：converter 是 workspace:* 直链）。
 */
function syncCargoFork(name, entry) {
  const crateDir = path.join(rootDir, entry.crateDir)
  const pin = cargoLockPin(crateDir, name)
  const wantUrl = `${entry.repo.replace(/\.git$/, '')}?branch=${entry.branch}`
  if (pin.url !== wantUrl) {
    failures.push(
      `${name}: Cargo.lock source '${pin.url}' ≠ 清单 '${wantUrl}'（分支/仓库漂移）`
    )
    return
  }
  const short = sha => sha.slice(0, 7)

  if (checkOnly) {
    let behind = false
    let remoteVerified = false
    const remoteSha = lsRemoteSha(entry.repo, entry.branch)
    if (remoteSha === null) {
      if (strict) failures.push(`${name}: ls-remote 失败（--strict）`)
      else console.log('  warn 远程不可达，跳过远程对比（离线模式）')
    } else if (remoteSha !== pin.sha) {
      failures.push(
        `${name}: 远程 ${entry.branch} 已前进 ${short(pin.sha)} -> ${short(remoteSha)}`
      )
      behind = true
    } else {
      remoteVerified = true
    }
    if (pin.sha !== entry.commit) {
      failures.push(
        `${name}: Cargo.lock ${short(pin.sha)} ≠ 清单 ${short(entry.commit)}`
      )
      behind = true
    }
    if (!behind) {
      console.log(
        `  lock 与清单${remoteVerified ? '/远程' : '（远程未校验）'}一致 (${short(pin.sha)})`
      )
    }
    return
  }

  if (frozen) {
    // 纯文件校验：CI 的 sync 步先于 Rust 工具链安装，不能调 cargo。
    if (pin.sha !== entry.commit) {
      failures.push(
        `${name}: frozen 校验失败 lock ${short(pin.sha)} ≠ 清单 ${short(entry.commit)}`
      )
    } else {
      console.log(`  frozen 校验通过 (${short(pin.sha)})`)
    }
    return
  }

  let targetSha = pin.sha
  const remoteSha = lsRemoteSha(entry.repo, entry.branch)
  if (remoteSha === null) {
    if (strict) {
      failures.push(`${name}: ls-remote 失败（--strict）`)
      return
    }
    console.log('  warn 远程不可达，沿用 Cargo.lock 钉扎（离线模式）')
  } else if (remoteSha !== pin.sha) {
    console.log(
      `  远程更新: ${short(pin.sha)} -> ${short(remoteSha)}，cargo update -p ${name}`
    )
    run('cargo', ['update', '-p', name], crateDir)
    targetSha = cargoLockPin(crateDir, name).sha
  } else {
    console.log(`  lock 与远程一致 (${short(targetSha)})`)
  }
  if (targetSha !== entry.commit) {
    entry.commit = targetSha
    manifestChanged = true
    console.log(`  清单钉扎更新: ${short(entry.commit)}`)
  }
}

function statePath(name) {
  return path.join(forksDir, `${name}.state.json`)
}

function artifactsReady(dir, recipe) {
  return recipe.artifacts.every(rel => {
    const p = path.join(dir, rel)
    return fs.existsSync(p) && fs.readdirSync(p).length > 0
  })
}

/**
 * 确保镜像存在并检出目标 SHA。返回 { dir, shaChanged }。
 * checkout --force 会丢弃脚本自身的 peer 改写——构建后重新施加。
 */
function ensureMirror(name, entry, targetSha) {
  const dir = path.join(forksDir, name)
  if (!fs.existsSync(path.join(dir, '.git'))) {
    fs.mkdirSync(forksDir, { recursive: true })
    console.log(`  clone ${entry.repo} -> .forks/${name}`)
    git(['clone', '--branch', entry.branch, entry.repo, dir], rootDir)
  }
  let head
  try {
    head = git(['rev-parse', 'HEAD'], dir)
  } catch {
    // 损坏镜像（中断的 clone / 坏缓存解压）：删除重克隆自愈。
    console.log(`  镜像损坏，删除重克隆 .forks/${name}`)
    fs.rmSync(dir, { recursive: true, force: true })
    git(['clone', '--branch', entry.branch, entry.repo, dir], rootDir)
    head = git(['rev-parse', 'HEAD'], dir)
  }
  if (head === targetSha) return { dir, shaChanged: false }
  try {
    git(['fetch', 'origin'], dir, 300000)
  } catch (e) {
    // 离线且目标 SHA 已在本地时仍可检出；否则抛出。
    const has = spawnSync('git', ['cat-file', '-e', `${targetSha}^{commit}`], {
      cwd: dir
    })
    if (has.status !== 0) throw e
  }
  git(['checkout', '--force', targetSha], dir)
  return { dir, shaChanged: true }
}

/**
 * renderer 的 peerDependencies 含 workspace:*（其自身 workspace 语义），
 * 脱离镜像 workspace 被 cad-viewer 消费前必须转成具体版本范围。
 * 镜像为脚本所有，改写幂等可重复。
 */
function ensureRendererPeers(dir, parserVersion) {
  const pkgFile = path.join(dir, 'packages/mtext-renderer/package.json')
  const pkg = readJson(pkgFile)
  const want = `^${parserVersion}`
  if (pkg.peerDependencies?.['@mlightcad/mtext-parser'] !== want) {
    pkg.peerDependencies ??= {}
    pkg.peerDependencies['@mlightcad/mtext-parser'] = want
    writeJson(pkgFile, pkg)
    console.log(`  renderer peer 改写: @mlightcad/mtext-parser -> ${want}`)
  }
}

/**
 * parser fork 是单包仓库（无 pnpm-workspace.yaml）；镜像嵌在 cad-viewer
 * 目录内，不隔离的话 pnpm install 会向上逃逸到外层 workspace。
 * 写入最小 workspace 声明使镜像自成根（脚本所有，幂等）。
 */
function ensureParserWorkspaceIsolation(dir) {
  const wsFile = path.join(dir, 'pnpm-workspace.yaml')
  if (!fs.existsSync(wsFile)) {
    fs.writeFileSync(wsFile, 'packages:\n  - "."\n', 'utf8')
    console.log('  parser 镜像 workspace 隔离: pnpm-workspace.yaml')
  }
}

/**
 * renderer fork 的 packages/mtext-parser 在开发机上是 gitignored junction，
 * 远程克隆不含它 → workspace:* 无法解析。在镜像内重建指向 parser 镜像
 * 的 junction（脚本所有，幂等），使 renderer 自身 workspace 语义完整。
 */
function ensureRendererParserJunction(rendererDir) {
  const link = path.join(rendererDir, 'packages', 'mtext-parser')
  const target = path.join(forksDir, 'mtext-parser')
  if (fs.existsSync(link)) return
  if (!fs.existsSync(path.join(target, 'package.json'))) {
    throw new Error('parser 镜像尚未就绪，无法为 renderer 建立 workspace 链接')
  }
  fs.symlinkSync(target, link, 'junction')
  console.log(
    '  renderer 镜像 workspace 链接: packages/mtext-parser -> .forks/mtext-parser'
  )
}

function buildMirror(name, dir, recipe) {
  console.log(`  install + build .forks/${name} ...`)
  run('pnpm', ['install', '--no-frozen-lockfile'], dir)
  for (const [cmd, args] of recipe.build) run(cmd, args, dir, 900000)
}

/**
 * data-model 预编译 tar 包刷新（既有 staging 流程自动化）：
 *  staging 副本保持包名 @mlightcad/data-model（上游 exporter 的
 *  resolvePackageRoot 校验包名）、workspace:^ 依赖转镜像内固定版、
 *  删除 devDependencies/scripts → pnpm pack → vendor/ 替换。
 * 返回 override 是否变更。
 */
function refreshDataModelTarball(dir) {
  const pkgDir = path.join(dir, 'packages/data-model')
  const pkg = readJson(path.join(pkgDir, 'package.json'))
  const version = pkg.version
  const tgzName = `njbestway-data-model-${version}.tgz`
  const vendorTgz = path.join(rootDir, 'vendor', tgzName)

  const staging = fs.mkdtempSync(path.join(os.tmpdir(), 'dm-staging-'))
  try {
    const stagingPkg = path.join(staging, 'package')
    fs.cpSync(pkgDir, stagingPkg, {
      recursive: true,
      filter: src => !src.split(path.sep).includes('node_modules')
    })
    const staged = readJson(path.join(stagingPkg, 'package.json'))
    for (const [dep, spec] of Object.entries(staged.dependencies ?? {})) {
      if (typeof spec === 'string' && spec.startsWith('workspace:')) {
        const depPkg = path.join(
          dir,
          'packages',
          dep.replace('@mlightcad/', '')
        )
        staged.dependencies[dep] = readJson(
          path.join(depPkg, 'package.json')
        ).version
      }
    }
    delete staged.devDependencies
    delete staged.scripts
    writeJson(path.join(stagingPkg, 'package.json'), staged)
    run('pnpm', ['pack', '--pack-destination', staging], stagingPkg, 300000)
    const packed = fs.readdirSync(staging).find(f => f.endsWith('.tgz'))
    if (!packed) throw new Error('pnpm pack 未产出 tgz')
    fs.copyFileSync(path.join(staging, packed), vendorTgz)
    console.log(`  vendor tarball 刷新: ${tgzName}`)
  } finally {
    fs.rmSync(staging, { recursive: true, force: true })
  }

  // override 行指向新文件名；旧版本 tgz 删除（git add -A 会记录删除）。
  const yaml = fs.readFileSync(workspaceYamlPath, 'utf8')
  const m = yaml.match(/file:\.\/vendor\/(njbestway-data-model-[\d.]+\.tgz)/)
  let overrideChanged = false
  if (m && m[1] !== tgzName) {
    fs.writeFileSync(workspaceYamlPath, yaml.replace(m[1], tgzName), 'utf8')
    const oldTgz = path.join(rootDir, 'vendor', m[1])
    if (fs.existsSync(oldTgz)) fs.rmSync(oldTgz)
    console.log(`  override 升级: ${m[1]} -> ${tgzName}`)
    overrideChanged = true
  }
  return overrideChanged
}

/** parser/renderer 镜像版本与消费方 spec 失配时给出 bump 指引。 */
function collectSpecMismatches(mirrorVersions) {
  const names = {
    '@mlightcad/mtext-parser': mirrorVersions['mtext-parser'],
    '@mlightcad/mtext-renderer': mirrorVersions['mtext-renderer']
  }
  const mismatches = []
  const pkgsDir = path.join(rootDir, 'packages')
  for (const dir of fs.readdirSync(pkgsDir)) {
    const mf = path.join(pkgsDir, dir, 'package.json')
    if (!fs.existsSync(mf)) continue
    const pkg = readJson(mf)
    for (const block of [
      'dependencies',
      'devDependencies',
      'peerDependencies',
      'optionalDependencies'
    ]) {
      for (const [name, want] of Object.entries(names)) {
        if (!want) continue
        const spec = pkg[block]?.[name]
        if (spec && spec !== want) {
          mismatches.push(
            `packages/${dir}: ${block}.${name} ${spec} -> ${want}`
          )
        }
      }
    }
  }
  return mismatches
}

// ---------- 主流程 ----------
const manifest = readJson(manifestPath)
const failures = []
let manifestChanged = false
let overrideChanged = false
// 水平触发：上次 install 失败残留的 pending 标记也须补偿重装。
let installNeeded = fs.existsSync(installPendingPath)
const mirrorVersions = {}

for (const [name, entry] of Object.entries(manifest)) {
  console.log(`[fork] ${name}`)
  if (entry.kind === 'cargo') {
    try {
      syncCargoFork(name, entry)
    } catch (e) {
      failures.push(`${name}: ${e.message}`)
    }
    continue
  }
  const recipe = BUILD_RECIPES[name]
  let targetSha = entry.commit
  if (!frozen || checkOnly) {
    const remoteSha = lsRemoteSha(entry.repo, entry.branch)
    if (remoteSha === null) {
      if (strict) {
        failures.push(`${name}: ls-remote 失败（--strict）`)
        continue
      }
      console.log('  warn 远程不可达，降级使用清单 SHA（离线模式）')
    } else if (remoteSha !== entry.commit) {
      if (checkOnly) {
        failures.push(
          `${name}: 远程 ${entry.branch} 已前进 ${entry.commit.slice(0, 7)} -> ${remoteSha.slice(0, 7)}`
        )
        continue
      }
      console.log(
        `  远程更新: ${entry.commit.slice(0, 7)} -> ${remoteSha.slice(0, 7)}`
      )
      targetSha = remoteSha
    } else {
      console.log(`  清单与远程一致 (${targetSha.slice(0, 7)})`)
    }
  }
  if (checkOnly) {
    const built = fs.existsSync(statePath(name))
    console.log(`  镜像${built ? '已就绪' : '未构建（运行 pnpm sync:forks）'}`)
    continue
  }

  try {
    const { dir, shaChanged } = ensureMirror(name, entry, targetSha)
    if (name === 'mtext-parser') ensureParserWorkspaceIsolation(dir)
    if (name === 'mtext-renderer') ensureRendererParserJunction(dir)
    const state = fs.existsSync(statePath(name))
      ? readJson(statePath(name))
      : null
    // renderer 经 junction 消费 parser 镜像：parser 前进也须重建 renderer。
    const parserCommit =
      name === 'mtext-renderer'
        ? git(['rev-parse', 'HEAD'], path.join(forksDir, 'mtext-parser'))
        : undefined
    const needBuild =
      shaChanged ||
      state?.commit !== targetSha ||
      !artifactsReady(dir, recipe) ||
      (parserCommit !== undefined && state?.parserCommit !== parserCommit)
    if (needBuild) {
      buildMirror(name, dir, recipe)
      writeJson(statePath(name), {
        commit: targetSha,
        builtAt: Date.now(),
        ...(parserCommit !== undefined ? { parserCommit } : {})
      })
      installNeeded = true
    } else {
      console.log('  产物就绪，跳过构建（快速路径）')
    }

    if (name === 'mtext-renderer') {
      const parserDir = path.join(forksDir, 'mtext-parser')
      const parserVersion = readJson(
        path.join(parserDir, 'package.json')
      ).version
      ensureRendererPeers(dir, parserVersion)
    }
    if (name === 'realdwg-web') {
      const tgzExists = fs.existsSync(
        path.join(
          rootDir,
          'vendor',
          `njbestway-data-model-${readJson(path.join(dir, 'packages/data-model/package.json')).version}.tgz`
        )
      )
      if (shaChanged || !tgzExists) {
        if (refreshDataModelTarball(dir)) overrideChanged = true
        installNeeded = true
      } else {
        console.log('  vendor tarball 已就绪，跳过重打包')
      }
    }
    mirrorVersions[name] = readJson(
      path.join(dir, entry.pkgPath, 'package.json')
    ).version

    if (targetSha !== entry.commit) {
      entry.commit = targetSha
      manifestChanged = true
    }
  } catch (e) {
    failures.push(`${name}: ${e.message}`)
  }
}

if (checkOnly) {
  if (failures.length) {
    for (const f of failures) console.error('  ✗ ' + f)
    console.error('FORKS BEHIND —— 运行 pnpm sync:forks 对齐')
    process.exit(1)
  }
  console.log('FORKS UP-TO-DATE')
  process.exit(0)
}

// 版本失配守卫：镜像升版本后消费方精确 pin 必须跟随 bump。
const mismatches = collectSpecMismatches(mirrorVersions)
if (mismatches.length) {
  console.error('  ✗ 消费方 spec 与 fork 镜像版本失配，请 bump 后重装：')
  for (const m of mismatches) console.error('    ' + m)
  failures.push('消费方 spec 失配（见上方清单）')
}

if (manifestChanged) {
  writeJson(manifestPath, manifest)
  console.log('  vendor/forks.json 清单已更新')
}
// file: 依赖是硬链接副本：镜像重建/重打包后必须重装才进消费端；
// pending 标记保证 install 失败后下次运行补偿，而非静默消费旧产物。
if ((manifestChanged || overrideChanged || installNeeded) && !frozen) {
  console.log('  pnpm install --no-frozen-lockfile（重解析 file: 依赖）...')
  fs.mkdirSync(forksDir, { recursive: true })
  fs.writeFileSync(installPendingPath, `${Date.now()}\n`, 'utf8')
  try {
    run('pnpm', ['install', '--no-frozen-lockfile'], rootDir)
    fs.rmSync(installPendingPath, { force: true })
  } catch (e) {
    failures.push(e.message)
  }
}

if (failures.length) {
  for (const f of failures) console.error('  ✗ ' + f)
  console.error('FORK SYNC FAIL')
  process.exit(1)
}
console.log('FORK SYNC OK')
