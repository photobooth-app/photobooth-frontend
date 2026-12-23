<template>
  <div
    ref="element"
    class="description text-grey"
    :class="{ 'ellipsis-2-lines': !expanded, 'cursor-pointer': expandable }"
    :role="expandable ? 'button' : undefined"
    :tabindex="expandable ? 0 : undefined"
    :aria-expanded="expandable ? expanded : undefined"
    @click="toggle"
    @keydown.enter.prevent="toggle"
    @keydown.space.prevent="toggle"
  >
    {{ text }}
  </div>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps<{ text?: string }>()
const element = ref<HTMLElement>()
const expanded = ref(false)
// only a text which does not fit into two lines reacts to a tap
const expandable = ref(false)

// an expanded text never overflows, so keep what was measured while it was cut
function measure() {
  const el = element.value
  if (el && !expanded.value) expandable.value = el.scrollHeight > el.clientHeight + 1
}

function toggle() {
  if (expandable.value) expanded.value = !expanded.value
}

// covers the window width and sections which are rendered while still hidden
const observer = new ResizeObserver(measure)
onMounted(() => observer.observe(element.value!))
onBeforeUnmount(() => observer.disconnect())

watch(
  () => props.text,
  async () => {
    expanded.value = false
    await nextTick()
    measure()
  }
)
</script>

<style scoped>
.description {
  font-size: 13px;
}

.description:focus-visible {
  outline: 1px solid currentColor;
}
</style>
