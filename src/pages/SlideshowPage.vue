<template>
  <q-page id="slideshow-page" class="row justify-center items-center flex flex-center absolute-full">
    <div v-if="mediacollectionStore.collection_number_of_items > 0" class="full-height full-width">
      <MediaItemPreviewViewer :item="currentMediaitem" />
    </div>
    <div v-else class="full-height"><ItemNotAvailableError /></div>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref } from 'vue'
import { useMediacollectionStore } from '@/stores/mediacollection-store'
import { default as MediaItemPreviewViewer } from '@/components/MediaItemPreviewViewer.vue'
import ItemNotAvailableError from '@/components/ItemNotAvailableError.vue'
import { getNavigationScope, setKeyboardNavigationActive, useKeyboardNavigationEnabled } from '@/util/keyboardNavigation'

const mediacollectionStore = useMediacollectionStore()
const { shallHandle } = useKeyboardNavigationEnabled()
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

// functions
function handleTimeout() {
  loadNextImage()
  restartTimer()
}

function startTimer() {
  intervalTimerId = window.setInterval(handleTimeout, nextMediaitemTimeout)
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
    const randomItem = collection[Math.floor(Math.random() * collection.length)]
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

// left/right switch images manually, enter leaves the slideshow (if there is a back button, not in standalone mode).
// other keys are handled by the global keyboard navigation
const keyDownHandler = (e: KeyboardEvent) => {
  if (!shallHandle(e)) return

  // a dialog or menu is open (e.g. the connection lost overlay): the keys belong to it, leave them to the global navigation
  if (getNavigationScope().id !== 'q-app') return

  if (e.key === 'Enter') {
    const backButton = document.getElementById('layout-button-back')
    if (backButton) {
      e.preventDefault()
      setKeyboardNavigationActive(true)
      backButton.click()
    }
    return
  }

  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return

  e.preventDefault()
  setKeyboardNavigationActive(true)
  if (e.key === 'ArrowLeft') loadPreviousImage()
  else loadNextImage()
  restartTimer()
}

onMounted(() => {
  startTimer()
  document.addEventListener('keydown', keyDownHandler)
})

onBeforeUnmount(() => {
  clearInterval(intervalTimerId)
  document.removeEventListener('keydown', keyDownHandler)
})
</script>
