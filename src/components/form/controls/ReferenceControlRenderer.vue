<template>
  <control-wrapper v-bind="controlWrapper" :styles="styles" :is-focused="isFocused" :applied-options="appliedOptions">
    <q-select
      :id="control.id + '-input'"
      filled
      emit-value
      map-options
      :class="styles.control.select"
      :model-value="control.data"
      :display-value="displayValue"
      :options="options"
      :disable="!control.enabled"
      :error="invalid || !!control.errors"
      :error-message="invalid ? t('Select an enabled entry.') : control.errors"
      @update:model-value="onChange"
      @focus="isFocused = true"
      @blur="isFocused = false"
    >
      <template #option="{ opt, itemProps }">
        <q-item-label v-if="opt.heading" header>{{ opt.heading }}</q-item-label>
        <q-item v-bind="itemProps" :class="{ 'q-virtual-scroll--with-prev': opt.heading }">
          <q-item-section>{{ opt.optionLabel }}</q-item-section>
        </q-item>
      </template>
    </q-select>
  </control-wrapper>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Resolve, type ControlElement } from '@jsonforms/core'
import { rendererProps, useJsonForms, useJsonFormsControl } from '@jsonforms/vue'
import ControlWrapper from './ControlWrapper.vue'
import { useQuasarControl } from '../util'
import { fieldOptions, referenceOptions, validReference } from '../util/references'

const props = defineProps({ ...rendererProps<ControlElement>() })
const { t } = useI18n()
const form = useJsonForms()
const { control, onChange, controlWrapper, styles, appliedOptions, isFocused } = useQuasarControl(useJsonFormsControl(props))
const options = computed(() => {
  const { schema, path } = control.value
  const parentPath = path.split('.').slice(0, -1).join('.')
  return referenceOptions(Resolve.data(form.core?.data, parentPath), fieldOptions(schema)!.reference!, form.core?.data)
})
const invalid = computed(() => !validReference(options.value, control.value.data))
const displayValue = computed(() => {
  const selected = options.value.find(item => item.value === control.value.data)
  if (!selected) return t('Missing selection')
  return selected.disable ? t('{name} (disabled)', { name: selected.label }) : selected.label
})
</script>
