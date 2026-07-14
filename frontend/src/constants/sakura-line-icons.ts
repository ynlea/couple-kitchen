import type { IconName } from './icons'
import Taro from '@tarojs/taro'

const SAKURA_ICON_BASE_PATH = '/assets/theme/sakura/icons'

const SUBPACKAGE_ICON_ROOTS: Partial<Record<IconName, string>> = {
  'journal-timeline': 'pages-journal',
  'date-wish-list': 'pages-journal',
  'memory-book-pdf': 'pages-journal',
  'wish-completed': 'pages-journal',
  'memory-book-download': 'pages-journal',
  'wechat-reminder-bell': 'pages-profile',
  'medicine-restock-reminder': 'pages-profile',
  'email-bind': 'pages-profile',
  'web-login-confirm': 'pages-profile',
  'email-verification': 'pages-profile',
  'show-password': 'pages-profile',
  'hide-password': 'pages-profile',
  'theme-sun': 'pages-profile',
  toolbox: 'pages-tools'
}

function buildIconPath (fileName: string) {
  return `${SAKURA_ICON_BASE_PATH}/${fileName}`
}

export const SAKURA_LINE_ICONS: Record<IconName, string> = {
  'arrow-left': buildIconPath('back.png'),
  'arrow-right': buildIconPath('enter-arrow-right.png'),
  cart: buildIconPath('cart.png'),
  'calendar-date': buildIconPath('calendar-date.png'),
  check: buildIconPath('check-done.png'),
  clock: buildIconPath('time-clock.png'),
  close: buildIconPath('close.png'),
  compass: buildIconPath('discover.png'),
  edit: buildIconPath('edit.png'),
  file: buildIconPath('history-file.png'),
  heart: buildIconPath('heart-like.png'),
  info: buildIconPath('info.png'),
  kitchen: buildIconPath('kitchen.png'),
  logout: buildIconPath('logout.png'),
  menu: buildIconPath('menu.png'),
  note: buildIconPath('note.png'),
  plus: buildIconPath('add.png'),
  profile: buildIconPath('profile.png'),
  search: buildIconPath('search.png'),
  settings: buildIconPath('settings.png'),
  sun: buildIconPath('theme-sun.png'),
  toolbox: buildIconPath('toolbox.png'),
  'medicine-calculator': buildIconPath('medicine-calculator.png'),
  'period-tracker': buildIconPath('period-tracker.png'),
  'more-tools': buildIconPath('more-tools.png'),
  'sakura-petal': buildIconPath('sakura-petal.png'),
  'sakura-branch': buildIconPath('sakura-branch.png'),
  'sakura-corner': buildIconPath('sakura-corner.png'),
  'sakura-cluster': buildIconPath('sakura-cluster.png'),
  'falling-petals': buildIconPath('falling-petals.png'),
  'page-divider': buildIconPath('page-divider-flower-line.png'),
  'washi-tape': buildIconPath('washi-texture.png'),
  'stamp-sticker': buildIconPath('stamp-sticker.png'),
  'dish-flower': buildIconPath('dish-card-flower.png'),
  'rating-flower': buildIconPath('rating-flower.png'),
  'cart-wreath': buildIconPath('cart-wreath.png'),
  'journal-tape': buildIconPath('journal-tape.png'),
  'quantity-deco': buildIconPath('quantity-decoration.png'),
  'quantity-add-deco': buildIconPath('quantity-add-deco.png'),
  'quantity-minus-deco': buildIconPath('quantity-minus-deco.png'),
  'photo-frame': buildIconPath('photo-frame.png'),
  gift: buildIconPath('gift.png'),
  star: buildIconPath('star-recommendation.png'),
  'hot-dish': buildIconPath('hot-dish-soup-bowl.png'),
  home: buildIconPath('home-family.png'),
  user: buildIconPath('user-family.png'),
  coffee: buildIconPath('drink-coffee.png'),
  'check-done': buildIconPath('check-done.png'),
  'heart-like': buildIconPath('heart-like.png'),
  'history-file': buildIconPath('history-file.png'),
  'home-family': buildIconPath('home-family.png'),
  'key-change-password': buildIconPath('key-change-password.png'),
  'note-journal': buildIconPath('note-journal.png'),
  orders: buildIconPath('orders.png'),
  'page-divider-flower-line': buildIconPath('page-divider-flower-line.png'),
  'password-lock': buildIconPath('password-lock.png'),
  refresh: buildIconPath('refresh-retry.png'),
  'security-check': buildIconPath('security-check.png'),
  'theme-sun': buildIconPath('theme-sun.png'),
  'user-family': buildIconPath('user-family.png'),
  'journal-timeline': buildIconPath('journal-timeline.png'),
  'date-wish-list': buildIconPath('date-wish-list.png'),
  'weekly-journal': buildIconPath('weekly-journal.png'),
  'memory-book-pdf': buildIconPath('memory-book-pdf.png'),
  'wish-completed': buildIconPath('wish-completed.png'),
  'memory-book-download': buildIconPath('memory-book-download.png'),
  'wechat-reminder-bell': buildIconPath('wechat-reminder-bell.png'),
  'medicine-restock-reminder': buildIconPath('medicine-restock-reminder.png'),
  'web-login-scan': buildIconPath('web-login-scan.png'),
  'email-bind': buildIconPath('email-bind.png'),
  'web-login-confirm': buildIconPath('web-login-confirm.png'),
  'email-verification': buildIconPath('email-verification.png'),
  'show-password': buildIconPath('show-password.png'),
  'hide-password': buildIconPath('hide-password.png')
}

export function resolveSakuraLineIcon (name: IconName) {
  const root = SUBPACKAGE_ICON_ROOTS[name]
  if (!root) return SAKURA_LINE_ICONS[name]

  try {
    const pages = Taro.getCurrentPages()
    const route = pages[pages.length - 1]?.route ?? ''
    if (route.startsWith(`${root}/`)) {
      const fileName = SAKURA_LINE_ICONS[name].split('/').pop()
      if (fileName) return `/${root}/assets/icons/${fileName}`
    }
  } catch {
    return SAKURA_LINE_ICONS[name]
  }

  return SAKURA_LINE_ICONS[name]
}
