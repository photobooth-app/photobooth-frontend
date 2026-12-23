// The parts of the config schema (as emitted by Pydantic, references inlined) the form understands.
import cloneDeep from 'lodash/cloneDeep'
import startCase from 'lodash/startCase'
import type { ComputedRef, InjectionKey, Ref } from 'vue'
import type { FieldOptions } from '../form/util/references'

export interface Schema {
  type?: string
  format?: string
  title?: string
  description?: string
  default?: unknown
  const?: unknown
  enum?: (string | number)[]
  properties?: Record<string, Schema>
  items?: Schema
  oneOf?: Schema[]
  anyOf?: Schema[]
  minimum?: number
  maximum?: number
  multipleOf?: number
  minItems?: number
  maxItems?: number
  writeOnly?: boolean
  list_api?: string
  computeIntense?: boolean
  deprecated?: boolean
  ui_schema_extra?: FieldOptions & { slider?: boolean; enabled_if?: string }
  /** set by normalize() */
  nullable?: boolean
}

export type Obj = Record<string, unknown>

export const formKey: InjectionKey<{
  /** server messages by dotted path, e.g. cameras.group_backends.0.description */
  errors: ComputedRef<Record<string, string>>
  root: () => unknown
  /** path to reveal, lists open the entry leading to it */
  target: Ref<string | undefined>
  /** translates texts coming from the backend */
  tr: (text?: string) => string
}> = Symbol('schema form')

export const joinPath = (path: string, key: string | number) => (path ? `${path}.${key}` : String(key))

export const isBelow = (child: string, path: string) => child === path || child.startsWith(path + '.')

export const hasErrorsBelow = (errors: Record<string, string>, path: string) => Object.keys(errors).some(key => isBelow(key, path))

/** `str | None` arrives as anyOf string/null. Merge it into one field. */
export function normalize(schema: Schema): Schema {
  const values = schema.anyOf?.filter(variant => variant.type !== 'null')
  if (!values || values.length !== 1 || schema.anyOf!.length !== 2) return schema
  const { anyOf: _, ...field } = schema
  return {
    ...field,
    ...values[0],
    title: field.title ?? values[0].title,
    description: field.description ?? values[0].description,
    nullable: true,
  }
}

export const fieldLabel = (schema: Schema, name: string) => schema.title ?? startCase(name)

/** discriminators and generated IDs are managed by the form */
export const isHidden = (schema: Schema) => schema.const !== undefined || !!schema.ui_schema_extra?.config_id

/** Whether a switch this field depends on is off, directly or through another switch. */
export function isLocked(properties: Record<string, Schema>, name: string, value: Obj | undefined): boolean {
  const flag = properties[name]?.ui_schema_extra?.enabled_if
  return !!flag && (!value?.[flag] || isLocked(properties, flag, value))
}

export const variantIndex = (schema: Schema, value: unknown) =>
  schema.oneOf!.findIndex(variant =>
    Object.entries(variant.properties ?? {}).every(([name, field]) => field.const === undefined || (value as Obj)?.[name] === field.const)
  )

export function defaultValue(schema: Schema): unknown {
  if (schema.default !== undefined) return cloneDeep(schema.default)
  if (schema.const !== undefined) return schema.const
  if (schema.oneOf) return defaultValue(schema.oneOf[0])
  if (schema.type === 'object')
    return Object.fromEntries(
      Object.entries(schema.properties ?? {})
        .filter(([, field]) => field.const !== undefined || field.default !== undefined)
        .map(([name, field]) => [name, defaultValue(field)])
    )
  return { array: [], boolean: false, string: '', integer: 0, number: 0 }[schema.type!]
}

/** first visible text or number of a list entry, prefixed with the variant title for tagged unions */
export function itemLabel(schema: Schema, value: unknown, tr: (text?: string) => string): string {
  const variant = schema.oneOf?.[variantIndex(schema, value)]
  const found = Object.entries((variant ?? schema).properties ?? {})
    .map(([name, field]) => [name, normalize(field)] as const)
    .find(([, f]) => !isHidden(f) && !f.ui_schema_extra?.reference && ['string', 'integer', 'number'].includes(f.type!))
  let text = found ? `${((value as Obj)?.[found[0]] as string | number | undefined) ?? ''}` : ''
  if (found?.[1].format === 'file-path') text = text.split(/[\\/]/).pop()!
  return [tr(variant?.title), text].filter(Boolean).join(': ')
}

/** Pydantic inserts the tag of a discriminated union into loc. The form path does not contain it. */
export function errorPath(loc: (string | number)[], data: unknown): string {
  const segments: (string | number)[] = []
  let current = data
  for (const [index, key] of loc.entries()) {
    if (current && typeof current === 'object') {
      // The tag can also be the leaf name, e.g. elements/0/image/image.
      if (index < loc.length - 1 && Object.entries(current).some(([name, value]) => (name === 'type' || name.endsWith('_type')) && value === key))
        continue
      current = (current as Obj)[key]
    }
    segments.push(key)
  }
  return segments.join('.')
}
