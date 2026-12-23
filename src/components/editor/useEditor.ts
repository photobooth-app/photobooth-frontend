import { computed, ref, watch, provide, inject, type InjectionKey } from 'vue'
import cloneDeep from 'lodash/cloneDeep'
import { useImage } from 'vue-konva'
import { useLocalStorage, useRefHistory } from '@vueuse/core'
import type { Schema } from '@/components/schema-form/schema'
import { useConfigurationStore } from '@/stores/configuration-store'
import { fullStillSize, layoutDefaults, readLayout, userfileUrl, type Processing } from './layout'
import { frameOpening } from './preview'
import { useCameraSample } from './useCameraSample'
import { useEditorSelection } from './useEditorSelection'

const editorKey: InjectionKey<ReturnType<typeof provideEditor>> = Symbol('action editor')
export function useEditor() {
  const editor = inject(editorKey)
  if (!editor) throw new Error('Missing layout editor')
  return editor
}

export function provideEditor(config: Processing, schema: Schema) {
  const single = !('merge_definition' in config)
  const processing = useConfigurationStore().configuration.mediaprocessing
  const fullStillLength = processing.full_still_length
  const resampling = 'full_resampling_method' in processing ? processing.full_resampling_method : undefined
  const draft = ref(cloneDeep(readLayout(config, fullStillLength)))
  const { undo, redo, canUndo, canRedo } = useRefHistory(draft, { deep: true, capacity: 60, clone: value => cloneDeep(value) })
  const zoom = ref(1)
  const pan = ref(false)
  const frameUrl = computed(() => (single && draft.value.canvas_img_front_enable ? (userfileUrl(draft.value.canvas_img_front_file) ?? '') : ''))
  const [frame, status] = useImage(frameUrl)
  const loadedFrame = computed(() => (frameUrl.value && status.value === 'loaded' ? frame.value : null))
  const opening = computed(() => (loadedFrame.value ? frameOpening(loadedFrame.value) : null))
  const samples = useCameraSample()
  const cameraSize = computed(() => {
    const photo = samples.photo.value
    return single && photo ? fullStillSize(photo.naturalWidth, photo.naturalHeight, fullStillLength) : null
  })
  // Keep the last capture dimensions when returning to placeholders, independently of layout undo.
  const placeholderSize = ref({ width: draft.value.canvas_width, height: draft.value.canvas_height })
  watch(cameraSize, size => {
    if (size) placeholderSize.value = { ...size }
  })
  const sizeSource = computed(() => {
    const frame = loadedFrame.value
    return frame ? { width: frame.naturalWidth, height: frame.naturalHeight } : cameraSize.value
  })
  function dimension(axis: 'width' | 'height') {
    const field = axis === 'width' ? 'canvas_width' : 'canvas_height'
    return computed({
      get: () => (single ? (sizeSource.value ?? placeholderSize.value)[axis] : draft.value[field]),
      set: (value: number) => {
        if (!single) draft.value[field] = value
        else if (!sizeSource.value) placeholderSize.value[axis] = Math.min(value, fullStillLength)
      },
    })
  }
  const width = dimension('width')
  const height = dimension('height')
  const previewOnly = ref(false)
  const showOutlines = useLocalStorage('collageEditorShowOutlines', true)
  const showFront = ref(true)
  const showElements = ref(true)
  const snap = useLocalStorage('collageEditorSnap', true)
  const keepAspect = useLocalStorage('collageEditorKeepAspect', true)

  const showWatermark = ref(true)
  const selection = useEditorSelection({ draft, single, previewOnly, pan, undo, redo })
  const editor = {
    ...layoutDefaults(schema),
    ...samples,
    ...selection,
    draft,
    config,
    single,
    schema,
    undo,
    redo,
    canUndo,
    canRedo,
    previewOnly,
    showOutlines,
    showFront,
    showElements,
    showWatermark,
    snap,
    keepAspect,
    width,
    height,
    zoom,
    pan,
    frameUrl,
    status,
    loadedFrame,
    opening,
    sizeSource,
    fullStillLength,
    resampling,
  }
  provide(editorKey, editor)
  return editor
}
