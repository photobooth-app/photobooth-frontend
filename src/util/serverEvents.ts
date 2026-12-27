// The connection to the backend's event stream and what each event does in the app.

import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useQuasar } from 'quasar'
import { useEventListener, useEventSource } from '@vueuse/core'
import { useMainStore } from '@/stores/main-store'
import { useStateStore } from '@/stores/state-store'
import { useConfigurationStore } from '@/stores/configuration-store'
import { useMediacollectionStore } from '@/stores/mediacollection-store'
import type {
  MediaitemPublic,
  SseEventIntervalInformationRecord,
  SseEventLogRecord,
  SseEventOnetimeInformationRecord,
  SseEventProcessStateinfo,
  SseEventTranslateableFrontendNotification,
} from '@/dto/generated'

// The data each event carries.
type ServerEvents = {
  DbInsert: MediaitemPublic
  DbUpdate: MediaitemPublic
  DbRemove: MediaitemPublic
  DbClear: object
  ConfigChanged: object
  ProcessStateinfo: SseEventProcessStateinfo | Record<string, never>
  LogRecord: SseEventLogRecord
  OnetimeInformationRecord: SseEventOnetimeInformationRecord
  IntervalInformationRecord: SseEventIntervalInformationRecord
  TranslateableFrontendNotification: SseEventTranslateableFrontendNotification
}

export function useServerEvents() {
  const { t } = useI18n()
  const $q = useQuasar()
  const mainStore = useMainStore()
  const stateStore = useStateStore()
  const mediacollectionStore = useMediacollectionStore()
  const configurationStore = useConfigurationStore()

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

  // a failed request keeps the configuration loaded before
  function reloadConfiguration() {
    configurationStore.refreshPublicConfig().catch(error => console.error('Failed to reload configuration', error))
  }

  watch(status, (stat, _, onCleanup) => {
    console.info('SSE connection status now', stat)
    if (stat !== 'OPEN') return

    // The event stream does not replay missed changes: those while offline, and on the first
    // connection those since the data was loaded.
    reloadConfiguration()
    const controller = new AbortController()
    onCleanup(() => controller.abort())
    void mediacollectionStore.initStore(true, controller.signal)
  })

  function on<K extends keyof ServerEvents>(name: K, handler: (data: ServerEvents[K]) => void) {
    useEventListener<MessageEvent<string>>(eventSource, name, evt => {
      const data = JSON.parse(evt.data)
      console.debug('SSE', name, data)
      handler(data)
    })
  }

  function showNotification(notification: SseEventTranslateableFrontendNotification) {
    $q.notify({
      // eslint-disable-next-line @intlify/vue-i18n/no-dynamic-keys
      message: t('translatedFrontendNotifications.' + notification.message_key, notification.context_data),
      color: notification.color || 'info',
      icon: notification.icon ? `sym_o_${notification.icon}` : 'sym_o_info',
      spinner: notification.spinner || false,
      actions: [
        {
          icon: 'sym_o_close',
          color: 'white',
          round: true,
        },
      ],
    })
  }

  on('DbInsert', mediacollectionStore.addMediaitem)
  on('DbUpdate', mediacollectionStore.updateMediaitem)
  on('DbRemove', mediacollectionStore.removeMediaitem)
  on('DbClear', mediacollectionStore.reloadCollection)
  on('ConfigChanged', reloadConfiguration)
  on('ProcessStateinfo', stateStore.applyStateinfo)
  on('LogRecord', mainStore.addLogRecord)
  on('OnetimeInformationRecord', info => Object.assign(mainStore.information_onetime, info))
  on('IntervalInformationRecord', info => Object.assign(mainStore.information_interval, info))
  on('TranslateableFrontendNotification', showNotification)

  return { connected: computed(() => status.value === 'OPEN'), open }
}
