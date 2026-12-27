import { defineStore, acceptHMRUpdate } from 'pinia'
import type { SseEventProcessStateinfo, UiJobModel } from '@/dto/generated'

export const useStateStore = defineStore('state-store', {
  state: () => ({
    source: null as string | null,
    target: null as string | null,
    jobmodel: {
      typ: '',
      total_captures_to_take: 0,
      remaining_captures_to_take: 0,
      number_captures_taken: 0,
      duration: 0,
      present_mediaitem_id: '',
      approval_id: '',
      preview_capture_id: null,
      captures_definition: null,
      frame_overlay: null,
      records_audio: false,
    } as UiJobModel,
  }),
  actions: {
    // the backend sends the whole state while a job runs, otherwise an empty object
    applyStateinfo(stateinfo: SseEventProcessStateinfo | Record<string, never>) {
      if (Object.keys(stateinfo).length === 0) this.$reset()
      else Object.assign(this, stateinfo)
    },
  },
  getters: {
    isStateIdle: state => (state.source === null && state.target === null) || state.target == 'finished',
    isStateCountdown: state => state.target == 'counting' && state.jobmodel && state.jobmodel.duration > 0,
    isStateRecording: state => state.target == 'capture' && state.jobmodel && state.jobmodel.typ == 'video',
    isStateProcessing: state => state.target == 'completed',
    isStateCapture: state => state.target == 'capture',
    isStateApproval: state => state.target == 'approval',
  },
})

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useStateStore, import.meta.hot))
}
