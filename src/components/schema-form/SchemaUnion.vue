<template>
  <div :data-config-path="path">
    <div v-if="title">{{ title }}</div>
    <div v-if="form.errors.value[path]" class="text-negative text-caption">{{ form.errors.value[path] }}</div>
    <q-tabs :model-value="selected" dense no-caps align="justify" active-color="primary" @update:model-value="select">
      <q-tab v-for="(variant, index) in schema.oneOf" :key="index" :name="index" :label="form.tr(variant.title)" :disable="disable" />
    </q-tabs>
    <q-card v-if="selected >= 0" flat class="q-pa-md">
      <div v-if="schema.oneOf![selected].description" class="text-grey q-mb-md">{{ form.tr(schema.oneOf![selected].description) }}</div>
      <!-- the key resets state like open list entries when the variant changes -->
      <SchemaObject :key="selected" v-model="model as Obj" :schema="schema.oneOf![selected]" :path="path" :disable="disable" />
    </q-card>

    <q-dialog :model-value="pending !== undefined" @update:model-value="pending = undefined">
      <q-card flat class="q-pa-sm">
        <q-card-section>{{ $t('The form is cleared when you switch the tab. Do you want to continue?') }}</q-card-section>
        <q-card-actions align="right">
          <q-btn v-close-popup no-caps flat :label="$t('BTN_LABEL_CANCEL')" />
          <q-btn v-close-popup no-caps color="green" :label="$t('Continue')" @click="apply(pending!)" />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, inject, ref } from 'vue'
import { defaultValue, formKey, variantIndex, type Obj, type Schema } from './schema'
import SchemaObject from './SchemaObject.vue'

const props = defineProps<{ schema: Schema; path: string; title?: string; disable?: boolean }>()
const model = defineModel<unknown>()
const form = inject(formKey)!
const selected = computed(() => variantIndex(props.schema, model.value))
const pending = ref<number>()

function apply(index: number) {
  model.value = defaultValue(props.schema.oneOf![index])
}

function select(index: number) {
  if (index !== selected.value) pending.value = index
}
</script>
