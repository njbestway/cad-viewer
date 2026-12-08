<template>
  <div class="landing">
    <aside class="sidebar" :class="{ 'is-collapsed': collapsed }">
      <div class="brand">
        <div class="brand-mark" aria-hidden="true">
          {{ t('example.fileUpload.productMark') }}
        </div>
        <div class="brand-copy clip-when-collapsed">
          <span class="brand-name">{{
            t('example.fileUpload.productName')
          }}</span>
          <span class="brand-accent">{{
            t('example.fileUpload.productAccent')
          }}</span>
        </div>
      </div>
      <nav class="sidebar-nav" :aria-label="t('example.fileUpload.navLabel')">
        <button
          type="button"
          class="nav-item"
          data-testid="landing-nav-home"
          :class="{ 'is-active': page === 'home' }"
          :aria-current="page === 'home' ? 'page' : undefined"
          @click="showPage('home')"
        >
          <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z"
            />
          </svg>
          <span class="nav-label clip-when-collapsed">{{
            t('example.fileUpload.navHome')
          }}</span>
        </button>
        <button
          type="button"
          class="nav-item"
          data-testid="landing-nav-options"
          :class="{ 'is-active': page === 'options' }"
          :aria-current="page === 'options' ? 'page' : undefined"
          @click="showPage('options')"
        >
          <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 7h16M4 12h16M4 17h16" />
            <circle cx="8" cy="7" r="1.6" fill="currentColor" stroke="none" />
            <circle cx="15" cy="12" r="1.6" fill="currentColor" stroke="none" />
            <circle cx="10" cy="17" r="1.6" fill="currentColor" stroke="none" />
          </svg>
          <span class="nav-label clip-when-collapsed">{{
            t('example.fileUpload.navOptions')
          }}</span>
        </button>
      </nav>
      <p v-show="!collapsed" class="sidebar-tagline">
        {{ t('example.fileUpload.tagline') }}
      </p>
    </aside>

    <div class="landing-main">
      <div class="landing-toolbar">
        <button
          type="button"
          class="collapse-button"
          :aria-expanded="!collapsed"
          :aria-label="
            collapsed
              ? t('example.fileUpload.expandSidebar')
              : t('example.fileUpload.collapseSidebar')
          "
          @click="collapsed = !collapsed"
        >
          <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="4" y="5" width="16" height="14" rx="1.5" />
            <path d="M9 5v14" />
          </svg>
        </button>

        <div
          ref="localeRoot"
          class="locale"
          :class="{ 'is-open': localeOpen }"
          @keydown="onLocaleKeydown"
        >
          <button
            type="button"
            class="locale-trigger"
            aria-haspopup="listbox"
            :aria-expanded="localeOpen"
            :aria-controls="localeMenuId"
            :aria-label="t('example.fileUpload.language')"
            @click="toggleLocaleMenu"
          >
            <span class="locale-globe" aria-hidden="true"></span>
            <span class="locale-label">{{ currentLocaleLabel }}</span>
            <span class="locale-chevron" aria-hidden="true"></span>
          </button>
          <ul
            v-if="localeOpen"
            :id="localeMenuId"
            class="locale-menu"
            role="listbox"
            :aria-label="t('example.fileUpload.language')"
            :aria-activedescendant="localeActiveOptionId"
            tabindex="-1"
          >
            <li v-for="(option, index) in LOCALE_OPTIONS" :key="option.locale">
              <button
                :id="localeOptionId(option.locale)"
                type="button"
                role="option"
                class="locale-option"
                :class="{
                  'is-active': option.locale === currentLocale,
                  'is-focused': index === localeActiveIndex
                }"
                :aria-selected="option.locale === currentLocale"
                tabindex="-1"
                @click="selectLocale(option.locale)"
              >
                <span>{{ option.label }}</span>
                <span
                  v-if="option.locale === currentLocale"
                  class="locale-check"
                  aria-hidden="true"
                ></span>
              </button>
            </li>
          </ul>
        </div>
      </div>

      <div v-show="page === 'home'" class="home-page">
        <header class="hero">
          <div class="hero-copy">
            <h1 class="hero-title">
              <span class="hero-name">{{
                t('example.fileUpload.productName')
              }}</span>
              <span class="hero-accent">{{
                t('example.fileUpload.productAccent')
              }}</span>
              <span class="brand-version">{{
                t('example.fileUpload.versionTag', { version: appVersion })
              }}</span>
            </h1>
            <p class="hero-lede">{{ t('example.fileUpload.title') }}</p>
            <p class="hero-support">{{ t('example.fileUpload.subtitle') }}</p>
            <div class="hero-actions">
              <button type="button" class="action-primary" @click="browseLocal">
                <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M3 7h6l2 2h10v10H3z" />
                </svg>
                {{ t('example.fileUpload.openDrawing') }}
              </button>
              <button type="button" class="action-secondary" @click="createNew">
                <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 5v14M5 12h14" />
                </svg>
                {{ t('example.fileUpload.newDrawing') }}
              </button>
            </div>
          </div>
          <div class="hero-art">
            <LandingBlueprintArt />
          </div>
        </header>

        <section class="glass-card open-card">
          <div ref="fileOpenHost" class="file-open-host"></div>
          <p class="font-cdn-notice">
            {{ t('example.fileUpload.fontCdnNotice') }}
          </p>
        </section>

        <section
          ref="recentRoot"
          class="glass-card recent-card"
          @keydown.esc="openMenuId = null"
        >
          <div class="recent-header">
            <h2 class="recent-title">
              <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="8" />
                <path d="M12 8v5l3 2" />
              </svg>
              {{ t('example.fileUpload.recentTitle') }}
            </h2>
            <button
              type="button"
              class="recent-clear"
              :disabled="records.length === 0"
              @click="clearRecentFiles"
            >
              <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 7h14M9 7V5h6v2M8 7l1 12h6l1-12" />
              </svg>
              {{ t('example.fileUpload.recentClear') }}
            </button>
          </div>
          <p v-if="!supportsFileSystemAccess" class="recent-browser-hint">
            {{ t('example.fileUpload.recentBrowserHint') }}
          </p>
          <p v-if="records.length === 0" class="recent-empty">
            {{ t('example.fileUpload.recentEmpty') }}
          </p>
          <ul v-else class="recent-list">
            <li v-for="record in records" :key="record.id" class="recent-row">
              <button type="button" class="recent-open" @click="reopen(record)">
                <span class="recent-badge" aria-hidden="true">{{
                  extBadge(record.name)
                }}</span>
                <span class="recent-meta">
                  <span class="recent-name">{{ record.name }}</span>
                  <span class="recent-location">{{
                    record.kind === 'url'
                      ? record.url
                      : t('example.fileUpload.recentLocal')
                  }}</span>
                </span>
                <time
                  class="recent-time"
                  :datetime="new Date(record.openedAt).toISOString()"
                >
                  {{ formatOpenedAt(record.openedAt) }}
                </time>
              </button>
              <div class="recent-menu-wrap">
                <button
                  type="button"
                  class="recent-more"
                  :aria-label="t('example.fileUpload.recentMore')"
                  :aria-expanded="openMenuId === record.id"
                  @click.stop="toggleRecentMenu(record.id)"
                >
                  <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                    <circle
                      cx="6"
                      cy="12"
                      r="1.3"
                      fill="currentColor"
                      stroke="none"
                    />
                    <circle
                      cx="12"
                      cy="12"
                      r="1.3"
                      fill="currentColor"
                      stroke="none"
                    />
                    <circle
                      cx="18"
                      cy="12"
                      r="1.3"
                      fill="currentColor"
                      stroke="none"
                    />
                  </svg>
                </button>
                <div
                  v-if="openMenuId === record.id"
                  class="recent-menu"
                  role="menu"
                >
                  <button
                    type="button"
                    role="menuitem"
                    @click="removeRecord(record.id)"
                  >
                    {{ t('example.fileUpload.recentRemove') }}
                  </button>
                </div>
              </div>
            </li>
          </ul>
        </section>

        <footer class="landing-footer">
          <div class="footer-links">
            <a
              class="footer-link"
              :href="SITE_LINKS.website"
              target="_blank"
              rel="noopener noreferrer"
            >
              {{ t('example.fileUpload.website') }}
            </a>
            <span class="footer-sep" aria-hidden="true"></span>
            <a
              class="footer-link"
              :href="SITE_LINKS.docs"
              target="_blank"
              rel="noopener noreferrer"
            >
              {{ t('example.fileUpload.docs') }}
            </a>
            <span class="footer-sep" aria-hidden="true"></span>
            <a
              class="footer-link"
              :href="SITE_LINKS.github"
              target="_blank"
              rel="noopener noreferrer"
            >
              {{ t('example.fileUpload.github') }}
            </a>
          </div>
          <span class="footer-copyright">{{
            t('example.fileUpload.copyright')
          }}</span>
        </footer>
      </div>

      <LandingOptions v-show="page === 'options'" v-model="preferences" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { LOCALE_OPTIONS, useLocale } from '@mlightcad/cad-editor'
