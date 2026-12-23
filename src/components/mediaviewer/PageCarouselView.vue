<template>
  <!-- keyboard navigation: select the "next" arrow first, so enter shows the next item -->
  <q-carousel
    :model-value="mediaitemId"
    data-keyboard-navigation-default=".q-carousel__next-arrow"
    v-touch-swipe.mouse.down="handleSwipeDown"
    class=" "
    style="width: 100%; height: 100%"
    control-type="flat"
    control-color="primary"
    swipeable
    animated
    draggable="false"
    :arrows="true"
    :infinite="true"
    transition-prev="slide-right"
    transition-next="slide-left"
    @update:model-value="id => emit('triggerChangedItem', id)"
  >
    <q-carousel-slide v-for="slide in props.slicedImages" :key="slide.id" :name="slide.id" class="column no-wrap flex-center full-height q-pa-sm">
      <MediaItemPreviewViewer :item="slide" :is-processing="props.processingItemIds?.includes(slide.id)" />
    </q-carousel-slide>
  </q-carousel>
</template>

<script setup lang="ts">
import type { MediaitemPublic } from '@/dto/generated'

import { default as MediaItemPreviewViewer } from '../MediaItemPreviewViewer.vue'

const props = defineProps<{
  slicedImages: MediaitemPublic[]
  mediaitemId: string // warning: if invalid ID is given, there is just shown nothing...
  processingItemIds?: string[]
}>()

const emit = defineEmits<{
  triggerChangedItem: [id: string | number]
}>()

function handleSwipeDown() {
  console.log('TODO: add method to close dialog programmatically')
}
</script>
