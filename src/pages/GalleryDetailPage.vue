<template>
  <q-layout view="hhh Lpr ffr" @click="headercountdowntimer = false">
    <div v-if="currentMediaitem" class="fixed-full">
      <!-- v-if above is guard to hide all content that would fail if no currentMediaitem is avail -->
      <q-header class="bg-primary text-white">
        <HeaderCountdownTimer
          v-if="headercountdowntimer"
          :duration="configurationStore.configuration.uisettings.AUTOCLOSE_NEW_ITEM_ARRIVED"
          @trigger-timeout="$router.push({ path: '/' })"
        ></HeaderCountdownTimer>
      </q-header>

      <q-dialog v-if="showFilter" v-model="openFilterDialog">
        <q-card style="min-width: 550px; min-height: 400px; max-width: 90vw; max-height: 90vh" flat>
          <!-- TOP BAR -->
          <q-card-section class="row items-center q-pb-none">
            <q-space />
            <div class="text-h6">{{ $t('Choose your filter') }}</div>
            <q-space />
            <q-btn icon="sym_o_close" flat round v-close-popup />
          </q-card-section>

          <!-- MAIN Q-CARD TO LAYOUT THE FILTER DIALOG -->
          <q-card-section>
            <!-- FILTER DIALOG CONTENT -->
            <FilterCards
              v-if="openFilterDialog"
              :id="currentMediaitem.id"
              :available-filter="available_filter"
              @trigger-apply-filter="doApplyFilter"
            ></FilterCards>
          </q-card-section>
        </q-card>
      </q-dialog>

      <q-page-container class="q-pa-none galleryimagedetail full-height">
        <q-page class="full-height">
          <template v-if="itemPresenterMode">
            <MediaItemPreviewViewer
              :item="currentMediaitem"
              :is-processing="processingItemIds.includes(currentMediaitem.id)"
              style="user-select: none"
            />
          </template>
          <template v-else>
            <PageCarouselView
              :mediaitem-id="currentMediaitem.id"
              :sliced-images="mediacollectionStore.collection"
              :processing-item-ids="processingItemIds"
              @trigger-changed-item="onCarouselChange"
            />
          </template>

          <q-page-sticky position="top-right" class="q-ma-lg" v-if="configurationStore.configuration.uisettings.gallery_show_qrcode">
            <PageQrCode
              :urls="qrShareUrls"
              :text-above="configurationStore.configuration.uisettings.qrcode_text_above"
              :text-below="configurationStore.configuration.uisettings.qrcode_text_below"
              :linkQrCodes="configurationStore.configuration.uisettings.qrcode_link_codes"
            />
          </q-page-sticky>

          <PageToolbar
            :item="currentMediaitem"
            :show-filter="configurationStore.configuration.uisettings.gallery_show_filter"
            :enable-filter="filterEnabled(currentMediaitem.media_type)"
            :show-share="
              configurationStore.configuration.uisettings.gallery_show_shareprint && configurationStore.configuration.share.sharing_enabled
            "
            :share-buttons="shareButtons"
            :show-delete="props.itemPresenterMode || configurationStore.configuration.uisettings.gallery_show_delete"
            :show-download="configurationStore.configuration.uisettings.gallery_show_download"
            :image_number="currentMediaitemNumber"
            :images_total="mediacollectionStore.collection_number_of_items"
            :last-action-trigger-button="
              itemPresenterMode && configurationStore.configuration.uisettings.itempresenter_show_trigger_last_action_again
                ? lastActionTriggerButton
                : null
            "
            @trigger-toggle-display-filter="openFilterDialog = !openFilterDialog"
            @trigger-delete-mediaitem="doDeleteItem"
            @trigger-share-action="doShareAction"
            @trigger-action="invokeAction"
          ></PageToolbar>

          <q-dialog v-model="showDialogShareActionWithParameters">
            <PageShareParameters
              v-if="selectedShare"
              :parameters="selectedShare.processing.parameters ?? []"
              :parameters_dialog_caption="selectedShare.processing.parameters_dialog_caption ?? 'Make your choice!'"
              :parameters_dialog_action_icon="selectedShare.processing.parameters_dialog_action_icon ?? 'print'"
              :parameters_dialog_action_label="selectedShare.processing.parameters_dialog_action_label ?? 'GO'"
              :action_id="selectedShareId"
              @trigger-share-action-with-parameters="doShareActionWithParameters"
            >
            </PageShareParameters>
          </q-dialog>
        </q-page>
      </q-page-container>
    </div>
    <div v-else>
      <!-- usually not visible but if page is called with wrong id or the page was not closed after an item is deleted -->
      <ItemNotAvailableError />
    </div>
  </q-layout>