import {
  AcApDataSourceManager,
  type AcApLocale,
  type AcEdUiTheme,
  AcUiFileOpenLanding,
  type AcUiFileOpenRequest
} from '@mlightcad/cad-simple-viewer/file-open-panel'
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import packageJson from '../../package.json'
import {
  type LandingOpenOptions,
  type OpenPreferences,
  readOpenPreferences,
  toLandingOpenOptions,
  writeOpenPreferences
} from '../landing/openOptions'
import {
  clearHandles,
  clearSessionFiles,
  deleteHandle,
  dropSessionFile,
  holdSessionFile,
  isFileSystemAccessSupported,
  loadHandleFile,
  matchesLocal,
  peekSessionFile,
  readRecent,
  type RecentFileHandle,
  type RecentFileRecord,
  removeRecent,
  saveHandle,
  upsertRecent,
  writeRecent
} from '../landing/recentFiles'
import LandingBlueprintArt from './LandingBlueprintArt.vue'
import LandingOptions from './LandingOptions.vue'

interface Props {
  onFileSelect: (file: File, options: LandingOpenOptions) => void
  onNewDrawing?: (options: LandingOpenOptions) => void
  onUrlSelect?: (url: string, options: LandingOpenOptions) => void
  /**
   * Shared landing registry (owned by the parent so it outlives this screen
   * and can be attached to DocManager after the viewer mounts).
   */
  landingManager: AcApDataSourceManager
  /**
   * File-open card theme. Omit to follow the document / host theme.
   */
  theme?: AcEdUiTheme
}

