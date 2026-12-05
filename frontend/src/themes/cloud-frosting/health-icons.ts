import type { HealthCycleIconName } from '../health-icons'

const THEME_ICON_BASE_PATH = '/assets/theme/cloud-frosting/icons'

function buildIconPath (fileName: string) {
  return `${THEME_ICON_BASE_PATH}/${fileName}`
}

/** Complete cloud-frosting health-cycle icon map, served via remote theme-pack cache. */
export const cloudFrostingHealthIcons: Record<HealthCycleIconName, string> = {
  'hc-bbt': buildIconPath('bbt-thermometer.png'),
  'hc-cycle-complete': buildIconPath('cycle-complete-wreath.png'),
  'hc-discharge': buildIconPath('discharge-droplet.png'),
  'hc-flow-color': buildIconPath('flow-color-swatch.png'),
  'hc-flow-level': buildIconPath('flow-level-droplet.png'),
  'hc-logged': buildIconPath('logged-check-stamp.png'),
  'hc-mood': buildIconPath('mood-cloud-face.png'),
  'hc-more-record': buildIconPath('more-record-box.png'),
  'hc-note': buildIconPath('note-journal-health.png'),
  'hc-pain': buildIconPath('pain-hot-bag.png'),
  'hc-phase-fertile': buildIconPath('phase-fertile-bud.png'),
  'hc-phase-ovulation': buildIconPath('phase-ovulation-star.png'),
  'hc-phase-period': buildIconPath('phase-period-droplet.png'),
  'hc-phase-predicted': buildIconPath('phase-predicted-droplet.png'),
  'hc-record-status': buildIconPath('record-status-clipboard.png'),
  'hc-settings-daily-bell': buildIconPath('settings-daily-bell.png'),
  'hc-settings-period-bell': buildIconPath('settings-period-bell.png'),
  'hc-settings-smart': buildIconPath('settings-smart-prediction.png'),
  'hc-settings-timezone': buildIconPath('settings-timezone-clock.png'),
  'hc-sexual-activity': buildIconPath('sexual-activity-hearts.png'),
  'hc-symptom': buildIconPath('symptom-body.png'),
  'hc-today': buildIconPath('today-cloud-bookmark.png'),
  'hc-trend-cycle': buildIconPath('trend-cycle-calendar.png'),
  'hc-trend-pain': buildIconPath('trend-pain-hot-bag.png'),
  'hc-trend-period': buildIconPath('trend-period-calendar.png'),
  'hc-trend-recent': buildIconPath('trend-recent-journal.png'),
  'hc-unlogged': buildIconPath('unlogged-blank-note.png'),
  'hc-weight': buildIconPath('weight-scale.png')
}
