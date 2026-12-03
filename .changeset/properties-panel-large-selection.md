---
'@mlightcad/cad-editor': patch
---

Fix the Properties palette freezing on select-all of large drawings. The entity selector rendered one option component per selected entity; it now uses a virtualized, filterable select. The shared-property scan was O(entities x candidates x properties) with nested lookups and is now a single near-linear pass that bails out as soon as nothing is shared.