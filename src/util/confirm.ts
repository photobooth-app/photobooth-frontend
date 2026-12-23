import { Dialog } from 'quasar'
import ConfirmDialog from '@/components/ConfirmDialog.vue'

export interface ConfirmOptions {
  message: string
  /** label of the button which confirms */
  ok: string
  icon?: string
  /** deleting or resetting, something which cannot be undone */
  danger?: boolean
  /** ID of the dialog's card, a hook for custom CSS */
  cardId?: string
}

/** Ask before doing something. Resolves to false if the dialog is cancelled or dismissed. */
export function confirm(options: ConfirmOptions): Promise<boolean> {
  return new Promise(resolve => {
    Dialog.create({ component: ConfirmDialog, componentProps: options })
      .onOk(() => resolve(true))
      .onCancel(() => resolve(false))
  })
}
