<template>
  <div v-for="(trigger, index) in triggers" :key="index">
    <q-btn
      v-if="trigger.enabled && !(isEmpty(trigger.title) && isEmpty(trigger.icon))"
      stack
      rounded
      no-caps
      :color="trigger.use_custom_color ? 'custom' : 'primary'"
      :style="{ '--bg-custom': trigger.use_custom_color ? trigger.custom_color : null }"
      :disable="getShareAvailable(trigger.handles_images_only)"
      class="q-mr-sm action-button action-button-share col-auto glass-effect"
      :class="['share-button-' + index]"
      @click="triggerButtonClick(trigger.action_id)"
    >
      <q-icon v-if="!isEmpty(trigger.icon)" :name="`sym_o_${trigger.icon}`" />
      <div>{{ trigger.title }}</div>
    </q-btn>
  </div>
</template>

<script setup lang="ts">
import type { UiTrigger } from '@/dto/generated'
import { isEmpty } from 'lodash'

const props = defineProps<{
  triggers: ShareSchema[]
  currentItemIsImage: boolean
}>()

export interface ShareSchema extends UiTrigger {
  handles_images_only: boolean
}

function getShareAvailable(handles_images_only: boolean) {
  return !props.currentItemIsImage && handles_images_only
}

const emit = defineEmits<{
  triggerAction: [action_id: string]
}>()

function triggerButtonClick(action_id: string) {
  console.log(`trigger share action_id ${action_id}`)
  emit('triggerAction', action_id)
}
</script>
