import get from 'lodash/get.js'
import type { GpioTrigger } from '@/dto/generated'

interface GpioRules {
  pattern: string
  system: string[]
  job: string[]
  share: string
}

export function gpioIssue(rules: GpioRules, root: unknown, path: string) {
  const segments = path.split('/').slice(1, -1)
  const index = Number(segments.pop())
  const rows: GpioTrigger[] = get(root, segments)
  const current = rows?.[index]
  if (!current?.enabled) return
  const pin = String(current.pin ?? '').trim()
  if (!new RegExp(rules.pattern).test(pin)) return 'Choose a BCM pin number from 0 to 27.'
  const matches = rows.filter(row => row?.enabled && String(row.pin).trim() === pin)
  if (matches.length < 2) return
  if (matches.some(row => rules.system.includes(row.action_id))) return 'System controls require a dedicated GPIO pin.'
  const hold = matches.some(row => row.trigger_on === 'longpress')
  const share = get(root, rules.share) as { id: string }[] | undefined
  for (const other of matches) {
    if (other === current) continue
    const sameEvent = current.trigger_on === other.trigger_on
    if (!sameEvent && (!hold || [current.trigger_on, other.trigger_on].includes('longpress'))) continue
    const ids = [current.action_id, other.action_id]
    if (ids.filter(id => rules.job.includes(id)).length === 1 && !share?.some(action => ids.includes(action.id))) continue
    return sameEvent
      ? 'This input is already assigned to an enabled trigger.'
      : 'With longpress, choose either pressed or released for the short press.'
  }
}
