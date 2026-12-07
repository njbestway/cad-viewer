import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

jest.setTimeout(180_000)

const runtimeImportHint =
  /import\(\s*\/\*\s*@vite-ignore\s*\*\/\s*\/\*\s*webpackIgnore:\s*true\s*\*\//

it('preserves bundler hints on runtime plugin imports in published formats', () => {
  const packageDir = resolve(__dirname, '..')
  const outputDir = mkdtempSync(join(tmpdir(), 'cad-plugin-packaging-'))
  const viteCli = resolve(
    dirname(require.resolve('vite/package.json')),
    'bin/vite.js'
  )

  try {
    try {
      execFileSync(
        process.execPath,
        [
          viteCli,
          'build',
          '--config',
          'vite.config.ts',
          '--outDir',
          outputDir,
          '--emptyOutDir'
        ],
        { cwd: packageDir, timeout: 120_000, stdio: 'pipe' }
      )
    } catch (error) {
      const err = error as {
        stdout?: Buffer
        stderr?: Buffer
        message?: string
      }
      throw new Error(
        [
          'vite build failed while checking runtime plugin import packaging.',
          err.stderr?.toString() || '',
          err.stdout?.toString() || '',
          err.message || String(error)
        ]
          .filter(Boolean)
          .join('\n')
      )
    }

    // Lib mode emits the plugin manager in hashed index chunks for both es and
    // umd (entries are thin re-exports). Match implementations, not JSDoc.
    const bundles = readdirSync(outputDir)
      .filter(name => name.endsWith('.js') || name.endsWith('.cjs'))
      .map(name => ({
        name,
        code: readFileSync(join(outputDir, name), 'utf8')
      }))
      .filter(({ code }) => /async\s+loadPluginsFromFolder\s*\(/.test(code))

    // One chunk per published format (es + umd).
    expect(bundles.map(({ name }) => name)).toHaveLength(2)
    expect(
      bundles.every(({ name }) =>
        /^cad-simple-viewer-index-.+\.js$/.test(name)
      )
    ).toBe(true)

    for (const { name, code } of bundles) {
      expect({
        name,
        hasRuntimeImportHint: runtimeImportHint.test(code)
      }).toEqual({
        name,
        hasRuntimeImportHint: true
      })
    }
  } finally {
    rmSync(outputDir, { recursive: true, force: true })
  }
})
