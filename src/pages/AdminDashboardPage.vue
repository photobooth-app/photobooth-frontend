<template>
  <q-page id="admin-page" padding>
    <div class="row col-xs-12 col-sm-4 col-md-3 col-lg-3">
      <q-card flat class="q-mr-md q-mb-md">
        <q-card-section>
          <q-list>
            <q-item-label header>{{ $t('TITLE_SERVER_CONTROL') }}</q-item-label>
            <q-item>
              <q-item-section>
                <q-item-label caption>{{ $t('Host') }}</q-item-label>
                <q-item-label>
                  <q-btn
                    no-caps
                    flat
                    color="green"
                    :label="$t('Reboot Host')"
                    @click="
                      confirmCall('/api/system/host/reboot', {
                        icon: 'sym_o_restart_alt',
                        message: $t('MSG_CONFIRM_REBOOT'),
                        ok: $t('BTN_LABEL_REBOOT'),
                      })
                    "
                  />
                </q-item-label>
                <q-item-label>
                  <q-btn
                    no-caps
                    flat
                    color="green"
                    :label="$t('Shutdown Host')"
                    @click="
                      confirmCall('/api/system/host/shutdown', {
                        icon: 'sym_o_power_settings_new',
                        message: $t('MSG_CONFIRM_SHUTDOWN'),
                        ok: $t('BTN_LABEL_SHUTDOWN'),
                      })
                    "
                  />
                </q-item-label>
              </q-item-section>
            </q-item>

            <q-item>
              <q-item-section>
                <q-item-label caption>{{ $t('Service') }}</q-item-label>
                <q-item-label>
                  <q-btn
                    no-caps
                    flat
                    color="green"
                    :label="$t('Reload services')"
                    @click="
                      confirmCall('/api/system/service/reload', {
                        icon: 'sym_o_restart_alt',
                        message: $t('You sure to reload the services?'),
                        ok: $t('BTN_LABEL_RELOAD_SERVICE'),
                      })
                    "
                  />
                </q-item-label>
              </q-item-section>
            </q-item>

            <q-item v-if="store.information_onetime.platform_system == 'Linux'">
              <q-item-section>
                <q-item-label caption>{{ $t('Systemctl (Linux only)') }}</q-item-label>
                <q-item-label>
                  <q-btn
                    no-caps
                    flat
                    color="green"
                    :label="$t('install systemctl service')"
                    @click="
                      confirmCall('/api/admin/system/systemctl/install', {
                        icon: 'sym_o_add_circle',
                        message: $t('MSG_CONFIRM_INSTALL_SERVICE'),
                        ok: $t('BTN_LABEL_INSTALL_SERVICE'),
                      })
                    "
                  />
                </q-item-label>
                <q-item-label>
                  <q-btn
                    no-caps
                    flat
                    color="green"
                    :label="$t('uninstall systemctl service')"
                    @click="
                      confirmCall('/api/admin/system/systemctl/uninstall', {
                        icon: 'sym_o_cancel',
                        message: $t('MSG_CONFIRM_UNINSTALL_SERVICE'),
                        ok: $t('BTN_LABEL_UNINSTALL_SERVICE'),
                      })
                    "
                  />
                </q-item-label>
                <q-item-label>
                  <q-btn
                    no-caps
                    flat
                    color="green"
                    :label="$t('restart systemctl service')"
                    @click="
                      confirmCall('/api/admin/system/systemctl/restart', {
                        icon: 'sym_o_restart_alt',
                        message: $t('MSG_CONFIRM_RESTART_SERVICE'),
                        ok: $t('BTN_LABEL_RESTART_SERVICE'),
                      })
                    "
                  />
                </q-item-label>
              </q-item-section>
            </q-item>
          </q-list>
        </q-card-section>
      </q-card>

      <q-card flat class="q-mr-md q-mb-md column">
        <q-card-section style="flex-grow: 1">
          <q-list>
            <q-item-label header>{{ $t('Language') }}</q-item-label>
            <q-item>
              <q-item-section>
                <q-item-label caption>{{ $t('Selected language') }}</q-item-label>
                <!-- eslint-disable-next-line @intlify/vue-i18n/no-raw-text -->
                <q-item-label>{{ getLanguageName(locale) }}, {{ locale }}</q-item-label>
              </q-item-section>
              <q-item-section side>
                <q-btn
                  flat
                  color="green"
                  round
                  icon="sym_o_translate"
                  href="https://github.com/photobooth-app/photobooth-app/blob/main/CONTRIBUTING.md#help-translate-the-app"
                  target="_blank"
                >
                  <q-tooltip class="">{{ $t('Learn how to help translating the app') }}</q-tooltip>
                </q-btn>
              </q-item-section>
            </q-item>

            <q-item>
              <q-item-section>
                <q-item-label caption>{{ $t('Browsers preferred languages') }}</q-item-label>
                <q-item-label v-for="(language, index) in preferredLanguages" :key="language" :class="{ 'text-italic': index == 0 }">
                  {{ language }}
                </q-item-label>
              </q-item-section>
              <q-item-section side>
                <q-btn
                  flat
                  color="green"
                  round
                  icon="sym_o_open_in_new"
                  href="https://github.com/photobooth-app/photobooth-frontend/tree/main/src/i18n/locales"
                  target="_blank"
                >
                  <q-tooltip class="">{{ $t('Check which languages are supported by the app.') }}</q-tooltip>
                </q-btn>
              </q-item-section>
            </q-item>
          </q-list>
        </q-card-section>
        <q-card-actions align="right">
          <a
            class="text-green text-caption q-px-sm"
            href="https://github.com/photobooth-app/photobooth-app/blob/main/CONTRIBUTING.md#help-translate-the-app"
            target="_blank"
          >
            {{ $t('Learn how to help translating the app') }}
          </a>
        </q-card-actions>
      </q-card>

      <q-card flat class="q-mr-md q-mb-md">
        <q-card-section>
          <q-list>
            <q-item-label header>{{ $t('system information') }}</q-item-label>
            <q-item>
              <q-item-section>
                <q-item-label caption>{{ $t('data directory') }}</q-item-label>
                <q-item-label>{{ store.information_onetime.data_directory }} </q-item-label>
              </q-item-section>
              <q-item-section side>
                <q-btn flat round color="green" icon="sym_o_folder_shared" to="/admin/files" />
              </q-item-section>
            </q-item>

            <q-item>
              <q-item-section>
                <q-item-label caption>{{ $t('app version') }} </q-item-label>
                <q-item-label>{{ store.information_onetime.version }}</q-item-label>
              </q-item-section>

              <q-item-section side>
                <q-btn flat round color="green" icon="sym_o_upgrade" href="https://pypi.org/project/photobooth-app/" target="_blank" />
              </q-item-section>
            </q-item>

            <q-item>
              <q-item-section>
                <q-item-label caption>{{ $t('Frontend build date') }} </q-item-label>
                <q-item-label>{{ builddate }}</q-item-label>
              </q-item-section>
            </q-item>

            <q-item>
              <q-item-section>
                <q-item-label caption>{{ $t('cpu load') }} </q-item-label>
                <q-item-label>
                  <q-linear-progress color="green" size="lg" :value="store.information_interval.cpu_percent / 100"> </q-linear-progress>
                </q-item-label>

                <q-item-label>
                  <!-- eslint-disable-next-line @intlify/vue-i18n/no-raw-text-->
                  {{ store.information_interval.cpu_percent }}%
                </q-item-label>
              </q-item-section>
            </q-item>

            <q-item>
              <q-item-section>
                <q-item-label caption>{{ $t('disk space') }} </q-item-label>
                <q-item-label>
                  <q-linear-progress color="green" size="lg" :value="store.information_onetime.disk.used / store.information_onetime.disk.total" />
                </q-item-label>
                <q-item-label> {{ (store.information_onetime.disk.free / 1024 ** 3).toFixed(1) }}{{ $t('GB available') }} </q-item-label>
              </q-item-section>
            </q-item>

            <q-item>
              <q-item-section>
                <q-item-label caption>{{ $t('memory') }} </q-item-label>
                <q-item-label>
                  <q-linear-progress
                    color="green"
                    size="lg"
                    :value="store.information_interval.memory.used / store.information_interval.memory.total"
                  />
                </q-item-label>
                <q-item-label> {{ (store.information_interval.memory.available / 1024 ** 3).toFixed(1) }}{{ $t('GB available') }} </q-item-label>
              </q-item-section>
            </q-item>

            <q-item v-if="store.information_interval.battery_percent !== null">
              <q-item-section>
                <q-item-label caption>{{ $t('Battery') }} </q-item-label>
                <q-item-label>
                  <q-linear-progress color="green" size="lg" :value="store.information_interval.battery_percent / 100" />
                </q-item-label>
                <!--eslint-disable-next-line @intlify/vue-i18n/no-raw-text-->
                <q-item-label> {{ store.information_interval.battery_percent.toFixed(0) }}% </q-item-label>
              </q-item-section>
            </q-item>

            <q-item v-if="Object.keys(store.information_interval.temperatures).length > 0">
              <q-item-section>
                <q-item-label caption>{{ $t('System Temperatures') }} </q-item-label>
                <div class="row">
                  <q-item v-for="(value, key, index) in store.information_interval.temperatures" :key="index">
                    <q-item-section>
                      <q-item-label caption>{{ key }}</q-item-label>
                      <q-item-label>{{ value }}</q-item-label>
                    </q-item-section>
                  </q-item>
                </div>
              </q-item-section>
            </q-item>

            <q-item v-if="Object.keys(filteredPiThrottledFlags).length > 0">
              <q-item-section>
                <q-item-label caption>{{ $t('Pi Throttled Flags') }} </q-item-label>
                <div class="col">
                  <q-item v-for="(value, key, index) in filteredPiThrottledFlags" :key="index">
                    <q-item-section>
                      <q-item-label caption>{{ key }}</q-item-label>
                      <q-item-label>{{ value }}</q-item-label>
                    </q-item-section>
                  </q-item>
                </div>
              </q-item-section>
            </q-item>
          </q-list>
        </q-card-section>
      </q-card>

      <q-card flat class="q-mr-md q-mb-md">
        <q-card-section>
          <q-list>
            <q-item-label header>{{ $t('platform') }}</q-item-label>
            <q-item>
              <q-item-section>
                <q-item-label caption>{{ $t('hostname') }}</q-item-label>
                <q-item-label>{{ store.information_onetime.platform_node }}</q-item-label>
              </q-item-section>
            </q-item>

            <q-item>
              <q-item-section>
                <q-item-label caption>{{ $t('machine') }} </q-item-label>
                <q-item-label>{{
                  $t('{platform_machine}, {cpu_count} cores', {
                    platform_machine: store.information_onetime.platform_machine,
                    cpu_count: store.information_onetime.platform_cpu_count,
                  })
                }}</q-item-label>
              </q-item-section>
            </q-item>

            <q-item>
              <q-item-section>
                <q-item-label caption>{{ $t('platform system') }} </q-item-label>
                <q-item-label
                  >{{ store.information_onetime.platform_system }}
                  {{ store.information_onetime.platform_release }}
                </q-item-label>
              </q-item-section>
            </q-item>

            <q-item>
              <q-item-section>
                <q-item-label caption>{{ $t('computer model') }}</q-item-label>
                <q-item-label>{{ store.information_onetime.model }} </q-item-label>
              </q-item-section>
            </q-item>

            <q-item>
              <q-item-section>
                <q-item-label caption>{{ $t('python executable') }} </q-item-label>
                <q-item-label>{{ store.information_onetime.python_executable }}</q-item-label>
              </q-item-section>
            </q-item>

            <q-item>
              <q-item-section>
                <q-item-label caption>{{ $t('python version') }} </q-item-label>
                <q-item-label>
                  {{ store.information_onetime.platform_python_version }}
                </q-item-label>
              </q-item-section>
            </q-item>
          </q-list>
        </q-card-section>
      </q-card>

      <q-card flat class="q-mr-md q-mb-md column">
        <q-card-section style="flex-grow: 1">
          <q-list>
            <q-item-label header>{{ $t('Media Database') }}</q-item-label>
            <q-item v-if="Object.keys(store.information_interval.mediacollection).length == 0">{{
              $t('Currently there is no item to display.')
            }}</q-item>

            <q-item v-for="(entry, index) in store.information_interval.mediacollection" :key="index">
              <q-item-section>
                <q-item-label caption>{{ index }} </q-item-label>

                <q-item-label>
                  <q-item-label> {{ entry }} </q-item-label>
                </q-item-label>
              </q-item-section>
            </q-item>
          </q-list>
        </q-card-section>
        <q-separator />
        <q-card-actions align="right" vertical>
          <q-btn no-caps flat color="green" :label="$t('BTN_LABEL_DELETE_ALL_MEDIA_FILES')" @click="deleteAllMedia" />
          <q-btn
            no-caps
            flat
            color="green"
            :label="$t('Clear recycle directory')"
            @click="
              confirmCall('/api/admin/files/clearrecycledir', {
                icon: 'sym_o_delete',
                message: $t('Are you sure to clear the recycle directory?'),
                ok: $t('Yes, delete'),
                danger: true,
              })
            "
          />
        </q-card-actions>
      </q-card>

      <q-card v-for="(backend_stats, _, index) in store.information_interval.backends" :key="index" flat class="q-mr-md q-mb-md">
        <q-card-section>
          <q-list>
            <q-item-label header>{{ $t('Backend Index: ') }}{{ index }}</q-item-label>
            <q-item v-for="(field_value, field_key, field_index) in backend_stats" :key="field_index">
              <q-item-section>
                <q-item-label caption>{{ field_key }}</q-item-label>
                <q-item-label>{{ field_value }}</q-item-label>
              </q-item-section>
            </q-item>
          </q-list>
        </q-card-section>
      </q-card>

      <!-- <DashboardGenericStatsCard :stats="sampleStats" /> -->
      <DashboardGenericStatsCard v-for="(entry, key) in store.information_interval.plugins" :key="key" :stats="entry"></DashboardGenericStatsCard>
      <!-- <DashboardGenericStatsCard :stats="store.information_interval.plugins[0]" /> -->

      <q-card flat class="q-mr-md q-mb-md column">
        <q-card-section style="flex-grow: 1">
          <q-list>
            <q-item-label header>{{ $t('Stats counter') }}</q-item-label>
            <q-item v-if="!usageGroups.length">{{ $t('Currently there is no item to display.') }}</q-item>
            <template v-for="group in usageGroups" :key="group.type">
              <q-separator />
              <q-item dense class="text-weight-bold">
                <q-item-section class="text-capitalize">{{ group.type }}</q-item-section>
                <q-item-section side class="text-weight-bold">{{ group.total }}</q-item-section>
              </q-item>
              <q-item v-for="entry in group.entries" :key="entry.action_id">
                <q-item-section>
                  <q-item-label>{{ entry.label }}</q-item-label>
                  <q-item-label caption>{{ new Date(entry.last_used_at).toLocaleString() }}</q-item-label>
                </q-item-section>
                <q-item-section side>
                  <q-btn
                    flat
                    round
                    color="green"
                    icon="sym_o_history"
                    :aria-label="$t('Reset usage for {name}', { name: entry.label })"
                    @click="resetStats(entry.action_id)"
                  />
                </q-item-section>
                <q-item-section side>{{ entry.count }}</q-item-section>
              </q-item>
            </template>
          </q-list>
        </q-card-section>
        <q-separator />
        <q-card-actions align="right">
          <q-btn no-caps flat color="green" :label="$t('Reset all')" @click="resetStats('')" />
        </q-card-actions>
      </q-card>

      <q-card flat class="q-mr-md q-mb-md column">
        <q-card-section style="flex-grow: 1">
          <q-list>
            <q-item-label header>{{ $t('Limits counter') }}</q-item-label>
            <q-item v-if="!limitEntries.length">{{ $t('Currently there is no item to display.') }}</q-item>

            <q-item v-for="entry in limitEntries" :key="entry.action_id">
              <q-item-section>
                <q-item-label caption>{{ entry.label }} </q-item-label>

                <q-item-label>
                  <q-tooltip> {{ $t('Last used at: {time}', { time: entry.last_used_at }) }} </q-tooltip>
                  <q-item-label> {{ entry.count }} </q-item-label>
                </q-item-label>
              </q-item-section>
              <q-item-section side>
                <q-btn flat color="green" icon="sym_o_history" @click="resetLimits(entry.action_id)" />
              </q-item-section>
            </q-item>
          </q-list>
        </q-card-section>
        <q-separator />
        <q-card-actions align="right">
          <q-btn no-caps flat color="green" :label="$t('Reset all')" @click="resetLimits('')" />
        </q-card-actions>
      </q-card>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { uniqueLabels } from '@/components/schema-form/references'
