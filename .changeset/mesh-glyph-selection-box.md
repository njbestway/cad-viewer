---
'@mlightcad/three-renderer': patch
---

Mesh-glyph InstancedMesh batching no longer drops the captured placement AABB from the entity selection box: `updateSelectionBox` now treats that AABB as geometry (and unions it with any remaining child ink) instead of replacing it with the logical renderer box alone.
