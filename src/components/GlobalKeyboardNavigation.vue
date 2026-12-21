<template>
  <div v-if="false" />
</template>

<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import { isKeyboardNavigationActive, useKeyboardNavigation, type KeyboardNavigationMode } from '@/util/keyboardNavigation'

/**
 * App-wide kiosk keyboard navigation (arrow keys + Enter).
 * Mounted once in App.vue and activated automatically on routes declaring `meta.keyboardNavigation`.
 * Co-locates all keyboard-navigation focus styles so layouts, pages and global CSS stay decoupled.
 */
const route = useRoute()

const mode = computed<KeyboardNavigationMode | null>(() => {
  for (const record of route.matched) {
    const nav = record.meta.keyboardNavigation as KeyboardNavigationMode | undefined
    if (nav) return nav
  }
  return null
})

useKeyboardNavigation(mode)

// Clear stale focus from persistent layout controls (e.g. ReturnButton) when navigating to a new route
// so the destination page starts from its own default focus target.
watch(
  () => route.path,
  () => {
    if (mode.value !== null && isKeyboardNavigationActive() && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur()
    }
  }
)
</script>

<style lang="scss">
// Clearly visible highlight of the focused interactive element while keyboard navigation is active.
// The body class is added on keyboard navigation and removed on pointerdown, so touch/mouse users never see it.
// Uses :focus:not([tabindex="-1"]) instead of :focus-visible so programmatic focus (e.g. after closing a dialog
// or rendering a lazy gallery item) always keeps its highlight while non-interactive containers stay clean.
body.keyboard-navigation-active :focus:not([tabindex='-1']) {
  outline: 4px solid #fff !important;
  outline-offset: 3px;
  box-shadow:
    0 0 0 3px #000,
    0 0 0 13px rgba(0, 0, 0, 0.6) !important;
}

// Gallery thumbnails are tightly packed, so draw the keyboard focus highlight as an inset overlay on top of the card.
#gallery-page .preview-item a {
  display: block;
  position: relative;
  border-radius: 4px;
}

body.keyboard-navigation-active #gallery-page .preview-item a:focus {
  outline: none !important;
  box-shadow: none !important;

  &::after {
    content: '';
    position: absolute;
    inset: 4px;
    z-index: 1;
    pointer-events: none;
    border: 6px solid #fff;
    border-radius: 4px;
    box-shadow:
      0 0 0 4px #000,
      inset 0 0 0 4px #000;
  }
}

// Ensure small carousel prev/next arrows stand out clearly against light and dark photos.
body.keyboard-navigation-active .q-carousel__arrow .q-btn:focus {
  background: rgba(0, 0, 0, 0.55);
}
</style>
