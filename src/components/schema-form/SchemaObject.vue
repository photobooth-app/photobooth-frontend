<template>
  <div :data-config-path="path">
    <!-- padding adds to the space below the previous element, a margin would merge with it. No dot in the path: the page's title -->
    <div v-if="title" class="text-h6 q-my-sm" :class="{ 'q-pt-sm': path.includes('.') }">{{ title }}</div>
    <div v-if="form.errors.value[path]" class="text-negative">{{ form.errors.value[path] }}</div>
    <SchemaField
      v-for="[name, field] in fields"
      :key="name"
      :schema="field"
      :name="name"
      :path="joinPath(path, name)"
      :parent="model"
      :disable="disable || isLocked(schema.properties!, name, model)"
      :model-value="model?.[name]"
      @update:model-value="value => (model = { ...model, [name]: value })"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, inject } from 'vue'
import { formKey, isHidden, isLocked, joinPath, type Obj, type Schema } from './schema'
import SchemaField from './SchemaField.vue'

const props = defineProps<{ schema: Schema; path: string; title?: string; disable?: boolean }>()
const model = defineModel<Obj>()
const form = inject(formKey)!
const fields = computed(() => Object.entries(props.schema.properties ?? {}).filter(([, field]) => !isHidden(field)))
</script>
