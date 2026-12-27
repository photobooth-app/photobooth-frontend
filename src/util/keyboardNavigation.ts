// Keyboard navigation for the kiosk/standalone UI (active only on routes with meta.keyboardNavigation).
//
// The UI is fully usable with only the left/right arrow keys and enter (e.g. a photobooth box with three buttons):
// - Left/right step to the previous/next element in reading order (row by row, top to bottom),
//   continuing in the next row at the end of a row and wrapping around at the end of the page.
// - Up/down (optional, if the keyboard has them) move to the nearest element above/below.
// - Enter activates the focused element (or focuses a sensible default if nothing is focused yet).
//
// Pages that need custom key bindings (e.g. SlideshowPage) can register them via `useKeyboardNavigationOverride()`.

import { onBeforeUnmount, onMounted, watch, type WatchSource } from 'vue'
import { useConfigurationStore } from '@/stores/configuration-store'

export type NavigationDirection = 'up' | 'down' | 'left' | 'right'
export type KeyboardNavigationMode = 'main' | 'standalone'

export interface KeyboardNavigationOverride {
  onLeft?: () => void
  onRight?: () => void
  onUp?: () => void
  onDown?: () => void
  onEnter?: () => void
}

export const ARROW_KEY_DIRECTIONS: Record<string, NavigationDirection> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
}

// css class on <body> after a key was handled by the keyboard navigation, removed again on touch/mouse input.
// used to style the focus highlight, so touch users do not get it on autofocused inputs.
const BODY_CLASS = 'keyboard-navigation-active'

export function isKeyboardNavigationActive(): boolean {
  return document.body.classList.contains(BODY_CLASS)
}

export function setKeyboardNavigationActive(active: boolean) {
  document.body.classList.toggle(BODY_CLASS, active)
}

// Mark a container (or element) with this attribute to have its first navigable element focused if nothing is focused yet.
// Optionally the attribute's value is a css selector to choose a specific element within the container.
// If several containers are marked, the first one in document order that contains an element wins.
export const DEFAULT_FOCUS_ATTRIBUTE = 'data-keyboard-navigation-default'

const FOCUSABLE_SELECTOR = 'a[href], button, input, select, textarea, [tabindex]'

// topmost overlays (dialogs, menus) are rendered as portals at the end of <body>, the last visible one wins.
const OVERLAY_SELECTOR = '.q-dialog .q-dialog__inner, .q-menu'

// lazy loaded content needs some time to render after scrolling programmatically: check every interval until rendered or timeout.
const LAZY_RENDER_POLL_INTERVAL_MS = 50
const LAZY_RENDER_TIMEOUT_MS = 2_000

// short delay before auto-focusing a newly opened dialog so Quasar's own autofocus (e.g. QForm autofocus) runs first
const DIALOG_AUTOFOCUS_DELAY_MS = 60

const NON_TEXT_INPUT_TYPES = ['button', 'checkbox', 'radio', 'submit', 'reset', 'range', 'color', 'file', 'image']

// stack of active page-level overrides (topmost wins when no overlay/dialog is open)
const overrideStack: KeyboardNavigationOverride[] = []

export function useKeyboardNavigationOverride(override: KeyboardNavigationOverride) {
  onMounted(() => {
    overrideStack.push(override)
  })

  onBeforeUnmount(() => {
    const index = overrideStack.lastIndexOf(override)
    if (index !== -1) overrideStack.splice(index, 1)
  })
}

export function isEditableElement(el: Element | null): boolean {
  if (!(el instanceof HTMLElement)) return false
  if (el.isContentEditable) return true
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) return true
  if (el instanceof HTMLInputElement) return !NON_TEXT_INPUT_TYPES.includes(el.type)
  return false
}

