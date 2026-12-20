<template>
  <q-card flat square class="action-editor column no-wrap">
    <q-toolbar class="bg-green text-white">
      <q-icon name="sym_o_dashboard_customize" />
      <q-toolbar-title shrink class="text-subtitle1 q-pr-none">{{ single ? $t('Image editor') : $t('Collage editor') }}</q-toolbar-title>
      <q-space />
      <q-btn dense flat icon="sym_o_undo" :disable="!canUndo" :aria-label="$t('Undo')" @click="undo"><q-tooltip>{{ $t('Undo') }}</q-tooltip></q-btn>
      <q-btn dense flat icon="sym_o_redo" :disable="!canRedo" :aria-label="$t('Redo')" @click="redo"><q-tooltip>{{ $t('Redo') }}</q-tooltip></q-btn>
      <q-space />
      <q-btn dense flat icon="sym_o_tune" :aria-label="$t('TITLE_LOCAL_UI_SETTINGS')">
        <q-tooltip>{{ $t('TITLE_LOCAL_UI_SETTINGS') }}</q-tooltip>
        <q-menu class="no-shadow" anchor="bottom middle" self="top middle" :offset="[0, 8]">
          <div class="row q-pa-md" style="width: min(460px, 94vw)">
            <div class="column col-12 col-sm-4 q-gutter-y-md">
              <q-toggle v-model="previewOnly" dense :label="$t('Preview only')" />
              <q-toggle v-model="showOutlines" dense :disable="previewOnly" :label="$t('Outlines')" />
              <q-toggle v-model="showFront" dense :disable="!draft.canvas_img_front_enable" :label="$t('Overlay')" />
              <q-toggle v-model="showElements" dense :disable="!draft.canvas_elements_enable" :label="$t('Elements')" />
            </div>
            <q-separator vertical inset class="gt-xs q-mx-md" />
            <q-separator class="lt-sm col-12 q-my-md" />
            <div class="column col-12 col-sm q-gutter-y-md">
              <q-toggle v-model="snap" dense :disable="previewOnly" :label="$t('Snap')" />
              <q-toggle v-model="keepAspect" dense :disable="previewOnly" :label="$t('Keep aspect ratio')" />
            </div>
          </div>
        </q-menu>
      </q-btn>
      <q-btn dense flat no-caps :aria-label="$t('BTN_LABEL_CANCEL')" :label="$t('BTN_LABEL_CANCEL')" @click="emit('cancel')" />
      <q-btn
        dense
        unelevated
        no-caps
        color="white"
        text-color="green-9"
        class="q-ml-sm q-px-sm"
        :aria-label="$t('Apply')"
        :label="$t('Apply')"
        @click="apply"
      />
    </q-toolbar>

    <div class="action-editor__body row no-wrap col">
      <div class="action-editor__stage col column no-wrap">
        <div class="action-editor__workspace col" :class="$q.dark.isActive ? 'bg-grey-10' : 'bg-grey-3'">
          <editor-canvas
            ref="canvas"
            :width="width"
            :height="height"
            :single="single"
            :opening="opening"
            :zoom="zoom"
            :pan="pan"
            :hidden-layers="hiddenLayers"
            :locked-layers="lockedLayers"
            @change="draft = $event"
            v-model:selected="selected"
            v-model:selected-element="selectedElement"
            :config="draft"
            :sample-images="sampleImages"
            :editable="!previewOnly"
            :show-outlines="showOutlines"
            :show-front="showFront"
            :show-elements="showElements"
            :snap="snap"
            :keep-aspect="keepAspect"
          />
        </div>
        <q-separator />
        <div class="action-editor__footer row no-wrap items-center justify-center q-gutter-x-xs q-py-xs">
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
          <q-btn flat dense no-caps :disable="capturing" :aria-label="[$t('Sample images'), sourceLabel].join(', ')">
            <q-icon :name="cameraActive ? 'sym_o_photo_camera' : 'sym_o_photo_library'" />
            <span class="action-editor__source q-ml-xs">{{ sourceLabel }}</span>
            <q-icon class="action-editor__source" name="sym_o_arrow_drop_down" />
            <q-tooltip>{{ $t('Sample images') }} · {{ sourceLabel }}</q-tooltip>
            <q-menu anchor="top middle" self="bottom middle">
              <q-list dense style="max-width: 260px">
                <q-item v-close-popup clickable :active="!cameraActive && !sampleImages.length" @click="selectSource('placeholder')">
                  <q-item-section>{{ $t('Placeholders') }}</q-item-section>
                </q-item>
                <q-item
                  v-close-popup
                  clickable
                  :active="!cameraActive && !!sampleImages.length"
                  :disable="!galleryImages.length"
                  @click="selectSource('gallery')"
                >
                  <q-item-section>
                    <q-item-label>{{ $t('From gallery') }}</q-item-label>
                    <q-item-label v-if="!galleryImages.length" caption>{{ $t('Take some photos to use them as sample images.') }}</q-item-label>
                  </q-item-section>
                </q-item>
                <q-item v-close-popup clickable :active="cameraActive" :disable="cameraActive" @click="capture">
                  <q-item-section>{{ $t('Camera') }}</q-item-section>
                </q-item>
              </q-list>
            </q-menu>
          </q-btn>
          <q-btn v-if="cameraActive" flat dense icon="sym_o_refresh" :loading="capturing" :aria-label="$t('Take another photo')" @click="capture">
            <q-tooltip>{{ $t('Take another photo') }}</q-tooltip>
          </q-btn>
          <span class="text-caption gt-xs">{{ width }} × {{ height }}</span>
          <q-btn dense flat icon="sym_o_remove" :aria-label="$t('Zoom out')" :disable="zoom <= 0.25" @click="zoom = Math.max(0.25, zoom / 1.25)" />
          <span>{{ Math.round(zoom * 100) }}%</span>
          <q-btn dense flat icon="sym_o_add" :aria-label="$t('Zoom in')" :disable="zoom >= 8" @click="zoom = Math.min(8, zoom * 1.25)" />
          <q-btn dense flat icon="sym_o_pan_tool" :color="pan ? 'primary' : undefined" :aria-pressed="pan" :aria-label="$t('Pan')" @click="pan = !pan"
            ><q-tooltip>{{ $t('Pan') }}</q-tooltip></q-btn
          >
          <q-btn dense flat no-caps icon="sym_o_fit_screen" :aria-label="$t('Fit')" :label="$t('Fit')" @click="fit" />
        </div>
      </div>

      <q-separator :vertical="$q.screen.width > 900" />
      <div class="action-editor__panel column no-wrap">
        <q-tabs v-model="tab" dense no-caps inline-label align="justify" indicator-color="primary">
          <q-tab v-if="!single" name="images" icon="sym_o_photo_library" :label="$t('Images')" />
          <q-tab name="canvas" icon="sym_o_wallpaper" :label="$t('Canvas')" />
          <q-tab name="elements" icon="sym_o_text_fields" :label="$t('Elements')" />
        </q-tabs>
        <q-separator />

        <q-tab-panels v-model="tab" animated class="col">
          <!-- ================= images ================= -->
          <q-tab-panel v-if="!single" name="images" class="q-pa-sm q-gutter-y-sm">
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
                <q-btn
                  flat
                  round
                  dense
                  icon="sym_o_rotate_left"
                  :disable="!current.rotate"
                  :aria-label="$t('No rotation')"
                  @click="update({ rotate: 0 })"
                >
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
            </div>
            <div v-else class="text-caption">{{ $t('Select an image in the preview or the list to edit it.') }}</div>
          </q-tab-panel>

          <!-- ================= canvas ================= -->
          <q-tab-panel name="canvas" class="q-pa-sm q-gutter-y-sm">
            <div>
              <div class="text-subtitle2">{{ single ? $t('Preview size') : $t('Size') }}</div>
              <div v-if="single && !photo" class="text-caption">{{
                $t('The frame sets the output size. Without a frame, enter your camera resolution for an accurate preview.')
              }}</div>
              <div v-if="frameUrl && (status === 'error' || (loadedFrame && !opening))" class="text-negative">{{
                $t('Choose a readable frame with a transparent opening.')
              }}</div>
              <div class="row q-col-gutter-sm">
                <q-input
                  class="col-6"
                  dense
                  filled
                  type="number"
                  :label="$t('Width')"
                  suffix="px"
                  :disable="!!sizeSource"
                  :model-value="width"
                  @update:model-value="v => (draft.canvas_width = toInt(v, 1))"
                />
                <q-input
                  class="col-6"
                  dense
                  filled
                  type="number"
                  :label="$t('Height')"
                  suffix="px"
                  :disable="!!sizeSource"
                  :model-value="height"
                  @update:model-value="v => (draft.canvas_height = toInt(v, 1))"
                />
              </div>
            </div>

            <div>
              <q-toggle dense class="q-mb-sm" v-model="draft.canvas_fill_background_enable" :label="$t('Background color')" />
              <color-input v-model="draft.canvas_fill_background_color" :label="$t('Color')" :disable="!draft.canvas_fill_background_enable" />
            </div>

            <div>
              <q-toggle dense class="q-mb-sm" v-model="draft.canvas_img_background_enable" :label="$t('Background image')" />
              <userfile-select
                v-model="draft.canvas_img_background_file"
                kind="image"
                :label="$t('Image file')"
                :hint="$t('Fills the canvas behind the photos.')"
                :disable="!draft.canvas_img_background_enable"
              />
              <div v-if="draft.canvas_img_background_enable && !draft.canvas_img_background_file" class="text-caption text-negative">
                {{ $t('Choose a file, otherwise processing fails.') }}
              </div>
            </div>

            <div>
              <q-toggle dense class="q-mb-sm" v-model="draft.canvas_img_front_enable" :label="$t('Overlay image (frame)')" />
              <userfile-select
                v-model="draft.canvas_img_front_file"
                kind="image"
                :label="$t('Image file')"
                :hint="$t('Placed on top of the photos. Photos show through transparent areas, so use a PNG.')"
                :disable="!draft.canvas_img_front_enable"
              />
              <div v-if="draft.canvas_img_front_enable && !draft.canvas_img_front_file" class="text-caption text-negative">
                {{ $t('Choose a file, otherwise processing fails.') }}
              </div>
            </div>

            <div v-if="!single && !draft.canvas_fill_background_enable && !draft.canvas_img_background_enable" class="text-caption">
              {{ $t('Without background, uncovered areas of the collage turn black.') }}
            </div>
          </q-tab-panel>

          <!-- ================= texts and images ================= -->
          <q-tab-panel name="elements" class="q-pa-sm q-gutter-y-sm">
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
                      >{{ element.font_size }} px @ {{ element.pos_x }},{{ element.pos_y
                      }}{{ element.rotate ? ` ⟲${element.rotate}°` : '' }}</q-item-label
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
                <q-btn
                  flat
                  round
                  dense
                  icon="sym_o_arrow_upward"
                  :disable="selectedElement === 0"
                  :aria-label="$t('Move up')"
                  @click="moveElement(-1)"
                >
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

                <div class="q-mt-sm">
                  <div class="text-caption">{{ $t('Opacity') }}: {{ Math.round(currentElement.opacity * 100) }} %</div>
                  <q-slider
                    dense
                    :min="0"
                    :max="1"
                    :step="0.05"
                    :model-value="currentElement.opacity"
                    @update:model-value="v => updateElement({ opacity: v ?? 1 })"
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
          </q-tab-panel>
        </q-tab-panels>
      </div>
    </div>
  </q-card>
