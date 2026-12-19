import type { JsonFormsChangeEvent } from '@jsonforms/vue'
import { inject, type ComputedRef, type InjectionKey, type Ref } from 'vue'
import { createAjv as createAjvCore } from '@jsonforms/core'
import { referenceOptions, validReference, type FieldOptions } from './references'
import get from 'lodash/get.js'
import isEqual from 'lodash/isEqual.js'

// https://jsonforms.discourse.group/t/how-to-register-a-new-field-type/426/2
export const createAjv = (options?: Parameters<typeof createAjvCore>[0]) => {
  const ajv = createAjvCore(options)
  ajv.addFormat('color', /^#([A-F0-9]{3,4}|[A-F0-9]{6}|[A-F0-9]{8})$/i)
  ajv.addFormat('file-path', true) // just added to formats but always validate true, it's checked on the server
  ajv.addKeyword({
    keyword: 'ui_schema_extra',
    errors: false,
    validate({ reference }: FieldOptions, value, _schema, context) {
      if (!reference) return true
      return validReference(referenceOptions(context?.parentData, reference), value)
    },
  })
  return ajv
}

export type ConfigError = NonNullable<JsonFormsChangeEvent['errors']>[number]

export const feedbackKey: InjectionKey<{
  issues: ComputedRef<ConfigError[]>
  target: Ref<{ path: string } | undefined>
}> = Symbol('config-feedback')

export const useConfigFeedback = () => inject(feedbackKey)!

export interface ValidationDetail {
  loc: (string | number)[]
  msg: string
  type: string
  ctx?: { depends_on?: (string | number)[][] }
}

// Pydantic inserts the branch tag of a discriminated union into loc.
// JSON Forms expects a JSON Pointer into the actual document, without that tag.
export function serverError(detail: ValidationDetail, data: unknown): ConfigError {
  const segments: string[] = []
  let current = data
  for (const [index, key] of detail.loc.entries()) {
    if (current && typeof current === 'object') {
      // The tag can also be the leaf name, e.g. elements/0/image/image.
      if (
        index < detail.loc.length - 1 &&
        Object.entries(current).some(([name, value]) => (name === 'type' || name.endsWith('_type')) && value === key)
      )
        continue
      current = (current as Record<string, unknown>)[key]
    }
    segments.push(String(key))
  }
  return {
    instancePath: segments.map(key => '/' + key.replaceAll('~', '~0').replaceAll('/', '~1')).join(''),
    message: detail.msg,
    keyword: detail.type,
    schemaPath: '',
    params: { paths: [segments, ...(detail.ctx?.depends_on ?? [])] },
  }
}

// AJV reports each failed branch. A const mismatch excludes that branch only
// for the object that owns the discriminator, never for another array row.
export function validationIssues(errors: ConfigError[]): ConfigError[] {
  const inactive = errors.flatMap(error => {
    if (error.keyword !== 'const') return []
    const branch = error.schemaPath.match(/^(.*\/oneOf\/\d+\/)properties\/[^/]+\/const$/)?.[1]
    return branch ? [{ branch, path: error.instancePath.slice(0, error.instancePath.lastIndexOf('/')) }] : []
  })
  const active = errors.filter(
    error =>
      !inactive.some(
        ({ branch, path }) => error.schemaPath.startsWith(branch) && (error.instancePath === path || error.instancePath.startsWith(path + '/'))
      )
  )
  // Keep the summary when no more specific error explains that union.
  return active.filter(error => {
    if (error.keyword !== 'oneOf' && error.keyword !== 'anyOf') return true
    return !active.some(
      other =>
        other.schemaPath.startsWith(error.schemaPath + '/') &&
        (other.instancePath === error.instancePath || other.instancePath.startsWith(error.instancePath + '/'))
    )
  })
}

// Keep independent server errors until the next validation. The backend supplies
// related paths such as the switch enabling a required background image.
export function unchangedServerErrors(errors: ConfigError[], before: unknown, after: unknown) {
  const remaining = errors.filter(error =>
    error.params.paths.every((path: (string | number)[]) => (path.length ? isEqual(get(before, path), get(after, path)) : isEqual(before, after)))
  )
  return remaining.length === errors.length ? errors : remaining
}
