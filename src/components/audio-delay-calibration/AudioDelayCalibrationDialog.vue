<template>
  <q-card flat class="audio-delay-calibration column no-wrap">
    <q-card-section class="row items-center no-wrap q-py-sm">
      <div class="text-h6 col">{{ $t('Calibrate audio delay') }}</div>
      <q-btn flat round dense icon="sym_o_close" :aria-label="$t('Close')" :disable="recording" @click="emit('close')" />
    </q-card-section>

    <!-- only this scrolls on a low screen, title and buttons stay visible -->
    <div class="col scroll">
      <q-stepper v-model="step" flat :contracted="$q.screen.lt.sm" class="audio-delay-calibration-stepper">
        <q-step :name="1" :title="$t('Test video')" icon="sym_o_qr_code_2" active-icon="sym_o_qr_code_2" :done="step > 1">
          <div class="audio-delay-calibration-scan column no-wrap flex-center text-center">
            <div class="q-mb-md">{{ $t('Scan the code with a phone and start the test video there. The phone needs internet.') }}</div>
            <template v-if="info">
              <qrcode-vue :value="info.docs_url" :size="200" :margin="2" level="M" render-as="svg" />
              <div class="text-caption full-width q-mt-sm" style="word-break: break-all">
                <a :href="info.docs_url" target="_blank" rel="noopener" class="text-primary">{{ info.docs_url }}</a>
              </div>
            </template>
            <q-banner v-if="failure" rounded class="bg-warning text-black">{{ failure }}</q-banner>
          </div>
        </q-step>

        <!-- preview and status side by side, the status is in view without scrolling -->
        <q-step :name="2" :title="$t('Recording')" icon="sym_o_mic" active-icon="sym_o_mic">
          <div class="row q-col-gutter-md">
            <div class="col-12 col-sm-6">
              <div class="q-mb-sm">{{ $t('Turn up the volume of the phone and hold its screen in front of the camera.') }}</div>
              <img
                ref="preview"
                src="/api/aquisition/stream.mjpg"
                :alt="$t('Live preview')"
                class="full-width rounded-borders audio-delay-calibration-preview"
              />
            </div>

            <div class="col-12 col-sm-6">
              <div class="q-mb-sm">{{ $t('Record. This takes about ten seconds and nothing is added to the gallery.') }}</div>
              <div class="text-caption q-mb-sm">{{
                $t(
                  'The photobooth records with the saved settings. Save changes to the camera settings first. The value is only valid for the camera and microphone in use now.'
                )
              }}</div>

              <div class="text-center q-my-md">
                <q-btn
                  no-caps
                  :outline="!!success"
                  color="primary"
                  icon="sym_o_mic"
                  :label="measurement || problem ? $t('Record again') : $t('Start recording')"
                  :loading="recording"
                  :disable="!info"
                  @click="record"
                />
              </div>

              <template v-if="recording">
                <q-linear-progress :value="progress" :indeterminate="progress >= 1" size="8px" class="q-mb-sm" />
                <div>{{ progress >= 1 ? $t('Analyzing …') : $t('Recording, keep the phone in front of the camera …') }}</div>
              </template>

              <q-banner v-else-if="success" rounded class="bg-positive text-white">
                <div>{{ success.heard }}</div>
                <div>{{ $t('Audio Delay should be {value} ms.', { value: success.audioDelay }) }}</div>
              </q-banner>

              <q-banner v-else-if="problem" rounded class="bg-warning text-black">{{ problem }}</q-banner>
            </div>
          </div>
        </q-step>
      </q-stepper>
    </div>

    <q-card-actions>
      <q-btn v-if="step === 2" no-caps flat icon="sym_o_arrow_left" :label="$t('BTN_LABEL_BACK')" :disable="recording" @click="back" />
      <q-space />
      <q-btn v-if="step === 1" no-caps color="primary" :label="$t('Continue')" :disable="!info" @click="step = 2" />
      <q-btn
        v-else
        no-caps
        :flat="!success"
        :color="success ? 'primary' : undefined"
        :label="$t('Apply')"
        :disable="!success"
        @click="emit('apply', success!.audioDelay)"
      />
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

const step = ref(1)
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

// otherwise the browser keeps loading the stream of the removed preview
const stopPreview = () => preview.value?.removeAttribute('src')

function back() {
  stopPreview()
  step.value = 1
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
  stopPreview()
})
</script>

<style scoped>
/* the same size for both steps */
.audio-delay-calibration {
  width: 760px;
  max-width: 95vw;
  height: 520px; /* the dialog limits it to the screen height */
}

@media (max-width: 599px) {
  .audio-delay-calibration {
    height: 100vh;
  }
}

.audio-delay-calibration-scan {
  min-height: 330px;
}

/* a lower header and less padding than Quasar's default, for screens of 600px height */
.audio-delay-calibration-stepper :deep(.q-stepper__tab) {
  min-height: 56px;
  padding-top: 8px;
  padding-bottom: 8px;
}

.audio-delay-calibration-stepper :deep(.q-stepper__step-inner) {
  padding: 8px 16px;
}

.audio-delay-calibration-preview {
  max-height: 40vh;
  object-fit: contain;
  background: #000;
}
</style>
