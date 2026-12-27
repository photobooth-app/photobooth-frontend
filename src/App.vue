<template>
  <div :class="`route-name-${String($route.name) ?? 'undefined'}`">
    <router-view v-if="initialInitDone" />
    <q-dialog :model-value="!connected" persistent>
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
import { ref, onBeforeMount } from 'vue'
import { useConfigurationStore } from '@/stores/configuration-store'
import { useMediacollectionStore } from '@/stores/mediacollection-store'
import ConnectionOverlay from './components/ConnectionOverlay.vue'
import GlobalOnScreenKeyboard from './components/GlobalOnScreenKeyboard.vue'
import GlobalKeyboardNavigation from './components/GlobalKeyboardNavigation.vue'
import { useQuasar } from 'quasar'
import { useServerEvents } from '@/util/serverEvents'
const { t } = useI18n()

console.log('frontend build date', import.meta.env.BUILD_DATE)

const configurationStore = useConfigurationStore()
const mediacollectionStore = useMediacollectionStore()
const initialInitDone = ref(false)
const $q = useQuasar()
const { connected, open: connectServerEvents } = useServerEvents()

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

  connectServerEvents()
  initialInitDone.value = true

  console.log('data initialization finished')
})
</script>
