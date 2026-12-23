<template>
  <q-page id="logs-page" padding>
    <q-card class="q-pa-md" flat>
      <div class="row q-gutter-sm">
        <div class="text-h5">{{ $t('log messages') }}</div>
        <q-btn no-caps outline color="primary" :loading="downloading" @click="downloadLogs">{{ $t('download logs') }}</q-btn>
      </div>

      <q-markup-table>
        <thead>
          <tr class="text-left">
            <th>{{ $t('log level') }}</th>
            <th>{{ $t('time') }}</th>
            <th style="width: 100%">{{ $t('log message') }}</th>
            <th>{{ $t('module name') }}</th>
            <th>{{ $t('function name') }}</th>
            <th>{{ $t('line') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(record, idx) in store.logrecords as any[]" :key="idx">
            <td>
              <q-badge :color="debugLevelColor(record.level)">
                {{ record.level }}
              </q-badge>
            </td>
            <td>{{ record.time }}</td>
            <td>{{ record.message }}</td>
            <td>{{ record.name }}</td>
            <td>{{ record.funcName }}</td>
            <td>{{ record.lineno }}</td>
          </tr>
        </tbody>
      </q-markup-table>
    </q-card>
  </q-page>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useMainStore } from '@/stores/main-store'
import { _fetch } from '@/util/fetch_api'
import { Notify, QBtn } from 'quasar'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

const store = useMainStore()
const downloading = ref(false)

async function downloadLogs() {
  try {
    downloading.value = true
    const response = await _fetch('/api/admin/debug/log/latest')
    if (!response.ok) {
      throw new Error(`Error: ${response.status} ${response.statusText}`)
    }

    const blob = await response.blob()
    const url = URL.createObjectURL(blob)
    const opened = window.open(url, '_blank')
    if (!opened) {
      const link = document.createElement('a')
      link.href = url
      link.download = 'latest.log'
      link.click()
    }
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  } catch (error) {
    console.error('Error downloading logs:', error)
    Notify.create({
      message: String(error),
      caption: t('Request error'),
      color: 'negative',
    })
  } finally {
    downloading.value = false
  }
}

const debugLevelColor = (level: string) => {
  if (level == 'DEBUG') return 'info'
  if (level == 'INFO') return 'info'
  if (level == 'WARNING') return 'warning'
  if (level == 'ERROR') return 'negative'
  if (level == 'CRITICAL') return 'negative'

  return 'grey'
}
</script>
