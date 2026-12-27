<template>
  <q-page id="multicam-page" padding>
    <q-card flat class="q-pa-md q-mb-md">
      <q-card-section>
        <div class="text-h5">{{ $t('Multicamera Tools') }}</div>
      </q-card-section>
      <q-card-section>
        <p>{{ $t('adminmulticampage.intro') }}</p>
        <p>{{ $t('adminmulticampage.paragraph1') }}</p>
        <p>{{ $t('adminmulticampage.paragraph2') }}</p>

        <div class="q-gutter-sm q-px-none">
          <q-btn
            outline
            no-caps
            color="green"
            href="https://photobooth-app.org/wigglegramcamera/"
            target="_blank"
            icon-right="sym_o_open_in_new"
            :label="$t('Learn more')"
          >
          </q-btn>
        </div>
      </q-card-section>
      <q-card-actions class="q-gutter-sm q-px-none" align="right">
        <q-btn
          no-caps
          outline
          color="red"
          :label="$t('Delete calibration data')"
          @click="remoteProcedureCall('/api/admin/multicamera/calibration', 'DELETE')"
        />
      </q-card-actions>
    </q-card>
    <div>
      <q-card v-if="multicamNodes.length == 0" flat class="q-pa-md q-mb-md">
        <div class="text-h5">
          {{ $t('Calibrate') }}
          <q-badge color="negative" align="top"><q-icon name="sym_o_error" color="white" size="15px" /> </q-badge>
        </div>

        <p>{{ $t('The tool is not available, because there is no multicamera enabled in the camera section.') }}</p>
      </q-card>

      <q-stepper v-else v-model="step" vertical animated flat class="q-pa-md q-mb-md">
        <div class="text-h5">{{ $t('Calibrate') }}</div>

        <q-step :name="0" :title="$t('Set your calibration target')" icon="sym_o_target" :done="step > 0">
          <p>{{ $t('adminmulticampage.step0.paragraph1') }}</p>
          <p>{{ $t('adminmulticampage.step0.paragraph2') }}</p>

          <q-card flat>
            <q-card-section>
              <div class="text-h6">{{ $t('ChAruCo Board Parameter') }}</div>
            </q-card-section>

            <q-card-section class="q-pt-none">
              <div class="row no-wrap q-gutter-x-md">
                <q-input v-model="charucoBoardDefinition.squares_x" :label="$t('Squares X')" />
                <q-input v-model="charucoBoardDefinition.squares_y" :label="$t('Squares Y')" />
              </div>
              <div class="row no-wrap q-gutter-x-md">
                <q-input v-model="charucoBoardDefinition.square_length_mm" :label="$t('Square Length (mm)')" />
                <q-input v-model="charucoBoardDefinition.marker_length_mm" :label="$t('Marker Length (mm)')" />
              </div>
            </q-card-section>
          </q-card>

          <q-stepper-navigation>
            <div class="row">
              <div class="col q-gutter-sm">
                <q-btn color="accent" no-caps :label="$t('Generate your ChAruCo board')" @click="dialogCharucoGenerator = true" />
              </div>
              <div class="col q-gutter-sm" align="right">
                <q-btn no-caps @click="step = 1" color="green" :label="$t('Start')" icon-right="sym_o_arrow_right" />
              </div>
            </div>
          </q-stepper-navigation>
        </q-step>

        <q-step :name="1" :title="$t('Preflight check before starting the calibration')" icon="sym_o_verified" :done="step > 1">
          <p>{{ $t('adminmulticampage.step1.paragraph1') }}</p>
          <p>{{ $t('adminmulticampage.step1.paragraph2') }}</p>
          <p>{{ $t('adminmulticampage.step1.paragraph3') }}</p>

          <q-markup-table flat bordered>
            <thead>
              <tr>
                <th class="text-left">{{ $t('Stream') }}</th>
                <th class="text-left">{{ $t('Device Description') }}</th>
                <th class="text-left">{{ $t('Index/Device-Id') }}</th>
                <th class="text-left">{{ $t('Address') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(node, idx) in multicamNodes" :key="idx">
                <td class="text-left">
                  <q-img
                    style="width: 200px"
                    fit="contain"
                    :src="`/api/aquisition/stream.mjpg?backend_id=${configurationStore.configuration.cameras.backend_multicam_id}&index_subdevice=${idx}`"
                  />
                </td>
                <td class="text-left">{{ node.description }}</td>
                <td class="text-left">{{ idx }}</td>
                <td class="text-left">{{ node.address }}</td>
              </tr>
            </tbody>
          </q-markup-table>

          <q-stepper-navigation>
            <div class="row">
              <div class="col q-gutter-sm">
                <q-btn flat no-caps color="green" :label="$t('Configure backends')" icon-right="sym_o_open_in_new" to="/admin/config" />
              </div>
              <div class="col q-gutter-sm" align="right">
                <q-btn flat no-caps @click="step = 0" color="green" :label="$t('BTN_LABEL_BACK')" icon="sym_o_arrow_left" />
                <q-btn no-caps @click="step = 2" color="green" :label="$t('Continue')" icon-right="sym_o_arrow_right" />
              </div>
            </div>
          </q-stepper-navigation>
        </q-step>

        <q-step :name="2" :title="$t('Capture images for calibration')" icon="sym_o_camera" :done="step > 2">
          <p>{{ $t('adminmulticampage.step2.paragraph1') }}</p>
          <p>{{ $t('adminmulticampage.step2.paragraph2') }}</p>

          <q-btn no-caps class="q-mb-md" @click="capture" color="accent" :label="$t('Capture')" :loading="loading" />

          <div>
            <q-scroll-area class="q-mb-md" style="height: 220px; width: 100%" v-for="(node, node_idx) in multicamNodes" :key="node_idx">
              <div style="height: 100%" class="col">
                <div style="height: 20px">{{ $t('Camera Index/Device-Id:') }} {{ node_idx }}</div>

                <div style="height: 200px" class="row no-wrap">
                  <!-- Live Preview -->
                  <q-card style="width: 250px; height: 100%" class="q-pa-sm" flat>
                    <q-img
                      fit="contain"
                      :src="`/api/aquisition/stream.mjpg?backend_id=${configurationStore.configuration.cameras.backend_multicam_id}&index_subdevice=${node_idx}`"
                    />

                    <q-card-actions align="right">
                      <q-btn flat round color="primary" icon="sym_o_camera" @click="capture" :loading="loading" />
                    </q-card-actions>
                  </q-card>

                  <!-- Captured Images -->
                  <q-card v-for="(image, image_idx) in images[node_idx]" :key="image" style="width: 250px; height: 100%" class="q-pa-sm" flat>
                    <q-img loading="lazy" fit="contain" :src="imagePreviews[image]" />

                    <q-card-actions align="right">
                      <q-btn flat round color="red" icon="sym_o_delete" @click="removeImage(node_idx, image_idx)" />
                      <q-btn flat round color="primary" icon="sym_o_download" @click="downloadImage(image)" />
                    </q-card-actions>
                  </q-card>
                </div>
              </div>
            </q-scroll-area>
          </div>

          <q-stepper-navigation>
            <div class="row">
              <div class="col q-gutter-sm">
                <q-btn no-caps @click="capture" color="accent" :label="$t('Capture')" :loading="loading" />
              </div>
              <div class="col q-gutter-sm" align="right">
                <q-btn flat no-caps @click="step = 1" color="green" :label="$t('BTN_LABEL_BACK')" icon="sym_o_arrow_left" />
                <q-btn no-caps @click="step = 3" color="green" :label="$t('Continue')" :disable="images.length == 0" icon-right="sym_o_arrow_right" />
              </div>
            </div>
          </q-stepper-navigation>
        </q-step>

        <q-step :name="3" :title="$t('Calculate the new calibration data')" icon="sym_o_calculate" :done="step > 3">
          <p>{{ $t('adminmulticampage.step3.paragraph1') }}</p>
          <p>{{ $t('adminmulticampage.step3.paragraph2') }}</p>

          <q-stepper-navigation>
            <div class="row">
              <div class="col q-gutter-sm">
                <q-btn no-caps color="accent" :disable="images.length == 0" :label="$t('Calculate')" @click="postCalibration" :loading="loading" />
              </div>
              <div class="col q-gutter-sm" align="right">
                <q-btn no-caps flat @click="step = 2" color="green" :label="$t('BTN_LABEL_BACK')" icon="sym_o_arrow_left" />
                <q-btn no-caps @click="step = 4" color="green" :label="$t('Continue')" icon-right="sym_o_arrow_right" />
              </div>
            </div>
          </q-stepper-navigation>
        </q-step>

        <q-step :name="4" :title="$t('Confirm the result')" icon="sym_o_flag">
          <p>{{ $t('adminmulticampage.step4.paragraph1') }}</p>
          <p>{{ $t('adminmulticampage.step4.paragraph2') }}</p>

          <q-img v-if="wigglegramResult" :src="wigglegramResult" :alt="$t('Wigglegram')" style="max-width: 600px; max-height: 400px" fit="contain" />

          <q-stepper-navigation>
            <div class="row">
              <div class="col q-gutter-sm">
                <q-btn no-caps color="accent" :label="$t('Capture and create wigglegram')" @click="captureCreateWigglegram" :loading="loading" />
              </div>
              <div class="col q-gutter-sm" align="right">
                <q-btn no-caps flat @click="step = 3" color="green" :label="$t('BTN_LABEL_BACK')" icon="sym_o_arrow_left" />
              </div>
            </div>
          </q-stepper-navigation>
        </q-step>
      </q-stepper>
    </div>

    <q-dialog v-model="dialogCharucoGenerator">
      <charuco-generator :charucoBoardDefinition="charucoBoardDefinition"></charuco-generator>
    </q-dialog>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef } from 'vue'
import { useObjectUrl } from '@vueuse/core'
import { remoteProcedureCall, _fetch } from '@/util/fetch_api'

import { useConfigurationStore } from '@/stores/configuration-store'
import type { CalibrationRequest, CharucoBoardDefinition, WigglecamNodes } from '@/dto/generated'
import CharucoGenerator from '@/components/CharucoGenerator.vue'
import { Notify } from 'quasar'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const configurationStore = useConfigurationStore()

const dialogCharucoGenerator = ref(false)
const charucoBoardDefinition = ref<CharucoBoardDefinition>({
  squares_x: 14,
  squares_y: 9,
  square_length_mm: 20,
  marker_length_mm: 15,
})
const images = ref<string[][]>([])
const imagePreviews = ref<Record<string, string>>({})
const step = ref(0)
const loading = ref(false)
const wigglegram = shallowRef<Blob>()
const wigglegramResult = useObjectUrl(wigglegram)
const controller = new AbortController()
const { signal } = controller

async function loadImagePreview(image: string): Promise<string> {
  const existing = imagePreviews.value[image]
  if (existing) {
    return existing
  }

  const response = await _fetch(`/api/admin/multicamera/file/${image}`, { signal })
  if (!response.ok) {
    throw new Error(t('Error loading image: {status}', { status: `${response.status} ${response.statusText}` }))
  }

  const blob = await response.blob()
  signal.throwIfAborted()
  // Another request for the same image may have finished while loading.
  return (imagePreviews.value[image] ??= URL.createObjectURL(blob))
}

function removeImage(nodeIdx: number, imageIdx: number) {
  const [removed] = images.value[nodeIdx].splice(imageIdx, 1)
  if (removed && imagePreviews.value[removed]) {
    URL.revokeObjectURL(imagePreviews.value[removed])
    delete imagePreviews.value[removed]
  }
}

async function downloadImage(image: string) {
  try {
    const objectUrl = await loadImagePreview(image)
    const link = document.createElement('a')
    link.href = objectUrl
    link.download = image.split('/').pop() || 'multicam.jpg'
    link.click()
  } catch (err) {
    if (signal.aborted) return
    console.error('Error downloading multicam image:', err)
    Notify.create({
      message: String(err),
      caption: t('Request error'),
      color: 'negative',
    })
  }
}

onBeforeUnmount(() => {
  controller.abort()
  Object.values(imagePreviews.value).forEach(url => URL.revokeObjectURL(url))
})

async function capture() {
  try {
    loading.value = true
    const res = await _fetch('/api/aquisition/multicam', { signal })
    if (!res.ok) {
      throw new Error(`Error capturing multicam images: ${res.status} ${res.statusText}`)
    }
    const data: string[] = await res.json() // one image per camera

    await Promise.all(
      data.map(async img => {
        try {
          await loadImagePreview(img)
        } catch (err) {
          if (!signal.aborted) console.error('Error loading multicam preview:', err)
        }
      })
    )

    if (images.value.length === 0) {
      images.value = data.map(img => [img])
    } else {
      data.forEach((img, i) => images.value[i].unshift(img)) // add new to the beginning of the array
    }
  } catch (err) {
    if (!signal.aborted) console.error('Error capturing multicam images:', err)
  } finally {
    loading.value = false
  }
}

async function postCalibration() {
  try {
    loading.value = true

    const res = await _fetch('/api/admin/multicamera/calibration', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        filess_in: images.value,
        board_definition: charucoBoardDefinition.value,
      } satisfies CalibrationRequest),
    })
    const result = await res.json()
    console.log('Calibration result:', result)
    if (!res.ok) {
      throw new Error(t('Server returned code {status}: {detail}', { status: res.status, detail: result['detail'] }))
    }

    Notify.create({
      message: t('Calibration finished and saved.'),
      color: 'positive',
    })
  } catch (err) {
    console.error('Error posting calibration:', err)
    console.warn(err)

    Notify.create({
      message: String(err),
      caption: t('Error posting the calibration data'),
      color: 'negative',
    })
  } finally {
    loading.value = false
  }
}

// GET the image with fetch
async function captureCreateWigglegram() {
  try {
    loading.value = true

    const response = await _fetch('/api/admin/multicamera/result', {
      method: 'GET',
      signal,
    })

    if (!response.ok) {
      const err_msg = await response.json()
      throw new Error(t('Request failed: {detail}', { detail: err_msg['detail'] }))
    }

    wigglegram.value = await response.blob()
  } catch (err: unknown) {
    if (signal.aborted) return
    wigglegram.value = undefined
    console.warn(err)

    Notify.create({
      message: String(err),
      caption: t('Error creating the wigglegram'),
      color: 'negative',
    })
  } finally {
    loading.value = false
  }
}
const multicamNodes = computed<WigglecamNodes[]>(() => {
  const cameras = configurationStore.configuration.cameras
  const backend = cameras?.group_backends?.find(entry => entry.enabled && entry.id === cameras.backend_multicam_id)?.backend_config
  return backend?.backend_type === 'Wigglecam' ? backend.devices : []
})
</script>
