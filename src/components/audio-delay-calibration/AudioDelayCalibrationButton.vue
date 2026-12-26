<template>
  <q-btn
    no-caps
    outline
    color="primary"
    icon="sym_o_tune"
    class="q-mt-sm"
    :label="$t('Calibrate audio delay with a phone')"
    :disable="disabled"
    @click="open = true"
  />
  <q-dialog v-model="open" persistent>
    <audio-delay-calibration-dialog v-if="open" @close="open = false" @apply="apply" />
  </q-dialog>
</template>

<script setup lang="ts">
import { defineAsyncComponent, ref } from 'vue'

const AudioDelayCalibrationDialog = defineAsyncComponent(() => import('./AudioDelayCalibrationDialog.vue'))
defineProps<{ disabled?: boolean }>()
const emit = defineEmits<{ apply: [audioDelay: number] }>()
const open = ref(false)

function apply(audioDelay: number) {
  emit('apply', audioDelay)
  open.value = false
}
</script>
