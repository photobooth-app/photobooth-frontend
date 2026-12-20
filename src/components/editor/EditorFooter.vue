<template>
  <div class="action-editor__footer row no-wrap items-center justify-center q-gutter-x-xs q-py-xs">
    <LayersMenu />
    <q-btn flat dense no-caps :disable="capturing" :aria-label="[$t('Sample images'), sourceLabel].join(', ')">
      <q-icon :name="cameraActive ? 'sym_o_photo_camera' : 'sym_o_photo_library'" />
      <span class="action-editor__source q-ml-xs">{{ sourceLabel }}</span>
      <q-icon class="action-editor__source" name="sym_o_arrow_drop_down" />
      <q-tooltip>{{ $t('Sample images') }} · {{ sourceLabel }}</q-tooltip>
      <q-menu anchor="top middle" self="bottom middle">
        <q-list dense style="max-width: 260px">
          <q-item v-close-popup clickable :active="!cameraActive" @click="clearPhoto">
            <q-item-section>{{ $t('Placeholders') }}</q-item-section>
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
    <q-btn dense flat no-caps icon="sym_o_fit_screen" :aria-label="$t('Fit')" :label="$t('Fit')" @click="$emit('fit')" />
  </div>
</template>
<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import LayersMenu from './LayersMenu.vue'
import { useEditor } from './useEditor'
const { cameraActive, capturing, capture, clearPhoto, width, height, zoom, pan } = useEditor()
const { t } = useI18n()
const sourceLabel = computed(() => (cameraActive.value ? t('Camera') : t('Placeholders')))
defineEmits<{ fit: [] }>()
</script>
