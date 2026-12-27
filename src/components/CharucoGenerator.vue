<template>
  <q-card style="min-width: 450px; max-height: 80vh; max-width: 80vh" flat>
    <q-card-section>
      <div class="text-h6">{{ $t('ChAruCo Board Generator') }}</div>
    </q-card-section>

    <q-card-section class="q-pt-none">
      <div class="row no-wrap q-gutter-x-md">
        <q-input v-model="charucoBoardDefinitionModel.squares_x" :label="$t('Squares X')" />
        <q-input v-model="charucoBoardDefinitionModel.squares_y" :label="$t('Squares Y')" />
      </div>
      <div class="row no-wrap q-gutter-x-md">
        <q-input v-model="charucoBoardDefinitionModel.square_length_mm" :label="$t('Square Length (mm)')" />
        <q-input v-model="charucoBoardDefinitionModel.marker_length_mm" :label="$t('Marker Length (mm)')" />
      </div>
    </q-card-section>

    <q-card-actions align="right" class="text-primary">
      <q-btn no-caps flat :label="$t('BTN_LABEL_CANCEL')" v-close-popup />
      <q-btn color="green" no-caps :label="$t('Generate')" @click="postBoardDefinition" :loading="loading" />
    </q-card-actions>

    <q-card-section v-if="imageUrl">
      <q-img :src="imageUrl" :alt="$t('ChArUco board')" style="max-width: 600px; max-height: 400px" fit="contain" />
    </q-card-section>
  </q-card>
</template>

<script setup lang="ts">
import { _fetch } from '@/util/fetch_api'
import { onBeforeUnmount, ref, shallowRef } from 'vue'
import { useObjectUrl } from '@vueuse/core'
import type { CharucoBoardDefinition } from '@/dto/generated'
import { Notify } from 'quasar'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const props = withDefaults(defineProps<{ charucoBoardDefinition: CharucoBoardDefinition }>(), {
  charucoBoardDefinition: () => ({
    squares_x: 14,
    squares_y: 9,
    square_length_mm: 20,
    marker_length_mm: 15,
  }),
})

// Copy props once into an internal model
const charucoBoardDefinitionModel = ref<CharucoBoardDefinition>({ ...props.charucoBoardDefinition })
const board = shallowRef<Blob>()
const imageUrl = useObjectUrl(board)
const controller = new AbortController()
onBeforeUnmount(() => controller.abort())
const loading = ref(false)

// GET the image with fetch
async function postBoardDefinition() {
  try {
    loading.value = true

    const response = await _fetch('/api/admin/multicamera/calibration/charuco', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(charucoBoardDefinitionModel.value),
    })

    if (!response.ok) {
      const err_msg = await response.json()
      throw new Error(t('Request failed: {detail}', { detail: err_msg['detail'] }))
    }

    board.value = await response.blob()
  } catch (err: unknown) {
    if (controller.signal.aborted) return
    board.value = undefined
    console.warn(err)

    Notify.create({
      message: String(err),
      caption: t('Error generating the board'),
      color: 'negative',
    })
  } finally {
    loading.value = false
  }
}
</script>
