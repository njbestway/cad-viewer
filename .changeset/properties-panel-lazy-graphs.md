---
'@mlightcad/cad-editor': patch
'@mlightcad/cad-editor-ol': patch
---

Build entity property graphs on demand in the Properties palette so select-all on large drawings keeps the panel responsive. The selection pass now produces only object ids, lightweight `type(handle)` selector labels and a locked-layer flag instead of one full property graph per entity; the shared-properties view folds one graph at a time and abandons the scan as soon as nothing is shared, and a single entity's full graph is built only when the panel actually displays it (single selection or a picked dropdown entry).