</template>

<script lang="ts">
import { useI18n } from 'vue-i18n'
</script>

<script setup lang="ts">
import type { UiTrigger } from '@/dto/generated'
import { useMainStore } from '@/stores/main-store'
import { useConfigurationStore } from '@/stores/configuration-store'
import { useMediacollectionStore } from '@/stores/mediacollection-store'
import { ref, onBeforeMount, onBeforeUnmount, computed, onMounted, watch } from 'vue'
import { default as PageShareParameters } from '@/components/mediaviewer/PageShareParameters.vue'
import { default as PageToolbar } from '@/components/mediaviewer/PageToolbar.vue'
import { default as HeaderCountdownTimer } from '@/components/mediaviewer/HeaderCountdownTimer.vue'
import { default as FilterCards } from '@/components/mediaviewer/FilterCards.vue'
import { default as PageQrCode } from '@/components/mediaviewer/PageQrCode.vue'
import { default as PageCarouselView } from '@/components/mediaviewer/PageCarouselView.vue'
import ItemNotAvailableError from '@/components/ItemNotAvailableError.vue'
import { useRouter, useRoute } from 'vue-router'
import { useQuasar } from 'quasar'
import { type ShareSchema } from '@/components/ShareTriggerButtons.vue'
import { remoteProcedureCall, _fetch } from '@/util/fetch_api.js'
import { default as MediaItemPreviewViewer } from '@/components/MediaItemPreviewViewer.vue'

const { t } = useI18n()
const $q = useQuasar()
const route = useRoute('mediaviewer')
const router = useRouter()
const mainStore = useMainStore()
const configurationStore = useConfigurationStore()
const mediacollectionStore = useMediacollectionStore()
const selectedMediaitemId = ref<string | null>(null)
const openFilterDialog = ref(false)
const headercountdowntimer = ref(false) // likely not used here, move to newitempresenter and approval...
const pendingFilters = ref<string[]>([])
const processingItemIds = computed(() => pendingFilters.value)
let unmounted = false
const showDialogShareActionWithParameters = ref(false)
const selectedShareId = ref('')
const selectedShare = computed(() => configurationStore.configuration.share.actions.find(action => action.id === selectedShareId.value))
const available_filter = ref([])
const qrShareUrls = ref<string[]>([])
const props = defineProps<{
  startTimer: boolean
  itemPresenterMode?: boolean
}>()

onBeforeMount(() => {
  selectedMediaitemId.value = route.params.id as string
  getAvailableFilter()
})
watch(route, to => {
  selectedMediaitemId.value = to.params.id as string
})
const cancelCountdownOnKeydown = () => {
  headercountdowntimer.value = false
}
onMounted(() => {
  headercountdowntimer.value = props.startTimer
  if (props.startTimer) {
    // capture phase catches keys even on controls like QBtn or ReturnButton outside this layout
    window.addEventListener('keydown', cancelCountdownOnKeydown, { capture: true })
  }
})
onBeforeUnmount(() => {
  unmounted = true
  window.removeEventListener('keydown', cancelCountdownOnKeydown, { capture: true })
})
const onCarouselChange = (newMediaitemId: string | number) => {
  selectedMediaitemId.value = newMediaitemId as string
}
const currentMediaitem = computed(() => (selectedMediaitemId.value ? getMediaitemById(selectedMediaitemId.value) : null))

const lastActionTriggerButton = computed<UiTrigger | null>(() => {
  const last = mainStore.lastAction
  if (!last || configurationStore.actionTargets.get(last.action_id) !== 'capture') return null
  return { ...last, title: t('Take one more!'), enabled: true }
})

