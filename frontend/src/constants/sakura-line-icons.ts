import type { IconName } from './icons'

const SAKURA_ICON_BASE_PATH = '/assets/theme/sakura/icons'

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
  coffee: buildIconPath('drink-coffee.png')
}
