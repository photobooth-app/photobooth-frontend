import { Resolve, type JsonSchema } from '@jsonforms/core'

interface Reference {
  fixed?: Record<string, Record<string, string>>
  source?: string
  sources?: Record<string, string>
  value: string
  label: string
  secondary_label?: string
  enabled?: string
}

export interface FieldOptions {
  config_id?: boolean
  id_sources?: string[]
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

// A single source is relative to the parent. Named groups use paths from the form root.
export function referenceOptions(parent: unknown, ref: Reference, root: unknown) {
  const sources = ref.sources ? Object.entries(ref.sources) : [[ref.source!, '']]
  const options = sources.flatMap(([path, group]) => {
    const rows = Resolve.data(ref.sources ? root : parent, path)
    if (!Array.isArray(rows)) return []
    const labels = uniqueLabels(
      rows.map(row => [row[ref.label], ref.secondary_label && Resolve.data(row, ref.secondary_label)].filter(Boolean).join(' · ')),
      rows.map(row => row[ref.value])
    )
    return rows.map((row, index) => ({
      value: row[ref.value] as string,
      group,
      optionLabel: labels[index],
      heading: index === 0 ? group : '',
      disable: !!ref.enabled && !row[ref.enabled],
    }))
  })
  for (const [group, entries] of Object.entries(ref.fixed ?? {})) {
    Object.entries(entries).forEach(([value, optionLabel], index) => {
      options.push({ value, group, optionLabel, heading: index === 0 ? group : '', disable: false })
    })
  }
  return options.map(option => ({ ...option, label: [option.group, option.optionLabel].filter(Boolean).join(' · ') }))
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
