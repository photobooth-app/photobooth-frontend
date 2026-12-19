// Keyboard navigation for the kiosk/standalone UI (not used on admin pages).
//
// The UI is fully usable with only the left/right arrow keys and enter (e.g. a photobooth box with three buttons):
// - Left/right step to the previous/next element in reading order (row by row, top to bottom),
//   continuing in the next row at the end of a row and wrapping around at the end of the page.
// - Up/down (optional, if the keyboard has them) move to the nearest element above/below.
// - Enter activates the focused element (or focuses a sensible default if nothing is focused yet).
//
// Pages can handle keys themselves (e.g. the slideshow uses left/right to switch images) by
// listening on `document` and calling `event.preventDefault()`: listeners on `document` run
// before the global listener registered on `window`, which ignores already handled events.

import { inject, onBeforeUnmount, onMounted, provide, type InjectionKey } from 'vue'
import { useConfigurationStore } from '@/stores/configuration-store'

export type NavigationDirection = 'up' | 'down' | 'left' | 'right'

export const ARROW_KEY_DIRECTIONS: Record<string, NavigationDirection> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
}

// css class on <body> after a key was handled by the keyboard navigation, removed again on touch/mouse input.
// used to style the focus highlight, so touch users do not get it (browsers always apply :focus-visible to text inputs).
const BODY_CLASS = 'keyboard-navigation-active'

export function setKeyboardNavigationActive(active: boolean) {
  document.body.classList.toggle(BODY_CLASS, active)
}

// provided by the layouts that register the keyboard navigation (main and standalone layout)
export interface KeyboardNavigationContext {
  // whether keyboard triggers (take a photo, print, ...) are listened to in this layout (only in the main layout)
  triggersActive: boolean
}

const KEYBOARD_NAVIGATION_CONTEXT: InjectionKey<KeyboardNavigationContext> = Symbol('keyboard-navigation-context')

// Mark a container with this attribute to have its first element focused if nothing is focused yet.
// Optionally the attribute's value is a css selector to choose a specific element within the container.
// If several containers are marked, the first one in document order that contains an element wins.
export const DEFAULT_FOCUS_ATTRIBUTE = 'data-keyboard-navigation-default'

const FOCUSABLE_SELECTOR = 'a[href], button, input, select, textarea, [tabindex]'

// topmost overlays (dialogs, menus) are rendered as portals at the end of <body>, the last one wins.
const OVERLAY_SELECTOR = '.q-dialog .q-dialog__inner, .q-menu'

// lazy loaded content needs some time to render after scrolling programmatically: check every interval until rendered or timeout.
const LAZY_RENDER_POLL_INTERVAL_MS = 50
const LAZY_RENDER_TIMEOUT_MS = 2_000

const NON_TEXT_INPUT_TYPES = ['button', 'checkbox', 'radio', 'submit', 'reset', 'range', 'color', 'file', 'image']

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

  const start = el.selectionStart
  const end = el.selectionEnd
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

