import { computed, onScopeDispose, ref, shallowRef } from 'vue'
import { Notify } from 'quasar'
import { useI18n } from 'vue-i18n'
import { _fetch } from '@/util/fetch_api'

/** One still per explicit request. Only replace the previous sample after successful decoding. */
export function useCameraSample() {
  const { t } = useI18n()
  const photo = shallowRef<HTMLImageElement>()
  const capturing = ref(false)
  const controller = new AbortController()

  function clearPhoto() {
    if (photo.value) URL.revokeObjectURL(photo.value.src)
    photo.value = undefined
  }

  onScopeDispose(() => {
    controller.abort()
    clearPhoto()
  })

  async function capture() {
    if (capturing.value) return
    capturing.value = true
    let pendingUrl: string | undefined
    try {
      const response = await _fetch('/api/aquisition/still', { cache: 'no-store', signal: controller.signal })
      if (!response.ok) throw new Error(response.statusText)
      pendingUrl = URL.createObjectURL(await response.blob())
      const image = new Image()
      image.src = pendingUrl
      await image.decode()
      if (controller.signal.aborted) return
      clearPhoto()
      photo.value = image
      pendingUrl = undefined
    } catch (error) {
      if (!controller.signal.aborted) {
        console.warn('Camera sample failed', error)
        Notify.create({ color: 'negative', message: t('Could not capture a sample photo. Please try again.') })
      }
    } finally {
      if (pendingUrl) URL.revokeObjectURL(pendingUrl)
      capturing.value = false
    }
  }

  return { photo, capturing, cameraActive: computed(() => capturing.value || !!photo.value), capture, clearPhoto }
}