import type { UsageStatsPublic } from '@/dto/generated'
import { useMediacollectionStore } from '@/stores/mediacollection-store'
import { useMainStore } from '@/stores/main-store'
import { confirm, type ConfirmOptions } from '@/util/confirm'
import { remoteProcedureCall } from '@/util/fetch_api.js'
import { useI18n } from 'vue-i18n'
import { getLanguageName, preferredLanguages } from '@/boot/i18n'
import DashboardGenericStatsCard from '@/components/DashboardGenericStatsCard.vue'

const { locale, t } = useI18n({ useScope: 'global' })
const store = useMainStore()
const mediacollectionStore = useMediacollectionStore()
function labeledCounters<T extends { action: string; action_id: string }>(rows: T[]) {
  const labels = uniqueLabels(
    rows.map(row => row.action),
    rows.map(row => row.action_id)
  )
  return rows.map((row, index) => ({ ...row, label: labels[index] }))
}
const limitEntries = computed(() => labeledCounters(store.information_interval.limits_counter))
const usageGroups = computed(() => {
  const groups = new Map<string, UsageStatsPublic[]>()
  for (const entry of store.information_interval.stats_counter) {
    const rows = groups.get(entry.action_type) ?? []
    rows.push(entry)
    groups.set(entry.action_type, rows)
  }
  return Array.from(groups, ([type, rows]) => {
    return {
      type,
      total: rows.reduce((total, row) => total + row.count, 0),
      entries: labeledCounters(rows),
    }
  }).sort((a, b) => a.type.localeCompare(b.type))
})
const builddate = new Date(import.meta.env.BUILD_DATE).toLocaleString()

