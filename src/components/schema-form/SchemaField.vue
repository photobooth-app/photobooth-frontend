<template>
  <SchemaUnion v-if="field.oneOf" v-model="model" :schema="field" :path="path" :title="bare ? undefined : label" :disable="disable" />
  <SchemaArray v-else-if="isObjectList" v-model="model as Obj[]" :schema="field" :path="path" :title="label" :disable="disable" />
  <SchemaObject
    v-else-if="field.type === 'object'"
    v-model="model as Obj"
    :schema="field"
    :path="path"
    :title="bare ? undefined : label"
    :disable="disable"
  />

  <div v-else class="row q-col-gutter-sm q-mb-lg" :class="{ 'schema-field--locked': locked }" :data-config-path="path">
    <div v-if="!bare" class="col">
      <div>
        {{ label }}
        <q-icon v-if="field.computeIntense" name="sym_o_memory" color="red" class="q-ml-sm">
          <q-tooltip>{{ $t('This setting affects CPU/GPU usage.') }}</q-tooltip>
        </q-icon>
        <q-icon v-if="field.deprecated" name="sym_o_block" color="warning" class="q-ml-sm">
          <q-tooltip>{{ $t('This setting is deprecated and may be removed in future versions.') }}</q-tooltip>
        </q-icon>
      </div>
      <DescriptionText :text="field.description" />
    </div>

    <div class="col">
      <q-select
        v-if="reference"
        v-model="model"
        filled
        emit-value
        map-options
        :options="referenceItems"
        :display-value="referenceText"
        v-bind="controlProps"
      >
        <template #option="{ opt, itemProps }">
          <q-item-label v-if="opt.heading" header>{{ opt.heading }}</q-item-label>
          <q-item v-bind="itemProps" :class="{ 'q-virtual-scroll--with-prev': opt.heading }">
            <q-item-section>{{ opt.optionLabel }}</q-item-section>
          </q-item>
        </template>
      </q-select>

      <SuggestInput
        v-else-if="field.list_api"
        :model-value="model == null ? null : String(model)"
        :url="field.list_api"
        :nullable="field.nullable"
        :error="!!message"
        :disable="locked"
        @update:model-value="value => (isNumber ? setNumber(value ?? null) : (model = value))"
      />

      <template v-else-if="field.type === 'array'">
        <q-select
          v-if="field.items?.enum"
          :model-value="(model as unknown[]) ?? []"
          filled
          multiple
          use-chips
          :options="field.items.enum"
          v-bind="controlProps"
          @update:model-value="value => (model = value ?? [])"
        />
        <template v-else>
          <div v-for="(item, index) in (model as unknown[]) ?? []" :key="index" class="row no-wrap items-start">
            <SchemaField
              bare
              class="col"
              :schema="field.items!"
              :name="name"
              :disable="locked"
              :path="joinPath(path, index)"
              :model-value="item"
              @update:model-value="value => (model = (model as unknown[]).map((old, i) => (i === index ? value : old)))"
            />
            <q-btn
              flat
              round
              color="negative"
              icon="sym_o_delete"
              :aria-label="$t('Remove')"
              :disable="locked"
              @click="model = (model as unknown[]).filter((_, i) => i !== index)"
            />
          </div>
          <q-btn
            flat
            no-caps
            icon="sym_o_add"
            :label="$t('Add')"
            :disable="locked || (field.maxItems !== undefined && ((model as unknown[])?.length ?? 0) >= field.maxItems)"
            @click="model = [...((model as unknown[]) ?? []), defaultValue(field.items!)]"
          />
        </template>
      </template>

      <ImageFilterSelect
        v-else-if="field.ui_schema_extra?.filter_options"
        v-model="model as string"
        :options="field.ui_schema_extra.filter_options"
        v-bind="controlProps"
      />
      <q-select v-else-if="field.enum" v-model="model" filled :options="field.enum" :clearable="field.nullable" v-bind="controlProps" />
      <q-toggle v-else-if="field.type === 'boolean'" v-model="model as boolean" :disable="locked" />

      <q-input v-else-if="field.format === 'color'" v-model="model as string" filled v-bind="controlProps">
        <template #prepend>
          <q-icon name="sym_o_fullscreen_portrait" :style="{ color: model as string }" />
        </template>
        <template #append>
          <q-icon name="sym_o_colorize" class="cursor-pointer">
            <q-popup-proxy v-if="!locked" cover transition-show="scale" transition-hide="scale">
              <q-color v-model="model as string" no-header-tabs format-model="hex" />
            </q-popup-proxy>
          </q-icon>
        </template>
      </q-input>

      <q-slider
        v-else-if="isSlider"
        v-model="model as number"
        :min="field.minimum"
        :max="field.maximum"
        :step="field.multipleOf || 1"
        :disable="locked"
        label-always
      />
      <q-input
        v-else-if="isNumber"
        :model-value="model as number"
        type="number"
        filled
        :step="field.multipleOf || 1"
        v-bind="controlProps"
        @update:model-value="setNumber"
      />
      <q-input
        v-else-if="field.type === 'string'"
        v-model="model as string"
        filled
        :type="isSecret && !reveal ? 'password' : 'text'"
        :autocomplete="isSecret ? 'new-password' : undefined"
        :clearable="field.nullable"
        v-bind="controlProps"
      >
        <template v-if="isSecret || (field.nullable && model === '')" #append>
          <q-icon v-if="isSecret" :name="reveal ? 'sym_o_visibility_off' : 'sym_o_visibility'" class="cursor-pointer" @click="reveal = !reveal" />
          <q-btn v-else flat round dense size="sm" icon="sym_o_cancel" :aria-label="$t('Clear value')" :disable="locked" @click="model = null" />
        </template>
      </q-input>
      <div v-else class="text-warning">{{ $t('This field type is not supported.') }}</div>

      <div v-if="message" class="text-negative text-caption">{{ message }}</div>
      <AudioDelayCalibrationButton v-if="field.ui_schema_extra?.calibration === 'audio_delay'" :disabled="locked" @apply="value => (model = value)" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, inject, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import AudioDelayCalibrationButton from '@/components/audio-delay-calibration/AudioDelayCalibrationButton.vue'
