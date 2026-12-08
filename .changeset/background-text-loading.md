---
'@mlightcad/cad-simple-viewer': minor
'@mlightcad/cad-editor': minor
'@mlightcad/cad-simple-viewer-cli': patch
---

Speed up opening large drawings: text no longer waits for the whole preset font group (only for the fonts its styles use, plus fallback fonts when it has characters they do not cover). New open option `textLoading: 'blocking' | 'background'`; with `'background'` the open overlay hides once linework is drawn and text streams in afterwards, reported on the new `open-text-loading` event. In that mode text layout also waits until the drawing has been read, so it no longer delays the first frame. Blocks containing text now draw their linework right away instead of waiting for their text's fonts. `MlCadViewer` defaults to `'background'` and shows "Loading text" in the status bar. The CLI gains `--cpu-profile`, `--user-data-dir`, `--fonts-dir`, `--network` and `--open-profile` for open-time benchmarking.