async function confirmCall(url: string, options: ConfirmOptions) {
  if (await confirm(options)) remoteProcedureCall(url)
}

// an empty ID resets all counters
const resetStats = (actionId: string) =>
  confirmCall(`/api/admin/information/cntr/reset/${actionId}`, {
    icon: 'sym_o_history',
    message: t('Are you sure you want to reset the usage statistics counter?'),
    ok: t('yes, reset'),
    danger: true,
  })
const resetLimits = (actionId: string) =>
  confirmCall(`/api/admin/share/cntr/reset/${actionId}`, {
    icon: 'sym_o_history',
    message: t('Are you sure you want to reset the share limits counter?'),
    ok: t('yes, reset'),
    danger: true,
  })

async function deleteAllMedia() {
  const options = { icon: 'sym_o_delete', message: t('MSG_CONFIRM_DELETE_ALL_MEDIA_FILES'), ok: t('Yes, delete'), danger: true }
  if (await confirm(options)) mediacollectionStore.deleteAllItems()
}

// Computed filtering logic
const filteredPiThrottledFlags = computed(() => {
  const flags = store.information_interval.pi_throttled_flags
  return Object.fromEntries(Object.entries(flags).filter(([key, value]) => key === 'undervoltage_occurred' || value === true))
})
</script>
