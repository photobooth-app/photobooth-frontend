<template>
  <q-btn flat dense no-caps icon="sym_o_layers" :aria-label="$t('Layers')" :label="$t('Layers')">
    <q-menu>
      <q-list dense style="width: 320px">
        <q-item-label header>{{ $t('Drag within a layer group to reorder') }}</q-item-label>
        <q-item
          v-for="layer in layers"
          :key="layer.id"
          clickable
          :active="layer.active"
          :draggable="!!layer.data"
          @dragstart="dragged = layer"
          @dragend="dragged = null"
          @dragover.prevent
          @drop.prevent="reorder(layer)"
          @click="layer.select"
        >
          <q-item-section avatar><q-icon :name="layer.icon" /></q-item-section>
          <q-item-section><q-item-label lines="1">{{ layer.label }}</q-item-label></q-item-section>
          <q-item-section v-if="layer.data" side>
            <div class="row no-wrap">
              <q-btn
                dense
                flat
                round
                :aria-label="$t('Toggle preview visibility')"
                :icon="hiddenLayers.has(layer.data) ? 'sym_o_visibility_off' : 'sym_o_visibility'"
                @click.stop="toggleLayer(hiddenLayers, layer.data)"
              >
                <q-tooltip>{{ $t('Toggle preview visibility') }}</q-tooltip>
              </q-btn>
              <q-btn
                dense
                flat
                round
                :aria-label="$t('Lock movement on canvas')"
                :icon="lockedLayers.has(layer.data) ? 'sym_o_lock' : 'sym_o_lock_open'"
                @click.stop="toggleLayer(lockedLayers, layer.data)"
              >
                <q-tooltip>{{ $t('Lock movement on canvas') }}</q-tooltip>
              </q-btn>
            </div>
          </q-item-section>
        </q-item>
      </q-list>
    </q-menu>
  </q-btn>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { type CanvasElement, type CollageMergeDefinition, isImageElement } from './layout'
import { useEditor } from './useEditor'
const { selected, selectedElement, draft, hiddenLayers, lockedLayers, selectElement, selectSlot, tab, single, slotTitle, fileName } = useEditor()
const { t } = useI18n()
function toggleLayer(set: WeakSet<object>, data: object) {
  if (set.has(data)) set.delete(data)
  else set.add(data)
}
interface LayerEntry {
  id: string
  label: string
  icon: string
  active: boolean
  select: () => void
  data?: CanvasElement | CollageMergeDefinition
}
const dragged = ref<LayerEntry | null>(null)
function reorder(target: LayerEntry) {
  const source = dragged.value?.data
  const dest = target.data
  if (!source || !dest || source === dest) return
  if ('pos_z' in source && 'pos_z' in dest) {
    // Only change stacking, never change the order in which the camera takes the shots.
    const order = [...draft.value.merge_definition].sort((a, b) => a.pos_z - b.pos_z)
    const to = order.indexOf(dest)
    order.splice(order.indexOf(source), 1)
    order.splice(to, 0, source)
    order.forEach((slot, index) => (slot.pos_z = index))
  } else if (!('pos_z' in source) && !('pos_z' in dest)) {
    const order = draft.value.canvas_elements
    const to = order.indexOf(dest)
    order.splice(order.indexOf(source), 1)
    order.splice(to, 0, source)
    selectElement(to)
  }
}
const layers = computed(() => {
  const layout = draft.value
  const canvasLayer = (label: string, icon: string) => ({
    id: icon,
    label: t(label),
    icon,
    active: false,
    select: () => {
      tab.value = 'canvas'
    },
  })
  const stack: LayerEntry[] = [canvasLayer('Canvas', 'sym_o_wallpaper')]
  if (single)
    stack.push({
      ...canvasLayer('Images', 'sym_o_photo_camera'),
      select: () => {
        tab.value = 'canvas'
      },
    })
  layout.merge_definition
    .map((data, index) => ({ data, index }))
    .sort((a, b) => a.data.pos_z - b.data.pos_z)
    .forEach(({ index }) => {
      stack.push({
        id: 'slot' + index,
        data: layout.merge_definition[index],
        label: slotTitle(index),
        icon: 'sym_o_photo',
        active: selected.value === index,
        select: () => selectSlot(index),
      })
    })
  if (layout.canvas_img_front_enable) stack.push(canvasLayer('Overlay', 'sym_o_filter_frames'))
  layout.canvas_elements.forEach((element, index) => {
    stack.push({
      id: 'element' + index,
      data: element,
      label: isImageElement(element) ? fileName(element.image || t('(no image)')) : element.text || t('(empty)'),
      icon: isImageElement(element) ? 'sym_o_image' : 'sym_o_title',
      active: selectedElement.value === index,
      select: () => selectElement(index),
    })
  })
  if (layout.watermark.enable) stack.push(canvasLayer('Watermark', 'sym_o_branding_watermark'))
  return stack.reverse()
})
</script>
