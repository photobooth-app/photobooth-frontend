<template>
  <control-wrapper v-bind="controlWrapper" :styles="styles" :is-focused="isFocused" :applied-options="appliedOptions">
    <q-input
      :id="control.id + '-input'"
      :model-value="control.data"
      :clearable="nullable"
      filled
      :class="styles.control.input"
      :disable="!control.enabled"
      :autofocus="appliedOptions.focus"
      :error-message="control.errors"
      :error="control.errors != ''"
      @update:model-value="onChange"
      @focus="isFocused = true"
      @blur="isFocused = false"
    >
      <template v-if="nullable && control.data === '' && control.enabled" #append>
        <q-btn flat round dense size="sm" icon="sym_o_cancel" :aria-label="$t('Clear value')" @click="onChange(null)" />
      </template>
    </q-input>
  </control-wrapper>
</template>

<script lang="ts">
import type { ControlElement } from '@jsonforms/core'
import { defineComponent } from 'vue'
import { rendererProps, useJsonFormsControl, type RendererProps } from '@jsonforms/vue'
import { default as ControlWrapper } from './ControlWrapper.vue'
import { useQuasarControl } from '../util'

export default defineComponent({
  name: 'StringControlRenderer',
  components: { ControlWrapper },
  props: {
    ...rendererProps<ControlElement>(),
  },
  setup(props: RendererProps<ControlElement>) {
    return useQuasarControl(useJsonFormsControl(props))
  },
})
</script>
