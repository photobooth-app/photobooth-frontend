<template>
  <div class="canvas-stack">
    <canvas id="canvas-stream" v-show="!stalled || (holdLastFrame && frameRendered)"></canvas>
    <!-- canvas kept on dom because it's not expensive and keeps the stream worker simple as we just don't process the data -->
    <canvas id="canvas-blurred" v-show="enableBlurredBackgroundStream"></canvas>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, watch, watchEffect, ref, computed } from 'vue'
import { useWebSocket, useDocumentVisibility, useDebounceFn } from '@vueuse/core'
import type { UiFrameOverlay } from '@/dto/generated'
import type { Size2D } from '@/util/streamRenderer.ts'

function useStallDetector(ms: number) {
  const fn = useDebounceFn(() => {}, ms)
  const stalled = computed(() => !fn.isPending.value)
  return { stalled, markFrameReceived: fn }
}

const props = defineProps<{
  enableMirrorEffectStream?: boolean
  enableBlurredBackgroundStream?: boolean
  blurredbackgroundHighFramerate?: boolean
  frameOverlay: UiFrameOverlay | null
  fixedSize: Size2D | null
  holdLastFrame?: boolean // keep showing the last frame although no new ones arrive
}>()

// fixes https://github.com/photobooth-app/photobooth-app/issues/613, relative ws URLs seem to be an addition in 2024,
// so we generate the absolute URL to connect to
const websocketStreamUrl = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/aquisition/stream`

const visibility = useDocumentVisibility()
const streamRenderer = new Worker(new URL('@/util/streamRenderer.ts', import.meta.url), { type: 'module' })
const streamRendererImageDecoderMode = typeof ImageDecoder !== 'undefined'
const { stalled, markFrameReceived } = useStallDetector(2000)
const frameRendered = ref(false) // an empty canvas is never held

watchEffect(() => {
  if (props.frameOverlay && props.frameOverlay.image) {
    const overlayAbsUrl = new URL(props.frameOverlay.image, document.baseURI).href
    streamRenderer.postMessage({ type: 'overlay', url: overlayAbsUrl, mirror_effect: props.frameOverlay.mirror_effect })
  } else if (props.fixedSize) {
    streamRenderer.postMessage({ type: 'fixedSize', fixedSize: props.fixedSize })
  } else {
    streamRenderer.postMessage({ type: 'resetMode' })
  }
})

// the server waits for a ready after each frame, a frame not processed needs to be acknowledged later
let frameSkippedWhileHidden = false

const {
  status: webSocketStreamStatus,
  open: openWebSocketStream,
  close: closeWebSocketStream,
  ws: wsRef,
} = useWebSocket(websocketStreamUrl, {
  immediate: false,
  // autoClose: true,
  autoReconnect: {
    retries: -1,
    delay: 1000,
  },
  onConnected(ws) {
    if (streamRendererImageDecoderMode) ws.binaryType = 'arraybuffer' // arraybuffer is transferrable to the worker, blob (default) not
    else ws.binaryType = 'blob' // blob is not transferrable to worker but we use it as it avoid recreation in the worker

    console.log(
      'stream connected via websocket, set binaryType to',
      ws.binaryType,
      'streamRendererImageDecoderMode is ',
      streamRendererImageDecoderMode,
      '(only modern browser and secure contexts)'
    )

    // no ready here, the server sends the first frame right after connect
    frameSkippedWhileHidden = false
  },
  onDisconnected() {
    console.log('stream disconnected from websocket')
  },

  async onMessage(ws, event) {
    // mark stream as not stalled once a frame is received.
    // there is a timer marking it as stalled after 1 sec to show it in the ui
    markFrameReceived()

    if (document.hidden) {
      console.log('The document was hidden while receiving a frame. The frame is not processed to save cpu.')
      // if paused, the app needs to ensure sending a ready via websocket, to resume streaming.
      // this means, postMessage does not trigger the onMessage to receive the ready flag back -> see visibilitychange
      frameSkippedWhileHidden = true
      return
    }

    if (ws.binaryType == 'arraybuffer') {
      // the ImageDecoder consumes arraybuffer which would be transferable
      streamRenderer.postMessage({ type: 'frame', payload: event.data }, [event.data])
    } else {
      // the fallback is blob, which cannot be transferred only copied.
      streamRenderer.postMessage({ type: 'frame', payload: event.data })
    }
  },
})

// handle worker messages
streamRenderer.onmessage = ev => {
  const msg = ev.data
  if (msg?.type === 'frame-finished') {
    // worker finished rendering the last frame
    frameRendered.value = true
    if (webSocketStreamStatus.value == 'OPEN') {
      wsRef.value?.send('ready')
    }

    return
  }
  // other worker messages like stats or errors
  console.log(ev.data)
}
watch(visibility, currentVisibility => {
  if (currentVisibility === 'hidden') {
    console.log('The document is now hidden!')
  } else {
    console.log('The document is visible again.')
    if (frameSkippedWhileHidden && webSocketStreamStatus.value == 'OPEN') {
      frameSkippedWhileHidden = false
      wsRef.value?.send('ready') // resume streaming
    }
  }
})

onMounted(() => {
  console.log('preview stream mounted!')

  const canvasStream = (document.getElementById('canvas-stream') as HTMLCanvasElement).transferControlToOffscreen()
  const canvasBlurred = (document.getElementById('canvas-blurred') as HTMLCanvasElement).transferControlToOffscreen()

  streamRenderer.postMessage(
    {
      type: 'init',
      enableBlurredBackgroundStream: props.enableBlurredBackgroundStream,
      enableMirrorEffectStream: props.enableMirrorEffectStream,
      blurredbackgroundHighFramerate: props.blurredbackgroundHighFramerate,
      canvases: { stream: canvasStream, blurred: canvasBlurred },
      streamRendererImageDecoderMode: streamRendererImageDecoderMode,
    },
    [canvasStream, canvasBlurred]
  )

  openWebSocketStream()
})

onUnmounted(() => {
  closeWebSocketStream()
  streamRenderer.terminate()

  console.log('preview stream unmounted!')
})
</script>

<style lang="scss">
.canvas-stack {
  position: fixed;
  height: 100%;
  width: 100%;

  /* Prevent interaction */
  pointer-events: none;
  user-select: none;

  display: grid; // Create a sizing context
  place-items: center;

  > canvas {
    grid-area: 1 / 1; // overlap in same cell
    overflow: hidden; // this tells the browser to resize the canvas if exceeding in height (it doesn't clip)
    width: 100%;
    height: 100%;

    &#canvas-blurred {
      z-index: 1;
      object-fit: cover;

      filter: blur(6px) brightness(0.5);

      width: 105%;
      height: 105%;
    }

    &#canvas-stream {
      z-index: 2;
      object-fit: contain;
    }
  }
}
</style>
