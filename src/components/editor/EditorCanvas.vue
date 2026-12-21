<template>
  <div ref="host" class="full-height overflow-hidden relative-position" :style="{ cursor: pan ? 'grab' : 'default' }">
    <KStage :config="{ width: hostWidth, height: hostHeight }" @mousedown="clear" @touchstart="clear">
      <KLayer>
        <KGroup :config="viewport">
          <KGroup :config="{ clipFunc: clipArtwork }">
            <KRect
              :config="{
                width,
                height,
                fill: config.canvas_fill_background_enable ? config.canvas_fill_background_color : 'transparent',
                listening: false,
              }"
            />
            <PreviewImage v-if="background" :src="background" :width="width" :height="height" />
            <KGroup v-if="single" :config="opening ?? {}">
              <PreviewImage :src="sampleImage ?? placeholderImage(1)" :width="opening?.width ?? width" :height="opening?.height ?? height" />
            </KGroup>
            <template v-for="item in items" :key="item.id">
              <PreviewImage v-if="item.kind === 'frame'" :src="item.src" :width="width" :height="height" />
              <KGroup
                v-else
                :config="{
                  id: item.id,
                  x: item.x,
                  y: item.y,
                  offsetX: item.w / 2,
                  offsetY: item.h / 2,
                  rotation: -item.data.rotate,
                  visible: !hiddenLayers.has(item.data),
                  draggable: interactive && !lockedLayers.has(item.data),
                  listening: interactive && !lockedLayers.has(item.data),
                  onMousedown: () => select(item),
                  onTouchstart: () => select(item),
                  onDragmove: (event: CanvasEvent) => drag(event, item),
                  onTransform: trackOutline,
                  onDragend: (event: CanvasEvent) => commit(event, item),
                  onTransformend: (event: CanvasEvent) => commit(event, item),
                }"
              >
                <KRect :config="{ width: item.w, height: item.h, fill: 'transparent' }" />
                <KGroup v-if="item.src" :config="{ opacity: item.opacity }">
                  <PreviewImage :src="item.src" :width="item.w" :height="item.h" :contain="item.kind === 'element'" />
                </KGroup>
                <KText v-if="item.text" :config="{ ...item.text, listening: false }" />
              </KGroup>
            </template>
            <PreviewImage
              v-if="watermark"
              :key="watermark + config.watermark.fill_method"
              :src="watermark"
              :width="width"
              :height="height"
              :contain="config.watermark.fill_method === 'contain'"
            />
          </KGroup>
          <!-- Editor aids stay above all artwork and outside the canvas clip. -->
          <KGroup v-if="editable" :config="{ listening: false }">
            <KGroup v-for="item in outlines" :key="item.id" :config="outlineTransform(item)">
              <KRect :config="{ width: item.w, height: item.h, stroke: '#009bea', strokeScaleEnabled: false, strokeWidth: 1, dash: [5, 4] }" />
              <KText
                v-if="showOutlines && item.kind === 'slot'"
                :config="{
                  text: String(item.index + 1) + (item.data.predefined_image ? ' ★' : ''),
                  fontSize: 14 / scale,
                  padding: 5 / scale,
                  fill: 'white',
                  stroke: 'rgba(0,0,0,0.75)',
                  strokeWidth: 2,
                  strokeScaleEnabled: false,
                  fillAfterStrokeEnabled: true,
                  listening: false,
                }"
              />
            </KGroup>
            <KLine
              v-for="(points, i) in guides"
              :key="i"
              :config="{ points, stroke: '#ff4081', strokeScaleEnabled: false, strokeWidth: 1, listening: false }"
            />
          </KGroup>
        </KGroup>
        <KTransformer
          ref="transformer"
          :config="{
            flipEnabled: false,
            ignoreStroke: true,
            keepRatio: keepAspect || textSelected,
            enabledAnchors: keepAspect || textSelected ? corners : anchors,
            rotateAnchorOffset: 24,
            anchorSize: 11,
            anchorCornerRadius: 3,
            rotationSnaps: snap ? [0, 90, 180, 270] : [],
          }"
        />
        <KRect
          v-if="pan"
          :config="{
            width: hostWidth,
            height: hostHeight,
            draggable: true,
            fill: 'transparent',
            onDragstart: beginPan,
            onDragmove: moveView,
            onDragend: resetHandle,
          }"
        />
      </KLayer>
    </KStage>
  </div>
</template>
<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useElementSize } from '@vueuse/core'
import type Konva from 'konva'
import {
  Stage as KStage,
  Layer as KLayer,
  Group as KGroup,
  Rect as KRect,
  Transformer as KTransformer,
  Line as KLine,
  Text as KText,
  type VueKonvaRef,
} from 'vue-konva'
import {
  isImageElement,
  placeholderImage,
  userfileUrl,
  sanitizeDefinition,
  sanitizeElement,
  type LayoutDraft,
  type TextElementConfig,
} from './layout'
import { usePreviewFonts, type frameOpening } from './preview'
import PreviewImage from './PreviewImage.vue'

