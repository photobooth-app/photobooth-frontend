<template>
  <div :class="styles.arrayList.label" :data-config-path="control.path">{{ control.label }}</div>
  <div v-if="listError" class="text-negative">{{ listError }}</div>
  <div :class="styles.arrayList.description">{{ control.description }}</div>

  <q-card v-if="control.visible" flat :class="styles.arrayList.root">
    <div v-for="(element, index) in control.data as Array<any>" :key="`${control.path}-${index}`" :class="styles.arrayList.itemWrapper">
      <q-btn
        v-if="duplicateId(index)"
        flat
        no-caps
        color="negative"
        :disable="!control.enabled"
        :label="$t('Duplicate ID – assign a new ID to this entry')"
        @click="repairId(index)"
      />
      <array-list-element
        :path="composePaths(control.path, String(index))"
        :move-up="moveUp?.(control.path, index)"
        :move-up-enabled="control.enabled && index > 0"
        :move-down="moveDown?.(control.path, index)"
        :move-down-enabled="control.enabled && index < control.data.length - 1"
        :copy-enabled="control.enabled"
        :copy="() => copy(index)"
        :delete-enabled="control.enabled && !minItemsReached"
        :delete="removeItems?.(control.path, [index])"
        :label="itemLabels[index]"
        :styles="styles"
      >
        <template v-if="editorSchema && element?.processing" #actions>
          <editor-button
            :schema="editorSchema"
            :config="element.processing"
            :disabled="!control.enabled || control.readonly"
            @apply="applyLayout(index, $event)"
          />
        </template>
        <template v-if="itemIds[index]" #after-label>
          <span class="row no-wrap items-center text-caption text-grey-7 q-pl-xs" @click.stop @keydown.stop @keyup.stop>
            <code class="config-id">{{ itemIds[index] }}</code>
            <q-btn flat round dense size="sm" icon="sym_o_content_copy" :aria-label="$t('Copy ID')" @click="copyId(itemIds[index])">
              <q-tooltip>{{ $t('Copy this ID for API URLs and external services') }}</q-tooltip>
            </q-btn>
          </span>
        </template>
        <dispatch-renderer
          :schema="control.schema"
          :uischema="childUiSchema"
          :path="composePaths(control.path, `${index}`)"
          :enabled="control.enabled"
          :renderers="control.renderers"
          :cells="control.cells"
        />
      </array-list-element>
    </div>

    <!--eslint-disable-next-line @intlify/vue-i18n/no-raw-text-->
    <div v-if="noData" :class="styles.arrayList.noData">no data</div>
  </q-card>
  <div align="right">
    <q-btn
      rounded
      unelevated
      color="grey"
      icon-right="sym_o_add"
      label="Add"
      :class="styles.arrayList.addButton"
      :disabled="!control.enabled || (appliedOptions.restrict && maxItemsReached)"
      @click="addButtonClick"
    />
  </div>
</template>

<script lang="ts">
import { Actions, getControlPath, composePaths, createDefaultValue, type ControlElement, Resolve, type JsonSchema } from '@jsonforms/core'
import { defineComponent } from 'vue'
import { copyToClipboard, Notify } from 'quasar'
import { DispatchRenderer, rendererProps, useDispatch, useJsonForms, useJsonFormsArrayControl, type RendererProps } from '@jsonforms/vue'
import { useConfigFeedback, useQuasarArrayControl } from '../util'
import { fieldOptions, newConfigId, referenceOptions } from '../util/references'
import EditorButton from '../../editor/EditorButton.vue'
import type { Processing } from '../../editor/layout'
import ArrayListElement from './ArrayListElement.vue'