// In text fields the arrow keys move the caret. To not trap users that have left/right only,
// the focus leaves a single line text field when the caret is already at its start (left) or end (right).
function editableAllowsNavigation(el: HTMLElement, key: string): boolean {
  if (!(el instanceof HTMLInputElement)) return false // textarea, select, contenteditable: keys belong to the element

  let start: number | null
  let end: number | null
  try {
    start = el.selectionStart
    end = el.selectionEnd
  } catch {
    return true // input types that throw on selectionStart (e.g. date/number in some browsers): allow escape so 3-button users are not trapped
  }

  if (start === null || end === null) return true // input types without caret (e.g. number) cannot be detected, allow navigation
  if (start !== end) return false // text is selected

  if (key === 'ArrowLeft') return start === 0
  if (key === 'ArrowRight') return end === el.value.length
  return key === 'ArrowUp' || key === 'ArrowDown' // single line, up/down have no meaning for the caret
}

// Walks up the ancestors and returns the result of the first node `test` decides for (true/false), or `fallback`.
// Results are cached per node, so checking many elements with shared ancestors (e.g. hundreds of gallery thumbnails)
// reads every ancestor's style only once.
function createAncestorCheck(test: (style: CSSStyleDeclaration) => boolean | undefined, fallback: boolean) {
  const cache = new Map<Element, boolean>()

  return (el: Element): boolean => {
    const path: Element[] = []
    let result = fallback

    for (let node: Element | null = el; node; node = node.parentElement) {
      const cached = cache.get(node)
      if (cached !== undefined) {
        result = cached
        break
      }
      path.push(node)
      const decided = test(window.getComputedStyle(node))
      if (decided !== undefined) {
        result = decided
        break
      }
    }

    for (const node of path) cache.set(node, result)
    return result
  }
}

const supportsCheckVisibility = typeof Element !== 'undefined' && 'checkVisibility' in Element.prototype

function createVisibilityCheck(): (el: HTMLElement) => boolean {
  // fallback for browsers without checkVisibility: one style read per ancestor and call
  const isHiddenByAncestor = createAncestorCheck(
    style => (style.visibility === 'hidden' || style.display === 'none' || parseFloat(style.opacity) === 0 ? true : undefined),
    false
  )

  return (el: HTMLElement) => {
    if (el.getClientRects().length === 0) return false
    // also covers elements that are made invisible on purpose like the hidden admin button
    if (supportsCheckVisibility) return el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    return !isHiddenByAncestor(el)
  }
}

function isDisabledElement(el: HTMLElement): boolean {
  return el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true'
}

function createNavigableCheck(): (el: HTMLElement) => boolean {
  const isVisible = createVisibilityCheck()

  return (el: HTMLElement) => {
    if (el.tabIndex < 0) return false
    if (isDisabledElement(el)) return false
    if (el.closest('[aria-hidden="true"], [inert], .global-osk')) return false
    return isVisible(el)
  }
}

export interface NavigationScope {
  element: HTMLElement
  isOverlay: boolean
}

export function getNavigationScope(): NavigationScope {
  const isVisible = createVisibilityCheck()
  const overlays = Array.from(document.querySelectorAll<HTMLElement>(OVERLAY_SELECTOR)).filter(
    el => !el.closest('[aria-hidden="true"], [inert]') && isVisible(el)
  )
  const topmostOverlay = overlays.length > 0 ? overlays[overlays.length - 1] : undefined

  if (topmostOverlay) return { element: topmostOverlay, isOverlay: true }
  return { element: document.getElementById('q-app') ?? document.body, isOverlay: false }
}