function createNavigableCheck(): (el: HTMLElement) => boolean {
  const isVisible = createVisibilityCheck()

  return (el: HTMLElement) => {
    if (el.tabIndex < 0) return false
    if (el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true') return false
    if (el.closest('[aria-hidden="true"], [inert]')) return false
    return isVisible(el)
  }
}

export function getNavigationScope(): HTMLElement {
  const overlays = document.querySelectorAll<HTMLElement>(OVERLAY_SELECTOR)
  const topmostOverlay = overlays.length > 0 ? overlays[overlays.length - 1] : undefined

  return topmostOverlay ?? document.getElementById('q-app') ?? document.body
}

export function getNavigableElements(scope: HTMLElement = getNavigationScope()): HTMLElement[] {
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

    // element belongs to the current row if it's vertical center lies within the row's first element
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

export function findNextElement(current: HTMLElement, candidates: HTMLElement[], direction: NavigationDirection): HTMLElement | null {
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

// ---------- focus handling

function getDefaultElement(scope: HTMLElement, candidates: HTMLElement[]): HTMLElement | null {
  for (const container of scope.querySelectorAll<HTMLElement>(`[${DEFAULT_FOCUS_ATTRIBUTE}]`)) {
    const selector = container.getAttribute(DEFAULT_FOCUS_ATTRIBUTE)
    const preferred = candidates.find(el => container.contains(el) && (!selector || el.matches(selector) || el.closest(selector) !== null))
    if (preferred) return preferred
  }

  return getReadingOrder(candidates)[0] ?? null
}

function focusElement(el: HTMLElement) {
  // focusVisible ensures the highlight is shown even if the browser heuristic would not show it
  el.focus({ preventScroll: true, focusVisible: true } as FocusOptions)
  el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' })
}

// Quasar components that handle Enter themselves (on keyup), a synthetic click would activate them twice
const HANDLES_ENTER_ITSELF_SELECTOR = '.q-item, .q-chip, [role="option"]'

// elements that trigger a click on Enter by themselves (natively, QBtn renders a <button> or <a>, or by their Quasar component)
function handlesEnterItself(el: HTMLElement): boolean {
  if (el instanceof HTMLButtonElement || (el instanceof HTMLAnchorElement && el.hasAttribute('href')) || el instanceof HTMLInputElement) return true
  return el.matches(HANDLES_ENTER_ITSELF_SELECTOR)
}

// pending wait for a lazy item to render, cancelled by the next key press so a late render does not steal the focus
let lazyFocusTimerId: number | undefined

function cancelFocusWhenRendered() {
  window.clearTimeout(lazyFocusTimerId)
  lazyFocusTimerId = undefined
}

// wait until the lazy placeholder rendered its content, then focus the first element in it
function focusWhenRendered(placeholder: HTMLElement) {
  const start = performance.now()

  const tryFocus = () => {
    const rendered = getNavigableElements(placeholder)[0]
    if (rendered) {
      lazyFocusTimerId = undefined
      focusElement(rendered)
    } else if (placeholder.isConnected && performance.now() - start < LAZY_RENDER_TIMEOUT_MS) {
      lazyFocusTimerId = window.setTimeout(tryFocus, LAZY_RENDER_POLL_INTERVAL_MS)
    } else {
      lazyFocusTimerId = undefined
    }
  }

  lazyFocusTimerId = window.setTimeout(tryFocus, LAZY_RENDER_POLL_INTERVAL_MS)
}

// Returns the context of the layout registering the keyboard navigation, or null if not within such a layout (e.g. admin).
export function useKeyboardNavigationContext(): KeyboardNavigationContext | null {
  return inject(KEYBOARD_NAVIGATION_CONTEXT, null)
}

// `context` is only passed by the layout itself (it cannot inject what it provides), pages get it injected.
export function useKeyboardNavigationEnabled(context: KeyboardNavigationContext | null = useKeyboardNavigationContext()) {
  const configurationStore = useConfigurationStore()

  const isEnabled = () => configurationStore.configuration.hardwareinputoutput?.keyboard_navigation_enabled === true

  // keys assigned to keyboard triggers (take a photo, print, ...) take precedence over navigation
  const isKeyUsedByTrigger = (key: string): boolean => {
    // triggers are only listened to in the main layout, elsewhere (standalone) the keys are free for navigation
    if (!context?.triggersActive) return false

    const config = configurationStore.configuration
    if (!config.hardwareinputoutput?.keyboard_input_enabled) return false

    const actionTriggers = Object.values(config.actions).flatMap(actions => actions.map(action => action.trigger))
    const shareTriggers = config.share.actions.map(action => action.trigger)

    return [...actionTriggers, ...shareTriggers].some(trigger => trigger.keyboard_trigger.keycode === key)
  }

  // common checks whether a key event shall be handled for navigation
  const shallHandle = (e: KeyboardEvent): boolean => {
    if (!isEnabled()) return false
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return false
    if (isKeyUsedByTrigger(e.key)) return false

    const target = e.target as HTMLElement | null
    if (target && isEditableElement(target) && !editableAllowsNavigation(target, e.key)) return false

    return true
  }

  return { isEnabled, shallHandle }
}

// register in the layouts of the non-admin UI
export function useKeyboardNavigation(context: KeyboardNavigationContext) {
  provide(KEYBOARD_NAVIGATION_CONTEXT, context)
  const { shallHandle } = useKeyboardNavigationEnabled(context)

  const keyDownHandler = (e: KeyboardEvent) => {
    if (!shallHandle(e)) return

    const direction = ARROW_KEY_DIRECTIONS[e.key]
    if (!direction && e.key !== 'Enter') return

    setKeyboardNavigationActive(true)
    cancelFocusWhenRendered()

    const scope = getNavigationScope()
    const candidates = getNavigableElements(scope)
    const active = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const activeIsCandidate = active !== null && candidates.includes(active)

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
      const defaultElement = getDefaultElement(scope, candidates)
      if (defaultElement) {
        e.preventDefault()
        focusElement(defaultElement)
      }
      return
    }

    // arrow keys
    e.preventDefault()

    if (!activeIsCandidate) {
      const defaultElement = getDefaultElement(scope, candidates)
      if (defaultElement) focusElement(defaultElement)
      return
    }

    if (direction === 'left' || direction === 'right') {
      // not yet rendered lazy items take part in the order, so no item is skipped
      const placeholders = getLazyPlaceholders(scope)
      const order = getReadingOrder([...candidates, ...placeholders])
      const index = order.indexOf(active)
      // continue with the next/previous element, wrap around at the end/start of the page
      const target = order[(index + (direction === 'right' ? 1 : -1) + order.length) % order.length]

      if (target && placeholders.includes(target)) {
        // reveal the item so it gets rendered, then select it
        target.scrollIntoView({ block: 'nearest', behavior: 'instant' })
        focusWhenRendered(target)
      } else if (target) {
        focusElement(target)
      }
      return
    }

    const next = findNextElement(active, candidates, direction)
    if (next) {
      focusElement(next)
    } else if (canScrollFurther(direction)) {
      scrollPage(direction)
    }
  }

  // touch or mouse input: hide the keyboard focus highlight until the keyboard is used again
  const pointerDownHandler = () => setKeyboardNavigationActive(false)

  onMounted(() => {
    window.addEventListener('keydown', keyDownHandler)
    window.addEventListener('pointerdown', pointerDownHandler, { capture: true, passive: true })
  })

  onBeforeUnmount(() => {
    window.removeEventListener('keydown', keyDownHandler)
    window.removeEventListener('pointerdown', pointerDownHandler, { capture: true })
    cancelFocusWhenRendered()
    setKeyboardNavigationActive(false)
  })
}