import ImageFilterSelect from '@/components/ImageFilterSelect.vue'
import DescriptionText from './DescriptionText.vue'
import { referenceOptions, validReference } from './references'
import { defaultValue, fieldLabel, formKey, joinPath, normalize, type Obj, type Schema } from './schema'
import SchemaArray from './SchemaArray.vue'
import SchemaObject from './SchemaObject.vue'
import SchemaUnion from './SchemaUnion.vue'
import SuggestInput from './SuggestInput.vue'

const props = defineProps<{ schema: Schema; path: string; name: string; parent?: Obj; bare?: boolean; disable?: boolean }>()
const model = defineModel<unknown>()
const { t } = useI18n()
const form = inject(formKey)!
const reveal = ref(false)

const field = computed(() => normalize(props.schema))
const label = computed(() => fieldLabel(field.value, props.name))
const isObjectList = computed(() => field.value.type === 'array' && (field.value.items?.type === 'object' || !!field.value.items?.oneOf))
const isNumber = computed(() => field.value.type === 'integer' || field.value.type === 'number')
const isSecret = computed(() => !!field.value.writeOnly || field.value.format === 'password')
const isSlider = computed(() => !!field.value.ui_schema_extra?.slider && field.value.minimum !== undefined && field.value.maximum !== undefined)

const reference = computed(() => field.value.ui_schema_extra?.reference)
const referenceItems = computed(() => (reference.value ? referenceOptions(props.parent, reference.value, form.root()) : []))
const referenceText = computed(() => {
  const selected = referenceItems.value.find(item => item.value === model.value)
  if (!selected) return t('Missing selection')
  return selected.disable ? t('{name} (disabled)', { name: selected.label }) : selected.label
})

// The backend validates on save. Only what helps while typing is checked here.
const localMessage = computed(() => {
  if (reference.value && !validReference(referenceItems.value, model.value)) return t('Select an enabled entry.')
  if (!isNumber.value) return ''
  const { minimum, maximum } = field.value
  const value = model.value
  if (typeof value === 'string') return t('Enter a number.')
  if (typeof value !== 'number') return ''
  if (minimum !== undefined && value < minimum) return t('Minimum: {value}', { value: minimum })
  if (maximum !== undefined && value > maximum) return t('Maximum: {value}', { value: maximum })
  return ''
})
const message = computed(() => form.errors.value[props.path] ?? localMessage.value)
// A field with a message stays editable, otherwise it could not be corrected. It stays so while being typed in,
// because an intermediate value like 30 on the way to 300 is valid already.
const wasInvalid = ref(false)
watch(
  [() => !!props.disable, () => !!message.value],
  ([disable, invalid]) => {
    wasInvalid.value = disable && (wasInvalid.value || invalid)
  },
  { immediate: true }
)
const locked = computed(() => !!props.disable && !wasInvalid.value)
// the message is shown below every kind of control, the control only turns red
const controlProps = computed(() => ({ error: !!message.value, disable: locked.value, 'hide-bottom-space': true, 'no-error-icon': true }))

// Keep a blank until corrected, so the backend reports it instead of restoring a default.
function setNumber(value: string | number | null) {
  const number = Number(value)
  model.value = value === '' || value == null ? (field.value.nullable ? null : '') : Number.isNaN(number) ? value : number
}
</script>

<style scoped>
/* Quasar's own disabled look is barely visible in the dark theme */
.schema-field--locked {
  opacity: 0.5;
}
</style>