const {
  config,
  width,
  height,
  single,
  opening,
  sampleImage,
  editable,
  showOutlines,
  showWatermark,
  showFront,
  showElements,
  snap,
  keepAspect,
  zoom,
  pan,
  hiddenLayers,
  lockedLayers,
} = defineProps<{
  config: LayoutDraft
  width: number
  height: number
  single: boolean
  opening: ReturnType<typeof frameOpening>
  sampleImage?: string | undefined
  editable: boolean
  showOutlines: boolean
  showWatermark: boolean
  showFront: boolean
  showElements: boolean
  snap: boolean
  keepAspect: boolean
  zoom: number
  pan: boolean
  hiddenLayers: WeakSet<object>
  lockedLayers: WeakSet<object>
}>()
const selected = defineModel<number | null>('selected', { required: true })
const selectedElement = defineModel<number | null>('selectedElement', { required: true })
const emit = defineEmits<{ change: [layout: LayoutDraft] }>()
const host = ref<HTMLElement | null>(null)
const { width: hostWidth, height: hostHeight } = useElementSize(host)
const interactive = computed(() => editable && !pan)
const scale = computed(() => Math.max(0.001, Math.min((hostWidth.value - 64) / width, (hostHeight.value - 64) / height) * zoom))
const offset = ref({ x: 0, y: 0 })
const viewport = computed(() => ({
  x: (hostWidth.value - width * scale.value) / 2 + offset.value.x,
  y: (hostHeight.value - height * scale.value) / 2 + offset.value.y,
  scaleX: scale.value,
  scaleY: scale.value,
}))
// Crop the artwork, but let Konva hit-test the entire workspace, including off-canvas outlines.
function clipArtwork(context: Konva.Context, group: Konva.Container) {
  if (context.getCanvas() === group.getLayer()?.getHitCanvas()) {
    context.save()
    context.reset()
    context.rect(0, 0, hostWidth.value, hostHeight.value)
    context.restore()
  } else {
    context.rect(0, 0, width, height)
  }
}
type CanvasEvent = Konva.KonvaEventObject<globalThis.Event>
let startOffset = offset.value
function beginPan() {
  startOffset = offset.value
}
function moveView(event: CanvasEvent) {
  const node = event.target
  offset.value = { x: startOffset.x + node.x(), y: startOffset.y + node.y() }
}
function resetHandle(event: CanvasEvent) {
  event.target.position({ x: 0, y: 0 })
}
defineExpose({ reset: () => (offset.value = { x: 0, y: 0 }) })
const watermark = computed(() => showWatermark && config.watermark.enable && userfileUrl(config.watermark.image))
const background = computed(() => config.canvas_img_background_enable && userfileUrl(config.canvas_img_background_file))
const families = usePreviewFonts(() => config)
const measure = document.createElement('canvas').getContext('2d')!
function label(data: TextElementConfig) {
  const now = new Date()
  const text = data.text.replaceAll('{date}', now.toLocaleDateString()).replaceAll('{time}', now.toLocaleTimeString())
  const fontFamily = families.get(data.font ?? '') ?? 'sans-serif'
  measure.font = data.font_size + 'px ' + fontFamily
  const lines = text.split('\n')
  return {
    text,
    fontFamily,
    fontSize: data.font_size,
    fill: data.color,
    width: Math.max(1, ...lines.map(line => measure.measureText(line).width)) + 1,
    height: data.font_size * lines.length,
  }
}
const items = computed(() => {
  let capture = 0
  const slots = config.merge_definition
    .map((data, index) => {
      const src = userfileUrl(data.predefined_image) ?? sampleImage ?? placeholderImage(++capture)
      return {
        kind: 'slot' as const,
        id: 'slot' + index,
        index,
        data,
        src,
        w: data.width,
        h: data.height,
        x: data.pos_x + data.width / 2,
        y: data.pos_y + data.height / 2,
        opacity: 1,
        text: null,
      }
    })
    .sort((a, b) => a.data.pos_z - b.data.pos_z)
  const frame = showFront && config.canvas_img_front_enable && userfileUrl(config.canvas_img_front_file)
  const elements =
    showElements && config.canvas_elements_enable
      ? config.canvas_elements.map((data, index) => {
          const text = isImageElement(data) ? null : label(data)
          const w = isImageElement(data) ? data.width : text!.width
          const h = isImageElement(data) ? data.height : text!.height
          return {
            kind: 'element' as const,
            id: 'element' + index,
            index,
            data,
            src: isImageElement(data) ? userfileUrl(data.image) : null,
            w,
            h,
            x: data.pos_x + w / 2,
            y: data.pos_y + h / 2,
            opacity: isImageElement(data) ? data.opacity : 1,
            text,
          }
        })
      : []
  return [...slots, ...(frame ? [{ kind: 'frame' as const, id: 'frame', src: frame }] : []), ...elements]
})
type Item = Exclude<(typeof items.value)[number], { kind: 'frame' }>
const outlines = computed(() =>
  items.value.filter((item): item is Item => item.kind !== 'frame' && !hiddenLayers.has(item.data) && (showOutlines || (!item.src && !item.text)))
)
// Konva moves the artwork directly until commit. Mirror its transform without creating undo entries.
const moving = ref<{ id: string; x: number; y: number; rotation: number; scaleX: number; scaleY: number }>()
function trackOutline({ target }: CanvasEvent) {
  moving.value = { id: target.id(), ...target.position(), rotation: target.rotation(), scaleX: target.scaleX(), scaleY: target.scaleY() }
}
function outlineTransform(item: Item) {
  const live = moving.value?.id === item.id ? moving.value : undefined
  return {
    x: live?.x ?? item.x,
    y: live?.y ?? item.y,
    offsetX: item.w / 2,
    offsetY: item.h / 2,
    rotation: live?.rotation ?? -item.data.rotate,
    scaleX: live?.scaleX ?? 1,
    scaleY: live?.scaleY ?? 1,
  }
}
const transformer = ref<VueKonvaRef<Konva.Transformer> | null>(null)
const corners = ['top-left', 'top-right', 'bottom-left', 'bottom-right']
const anchors = [...corners, 'middle-left', 'middle-right', 'top-center', 'bottom-center']
const active = computed(() =>
  items.value.find(
    item =>
      item.kind !== 'frame' &&
      !hiddenLayers.has(item.data) &&
      !lockedLayers.has(item.data) &&
      item.id === (selected.value !== null ? 'slot' + selected.value : 'element' + selectedElement.value)
  )
)
const textSelected = computed(() => active.value?.kind === 'element' && !!active.value.text)
watch(
  [transformer, active, interactive, viewport],
  () => {
    const tr = transformer.value?.getNode()
    if (!tr || !hostWidth.value || !hostHeight.value) return
    const node = interactive.value && active.value && tr.getStage()?.findOne('#' + active.value.id)
    tr.nodes(node ? [node] : [])
  },
  { flush: 'post', immediate: true }
)
function select(item: Item) {
  selected.value = item.kind === 'slot' ? item.index : null
  selectedElement.value = item.kind === 'element' ? item.index : null
}
function clear(event: CanvasEvent) {
  if (event.target === event.target.getStage() && interactive.value) selected.value = selectedElement.value = null
}
const guides = ref<number[][]>([])
function drag(event: CanvasEvent, item: Item) {
  const node = event.target
  guides.value = []
  if (snap && !item.data.rotate) snapToGuides(node, item)
  trackOutline(event)
}
function snapToGuides(node: Konva.Node, item: Item) {
  for (const axis of ['x', 'y'] as const) {
    const horizontal = axis === 'x'
    const size = horizontal ? 'w' : 'h'
    const extent = horizontal ? width : height
    const targets = [0, extent / 2, extent]
    for (const other of items.value) {
      if (other.kind === 'frame' || hiddenLayers.has(other.data) || other.id === item.id || other.data.rotate) continue
      targets.push(other[axis] - other[size] / 2, other[axis], other[axis] + other[size] / 2)
    }
    let distance = 8 / scale.value
    let best
    for (const point of targets)
      for (const edge of [-item[size] / 2, 0, item[size] / 2]) {
        const delta = Math.abs(point - edge - node[axis]())
        if (delta < distance) {
          distance = delta
          best = { point, position: point - edge }
        }
      }
    if (best) {
      node[axis](best.position)
      guides.value.push(horizontal ? [best.point, 0, best.point, height] : [0, best.point, width, best.point])
    }
  }
}
function commit(event: CanvasEvent, item: Item) {
  moving.value = undefined
  guides.value = []
  const node = event.target
  const width = Math.max(1, Math.round(item.w * node.scaleX()))
  const height = Math.max(1, Math.round(item.h * node.scaleY()))
  const position = {
    pos_x: Math.max(0, Math.round(node.x() - width / 2)),
    pos_y: Math.max(0, Math.round(node.y() - height / 2)),
    rotate: Math.round(-node.rotation()),
  }
  const fontSize = item.text && item.text.fontSize * node.scaleY()
  node.scale({ x: 1, y: 1 })
  node.position({ x: position.pos_x + width / 2, y: position.pos_y + height / 2 })
  node.rotation(-position.rotate)
  if (item.kind === 'slot') {
    const merge_definition = config.merge_definition.slice()
    merge_definition[item.index] = sanitizeDefinition({ ...item.data, ...position, width, height })
    emit('change', { ...config, merge_definition })
  } else {
    const canvas_elements = config.canvas_elements.slice()
    canvas_elements[item.index] = sanitizeElement(
      isImageElement(item.data) ? { ...item.data, ...position, width, height } : { ...item.data, ...position, font_size: fontSize! }
    )
    emit('change', { ...config, canvas_elements })
  }
}
</script>
