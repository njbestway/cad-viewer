---
'@mlightcad/cad-simple-viewer': patch
---

Fix window selection picking entities whose drawable was skipped as invisible at scene insert (`entity.visible === false`). The batched group does not register such drawables, but the layout spatial index still indexed their bounds and the hidden-entity filter failed open on ids no layer group claims. `AcTrLayout.addEntity` / `updateEntity` now record skipped ids in the scene-hidden set and the filter consults it, while truly anonymous spatial children stay selectable. Interactive open/rebuild paths were already gated by the display controller; this closes the layout-level contract gap reachable through overlay/reference layouts and direct scene APIs.