import { computed, onScopeDispose, shallowReactive, watch } from 'vue'
import { userfileUrl, isImageElement, type LayoutDraft } from './layout'

// Match ImageFrameStep: the bounding box of all partially transparent pixels.
export function frameOpening(image: HTMLImageElement) {
  const { naturalWidth: width, naturalHeight: height } = image
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')!
  context.drawImage(image, 0, 0)
  const { data } = context.getImageData(0, 0, width, height)
  let left = width,
    top = height,
    right = -1,
    bottom = -1
  for (let y = 0, i = 3; y < height; y++) {
    for (let x = 0; x < width; x++, i += 4) {
      if (data[i] === 255) continue
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = y
    }
  }
  return right < 0 ? null : { x: left, y: top, width: right - left + 1, height: bottom - top + 1 }
}

export function usePreviewFonts(layout: () => LayoutDraft) {
  const families = shallowReactive(new Map<string, string>())
  const faces = new Map<string, FontFace>()
  const fonts = computed(() => layout().canvas_elements.flatMap(e => (isImageElement(e) || !e.font ? [] : [e.font])))
  watch(
    fonts,
    paths => {
      for (const path of paths) {
        if (faces.has(path)) continue
        const family = 'layout-font-' + faces.size
        const face = new FontFace(family, 'url("' + userfileUrl(path) + '")')
        faces.set(path, face)
        face
          .load()
          .then(() => {
            if (!faces.has(path)) return
            document.fonts.add(face)
            families.set(path, family)
          })
          .catch(error => console.warn('Preview font unavailable', path, error))
      }
    },
    { immediate: true }
  )
  onScopeDispose(() => {
    faces.forEach(face => document.fonts.delete(face))
    faces.clear()
  })
  return families
}
