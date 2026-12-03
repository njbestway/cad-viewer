---
'@mlightcad/cad-simple-viewer': minor
---

Add the SELECTALL command and its AutoCAD Ctrl+A (Cmd+A on macOS) shortcut: replaces the current selection with every selectable entity in the active layout, reusing the layout-aware collection behind the ALL selection keyword (off/frozen layers and hidden entities stay unselected, locked-layer entities are included). Editable fields keep their native text select-all, and Ctrl+A is swallowed while a command is active.