const SIDEBAR_KEY = 'mlightcad.landing.sidebarCollapsed.cad-viewer'

interface ShowOpenFilePicker {
  (options?: {
    multiple?: boolean
    types?: Array<{
      description?: string
      accept: Record<string, string[]>
    }>
  }): Promise<RecentFileHandle[]>
}

const props = defineProps<Props>()
const { t } = useI18n({ useScope: 'global' })
const { currentLocale, setLocale } = useLocale()

const appVersion = packageJson.version
const page = ref<'home' | 'options'>('home')
const collapsed = ref(readCollapsed())
const preferences = ref<OpenPreferences>(readStoredPreferences())
/** Used to explain when local Recent items cannot be restored after reload. */
const supportsFileSystemAccess = isFileSystemAccessSupported()
const records = ref<RecentFileRecord[]>(readStoredRecent())
const openMenuId = ref<string | null>(null)
const recentRoot = ref<HTMLElement | null>(null)

const SITE_LINKS = {
  website: 'https://mlightcad.com',
  docs: 'https://mlightcad.com/mlightcad/docs/',
  github: 'https://github.com/mlightcad/mlightcad'
} as const

const localeRoot = ref<HTMLElement | null>(null)
const localeOpen = ref(false)
const localeMenuId = 'landing-locale-menu'
const localeActiveIndex = ref(0)

const currentLocaleLabel = computed(
  () =>
    LOCALE_OPTIONS.find(option => option.locale === currentLocale.value)
      ?.label ?? ''
)

const localeOptionId = (locale: AcApLocale) => `landing-locale-option-${locale}`

const localeActiveOptionId = computed(() => {
  const option = LOCALE_OPTIONS[localeActiveIndex.value]
  return option ? localeOptionId(option.locale) : undefined
})

function readCollapsed() {
  try {
    const stored = localStorage.getItem(SIDEBAR_KEY)
    if (stored === '1') return true
    if (stored === '0') return false
  } catch {
    // Ignore storage failures and fall through to the viewport default.
  }
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(max-width: 768px)').matches
  )
}

function readStoredPreferences() {
  try {
    return readOpenPreferences(localStorage)
  } catch {
    return readOpenPreferences(emptyStorage())
  }
}

function readStoredRecent() {
  try {
    return readRecent(localStorage)
  } catch {
    return []
  }
}

