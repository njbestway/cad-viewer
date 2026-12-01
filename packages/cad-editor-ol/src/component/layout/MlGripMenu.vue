<template>
  <div ref="layerRef" class="ml-grip-menu-layer">
    <div
      v-if="menu.visible"
      class="ml-grip-menu"
      :style="{ left: `${menu.x}px`, top: `${menu.y}px` }"
      @pointerenter="cancelHide"
      @pointerleave="scheduleHide"
    >
      <button
        v-for="item in MENU_ITEMS"
        :key="item.action"
        type="button"
        class="ml-grip-menu-item"
        @click="runAction(item.action)"
      >
        {{ itemLabel(item.action) }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { AcApDocManager } from '@mlightcad/cad-simple-viewer'
import { onMounted, onUnmounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'

/** Grip hover actions mirroring AutoCAD's multi-functional grip menu. */
type GripAction = 'stretch' | 'move' | 'rotate' | 'scale' | 'mirror'

const MENU_ITEMS: { action: GripAction }[] = [
  { action: 'stretch' },
  { action: 'move' },
  { action: 'rotate' },
  { action: 'scale' },
  { action: 'mirror' }
]

/** Hover delay before the menu appears (AutoCAD shows it after a beat). */
const SHOW_DELAY_MS = 220
/** Grace period so the pointer can travel from the grip into the menu. */
const HIDE_DELAY_MS = 180

const { t } = useI18n()
const layerRef = ref<HTMLDivElement>()
const menu = reactive({ visible: false, x: 0, y: 0 })

let hoveredHandle: HTMLElement | null = null
let showTimer: ReturnType<typeof setTimeout> | undefined
let hideTimer: ReturnType<typeof setTimeout> | undefined

// Static keys keep @intlify/vue-i18n/no-dynamic-keys satisfied.
function itemLabel(action: GripAction): string {
  switch (action) {
    case 'stretch':
      return t('main.gripMenu.stretch')
    case 'move':
      return t('main.gripMenu.move')
    case 'rotate':
      return t('main.gripMenu.rotate')
    case 'scale':
      return t('main.gripMenu.scale')
    case 'mirror':
      return t('main.gripMenu.mirror')
  }
}

function clearTimers() {
  if (showTimer != null) clearTimeout(showTimer)
  if (hideTimer != null) clearTimeout(hideTimer)
  showTimer = undefined
  hideTimer = undefined
}

function hideMenu() {
  clearTimers()
  menu.visible = false
  hoveredHandle = null
}

function cancelHide() {
  if (hideTimer != null) clearTimeout(hideTimer)
  hideTimer = undefined
}

function scheduleHide() {
  cancelHide()
  hideTimer = setTimeout(() => hideMenu(), HIDE_DELAY_MS)
}

/** Positions the menu beside the hovered grip, clamped to the canvas area. */
function showMenuFor(handle: HTMLElement) {
  const layer = layerRef.value
  const view = AcApDocManager.tryGetInstance()?.curView
  if (!layer || !view || !handle.isConnected) return
  // The grip manager rebuilds handles on any selection/command change; a
  // detached handle means the menu anchor is already gone.
  const handleRect = handle.getBoundingClientRect()
  const layerRect = layer.getBoundingClientRect()
  let x = handleRect.right - layerRect.left + 6
  let y = handleRect.top - layerRect.top - 10
  const menuWidth = 108
  const menuHeight = MENU_ITEMS.length * 26 + 8
  if (x + menuWidth > layerRect.width) {
    x = handleRect.left - layerRect.left - menuWidth - 6
  }
  y = Math.max(4, Math.min(y, layerRect.height - menuHeight - 4))
  menu.x = x
  menu.y = y
  menu.visible = true
}

/** WCS point under the grip center, via the view's screen inverse. */
function gripWorldPoint(handle: HTMLElement): { x: number; y: number } | undefined {
  const view = AcApDocManager.tryGetInstance()?.curView
  if (!view) return undefined
  const rect = handle.getBoundingClientRect()
  const canvasRect = view.canvas.getBoundingClientRect()
  return view.screenToWorld({
    x: rect.left + rect.width / 2 - canvasRect.left,
    y: rect.top + rect.height / 2 - canvasRect.top
  })
}

function runAction(action: GripAction) {
  const handle = hoveredHandle
  hideMenu()
  if (!handle || !handle.isConnected) return
  const editor = AcApDocManager.tryGetInstance()
  if (!editor) return

  if (action === 'stretch') {
    // Re-dispatch the native grip mousedown so the shared grip edit session
    // (rubber-band stretch preview + commit) runs exactly as a direct click.
    handle.dispatchEvent(
      new MouseEvent('mousedown', {
        button: 0,
        bubbles: true,
        cancelable: true
      })
    )
    return
  }

  const point = gripWorldPoint(handle)
  if (!point) return
  const coords = `${point.x.toFixed(6)},${point.y.toFixed(6)}`
  // The pickfirst selection is still active, so each command skips object
  // selection and consumes the scripted base point, then pauses for the
  // user's destination / angle / factor / second mirror point. No trailing
  // newline: parseScriptLines keeps empty lines, and an empty token would
  // be consumed by the next prompt as None, killing the command instantly.
  editor.sendStringToExecute(`${action}\n${coords}`)
}

function isGripHandle(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof HTMLElement)) return null
  return target.closest('.ml-grip-handle')
}

