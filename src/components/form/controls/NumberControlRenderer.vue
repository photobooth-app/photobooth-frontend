<template>
  <control-wrapper v-bind="controlWrapper" :styles="styles" :is-focused="isFocused" :applied-options="appliedOptions">
    <q-input
      :id="control.id + '-input'"
      :model-value="control.data"
      :clearable="nullable"
      filled
      type="number"
      :step="control.schema.multipleOf || 1"
      :class="styles.control.input"
      :disable="!control.enabled"
      :autofocus="appliedOptions.focus"
      :error-message="control.errors"
      :error="control.errors != ''"
      @update:model-value="onChange"
      @focus="isFocused = true"
      @blur="isFocused = false"
    ></q-input>
  </control-wrapper>
</template>

<script lang="ts">
import type { ControlElement } from '@jsonforms/core'
import { defineComponent } from 'vue'
import { rendererProps, useJsonFormsControl, type RendererProps } from '@jsonforms/vue'
import { default as ControlWrapper } from './ControlWrapper.vue'
import { useQuasarControl } from '../util'

export default defineComponent({
  name: 'NumberControlRenderer',
  components: { ControlWrapper },
  props: {
    ...rendererProps<ControlElement>(),
  },
  setup(props: RendererProps<ControlElement>) {
    return useQuasarControl(useJsonFormsControl(props), (value, nullable) => {
      // Keep an invalid blank in form data until corrected. Omitting it would silently restore a default.
      if (value === '' || value == null) return nullable ? null : ''
      return Number(value)
    })
  },
})
</script>
