<template>
  <q-page id="slideshow-page" class="row justify-center items-center flex flex-center absolute-full">
    <div v-if="mediacollectionStore.collection_number_of_items > 0" class="full-height full-width">
      <MediaItemPreviewViewer :item="currentMediaitem" hide-sound-button />
    </div>
    <div v-else class="full-height"><ItemNotAvailableError /></div>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useMediacollectionStore } from '@/stores/mediacollection-store'
import { default as MediaItemPreviewViewer } from '@/components/MediaItemPreviewViewer.vue'
import ItemNotAvailableError from '@/components/ItemNotAvailableError.vue'
import { useKeyboardNavigationOverride } from '@/util/keyboardNavigation'

const route = useRoute()
const router = useRouter()
const mediacollectionStore = useMediacollectionStore()
const nextMediaitemTimeout = 5_000
const currentMediaitemId = ref<string | null>(mediacollectionStore.collection[0]?.id ?? null)

// falls back to the first item if the current one was removed meanwhile
const currentMediaitem = computed(
  () =>
    (currentMediaitemId.value !== null ? mediacollectionStore.getMediaitemById(currentMediaitemId.value) : undefined) ??
    mediacollectionStore.collection[0]
)

// ids of shown items, so the user can go back to previous images by keyboard.
// ids (not indexes) so the history stays valid if items are added or removed meanwhile.
const maxHistoryLength = 50
const history: string[] = currentMediaitemId.value !== null ? [currentMediaitemId.value] : []
let historyPosition = history.length - 1

let intervalTimerId: number

function startTimer() {
  intervalTimerId = window.setInterval(loadNextImage, nextMediaitemTimeout)
}
function restartTimer() {
  clearInterval(intervalTimerId)
  startTimer()
}
function isInCollection(id: string): boolean {
  return mediacollectionStore.getMediaitemById(id) !== undefined
}
// drop items from the history that were removed from the collection meanwhile
function pruneHistory() {
  for (let i = history.length - 1; i >= 0; i--) {
    const id = history[i]
    if (id !== undefined && isInCollection(id)) continue
    history.splice(i, 1)
    if (i <= historyPosition) historyPosition--
  }
  // the first entry itself was removed: continue at the new first entry (or -1 if the history is empty now)
  if (historyPosition < 0 && history.length > 0) historyPosition = 0
}
function showHistoryPosition() {
  currentMediaitemId.value = history[historyPosition] ?? null
}
function loadNextImage() {
  pruneHistory()

  if (historyPosition < history.length - 1) {
    // user went back before, so replay the history first
    historyPosition++
  } else {
    const collection = mediacollectionStore.collection
    if (collection.length === 0) return

    // avoid picking the currently displayed image twice in a row when other items exist
    const currentId = currentMediaitem.value?.id
    const candidates = collection.length > 1 && currentId ? collection.filter(item => item.id !== currentId) : collection
    const randomItem = candidates[Math.floor(Math.random() * candidates.length)]
    if (!randomItem) return

    history.push(randomItem.id)
    if (history.length > maxHistoryLength) history.shift()
    historyPosition = history.length - 1
  }
  showHistoryPosition()
}
function loadPreviousImage() {
  pruneHistory()

  if (historyPosition <= 0) return
  historyPosition--
  showHistoryPosition()
}

function blurActiveElement() {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
}

// subpage slideshows (e.g. /standby/slideshow/random) can exit back via Enter; standalone slideshow stays put
const canLeave = route.matched.length > 1 && route.matched[0].path !== route.matched[1].path

useKeyboardNavigationOverride({
  onLeft: () => {
    blurActiveElement()
    loadPreviousImage()
    restartTimer()
  },
  onRight: () => {
    blurActiveElement()
    loadNextImage()
    restartTimer()
  },
  onEnter: canLeave ? () => router.back() : undefined,
})

onMounted(() => {
  startTimer()
})

onBeforeUnmount(() => {
  clearInterval(intervalTimerId)
})
</script>
