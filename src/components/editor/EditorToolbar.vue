<template>
  <q-toolbar class="bg-green text-white">
    <q-icon name="sym_o_dashboard_customize" />
    <q-toolbar-title shrink class="text-subtitle1 q-pr-none">{{ single ? $t('Image editor') : $t('Collage editor') }}</q-toolbar-title>
    <q-space />
    <q-btn dense flat icon="sym_o_undo" :disable="!canUndo" :aria-label="$t('Undo')" @click="undo"><q-tooltip>{{ $t('Undo') }}</q-tooltip></q-btn>
    <q-btn dense flat icon="sym_o_redo" :disable="!canRedo" :aria-label="$t('Redo')" @click="redo"><q-tooltip>{{ $t('Redo') }}</q-tooltip></q-btn>
    <q-space />
    <RenderPreview />
    <q-btn dense flat icon="sym_o_tune" :aria-label="$t('TITLE_LOCAL_UI_SETTINGS')">
      <q-tooltip>{{ $t('TITLE_LOCAL_UI_SETTINGS') }}</q-tooltip>
      <q-menu class="no-shadow" anchor="bottom middle" self="top middle" :offset="[0, 8]">
        <div class="row q-pa-md" style="width: min(460px, 94vw)">
          <div class="column col-12 col-sm-4 q-gutter-y-md">
            <q-toggle v-model="previewOnly" dense :label="$t('Preview only')" />
            <q-toggle v-model="showOutlines" dense :disable="previewOnly" :label="$t('Outlines')" />
            <q-toggle v-model="showFront" dense :disable="!draft.canvas_img_front_enable" :label="$t('Overlay')" />
            <q-toggle v-model="showWatermark" dense :disable="!draft.watermark.enable" :label="$t('Watermark')" />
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
    <q-btn dense flat no-caps :aria-label="$t('BTN_LABEL_CANCEL')" :label="$t('BTN_LABEL_CANCEL')" @click="$emit('cancel')" />
    <q-btn
      dense
      unelevated
      no-caps
      color="white"
      text-color="green-9"
      class="q-ml-sm q-px-sm"
      :aria-label="$t('Apply')"
      :label="$t('Apply')"
      @click="$emit('apply')"
    />
  </q-toolbar>
</template>
<script setup lang="ts">
import { useEditor } from './useEditor'
import RenderPreview from './RenderPreview.vue'
const { single, draft, canUndo, canRedo, undo, redo, previewOnly, showOutlines, showElements, showFront, showWatermark, snap, keepAspect } =
  useEditor()
defineEmits<{ apply: []; cancel: [] }>()
</script>
