<template>
  <control-wrapper v-bind="controlWrapper" :styles="styles" :is-focused="isFocused" :applied-options="appliedOptions">
    <q-select
      :id="control.id + '-input'"
      :model-value="control.data"
      filled
      :class="styles.control.input"
      :disable="!control.enabled"
      :autofocus="appliedOptions.focus"
      :error-message="control.errors"
      :error="control.errors != ''"
      @input-value="onChange"
      @focus="isFocused = true"
      @blur="((isFocused = false), (availableOptions = []))"
      use-input
      hide-selected
      fill-input
      input-debounce="100"
      :options="filteredOptions"
      @filter="filterFn"
      @filter-abort="abortFilterFn"
    >
      <template v-slot:no-option>
        <q-item>
          <q-item-section class="text-grey">{{ $t('No results') }}</q-item-section>
        </q-item>
      </template>
    </q-select>
  </control-wrapper>
</template>

<script lang="ts">
import type { ControlElement, JsonSchema } from '@jsonforms/core'
import { defineComponent, ref } from 'vue'
import { rendererProps, useJsonFormsControl, type RendererProps } from '@jsonforms/vue'
import { default as ControlWrapper } from './ControlWrapper.vue'
import { useQuasarControl } from '../util'
import { _fetch } from '../../../util/fetch_api'

function hasListApi(schema: JsonSchema): schema is JsonSchema & { list_api: string } {
  return typeof (schema as any).list_api === 'string' && (schema as any).list_api.length > 0
}

// optional fields (e.g. `FilePath | None` in the backend) allow null, which means "no file selected".
// AnyOfOptionalRenderer removes the null type from the schema and marks it as `nullable` instead.
function schemaAllowsNull(schema: JsonSchema & { nullable?: boolean }): boolean {
  if (schema.nullable === true) return true
  if (schema.type === 'null' || (Array.isArray(schema.type) && schema.type.includes('null'))) return true
  return [...(schema.anyOf ?? []), ...(schema.oneOf ?? [])].some(subschema => schemaAllowsNull(subschema))
}

export default defineComponent({
  name: 'StringAutosuggestControlRenderer',
  components: { ControlWrapper },
  props: {
    ...rendererProps<ControlElement>(),
  },
  computed: {},
  setup(props: RendererProps<ControlElement>) {
    const availableOptions = ref<string[]>([])
    const filteredOptions = ref<string[]>([])
    const jsonFormsControl = useJsonFormsControl(props)
    const schema = jsonFormsControl.control.value.schema
    const nullable = schemaAllowsNull(schema)

    // an empty input means "nothing selected": send null for optional fields instead of an empty string,
    // because the backend validates "" as a path (pointing to the working directory) and rejects it
    const adaptValue = (value: string | null | undefined) => (nullable && (value === '' || value === null || value === undefined) ? null : value)
    const useControl = useQuasarControl(jsonFormsControl, adaptValue, 300)

    if (!hasListApi(schema)) {
      throw new Error('StringAutosuggestControlRenderer used without list_api')
    }

    return {
      ...useControl,
      filteredOptions,
      availableOptions,

      async filterFn(val: string, update: (fn: () => void) => void) {
        // on first filter load the avail options. on blur the var is reset to null so its fetched again
        if (availableOptions.value.length === 0) {
          // for now just send a "" to request that means it would list all items. filtering is done locally.
          // should be acceptable since there are only a few 10s items, maybe 100 and no need to trigger a search on every char typed

          await _fetch(`${schema.list_api}?q=`, {})
            .then(res => {
              return res.json()
            })
            .then((json: string[]) => {
              availableOptions.value = json
            })
            .catch(err => {
              console.log(err)
            })
            .finally(() => {})
        }

        update(() => {
          if (val === '') {
            filteredOptions.value = availableOptions.value
          } else {
            const needle = val.toLowerCase()
            filteredOptions.value = availableOptions.value.filter(v => v.toLowerCase().indexOf(needle) > -1)
          }
        })
      },

      abortFilterFn() {
        // console.log('delayed filter aborted')
      },
    }
  },
})
</script>
