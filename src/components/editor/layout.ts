import { createDefaultValue, type JsonSchema } from '@jsonforms/core'
import type {
  SingleImageProcessing,
  CollageMergeDefinition as ApiCollageMergeDefinition,
  CollageProcessing as ApiCollageProcessing,
  ImageElementConfig as ApiImageElementConfig,
  TextElementConfig as ApiTextElementConfig,
} from '@/dto/generated'

export type CollageProcessing = ApiCollageProcessing
export type CollageMergeDefinition = ApiCollageMergeDefinition
export type TextElementConfig = ApiTextElementConfig
export type ImageElementConfig = ApiImageElementConfig
/** element drawn on top of the collage, texts and images in the order of the list */
export type CanvasElement = TextElementConfig | ImageElementConfig

export const isImageElement = (element: CanvasElement): element is ImageElementConfig => element.type === 'image'

/** Use the same defaults as Add and tab switching in the regular form. */
export function layoutDefaults(schema: JsonSchema) {
  const merge = schema.properties!.merge_definition?.items as JsonSchema
  const elements = (schema.properties!.canvas_elements ?? schema.properties!.elements).items as JsonSchema
  const variant = (type: string) => elements.oneOf!.find(entry => entry.properties?.type.const === type)!
  return {
    newMergeDefinition: (): CollageMergeDefinition => createDefaultValue(merge, schema),
    newText: (): TextElementConfig => createDefaultValue(variant('text'), schema),
    newImageElement: (): ImageElementConfig => createDefaultValue(variant('image'), schema),
  }
}

/** files in the config are relative to the backend working directory (userdata/...), the backend serves them at /userdata/... */
export const userfileUrl = (path: string | null | undefined): string | null => {
  if (!path) return null
  return `/${path.replace(/^\.?\/+/, '').replace(/\\/g, '/')}`
}

const PLACEHOLDER_COLORS = ['#1e88e5', '#e53935', '#43a047', '#fb8c00', '#8e24aa', '#00897b', '#6d4c41', '#3949ab']

/**
 * Sample photo shown instead of a real capture: a landscape picture (3:2, like most cameras) with the capture number,
 * so cropping (the backend fits images by covering the slot) is visible in the preview.
 */
