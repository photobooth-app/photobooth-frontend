<template>
  <q-input v-model="model" dense filled :label="label" :disable="disable">
    <template #prepend>
      <q-icon name="sym_o_fullscreen_portrait" :style="{ color: model ?? 'transparent' }" />
    </template>
    <template #append>
      <q-icon name="sym_o_colorize" class="cursor-pointer">
        <q-popup-proxy cover transition-show="scale" transition-hide="scale">
          <q-color v-model="model" no-header-tabs format-model="hex" />
        </q-popup-proxy>
      </q-icon>
    </template>
  </q-input>
</template>

<script setup lang="ts">
/** Color field with picker, value is a hex color like the backend expects. */
const model = defineModel<string | null | undefined>()
defineProps<{ label?: string; disable?: boolean }>()
</script>
