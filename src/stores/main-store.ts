import { defineStore, acceptHMRUpdate } from 'pinia'
import type { SseEventIntervalInformationRecord, SseEventLogRecord, SseEventOnetimeInformationRecord, UiTrigger } from '@/dto/generated'

function defaultOnetimeInformation(): SseEventOnetimeInformationRecord {
  return {
    version: '',
    platform_system: '',
    platform_release: '',
    platform_machine: '',
    platform_python_version: '',
    platform_node: '',
    platform_cpu_count: null,
    model: '',
    data_directory: '',
    python_executable: '',
    disk: {},
  }
}

function defaultIntervalInformation(): SseEventIntervalInformationRecord {
  return {
    cpu_percent: 0,
    memory: {},
    cma: {},
    backends: {},
    stats_counter: [],
    limits_counter: [],
    battery_percent: null,
    temperatures: {},
    mediacollection: {},
    plugins: [],
    pi_throttled_flags: {},
  }
}

export const useMainStore = defineStore('main-store', {
  state: () => ({
    logrecords: [] as object[],

    information_onetime: defaultOnetimeInformation(),
    information_interval: defaultIntervalInformation(),

    lastAction: null as UiTrigger | null,

    //   /* plugins stats */
    //   plugins: {},
    // },
  }),
  actions: {
    // newest first, only the last 200 are kept
    addLogRecord(record: SseEventLogRecord) {
      this.logrecords = [record, ...this.logrecords.slice(0, 199)]
    },
  },
  getters: {},
})

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useMainStore, import.meta.hot))
}
