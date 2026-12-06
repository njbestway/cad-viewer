import { resolve } from 'path'
import peerDepsExternal from 'rollup-plugin-peer-deps-external'
import { defineConfig, PluginOption } from 'vite'
import { viteStaticCopy } from 'vite-plugin-static-copy'

import {
  MTEXT_RENDERER_PACKAGE,
  MTEXT_RENDERER_WORKER_FILE
} from '../../tools/worker-assets.mjs'
import { createLibEntryFileName } from '../vite-config/pluginRollupOutput'

const packageId = 'cad-simple-viewer'
const runtimeImportMarker = '__acapRuntimePluginImport__'
const pluginManagerPath = resolve(
  __dirname,
  'src/plugin/AcApPluginManager.ts'
).replace(/\\/g, '/')

function preserveRuntimePluginImport(): PluginOption {
  return {
    name: 'preserve-runtime-plugin-import',
    // Run after Vite's esbuild minify so restored magic comments are not
    // stripped again by a later renderChunk hook.
    enforce: 'post',
    renderDynamicImport({ moduleId, targetModuleId }) {
      if (
        moduleId.replace(/\\/g, '/').toLowerCase() !==
          pluginManagerPath.toLowerCase() ||
        targetModuleId
      ) {
        return null
      }
      return { left: `${runtimeImportMarker}(`, right: ')' }
    },
    renderChunk: {
      order: 'post',
      handler(code) {
        const marker = `${runtimeImportMarker}(`
        if (!code.includes(marker)) return null
        // Rollup and the library minifier otherwise strip these consumer hints.
        return {
          code: code.replaceAll(
            marker,
            'import(/* @vite-ignore */ /* webpackIgnore: true */ '
          ),
          map: null
        }
      }
    }
  }
}

export default defineConfig({
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    lib: {
      entry: {
        index: resolve(__dirname, 'src/index.ts'),
        'file-open-panel': resolve(__dirname, 'src/file-open-panel.ts')
      },
      name: packageId,
      fileName: (format, entryName) =>
        createLibEntryFileName(packageId, format, entryName)
    },
    minify: true,
    rollupOptions: {
      output: {
        // Keep the light landing entry out of the fat viewer chunk graph.
        chunkFileNames: `${packageId}-[name]-[hash].js`
      }
    }
  },
  plugins: [
    preserveRuntimePluginImport(),
    peerDepsExternal() as PluginOption,
    viteStaticCopy({
      targets: [
        {
          src: `./node_modules/${MTEXT_RENDERER_PACKAGE}/dist/${MTEXT_RENDERER_WORKER_FILE}`,
          dest: '',
          rename: { stripBase: true }
        }
      ]
    })
  ]
})