function emptyStorage(): Storage {
  return {
    length: 0,
    clear() {},
    getItem() {
      return null
    },
    key() {
      return null
    },
    removeItem() {},
    setItem() {}
  }
}

function showPage(next: 'home' | 'options') {
  page.value = next
  openMenuId.value = null
  closeLocaleMenu()
}

function createId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function persistRecent(next: RecentFileRecord[]) {
  records.value = next
  try {
    writeRecent(localStorage, next)
  } catch {
    // The in-memory list still updates for this visit.
  }
}

function commitLocal(file: File) {
  const existing = records.value.find(record => matchesLocal(record, file))
  const next: RecentFileRecord = {
    id: existing?.id ?? createId(),
    name: file.name,
    kind: 'local',
    openedAt: Date.now(),
    size: file.size,
    lastModified: file.lastModified
  }
  persistRecent(upsertRecent(records.value, next))
  holdSessionFile(next.id, file)
  return next.id
}

function nameFromUrl(url: string) {
  try {
    const base = new URL(url).pathname.split('/').filter(Boolean).pop()
    if (base) return decodeURIComponent(base)
  } catch {
    // Relative or malformed URLs keep the full string as the label.
  }
  return url
}

function commitUrl(url: string) {
  const existing = records.value.find(
    record => record.kind === 'url' && record.url === url
  )
  persistRecent(
    upsertRecent(records.value, {
      id: existing?.id ?? createId(),
      name: nameFromUrl(url),
      kind: 'url',
      url,
      openedAt: Date.now()
    })
  )
}

function currentOptions() {
  return toLandingOpenOptions(preferences.value)
}

const isValidFile = (file: File) => {
  const validExtensions = ['.dwg', '.dxf', '.svg']
  const fileName = file.name.toLowerCase()
  return validExtensions.some(ext => fileName.endsWith(ext))
}

async function openLocalFile(file: File, handle?: RecentFileHandle) {
  if (!isValidFile(file)) return
  const id = commitLocal(file)
  if (handle) {
    try {
      await saveHandle(id, handle)
    } catch {
      // Opening still works; a later reload may need the file chosen again.
    }
  }
  props.onFileSelect(file, currentOptions())
}

function openUrl(url: string) {
  commitUrl(url)
  props.onUrlSelect?.(url, currentOptions())
}

function createNew() {
  props.onNewDrawing?.(currentOptions())
}

async function browseLocal() {
  if (supportsFileSystemAccess) {
    const picker = (
      window as Window & { showOpenFilePicker?: ShowOpenFilePicker }
    ).showOpenFilePicker
    if (picker) {
      try {
        const [handle] = await picker({
          multiple: false,
          types: [
            {
              description: 'DWG, DXF, SVG',
              accept: {
                'application/octet-stream': ['.dwg', '.dxf', '.svg']
              }
            }
          ]
        })
        if (!handle) return
        const file = await handle.getFile()
        await openLocalFile(file, handle)
        return
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return
        // Fall through to the native <input type="file"> picker.
      }
    }
  }
  // Firefox / Safari and other browsers without File System Access.
  fileOpenHost.value
    ?.querySelector<HTMLInputElement>('input[type="file"]')
    ?.click()
}

async function reopen(record: RecentFileRecord) {
  openMenuId.value = null
  if (record.kind === 'url' && record.url) {
    openUrl(record.url)
    return
  }
  const session = peekSessionFile(record.id)
  if (session) {
    await openLocalFile(session)
    return
  }
  if (supportsFileSystemAccess) {
    const restored = await loadHandleFile(record.id)
    if (restored) {
      await openLocalFile(restored)
      return
    }
    // IndexedDB/permission awaits often consume the user gesture, so
    // showOpenFilePicker may be blocked — prefer the native file input.
    fileOpenHost.value
      ?.querySelector<HTMLInputElement>('input[type="file"]')
      ?.click()
    return
  }
  // No FSA handle store: Recent already shows recentBrowserHint.
  await browseLocal()
}

function clearRecentFiles() {
  openMenuId.value = null
  persistRecent([])
  clearSessionFiles()
  void clearHandles()
}

function removeRecord(id: string) {
  openMenuId.value = null
  persistRecent(removeRecent(records.value, id))
  dropSessionFile(id)
  void deleteHandle(id)
}

