<template>
  <KImage :config="{ ...geometry, image: image ?? undefined, listening: false }" />
</template>
<script setup lang="ts">
import { computed } from 'vue'
import { Image as KImage, useImage } from 'vue-konva'

const { src, width, height, contain = false } = defineProps<{ src: string; width: number; height: number; contain?: boolean }>()
const [image] = useImage(() => src)
const geometry = computed(() => {
  if (!image.value) return {}
  const { naturalWidth: w, naturalHeight: h } = image.value
  if (contain) {
    const scale = Math.min(width / w, height / h)
    return { x: (width - w * scale) / 2, y: (height - h * scale) / 2, width: w * scale, height: h * scale }
  }
  const scale = Math.max(width / w, height / h)
  return { width, height, crop: { x: (w - width / scale) / 2, y: (h - height / scale) / 2, width: width / scale, height: height / scale } }
})
</script>
