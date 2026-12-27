<template>
  <q-page id="gallery-page" padding>
    <div v-if="!isGalleryEmpty" class="row justify-center q-gutter-sm" data-keyboard-navigation-default>
      <!-- Preload about three rows of items -->
      <q-intersection v-for="item in mediacollectionStore.collection" :key="item.id" margin="1200px 0px" class="preview-item">
        <router-link :to="`${$route.path}/mediaviewer/${item.id}`">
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

const configurationStore = useConfigurationStore()
const mediacollectionStore = useMediacollectionStore()

const isGalleryEmpty = computed(() => {
  return mediacollectionStore.collection_number_of_items == 0
})
</script>

<style lang="sass" scoped>
.preview-item
  height: 400px
  width: 400px
</style>
