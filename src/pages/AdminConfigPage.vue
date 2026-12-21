<template>
  <q-page id="config-page" padding>
    <q-tabs no-caps mobile-arrows dense align="left">
      <q-route-tab
        v-for="(element, index) in configurables"
        :key="index"
        :disable="saving"
        :to="{ name: 'config', params: { section: element } }"
        :label="element.replace(/_/g, ' ').split('.').pop()"
        replace
        style="text-transform: capitalize"
      />
    </q-tabs>
    <json-forms
      v-if="!isLoadingState && !loadFailed"
      :data="configuration"
      :readonly="saving"
      :additional-errors="serverErrors"
      :ajv="ajv"
      :renderers="renderers"
      :schema="schema"
      :uischema="cuischema"
      @change="onChange"
    />

    <div v-else class="q-pa-md flex flex-center">
      <div>
        <div v-if="loadFailed">{{ $t('Could not load configuration.') }}</div>
        <q-spinner-gears v-else size="xl" color="primary" />
      </div>
    </div>

    <q-page-sticky position="bottom-right" class="q-ma-lg">
      <div class="row self-end items-end">
        <!-- linter error, see open issue: https://github.com/intlify/vue-i18n-next/issues/1403-->
        <q-btn v-if="issues.length" no-caps color="negative" icon="sym_o_error" :label="$t('Configuration errors') + ' (' + issues.length + ')'">
          <q-menu ref="issueMenu" max-height="45vh">
            <q-list style="max-width: min(32rem, 90vw)">
              <q-item v-for="(issue, index) in issues" :key="index" clickable @click="showIssue(issue)">
                <q-item-section>
                  <q-item-label>{{ getControlPath(issue).split('.').join(' → ') }}</q-item-label>
                  <q-item-label caption class="text-negative">{{ issue.message }}</q-item-label>
                </q-item-section>
              </q-item>
            </q-list>
          </q-menu>
        </q-btn>
        <q-btn
          no-caps
          :disable="saving || isLoadingState || loadFailed"
          class="q-ml-sm"
          :label="$t('BTN_LABEL_RESET_CONFIG')"
          @click="confirm_reset_config = true"
        />
        <q-btn no-caps :disable="saving || isLoadingState" class="q-ml-sm" :label="$t('BTN_LABEL_RELOAD_CONFIG')" @click="updateFormSchema()" />
        <div class="q-ml-sm column">
          <q-toggle v-model="autoReloadServicesOnSave" :disable="saving" :label="$t('Apply')">
            <q-tooltip>{{ $t('Reload services on save to apply settings. Reloading might take some time.') }} </q-tooltip>
          </q-toggle>
          <q-btn
            no-caps
            color="primary"
            :loading="saving"
            :disable="isLoadingState || loadFailed"
            :label="$t('BTN_LABEL_PERSIST_CONFIG')"
            @click="saveConfig()"
          />
        </div>
      </div>
    </q-page-sticky>

    <q-dialog v-model="confirm_reset_config">
      <q-card class="q-pa-sm" style="min-width: 350px" flat>
        <q-card-section class="row items-center" style="flex-wrap: nowrap">
          <q-avatar icon="sym_o_delete" color="negative" text-color="white" />
          <p class="q-ml-sm">
            {{
              $t('Are you sure that you want to delete the configuration for {selected_configuration} and reset to the defaults?', {
                selected_configuration: selected_configuration,
              })
            }}
          </p>
        </q-card-section>

        <q-card-actions align="right">
          <q-btn no-caps v-close-popup flat :label="$t('BTN_LABEL_CANCEL')" color="primary" />
          <q-btn no-caps v-close-popup :label="$t('yes, reset')" color="negative" @click="saveConfig(true)" />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>
<script setup lang="ts">
import { computed, markRaw, nextTick, ref, provide, shallowRef, onBeforeMount, useTemplateRef, watch } from 'vue'
import { JsonForms, type JsonFormsChangeEvent } from '@jsonforms/vue'
import { generateDefaultUISchema, getControlPath } from '@jsonforms/core'
import {
  feedbackKey,
  serverError,
  unchangedServerErrors,
  validationIssues,
  type ConfigError,
  type ValidationDetail,
  defaultStyles,
  mergeStyles,
  createAjv,
  quasarRenderers,
} from '@/components/form'
import { _fetch } from '@/util/fetch_api'
import { useConfigurationStore } from '@/stores/configuration-store'
import { useI18n } from 'vue-i18n'
import { Notify, type QMenu } from 'quasar'
import { useRoute, useRouter } from 'vue-router'
import { useLocalStorage } from '@vueuse/core'
import { UnauthorizedError } from '@/util/auth'

const autoReloadServicesOnSave = useLocalStorage('autoReloadServicesOnSave', true)
const route = useRoute()
const router = useRouter()
const configurationStore = useConfigurationStore()
const isLoadingState = ref(true)
const confirm_reset_config = ref(false)

const configurables = ref<string[]>([])
const selected_configuration = computed(() => (route.params.section as string) || 'app')
const loadFailed = ref(false)

const { t } = useI18n()
const configuration = ref({})
const saving = ref(false)
const validationErrors = shallowRef<ConfigError[]>([])
// JSON Forms compares additionalErrors and AJV by identity inside its reactive state.
const serverErrors = ref<ConfigError[]>([])
const issueMenu = useTemplateRef<QMenu>('issueMenu')
const target = shallowRef<{ path: string }>()
const issues = computed(() => [...validationIssues(validationErrors.value), ...serverErrors.value])
provide(feedbackKey, { target, issues })

