---
'@mlightcad/cad-simple-viewer': patch
---

Fix RECTANG under ortho mode and add the AutoCAD F8 ortho toggle.

- `disableTracking` on a point prompt now exempts it from ORTHO / polar
  tracking entirely, including prompts that supply a base point. RECTANG's
  second-corner prompt opts out, so ortho mode no longer flattens the
  opposite corner onto the first corner's axis (which rejected every
  rectangle with "invalid corner" while ORTHOMODE was on, e.g. drawings
  saved with ortho enabled). AutoCAD keeps RECTANG immune to ORTHOMODE.
- F8 toggles ORTHOMODE from the view keyboard handler (auto-repeat ignored),
  matching AutoCAD; the status bar button and the ORTHOMODE command line
  entry stay in sync through the shared sysvar change event.