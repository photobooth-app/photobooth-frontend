<template>
  <div v-if="control.visible">
    <combinator-properties :schema="control.schema" combinatorKeyword="oneOf" :path="path" :rootSchema="control.rootSchema" />
    <!-- {{ control.schema }} -->
    <q-tabs
      v-model="selectIndex"
      dense
      class="text-grey"
      active-color="primary"
      indicator-color="primary"
      align="justify"
      narrow-indicator
      @update:model-value="handleTabChange"
    >
      <q-tab
        :name="oneOfIndex"
        :disable="!control.enabled"
        :label="oneOfRenderInfo.label"
        v-for="(oneOfRenderInfo, oneOfIndex) in oneOfRenderInfos"
        :key="`${control.path}-${oneOfIndex}`"
        no-caps
      />
    </q-tabs>

    <q-tab-panels v-model="selectedIndex">
      <q-tab-panel v-for="(oneOfRenderInfo, oneOfIndex) in oneOfRenderInfos" :name="oneOfIndex" :key="`${control.path}-${oneOfIndex}`">
        <!-- {{ oneOfRenderInfo }} -->
        <dispatch-renderer
          v-if="selectedIndex === oneOfIndex"
          :schema="oneOfRenderInfo.schema"
          :uischema="oneOfRenderInfo.uischema"
          :path="control.path"
          :renderers="control.renderers"
          :cells="control.cells"
          :rootSchema="control.rootSchema"
        />
      </q-tab-panel>
    </q-tab-panels>

    <q-dialog v-model="dialog">
      <q-card class="q-pa-sm" style="min-width: 350px" flat>
        <q-card-section class="row items-center" style="flex-wrap: nowrap">
          <q-avatar icon="sym_o_delete" color="green" text-color="white" />
          <span class="q-ml-sm">{{ $t('The form is cleared when you switch the tab. Do you want to continue?') }}</span>
        </q-card-section>

        <q-card-actions align="right">
          <q-btn no-caps v-close-popup flat :label="$t('BTN_LABEL_CANCEL')" />
          <q-btn no-caps v-close-popup :label="$t('Continue')" color="green" @click="confirm" />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </div>
</template>

<script lang="ts">
import { type CombinatorSubSchemaRenderInfo, type ControlElement, createCombinatorRenderInfos, createDefaultValue } from '@jsonforms/core'
import { DispatchRenderer, rendererProps, type RendererProps, useJsonFormsOneOfControl } from '@jsonforms/vue'
import isEmpty from 'lodash/isEmpty'
import { computed, defineComponent, ref, watch } from 'vue'
import { CombinatorProperties } from './components'
import { matchingVariantIndex, useQuasarControl } from '../util'

export default defineComponent({
  name: 'OneOfTabRenderer',
  components: {
    DispatchRenderer,
    CombinatorProperties,
  },
  props: {
    ...rendererProps<ControlElement>(),
  },
  setup(props: RendererProps<ControlElement>) {
    const input = useJsonFormsOneOfControl(props)
    // A missing/invalid field should not switch an existing tagged object to the first tab.
    const activeVariant = computed(() => {
      const { schema, data, rootSchema, indexOfFittingSchema } = input.control.value
      const index = matchingVariantIndex(schema, data, rootSchema)
      return index >= 0 ? index : indexOfFittingSchema
    })
    const selectedIndex = ref(Math.max(0, activeVariant.value ?? 0))
    const selectIndex = ref(selectedIndex.value)
    const newSelectedIndex = ref(0)
    const dialog = ref(false)

    // Array rows are reused on reorder. Keep the tab in sync with the current item.
    watch(activeVariant, index => {
      if (index !== undefined && index >= 0) {
        selectIndex.value = selectedIndex.value = index
      }
    })

    return {
      ...useQuasarControl(input),
      selectedIndex,
      selectIndex,
      dialog,
      newSelectedIndex,
    }
  },
  computed: {
    oneOfRenderInfos(): CombinatorSubSchemaRenderInfo[] {
      const result = createCombinatorRenderInfos(
        this.control.schema.oneOf!,
        this.control.rootSchema,
        'oneOf',
        this.control.uischema,
        this.control.path,
        this.control.uischemas
      )
      return result.filter(info => info.uischema)
    },
  },
  methods: {
    handleTabChange(): void {
      this.newSelectedIndex = this.selectIndex
      // revert back to the orginal value until the dialog is done
      this.selectIndex = this.selectedIndex

      if (isEmpty(this.control.data)) {
        this.openNewTab(this.newSelectedIndex)
      } else {
        this.dialog = true
      }
    },
    confirm(): void {
      this.openNewTab(this.newSelectedIndex)
      this.dialog = false
    },
    cancel(): void {
      this.dialog = false
    },
    openNewTab(newIndex: number): void {
      if (!this.control.enabled) return
      this.handleChange(this.control.path, createDefaultValue(this.oneOfRenderInfos[newIndex].schema, this.control.rootSchema))
      this.selectIndex = newIndex
      this.selectedIndex = newIndex
    },
  },
})
</script>
