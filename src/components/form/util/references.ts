import { Resolve, type JsonSchema } from '@jsonforms/core'

interface Reference {
  source: string
  value: string
  label: string
  secondary_label?: string
  enabled?: string
}

export interface FieldOptions {
  config_id?: boolean
  reference?: Reference
}

export function fieldOptions(schema?: JsonSchema): FieldOptions | undefined {
  return (schema as { ui_schema_extra?: FieldOptions } | undefined)?.ui_schema_extra
}

export function uniqueLabels(labels: string[], ids: string[]) {
  const seen = new Set<string>()
  const duplicates = new Set<string>()
  for (const label of labels) {
    if (seen.has(label)) duplicates.add(label)
    seen.add(label)
  }
  return labels.map((label, index) => {
    if (!label) return ids[index]
    return duplicates.has(label) ? `${label} · ${ids[index]}` : label
  })
}

// The source is relative to the object containing the reference, including inside array rows.
export function referenceOptions(parent: unknown, ref: Reference) {
  const rows = Resolve.data(parent, ref.source)
  if (!Array.isArray(rows)) return []
  const options = rows.map(row => {
    const value = row[ref.value] as string
    const label = [row[ref.label], ref.secondary_label && Resolve.data(row, ref.secondary_label)].filter(Boolean).join(' · ')
    return { value, label, disable: !!ref.enabled && !row[ref.enabled] }
  })
  const labels = uniqueLabels(
    options.map(option => option.label),
    options.map(option => option.value)
  )
  return options.map((option, index) => ({ ...option, label: labels[index] }))
}

export function validReference(options: ReturnType<typeof referenceOptions>, value: unknown) {
  const matches = options.filter(option => option.value === value)
  return matches.length === 1 && !matches[0].disable
}

const alphabet = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'

// getRandomValues also works when the booth is accessed over HTTP on a LAN.
export function newConfigId(used: Set<string>): string {
  for (;;) {
    let id = ''
    while (id.length < 8) {
      for (const byte of crypto.getRandomValues(new Uint8Array(8))) {
        // Accept four complete sets of 62 values so all characters are equally likely.
        if (byte < 248) id += alphabet[byte % alphabet.length]
        if (id.length === 8) break
      }
    }
    if (!used.has(id)) return id
  }
}
