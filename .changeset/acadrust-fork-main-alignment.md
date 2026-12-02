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

Consume the acadrust Rust fork from `njbestway/acadrust` **main** as the single source of truth, retiring the temporary `route-b-fidelity` branch pin. The scoped Route-B fidelity fix (the DWG write repair pass no longer mutates unedited records that still carry `raw_record`) is merged into fork main, so the verbatim byte fidelity of the incremental DWG patch save is unchanged (17-drawing matrix: 16/17 strict pass, 0 unexpected re-encodes, 0 lost handles — identical to the branch-pinned baseline). Fork main also carries a scoped LTYPE writer fix: `write_line_type` emitted every dash segment twice (the first pass, which only resolves text-area offsets and flags, wrote the dash fields as well), so a save that re-encodes linetypes produced a DWG that truncated on read-back (`type_code=57`). Each segment is now written once, covered by a six-version complex-linetype segment round-trip regression test. The pin also picks up the fork's latest upstream merge (DXF `THUMBNAILIMAGE` preview read/write, a guard against a negative LTYPE element count, and a cap on the table-cell geometry reservation) plus a correction to the MTEXT inline-color reset test expectation, which the fork/upstream merge had left asserting `MTextColor::None` where `\C0;` actually yields `ByBlock`; the unreachable branch behind that expectation is gone and upstream's two ByLayer/ByBlock regression tests are restored. acadrust's `render` module stays behind its feature gate and is not compiled into the WASM build. acadrust becomes the fourth entry in `vendor/forks.json` (`kind: "cargo"`): the exact fork SHA is pinned by `packages/acad-rust-converter/rust/Cargo.lock`, `tools/sync-forks.mjs` compares remote main against the lock and runs `cargo update -p acadrust` when it moves ahead, and `scripts/build-wasm.mjs` plus the CI rust job build with `--locked` so a build can never silently re-resolve the fork. `pnpm audit:upstream` now also verifies the Cargo.toml branch and Cargo.lock SHA against the manifest.
