export type IconName =
  | 'arrow-left'
  | 'arrow-right'
  | 'cart'
  | 'check'
  | 'clock'
  | 'close'
  | 'compass'
  | 'edit'
  | 'file'
  | 'heart'
  | 'info'
  | 'kitchen'
  | 'logout'
  | 'menu'
  | 'note'
  | 'plus'
  | 'profile'
  | 'search'
  | 'sun'

export const ICON_CLASS_NAMES: Record<IconName, string> = {
  'arrow-left': 'arrow-left',
  'arrow-right': 'arrow',
  cart: 'cart-o',
  check: 'success',
  clock: 'clock-o',
  close: 'cross',
  compass: 'guide-o',
  edit: 'edit',
  file: 'orders-o',
  heart: 'like-o',
  info: 'info-o',
  kitchen: 'manager-o',
  logout: 'revoke',
  menu: 'shop-o',
  note: 'notes-o',
  plus: 'plus',
  profile: 'user-o',
  search: 'search',
  sun: 'setting-o'
}
