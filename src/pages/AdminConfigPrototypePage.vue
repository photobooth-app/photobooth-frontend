<template>
  <q-page padding>
    <q-tabs :model-value="section" no-caps mobile-arrows dense align="left" @update:model-value="openSection">
      <q-tab v-for="name in configurables" :key="name" :name="name" :disable="saving" :label="labels[name] ?? sectionLabel(name)" />
    </q-tabs>

    <q-layout v-if="!loading && !loadFailed">
      <q-drawer v-model="drawer" side="left" :width="250" :breakpoint="800">
        <q-scroll-area class="fit">
          <q-list>
            <q-item v-for="[name, field] in groups" :key="name" v-ripple clickable :active="name === group" @click="openGroup(name)">
              <q-item-section>{{ field.ui_schema_extra?.label ?? sectionLabel(name) }}</q-item-section>
              <q-item-section v-if="hasErrorsBelow(errors, name)" side>
                <q-icon name="sym_o_error" color="negative" />
              </q-item-section>
            </q-item>
          </q-list>
        </q-scroll-area>
        <div style="position: absolute; top: 5px; right: -17px">
          <q-btn dense round unelevated color="green" icon="sym_o_chevron_left" @click="drawer = !drawer" />
        </div>
      </q-drawer>
      <q-page-container>
        <q-page>
          <div v-if="!drawer" style="position: absolute; top: 5px; left: -12px; z-index: 2">
            <q-btn dense round unelevated color="green" icon="sym_o_chevron_right" @click="drawer = !drawer" />
          </div>
          <div class="q-mt-md row justify-center">
            <div class="col-12 col-md-10 q-pl-md" style="padding-bottom: 8rem">
              <template v-for="[name, field] in groups" :key="`${section}.${name}`">
                <SchemaField
                  v-if="name === group"
                  :schema="field"
                  :name="name"
                  :path="name"
                  :parent="configuration"
                  :model-value="configuration[name]"
                  @update:model-value="value => (configuration = { ...configuration, [name]: value })"
                />
              </template>
            </div>
          </div>
          <q-inner-loading :showing="saving" />
        </q-page>
      </q-page-container>
    </q-layout>

    <div v-else class="q-pa-md flex flex-center">
      <div>
        <div v-if="loadFailed">{{ $t('Could not load configuration.') }}</div>
        <q-spinner-gears v-else size="xl" color="primary" />
      </div>
    </div>

    <q-page-sticky position="bottom-right" class="q-ma-lg">
      <div class="row self-end items-end">
        <q-btn v-if="issues.length" no-caps color="negative" icon="sym_o_error" :label="$t('Configuration errors') + ' (' + issues.length + ')'">
          <q-menu ref="issueMenu" max-height="45vh">
            <q-list style="max-width: min(32rem, 90vw)">
              <q-item v-for="[path, message] in issues" :key="path" clickable @click="showIssue(path)">
                <q-item-section>
                  <q-item-label>{{ path.split('.').join(' → ') }}</q-item-label>
                  <q-item-label caption class="text-negative">{{ message }}</q-item-label>
                </q-item-section>
              </q-item>
            </q-list>
          </q-menu>
        </q-btn>
        <q-btn
          no-caps
          :disable="saving || loading || loadFailed"
          class="q-ml-sm"
          :label="$t('BTN_LABEL_RESET_CONFIG')"
          @click="confirmReset = true"
        />
        <q-btn no-caps :disable="saving || loading" class="q-ml-sm" :label="$t('BTN_LABEL_RELOAD_CONFIG')" @click="load" />
        <div class="q-ml-sm column">
          <q-toggle v-model="reload" :disable="saving" :label="$t('Apply')">
            <q-tooltip>{{ $t('Reload services on save to apply settings. Reloading might take some time.') }}</q-tooltip>
          </q-toggle>
          <q-btn
            no-caps
            color="primary"
            :loading="saving"
            :disable="loading || loadFailed"
            :label="$t('BTN_LABEL_PERSIST_CONFIG')"
            @click="save(false)"
          />
        </div>
      </div>
    </q-page-sticky>

    <q-dialog v-model="confirmReset">
      <q-card class="q-pa-sm" style="min-width: 350px" flat>
        <q-card-section class="row items-center" style="flex-wrap: nowrap">
          <q-avatar icon="sym_o_delete" color="negative" text-color="white" />
          <p class="q-ml-sm">
            {{
              $t('Are you sure that you want to delete the configuration for {selected_configuration} and reset to the defaults?', {
                selected_configuration: section,
              })
            }}
          </p>
        </q-card-section>
        <q-card-actions align="right">
          <q-btn v-close-popup no-caps flat :label="$t('BTN_LABEL_CANCEL')" color="primary" />
          <q-btn v-close-popup no-caps :label="$t('yes, reset')" color="negative" @click="save(true)" />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup lang="ts">
