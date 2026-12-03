import { AcApDocManager } from '@mlightcad/cad-simple-viewer'

/**
 * Delay before re-checking focus after an el-dropdown closes. The popper
 * emits visible-change(false) at before-leave, but el-tooltip only settles
 * focus (to <body>) after the leave transition finishes.
 */
const MENU_CLOSE_FOCUS_SETTLE_MS = 350

/**
 * Returns keyboard focus to the drawing container (AutoCAD semantics).
 *
 * Chrome buttons live outside the view container: without this the clicked
 * button keeps focus, the next keypress paints its :focus-visible ring, and
 * document shortcuts guarded by isShortcutEventInsideViewer (Esc, F8,
 * type-anywhere) never fire until the canvas is clicked.
 */
export function returnFocusToView() {
  AcApDocManager.instance.curView?.container.focus({ preventScroll: true })
}

/**
 * Focus return bound to el-dropdown `@visible-change`.
 *
 * After the menu closes, focus lands on <body> (item click) or back on the
 * trigger button (Esc / outside click). Take it back only from those two
 * places — never from an editable field or a widget the user clicked in the
 * meantime, and never when focus is already inside the view.
 */
export function returnFocusToViewAfterMenuClose(visible: boolean) {
  if (visible) return
  window.setTimeout(() => {
    const view = AcApDocManager.instance.curView
    if (!view) return
    const active = document.activeElement
    if (active instanceof Node && view.container.contains(active)) return
    if (
      active instanceof HTMLElement &&
      (active.tagName === 'INPUT' ||
        active.tagName === 'TEXTAREA' ||
        active.isContentEditable)
    ) {
      return
    }
    const isStatusBarButton =
      active instanceof HTMLElement &&
      active.tagName === 'BUTTON' &&
      active.closest('.ml-status-bar') != null
    if (active === document.body || isStatusBarButton) {
      view.container.focus({ preventScroll: true })
    }
  }, MENU_CLOSE_FOCUS_SETTLE_MS)
}
