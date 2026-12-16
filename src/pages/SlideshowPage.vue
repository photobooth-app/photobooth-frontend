<template>
  <q-page id="slideshow-page" class="row justify-center items-center flex flex-center absolute-full">
    <div v-if="mediacollectionStore.collection_number_of_items > 0" class="full-height full-width">
      <MediaItemPreviewViewer :item="mediacollectionStore.collection[currentMediaitemIndex]" />
    </div>
    <div v-else class="full-height"><ItemNotAvailableError /></div>
  </q-page>
</template>

<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from 'vue'
import { useMediacollectionStore } from '@/stores/mediacollection-store'
import { default as MediaItemPreviewViewer } from '@/components/MediaItemPreviewViewer.vue'
import ItemNotAvailableError from '@/components/ItemNotAvailableError.vue'
import { useKeyboardNavigationEnabled } from '@/util/keyboardNavigation'

const mediacollectionStore = useMediacollectionStore()
const { shallHandle } = useKeyboardNavigationEnabled()
const nextMediaitemTimeout = 5_000
const currentMediaitemIndex = ref(0)

// indexes of shown items, so the user can go back to previous images by keyboard
const maxHistoryLength = 50
const history: number[] = [currentMediaitemIndex.value]
let historyPosition = 0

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
function loadNextImage() {
  if (historyPosition < history.length - 1) {
    // user went back before, so replay the history first
    historyPosition++
  } else {
    history.push(Math.floor(Math.random() * mediacollectionStore.collection_number_of_items))
    if (history.length > maxHistoryLength) history.shift()
    historyPosition = history.length - 1
  }
  currentMediaitemIndex.value = history[historyPosition] ?? 0
}
function loadPreviousImage() {
  if (historyPosition <= 0) return
  historyPosition--
  currentMediaitemIndex.value = history[historyPosition] ?? 0
}

// left/right switch images manually, enter leaves the slideshow (if there is a back button, not in standalone mode).
// other keys are handled by the global keyboard navigation
const keyDownHandler = (e: KeyboardEvent) => {
  if (!shallHandle(e)) return

  if (e.key === 'Enter') {
    const backButton = document.getElementById('layout-button-back')
    if (backButton) {
      e.preventDefault()
      backButton.click()
    }
    return
  }

  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return

  e.preventDefault()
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