export default defineComponent({
  name: 'ArrayListRenderer',
  components: {
    ArrayListElement,
    EditorButton,
    DispatchRenderer,
  },
  props: {
    ...rendererProps<ControlElement>(),
  },
  setup(props: RendererProps<ControlElement>) {
    return { form: useJsonForms(), dispatch: useDispatch(), ...useQuasarArrayControl(useJsonFormsArrayControl(props)), ...useConfigFeedback() }
  },
  computed: {
    editorSchema(): JsonSchema | undefined {
      if (!this.control.schema.properties?.processing) return undefined
      const schema = Resolve.schema(this.control.schema, '#/properties/processing', this.control.rootSchema)
      const fields = schema?.properties
      if (
        (fields?.merge_definition && fields.canvas_width && fields.canvas_elements) ||
        (fields?.img_frame && fields.elements && fields.elements_enable)
      )
        return schema
      return undefined
    },
    idField(): string | undefined {
      const fields = this.control.schema.properties ?? {}
      return Object.keys(fields).find(key => fieldOptions(fields[key])?.config_id)
    },
    itemIds(): string[] {
      const key = this.idField
      return key ? (this.control.data ?? []).map((row: Record<string, string>) => row[key]) : []
    },
    scopedIds(): string[] {
      const key = this.idField
      if (!key) return []
      const sources = fieldOptions(this.control.schema.properties?.[key])?.id_sources
      if (!sources) return this.itemIds
      return sources.flatMap(path => {
        const rows = Resolve.data(this.form.core?.data, path)
        return Array.isArray(rows) ? rows.map(row => row[key]) : []
      })
    },
    itemLabels(): string[] {
      const fields = this.control.schema.properties ?? {}
      const key = Object.keys(fields).find(name => fieldOptions(fields[name])?.reference?.sources)
      if (key) {
        const ref = fieldOptions(fields[key])!.reference!
        const options = referenceOptions(undefined, ref, this.form.core?.data)
        return (this.control.data ?? []).map((row: Record<string, unknown>, index: number) => {
          const selected = options.find(option => option.value === row[key])
          const label = [this.childLabelForIndex(index), row.trigger_on].filter(Boolean).join(' · ')
          const name = [label, selected?.label ?? this.$t('Missing selection')].filter(Boolean).join(' → ')
          return row.enabled === false ? this.$t('{name} (disabled)', { name }) : name
        })
      }
      return (this.control.data ?? []).map((_: unknown, index: number) => this.childLabelForIndex(index))
    },
    listError() {
      return this.issues.find(error => getControlPath(error) === this.control.path)?.message
    },
    noData(): boolean {
      return !this.control.data || this.control.data.length === 0
    },
    arraySchema(): JsonSchema | undefined {
      return Resolve.schema(this.schema, this.control.uischema.scope, this.control.rootSchema)
    },
    maxItemsReached(): boolean | undefined {
      return (
        this.arraySchema !== undefined &&
        this.arraySchema.maxItems !== undefined &&
        this.control.data !== undefined &&
        this.control.data.length >= this.arraySchema.maxItems
      )
    },
    minItemsReached(): boolean | undefined {
      return (
        this.arraySchema !== undefined &&
        this.arraySchema.minItems !== undefined &&
        this.control.data !== undefined &&
        this.control.data.length <= this.arraySchema.minItems
      )
    },
  },
  methods: {
    composePaths,
    async copyId(id: string) {
      try {
        await copyToClipboard(id)
        Notify.create({ message: this.$t('ID copied'), color: 'positive', timeout: 1200 })
      } catch {
        Notify.create({ message: this.$t('Could not copy the ID. Select it and copy it manually.'), color: 'negative' })
      }
    },
    duplicateId(index: number) {
      return this.idField && this.scopedIds.indexOf(this.itemIds[index]) !== this.scopedIds.lastIndexOf(this.itemIds[index])
    },
    applyLayout(index: number, config: Processing) {
      this.dispatch(Actions.update(`${this.control.path}.${index}.processing`, () => config))
      Notify.create({ message: this.$t('Layout applied. Save the configuration to keep it.'), color: 'info', icon: 'sym_o_info' })
    },
    repairId(index: number) {
      if (!this.duplicateId(index)) return
      const path = `${this.control.path}.${index}.${this.idField}`
      this.dispatch(Actions.update(path, () => newConfigId(new Set(this.scopedIds))))
    },
    appendItem(item: any) {
      if (this.idField) item = { ...item, [this.idField]: newConfigId(new Set(this.scopedIds)) }
      this.addItem(this.control.path, item)()
    },
    addButtonClick() {
      this.appendItem(createDefaultValue(this.control.schema, this.control.rootSchema))
    },
    copy(index: number) {
      const copy = JSON.parse(JSON.stringify(this.control.data[index]))
      if (typeof copy?.name === 'string') copy.name += ' - copy'
      this.appendItem(copy)
    },
  },
})
</script>

<style scoped>
.config-id {
  user-select: all;
}
</style>
