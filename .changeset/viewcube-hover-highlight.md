---
'@mlightcad/cad-simple-viewer': minor
---

ViewCube hover highlighting now matches AutoCAD. Each face is split into the AutoCAD 3×3 partition: the face hotspot is the center rectangle inset by 20% of the face edge on every side, edge hotspots are narrow bands 20% deep that straddle the shared edge on both adjacent faces, and corner hotspots are 20% × 20% squares tucked into each face corner. Hovering a face, edge, or corner tints only its own region in translucent blue-gray instead of the whole face or a large triangle. Hit testing uses the same partition (corner > edge > face priority), so the face center is selectable again and edges/corners respond anywhere along their region.