async function showIssue(issue: ConfigError) {
  // Close first so Quasar restores focus to the menu button before we focus the field.
  issueMenu.value?.hide()
  const path = getControlPath(issue)
  target.value = { path }
  await nextTick()
  target.value = undefined
  const field = document.querySelector<HTMLElement>('[data-config-path="' + CSS.escape(path) + '"]')
  field?.querySelector<HTMLElement>('input, textarea, [tabindex="0"]')?.focus({ preventScroll: true })
  field?.scrollIntoView({ block: 'center', behavior: 'smooth' })
}

const schema = ref({})
const cuischema = ref(generateDefaultUISchema({}))
const ajv = markRaw(
  createAjv({
    multipleOfPrecision: 2,
    useDefaults: false,
    removeAdditional: false,
  })
)
const renderers = Object.freeze([...quasarRenderers])
const myStyles = mergeStyles(defaultStyles, { control: { label: 'q-label' } })
provide('styles', myStyles)

function onChange(event: JsonFormsChangeEvent) {
  if (serverErrors.value.length) serverErrors.value = unchangedServerErrors(serverErrors.value, configuration.value, event.data)
  configuration.value = event.data
  validationErrors.value = (event.errors ?? []).map(error => {
    if (error.keyword === 'ui_schema_extra') return { ...error, message: t('Select an enabled entry.') }
    if (error.keyword === 'requiresLongpress') return { ...error, message: t('System controls require longpress.') }
    if (error.keyword === 'gpioBinding' && error.message) return { ...error, message: t(error.message) }
    if (error.keyword === 'uniqueEnabled') return { ...error, message: t('This input is already assigned to an enabled trigger.') }
    return error
  })
}

async function getJson(url: string) {
  const response = await _fetch(url)
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`)
  return response.json()
}

function reportError(error: unknown, message: string) {
  if (error instanceof UnauthorizedError) {
    router.push('/auth/login')
    return
  }
  Notify.create({ message, caption: String(error), color: 'negative' })
}

onBeforeMount(async () => {
  try {
    configurables.value = await getJson('/api/admin/config/list')
  } catch (error) {
    reportError(error, t('Could not load configuration list.'))
  }
})

// A section can be visited again while the first request is still in flight.
let revision = 0
let pendingWrite: Promise<Response> | undefined
async function updateFormSchema() {
  const request = ++revision
  const url = `/api/admin/config/${selected_configuration.value}`
  confirm_reset_config.value = false
  target.value = undefined
  serverErrors.value = []
  validationErrors.value = []
  isLoadingState.value = true
  loadFailed.value = false
  try {
    if (pendingWrite) await pendingWrite
    if (request !== revision) return
    const [nextSchema, data] = await Promise.all([getJson(url + '/schema'), getJson(url)])
    if (request !== revision) return
    cuischema.value = generateDefaultUISchema(nextSchema, 'TopLevelNavigation')
    schema.value = markRaw(nextSchema)
    configuration.value = data
  } catch (error) {
    if (request !== revision) return
    loadFailed.value = true
    reportError(error, t('Could not load configuration.'))
  } finally {
    if (request === revision) isLoadingState.value = false
  }
}
watch(selected_configuration, updateFormSchema, { immediate: true })

async function saveConfig(reset = false) {
  await nextTick()
  if (saving.value || isLoadingState.value || loadFailed.value) return
  if (!reset && validationErrors.value.length) {
    Notify.create({ message: t('Check the highlighted settings before saving.'), color: 'negative' })
    await showIssue(issues.value[0])
    return
  }

  saving.value = true
  const request = revision
  const section = selected_configuration.value
  const url = `/api/admin/config/${section}`
  const reload = autoReloadServicesOnSave.value
  let persisted = false
  try {
    pendingWrite = reset
      ? _fetch(url, { method: 'DELETE' })
      : _fetch(`${url}?reload=${reload}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(configuration.value),
        })
    const response = await pendingWrite
    if (!reset && response.status === 422) {
      const { detail }: { detail: ValidationDetail[] } = await response.json()
      if (request !== revision) return
      saving.value = false
      serverErrors.value = detail.map(error => serverError(error, configuration.value))
      if (serverErrors.value.length) await showIssue(serverErrors.value[0])
      return
    }
    if (!response.ok) throw new Error(`${response.status} ${response.statusText}`)
    persisted = true
    // Read back normalized values only after the write succeeded.
    const [saved] = await Promise.all([getJson(url), section === 'app' ? configurationStore.refreshPublicConfig() : undefined])
    if (request !== revision) return
    configuration.value = saved
    serverErrors.value = []
    target.value = undefined
    const message = reset
      ? t('Configuration reset.')
      : reload
        ? t('Configuration saved and applied by reloading services.')
        : t('Configuration saved.')
    Notify.create({ message, color: 'positive' })
  } catch (error) {
    if (request !== revision) return
    // Never replace the editor or the store with an error response.
    if (persisted && reset) loadFailed.value = true
    reportError(error, persisted ? t('Configuration changed, but reloading it failed.') : t('Could not change configuration.'))
  } finally {
    pendingWrite = undefined
    saving.value = false
  }
}
</script>
<style lang="scss">
.control-wrapper {
  margin-bottom: 10px;
  grid-gap: 10px;
}

.control-wrapper .control-description-wrapper,
.array-list-description {
  color: $grey;
}
</style>
