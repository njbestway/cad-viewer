---
'@mlightcad/three-renderer': patch
---

Drawing text inside a large block insert is no longer quadratic in the size of the block: before mesh glyphs are batched, only the parent's own world matrix is refreshed, instead of the world matrices of the parent's whole subtree (every object of the block) once per text. Glyphs are placed with the parent's current matrix as before.
