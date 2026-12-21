<template>
  <q-expansion-item v-model="expanded" expand-separator>
    <template #header>
      <q-item-section>
        <div class="row items-center q-gutter-x-xs">
          <span v-if="label">{{ label }}</span>
          <slot name="after-label" />
          <q-icon v-if="hasErrors" name="sym_o_error" color="negative" />
        </div>
        <div class="">{{ description }}</div>
      </q-item-section>

      <q-item-section side>
        <div class="q-pa-xs q-gutter-xs">
          <slot name="actions" />
          <q-btn size="sm" icon="sym_o_move_up" flat :disabled="!moveUpEnabled" :class="styles.arrayList.itemMoveUp" @click="moveUpClicked" />
          <q-btn size="sm" icon="sym_o_move_down" flat :disabled="!moveDownEnabled" :class="styles.arrayList.itemMoveDown" @click="moveDownClicked" />
          <q-btn size="sm" icon="sym_o_content_copy" flat :disabled="!copyEnabled" :class="styles.arrayList.itemCopy" @click="copyClicked" />
          <q-btn size="sm" icon="sym_o_delete" flat :disabled="!deleteEnabled" :class="styles.arrayList.itemDelete" @click="deleteClicked" />
        </div>
      </q-item-section>
    </template>

    <q-card-section v-if="expanded">
      <slot></slot>
    </q-card-section>
  </q-expansion-item>
</template>

<script lang="ts">
import { defineComponent, type PropType, ref, watch, computed } from 'vue'
import { getControlPath } from '@jsonforms/core'
import { useConfigFeedback } from '../util'
import type { Styles } from '../styles'

export default defineComponent({
  name: 'ArrayListElement',
  props: {
    path: { type: String, required: true },
    label: {
      required: false,
      type: String,
      default: '',
    },
    description: {
      required: false,
      type: String,
      default: '',
    },
    moveUpEnabled: {
      required: false,
      type: Boolean,
      default: true,
    },
    moveDownEnabled: {
      required: false,
      type: Boolean,
      default: true,
    },
    moveUp: {
      required: false,
      type: Function,
      default: undefined,
    },
    moveDown: {
      required: false,
      type: Function,
      default: undefined,
    },
    copy: {
      required: false,
      type: Function,
      default: undefined,
    },
    copyEnabled: {
      required: false,
      type: Boolean,
      default: true,
    },
    deleteEnabled: {
      required: false,
      type: Boolean,
      default: true,
    },
    delete: {
      required: false,
      type: Function,
      default: undefined,
    },
    styles: {
      required: true,
      type: Object as PropType<Styles>,
    },
  },
  setup(props) {
    const { target, issues } = useConfigFeedback()
    const expanded = ref(false)
    const contains = (path: string) => path === props.path || path.startsWith(props.path + '.')
    const hasErrors = computed(() => issues.value.some(error => contains(getControlPath(error))))
    watch(
      target,
      value => {
        if (value && contains(value.path)) expanded.value = true
      },
      { immediate: true }
    )
    return { expanded, hasErrors }
  },
  methods: {
    moveUpClicked(event: Event): void {
      event.stopPropagation()
      this.moveUp?.()
    },
    moveDownClicked(event: Event): void {
      event.stopPropagation()
      this.moveDown?.()
    },
    copyClicked(event: Event): void {
      event.stopPropagation()
      this.copy?.()
    },
    deleteClicked(event: Event): void {
      event.stopPropagation()
      this.delete?.()
    },
  },
})
</script>
