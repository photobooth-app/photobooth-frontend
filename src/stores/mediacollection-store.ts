import { defineStore, acceptHMRUpdate } from 'pinia'

import type { MediaitemPublic } from '@/dto/generated'
import { _fetch, remoteProcedureCall } from '@/util/fetch_api'
const STATES = {
  //https://stackoverflow.com/a/75060220
  INIT: 0,
  DONE: 1,
  WIP: 2,
  ERROR: 3,
}

export const useMediacollectionStore = defineStore('mediacollection-store', {
  state: () => ({
    collection: [] as MediaitemPublic[],

    storeState: STATES.INIT,
    changeCount: 0,
  }),
  actions: {
    async initStore(forceReload = false, signal?: AbortSignal) {
      console.log('loading store')
      if (this.isLoaded && forceReload == false) {
        console.log('items loaded once already, skipping')
        return
      }

      if (!this.isLoaded) this.storeState = STATES.WIP

      try {
        // If a live event overtakes the snapshot, fetch again instead of undoing it.
        while (!signal?.aborted) {
          const before = this.changeCount
          const response = await _fetch('/api/mediacollection/', { signal })
          if (!response.ok) throw new Error(`${response.status} ${response.statusText}`)
          const items = await response.json()
          if (signal?.aborted) return
          if (before !== this.changeCount) continue
          this.collection = items
          this.storeState = STATES.DONE
          return
        }
      } catch (error) {
        if (signal?.aborted) return
        console.error('loadMediacollection failed', error)
        if (!this.isLoaded) this.storeState = STATES.ERROR
      }
    },
    getIndexOfItemId(id: string) {
      return this.collection.findIndex(item => item.id == id)
    },
    getMediaitemById(id: string) {
      return this.collection.find(mediaitem => mediaitem.id == id)
    },
    // add new item on first position to store
    addMediaitem(mediaitem: MediaitemPublic) {
      this.changeCount++
      if (this.getIndexOfItemId(mediaitem.id) === -1) this.collection.unshift(mediaitem)
    },
    // update mediaitem in case there was server side processing. used to bust cache usually.
    updateMediaitem(mediaitem: MediaitemPublic) {
      this.changeCount++
      const update_index = this.getIndexOfItemId(mediaitem.id)
      if (update_index > -1) {
        this.collection[update_index] = mediaitem
      } else {
        console.warn('an item shall be updated, but it was not found in the store: ', mediaitem)
      }
    },
    // remove mediaitem from store
    removeMediaitem(mediaitem: MediaitemPublic) {
      this.changeCount++
      const index = this.getIndexOfItemId(mediaitem.id)
      if (index !== -1) this.collection.splice(index, 1)
    },
    // all items were deleted at once on the server
    async reloadCollection() {
      this.changeCount++
      await this.initStore(true)
    },
    async deleteItem(id: string) {
      await remoteProcedureCall(`/api/mediacollection/${id}`, 'DELETE')
    },
    // remove mediaitem from store
    async deleteAllItems() {
      await remoteProcedureCall('/api/admin/mediacollection/', 'DELETE')

      await this.initStore(true)
      // other devices reload on the DbClear event.
    },
  },
  getters: {
    isLoaded: state => state.storeState === STATES.DONE,
    isLoading: state => state.storeState === STATES.WIP,
    collection_number_of_items: state => state.collection.length,
  },
})

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useMediacollectionStore, import.meta.hot))
}
