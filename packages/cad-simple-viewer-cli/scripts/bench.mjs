#!/usr/bin/env node
/**
 * Open-time benchmark runner.
 *
 * Runs `dist/cli.js` against a set of drawings in several cache / network
 * conditions and reports medians of the OPENPROF milestones.
 *
 * Drawings are private, so they are never committed: pass a manifest with
 * drawing paths, either as a JSON file or untouched by git:
 *
 *   // bench-drawings.json
 *   [{ "id": "problem5-2", "path": "D:/Data/dwg/异常图纸/问题五-2(56秒).dwg" }]
 *
 * Usage:
 *   node scripts/bench.mjs --manifest bench-drawings.json [options]
 *
 * Options:
 *   --manifest <file>   Drawing manifest (or env BENCH_MANIFEST = JSON text)
 *   --runs <n>          Runs per drawing per mode (default 3)
 *   --modes <list>      Comma list of cold-local,warm-local,cold-throttled
 *                       (default cold-local,warm-local)
 *   --fonts-dir <dir>   cad-data checkout to serve locally (default
 *                       ../cad-data when it exists); cold-throttled falls back
 *                       to the CDN when no local copy is found
 *   --out <dir>         Output directory (default .bench-out/bench-<stamp>)
 *   --open-profile <p>  export|viewer open options (default viewer)
 *   --mtext-workers     Use the mtext worker pool instead of the main thread
 *   --cli <file>        CLI entry (default dist/cli.js)
 *
 * Each mode:
 *   cold-local       fresh browser profile, local fonts  (app cost, cold cache)
 *   warm-local       reused profile, local fonts         (warm IndexedDB cache)
 *   cold-throttled   fresh profile, CDN fonts, 20 Mbps   (real-world CDN)
 *
 * Writes <out>/summary.json and prints a markdown table.
 */
import { spawn } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const packageRoot = path.resolve(__dirname, '..')

function parseArgs(argv) {
  const options = {
    runs: 3,
    modes: ['cold-local', 'warm-local'],
    openProfile: 'viewer',
    cli: path.join(packageRoot, 'dist', 'cli.js'),
    manifest: process.env.BENCH_MANIFEST
  }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    const next = () => {
      const value = argv[++i]
      if (value == null) throw new Error(`Missing value for ${arg}`)
      return value
    }
    switch (arg) {
      case '--manifest':
        options.manifest = next()
        break
      case '--runs':
        options.runs = Number(next())
        break
      case '--modes':
        options.modes = next()
          .split(',')
          .map(mode => mode.trim())
          .filter(Boolean)
        break
      case '--fonts-dir':
        options.fontsDir = next()
        break
      case '--out':
        options.out = next()
        break
      case '--open-profile':
        options.openProfile = next()
        break
      case '--mtext-workers':
        options.mtextWorkers = true
        break
      case '--cli':
        options.cli = next()
        break
      case '-h':
      case '--help':
        console.log(
          readFileSync(fileURLToPath(import.meta.url), 'utf8')
            .split('\n')
            .slice(1, 40)
            .join('\n')
        )
        process.exit(0)
        break
      default:
        throw new Error(`Unknown argument: ${arg}`)
    }
  }
  return options
}

function loadManifest(manifest) {
  if (!manifest) {
    throw new Error(
      'No manifest. Pass --manifest <file> or set BENCH_MANIFEST to JSON.'
    )
  }
  const text = manifest.trim().startsWith('[')
    ? manifest
    : readFileSync(manifest, 'utf8')
  const entries = JSON.parse(text)
  if (!Array.isArray(entries) || entries.length === 0) {
    throw new Error('Manifest must be a non-empty array of { id, path }.')
  }
  for (const entry of entries) {
    if (!entry.id || !entry.path) {
      throw new Error(
        `Manifest entry needs id and path: ${JSON.stringify(entry)}`
      )
    }
    if (!existsSync(entry.path)) {
      throw new Error(`Drawing not found: ${entry.path}`)
    }
  }
  return entries
}

/** Extracts the numbers this benchmark compares from one CLI run. */
function parseRun(output) {
  const num = re => {
    const match = output.match(re)
    return match ? Number(match[1]) : null
  }
  return {
    openIdleMs: num(/open\+idle:\s*([\d.]+)\s*ms/),
    totalMs: num(/OPENPROF total=([\d.]+)ms/),
    readMs: num(/OPENPROF total=[\d.]+ms read=([\d.]+)ms/),
    convertMs: num(/OPENPROF total=[\d.]+ms read=[\d.]+ms convert=([\d.]+)ms/),
    readEndMs: num(/milestones readEnd=([\d.]+)ms/),
    lineworkCompleteMs: num(/lineworkComplete=([\d.]+)ms/),
    textCompleteMs: num(/textComplete=([\d.]+)ms/),
    convertDrainMs: num(/ convertDrain=([\d.]+)ms/),
    convertDrainInReadMs: num(/convertDrainInRead=([\d.]+)ms/),
    longTaskMs: num(/ longTasks=\d+\/([\d.]+)ms/),
    drawCalls: num(/render drawCalls=(\d+)/),
    triangles: num(/render drawCalls=\d+ triangles=(\d+)/),
    glyphEntities: num(/glyphs=(\d+)/),
    fontBytes: [...output.matchAll(/OPENPROF font .* bytes=(\d+)/g)].reduce(
      (sum, match) => sum + Number(match[1]),
      0
    )
  }
}

