<template>
  <div :data-config-path="path" class="q-mb-md" :class="{ 'q-pt-sm': path.includes('.') }">
    <div class="row items-center q-gutter-x-sm">
      <div class="text-h6">{{ title }}</div>
      <q-btn flat round color="grey-6" icon="sym_o_add" :aria-label="$t('Add')" :disable="disable || full" @click="addEntry">
        <q-tooltip>{{ $t('Add') }}</q-tooltip>
      </q-btn>
    </div>
    <div v-if="form.errors.value[path]" class="text-negative">{{ form.errors.value[path] }}</div>
    <DescriptionText :text="schema.description" />

    <div ref="list">
      <div v-for="(row, index) in rows" :key="keys[index]" class="schema-array__entry">
        <q-btn
          v-if="duplicateId(index)"
          flat
          no-caps
          color="negative"
          :label="$t('Duplicate ID – assign a new ID to this entry')"
          @click="repairId(index)"
        />
        <q-expansion-item
          v-model="open[keys[index]]"
          switch-toggle-side
          expand-separator
          :data-config-path="joinPath(path, index)"
          header-style="border-radius: 5px"
          :header-class="{ 'schema-array__new': highlighted === keys[index] }"
          @after-show="scrollToAdded(index)"
        >
          <template #header>
            <q-item-section>
              <div class="row items-center q-gutter-x-xs">
                <span>{{ labels[index] }}</span>
                <span v-if="idField" @click.stop @keydown.stop @keyup.stop>
                  <q-chip
                    clickable
                    dense
                    text-color="grey-6"
                    class="schema-array__chip q-my-none q-ml-sm"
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
                <q-btn
                  flat
                  size="sm"
                  color="negative"
                  icon="sym_o_delete"
                  :aria-label="$t('Remove')"
                  :disable="rows.length <= (schema.minItems ?? 0)"
                  @click.stop="askRemove(index)"
                  @keyup.stop
                />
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

    <q-dialog v-model="confirmRemove">
      <q-card class="q-pa-sm" style="min-width: 350px" flat>
        <q-card-section class="row items-center" style="flex-wrap: nowrap">
          <q-avatar icon="sym_o_delete" color="negative" text-color="white" />
          <span class="q-ml-sm">{{ $t('Are you sure you want to delete “{name}”?', { name: removing.name }) }}</span>
        </q-card-section>
        <q-card-actions align="right">
          <q-btn v-close-popup no-caps flat :label="$t('BTN_LABEL_CANCEL')" color="primary" />
          <q-btn v-close-popup no-caps :label="$t('Yes, delete')" color="negative" @click="removeConfirmed" />
        </q-card-actions>
      </q-card>
    </q-dialog>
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

// A new entry is the only open one of its list. It is scrolled to and highlighted once it has its full height.
let added: number | undefined
const highlighted = ref<number>()
async function addEntry() {
  add(defaultValue(props.schema.items!) as Obj)
  added = keys.value.at(-1)!
  // opening it after it has been rendered closed makes it report when it is done
  await nextTick()
  open.value = { [added]: true }
}
function scrollToAdded(index: number) {
  if (keys.value[index] !== added) return
  highlighted.value = added
  added = undefined
  list.value?.children[index]?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  // the class goes again, moving the element would replay the animation
  setTimeout(() => (highlighted.value = undefined), 2000)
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

// the entry is remembered by its key, its name stays readable while the dialog closes
const confirmRemove = ref(false)
const removing = ref({ key: -1, name: '' })
function askRemove(index: number) {
  removing.value = { key: keys.value[index], name: labels.value[index] }
  confirmRemove.value = true
}
function removeConfirmed() {
  const index = keys.value.indexOf(removing.value.key)
  if (index !== -1) remove(index)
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
const list = useTemplateRef<HTMLElement>('list')
useSortable(list, rows, sortOptions as UseSortableOptions)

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
/* see-through, so it stays neutral in the light and the dark theme */
.schema-array__chip {
  background: rgba(128, 128, 128, 0.18);
}

.schema-array__id {
  user-select: all;
  font-size: 12px;
}

/* keeps a scrolled-to entry clear of the header at the top */
.schema-array__entry {
  scroll-margin-top: 72px;
}

/* the header is rendered by Quasar */
:deep(.schema-array__new) {
  animation: schema-array-flash 2s ease-out;
}

@keyframes schema-array-flash {
  0%,
  35% {
    background: color-mix(in srgb, var(--q-primary) 35%, transparent);
  }
  100% {
    background: transparent;
  }
}

@media (prefers-reduced-motion: reduce) {
  :deep(.schema-array__new) {
    animation: none;
    background: color-mix(in srgb, var(--q-primary) 35%, transparent);
  }
}

/* an open entry keeps the background which Quasar shows while the mouse is over its header */
:deep(.q-expansion-item--expanded > .q-expansion-item__container > .q-item > .q-focus-helper) {
  background: currentcolor;
  opacity: 0.15;
}

:deep(.q-expansion-item--expanded > .q-expansion-item__container > .q-item > .q-focus-helper::before) {
  opacity: 0.1;
}

:deep(.q-expansion-item--expanded > .q-expansion-item__container > .q-item > .q-focus-helper::after) {
  opacity: 0.4;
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
