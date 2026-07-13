import { BadRequestException, Injectable } from '@nestjs/common'

export const NOTIFICATION_KINDS = [
  'anniversary_reminder',
  'health_cycle_reminder',
  'medicine_restock_reminder',
  'couple_note_reminder',
  'work_task_completion'
] as const

export type NotificationKind = typeof NOTIFICATION_KINDS[number]
export type WechatTemplateData = Record<string, { value: string }>

interface TemplateDefinition {
  envKey: string
  page: string
  buildData: (payload: Record<string, unknown>) => WechatTemplateData
}

const DEFINITIONS: Record<NotificationKind, TemplateDefinition> = {
  anniversary_reminder: {
    envKey: 'WECHAT_ANNIVERSARY_TEMPLATE_ID',
    page: '/pages-journal/anniversaries/index',
    buildData: payload => {
      const title = requiredString(payload, 'title')
      const occurrenceDate = requiredDate(payload, 'occurrenceDate')
      const offsetDays = requiredNumber(payload, 'offsetDays')
      return {
        thing1: value(title, 20),
        time2: value(`${occurrenceDate} 00:00`),
        thing3: value(offsetDays === 0 ? '今天是重要的日子' : '重要的日子快到了', 20),
        time4: value(`${occurrenceDate} 00:00`),
        thing5: value(offsetDays === 0 ? '就是今天' : `还有 ${offsetDays} 天`, 20)
      }
    }
  },
  health_cycle_reminder: {
    envKey: 'WECHAT_HEALTH_CYCLE_TEMPLATE_ID',
    page: '/pages-health/health-cycle/index',
    buildData: payload => ({
      date1: value(requiredDate(payload, 'expectedDate')),
      number2: value(String(requiredNumber(payload, 'daysUntil'))),
      thing3: value(requiredString(payload, 'tip'), 20),
      time4: value(`${requiredDate(payload, 'lastMonthDate')} 00:00`)
    })
  },
  medicine_restock_reminder: {
    envKey: 'WECHAT_MEDICINE_RESTOCK_TEMPLATE_ID',
    page: '/pages-tools/medicine-calculator/index',
    buildData: payload => ({
      thing2: value(requiredString(payload, 'medicineName'), 20),
      number3: value(String(requiredNumber(payload, 'remainingQuantity'))),
      number4: value(String(requiredNumber(payload, 'purchaseQuantity'))),
      thing5: value(requiredString(payload, 'tip'), 20)
    })
  },
  couple_note_reminder: {
    envKey: 'WECHAT_COUPLE_NOTE_TEMPLATE_ID',
    page: '/pages-journal/notes/index',
    buildData: payload => {
      const title = requiredString(payload, 'title')
      const remindAt = requiredString(payload, 'remindAt')
      const relatedPerson = requiredString(payload, 'relatedPerson')
      const tip = requiredString(payload, 'tip')
      return {
        thing3: value(title, 20),
        time2: value(remindAt),
        thing6: value(relatedPerson, 20),
        thing5: value(tip, 20)
      }
    }
  },
  work_task_completion: {
    envKey: 'WECHAT_WORK_TASK_TEMPLATE_ID',
    page: '/pages/profile/index',
    buildData: payload => ({
      thing7: value(requiredString(payload, 'taskName'), 20),
      phrase5: value('已完成', 5),
      time11: value(requiredWechatDateTime(payload, 'startedAt')),
      time12: value(requiredWechatDateTime(payload, 'finishedAt')),
      thing6: value(requiredString(payload, 'tip'), 20)
    })
  }
}

@Injectable()
export class NotificationTemplateRegistryService {
  isKind (value: string): value is NotificationKind {
    return NOTIFICATION_KINDS.includes(value as NotificationKind)
  }

  get (kind: string) {
    if (!this.isKind(kind)) throw new BadRequestException('Unsupported notification kind.')
    const definition = DEFINITIONS[kind]
    const templateId = process.env[definition.envKey]
    return {
      kind,
      templateId: templateId && !templateId.startsWith('replace-') ? templateId : null,
      page: definition.page,
      buildData: definition.buildData
    }
  }
}

function requiredString (payload: Record<string, unknown>, key: string) {
  const result = payload[key]
  if (typeof result !== 'string' || !result.trim()) throw new Error(`Invalid notification payload: ${key}`)
  return result.trim()
}

function requiredNumber (payload: Record<string, unknown>, key: string) {
  const result = payload[key]
  if (typeof result !== 'number' || !Number.isFinite(result)) throw new Error(`Invalid notification payload: ${key}`)
  return result
}

function requiredDate (payload: Record<string, unknown>, key: string) {
  const result = requiredString(payload, key)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(result)) throw new Error(`Invalid notification payload: ${key}`)
  return result
}

function requiredWechatDateTime (payload: Record<string, unknown>, key: string) {
  const input = requiredString(payload, key)
  const date = new Date(input)
  if (Number.isNaN(date.getTime())) throw new Error(`Invalid notification payload: ${key}`)
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(date)
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(item => item.type === type)?.value
  const year = part('year')
  const month = part('month')
  const day = part('day')
  const hour = part('hour')
  const minute = part('minute')
  if (!year || !month || !day || !hour || !minute) throw new Error(`Invalid notification payload: ${key}`)
  return `${year}-${month}-${day} ${hour}:${minute}`
}

function value (input: string, maxLength?: number) {
  return { value: maxLength ? input.slice(0, maxLength) : input }
}