import { useLocalStorage } from '@vueuse/core'
import get from 'lodash/get'
import isEqual from 'lodash/isEqual'
import { Notify, type QMenu } from 'quasar'
import { computed, nextTick, onBeforeMount, provide, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import type { ValidationDetail } from '@/components/form/util/validator'
import { errorPath, formKey, hasErrorsBelow, isHidden, type Obj, type Schema } from '@/components/schema-form/schema'
import SchemaField from '@/components/schema-form/SchemaField.vue'
import { useConfigurationStore } from '@/stores/configuration-store'
import { UnauthorizedError } from '@/util/auth'
import { _fetch } from '@/util/fetch_api'

const route = useRoute()
const router = useRouter()
// the backend translates the texts of the schema and its messages
const { t, locale } = useI18n()
const lang = () => `lang=${encodeURIComponent(locale.value)}`
const configurationStore = useConfigurationStore()
const reload = useLocalStorage('autoReloadServicesOnSave', true)

const configurables = ref<string[]>([])
const labels = ref<Record<string, string>>({})
const section = computed(() => (route.params.section as string) || 'app')
const schema = shallowRef<Schema>({})
const configuration = ref<Obj>({})
const loading = ref(true)
const loadFailed = ref(false)
const saving = ref(false)
const confirmReset = ref(false)
const drawer = ref(true)
const target = ref<string>()
const issueMenu = useTemplateRef<QMenu>('issueMenu')

// for configurations without a label: "photobooth.plugins.gpio_lights" -> "gpio lights"
const sectionLabel = (name: string) => name.split('.').pop()!.replace(/_/g, ' ')
const groups = computed(() => Object.entries(schema.value.properties ?? {}).filter(([, field]) => !isHidden(field)))
const group = computed(() => (route.params.group as string) || groups.value[0]?.[0])

function openSection(name: string) {
  router.replace({ name: 'config-prototype', params: { section: name } })
}
function openGroup(name: string) {
  return router.replace({ name: 'config-prototype', params: { section: section.value, group: name } })
}

// ---- server errors ----
interface ServerError extends ValidationDetail {
  ctx?: Record<string, unknown> & ValidationDetail['ctx']
}
interface Issue {
  path: string
  detail: ServerError
  /** an error stays visible until one of these values changes */
  depends: string[]
}
const rejected = shallowRef<{ data: Obj; issues: Issue[] }>({ data: {}, issues: [] })

// Pydantic builds these from a type and parameters, the backend translates its own messages.
const templates: Record<string, string> = {
  less_than_equal: 'Input should be less than or equal to {le}',
  less_than: 'Input should be less than {lt}',
  greater_than_equal: 'Input should be greater than or equal to {ge}',
  greater_than: 'Input should be greater than {gt}',
  multiple_of: 'Input should be a multiple of {multiple_of}',
  int_parsing: 'Input should be a valid integer',
  float_parsing: 'Input should be a valid number',
  string_pattern_mismatch: "String should match pattern '{pattern}'",
  string_too_short: 'String should have at least {min_length} characters',
  string_too_long: 'String should have at most {max_length} characters',
  too_short: 'At least {min_length} entries are required',
  too_long: 'At most {max_length} entries are allowed',
  missing: 'Field required',
}
const translateError = ({ type, msg, ctx }: ServerError) => (templates[type] ? t(templates[type], ctx ?? {}) : msg)

const errors = computed(() => {
  const { data, issues } = rejected.value
  const valid = issues.filter(issue => issue.depends.every(path => isEqual(get(data, path), get(configuration.value, path))))
  return Object.fromEntries(valid.map(issue => [issue.path, translateError(issue.detail)]))
})
const issues = computed(() => Object.entries(errors.value))

provide(formKey, { errors, root: () => configuration.value, target })

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

async function showIssue(path: string) {
  // Close first so Quasar restores focus to the menu button before we focus the field.
  issueMenu.value?.hide()
  const first = path.split('.')[0]
  if (first !== group.value && groups.value.some(([name]) => name === first)) await openGroup(first)
  target.value = path
  await nextTick()
  // lists open one level after the other, give them time to render and expand
  await sleep(400)
  let segments = path.split('.')
  let field: HTMLElement | null = null
  while (!field && segments.length) {
    field = document.querySelector<HTMLElement>(`[data-config-path="${CSS.escape(segments.join('.'))}"]`)
    segments = segments.slice(0, -1)
  }
  target.value = undefined
  field?.querySelector<HTMLElement>('input, textarea, [tabindex="0"]')?.focus({ preventScroll: true })
  field?.scrollIntoView({ block: 'center', behavior: 'smooth' })
}

// ---- load and save ----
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
    ;[configurables.value, labels.value] = await Promise.all([getJson('/api/admin/config/list'), getJson(`/api/admin/config/labels?${lang()}`)])
  } catch (error) {
    reportError(error, t('Could not load configuration list.'))
  }
})