function toggleRecentMenu(id: string) {
  closeLocaleMenu()
  openMenuId.value = openMenuId.value === id ? null : id
}

function formatOpenedAt(timestamp: number) {
  const date = new Date(timestamp)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function extBadge(name: string) {
  const ext = name.split('.').pop()?.toUpperCase() ?? ''
  if (ext === 'DWG' || ext === 'DXF' || ext === 'SVG') return ext
  return 'CAD'
}

const applyDocumentDirection = (locale: AcApLocale) => {
  document.documentElement.lang = locale
  document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr'
}

const focusLocaleTrigger = () => {
  void nextTick(() =>
    localeRoot.value
      ?.querySelector<HTMLButtonElement>('.locale-trigger')
      ?.focus()
  )
}

const focusLocaleMenu = () => {
  void nextTick(() =>
    localeRoot.value
      ?.querySelector<HTMLElement>('.locale-menu')
      ?.focus({ preventScroll: true })
  )
}

const closeLocaleMenu = (refocus = false) => {
  localeOpen.value = false
  if (refocus) focusLocaleTrigger()
}

const openLocaleMenu = () => {
  openMenuId.value = null
  const selectedIndex = LOCALE_OPTIONS.findIndex(
    option => option.locale === currentLocale.value
  )
  localeActiveIndex.value = selectedIndex >= 0 ? selectedIndex : 0
  localeOpen.value = true
  focusLocaleMenu()
}

const toggleLocaleMenu = () => {
  if (localeOpen.value) closeLocaleMenu(true)
  else openLocaleMenu()
}

const moveLocaleActiveIndex = (delta: number) => {
  const count = LOCALE_OPTIONS.length
  if (count === 0) return
  localeActiveIndex.value = (localeActiveIndex.value + delta + count) % count
}

const selectLocale = (locale: AcApLocale) => {
  setLocale(locale)
  closeLocaleMenu(true)
}

const onLocaleKeydown = (event: KeyboardEvent) => {
  if (!localeOpen.value) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      openLocaleMenu()
    }
    return
  }

  switch (event.key) {
    case 'Escape':
      event.preventDefault()
      event.stopPropagation()
      closeLocaleMenu(true)
      break
    case 'ArrowDown':
      event.preventDefault()
      moveLocaleActiveIndex(1)
      break
    case 'ArrowUp':
      event.preventDefault()
      moveLocaleActiveIndex(-1)
      break
    case 'Home':
      event.preventDefault()
      localeActiveIndex.value = 0
      break
    case 'End':
      event.preventDefault()
      localeActiveIndex.value = Math.max(0, LOCALE_OPTIONS.length - 1)
      break
    case 'Enter':
    case ' ': {
      event.preventDefault()
      const option = LOCALE_OPTIONS[localeActiveIndex.value]
      if (option) selectLocale(option.locale)
      break
    }
    default:
      break
  }
}

const onDocumentPointerDown = (event: PointerEvent) => {
  const target = event.target
  if (!(target instanceof Node)) return
  if (!localeRoot.value?.contains(target)) closeLocaleMenu()
  if (openMenuId.value && !recentRoot.value?.contains(target)) {
    openMenuId.value = null
  }
}

watch(localeOpen, open => {
  if (open) document.addEventListener('pointerdown', onDocumentPointerDown)
  else if (!openMenuId.value) {
    document.removeEventListener('pointerdown', onDocumentPointerDown)
  }
})

watch(openMenuId, id => {
  if (id) document.addEventListener('pointerdown', onDocumentPointerDown)
  else if (!localeOpen.value) {
    document.removeEventListener('pointerdown', onDocumentPointerDown)
  }
})

watch(collapsed, value => {
  try {
    localStorage.setItem(SIDEBAR_KEY, value ? '1' : '0')
  } catch {
    // Preference simply stays for this visit.
  }
})

watch(
  preferences,
  value => {
    try {
      writeOpenPreferences(localStorage, value)
    } catch {
      // Opening still uses the in-memory choice.
    }
  },
  { deep: true }
)

const fileOpenHost = ref<HTMLElement | null>(null)
let fileOpenLanding: AcUiFileOpenLanding | null = null

const handleLandingOpen = (request: AcUiFileOpenRequest) => {
  if (request.kind === 'file') {
    void openLocalFile(request.file)
    return
  }
  if (request.kind === 'url') {
    openUrl(request.url)
    return
  }
  createNew()
}