export function getNavigableElements(scope: HTMLElement = getNavigationScope().element): HTMLElement[] {
  const isNavigable = createNavigableCheck()
  return Array.from(scope.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(el => isNavigable(el))
}

interface Rect {
  left: number
  right: number
  top: number
  bottom: number
}

// ---------- reading order (left/right)

// elements in fixed/sticky containers (back button, toolbars, ...) stay on screen while the page scrolls
function createFixedContainerCheck(): (el: HTMLElement) => boolean {
  return createAncestorCheck(style => (style.position === 'fixed' || style.position === 'sticky' ? true : undefined), false)
}

interface PositionedElement {
  el: HTMLElement
  rect: Rect
}

// sort into rows (top to bottom) and within each row from left to right
export function sortReadingOrder<T extends { rect: Rect }>(items: T[]): T[] {
  const byTop = [...items].sort((a, b) => a.rect.top - b.rect.top || a.rect.left - b.rect.left)
  const rows: { top: number; bottom: number; items: T[] }[] = []

  for (const item of byTop) {
    const centerY = (item.rect.top + item.rect.bottom) / 2
    const row = rows[rows.length - 1]

    // element belongs to the current row if its vertical center lies within the row's first element
    if (row && centerY >= row.top && centerY <= row.bottom) {
      row.items.push(item)
    } else {
      rows.push({ top: item.rect.top, bottom: item.rect.bottom, items: [item] })
    }
  }

  return rows.flatMap(row => row.items.sort((a, b) => a.rect.left - b.rect.left))
}

export function getReadingOrder(candidates: HTMLElement[]): HTMLElement[] {
  const fixed: PositionedElement[] = []
  const flow: PositionedElement[] = []
  const isInFixedContainer = createFixedContainerCheck()

  for (const el of candidates) {
    const r = el.getBoundingClientRect()
    if (isInFixedContainer(el)) {
      fixed.push({ el, rect: r })
    } else {
      // use document coordinates so the order does not depend on the current scroll position
      flow.push({
        el,
        rect: { left: r.left + window.scrollX, right: r.right + window.scrollX, top: r.top + window.scrollY, bottom: r.bottom + window.scrollY },
      })
    }
  }

  // fixed elements (like the back button) first, then the scrolling page content
  return [...sortReadingOrder(fixed), ...sortReadingOrder(flow)].map(item => item.el)
}

// lazy rendered items (QIntersection, used by the gallery) that are not rendered yet because they were never scrolled into view
function getLazyPlaceholders(scope: HTMLElement): HTMLElement[] {
  return Array.from(scope.querySelectorAll<HTMLElement>('.q-intersection')).filter(el => el.children.length === 0)
}

function canScrollFurther(direction: 'up' | 'down'): boolean {
  const scroller = document.scrollingElement ?? document.documentElement
  if (direction === 'down') return scroller.scrollTop + window.innerHeight < scroller.scrollHeight - 1
  return scroller.scrollTop > 0
}

function scrollPage(direction: 'up' | 'down') {
  window.scrollBy({ top: (direction === 'down' ? 1 : -1) * window.innerHeight * 0.5, behavior: 'smooth' })
}

// ---------- spatial navigation (up/down)

// gap between two ranges on one axis, 0 if they overlap
function rangeGap(aStart: number, aEnd: number, bStart: number, bEnd: number): number {
  return Math.max(0, bStart - aEnd, aStart - bEnd)
}

// score how good the candidate is as next element in the given direction. lower is better, null means not in that direction.
export function directionalScore(from: Rect, to: Rect, direction: NavigationDirection): number | null {
  const fromCenterX = (from.left + from.right) / 2
  const fromCenterY = (from.top + from.bottom) / 2
  const toCenterX = (to.left + to.right) / 2
  const toCenterY = (to.top + to.bottom) / 2

  let primary: number // distance along the direction of movement
  let secondary: number // offset perpendicular to the direction of movement
  let centerOffset: number

  switch (direction) {
    case 'right':
      if (toCenterX <= fromCenterX || to.left < from.left) return null
      primary = Math.max(0, to.left - from.right)
      secondary = rangeGap(from.top, from.bottom, to.top, to.bottom)
      centerOffset = Math.abs(toCenterY - fromCenterY)
      break
    case 'left':
      if (toCenterX >= fromCenterX || to.right > from.right) return null
      primary = Math.max(0, from.left - to.right)
      secondary = rangeGap(from.top, from.bottom, to.top, to.bottom)
      centerOffset = Math.abs(toCenterY - fromCenterY)
      break
    case 'down':
      if (toCenterY <= fromCenterY || to.top < from.top) return null
      primary = Math.max(0, to.top - from.bottom)
      secondary = rangeGap(from.left, from.right, to.left, to.right)
      centerOffset = Math.abs(toCenterX - fromCenterX)
      break
    case 'up':
      if (toCenterY >= fromCenterY || to.bottom > from.bottom) return null
      primary = Math.max(0, from.top - to.bottom)
      secondary = rangeGap(from.left, from.right, to.left, to.right)
      centerOffset = Math.abs(toCenterX - fromCenterX)
      break
  }

  // prefer elements in the same row/column, then the closest, then the best aligned one
  return primary + secondary * 3 + centerOffset * 0.1
}

function pickBestCandidate(current: HTMLElement, candidates: HTMLElement[], direction: NavigationDirection): HTMLElement | null {
  const fromRect = current.getBoundingClientRect()
  let best: HTMLElement | null = null
  let bestScore = Infinity

  for (const candidate of candidates) {
    if (candidate === current || candidate.contains(current) || current.contains(candidate)) continue

    const score = directionalScore(fromRect, candidate.getBoundingClientRect(), direction)
    if (score !== null && score < bestScore) {
      bestScore = score
      best = candidate
    }
  }

  return best
}

export function findNextElement(current: HTMLElement, candidates: HTMLElement[], direction: NavigationDirection): HTMLElement | null {
  const isInFixedContainer = createFixedContainerCheck()

  // When navigating within scrolling flow content (e.g. gallery rows), prefer flow targets first so
  // fixed overlays (like the top-left Back button) do not hijack ArrowUp mid-scroll; fall back to
  // fixed targets once at the top/bottom edge of the flow content.
  if (!isInFixedContainer(current)) {
    const flowCandidates: HTMLElement[] = []
    const fixedCandidates: HTMLElement[] = []
    for (const candidate of candidates) {
      if (isInFixedContainer(candidate)) fixedCandidates.push(candidate)
      else flowCandidates.push(candidate)
    }

    const flowMatch = pickBestCandidate(current, flowCandidates, direction)
    if (flowMatch) return flowMatch
    return pickBestCandidate(current, fixedCandidates, direction)
  }

  return pickBestCandidate(current, candidates, direction)
}

// ---------- focus handling

function getExplicitDefaultElement(scope: HTMLElement, candidates: HTMLElement[]): HTMLElement | null {
  for (const container of scope.querySelectorAll<HTMLElement>(`[${DEFAULT_FOCUS_ATTRIBUTE}]`)) {
    const selector = container.getAttribute(DEFAULT_FOCUS_ATTRIBUTE)
    const preferred = candidates.find(el => container.contains(el) && (!selector || el.matches(selector) || el.closest(selector) !== null))
    if (preferred) return preferred
  }
  return null
}

function getDefaultElement(scope: HTMLElement, candidates: HTMLElement[]): HTMLElement | null {
  return getExplicitDefaultElement(scope, candidates) ?? getReadingOrder(candidates)[0] ?? null
}

function focusElement(el: HTMLElement, inOverlay = false) {
  const isFixed = !inOverlay && createFixedContainerCheck()(el)
  el.focus({ preventScroll: true, focusVisible: true } as FocusOptions)
  // center scrolling page flow items so fixed top/bottom controls (e.g. Back button) do not overlap them
  el.scrollIntoView({
    block: inOverlay || isFixed ? 'nearest' : 'center',
    inline: 'nearest',
    behavior: 'smooth',
  })
}

// Quasar components that handle Enter themselves (on keyup), a synthetic click would activate them twice
const HANDLES_ENTER_ITSELF_SELECTOR = '.q-item, .q-chip, [role="option"]'

// elements that trigger a click on Enter by themselves (natively, QBtn renders a <button> or <a>, or by their Quasar component)
function handlesEnterItself(el: HTMLElement): boolean {
  if (el instanceof HTMLButtonElement || (el instanceof HTMLAnchorElement && el.hasAttribute('href')) || el instanceof HTMLInputElement) return true
  return el.matches(HANDLES_ENTER_ITSELF_SELECTOR)
}

// pending wait for a lazy item to render, cancelled by the next key press so a late render does not steal focus
let lazyFocusTimerId: number | undefined
let pendingPlaceholder: HTMLElement | null = null

function cancelFocusWhenRendered() {
  window.clearTimeout(lazyFocusTimerId)
  lazyFocusTimerId = undefined
  pendingPlaceholder = null
}

// wait until the lazy placeholder rendered its content, then focus the first element in it
function focusWhenRendered(placeholder: HTMLElement, inOverlay: boolean) {
  pendingPlaceholder = placeholder
  const start = performance.now()

  const tryFocus = () => {
    const rendered = getNavigableElements(placeholder)[0]
    if (rendered) {
      lazyFocusTimerId = undefined
      pendingPlaceholder = null
      focusElement(rendered, inOverlay)
    } else if (placeholder.isConnected && performance.now() - start < LAZY_RENDER_TIMEOUT_MS) {
      lazyFocusTimerId = window.setTimeout(tryFocus, LAZY_RENDER_POLL_INTERVAL_MS)
    } else {
      lazyFocusTimerId = undefined
      pendingPlaceholder = null
    }
  }

  lazyFocusTimerId = window.setTimeout(tryFocus, LAZY_RENDER_POLL_INTERVAL_MS)
}

function revealAndFocusPlaceholder(placeholder: HTMLElement, inOverlay: boolean) {
  placeholder.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' })
  focusWhenRendered(placeholder, inOverlay)
}

// register once globally (in GlobalKeyboardNavigation.vue), controlled by the active route's mode
export function useKeyboardNavigation(getMode: WatchSource<KeyboardNavigationMode | null>) {
  const configurationStore = useConfigurationStore()

  const currentMode = (): KeyboardNavigationMode | null => (typeof getMode === 'function' ? getMode() : getMode.value)
  const isEnabled = () => currentMode() !== null && configurationStore.configuration.uisettings?.keyboard_navigation_enabled === true

  // keys assigned to keyboard triggers (take a photo, print, ...) take precedence over navigation
  const isKeyUsedByTrigger = (key: string): boolean => {
    // triggers are only listened to in the main layout, elsewhere (standalone) all keys are free for navigation
    if (currentMode() !== 'main') return false

    const triggers = configurationStore.configuration.triggers
    if (!triggers?.keyboard_input_enabled) return false

    // match MainLayout's keyUpHandler: only an enabled, unambiguous binding targeting a valid action fires
    const bindings = (triggers.keyboard ?? []).filter(binding => binding.enabled && binding.keycode === key)
    return bindings.length === 1 && bindings[0] !== undefined && Boolean(configurationStore.actionTargets.get(bindings[0].action_id))
  }

  const shallHandle = (e: KeyboardEvent): boolean => {
    if (!isEnabled()) return false
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return false
    if (isKeyUsedByTrigger(e.key)) return false

    const target = e.target as HTMLElement | null
    if (target && isEditableElement(target) && !editableAllowsNavigation(target, e.key)) return false

    return true
  }

  // auto-focus the default element of newly opened dialogs/menus when navigating by keyboard
  let dialogAutoFocusTimerId: number | undefined
  const autoFocusedOverlays = new WeakSet<HTMLElement>()

  const cancelDialogAutoFocus = () => {
    window.clearTimeout(dialogAutoFocusTimerId)
    dialogAutoFocusTimerId = undefined
  }

  const scheduleDialogAutoFocus = (overlay: HTMLElement) => {
    if (autoFocusedOverlays.has(overlay)) return
    autoFocusedOverlays.add(overlay)
    cancelDialogAutoFocus()

    dialogAutoFocusTimerId = window.setTimeout(() => {
      dialogAutoFocusTimerId = undefined
      if (!isEnabled() || !isKeyboardNavigationActive() || !overlay.isConnected) return

      const scope = getNavigationScope()
      if (!scope.isOverlay || scope.element !== overlay) return

      const candidates = getNavigableElements(overlay)
      const active = document.activeElement instanceof HTMLElement ? document.activeElement : null
      const explicitDefault = getExplicitDefaultElement(overlay, candidates)
      if (explicitDefault) {
        if (active !== explicitDefault) focusElement(explicitDefault, true)
        return
      }
      if (active && candidates.includes(active)) return

      const defaultElement = getReadingOrder(candidates)[0] ?? null
      if (defaultElement) focusElement(defaultElement, true)
    }, DIALOG_AUTOFOCUS_DELAY_MS)
  }

  // Remember the last focused element per scope so if a button becomes disabled after activation (e.g. a +/- stepper
  // reaching its limit) and the browser automatically blurs it to <body>, arrow keys still step from its position.
  let lastFocused: { element: HTMLElement; scope: HTMLElement; lazyItem: HTMLElement | null } | null = null

  const focusInHandler = (e: FocusEvent) => {
    if (!isEnabled()) return
    const target = e.target
    if (!(target instanceof HTMLElement)) return
    const scope = getNavigationScope()
    if (scope.element.contains(target)) {
      lastFocused = { element: target, scope: scope.element, lazyItem: target.closest<HTMLElement>('.q-intersection') }
    }
  }

  const runOverride = (key: string): boolean => {
    const override = overrideStack[overrideStack.length - 1]
    if (!override) return false

    const handler =
      key === 'ArrowLeft'
        ? override.onLeft
        : key === 'ArrowRight'
          ? override.onRight
          : key === 'ArrowUp'
            ? override.onUp
            : key === 'ArrowDown'
              ? override.onDown
              : key === 'Enter'
                ? override.onEnter
                : undefined

    if (!handler) return false
    handler()
    return true
  }

  const keyDownHandler = (e: KeyboardEvent) => {
    if (!shallHandle(e)) return

    const direction = ARROW_KEY_DIRECTIONS[e.key]
    if (!direction && e.key !== 'Enter') return

    setKeyboardNavigationActive(true)
    cancelDialogAutoFocus()

    const scope = getNavigationScope()

    // page-level overrides only apply when no dialog/menu overlay is open
    if (!scope.isOverlay && runOverride(e.key)) {
      e.preventDefault()
      cancelFocusWhenRendered()
      return
    }

    const candidates = getNavigableElements(scope.element)
    const active = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const activeIsCandidate = active !== null && candidates.includes(active)

    // if a previous lazy navigation is still awaiting render, advance from that placeholder so rapid presses don't stall
    const pendingOrigin =
      pendingPlaceholder && pendingPlaceholder.isConnected && scope.element.contains(pendingPlaceholder) ? pendingPlaceholder : null
    cancelFocusWhenRendered()

    if (e.key === 'Enter') {
      if (activeIsCandidate) {
        if (!handlesEnterItself(active)) {
          e.preventDefault()
          active.click()
        }
        // buttons, links, form inputs and some Quasar components handle Enter themselves
        return
      }

      // nothing (or something outside the current scope) focused: select the default element first
      const defaultElement = getDefaultElement(scope.element, candidates)
      if (defaultElement) {
        e.preventDefault()
        focusElement(defaultElement, scope.isOverlay)
      }
      return
    }

    // arrow keys
    e.preventDefault()

    // If focus was on an element inside the current scope that just became disabled (e.g. a +/- stepper reaching
    // its limit — browsers automatically blur disabled elements to <body>), keep it as the spatial anchor instead of
    // jumping back to the scope's default element.
    const disabledCandidate =
      !activeIsCandidate && active !== null && scope.element.contains(active) && isDisabledElement(active)
        ? active
        : !activeIsCandidate &&
            lastFocused !== null &&
            lastFocused.scope === scope.element &&
            lastFocused.element.isConnected &&
            scope.element.contains(lastFocused.element) &&
            isDisabledElement(lastFocused.element)
          ? lastFocused.element
          : null
    const disabledAnchor = disabledCandidate
    // The gallery unmounts items scrolled far out of view, which drops the focus to <body>. Continue from the item's place.
    const removedItem =
      active === document.body && lastFocused?.scope === scope.element && !lastFocused.element.isConnected && lastFocused.lazyItem?.isConnected
        ? lastFocused.lazyItem
        : null
    const removedAnchor = removedItem && (getNavigableElements(removedItem)[0] ?? removedItem)
    const origin = pendingOrigin ?? (activeIsCandidate ? active : (disabledAnchor ?? removedAnchor))

    if (!origin) {
      const defaultElement = getDefaultElement(scope.element, candidates)
      if (defaultElement) focusElement(defaultElement, scope.isOverlay)
      return
    }

    const placeholders = getLazyPlaceholders(scope.element)

    if (direction === 'left' || direction === 'right') {
      // not yet rendered lazy items take part in the order, so no item is skipped
      const items = disabledAnchor ? [...candidates, ...placeholders, disabledAnchor] : [...candidates, ...placeholders]
      const order = getReadingOrder(items)
      if (order.length <= (disabledAnchor ? 1 : 0)) return

      const index = order.indexOf(origin)
      if (index === -1) return

      // continue with the next/previous element, wrap around at the end/start of the page
      const step = direction === 'right' ? 1 : -1
      let target = order[(index + step + order.length) % order.length]
      if (target === disabledAnchor) {
        target = order[(index + step * 2 + order.length) % order.length]
      }

      if (target && target !== disabledAnchor) {
        if (placeholders.includes(target)) {
          revealAndFocusPlaceholder(target, scope.isOverlay)
        } else {
          focusElement(target, scope.isOverlay)
        }
      }
      return
    }

    // up/down spatial navigation (also includes lazy placeholders so ArrowDown reaches unrendered gallery rows)
    const next = findNextElement(origin, [...candidates, ...placeholders], direction)
    if (next) {
      if (placeholders.includes(next)) {
        revealAndFocusPlaceholder(next, scope.isOverlay)
      } else {
        focusElement(next, scope.isOverlay)
      }
    } else if (!scope.isOverlay && canScrollFurther(direction)) {
      scrollPage(direction)
    }
  }

  // touch or mouse input: hide the keyboard focus highlight until the keyboard is used again
  const pointerDownHandler = () => {
    cancelDialogAutoFocus()
    setKeyboardNavigationActive(false)
  }

  let overlayObserver: MutationObserver | undefined

  watch(
    () => isEnabled(),
    enabled => {
      if (!enabled) {
        lastFocused = null
        cancelFocusWhenRendered()
        cancelDialogAutoFocus()
        setKeyboardNavigationActive(false)
      }
    }
  )

  onMounted(() => {
    window.addEventListener('keydown', keyDownHandler)
    window.addEventListener('focusin', focusInHandler, { capture: true, passive: true })
    window.addEventListener('pointerdown', pointerDownHandler, { capture: true, passive: true })

    overlayObserver = new MutationObserver(mutations => {
      if (!isEnabled() || !isKeyboardNavigationActive()) return

      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (!(node instanceof HTMLElement)) continue
          const overlay = node.matches(OVERLAY_SELECTOR) ? node : node.querySelector<HTMLElement>(OVERLAY_SELECTOR)
          if (overlay) scheduleDialogAutoFocus(overlay)
        }
      }
    })
    overlayObserver.observe(document.body, { childList: true })
  })

  onBeforeUnmount(() => {
    window.removeEventListener('keydown', keyDownHandler)
    window.removeEventListener('focusin', focusInHandler, { capture: true })
    window.removeEventListener('pointerdown', pointerDownHandler, { capture: true })
    overlayObserver?.disconnect()
    lastFocused = null
    cancelFocusWhenRendered()
    cancelDialogAutoFocus()
    setKeyboardNavigationActive(false)
  })
}
