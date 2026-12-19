<template>
  <q-layout id="standalone-layout" view="hHh lpR fFf">
    <q-page-container>
      <router-view />

      <!-- in main layout (main app) always show the back button-->
      <ReturnButton v-if="isSubPage" @trigger-return="$router.back()"></ReturnButton>
    </q-page-container>
  </q-layout>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import ReturnButton from '@/components/ReturnButton.vue'
import { useKeyboardNavigation } from '@/util/keyboardNavigation'

// navigate the ui by arrow keys and enter (active only in main and standalone layout, not admin).
// keyboard triggers are not listened to in standalone mode, so all keys are available for navigation.
useKeyboardNavigation({ triggersActive: false })

const route = useRoute()
const isSubPage = computed(() => route.matched.length > 1 && route.matched[0].path != route.matched[1].path)
</script>
