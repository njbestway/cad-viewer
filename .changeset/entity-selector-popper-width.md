---
'@mlightcad/cad-editor': patch
'@mlightcad/cad-editor-ol': patch
---

Fix the entity selector dropdown in the Properties palette rendering narrower than its select box. The global tooltip max-width clamp (280px) also matched select poppers, which share `role="tooltip"`; select poppers are now excluded so the dropdown follows the trigger width (`fitInputWidth`), while ordinary tooltips keep wrapping at 280px.