function handlePointerOver(e: PointerEvent) {
  const handle = isGripHandle(e.target)
  if (!handle) return
  const view = AcApDocManager.tryGetInstance()?.curView
  if (!view || view.editor.isActive) return
  if (hoveredHandle === handle && menu.visible) return
  clearTimers()
  hoveredHandle = handle
  showTimer = setTimeout(() => {
    if (hoveredHandle === handle) showMenuFor(handle)
  }, SHOW_DELAY_MS)
}

function handlePointerOut(e: PointerEvent) {
  const handle = isGripHandle(e.target)
  if (!handle || handle !== hoveredHandle) return
  const next = e.relatedTarget
  if (next instanceof Node && layerRef.value?.contains(next)) return
  scheduleHide()
}

function handlePointerDown() {
  hideMenu()
}

onMounted(() => {
  const view = AcApDocManager.tryGetInstance()?.curView
  if (!view) return
  const container = view.container
  container.addEventListener('pointerover', handlePointerOver)
  container.addEventListener('pointerout', handlePointerOut)
  container.addEventListener('pointerdown', handlePointerDown)
  // Any state change that rebuilds grips invalidates the menu anchor.
  view.editor.events.commandWillStart.addEventListener(hideMenu)
  view.selectionSet.events.selectionAdded.addEventListener(hideMenu)
  view.selectionSet.events.selectionRemoved.addEventListener(hideMenu)
  view.events.viewChanged.addEventListener(hideMenu)
})

onUnmounted(() => {
  clearTimers()
  const view = AcApDocManager.tryGetInstance()?.curView
  if (!view) return
  const container = view.container
  container.removeEventListener('pointerover', handlePointerOver)
  container.removeEventListener('pointerout', handlePointerOut)
  container.removeEventListener('pointerdown', handlePointerDown)
  view.editor.events.commandWillStart.removeEventListener(hideMenu)
  view.selectionSet.events.selectionAdded.removeEventListener(hideMenu)
  view.selectionSet.events.selectionRemoved.removeEventListener(hideMenu)
  view.events.viewChanged.removeEventListener(hideMenu)
})
</script>

<style scoped>
.ml-grip-menu-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 15;
}

.ml-grip-menu {
  position: absolute;
  pointer-events: auto;
  display: flex;
  flex-direction: column;
  min-width: 100px;
  padding: 4px;
  border-radius: 4px;
  border: 1px solid var(--el-border-color);
  background: var(--el-bg-color-overlay);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.3);
}

.ml-grip-menu-item {
  appearance: none;
  border: none;
  background: transparent;
  text-align: left;
  padding: 4px 10px;
  font-size: 12px;
  line-height: 18px;
  color: var(--el-text-color-primary);
  cursor: pointer;
  border-radius: 3px;
}

.ml-grip-menu-item:hover {
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
}
</style>