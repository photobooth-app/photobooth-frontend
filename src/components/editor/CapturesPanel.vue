<template>
  <q-expansion-item dense dense-toggle header-class="q-px-none" :label="$t('Capture processing')">
    <div class="q-gutter-y-sm q-pb-sm">
      <div class="text-caption">{{ $t('Applies to all camera captures. Predefined images are unaffected.') }}</div>
      <BackgroundSettings
        allow-removal
        v-model:remove-background="draft.capture_remove_background"
        v-model:fill-enabled="draft.capture_fill_background_enable"
        v-model:color="draft.capture_fill_background_color"
        v-model:image-enabled="draft.capture_img_background_enable"
        v-model:image="draft.capture_img_background_file"
      />
    </div>
  </q-expansion-item>
  <q-separator />
  <div>
    <div class="row items-center">
      <div class="text-subtitle2 col">{{ $t('Images') }}</div>
      <q-btn flat round dense icon="sym_o_add" :aria-label="$t('Add image')" @click="addSlot">
        <q-tooltip>{{ $t('Add image') }}</q-tooltip>
      </q-btn>
    </div>
    <q-list bordered separator dense class="rounded-borders">
      <q-item v-for="(def, index) in draft.merge_definition" :key="index" clickable :active="index === selected" @click="selectSlot(index)">
        <q-item-section avatar>
          <q-avatar size="28px" :color="index === selected ? 'primary' : 'grey-5'" text-color="white">{{ index + 1 }}</q-avatar>
        </q-item-section>
        <q-item-section>
          <q-item-label lines="1">{{ slotTitle(index) }}</q-item-label>
          <q-item-label caption lines="1"
            >{{ def.width }}×{{ def.height }} @ {{ def.pos_x }},{{ def.pos_y }}{{ def.rotate ? ` ⟲${def.rotate}°` : '' }}</q-item-label
          >
        </q-item-section>
      </q-item>
      <q-item v-if="draft.merge_definition.length === 0">
        <q-item-section class="text-caption">{{ $t('No images yet.') }}</q-item-section>
      </q-item>
    </q-list>
  </div>

  <div v-if="current">
    <div class="row items-center">
      <div class="text-subtitle2 col">{{ $t('Image {number}', { number: (selected ?? 0) + 1 }) }}</div>
      <q-btn flat round dense icon="sym_o_arrow_upward" :disable="selected === 0" :aria-label="$t('Move up')" @click="moveSlot(-1)">
        <q-tooltip>{{ $t('Move up') }}</q-tooltip>
      </q-btn>
      <q-btn
        flat
        round
        dense
        icon="sym_o_arrow_downward"
        :disable="selected === draft.merge_definition.length - 1"
        :aria-label="$t('Move down')"
        @click="moveSlot(1)"
      >
        <q-tooltip>{{ $t('Move down') }}</q-tooltip>
      </q-btn>
      <q-btn flat round dense icon="sym_o_content_copy" :aria-label="$t('Duplicate')" @click="duplicateSlot">
        <q-tooltip>{{ $t('Duplicate') }}</q-tooltip>
      </q-btn>
      <q-btn flat round dense color="negative" icon="sym_o_delete" :aria-label="$t('Remove')" @click="removeSlot">
        <q-tooltip>{{ $t('Remove') }}</q-tooltip>
      </q-btn>
    </div>
    <div class="text-caption q-mb-sm">{{ $t('The order defines which capture goes into which image.') }}</div>

    <q-input
      dense
      filled
      :label="$t('Description')"
      :model-value="current.description"
      @update:model-value="v => update({ description: String(v ?? '') })"
    />

    <div class="row q-col-gutter-sm q-mt-none">
      <q-input
        v-for="field in SLOT_FIELDS"
        :key="field.key"
        class="col-6"
        dense
        filled
        type="number"
        :label="$t(field.label)"
        :suffix="field.suffix"
        :model-value="current[field.key]"
        @update:model-value="v => update({ [field.key]: toInt(v, field.min) })"
      />
    </div>

    <div class="row items-center q-gutter-xs q-mt-xs">
      <q-btn flat round dense icon="sym_o_align_horizontal_center" :aria-label="$t('Center horizontally')" @click="center('x')">
        <q-tooltip>{{ $t('Center horizontally') }}</q-tooltip>
      </q-btn>
      <q-btn flat round dense icon="sym_o_align_vertical_center" :aria-label="$t('Center vertically')" @click="center('y')">
        <q-tooltip>{{ $t('Center vertically') }}</q-tooltip>
      </q-btn>
      <q-btn flat round dense icon="sym_o_rotate_left" :disable="!current.rotate" :aria-label="$t('No rotation')" @click="update({ rotate: 0 })">
        <q-tooltip>{{ $t('No rotation') }}</q-tooltip>
      </q-btn>
    </div>

    <userfile-select
      class="q-mt-sm"
      kind="image"
      :label="$t('Predefined image')"
      :hint="$t('Use a fixed image instead of a capture.')"
      :model-value="current.predefined_image"
      @update:model-value="v => update({ predefined_image: v || null })"
    />
    <FilterSelect class="q-mt-sm" v-model="current.image_filter" />
  </div>
  <div v-else class="text-caption">{{ $t('Select an image in the preview or the list to edit it.') }}</div>
