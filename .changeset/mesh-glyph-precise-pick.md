---
'@mlightcad/three-renderer': patch
---

Fix mesh-glyph picking so title-block INSERTs with border text are not selectable via the empty interior of the glyph union AABB; precise picks use per-placement boxes.
