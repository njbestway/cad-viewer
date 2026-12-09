---
'@mlightcad/cad-simple-viewer': minor
---

HATCH pick-points no longer solves the whole drawing. Boundary entities are indexed into a uniform grid and a seed point resolves against expanding rings around it plus the interior it encloses, so the prompt appears immediately instead of blocking for minutes on plans with tens of thousands of boundary edges (hover previews use a smaller edge budget and a per-cell cache). When the region under the pick point cannot be confirmed - the picked loop is too large to verify, its interior blows the edge budget, or the interior edges break the loop - the command asks for "select objects" instead of silently hatching the outermost contour. BOUNDARY reuses the same local resolution.
