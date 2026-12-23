<template>
  <q-card flat square class="action-editor column no-wrap">
    <EditorToolbar @cancel="emit('cancel')" @apply="apply" />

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
            :sample-image="photo?.src"
            :editable="!previewOnly"
            :show-outlines="showOutlines"
            :show-watermark="showWatermark"
            :show-front="showFront"
            :show-elements="showElements"
            :snap="snap"
            :keep-aspect="keepAspect"
          />
        </div>
        <q-separator />
        <EditorFooter @fit="fit" />
      </div>

      <q-separator :vertical="$q.screen.width > 900" />
      <div class="action-editor__panel column no-wrap">
        <q-tabs v-model="tab" dense no-caps inline-label align="justify" indicator-color="primary">
          <q-tab name="canvas" icon="sym_o_wallpaper" :label="$t('Canvas')" />
          <q-tab v-if="!single" name="images" icon="sym_o_photo_library" :label="$t('Images')" />
          <q-tab name="elements" icon="sym_o_text_fields" :label="$t('Elements')" />
        </q-tabs>
        <q-separator />

        <q-tab-panels v-model="tab" animated class="col">
          <!-- ================= canvas ================= -->
          <q-tab-panel name="canvas" class="q-pa-sm q-gutter-y-sm">
            <CanvasPanel />
          </q-tab-panel>

          <!-- ================= images ================= -->
          <q-tab-panel v-if="!single" name="images" class="q-pa-sm q-gutter-y-sm">
            <CapturesPanel />
          </q-tab-panel>

          <!-- ================= texts and images ================= -->
          <q-tab-panel name="elements" class="q-pa-sm q-gutter-y-sm">
            <ElementsPanel />
          </q-tab-panel>
        </q-tab-panels>
      </div>
    </div>
  </q-card>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import cloneDeep from 'lodash/cloneDeep'
import type { Schema } from '@/components/schema-form/schema'
import { type Processing, writeLayout } from './layout'
import { provideEditor } from './useEditor'
import EditorToolbar from './EditorToolbar.vue'
import EditorFooter from './EditorFooter.vue'
import EditorCanvas from './EditorCanvas.vue'
import CanvasPanel from './CanvasPanel.vue'
import CapturesPanel from './CapturesPanel.vue'
import ElementsPanel from './ElementsPanel.vue'
const { config, schema } = defineProps<{ config: Processing; schema: Schema }>()
const emit = defineEmits<{ apply: [config: Processing]; cancel: [] }>()
const {
  draft,
  single,
  tab,
  width,
  height,
  opening,
  selected,
  selectedElement,
  hiddenLayers,
  lockedLayers,
  showElements,
  showFront,
  showWatermark,
  showOutlines,
  snap,
  keepAspect,
  previewOnly,
  zoom,
  pan,
  photo,
} = provideEditor(config, schema)
const canvas = ref<InstanceType<typeof EditorCanvas> | null>(null)
function fit() {
  zoom.value = 1
  pan.value = false
  canvas.value?.reset()
}
const apply = () => emit('apply', cloneDeep(writeLayout(config, draft.value)))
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
