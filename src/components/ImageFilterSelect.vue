<template>
  <q-select v-model="filter" filled hide-bottom-space :bottom-slots="unavailable" :options="options" :hint="unavailable ? undefined : hint">
    <template v-if="unavailable" #hint>
      <span role="status">
        <q-icon name="sym_o_warning" color="warning" />
        {{ $t('Filter “{filter}” is unavailable. Photos will be processed without it.', { filter }) }}
      </span>
    </template>
  </q-select>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ options: string[]; hint?: string }>()
const filter = defineModel<string>()
const unavailable = computed(() => !!filter.value && !props.options.includes(filter.value))
</script>
