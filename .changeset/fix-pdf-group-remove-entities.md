---
'@mlightcad/pdf-renderer': patch
---

Speed up PDF export on drawings with many INSERTs by skipping the drawable accumulator during collect passes and replacing O(n·m) group removals with an O(n) pass.
