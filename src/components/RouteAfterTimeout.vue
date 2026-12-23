<template>
  <div><!-- empty --></div>
</template>

<script setup lang="ts">
import { useIdle, useIntervalFn, useTimestamp } from '@vueuse/core'
import { computed, watch, onBeforeUnmount } from 'vue'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const $q = useQuasar()
const props = defineProps({
  timeoutMs: {
    /* timeout after which route is pushed */
    type: Number,
    required: true,
  },
  warningMessage: {
    type: String,
    default: undefined,
  },
  warningTimeMs: {
    type: Number,
    default: 10000,
  },
})

const { idle, lastActive } = useIdle(props.timeoutMs)
const now = useTimestamp({ scheduler: cb => useIntervalFn(cb, 1000) })
const remainingTime = computed(() => props.timeoutMs - (now.value - lastActive.value))
const showWarning = computed(() => props.warningTimeMs > remainingTime.value)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let warningPopup: any = null

const emit = defineEmits<{
  onTimeout: []
}>()

function showNotification() {
  warningPopup = $q.notify({
    progress: true,
    message: props.warningMessage ?? t('MSG_WARN_BEFORE_IDLE_TIMEOUT'),
    type: 'info',
    multiLine: true,
    timeout: remainingTime.value,
  })
}

function hideNotification() {
  if (warningPopup) {
    //programatically close: https://quasar.dev/quasar-plugins/notify/#programmatically-closing
    warningPopup() // this will close the notification
  }
}

onBeforeUnmount(() => {
  hideNotification()
})

watch(showWarning, showWarningValue => {
  // does not fire if showWarning is initially true because warningTimeMs > timeoutMs
  if (showWarningValue) {
    showNotification()
  } else {
    hideNotification()
  }
})

watch(idle, idleValue => {
  if (idleValue) {
    hideNotification()
    emit('onTimeout')
  }
})
</script>