const mountFileOpenLanding = () => {
  if (!fileOpenHost.value || fileOpenLanding) return
  fileOpenLanding = new AcUiFileOpenLanding({
    host: fileOpenHost.value,
    theme: props.theme,
    showNewDrawing: false,
    manager: props.landingManager,
    onOpen: handleLandingOpen
  })
}

const remountFileOpenLanding = () => {
  fileOpenLanding?.dispose()
  fileOpenLanding = null
  mountFileOpenLanding()
}

watch(
  () => props.theme,
  theme => {
    fileOpenLanding?.setTheme(theme)
  }
)

watch(currentLocale, locale => {
  applyDocumentDirection(locale)
  remountFileOpenLanding()
})

onMounted(() => {
  applyDocumentDirection(currentLocale.value)
  mountFileOpenLanding()
})

onUnmounted(() => {
  document.removeEventListener('pointerdown', onDocumentPointerDown)
  fileOpenLanding?.dispose()
  fileOpenLanding = null
})
</script>

<style scoped>
.landing {
  --landing-bg: #070c16;
  --landing-border: rgba(120, 160, 220, 0.14);
  --landing-border-strong: rgba(122, 168, 240, 0.28);
  --landing-text: #e9eefb;
  --landing-text-dim: #93a3bd;
  --landing-text-faint: #64748b;
  --landing-accent: #3b82f6;
  --landing-accent-strong: #2563eb;

  display: flex;
  width: 100%;
  height: 100%;
  min-height: 100%;
  margin: 0;
  color: var(--landing-text);
  background:
    radial-gradient(
      90% 70% at 78% 0%,
      rgba(59, 130, 246, 0.18),
      transparent 58%
    ),
    linear-gradient(180deg, #0c1b36 0%, var(--landing-bg) 42%, #050a14 100%);
  overflow: hidden;
}

.icon {
  width: 18px;
  height: 18px;
  flex-shrink: 0;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.sidebar {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  width: 240px;
  padding: 18px 12px 14px;
  box-sizing: border-box;
  border-inline-end: 1px solid var(--landing-border);
  background: rgba(7, 12, 24, 0.72);
  transition: width 0.18s ease;
}

.sidebar.is-collapsed {
  width: 76px;
}

.sidebar.is-collapsed .clip-when-collapsed {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  margin: 0 6px 18px;
}

.sidebar.is-collapsed .brand,
.sidebar.is-collapsed .nav-item {
  justify-content: center;
  margin-inline: 0;
}

.brand-mark {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: linear-gradient(145deg, #55a0ff 0%, #1d4ed8 100%);
  color: #ffffff;
  font-size: 19px;
  font-weight: 800;
  letter-spacing: -0.04em;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.28),
    0 8px 20px rgba(37, 99, 235, 0.32);
}

.brand-copy {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.15;
}

.brand-name,
.hero-name {
  font-weight: 700;
  letter-spacing: -0.03em;
}

.brand-accent,
.hero-accent {
  font-weight: 700;
  letter-spacing: -0.03em;
  background: linear-gradient(105deg, #6aa8ff 0%, #2f7bff 48%, #1d4ed8 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.sidebar-nav {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 9px 10px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--landing-text-dim);
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  text-align: start;
  cursor: pointer;
}

.nav-item:hover {
  background: rgba(255, 255, 255, 0.04);
  color: var(--landing-text);
}

.nav-item.is-active {
  background: linear-gradient(90deg, #2563eb 0%, #3b82f6 100%);
  color: #ffffff;
}

.sidebar-tagline {
  margin: auto 8px 0;
  color: var(--landing-text-faint);
  font-size: 12px;
  line-height: 1.45;
}

.landing-main {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  overflow: auto;
}

.landing-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 20px 0;
}

.collapse-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border: 1px solid rgba(140, 175, 230, 0.2);
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.04);
  color: var(--landing-text-dim);
  cursor: pointer;
}

.collapse-button:hover {
  color: var(--landing-text);
  border-color: rgba(140, 175, 230, 0.36);
}

.home-page {
  display: flex;
  flex-direction: column;
  gap: 14px;
  width: 100%;
  max-width: 1080px;
  margin: 0 auto;
  padding: 8px 28px 20px;
  box-sizing: border-box;
}

.locale {
  position: relative;
  z-index: 5;
}

.locale-trigger {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 32px;
  padding-inline: 10px 9px;
  border: 1px solid rgba(140, 175, 230, 0.2);
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.04);
  color: var(--landing-text-dim);
  font-family: inherit;
  font-size: 12.5px;
  line-height: 1;
  cursor: pointer;
}

