---
'@mlightcad/three-renderer': patch
'@mlightcad/cad-html-exporter': patch
---

Speed up HTML export's text-heavy phase (`asyncDraw`).

Batching no longer clones each leaf geometry before baking its transform: the
positions are transformed while they are copied, into a scratch buffer
(`AcTrBufferGeometryUtil.transformForAppend`), and for corrupt input still
drop non-finite primitives. Buffer regrowth copies only the packed extent,
and headless export opts into a 2x growth factor
(`AcTrBatchedGroup.bufferGrowthFactor`) instead of the memory-minded 1.25x.

On the MText side, repeated labels (block text under every INSERT, dimension
values, grid bubbles) now reuse one cached layout: `MText` caches the
anchored, placement-independent layout tree and only re-applies insertion
point and rotation. Cached geometry is copied by default; hosts that only read
it can opt into sharing. Output is byte-identical: on a 67k-entity drawing the
encoded geometry chunks match exactly with the cache disabled.

`asyncDraw` on the 问题五-2 test drawing drops from ~18 s to ~11 s, and on
问题五-1 from ~10 s to ~5 s.
