<template>
  <q-card flat class="column no-wrap" style="width: 640px; max-width: 95vw">
    <q-card-section class="row items-center no-wrap">
      <div class="text-h6 col">{{ $t('Calibrate audio delay') }}</div>
      <q-btn flat round dense icon="sym_o_close" :aria-label="$t('Close')" :disable="recording" @click="emit('close')" />
    </q-card-section>

    <!-- only this scrolls on a low screen, title and buttons stay visible -->
    <div class="scroll">
      <q-card-section class="q-pt-none">
        <div class="q-mb-sm">{{ $t('1. Scan the code with a phone and start the test video there. The phone needs internet.') }}</div>
        <div v-if="info" class="text-center">
          <qrcode-vue :value="info.docs_url" :size="160" :margin="2" level="M" render-as="svg" />
          <div class="text-caption" style="word-break: break-all">
            <a :href="info.docs_url" target="_blank" rel="noopener" class="text-primary">{{ info.docs_url }}</a>
          </div>
        </div>
      </q-card-section>

      <q-card-section class="q-pt-none">
        <div class="q-mb-sm">{{ $t('2. Turn up the volume of the phone and hold its screen in front of the camera.') }}</div>
        <img
          ref="preview"
          src="/api/aquisition/stream.mjpg"
          :alt="$t('Live preview')"
          class="full-width rounded-borders audio-delay-calibration-preview"
        />
      </q-card-section>

      <q-card-section class="q-pt-none">
        <div class="q-mb-sm">{{ $t('3. Record. This takes about ten seconds and nothing is added to the gallery.') }}</div>
        <div class="text-caption q-mb-sm">{{
          $t(
            'The photobooth records with the saved settings. Save changes to the camera settings first. The value is only valid for the camera and microphone in use now.'
          )
        }}</div>

        <template v-if="recording">
          <q-linear-progress :value="progress" :indeterminate="progress >= 1" size="8px" class="q-mb-sm" />
          <div>{{ progress >= 1 ? $t('Analyzing …') : $t('Recording, keep the phone in front of the camera …') }}</div>
        </template>

        <q-banner v-else-if="success" rounded class="bg-positive text-white">
          <div>{{ success.heard }}</div>
          <div>{{ $t('Audio Delay should be {value} ms.', { value: success.audioDelay }) }}</div>
        </q-banner>

        <q-banner v-else-if="problem" rounded class="bg-warning text-black">{{ problem }}</q-banner>
      </q-card-section>
    </div>

    <q-card-actions align="right">
      <q-btn no-caps flat :label="$t('BTN_LABEL_CANCEL')" :disable="recording" @click="emit('close')" />
      <q-btn
        no-caps
        :flat="!!success"
        color="primary"
        :label="measurement || problem ? $t('Record again') : $t('Start recording')"
        :loading="recording"
        :disable="!info"
        @click="record"
      />
      <q-btn v-if="success" no-caps color="primary" :label="$t('Apply')" @click="emit('apply', success.audioDelay)" />
    </q-card-actions>
  </q-card>
</template>

<script setup lang="ts">
import QrcodeVue from 'qrcode.vue'
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { AudioDelayInfo, AudioDelayMeasurement } from '@/dto/generated'
import { _fetch } from '@/util/fetch_api'

const emit = defineEmits<{ close: []; apply: [audioDelay: number] }>()
const { t } = useI18n()
const URL_API = '/api/admin/audio-delay-calibration'

const info = ref<AudioDelayInfo>()
const measurement = ref<AudioDelayMeasurement>()
const failure = ref('')
const recording = ref(false)
const progress = ref(0)
const preview = useTemplateRef<HTMLImageElement>('preview')
let timer: ReturnType<typeof setInterval> | undefined

const success = computed(() => {
  const { audio_delay, offset_ms } = measurement.value ?? {}
  if (audio_delay == null || offset_ms == null) return null
  const heard =
    offset_ms >= 0
      ? t('The sound is heard {ms} ms after the picture.', { ms: offset_ms })
      : t('The sound is heard {ms} ms before the picture.', { ms: -offset_ms })
  return { audioDelay: audio_delay, heard }
})

const problem = computed(() => {
  if (failure.value) return failure.value
  const ms = Math.abs(measurement.value?.offset_ms ?? 0)
  switch (measurement.value?.reason) {
    case 'no_microphone':
      return t('The microphone delivered no sound. Start the test video with the volume turned up, or check the sound settings of the system.')
    case 'no_sound':
      return t('The test video was not heard. Start it on the phone and turn up the volume.')
    case 'other_sound':
      return t('The sound does not match the test video. Keep the room quiet and try again.')
    case 'no_screen':
      return t('No flashing screen was found. Hold the screen of the phone in front of the camera.')
    case 'too_few_flashes':
      return t('The flashes were seen too rarely. Keep the whole screen in the picture.')
    case 'inconsistent':
      return t('The single measurements do not agree. Hold the phone still and try again.')
    case 'out_of_range':
      return t('Sound and picture are {ms} ms apart, more than the setting can compensate.', { ms })
    default:
      return ''
  }
})

async function request(method: 'GET' | 'POST') {
  const response = await _fetch(URL_API, { method })
  if (response.status === 409) throw new Error(t('The photobooth is busy.'))
  if (!response.ok) throw new Error(t('Error: {status}', { status: `${response.status} ${response.statusText}` }))
  return response.json()
}

async function record() {
  measurement.value = undefined
  failure.value = ''
  recording.value = true
  progress.value = 0
  const expected = (info.value!.seconds + 1) * 1000 // the camera gets a second to wake up
  const started = Date.now()
  timer = setInterval(() => (progress.value = Math.min(1, (Date.now() - started) / expected)), 100)

  try {
    measurement.value = await request('POST')
  } catch (error) {
    failure.value = error instanceof Error ? error.message : String(error)
  } finally {
    clearInterval(timer)
    recording.value = false
  }
}

onMounted(async () => {
  try {
    info.value = await request('GET')
  } catch (error) {
    failure.value = error instanceof Error ? error.message : String(error)
  }
})

onBeforeUnmount(() => {
  clearInterval(timer)
  // otherwise the browser keeps loading the stream
  preview.value?.removeAttribute('src')
})
</script>

<style scoped>
.audio-delay-calibration-preview {
  max-height: 35vh;
  object-fit: contain;
  background: #000;
}
</style>
