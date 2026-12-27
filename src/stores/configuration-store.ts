import { defineStore, acceptHMRUpdate } from 'pinia'
import { setCssVar, Dark } from 'quasar'
import type { AppConfig, ShareConfigurationSet } from '@/dto/generated'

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

    // responses may arrive out of order, an older one must not replace a newer one.
    requestCount: 0,
    appliedRequest: 0,
  }),
  actions: {
    async refreshPublicConfig() {
      const request = ++this.requestCount
      const response = await fetch('/api/config')
      if (!response.ok) throw new Error(`${response.status} ${response.statusText}`)
      const configuration = await response.json()
      if (request < this.appliedRequest) return
      this.appliedRequest = request
      this.configuration = configuration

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
    actionTargets(state) {
      // Ignore ambiguous IDs in imported configurations until they are repaired.
      const targets = new Map<string, 'capture' | ShareConfigurationSet | null>()
      for (const actions of Object.values(state.configuration.actions ?? {})) {
        for (const action of actions) targets.set(action.id, targets.has(action.id) ? null : 'capture')
      }
      for (const action of state.configuration.share?.actions ?? []) {
        targets.set(action.id, targets.has(action.id) ? null : action)
      }
      return targets
    },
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
