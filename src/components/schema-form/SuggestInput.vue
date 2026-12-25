<template>
  <q-select
    :model-value="model"
    filled
    use-input
    hide-selected
    fill-input
    hide-bottom-space
    no-error-icon
    emit-value
    option-label="value"
    :clearable="nullable"
    :error="error"
    :disable="disable"
    :options="filtered"
    @filter="filter"
    @update:model-value="set"
    @input="onText"
    @compositionend="onText"
    @blur="options = undefined"
  >
    <template #option="{ opt, itemProps }">
      <q-item v-bind="itemProps">
        <q-item-section>
          <q-item-label>{{ opt.label }}</q-item-label>
          <q-item-label v-if="opt.label !== opt.value" caption>{{ opt.value }}</q-item-label>
        </q-item-section>
      </q-item>
    </template>
    <template #no-option>
      <q-item>
        <q-item-section class="text-grey">{{ $t('No results') }}</q-item-section>
      </q-item>
    </template>
  </q-select>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { _fetch } from '@/util/fetch_api'

/** The value is what is typed in and saved, the label only helps to choose. */
interface Suggestion {
  value: string
  label: string
}

const props = defineProps<{ url: string; nullable?: boolean; error?: boolean; disable?: boolean }>()
const model = defineModel<string | null>()
const filtered = ref<Suggestion[]>([])
let options: Promise<Suggestion[]> | undefined

function set(value: string | null) {
  model.value = props.nullable && !value ? null : value
}

// QSelect's input-value also fires for keyboard previews, so only native edits are taken as free text.
function onText(event: Event) {
  if ((event as InputEvent).isComposing && event.type === 'input') return
  if (event.target instanceof HTMLInputElement) set(event.target.value)
}

async function load(): Promise<Suggestion[]> {
  const response = await _fetch(`${props.url}?q=`)
  if (!response.ok) throw new Error(response.statusText)
  const list: (string | Suggestion)[] = await response.json()
  return list.map(entry => (typeof entry === 'string' ? { value: entry, label: entry } : entry))
}

async function filter(text: string, update: (fn: () => void) => void, abort: () => void) {
  try {
    options ??= load()
    const list = await options
    update(() => (filtered.value = list.filter(({ value, label }) => `${label} ${value}`.toLowerCase().includes(text.toLowerCase()))))
  } catch (error) {
    options = undefined
    console.warn(error)
    abort()
  }
}
</script>