.locale-trigger:hover,
.locale.is-open .locale-trigger {
  border-color: rgba(140, 175, 230, 0.36);
  color: var(--landing-text);
}

.locale-globe {
  width: 14px;
  height: 14px;
  border: 1.5px solid currentColor;
  border-radius: 50%;
  background:
    linear-gradient(currentColor, currentColor) center / 1.5px 100% no-repeat,
    linear-gradient(currentColor, currentColor) center / 100% 1.5px no-repeat;
}

.locale-label {
  color: var(--landing-text);
  white-space: nowrap;
}

.locale-chevron {
  width: 0.4rem;
  height: 0.4rem;
  border-right: 1.5px solid currentColor;
  border-bottom: 1.5px solid currentColor;
  transform: rotate(45deg) translateY(-1px);
}

.locale.is-open .locale-chevron {
  transform: rotate(225deg) translateY(-1px);
}

.locale-menu {
  position: absolute;
  inset-inline-end: 0;
  top: calc(100% + 8px);
  z-index: 20;
  min-width: 100%;
  margin: 0;
  padding: 5px;
  list-style: none;
  border: 1px solid rgba(122, 168, 240, 0.22);
  border-radius: 11px;
  background: rgba(13, 23, 40, 0.96);
  box-shadow: 0 18px 40px rgba(2, 6, 16, 0.55);
}

.locale-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  width: 100%;
  padding: 7px 9px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--landing-text-dim);
  font-family: inherit;
  font-size: 12.5px;
  text-align: start;
  white-space: nowrap;
  cursor: pointer;
}

.locale-option:hover,
.locale-option.is-focused,
.locale-option.is-active {
  background: rgba(59, 130, 246, 0.16);
  color: var(--landing-text);
}

.locale-check {
  width: 0.45rem;
  height: 0.75rem;
  border-right: 1.6px solid var(--landing-accent);
  border-bottom: 1.6px solid var(--landing-accent);
  transform: rotate(45deg) translateY(-1px);
}

.hero {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(220px, 0.8fr);
  align-items: center;
  gap: 12px 20px;
}

.hero-title {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6px 8px;
  margin: 0;
  font-size: clamp(1.6rem, 2.4vw, 2.1rem);
  line-height: 1.15;
}

.brand-version {
  display: inline-flex;
  align-items: center;
  padding: 1px 7px;
  border-radius: 999px;
  border: 1px solid var(--landing-border-strong);
  background: rgba(59, 130, 246, 0.1);
  color: #9cc4ff;
  font-size: 11px;
  font-weight: 600;
}

.hero-lede {
  margin: 10px 0 0;
  font-size: clamp(1rem, 1.5vw, 1.2rem);
  font-weight: 600;
  letter-spacing: -0.02em;
}

.hero-support {
  margin: 4px 0 0;
  color: var(--landing-text-dim);
  font-size: 13px;
  line-height: 1.45;
}

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 16px;
}

.action-primary,
.action-secondary {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  padding: 0 16px;
  border-radius: 10px;
  font: inherit;
  font-size: 14px;
  font-weight: 650;
  cursor: pointer;
}

.action-primary {
  border: 0;
  background: linear-gradient(180deg, #3b82f6 0%, #2563eb 100%);
  color: #ffffff;
  box-shadow: 0 8px 18px rgba(37, 99, 235, 0.35);
}

.action-secondary {
  border: 1px solid var(--landing-border-strong);
  background: rgba(255, 255, 255, 0.04);
  color: var(--landing-text);
}

.hero-art {
  justify-self: end;
  width: min(100%, 340px);
  max-height: 180px;
  overflow: hidden;
}

.hero-art :deep(.blueprint) {
  max-height: 180px;
  width: auto;
  margin-inline-start: auto;
}

.glass-card {
  padding: 14px;
  border-radius: 14px;
  border: 1px solid var(--landing-border);
  background: linear-gradient(
    180deg,
    rgba(20, 31, 51, 0.78),
    rgba(10, 17, 30, 0.86)
  );
  box-shadow: 0 18px 40px rgba(0, 0, 0, 0.28);
}

.file-open-host {
  width: 100%;
}

.font-cdn-notice {
  margin: 10px 0 0;
  padding: 9px 11px;
  border-radius: 10px;
  border: 1px solid
    color-mix(in srgb, var(--landing-accent) 32%, var(--landing-border));
  background: color-mix(in srgb, var(--landing-accent) 10%, transparent);
  color: var(--landing-text-dim);
  font-size: 11px;
  line-height: 1.45;
}

.recent-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.recent-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-size: 15px;
  font-weight: 650;
}

