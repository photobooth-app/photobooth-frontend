<template>
  <q-page-sticky position="bottom" id="gallery-toolbar" class="toolbar" v-if="item">
    <div class="q-mb-lg action-buttons col">
      <div class="q-pa-md row flex flex-center">
        <q-btn
          v-if="showDelete"
          stack
          rounded
          class="q-mr-sm action-button action-button-delete col-auto glass-effect"
          color="primary"
          no-caps
          icon="sym_o_delete"
          :label="$t('BTN_LABEL_GALLERY_DELETE')"
          @click="askDelete"
        />

        <q-btn
          v-if="showFilter && enableFilter"
          stack
          no-caps
          rounded
          color="primary"
          class="q-mr-sm action-button action-button-filter col-auto glass-effect"
          icon="sym_o_filter"
          :label="$t('BTN_LABEL_GALLERY_FILTER')"
          @click="invokeToggleDisplayFilter"
        />
        <q-btn
          v-if="showDownload"
          stack
          no-caps
          rounded
          color="primary"
          class="q-mr-sm action-button action-button-download col-auto glass-effect"
          icon="sym_o_download"
          :label="$t('BTN_LABEL_GALLERY_DOWNLOAD')"
          @click="openURL(`/sharepage/#?url=${encodeURIComponent(mediaUrl)}`)"
        />
        <ShareTriggerButtons
          v-if="showShare"
          :triggers="shareButtons"
          :current-item-is-image="isPrintableImage(item.processed)"
          @trigger-action="invokeShareAction"
        ></ShareTriggerButtons>

        <FrontpageTriggerButtons
          v-if="lastActionTriggerButton"
          class="q-ml-md"
          :triggers="[lastActionTriggerButton]"
          @trigger-action="invokeAction"
        ></FrontpageTriggerButtons>
      </div>

      <div class="q-mr-sm row flex flex-center">
        <q-badge color="grey-8" class="q-mr-xs" v-if="props.image_number && props.images_total">
          <q-icon name="sym_o_tag" color="white" class="q-mr-xs" />
          {{
            $t('LABEL_ELEMENT_X_OF_Y', {
              no: props.image_number,
              total: props.images_total,
            })
          }}
        </q-badge>
      </div>
    </div>
  </q-page-sticky>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { openURL } from 'quasar'
import { useI18n } from 'vue-i18n'
import { default as ShareTriggerButtons, type ShareSchema } from '../ShareTriggerButtons.vue'
import { default as FrontpageTriggerButtons } from '../FrontpageTriggerButtons.vue'
import type { MediaitemPublic, UiTrigger } from '@/dto/generated'
import { confirm } from '@/util/confirm'
import { isPrintableImage } from '@/util/media_is_type'

const { t } = useI18n()

const props = defineProps<{
  item: MediaitemPublic
  image_number?: number
  images_total?: number
  showDownload: boolean
  showDelete: boolean
  showFilter: boolean
  showShare: boolean
  shareButtons: ShareSchema[]
  enableFilter: boolean
  lastActionTriggerButton: UiTrigger | null
}>()

const emit = defineEmits<{
  triggerShareAction: [action_id: string]
  triggerToggleDisplayFilter: []
  triggerDeleteMediaitem: [id: string]
  triggerAction: [trigger: UiTrigger]
  closeEvent: [] // from quasar
}>()

function invokeShareAction(action_id: string) {
  emit('triggerShareAction', action_id)
}

function invokeToggleDisplayFilter() {
  emit('triggerToggleDisplayFilter')
}

function invokeDeleteMediaitem(id: string) {
  emit('triggerDeleteMediaitem', id)
}

async function askDelete() {
  const id = props.item.id // another item may show up while the dialog is open
  const confirmed = await confirm({
    cardId: 'gallery-confirm-delete-dialog',
    icon: 'sym_o_delete',
    message: t('MSG_CONFIRM_DELETE_IMAGE'),
    ok: t('BTN_LABEL_DELETE_IMAGE'),
  })
  if (!confirmed) return
  invokeDeleteMediaitem(id)
  emit('closeEvent')
}

function invokeAction(trigger: UiTrigger) {
  emit('triggerAction', trigger)
}

const mediaUrl = computed(() => `/media/full/${props.item.id}?rev=${props.item.revision}`)
</script>

<style lang="sass"></style>
