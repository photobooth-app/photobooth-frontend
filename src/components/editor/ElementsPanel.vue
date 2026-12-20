<template>
  <q-toggle dense class="q-mb-sm" v-model="draft.canvas_elements_enable" :label="$t('Apply texts and images')" />

  <div>
    <div class="row items-center">
      <div class="text-subtitle2 col">{{ $t('Elements') }}</div>
      <q-btn flat round dense icon="sym_o_title" :aria-label="$t('Add text')" @click="addText">
        <q-tooltip>{{ $t('Add text') }}</q-tooltip>
      </q-btn>
      <q-btn flat round dense icon="sym_o_add_photo_alternate" :aria-label="$t('Add image')" @click="addImageElement">
        <q-tooltip>{{ $t('Add image') }}</q-tooltip>
      </q-btn>
    </div>
    <q-list bordered separator dense class="rounded-borders" :class="{ 'text-grey': !draft.canvas_elements_enable }">
      <q-item
        v-for="(element, index) in draft.canvas_elements"
        :key="index"
        clickable
        :active="index === selectedElement"
        @click="selectElement(index)"
      >
        <q-item-section avatar>
          <q-avatar v-if="isImageElement(element)" size="28px" color="grey-6" text-color="white" icon="sym_o_image" />
          <q-avatar v-else size="28px" :style="{ background: element.color }" text-color="white" icon="sym_o_title" />
        </q-item-section>
        <q-item-section v-if="isImageElement(element)">
          <q-item-label lines="1">{{ element.image ? fileName(element.image) : $t('(no image)') }}</q-item-label>
          <q-item-label caption lines="1"
            >{{ element.width }}×{{ element.height }} px @ {{ element.pos_x }},{{ element.pos_y
            }}{{ element.rotate ? ` ⟲${element.rotate}°` : '' }}</q-item-label
          >
        </q-item-section>
        <q-item-section v-else>
          <q-item-label lines="1">{{ element.text || $t('(empty)') }}</q-item-label>
          <q-item-label caption lines="1"
            >{{ element.font_size }} px @ {{ element.pos_x }},{{ element.pos_y }}{{ element.rotate ? ` ⟲${element.rotate}°` : '' }}</q-item-label
          >
        </q-item-section>
      </q-item>
      <q-item v-if="draft.canvas_elements.length === 0">
        <q-item-section class="text-caption">{{ $t('No texts or images yet.') }}</q-item-section>
      </q-item>
    </q-list>
    <div class="text-caption q-mt-xs">{{ $t('Drawn above the overlay, later elements on top.') }}</div>
  </div>

  <div v-if="currentElement">
    <div class="row items-center">
      <div class="text-subtitle2 col">
        {{
          isImageElement(currentElement)
            ? $t('Image element {number}', { number: (selectedElement ?? 0) + 1 })
            : $t('Text {number}', { number: (selectedElement ?? 0) + 1 })
        }}
      </div>
      <q-btn flat round dense icon="sym_o_arrow_upward" :disable="selectedElement === 0" :aria-label="$t('Move up')" @click="moveElement(-1)">
        <q-tooltip>{{ $t('Move up') }}</q-tooltip>
      </q-btn>
      <q-btn
        flat
        round
        dense
        icon="sym_o_arrow_downward"
        :disable="selectedElement === draft.canvas_elements.length - 1"
        :aria-label="$t('Move down')"
        @click="moveElement(1)"
      >
        <q-tooltip>{{ $t('Move down') }}</q-tooltip>
      </q-btn>
      <q-btn flat round dense icon="sym_o_content_copy" :aria-label="$t('Duplicate')" @click="duplicateElement">
        <q-tooltip>{{ $t('Duplicate') }}</q-tooltip>
      </q-btn>
      <q-btn flat round dense color="negative" icon="sym_o_delete" :aria-label="$t('Remove')" @click="removeElement">
        <q-tooltip>{{ $t('Remove') }}</q-tooltip>
      </q-btn>
    </div>

    <template v-if="isImageElement(currentElement)">
      <userfile-select
        kind="image"
        :label="$t('Image file')"
        :hint="$t('Fit into the box keeping its aspect ratio. Use a PNG for transparency.')"
        :model-value="currentElement.image"
        @update:model-value="v => updateElement({ image: v || null })"
      />
      <div v-if="!currentElement.image" class="text-caption text-negative">
        {{ $t('Choose a file, otherwise processing fails.') }}
      </div>

      <div class="row q-col-gutter-sm q-mt-xs">
        <q-input
          v-for="field in IMAGE_ELEMENT_FIELDS"
          :key="field.key"
          class="col-6"
          dense
          filled
          type="number"
          :label="$t(field.label)"
          :suffix="field.suffix"
          :model-value="currentElement[field.key]"
          @update:model-value="v => updateElement({ [field.key]: toInt(v, field.min) })"
        />
      </div>

      <div class="row items-center q-col-gutter-md q-mt-xs">
        <div class="col">
          <q-slider
            dense
            :aria-label="$t('Opacity')"
            :min="0"
            :max="1"
            :step="0.01"
            :model-value="currentElement.opacity"
            @update:model-value="v => updateElement({ opacity: v ?? 1 })"
          />
        </div>
        <q-input
          class="col-4"
          dense
          filled
          type="number"
          min="0"
          max="100"
          step="any"
          suffix="%"
          :label="$t('Opacity')"
          :model-value="Number((currentElement.opacity * 100).toPrecision(15))"
          @update:model-value="v => updateElement({ opacity: Math.min(100, Math.max(0, Number(v) || 0)) / 100 })"
        />
      </div>
    </template>

    <template v-else>
      <q-input
        dense
        filled
        autogrow
        type="textarea"
        :label="$t('Text')"
        :hint="$t('Placeholders: {date} and {time}', { date: '{date}', time: '{time}' })"
        :model-value="currentElement.text"
        @update:model-value="v => updateElement({ text: String(v ?? '') })"
      />

      <div class="row q-col-gutter-sm q-mt-xs">
        <q-input
          v-for="field in TEXT_FIELDS"
          :key="field.key"
          class="col-6"
          dense
          filled
          type="number"
          :label="$t(field.label)"
          :suffix="field.suffix"
          :model-value="currentElement[field.key]"
          @update:model-value="v => updateElement({ [field.key]: toInt(v, field.min) })"
        />
      </div>

      <userfile-select
        class="q-mt-sm"
        kind="font"
        :label="$t('Font')"
        :model-value="currentElement.font"
        @update:model-value="v => updateElement({ font: v || null })"
      />
      <div v-if="!currentElement.font && currentElement.text" class="text-caption text-negative">
        {{ $t('Choose a font, otherwise processing fails.') }}
      </div>

      <color-input
        class="q-mt-sm"
        :label="$t('Color')"
        :model-value="currentElement.color"
        @update:model-value="v => updateElement({ color: v ?? '' })"
      />
    </template>
    <div class="text-caption q-mt-xs">{{ $t('Position is the top-left corner. Elements rotate around their own center.') }}</div>
  </div>
  <div v-else class="text-caption">{{ $t('Select a text or image in the preview or the list to edit it.') }}</div>