// A section can be visited again while the first request is still in flight.
let revision = 0
let pendingWrite: Promise<Response> | undefined
async function load() {
  const request = ++revision
  const url = `/api/admin/config/${section.value}`
  confirmReset.value = false
  target.value = undefined
  rejected.value = { data: {}, issues: [] }
  loading.value = true
  loadFailed.value = false
  try {
    if (pendingWrite) await pendingWrite
    if (request !== revision) return
    const [nextSchema, data] = await Promise.all([getJson(`${url}/schema?${lang()}`), getJson(url)])
    if (request !== revision) return
    schema.value = nextSchema
    configuration.value = data
  } catch (error) {
    if (request !== revision) return
    loadFailed.value = true
    reportError(error, t('Could not load configuration.'))
  } finally {
    if (request === revision) loading.value = false
  }
}
// the router keeps the page while it is left, then there is nothing to load
watch(section, () => route.name === 'config-prototype' && load(), { immediate: true })

async function save(reset: boolean) {
  await nextTick()
  if (saving.value || loading.value || loadFailed.value) return
  saving.value = true
  const request = revision
  const current = section.value
  const url = `/api/admin/config/${current}`
  const apply = reload.value
  const data = configuration.value
  let persisted = false
  try {
    pendingWrite = reset
      ? _fetch(url, { method: 'DELETE' })
      : _fetch(`${url}?reload=${apply}&${lang()}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        })
    const response = await pendingWrite
    if (!reset && response.status === 422) {
      const { detail }: { detail: ServerError[] } = await response.json()
      if (request !== revision) return
      saving.value = false
      rejected.value = {
        data,
        issues: detail.map(error => {
          const path = errorPath(error.loc, data)
          return { path, detail: error, depends: [path, ...(error.ctx?.depends_on ?? []).map(p => p.join('.'))] }
        }),
      }
      Notify.create({ message: t('Check the highlighted settings before saving.'), color: 'negative' })
      if (issues.value.length) await showIssue(issues.value[0][0])
      return
    }
    if (!response.ok) throw new Error(`${response.status} ${response.statusText}`)
    persisted = true
    // Read back normalized values only after the write succeeded.
    const [saved] = await Promise.all([getJson(url), current === 'app' ? configurationStore.refreshPublicConfig() : undefined])
    if (request !== revision) return
    configuration.value = saved
    rejected.value = { data: {}, issues: [] }
    const message = reset
      ? t('Configuration reset.')
      : apply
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
