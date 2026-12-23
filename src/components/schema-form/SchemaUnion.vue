<template>
  <div :data-config-path="path">
    <div v-if="title">{{ title }}</div>
    <div v-if="form.errors.value[path]" class="text-negative text-caption">{{ form.errors.value[path] }}</div>
    <q-tabs :model-value="selected" dense no-caps align="justify" active-color="primary" @update:model-value="select">
      <q-tab v-for="(variant, index) in schema.oneOf" :key="index" :name="index" :label="variant.title" :disable="disable" />
    </q-tabs>
    <q-card v-if="selected >= 0" flat class="q-pa-md">
      <DescriptionText v-if="schema.oneOf![selected].description" :text="schema.oneOf![selected].description" class="q-mb-md" />
      <!-- the key resets state like open list entries when the variant changes -->
      <SchemaObject :key="selected" v-model="model as Obj" :schema="schema.oneOf![selected]" :path="path" :disable="disable" />
    </q-card>
  </div>
</template>

<script setup lang="ts">
import { computed, inject } from 'vue'
import { useI18n } from 'vue-i18n'
import { confirm } from '@/util/confirm'
import { defaultValue, formKey, variantIndex, type Obj, type Schema } from './schema'
import SchemaObject from './SchemaObject.vue'

const props = defineProps<{ schema: Schema; path: string; title?: string; disable?: boolean }>()
const model = defineModel<unknown>()
const form = inject(formKey)!
const selected = computed(() => variantIndex(props.schema, model.value))
const { t } = useI18n()

function apply(index: number) {
  model.value = defaultValue(props.schema.oneOf![index])
}

async function select(index: number) {
  if (index === selected.value) return
  const message = t('The form is cleared when you switch the tab. Do you want to continue?')
  if (await confirm({ message, ok: t('Continue') })) apply(index)
}
</script>
