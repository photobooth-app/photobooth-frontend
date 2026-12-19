<template>
  <div v-if="control.visible">
    <dispatch-renderer
      :schema="fieldSchema"
      :uischema="anyOfRenderInfos.uischema"
      :path="control.path"
      :renderers="control.renderers"
      :cells="control.cells"
      :enabled="control.enabled"
      :rootSchema="control.rootSchema"
    />
  </div>
</template>

<script lang="ts">
import type { CombinatorSubSchemaRenderInfo, JsonSchema } from '@jsonforms/core'
import { createCombinatorRenderInfos, type ControlElement } from '@jsonforms/core'
import { DispatchRenderer, rendererProps, type RendererProps, useJsonFormsAnyOfControl } from '@jsonforms/vue'
import { defineComponent } from 'vue'
import { useQuasarControl } from '../util'

export default defineComponent({
  name: 'NullableRenderer',
  components: { DispatchRenderer },
  props: {
    ...rendererProps<ControlElement>(),
  },
  setup(props: RendererProps<ControlElement>) {
    return useQuasarControl(useJsonFormsAnyOfControl(props))
  },
  computed: {
    // Preserve nullability for the inner control. JSON Forms validates the original anyOf.
    fieldSchema(): JsonSchema {
      const { anyOf, ...field } = this.control.schema
      const value = anyOf!.find(schema => schema.type !== 'null')!
      const schema = { ...field, ...value } as JsonSchema
      if (typeof value.type === 'string') schema.type = [value.type, 'null']
      return schema
    },

    anyOfRenderInfos(): CombinatorSubSchemaRenderInfo {
      const result = createCombinatorRenderInfos(
        this.control.schema.anyOf!,
        this.control.rootSchema,
        'anyOf',
        this.control.uischema,
        this.control.path,
        this.control.uischemas
      )
      return result.find(info => info.uischema && info.schema.type !== 'null')!
    },
  },
})
</script>
