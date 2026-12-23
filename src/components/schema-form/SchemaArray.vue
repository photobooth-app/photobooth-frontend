<template>
  <div :data-config-path="path" class="q-mb-md">
    <div class="text-h6">{{ title }}</div>
    <div v-if="form.errors.value[path]" class="text-negative">{{ form.errors.value[path] }}</div>
    <DescriptionText :text="schema.description" />

    <div ref="list">
      <div v-for="(row, index) in rows" :key="keys[index]">
        <q-btn
          v-if="duplicateId(index)"
          flat
          no-caps
          color="negative"
          :label="$t('Duplicate ID – assign a new ID to this entry')"
          @click="repairId(index)"
        />
        <q-expansion-item v-model="open[keys[index]]" switch-toggle-side expand-separator :data-config-path="joinPath(path, index)">
          <template #header>
            <q-item-section>
              <div class="row items-center q-gutter-x-xs">
                <span>{{ labels[index] }}</span>
                <span v-if="idField" @click.stop @keydown.stop @keyup.stop>
                  <q-chip
                    clickable
                    outline
                    dense
                    color="grey-6"
                    class="q-my-none q-ml-sm"
                    :aria-label="`${$t('Copy ID')}: ${row[idField]}`"
                    @click="copyId(String(row[idField]))"
                  >
                    <code class="schema-array__id">{{ row[idField] }}</code>
                    <q-icon name="sym_o_content_copy" class="q-ml-xs" />
                    <q-tooltip>{{ $t('Copy this ID for API URLs and external services') }}</q-tooltip>
                  </q-chip>
                </span>
                <q-icon v-if="hasErrorsBelow(form.errors.value, joinPath(path, index))" name="sym_o_error" color="negative" />
              </div>
            </q-item-section>
            <q-item-section side>
              <div class="q-gutter-xs">
                <EditorButton
                  v-if="editorSchema && row.processing"
                  :schema="editorSchema"
                  :config="row.processing as Processing"
                  @apply="config => applyLayout(index, config)"
                />
                <q-btn flat size="sm" icon="sym_o_content_copy" :disable="disable || full" @click.stop="copy(row)" />
                <q-btn flat size="sm" icon="sym_o_delete" :disable="rows.length <= (schema.minItems ?? 0)" @click.stop="remove(index)" />
                <q-btn
                  flat
                  size="sm"
                  icon="sym_o_drag_indicator"
                  class="schema-array__handle"
                  :color="grabbed === keys[index] ? 'primary' : undefined"
                  :aria-label="$t('Drag to reorder, or press Enter and use the arrow keys')"
                  :aria-pressed="grabbed === keys[index]"
                  :disable="rows.length < 2"
                  @click.stop="toggleGrab($event, index)"
                  @keydown.up="moveGrabbed($event, index, -1)"
                  @keydown.down="moveGrabbed($event, index, 1)"
                  @keydown.esc="release"
                  @keyup.stop
                  @blur="grabbed = null"
                />
              </div>
            </q-item-section>
          </template>

          <q-card-section v-if="open[keys[index]]">
            <SchemaField
              bare
              :schema="schema.items!"
              name=""
              :path="joinPath(path, index)"
              :disable="disable"
              :model-value="row"
              @update:model-value="value => replaceRow(index, value as Obj)"
            />
          </q-card-section>
        </q-expansion-item>
      </div>
    </div>

    <div class="text-right q-mt-sm">
      <q-btn
        rounded
        unelevated
        color="grey"
        icon-right="sym_o_add"
        :label="$t('Add')"
        :disable="disable || full"
        @click="add(defaultValue(schema.items!) as Obj)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { insertNodeAt, removeNode, useSortable, type UseSortableOptions } from '@vueuse/integrations/useSortable'
