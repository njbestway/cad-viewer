---
'@mlightcad/cad-simple-viewer': patch
'@mlightcad/three-renderer': patch
---

Fix hidden-layer entities remaining selectable. Turning a layer off or freezing it only hid its geometry; box selection still picked entities through the spatial index and click selection still hit them via raycast. Spatial search now drops hits on off/frozen layers and entity-level hidden objects, batched-group and mesh-glyph ray tests honor group/ancestor visibility, and click drill-through through paper-space viewports skips VPLAYER-frozen layers just like box drill-through already did.
