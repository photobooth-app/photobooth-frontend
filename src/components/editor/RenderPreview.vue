<template>
  <q-btn dense flat icon="sym_o_preview" :disable="capturing" :aria-label="$t('Render preview')" @click="open = true">
    <q-tooltip>{{ $t('Render preview') }}</q-tooltip>
  </q-btn>
  <q-dialog v-model="open" maximized>
    <q-card flat square class="column no-wrap" @keydown.stop>
      <q-toolbar class="bg-green text-white">
        <q-toolbar-title class="text-subtitle1">{{ $t('Render preview') }}</q-toolbar-title>
        <template v-if="url">
          <span class="q-mr-sm">{{ dimensions }}</span>
          <q-btn flat dense no-caps :label="actualSize ? $t('Fit') : '100%'" @click="actualSize = !actualSize" />
        </template>
        <q-btn @click="open = false" dense flat icon="sym_o_close" :aria-label="$t('Close')" />
      </q-toolbar>
      <div class="col scroll relative-position">
        <img
          v-if="url"
          :src="url"
          :alt="$t('Render preview')"
          class="block"
          :class="{ 'full-width full-height': !actualSize }"
          style="object-fit: contain"
        />
        <div v-else class="absolute-center text-center">
          <div v-if="error" role="alert">{{ error }}</div>
          <q-spinner v-else size="lg" color="primary" />
        </div>
      </div>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { _fetch } from '@/util/fetch_api'
import { placeholderImage, writeLayout } from './layout'
import { useEditor } from './useEditor'

const { t } = useI18n()
const { single, config, draft, photo, capturing, width, height, loadedFrame } = useEditor()
const open = ref(false)
const actualSize = ref(false)
const url = ref('')
const dimensions = ref('')
const error = ref('')

async function placeholder(index: number): Promise<Blob> {
  // Rasterize the same numbered SVGs as the canvas. A frame determines the output size, not the capture size.
  const image = new Image()
  image.src = placeholderImage(index + 1)
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = single && !loadedFrame.value ? width.value : image.naturalWidth
  canvas.height = single && !loadedFrame.value ? height.value : image.naturalHeight
  const context = canvas.getContext('2d')!
  const scale = Math.max(canvas.width / image.width, canvas.height / image.height)
  const w = image.width * scale
  const h = image.height * scale
  context.drawImage(image, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h)
  return new Promise((resolve, reject) => canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('Invalid sample'))), 'image/jpeg', 0.98))
}

watch(open, (visible, _, cleanup) => {
  if (!visible) return
  const controller = new AbortController()
  const { signal } = controller
  cleanup(() => {
    controller.abort()
    if (url.value) URL.revokeObjectURL(url.value)
    url.value = ''
    error.value = ''
    actualSize.value = false
  })

  const form = new FormData()
  async function render() {
    try {
      form.set('draft', JSON.stringify(writeLayout(config, draft.value)))
      const count = single ? 1 : draft.value.merge_definition.filter(slot => !slot.predefined_image).length
      if (!count) {
        error.value = t('Add at least one camera capture without a predefined image.')
        return
      }
      if (photo.value) {
        const image = await fetch(photo.value.src, { signal })
        if (!image.ok) throw new Error(image.statusText)
        form.append('samples', await image.blob(), 'sample.jpg')
      } else {
        for (let i = 0; i < count; i++) {
          signal.throwIfAborted()
          form.append('samples', await placeholder(i), 'sample.jpg')
        }
      }
      const response = await _fetch('/api/admin/layout-preview/' + (single ? 'image' : 'collage'), { method: 'POST', body: form, signal })
      if (signal.aborted) return
      if (!response.ok) {
        const { detail } = await response.json()
        if (!signal.aborted) error.value = typeof detail === 'string' ? detail : t('Could not render preview.')
        return
      }
      const blob = await response.blob()
      if (signal.aborted) return
      const image = new Image()
      url.value = image.src = URL.createObjectURL(blob)
      await image.decode()
      if (!signal.aborted) dimensions.value = image.naturalWidth + ' × ' + image.naturalHeight
    } catch {
      if (signal.aborted) return
      if (url.value) URL.revokeObjectURL(url.value)
      url.value = ''
      error.value = t('Could not render preview.')
    }
  }
  void render()
})
</script>
