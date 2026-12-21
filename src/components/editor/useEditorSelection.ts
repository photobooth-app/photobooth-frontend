import { computed, reactive, ref, watch, type Ref } from 'vue'
import { useEventListener } from '@vueuse/core'
import { useI18n } from 'vue-i18n'
import {
  type LayoutDraft,
  type CollageMergeDefinition,
  type CanvasElement,
  type ImageElementConfig,
  type TextElementConfig,
  sanitizeDefinition,
  sanitizeElement,
} from './layout'

interface SelectionOptions {
  draft: Ref<LayoutDraft>
  single: boolean
  previewOnly: Ref<boolean>
  pan: Ref<boolean>
  undo: () => void
  redo: () => void
}

export function useEditorSelection({ draft, single, previewOnly, pan, undo, redo }: SelectionOptions) {
  const { t } = useI18n()
  const selected = ref<number | null>(draft.value.merge_definition.length ? 0 : null)
  const selectedElement = ref<number | null>(null)
  const tab = ref<'images' | 'canvas' | 'elements'>(single ? 'elements' : 'images')
  watch(draft, () => {
    if (!current.value) selected.value = null
    if (!currentElement.value) selectedElement.value = null
  })

  const current = computed(() => (selected.value === null ? null : (draft.value.merge_definition[selected.value] ?? null)))

  const selectSlot = (index: number) => {
    tab.value = 'images'
    selected.value = index
    selectedElement.value = null
  }

  const slotTitle = (index: number) => {
    const def = draft.value.merge_definition[index]!
    if (def.description) return def.description
    if (def.predefined_image) return `${t('Predefined image')}: ${def.predefined_image.split(/[\\/]/).pop()}`
    const captureNumber = draft.value.merge_definition.slice(0, index + 1).filter(d => !d.predefined_image).length
    return t('Capture {number}', { number: captureNumber })
  }

  const toInt = (value: string | number | null, min?: number) => {
    const n = Math.round(Number(value) || 0)
    return min === undefined ? n : Math.max(min, n)
  }

  const update = (patch: Partial<CollageMergeDefinition>) => {
    if (selected.value === null || !current.value) return
    Object.assign(current.value, sanitizeDefinition({ ...current.value, ...patch }))
  }

  const currentElement = computed(() => (selectedElement.value === null ? null : (draft.value.canvas_elements[selectedElement.value] ?? null)))

  const fileName = (path: string) => path.split(/[\\/]/).pop() ?? path

  const selectElement = (index: number) => {
    tab.value = 'elements'
    selectedElement.value = index
    selected.value = null
  }

  const updateElement = (patch: Partial<TextElementConfig> | Partial<ImageElementConfig>) => {
    if (selectedElement.value === null || !currentElement.value) return
    Object.assign(currentElement.value, sanitizeElement({ ...currentElement.value, ...patch } as CanvasElement))
  }

  // selecting something in the preview shows its settings
  watch(selected, value => {
    if (value !== null) tab.value = 'images'
  })
  watch(selectedElement, value => {
    if (value !== null) tab.value = 'elements'
  })

  // ---------- keyboard ----------

  // arrow keys nudge the selected image, text or image element, unless typing in a field
  const onKeydown = (evt: KeyboardEvent) => {
    if (previewOnly.value || evt.defaultPrevented) return
    const el = evt.target as HTMLElement | null
    if (el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))) return
    if ((evt.ctrlKey || evt.metaKey) && ['z', 'y'].includes(evt.key.toLowerCase())) {
      evt.preventDefault()
      if (evt.shiftKey || evt.key.toLowerCase() === 'y') redo()
      else undo()
      return
    }
    const step = evt.shiftKey ? 10 : 1
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }
    const move = moves[evt.key]
    if (!move || !canMoveSelection.value) return
    if (current.value) {
      evt.preventDefault()
      update({ pos_x: current.value.pos_x + move[0], pos_y: current.value.pos_y + move[1] })
    } else if (currentElement.value) {
      evt.preventDefault()
      updateElement({ pos_x: currentElement.value.pos_x + move[0], pos_y: currentElement.value.pos_y + move[1] })
    }
  }

  watch(previewOnly, value => {
    if (value) {
      selected.value = null
      selectedElement.value = null
    }
  })

  // Preview controls stay local to the current objects and never enter saved processing settings.
  const hiddenLayers = reactive(new WeakSet<object>())
  const lockedLayers = reactive(new WeakSet<object>())
  const canMoveSelection = computed(() => {
    const data = current.value ?? currentElement.value
    return data && !hiddenLayers.has(data) && !lockedLayers.has(data) && !pan.value
  })

  useEventListener(window, 'keydown', onKeydown)
  return {
    hiddenLayers,
    lockedLayers,
    selectElement,
    selectSlot,
    tab,
    slotTitle,
    fileName,
    current,
    selected,
    toInt,
    update,
    currentElement,
    selectedElement,
    updateElement,
  }
}
