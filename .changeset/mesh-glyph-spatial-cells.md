---
'@mlightcad/three-renderer': patch
'@mlightcad/cad-simple-viewer': patch
---

Fix shredded TrueType mesh-glyph text on large-coordinate drawings by bucketing InstancedMeshes into spatial cells, isolating shared unit-glyph geometry/materials per mesh, pruning orphan meshes on TEXT/MTEXT rebuild, and rescheduling the mesh-glyph flush when convert work is still draining.
