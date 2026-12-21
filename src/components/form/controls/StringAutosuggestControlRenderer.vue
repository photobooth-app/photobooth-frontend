<template>
  <control-wrapper v-bind="controlWrapper" :styles="styles" :is-focused="isFocused" :applied-options="appliedOptions">
    <q-select
      :id="control.id + '-input'"
      :model-value="control.data"
      :clearable="nullable"
      filled
      :class="styles.control.input"
      :disable="!control.enabled"
      :autofocus="appliedOptions.focus"
      :error-message="control.errors"
      :error="control.errors != ''"
      @input="onTextInput"
      @compositionend="onTextInput"
      @update:model-value="onChange"
      @focus="isFocused = true"
      @blur="onBlur"
      use-input
      hide-selected
      fill-input
      :options="filteredOptions"
      @filter="filterFn"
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

export default defineComponent({
  name: 'StringAutosuggestControlRenderer',
  components: { ControlWrapper },
  props: {
    ...rendererProps<ControlElement>(),
  },
  setup(props: RendererProps<ControlElement>) {
    let options: Promise<string[]> | undefined
    const filteredOptions = ref<string[]>([])
    const useControl = useQuasarControl(useJsonFormsControl(props), (value, nullable) => (nullable && (value == null || value === '') ? null : value))
    const schema = useControl.control.value.schema

    if (!hasListApi(schema)) {
      throw new Error('StringAutosuggestControlRenderer used without list_api')
    }

    const loadOptions = async (url: string): Promise<string[]> => {
      const response = await _fetch(url)
      if (!response.ok) throw new Error(response.statusText)
      return response.json()
    }

    return {
      ...useControl,
      filteredOptions,

      // QSelect's input-value also fires for keyboard previews. Only native edits,
      // explicit selection and clearing may change the configuration.
      onTextInput(event: InputEvent | CompositionEvent) {
        if (event instanceof InputEvent && event.isComposing) return
        if (event.target instanceof HTMLInputElement) useControl.onChange(event.target.value)
      },
      onBlur() {
        useControl.isFocused.value = false
        options = undefined
      },
      async filterFn(val: string, update: (fn: () => void) => void, abort: () => void) {
        try {
          // Share the in-flight request while the user types, even for empty lists.
          options ??= loadOptions(`${schema.list_api}?q=`)
          const list = await options
          const needle = val.toLowerCase()
          update(() => {
            filteredOptions.value = list.filter(value => value.toLowerCase().includes(needle))
          })
        } catch (error) {
          options = undefined
          console.warn(error)
          abort()
        }
      },
    }
  },
})
</script>
