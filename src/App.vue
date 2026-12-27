<template>
  <div :class="`route-name-${String($route.name) ?? 'undefined'}`">
    <router-view v-if="initialInitDone" />
    <q-dialog v-model="showConnectionOverlay" persistent>
      <connection-overlay />
    </q-dialog>
    <global-on-screen-keyboard />
    <global-keyboard-navigation />
  </div>
</template>

<script lang="ts">
import { useI18n } from 'vue-i18n'
</script>

<script setup lang="ts">
import { ref, watch, computed, onBeforeMount } from 'vue'
import { useMainStore } from '@/stores/main-store'
import { useStateStore } from '@/stores/state-store'
import { useConfigurationStore } from '@/stores/configuration-store'
import { useMediacollectionStore } from '@/stores/mediacollection-store'
import ConnectionOverlay from './components/ConnectionOverlay.vue'
import GlobalOnScreenKeyboard from './components/GlobalOnScreenKeyboard.vue'
import GlobalKeyboardNavigation from './components/GlobalKeyboardNavigation.vue'
import { useQuasar } from 'quasar'
import type { EventSourceStatus } from '@vueuse/core'
import { useEventListener, useEventSource } from '@vueuse/core'
const { t } = useI18n()

console.log('frontend build date', import.meta.env.BUILD_DATE)

const store = useMainStore()
const stateStore = useStateStore()
const configurationStore = useConfigurationStore()
const mediacollectionStore = useMediacollectionStore()
const connected = ref(false)
const initialInitDone = ref(false)
const $q = useQuasar()

const showConnectionOverlay = computed(() => {
  return !connected.value
})
onBeforeMount(async () => {
  console.log('app created, waiting for stores to init first dataset')
  await Promise.all([configurationStore.initStore(), mediacollectionStore.initStore()])

  if (!configurationStore.isLoaded || !mediacollectionStore.isLoaded) {
    $q.notify({
      message: t('Error loading the data from the server to initialize the app! Check the browser console for errors.'),
      color: 'negative',
      icon: 'sym_o_error',
      timeout: 0,
    })
    return
  }

  open()
  initialInitDone.value = true

  console.log('data initialization finished')
})

const { status, error, eventSource, open } = useEventSource('/api/sse', [], {
  autoReconnect: {
    retries: -1,
    delay: 1000,
  },
  immediate: false,
})

watch(error, err => {
  if (err) {
    console.error('SSE error:', err)
  }
})
let hasConnected = false
watch(status, (stat: EventSourceStatus, _, onCleanup) => {
  console.info('SSE connection status now', stat)
  connected.value = stat === 'OPEN'
  if (!connected.value) return

  // The event stream does not replay gallery changes missed while offline.
  if (hasConnected) {
    const controller = new AbortController()
    onCleanup(() => controller.abort())
    void mediacollectionStore.initStore(true, controller.signal)
  }
  hasConnected = true
})

useEventListener<MessageEvent>(eventSource, 'LogRecord', evt => {
  store.logrecords = [JSON.parse(evt.data), ...store.logrecords.slice(0, 199)]
})

useEventListener<MessageEvent>(eventSource, 'TranslateableFrontendNotification', evt => {
  const _notification = JSON.parse(evt.data)
  console.log(_notification)

  $q.notify({
    // eslint-disable-next-line @intlify/vue-i18n/no-dynamic-keys
    message: t('translatedFrontendNotifications.' + _notification['message_key'], _notification['context_data']),
    color: _notification['color'] || 'info',
    icon: _notification['icon'] ? `sym_o_${_notification['icon']}` : 'sym_o_info',
    spinner: _notification['spinner'] || false,
    actions: [
      {
        icon: 'sym_o_close',
        color: 'white',
        round: true,
      },
    ],
  })
})

useEventListener<MessageEvent>(eventSource, 'ProcessStateinfo', evt => {
  const _procinfo = JSON.parse(evt.data)
  console.log('ProcessStateinfo', _procinfo)
  if (Object.keys(_procinfo).length === 0 && _procinfo.constructor === Object) {
    stateStore.$reset()
  } else {
    Object.assign(stateStore, _procinfo)
  }
})

useEventListener<MessageEvent>(eventSource, 'DbInsert', evt => {
  const _mediaitem = JSON.parse(evt.data)
  console.log('received new item to add to collection:', _mediaitem)
  mediacollectionStore.addMediaitem(_mediaitem)
})

useEventListener<MessageEvent>(eventSource, 'DbUpdate', evt => {
  const _mediaitem = JSON.parse(evt.data)
  console.log('received item to update in collection:', _mediaitem)
  mediacollectionStore.updateMediaitem(_mediaitem)
})

useEventListener<MessageEvent>(eventSource, 'DbRemove', evt => {
  const _mediaitem = JSON.parse(evt.data)
  console.log('received request to remove item from collection:', _mediaitem)
  mediacollectionStore.removeMediaitem(_mediaitem)
})

useEventListener<MessageEvent>(eventSource, 'DbClear', () => {
  console.log('collection was cleared, reloading')
  void mediacollectionStore.reloadCollection()
})

useEventListener<MessageEvent>(eventSource, 'OnetimeInformationRecord', evt => {
  Object.assign(store.information_onetime, JSON.parse(evt.data))
})

useEventListener<MessageEvent>(eventSource, 'IntervalInformationRecord', evt => {
  Object.assign(store.information_interval, JSON.parse(evt.data))
})
</script>
