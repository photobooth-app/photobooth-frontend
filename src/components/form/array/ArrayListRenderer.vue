<template>
  <div :class="styles.arrayList.label" :data-config-path="control.path">{{ control.label }}</div>
  <div v-if="listError" class="text-negative">{{ listError }}</div>
  <div :class="styles.arrayList.description">{{ control.description }}</div>

  <q-card v-if="control.visible" flat :class="styles.arrayList.root">
    <!-- eslint-disable-next-line vue/no-unused-vars -->
    <div v-for="(_element, index) in control.data as Array<any>" :key="`${control.path}-${index}`" :class="styles.arrayList.itemWrapper">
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
import { DispatchRenderer, rendererProps, useDispatch, useJsonFormsArrayControl, type RendererProps } from '@jsonforms/vue'
import { useConfigFeedback, useQuasarArrayControl } from '../util'
import { fieldOptions, newConfigId, uniqueLabels } from '../util/references'
import ArrayListElement from './ArrayListElement.vue'

export default defineComponent({
  name: 'ArrayListRenderer',
  components: {
    ArrayListElement,
    DispatchRenderer,
  },
  props: {
    ...rendererProps<ControlElement>(),
  },
  setup(props: RendererProps<ControlElement>) {
    return { dispatch: useDispatch(), ...useQuasarArrayControl(useJsonFormsArrayControl(props)), ...useConfigFeedback() }
  },
  computed: {
    idField(): string | undefined {
      const fields = this.control.schema.properties ?? {}
      return Object.keys(fields).find(key => fieldOptions(fields[key])?.config_id)
    },
    itemIds(): string[] {
      const key = this.idField
      return key ? (this.control.data ?? []).map((row: Record<string, string>) => row[key]) : []
    },
    itemLabels(): string[] {
      const labels = (this.control.data ?? []).map((_: unknown, index: number) => this.childLabelForIndex(index))
      return this.idField ? uniqueLabels(labels, this.itemIds) : labels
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
    duplicateId(index: number) {
      return this.idField && this.itemIds.indexOf(this.itemIds[index]) !== this.itemIds.lastIndexOf(this.itemIds[index])
    },
    repairId(index: number) {
      if (!this.duplicateId(index)) return
      const path = `${this.control.path}.${index}.${this.idField}`
      this.dispatch(Actions.update(path, () => newConfigId(new Set(this.itemIds))))
    },
    appendItem(item: any) {
      if (this.idField) item = { ...item, [this.idField]: newConfigId(new Set(this.itemIds)) }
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
