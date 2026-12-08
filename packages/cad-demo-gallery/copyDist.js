#!/usr/bin/env node
import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const rootDir = path.dirname(__filename)
const cadEditorExampleDist = path.resolve(rootDir, '../cad-editor-demo/dist')
const cadEditor = path.resolve(rootDir, './public/cad-editor/')
const cadViewerRedirect = path.resolve(rootDir, './public/cad-viewer/')
const cadSimpleViewerExampleDist = path.resolve(
  rootDir,
  '../cad-simple-viewer-demo/dist'
)
const cadSimpleViewer = path.resolve(rootDir, './public/cad-simple-viewer/')
const cadDiffViewerExampleDist = path.resolve(
  rootDir,
  '../cad-diff-viewer-example/dist'
)
const cadDiffViewer = path.resolve(rootDir, './public/cad-diff-viewer/')
const docsSource = path.resolve(rootDir, '../../docs/.vitepress/dist')
const docsTarget = path.resolve(rootDir, './public/docs/')

const CAD_VIEWER_REDIRECT_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="refresh" content="0; url=../cad-editor/">
  <link rel="canonical" href="../cad-editor/">
  <script>
    location.replace('../cad-editor/' + location.search + location.hash)
  </script>
  <title>Redirecting to CAD Editor</title>
</head>
<body>
  <p>This demo moved to <a href="../cad-editor/">/cad-editor/</a>.</p>
</body>
</html>
`

export async function copyDist() {
  await fs.ensureDir(cadEditor)
  await fs.ensureDir(cadSimpleViewer)
  await fs.ensureDir(cadDiffViewer)
  await fs.copy(cadEditorExampleDist, cadEditor, { overwrite: true })
  await fs.copy(cadSimpleViewerExampleDist, cadSimpleViewer, {
    overwrite: true
  })
  await fs.copy(cadDiffViewerExampleDist, cadDiffViewer, { overwrite: true })
  // Keep old /cad-viewer/ bookmarks working after the path rename.
  // Wipe any leftover full demo copy from a previous pre-serve.
  await fs.emptyDir(cadViewerRedirect)
  await fs.writeFile(
    path.join(cadViewerRedirect, 'index.html'),
    CAD_VIEWER_REDIRECT_HTML,
    'utf8'
  )
  if (await fs.pathExists(docsSource)) {
    // The VitePress user guide is the only content deployed under /docs/.
    // The TypeDoc API reference lives on Read the Docs (see .readthedocs.yaml),
    // so wipe the target first to drop any stale locally-generated api/ folder.
    await fs.remove(docsTarget)
    await fs.ensureDir(docsTarget)
    await fs.copy(docsSource, docsTarget, { overwrite: true })
  }
}

copyDist()
