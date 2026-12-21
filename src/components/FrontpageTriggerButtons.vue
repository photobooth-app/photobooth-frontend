<template>
  <div class="row q-gutter-md action-buttons">
    <div v-for="(trigger, index) in visibleTriggers" :key="index">
      <q-btn
        stack
        :color="trigger.use_custom_color ? 'custom' : 'primary'"
        no-caps
        rounded
        class="action-button col-auto glass-effect"
        :class="['action-button-' + index]"
        :style="{ '--bg-custom': trigger.use_custom_color ? trigger.custom_color : null }"
        @click="triggerButtonClick(trigger)"
      >
        <q-icon v-if="!isEmpty(trigger.icon)" :name="`sym_o_${trigger.icon}`" />
        <div style="white-space: nowrap" class="gt-sm">{{ trigger.title }}</div>
      </q-btn>
    </div>
  </div>
</template>

<script setup lang="ts">
import { isEmpty } from 'lodash'
import { computed } from 'vue'
import type { UiTrigger } from '@/dto/generated'

const props = defineProps<{
  triggers: UiTrigger[]
}>()

const visibleTriggers = computed(() => props.triggers.filter(t => t.enabled && !(isEmpty(t.title) && isEmpty(t.icon))))

const emit = defineEmits<{
  triggerAction: [trigger: UiTrigger]
}>()

function triggerButtonClick(trigger: UiTrigger) {
  emit('triggerAction', trigger)
}
</script>
