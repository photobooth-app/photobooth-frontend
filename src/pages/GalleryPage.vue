<template>
  <q-page id="gallery-page" padding>
    <div v-if="!isGalleryEmpty" class="row justify-center q-gutter-sm" data-keyboard-navigation-default>
      <q-intersection v-for="item in mediacollectionStore.collection" :key="item.id" once :margin="intersectionMargin" class="preview-item">
        <router-link :to="`${$route.path}/mediaviewer/${item.id}`" class="preview-item-link">
          <q-card class="q-ma-xs no-shadow">
            <MediaItemThumbnailViewer :item="item" />
          </q-card>
        </router-link>
      </q-intersection>
    </div>
    <!-- eslint-disable-next-line vue/no-v-html -->
    <div v-else v-html="configurationStore.configuration.uisettings.GALLERY_EMPTY_MSG"></div>
  </q-page>
</template>
<script setup lang="ts">
import { computed } from 'vue'
import { useConfigurationStore } from '@/stores/configuration-store'
import { useMediacollectionStore } from '@/stores/mediacollection-store'
import { default as MediaItemThumbnailViewer } from '@/components/MediaItemThumbnailViewer.vue'
import { useKeyboardNavigationContext, useKeyboardNavigationEnabled } from '@/util/keyboardNavigation'

const configurationStore = useConfigurationStore()
const mediacollectionStore = useMediacollectionStore()
const keyboardNavigationContext = useKeyboardNavigationContext()
const { isEnabled: isKeyboardNavigationEnabled } = useKeyboardNavigationEnabled(keyboardNavigationContext)

// with keyboard navigation, render thumbnails ahead so stepping through them does not wait for each one.
// without it (touch only), keep the default to not add load on slow devices.
const intersectionMargin = computed(() => (keyboardNavigationContext && isKeyboardNavigationEnabled() ? '600px 0px' : undefined))

const isGalleryEmpty = computed(() => {
  return mediacollectionStore.collection_number_of_items == 0
})
</script>

<style lang="sass" scoped>
.preview-item
  height: 400px
  width: 400px

.preview-item-link
  display: block
  position: relative
  border-radius: 4px

// thumbnails are tightly packed, so draw the keyboard focus highlight as overlay on top of the thumbnail
body.keyboard-navigation-active .preview-item-link:focus-visible
  outline: none !important
  box-shadow: none !important

  &::after
    content: ''
    position: absolute
    inset: 4px
    z-index: 1
    pointer-events: none
    border: 6px solid #fff
    border-radius: 4px
    box-shadow: 0 0 0 4px #000, inset 0 0 0 4px #000
</style>
