---
'@mlightcad/cad-html-plugin': patch
---

Restore frustum culling in the offline HTML viewer after GPU upload.

The upload pass still temporarily disables culling so off-screen batches reach
the GPU before CPU arrays are dropped, but interactive frames keep culling on.
Paper layouts with many viewports no longer re-draw the full model in every
scissor pass while panning and zooming.