.recent-clear {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--landing-text-dim);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}

.recent-clear:hover:not(:disabled) {
  color: #f0a0a0;
  background: rgba(240, 160, 160, 0.08);
}

.recent-clear:disabled {
  opacity: 0.4;
  cursor: default;
}

.recent-browser-hint {
  margin: 12px 0 0;
  padding: 10px 12px;
  border-radius: 8px;
  border: 1px solid rgba(232, 165, 75, 0.35);
  background: rgba(232, 165, 75, 0.1);
  color: #e8c48a;
  font-size: 12px;
  line-height: 1.45;
}

.recent-empty {
  margin: 18px 0 8px;
  color: var(--landing-text-faint);
  font-size: 13px;
}

.recent-list {
  list-style: none;
  margin: 8px 0 0;
  padding: 0;
}

.recent-row {
  display: flex;
  align-items: center;
  gap: 4px;
  border-radius: 10px;
}

.recent-row:hover {
  background: rgba(59, 130, 246, 0.08);
}

.recent-open {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1;
  min-width: 0;
  padding: 8px 8px;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
}

.recent-badge {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border-radius: 8px;
  background: rgba(37, 99, 235, 0.85);
  color: #ffffff;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.03em;
}

.recent-meta {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
  gap: 2px;
}

.recent-name,
.recent-location {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.recent-name {
  font-size: 14px;
  font-weight: 600;
}

.recent-location,
.recent-time {
  color: var(--landing-text-faint);
  font-size: 12px;
}

.recent-time {
  flex-shrink: 0;
}

.recent-menu-wrap {
  position: relative;
  flex-shrink: 0;
}

.recent-more {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--landing-text-dim);
  cursor: pointer;
}

.recent-more:hover,
.recent-more[aria-expanded='true'] {
  background: rgba(255, 255, 255, 0.06);
  color: var(--landing-text);
}

.recent-menu {
  position: absolute;
  z-index: 5;
  inset-inline-end: 0;
  top: calc(100% + 4px);
  min-width: 160px;
  padding: 4px;
  border: 1px solid var(--landing-border-strong);
  border-radius: 10px;
  background: rgba(13, 23, 40, 0.98);
  box-shadow: 0 12px 28px rgba(2, 6, 16, 0.45);
}

.recent-menu button {
  width: 100%;
  padding: 8px 10px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--landing-text);
  font: inherit;
  font-size: 13px;
  text-align: start;
  cursor: pointer;
}

.recent-menu button:hover {
  background: rgba(59, 130, 246, 0.16);
}

.landing-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 14px;
  padding-top: 4px;
  border-top: 1px solid var(--landing-border);
  font-size: 12px;
  color: var(--landing-text-faint);
}

.footer-links {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.footer-link {
  color: var(--landing-text-dim);
  text-decoration: none;
}

.footer-link:hover {
  color: #9cc4ff;
}

.footer-sep {
  width: 1px;
  height: 12px;
  background: var(--landing-text-faint);
  opacity: 0.55;
}

@media (max-width: 900px) {
  .hero {
    grid-template-columns: 1fr;
  }

  .hero-art {
    display: none;
  }
}

@media (max-width: 768px) {
  .landing {
    flex-direction: column;
  }

  .sidebar,
  .sidebar.is-collapsed {
    flex-direction: row;
    align-items: center;
    width: auto;
    padding: 10px 12px;
    border-inline-end: 0;
    border-bottom: 1px solid var(--landing-border);
  }

  .brand {
    margin: 0 8px 0 0;
  }

  .sidebar-nav {
    flex-direction: row;
    flex: 1;
    min-width: 0;
  }

  .nav-item {
    width: auto;
  }

  .sidebar-tagline {
    display: none;
  }

  .home-page {
    padding: 8px 12px 16px;
  }

  .recent-time {
    display: none;
  }
}
</style>
