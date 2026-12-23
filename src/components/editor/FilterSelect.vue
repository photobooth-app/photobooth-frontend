<template>
  <q-select
    v-model="filter"
    filled
    dense
    options-dense
    :options="options"
    :label="$t('Image filter')"
    :hint="filter && filter !== 'original' ? $t('Use Render preview to see the filter applied.') : undefined"
  />
</template>
<script setup lang="ts">
import { computed } from 'vue'
import type { Schema } from '@/components/schema-form/schema'
import type { PluginFilters } from '@/dto/generated'
import { useEditor } from './useEditor'

const filter = defineModel<PluginFilters>()
const { schema, single } = useEditor()
const options = computed(() => {
  const source = single ? schema : (schema.properties?.merge_definition?.items as Schema)
  const field = source?.properties?.image_filter
  return field?.enum ?? field?.oneOf?.map(option => option.const) ?? ['original']
})
</script>
