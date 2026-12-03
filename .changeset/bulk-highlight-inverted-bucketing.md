---
'@mlightcad/cad-simple-viewer': patch
---

Speed up selection highlighting on large multi-layer drawings. Bulk select/unselect/hover grouped ids by probing every render layer for each id — O(ids x layers) map lookups — which blocked the main thread for seconds on select-all of a 79k-entity drawing. Large id sets now invert the walk: one membership set is built from the ids and each layer's own ids are scanned once, O(ids + entities). Small selections keep the cheaper per-id probe path, and per-layer bucket membership is unchanged (including INSERT ids owned by several layers).