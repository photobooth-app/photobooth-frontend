<template>
  <q-dialog ref="dialogRef" @hide="onDialogHide">
    <q-card :id="cardId" class="q-pa-sm" style="min-width: 350px" flat>
      <q-card-section class="row items-center" style="flex-wrap: nowrap">
        <q-avatar v-if="icon" :icon="icon" :color="danger ? 'negative' : 'primary'" text-color="white" class="q-mr-sm" />
        <span>{{ message }}</span>
      </q-card-section>

      <q-card-actions align="right">
        <q-btn no-caps flat :label="$t('BTN_LABEL_CANCEL')" @click="onDialogCancel" />
        <q-btn no-caps :color="danger ? 'negative' : 'primary'" :label="ok" @click="onDialogOK" />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
// opened by confirm() in util/confirm
import { useDialogPluginComponent } from 'quasar'
import type { ConfirmOptions } from '@/util/confirm'

defineProps<ConfirmOptions>()
defineEmits([...useDialogPluginComponent.emits])
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent()
</script>
