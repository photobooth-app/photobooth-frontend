<template>
  <q-btn
    size="sm"
    unelevated
    color="primary"
    icon="sym_o_dashboard_customize"
    :disable="disabled"
    :aria-label="$t('Open layout editor')"
    @click.stop="open = true"
    @keydown.stop
    @keyup.stop
  >
    <q-tooltip>{{ $t('Open layout editor') }}</q-tooltip>
  </q-btn>
  <q-dialog v-model="open" maximized persistent transition-show="fade" transition-hide="fade">
    <action-editor v-if="open" :config="config" :schema="schema" @cancel="open = false" @apply="apply" />
  </q-dialog>
</template>

<script setup lang="ts">
import { defineAsyncComponent, ref } from 'vue'
import type { Schema } from '@/components/schema-form/schema'
import type { Processing } from './layout'

const ActionEditor = defineAsyncComponent(() => import('./ActionEditor.vue'))
defineProps<{ schema: Schema; config: Processing; disabled?: boolean }>()
const emit = defineEmits<{ apply: [config: Processing] }>()
const open = ref(false)

function apply(config: Processing) {
  emit('apply', config)
  open.value = false
}
</script>
