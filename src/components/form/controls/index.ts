// export * from './components';
// export * from './directives';

import {
  type JsonFormsRendererRegistryEntry,
  rankWith,
  isStringControl,
  isNumberControl,
  isIntegerControl,
  or,
  and,
  hasType,
  type JsonSchema,
  schemaMatches,
  schemaSubPathMatches,
  uiTypeIs,
  isBooleanControl,
  formatIs,
  optionIs,
  isEnumControl,
  schemaTypeIs,
} from '@jsonforms/core'

import ReferenceControlRenderer from './ReferenceControlRenderer.vue'
import { fieldOptions } from '../util/references'
import { default as BooleanToggleControlRenderer } from './BooleanToggleControlRenderer.vue'
import { default as ColorControlRenderer } from './ColorControlRenderer.vue'
import { default as EnumArrayControlRenderer } from './EnumArrayControlRenderer.vue'
import { default as EnumControlRenderer } from './EnumControlRenderer.vue'
import { default as NumberControlRenderer } from './NumberControlRenderer.vue'
import { default as SliderControlRenderer } from './SliderControlRenderer.vue'
import { default as StringControlRenderer } from './StringControlRenderer.vue'
import { default as StringAutosuggestControlRenderer } from './StringAutosuggestControlRenderer.vue'

export const BooleanToggleControlRendererEntry: JsonFormsRendererRegistryEntry = {
  renderer: BooleanToggleControlRenderer,
  tester: rankWith(1.1, isBooleanControl),
}
export const ColorControlRendererEntry: JsonFormsRendererRegistryEntry = {
  renderer: ColorControlRenderer,
  tester: rankWith(1.1, and(isStringControl, or(formatIs('color'), optionIs('format', 'color')))),
}

const hasOneOfItems = (schema: JsonSchema): boolean =>
  schema.oneOf !== undefined &&
  schema.oneOf.length > 0 &&
  (schema.oneOf as JsonSchema[]).every((entry: JsonSchema) => {
    return entry.const !== undefined
  })

const hasEnumItems = (schema: JsonSchema): boolean => schema.type === 'string' && schema.enum !== undefined
export const EnumArrayControlRendererEntry: JsonFormsRendererRegistryEntry = {
  renderer: EnumArrayControlRenderer,
  tester: rankWith(
    5.2,
    and(
      uiTypeIs('Control'),
      and(
        schemaMatches(schema => hasType(schema, 'array') && !Array.isArray(schema.items)),
        schemaSubPathMatches('items', schema => {
          return hasOneOfItems(schema) || hasEnumItems(schema)
        })
      )
    )
  ),
}
export const EnumControlRendererEntry: JsonFormsRendererRegistryEntry = {
  renderer: EnumControlRenderer,
  tester: rankWith(2.1, isEnumControl),
}
export const NumberControlRendererEntry: JsonFormsRendererRegistryEntry = {
  renderer: NumberControlRenderer,
  tester: rankWith(1.1, or(isNumberControl, isIntegerControl)),
}

const isRangeControl = and(
  uiTypeIs('Control'),
  or(schemaTypeIs('number'), schemaTypeIs('integer')),
  schemaMatches(function (schema) {
    return (
      Object.prototype.hasOwnProperty.call(schema, 'maximum') &&
      Object.prototype.hasOwnProperty.call(schema, 'minimum') &&
      Object.prototype.hasOwnProperty.call(schema, 'default')
    )
  }),
  //custom part: can pass in via pydantic json_schema_extra:
  schemaMatches(
    (schema: JsonSchema) =>
      'ui_schema_extra' in schema && typeof schema.ui_schema_extra === 'object' && (schema.ui_schema_extra as any).slider === true
  )
)
export const SliderControlRendererEntry: JsonFormsRendererRegistryEntry = {
  renderer: SliderControlRenderer,
  tester: rankWith(4.1, isRangeControl),
}
export const StringAutosuggestControlRendererEntry: JsonFormsRendererRegistryEntry = {
  renderer: StringAutosuggestControlRenderer,
  tester: rankWith(
    3.1,
    and(
      isStringControl,
      schemaMatches((schema: JsonSchema) => 'list_api' in schema && typeof schema.list_api === 'string' && schema.list_api.length > 0)
    )
  ),
}
export const StringControlRendererEntry: JsonFormsRendererRegistryEntry = {
  renderer: StringControlRenderer,
  tester: rankWith(1.1, isStringControl),
}

export const controlRenderers = [
  {
    renderer: ReferenceControlRenderer,
    tester: rankWith(
      5,
      and(
        isStringControl,
        schemaMatches(schema => !!fieldOptions(schema)?.reference)
      )
    ),
  },
  BooleanToggleControlRendererEntry,
  ColorControlRendererEntry,
  EnumArrayControlRendererEntry,
  EnumControlRendererEntry,
  NumberControlRendererEntry,
  SliderControlRendererEntry,
  StringAutosuggestControlRendererEntry,
  StringControlRendererEntry,
]