// Clear the previous code on selection change. Only the new request is debounced.
watch(
  [() => currentMediaitem.value?.id, () => currentMediaitem.value?.revision, () => configurationStore.configuration.uisettings.gallery_show_qrcode],
  ([id, , showQrCode], _, onCleanup) => {
    qrShareUrls.value = []
    if (!id || !showQrCode) return

    const controller = new AbortController()
    const { signal } = controller
    const timer = setTimeout(async () => {
      try {
        const response = await _fetch(`/api/share/download/${id}`, { signal })
        if (!response.ok) throw new Error(`${response.status} ${response.statusText}`)
        const urls = await response.json()
        if (!signal.aborted) qrShareUrls.value = urls
      } catch (error) {
        if (!signal.aborted) console.warn(error)
      }
    }, 600)

    onCleanup(() => {
      clearTimeout(timer)
      controller.abort()
    })
  },
  { immediate: true }
)

const currentMediaitemNumber = computed(() => {
  return mediacollectionStore.collection.findIndex(mediaitem => mediaitem.id == selectedMediaitemId.value) + 1
})
const showFilter = computed(() => {
  if (!currentMediaitem.value) return false
  return configurationStore.configuration.uisettings.gallery_show_filter && filterEnabled(currentMediaitem.value.media_type)
})
const shareButtons = computed<ShareSchema[]>(() =>
  configurationStore.configuration.triggers.buttons.flatMap(button => {
    const target = configurationStore.actionTargets.get(button.action_id)
    if (!target || target === 'capture' || !button.enabled) return []
    return [{ ...button, handles_images_only: target.handles_images_only ?? false }]
  })
)
const getMediaitemById = (id: string) => {
  return mediacollectionStore.collection.find(mediaitem => mediaitem.id == id)
}

const filterEnabled = (media_type: string) => {
  return ['image'].includes(media_type)
}

const getAvailableFilter = async () => {
  try {
    const response = await _fetch('/api/filter/')

    available_filter.value = await response.json()
    console.log(available_filter.value)
  } catch (error) {
    console.warn(error)
  }
}
const doApplyFilter = async (id: string, filter: string) => {
  // close filter dialog
  openFilterDialog.value = false
  if (pendingFilters.value.includes(id)) return

  pendingFilters.value.push(id)

  try {
    const response = await _fetch(`/api/filter/${id}?filter=${encodeURIComponent(filter)}`, { method: 'PATCH' })
    if (!response.ok) {
      throw new Error('Server returned ' + response.status)
    }
  } catch (err) {
    console.error(err)

    if (!unmounted) {
      const msg = err instanceof Error ? err.message : String(err)
      $q.notify({
        message: msg,
        caption: t('Request error'),
        color: 'negative',
      })
    }
  } finally {
    if (!unmounted) pendingFilters.value = pendingFilters.value.filter(pendingId => pendingId !== id)
  }
}
const doDeleteItem = (id: string) => {
  selectedMediaitemId.value = null
  mediacollectionStore.deleteItem(id)
  router.back()
}
const doShareAction = (action_id: string) => {
  const target = configurationStore.actionTargets.get(action_id)
  if (!target || target === 'capture') return
  if (target.processing.ask_user_for_parameter_input) {
    selectedShareId.value = action_id
    showDialogShareActionWithParameters.value = true
  } else {
    // there are no parameters from user required here -> go on and use default values without further questions
    remoteProcedureCall(`/api/share/actions/${selectedMediaitemId.value}/${action_id}`, 'POST')
  }
}
const doShareActionWithParameters = async (action_id: string, input_data: unknown) => {
  showDialogShareActionWithParameters.value = false
  try {
    const response = await _fetch(`/api/share/actions/${selectedMediaitemId.value}/${action_id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input_data),
    })
    console.log(response)
    if (!response.ok) {
      throw new Error(`Network error:${response.status} ${response.statusText}}`)
    }
  } catch (error) {
    console.error(error)
    const msg = error instanceof Error ? error.message : String(error)
    $q.notify({
      message: msg,
      caption: t('Request error'),
      color: 'negative',
    })
  }
}
const invokeAction = (trigger: UiTrigger) => {
  remoteProcedureCall(`/api/actions/${trigger.action_id}`)
}
</script>
