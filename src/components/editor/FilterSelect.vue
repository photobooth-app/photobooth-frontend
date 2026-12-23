<template>
  <ImageFilterSelect
    v-model="filter"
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
import ImageFilterSelect from '@/components/ImageFilterSelect.vue'
import { useEditor } from './useEditor'

const filter = defineModel<string>()
const { schema, single } = useEditor()
const options = computed(() => {
  const source = single ? schema : (schema.properties?.merge_definition?.items as Schema)
  const field = source?.properties?.image_filter
  return field?.ui_schema_extra?.filter_options ?? field?.enum?.map(String) ?? field?.oneOf?.map(option => String(option.const)) ?? ['original']
})
</script>