</template>

<script setup lang="ts">
import { reactive, computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import cloneDeep from 'lodash/cloneDeep'
import { useCameraSample } from './useCameraSample'
import { frameOpening } from './preview'
import { useImage } from 'vue-konva'
import { useRefHistory, useLocalStorage } from '@vueuse/core'
import { useI18n } from 'vue-i18n'
import type { JsonSchema } from '@jsonforms/core'
import { useMediacollectionStore } from '@/stores/mediacollection-store'
import EditorCanvas from './EditorCanvas.vue'
import ColorInput from './ColorInput.vue'
import UserfileSelect from './UserfileSelect.vue'
import {
  type CollageMergeDefinition,
  type Processing,
  readLayout,
  writeLayout,
  userfileUrl,
  type SampleSource,
  type CanvasElement,
  type ImageElementConfig,
  type TextElementConfig,
  isImageElement,
  layoutDefaults,
  sanitizeDefinition,
  sanitizeElement,
} from './layout'

/**
 * Edit the layout visually, with a live preview using sample images:
 * position, size and rotation of the images, canvas size, background, overlay, texts and images on top.
 * Works on a copy; "apply" hands the result back to the config form, which is saved as usual.
 */

type SlotNumberKey = 'pos_x' | 'pos_y' | 'width' | 'height' | 'rotate' | 'pos_z'
type TextNumberKey = 'pos_x' | 'pos_y' | 'font_size' | 'rotate'
type ImageElementNumberKey = 'pos_x' | 'pos_y' | 'width' | 'height' | 'rotate'

// labels are translation keys
const SLOT_FIELDS: { key: SlotNumberKey; label: string; suffix?: string; min?: number }[] = [
  { key: 'pos_x', label: 'Position X', suffix: 'px', min: 0 },
  { key: 'pos_y', label: 'Position Y', suffix: 'px', min: 0 },
  { key: 'width', label: 'Width', suffix: 'px', min: 1 },
  { key: 'height', label: 'Height', suffix: 'px', min: 1 },
  { key: 'rotate', label: 'Rotation', suffix: '°' },
  { key: 'pos_z', label: 'Layer', min: 0 },
]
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

const { config, schema } = defineProps<{ config: Processing; schema: JsonSchema }>()
const { newImageElement, newMergeDefinition, newText } = layoutDefaults(schema)
const emit = defineEmits<{ apply: [config: Processing]; cancel: [] }>()

const { t } = useI18n()
const mediacollectionStore = useMediacollectionStore()

const single = !('merge_definition' in config)
const draft = ref(cloneDeep(readLayout(config)))
const { undo, redo, canUndo, canRedo } = useRefHistory(draft, { deep: true, capacity: 60, clone: value => cloneDeep(value) })
const zoom = ref(1)
const pan = ref(false)
const canvas = ref<InstanceType<typeof EditorCanvas> | null>(null)
function fit() {
  zoom.value = 1
  pan.value = false
  canvas.value?.reset()
}
const frameUrl = computed(() => (single && draft.value.canvas_img_front_enable ? (userfileUrl(draft.value.canvas_img_front_file) ?? '') : ''))
const [frame, status] = useImage(frameUrl)
const loadedFrame = computed(() => (frameUrl.value && status.value === 'loaded' ? frame.value : null))
const opening = computed(() => (loadedFrame.value ? frameOpening(loadedFrame.value) : null))
const { photo, cameraActive, capturing, capture, clearPhoto } = useCameraSample()
const sizeSource = computed(() => (single ? (loadedFrame.value ?? photo.value) : null))
const width = computed(() => sizeSource.value?.naturalWidth ?? draft.value.canvas_width)
const height = computed(() => sizeSource.value?.naturalHeight ?? draft.value.canvas_height)
const selected = ref<number | null>(draft.value.merge_definition.length ? 0 : null)
const selectedElement = ref<number | null>(null)
const tab = ref<'images' | 'canvas' | 'elements'>(single ? 'elements' : 'images')
watch(draft, () => {
  if (!current.value) selected.value = null
  if (!currentElement.value) selectedElement.value = null
})

const previewOnly = ref(false)
const showOutlines = useLocalStorage('collageEditorShowOutlines', true)
const showFront = ref(true)
const showElements = ref(true)
const snap = useLocalStorage('collageEditorSnap', true)
const keepAspect = useLocalStorage('collageEditorKeepAspect', true)
const sampleSource = useLocalStorage<SampleSource>('collageEditorSampleSource', 'placeholder')

const galleryImages = computed(() =>
  mediacollectionStore.collection.filter(item => item.media_type === 'image').map(item => `/media/preview/${item.id}?${item.revision}`)
)
// Persist only passive sources. Opening the editor must never trigger the shutter.
function selectSource(source: SampleSource) {
  clearPhoto()
  sampleSource.value = source
}
const sampleImages = computed(() => {
  if (photo.value) return [photo.value.src]
  return sampleSource.value === 'gallery' ? galleryImages.value : []
})
const sourceLabel = computed(() => {
  if (cameraActive.value) return t('Camera')
  return sampleImages.value.length ? t('From gallery') : t('Placeholders')
})

// ---------- images ----------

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

// ---------- texts and images ----------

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
  if (previewOnly.value) return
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
  return stack.reverse()
})
const apply = () => emit('apply', cloneDeep(writeLayout(config, draft.value)))

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  mediacollectionStore.initStore()
})
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<style lang="scss">
.action-editor {
  &__body,
  &__workspace {
    min-height: 0;
  }

  &__footer {
    container: editor-footer / inline-size;
    white-space: nowrap;
  }

  @container editor-footer (max-width: 575px) {
    &__source {
      display: none;
    }
  }

  @container editor-footer (max-width: 390px) {
    .q-btn .block {
      display: none;
    }
  }

  &__stage {
    min-width: 0;
  }

  &__panel {
    width: 380px;
    flex: none;
  }
}

@media (max-width: 900px) {
  .action-editor__body {
    flex-direction: column;
  }

  .action-editor__stage {
    flex: 1 1 55%;
  }

  .action-editor__panel {
    width: 100%;
    flex: 1 1 45%;
  }
}
</style>
