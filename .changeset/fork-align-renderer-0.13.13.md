---
'@mlightcad/cad-diff-viewer-example': patch
'@mlightcad/cad-editor-demo': patch
'@mlightcad/cad-html-exporter': patch
'@mlightcad/cad-mcp-server': patch
'@mlightcad/cad-pdf-exporter': patch
'@mlightcad/cad-simple-viewer': patch
'@mlightcad/cad-simple-viewer-cli': patch
'@mlightcad/cad-simple-viewer-demo': patch
'@mlightcad/cad-svg-plugin': patch
'@mlightcad/three-renderer': patch
---

Align the fork pins with the njbestway remotes: `mtext-renderer` 5daa2ae (release v0.13.13, includes the upstream merge with placement-independent MText layout caching), `realdwg-web` db49a2a (vendored `data-model` tarball 1.16.16) and `acadrust` 9bc98a1 (Cargo.lock). Consumer dependency specs bump to `@mlightcad/mtext-renderer` 0.13.13 and `@mlightcad/libredwg-converter` 3.16.13 so the exact pins follow the mirror/override versions, as required by the `sync-forks` spec-mismatch guard and `sync:versions:check`.