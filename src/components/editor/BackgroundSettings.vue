<template>
  <div v-if="allowRemoval">
    <q-toggle v-model="removeBackground" dense :label="$t('Remove background')" />
    <div v-if="removeBackground" class="text-caption">{{ $t('Use Render preview to see the background removed.') }}</div>
  </div>
  <div>
    <q-toggle dense class="q-mb-sm" v-model="fillEnabled" :label="$t('Background color')" />
    <color-input v-model="color" :label="$t('Color')" :disable="!fillEnabled" />
  </div>
  <div>
    <q-toggle dense class="q-mb-sm" v-model="imageEnabled" :label="$t('Background image')" />
    <userfile-select
      v-model="image"
      kind="image"
      :label="$t('Image file')"
      :hint="allowRemoval ? $t('Fills transparent areas of the capture.') : $t('Fills the canvas behind the photos.')"
      :disable="!imageEnabled"
    />
    <div v-if="imageEnabled && !image" class="text-caption text-negative">
      {{ $t('Choose a file, otherwise processing fails.') }}
    </div>
  </div>
</template>
<script setup lang="ts">
import ColorInput from './ColorInput.vue'
import UserfileSelect from './UserfileSelect.vue'

defineProps<{ allowRemoval: boolean }>()
const removeBackground = defineModel<boolean>('removeBackground')
const fillEnabled = defineModel<boolean>('fillEnabled')
const color = defineModel<string | null>('color')
const imageEnabled = defineModel<boolean>('imageEnabled')
const image = defineModel<string | null>('image')
</script>