function runCli(options, entry, mode, profileDir, outDir) {
  return new Promise(resolve => {
    const args = [
      options.cli,
      '-i',
      entry.path,
      '-s',
      path.join(packageRoot, 'examples', 'open-quit.scr'),
      '-o',
      outDir,
      '--mode',
      'read',
      '--open-profile',
      options.openProfile
    ]
    if (options.mtextWorkers) args.push('--mtext-workers')
    if (mode !== 'cold-throttled' && options.fontsDir) {
      args.push('--fonts-dir', options.fontsDir)
    }
    if (mode === 'cold-throttled') args.push('--network', 'broadband')
    if (mode !== 'cold-throttled') {
      // Persist the font cache so warm-local can reuse it.
      args.push('--user-data-dir', profileDir)
    }
    if (mode.startsWith('cold')) {
      rmSync(profileDir, { recursive: true, force: true })
    }
    const child = spawn(process.execPath, args, {
      cwd: packageRoot,
      env: process.env
    })
    let output = ''
    const t0 = performance.now()
    child.stdout.on('data', chunk => {
      output += String(chunk)
    })
    child.stderr.on('data', chunk => {
      output += String(chunk)
    })
    child.on('exit', code => {
      resolve({
        code,
        wallMs: Math.round(performance.now() - t0),
        ...parseRun(output),
        output
      })
    })
  })
}

function median(values) {
  const sorted = values.filter(v => typeof v === 'number' && !Number.isNaN(v))
  if (sorted.length === 0) return null
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

const metrics = [
  ['openIdleMs', 'open+idle'],
  ['readEndMs', 'read end'],
  ['lineworkCompleteMs', 'linework'],
  ['textCompleteMs', 'text done'],
  ['convertDrainMs', 'convert'],
  ['longTaskMs', 'long tasks'],
  ['fontBytes', 'font KB'],
  ['drawCalls', 'draw calls'],
  ['triangles', 'triangles']
]

async function main() {
  const options = parseArgs(process.argv.slice(2))
  const entries = loadManifest(options.manifest)
  const defaultFonts = path.resolve(packageRoot, '..', '..', '..', 'cad-data')
  if (!options.fontsDir && existsSync(path.join(defaultFonts, 'fonts'))) {
    options.fontsDir = defaultFonts
  }
  console.log(
    `[bench] modes: ${options.modes.join(', ')}; local fonts: ${options.fontsDir ?? '(CDN)'}`
  )
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const outDir = path.resolve(
    options.out ?? path.join(packageRoot, '.bench-out', `bench-${stamp}`)
  )
  mkdirSync(outDir, { recursive: true })
  const profileRoot = path.join(os.tmpdir(), 'cad-viewer-bench-profile')
  const summary = []

  for (const mode of options.modes) {
    for (const entry of entries) {
      const runs = []
      for (let i = 0; i < options.runs; i++) {
        const profileDir = path.join(profileRoot, `${mode}-${entry.id}`)
        const runOutDir = path.join(outDir, 'downloads', mode, entry.id)
        mkdirSync(runOutDir, { recursive: true })
        process.stdout.write(
          `[bench] ${mode} ${entry.id} run ${i + 1}/${options.runs} … `
        )
        const result = await runCli(options, entry, mode, profileDir, runOutDir)
        writeFileSync(
          path.join(outDir, `${mode}-${entry.id}-run${i + 1}.log`),
          result.output
        )
        delete result.output
        runs.push(result)
        console.log(
          result.code === 0
            ? `${result.openIdleMs ?? '?'} ms`
            : `FAILED (${result.code})`
        )
      }
      const row = { mode, id: entry.id, runs, medians: {} }
      for (const [key] of metrics) {
        row.medians[key] = median(runs.map(run => run[key]))
      }
      summary.push(row)
    }
  }

  writeFileSync(
    path.join(outDir, 'summary.json'),
    JSON.stringify(summary, null, 2)
  )

  const header = ['drawing', 'mode', ...metrics.map(([, label]) => label)]
  const lines = [header.join(' | '), header.map(() => '---').join(' | ')]
  for (const row of summary) {
    const cells = [row.id, row.mode]
    for (const [key] of metrics) {
      const value = row.medians[key]
      cells.push(
        value == null
          ? '-'
          : key === 'fontBytes'
            ? (value / 1024).toFixed(0)
            : value.toFixed(0)
      )
    }
    lines.push(cells.join(' | '))
  }
  const table = lines.join('\n')
  writeFileSync(path.join(outDir, 'summary.md'), `${table}\n`)
  console.log(`\n${table}\n\n[bench] wrote ${outDir}`)
}

main().catch(error => {
  console.error(`[bench] ${error instanceof Error ? error.message : error}`)
  process.exitCode = 1
})
