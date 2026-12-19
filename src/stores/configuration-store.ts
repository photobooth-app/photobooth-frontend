import { defineStore, acceptHMRUpdate } from 'pinia'
import { setCssVar, Dark } from 'quasar'
import type { AppConfig } from '@/dto/generated'

const STATES = {
  //https://stackoverflow.com/a/75060220
  INIT: 0,
  DONE: 1,
  WIP: 2,
  ERROR: 3,
}

export const useConfigurationStore = defineStore('configuration-store', {
  state: () => ({
    // Only public configuration belongs in the shared store.
    configuration: {} as AppConfig,

    storeState: STATES.INIT,
  }),
  actions: {
    async refreshPublicConfig() {
      const response = await fetch('/api/config')
      if (!response.ok) throw new Error(`${response.status} ${response.statusText}`)
      this.configuration = await response.json()

      // apply theme settings
      setCssVar('primary', this.configuration.uisettings.PRIMARY_COLOR)
      setCssVar('secondary', this.configuration.uisettings.SECONDARY_COLOR)
      const theme = this.configuration.uisettings.theme
      Dark.set(theme === 'system' ? 'auto' : theme === 'dark')
    },

    async initStore(forceReload = false) {
      if (this.isLoaded && !forceReload) return
      this.storeState = STATES.WIP
      try {
        await this.refreshPublicConfig()
        this.storeState = STATES.DONE
      } catch (error) {
        console.error('Failed to load configuration', error)
        this.storeState = STATES.ERROR
      }
    },
  },
  getters: {
    isLoaded(): boolean {
      return this.storeState === STATES.DONE
    },
    isLoading(): boolean {
      return this.storeState === STATES.WIP
    },
  },
})

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useConfigurationStore, import.meta.hot))
}