</template>
<script setup lang="ts">
import cloneDeep from 'lodash/cloneDeep'
import UserfileSelect from './UserfileSelect.vue'
import ColorInput from './ColorInput.vue'
import { useI18n } from 'vue-i18n'
import { type CanvasElement, isImageElement, sanitizeElement } from './layout'
import { useEditor } from './useEditor'
const {
  currentElement,
  selectedElement,
  selectElement,
  draft,
  toInt,
  updateElement,
  fileName,
  newImageElement,
  newText,
  showElements,
  width,
  height,
} = useEditor()
const { t } = useI18n()
type TextNumberKey = 'pos_x' | 'pos_y' | 'font_size' | 'rotate'
type ImageElementNumberKey = 'pos_x' | 'pos_y' | 'width' | 'height' | 'rotate'
const TEXT_FIELDS: { key: TextNumberKey; label: string; suffix?: string; min?: number }[] = [
  { key: 'pos_x', label: 'Position X', suffix: 'px', min: 0 },
  { key: 'pos_y', label: 'Position Y', suffix: 'px', min: 0 },
  { key: 'font_size', label: 'Font size', suffix: 'px', min: 1 },
  { key: 'rotate', label: 'Rotation', suffix: '°' },
]
const IMAGE_ELEMENT_FIELDS: { key: ImageElementNumberKey; label: string; suffix?: string; min?: number }[] = [
  { key: 'pos_x', label: 'Position X', suffix: 'px', min: 0 },
  { key: 'pos_y', label: 'Position Y', suffix: 'px', min: 0 },
  { key: 'width', label: 'Width', suffix: 'px', min: 1 },
  { key: 'height', label: 'Height', suffix: 'px', min: 1 },
  { key: 'rotate', label: 'Rotation', suffix: '°' },
]

const pushElement = (element: CanvasElement) => {
  draft.value.canvas_elements.push(element)
  draft.value.canvas_elements_enable = true
  showElements.value = true
  selectElement(draft.value.canvas_elements.length - 1)
}

const addText = () => {
  pushElement({
    ...newText(),
    text: t('Your text'),
    pos_x: Math.round(width.value / 2 - 100),
    pos_y: Math.round(height.value / 2),
  })
}

const addImageElement = () => {
  const element = newImageElement()
  pushElement({
    ...element,
    pos_x: Math.max(0, Math.round((width.value - element.width) / 2)),
    pos_y: Math.max(0, Math.round((height.value - element.height) / 2)),
  })
}

const duplicateElement = () => {
  if (selectedElement.value === null || !currentElement.value) return
  const source = currentElement.value
  const offset = isImageElement(source) ? { pos_x: source.pos_x + 40, pos_y: source.pos_y + 40 } : { pos_y: source.pos_y + source.font_size * 1.5 }
  draft.value.canvas_elements.splice(selectedElement.value + 1, 0, sanitizeElement({ ...cloneDeep(source), ...offset }))
  selectedElement.value += 1
}

const removeElement = () => {
  if (selectedElement.value === null) return
  const list = draft.value.canvas_elements
  list.splice(selectedElement.value, 1)
  selectedElement.value = list.length ? Math.min(selectedElement.value, list.length - 1) : null
}

// the order of the list is the drawing order
const moveElement = (direction: -1 | 1) => {
  if (selectedElement.value === null) return
  const list = draft.value.canvas_elements
  const target = selectedElement.value + direction
  if (target < 0 || target >= list.length) return
  ;[list[selectedElement.value], list[target]] = [list[target]!, list[selectedElement.value]!]
  selectedElement.value = target
}
</script>