import cloneDeep from 'lodash/cloneDeep'
import get from 'lodash/get'
import { copyToClipboard, Notify } from 'quasar'
import { computed, inject, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import EditorButton from '../editor/EditorButton.vue'
import type { Processing } from '../editor/layout'
import { newConfigId, referenceOptions } from './references'
import { defaultValue, formKey, hasErrorsBelow, isBelow, itemLabel, joinPath, type Obj, type Schema } from './schema'
import SchemaField from './SchemaField.vue'

const props = defineProps<{ schema: Schema; path: string; title: string; disable?: boolean }>()
const model = defineModel<Obj[]>()
const form = inject(formKey)!
const { t } = useI18n()

const rows = computed(() => model.value ?? [])
const fields = computed(() => props.schema.items?.properties ?? {})
const full = computed(() => props.schema.maxItems !== undefined && rows.value.length >= props.schema.maxItems)

// Rows are replaced on every edit, so keys are tracked next to them to keep entries open while reordering.
let nextKey = 0
const keys = ref<number[]>([])
const open = ref<Record<number, boolean>>({})
watch(
  () => rows.value.length,
  length => {
    if (length !== keys.value.length) keys.value = rows.value.map(() => nextKey++)
  },
  { immediate: true }
)

// open the entry leading to a field selected in the error list
watch(
  form.target,
  target => {
    if (!target) return
    keys.value.forEach((key, index) => {
      if (isBelow(target, joinPath(props.path, index))) open.value[key] = true
    })
  },
  { immediate: true }
)

const labels = computed(() => {
  const key = Object.keys(fields.value).find(name => fields.value[name].ui_schema_extra?.reference?.sources)
  return rows.value.map((row, index) => {
    const own = itemLabel(props.schema.items!, row)
    if (!key) return own || String(index)
    // triggers: "input · event → action"
    const options = referenceOptions(undefined, fields.value[key].ui_schema_extra!.reference!, form.root())
    const selected = options.find(option => option.value === row[key])
    const name = [[own, row.trigger_on].filter(Boolean).join(' · '), selected ? selected.label : t('Missing selection')].filter(Boolean).join(' → ')
    return row.enabled === false ? t('{name} (disabled)', { name }) : name
  })
})

// generated IDs, unique within this list or across all lists named by id_sources
const idField = computed(() => Object.keys(fields.value).find(name => fields.value[name].ui_schema_extra?.config_id))
function usedIds(): string[] {
  const key = idField.value!
  const sources = fields.value[key].ui_schema_extra?.id_sources
  const lists = sources ? sources.map(source => (get(form.root(), source) as Obj[]) ?? []) : [rows.value]
  return lists.flat().map(row => row[key] as string)
}
function duplicateId(index: number) {
  if (!idField.value) return false
  const id = rows.value[index][idField.value]
  return usedIds().filter(other => other === id).length > 1
}
const withNewId = (row: Obj) => (idField.value ? { ...row, [idField.value]: newConfigId(new Set(usedIds())) } : row)
function repairId(index: number) {
  replaceRow(index, withNewId(rows.value[index]))
}

function add(row: Obj) {
  row = withNewId(row)
  keys.value = [...keys.value, nextKey++]
  model.value = [...rows.value, row]
}

function copy(row: Obj) {
  const duplicate = cloneDeep(row)
  if (typeof duplicate.name === 'string') duplicate.name += ' - copy'
  add(duplicate)
}

function remove(index: number) {
  keys.value = keys.value.filter((_, i) => i !== index)
  model.value = rows.value.filter((_, i) => i !== index)
}

function move(from: number, to: number) {
  if (to < 0 || to >= rows.value.length || from === to) return
  const reorder = <T>(list: T[]) => {
    const next = [...list]
    next.splice(to, 0, ...next.splice(from, 1))
    return next
  }
  keys.value = reorder(keys.value)
  model.value = reorder(rows.value)
}

// sortablejs comes without types, so the parts used here are named
type Sorted = { item: HTMLElement; from: HTMLElement; oldIndex?: number; newIndex?: number }
const sortOptions = {
  handle: '.schema-array__handle',
  animation: 150,
  // the browser's own drag and drop is unreliable on touch screens
  forceFallback: true,
  fallbackClass: 'schema-array__dragged',
  onUpdate: (event: Sorted) => {
    // the dragged element goes back first, Vue renders the new order itself
    removeNode(event.item)
    insertNodeAt(event.from, event.item, event.oldIndex!)
    move(event.oldIndex!, event.newIndex!)
  },
}
useSortable(useTemplateRef<HTMLElement>('list'), rows, sortOptions as UseSortableOptions)

// Arrow keys move the focus in the keyboard navigation, so an entry is picked up with Enter before they move it.
const grabbed = ref<number | null>(null)
function toggleGrab(event: Event, index: number) {
  // a click made by the keyboard has no click count
  if ((event as MouseEvent).detail === 0) grabbed.value = grabbed.value === keys.value[index] ? null : keys.value[index]
}
function release(event: KeyboardEvent) {
  if (grabbed.value === null) return
  event.stopPropagation()
  grabbed.value = null
}
async function moveGrabbed(event: KeyboardEvent, index: number, offset: number) {
  const key = keys.value[index]
  if (grabbed.value !== key) return
  event.preventDefault()
  event.stopPropagation()
  const handle = event.currentTarget as HTMLElement
  move(index, index + offset)
  // moving the element drops the focus
  await nextTick()
  handle.focus()
  grabbed.value = key
}

function replaceRow(index: number, row: Obj) {
  model.value = rows.value.map((old, i) => (i === index ? row : old))
}

// lists of actions with a canvas get the layout editor
const editorSchema = computed(() => {
  const processing = fields.value.processing
  const p = processing?.properties
  if ((p?.merge_definition && p.canvas_width && p.canvas_elements) || (p?.img_frame && p.elements && p.elements_enable)) return processing
  return undefined
})
function applyLayout(index: number, processing: Processing) {
  replaceRow(index, { ...rows.value[index], processing })
  Notify.create({ message: t('Layout applied. Save the configuration to keep it.'), color: 'info', icon: 'sym_o_info' })
}

async function copyId(id: string) {
  try {
    await copyToClipboard(id)
    Notify.create({ message: t('ID copied'), color: 'positive', timeout: 1200 })
  } catch {
    Notify.create({ message: t('Could not copy the ID. Select it and copy it manually.'), color: 'negative' })
  }
}
</script>

<style scoped>
/* stays selectable in case copying is not allowed, for example without https */
.schema-array__id {
  user-select: all;
  font-size: 12px;
}

.schema-array__handle {
  cursor: grab;
  touch-action: none;
}

/* the copy following the pointer needs a background of its own */
.schema-array__dragged {
  background: var(--q-dark-page);
}

:global(body.body--light .schema-array__dragged) {
  background: white;
}
</style>
