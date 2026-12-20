<template>
  <FilterSelect v-if="single" v-model="draft.image_filter" />
  <div>
    <div class="text-subtitle2">{{ !single ? $t('Canvas size') : sizeSource ? $t('Output size') : $t('Preview size') }}</div>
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
        :readonly="!!sizeSource"
        :min="1"
        :max="single && !sizeSource ? fullStillLength : undefined"
        :model-value="width"
        @update:model-value="v => (width = toInt(v, 1))"
      />
      <q-input
        class="col-6"
        dense
        filled
        type="number"
        :label="$t('Height')"
        suffix="px"
        :readonly="!!sizeSource"
        :min="1"
        :max="single && !sizeSource ? fullStillLength : undefined"
        :model-value="height"
        @update:model-value="v => (height = toInt(v, 1))"
      />
    </div>
    <div v-if="single" class="text-caption q-mt-xs">
      <template v-if="loadedFrame">{{ $t('Determined by the frame image.') }}</template>
      <template v-else-if="photo"
        >{{ $t('Camera') }} {{ photo.naturalWidth }} × {{ photo.naturalHeight }}<span v-if="resampling"> · {{ resampling }}</span></template
      >
      <template v-else>{{
        $t('Estimated size. Capture a photo for exact dimensions. Maximum side length is {limit} px.', { limit: fullStillLength })
      }}</template>
    </div>
  </div>

  <BackgroundSettings
    :allow-removal="single"
    v-model:remove-background="draft.capture_remove_background"
    v-model:fill-enabled="draft.canvas_fill_background_enable"
    v-model:color="draft.canvas_fill_background_color"
    v-model:image-enabled="draft.canvas_img_background_enable"
    v-model:image="draft.canvas_img_background_file"
  />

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
    <q-toggle
      v-if="single"
      dense
      class="q-mt-sm"
      v-model="draft.frameMirror"
      :disable="!draft.canvas_img_front_enable"
      :label="$t('Mirror frame in live view')"
    />
  </div>

  <div v-if="!single && !draft.canvas_fill_background_enable && !draft.canvas_img_background_enable" class="text-caption">
    {{ $t('Without background, uncovered areas of the collage turn black.') }}
  </div>

  <q-separator />
  <div>
    <q-toggle dense class="q-mb-sm" v-model="draft.watermark.enable" :label="$t('Watermark')" />
    <template v-if="draft.watermark.enable">
      <userfile-select
        v-model="draft.watermark.image"
        kind="image"
        :label="$t('Image file')"
        :hint="$t('The watermark covers the final image, including text and overlays.')"
      />
      <div v-if="!draft.watermark.image" class="text-caption text-negative">{{ $t('Choose a file, otherwise processing fails.') }}</div>
      <q-select
        v-model="draft.watermark.fill_method"
        class="q-mt-sm"
        dense
        filled
        options-dense
        emit-value
        map-options
        :label="$t('Fit watermark')"
        :options="[
          { value: 'cover', label: $t('Cover (crop to fill)') },
          { value: 'contain', label: $t('Contain (show entire image)') },
        ]"
      />
    </template>
  </div>
</template>
<script setup lang="ts">
import BackgroundSettings from './BackgroundSettings.vue'
import UserfileSelect from './UserfileSelect.vue'
import FilterSelect from './FilterSelect.vue'
import { useEditor } from './useEditor'
const { draft, single, photo, frameUrl, status, loadedFrame, opening, width, height, sizeSource, fullStillLength, resampling, toInt } = useEditor()
</script>
