---
'@mlightcad/cad-agent-core': patch
'@mlightcad/cad-diff-viewer-example': patch
'@mlightcad/cad-editor-demo': patch
'@mlightcad/cad-html-exporter': patch
'@mlightcad/cad-mcp-server': patch
'@mlightcad/cad-pdf-core': patch
'@mlightcad/cad-pdf-exporter': patch
'@mlightcad/cad-pdf-plugin': patch
'@mlightcad/cad-script-core': patch
'@mlightcad/cad-simple-viewer': patch
'@mlightcad/cad-simple-viewer-cli': patch
'@mlightcad/cad-simple-viewer-demo': patch
'@mlightcad/cad-svg-plugin': patch
'@mlightcad/pdf-renderer': patch
'@mlightcad/three-renderer': patch
---

Consume the three fork dependencies from the njbestway GitHub forks as the single source of truth: `@mlightcad/mtext-parser` and `@mlightcad/mtext-renderer` via script-managed `.forks/` mirrors (`file:` overrides, pinned by `vendor/forks.json`), and `@mlightcad/data-model` via the vendored prebuilt tarball refreshed by the same `tools/sync-forks.mjs` script. `pnpm build` now checks the fork remotes before packaging (`prebuild`) and auto-aligns when they move ahead; CI syncs with `--frozen --strict` for reproducibility. Consumer dependency specs bump to `@mlightcad/mtext-parser` 1.5.8 and `@mlightcad/mtext-renderer` 0.13.12 to match the fork versions (previously the registry pins 1.5.7/0.13.10 silently shadowed the local forks). The gitignored `packages/mtext-parser` / `packages/mtext-renderer` junctions are removed, which also fixes local `pnpm install --frozen-lockfile` failures.