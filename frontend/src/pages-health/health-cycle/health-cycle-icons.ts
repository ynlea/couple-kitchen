const HEALTH_CYCLE_ICON_BASE_PATH = '/pages-health/assets/icons'

function buildHealthCycleIconPath (fileName: string) {
  return `${HEALTH_CYCLE_ICON_BASE_PATH}/${fileName}`
}

export const HEALTH_CYCLE_ICONS = {
  'hc-bbt': buildHealthCycleIconPath('bbt-thermometer.png'),
  'hc-cycle-complete': buildHealthCycleIconPath('cycle-complete-wreath.png'),
  'hc-discharge': buildHealthCycleIconPath('discharge-droplet.png'),
  'hc-flow-color': buildHealthCycleIconPath('flow-color-swatch.png'),
  'hc-flow-level': buildHealthCycleIconPath('flow-level-droplet.png'),
  'hc-logged': buildHealthCycleIconPath('logged-check-stamp.png'),
  'hc-mood': buildHealthCycleIconPath('mood-sakura-face.png'),
  'hc-more-record': buildHealthCycleIconPath('more-record-box.png'),
  'hc-note': buildHealthCycleIconPath('note-journal.png'),
  'hc-pain': buildHealthCycleIconPath('pain-hot-bag.png'),
  'hc-phase-fertile': buildHealthCycleIconPath('phase-fertile-bud.png'),
  'hc-phase-ovulation': buildHealthCycleIconPath('phase-ovulation-star.png'),
  'hc-phase-period': buildHealthCycleIconPath('phase-period-droplet.png'),
  'hc-phase-predicted': buildHealthCycleIconPath('phase-predicted-droplet.png'),
  'hc-record-status': buildHealthCycleIconPath('record-status-clipboard.png'),
  'hc-settings-daily-bell': buildHealthCycleIconPath('settings-daily-bell.png'),
  'hc-settings-period-bell': buildHealthCycleIconPath('settings-period-bell.png'),
  'hc-settings-smart': buildHealthCycleIconPath('settings-smart-prediction.png'),
  'hc-settings-timezone': buildHealthCycleIconPath('settings-timezone-clock.png'),
  'hc-sexual-activity': buildHealthCycleIconPath('sexual-activity-hearts.png'),
  'hc-symptom': buildHealthCycleIconPath('symptom-body.png'),
  'hc-today': buildHealthCycleIconPath('today-sakura-bookmark.png'),
  'hc-trend-cycle': buildHealthCycleIconPath('trend-cycle-calendar.png'),
  'hc-trend-pain': buildHealthCycleIconPath('trend-pain-hot-bag.png'),
  'hc-trend-period': buildHealthCycleIconPath('trend-period-calendar.png'),
  'hc-trend-recent': buildHealthCycleIconPath('trend-recent-journal.png'),
  'hc-unlogged': buildHealthCycleIconPath('unlogged-blank-note.png'),
  'hc-weight': buildHealthCycleIconPath('weight-scale.png')
} as const

export type HealthCycleIconName = keyof typeof HEALTH_CYCLE_ICONS