export const placeholderImage = (captureNumber: number): string => {
  const color = PLACEHOLDER_COLORS[(captureNumber - 1) % PLACEHOLDER_COLORS.length]
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1500" height="1000" viewBox="0 0 1500 1000">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${color}"/><stop offset="1" stop-color="#212121"/></linearGradient></defs>
<rect width="1500" height="1000" fill="url(#g)"/>
<circle cx="750" cy="390" r="150" fill="#ffffff" fill-opacity="0.85"/>
<path d="M480 1000c0-170 120-300 270-300s270 130 270 300z" fill="#ffffff" fill-opacity="0.85"/>
<text x="750" y="440" font-family="sans-serif" font-size="150" font-weight="700" text-anchor="middle" fill="${color}">${captureNumber}</text>
</svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

/** the backend expects whole, non negative numbers for positions and layers */
export const sanitizeDefinition = (def: CollageMergeDefinition): CollageMergeDefinition => ({
  ...def,
  pos_x: Math.max(0, Math.round(def.pos_x)),
  pos_y: Math.max(0, Math.round(def.pos_y)),
  pos_z: Math.max(0, Math.round(def.pos_z)),
  width: Math.max(1, Math.round(def.width)),
  height: Math.max(1, Math.round(def.height)),
  rotate: Math.round(def.rotate),
})

/** the backend expects whole, non negative numbers for positions and sizes */
export const sanitizeElement = (element: CanvasElement): CanvasElement => {
  if (isImageElement(element)) {
    return {
      ...element,
      pos_x: Math.max(0, Math.round(element.pos_x)),
      pos_y: Math.max(0, Math.round(element.pos_y)),
      width: Math.max(1, Math.round(element.width)),
      height: Math.max(1, Math.round(element.height)),
      rotate: Math.round(element.rotate),
      opacity: Math.min(1, Math.max(0, element.opacity)),
    }
  }
  return {
    ...element,
    type: 'text',
    pos_x: Math.max(0, Math.round(element.pos_x)),
    pos_y: Math.max(0, Math.round(element.pos_y)),
    rotate: Math.round(element.rotate),
    font_size: Math.max(1, Math.round(element.font_size)),
  }
}

export type Processing = CollageProcessing | SingleImageProcessing
export type LayoutDraft = CollageProcessing &
  Partial<Pick<SingleImageProcessing, 'image_filter'>> & { frameMirror?: boolean } & Required<
    Pick<CollageProcessing, 'canvas_width' | 'canvas_height' | 'canvas_elements' | 'watermark'>
  >

// Match Pillow Image.thumbnail: choose the integer dimensions closest to the source aspect ratio.
export function fullStillSize(width: number, height: number, limit: number) {
  if (Math.max(width, height) <= limit) return { width, height }
  const aspect = width / height
  const portrait = height >= width
  const short = portrait ? limit * aspect : limit / aspect
  const lower = Math.floor(short)
  const upper = Math.ceil(short)
  const error = (n: number) => Math.abs(aspect - (portrait ? n / limit : limit / n))
  const side = Math.max(1, error(lower) <= error(upper) ? lower : upper)
  return portrait ? { width: side, height: limit } : { width: limit, height: side }
}

// Single photos have no persisted size or capture slots. Map only fields owned by the editor.
export function readLayout(config: Processing, fullStillLength: number): LayoutDraft {
  const watermark = config.watermark ?? { enable: false, image: null, fill_method: 'cover' as const }
  if ('merge_definition' in config)
    return {
      ...config,
      watermark,
      canvas_width: config.canvas_width ?? 1920,
      canvas_height: config.canvas_height ?? 1280,
      canvas_elements: config.canvas_elements ?? [],
    }
  return {
    canvas_width: fullStillLength,
    canvas_height: Math.round((fullStillLength * 2) / 3),
    merge_definition: [],
    watermark,
    image_filter: config.image_filter,
    capture_remove_background: config.remove_background,
    frameMirror: config.img_frame.mirror_effect,
    canvas_fill_background_enable: config.fill_background_enable,
    canvas_fill_background_color: config.fill_background_color,
    canvas_img_background_enable: config.img_background_enable,
    canvas_img_background_file: config.img_background_file,
    canvas_img_front_enable: config.img_frame.enable,
    canvas_img_front_file: config.img_frame.image,
    canvas_elements_enable: config.elements_enable,
    canvas_elements: config.elements ?? [],
  }
}

export function writeLayout(config: Processing, draft: LayoutDraft): Processing {
  const elements = draft.canvas_elements.map(sanitizeElement)
  if ('merge_definition' in config)
    return {
      ...draft,
      merge_definition: draft.merge_definition.map(sanitizeDefinition),
      canvas_elements: elements,
    }
  return {
    ...config,
    image_filter: draft.image_filter ?? config.image_filter,
    remove_background: draft.capture_remove_background ?? config.remove_background,
    watermark: draft.watermark,
    fill_background_enable: !!draft.canvas_fill_background_enable,
    fill_background_color: draft.canvas_fill_background_color ?? config.fill_background_color,
    img_background_enable: !!draft.canvas_img_background_enable,
    img_background_file: draft.canvas_img_background_file ?? null,
    img_frame: {
      ...config.img_frame,
      mirror_effect: draft.frameMirror ?? config.img_frame.mirror_effect,
      enable: !!draft.canvas_img_front_enable,
      image: draft.canvas_img_front_file ?? null,
    },
    elements_enable: !!draft.canvas_elements_enable,
    elements,
  }
}