</template>
<script setup lang="ts">
import cloneDeep from 'lodash/cloneDeep'
import UserfileSelect from './UserfileSelect.vue'
import BackgroundSettings from './BackgroundSettings.vue'
import FilterSelect from './FilterSelect.vue'
import { sanitizeDefinition } from './layout'
import { useEditor } from './useEditor'
const { current, selected, selectSlot, slotTitle, draft, toInt, update, newMergeDefinition } = useEditor()
type SlotNumberKey = 'pos_x' | 'pos_y' | 'width' | 'height' | 'rotate' | 'pos_z'
const SLOT_FIELDS: { key: SlotNumberKey; label: string; suffix?: string; min?: number }[] = [
  { key: 'pos_x', label: 'Position X', suffix: 'px', min: 0 },
  { key: 'pos_y', label: 'Position Y', suffix: 'px', min: 0 },
  { key: 'width', label: 'Width', suffix: 'px', min: 1 },
  { key: 'height', label: 'Height', suffix: 'px', min: 1 },
  { key: 'rotate', label: 'Rotation', suffix: '°' },
  { key: 'pos_z', label: 'Layer', min: 0 },
]
const center = (axis: 'x' | 'y') => {
  if (!current.value) return
  if (axis === 'x') update({ pos_x: (draft.value.canvas_width - current.value.width) / 2 })
  else update({ pos_y: (draft.value.canvas_height - current.value.height) / 2 })
}

const addSlot = () => {
  const list = draft.value.merge_definition
  const last = list[list.length - 1]
  const def = last ? { ...newMergeDefinition(), width: last.width, height: last.height, pos_z: last.pos_z } : newMergeDefinition()
  def.pos_x = Math.max(0, Math.round((draft.value.canvas_width - def.width) / 2))
  def.pos_y = Math.max(0, Math.round((draft.value.canvas_height - def.height) / 2))
  list.push(def)
  selectSlot(list.length - 1)
}

const duplicateSlot = () => {
  if (selected.value === null || !current.value) return
  const copy = sanitizeDefinition({ ...cloneDeep(current.value), pos_x: current.value.pos_x + 40, pos_y: current.value.pos_y + 40 })
  draft.value.merge_definition.splice(selected.value + 1, 0, copy)
  selected.value += 1
}

const removeSlot = () => {
  if (selected.value === null) return
  const list = draft.value.merge_definition
  list.splice(selected.value, 1)
  selected.value = list.length ? Math.min(selected.value, list.length - 1) : null
}

const moveSlot = (direction: -1 | 1) => {
  if (selected.value === null) return
  const list = draft.value.merge_definition
  const target = selected.value + direction
  if (target < 0 || target >= list.length) return
  ;[list[selected.value], list[target]] = [list[target]!, list[selected.value]!]
  selected.value = target
}
</script>
