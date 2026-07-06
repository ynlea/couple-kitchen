import iconAdd from '../assets/theme/sakura/icons/add.png'
import iconBack from '../assets/theme/sakura/icons/back.png'
import iconCart from '../assets/theme/sakura/icons/cart.png'
import iconCheckDone from '../assets/theme/sakura/icons/check-done.png'
import iconClose from '../assets/theme/sakura/icons/close.png'
import iconDiscover from '../assets/theme/sakura/icons/discover.png'
import iconEdit from '../assets/theme/sakura/icons/edit.png'
import iconEnterArrowRight from '../assets/theme/sakura/icons/enter-arrow-right.png'
import iconHeartLike from '../assets/theme/sakura/icons/heart-like.png'
import iconHistoryFile from '../assets/theme/sakura/icons/history-file.png'
import iconInfo from '../assets/theme/sakura/icons/info.png'
import iconKitchen from '../assets/theme/sakura/icons/kitchen.png'
import iconLogout from '../assets/theme/sakura/icons/logout.png'
import iconMenu from '../assets/theme/sakura/icons/menu.png'
import iconNote from '../assets/theme/sakura/icons/note.png'
import iconProfile from '../assets/theme/sakura/icons/profile.png'
import iconSearch from '../assets/theme/sakura/icons/search.png'
import iconThemeSun from '../assets/theme/sakura/icons/theme-sun.png'
import iconTimeClock from '../assets/theme/sakura/icons/time-clock.png'
import type { IconName } from './icons'

export const SAKURA_LINE_ICONS: Record<IconName, string> = {
  'arrow-left': iconBack,
  'arrow-right': iconEnterArrowRight,
  cart: iconCart,
  check: iconCheckDone,
  clock: iconTimeClock,
  close: iconClose,
  compass: iconDiscover,
  edit: iconEdit,
  file: iconHistoryFile,
  heart: iconHeartLike,
  info: iconInfo,
  kitchen: iconKitchen,
  logout: iconLogout,
  menu: iconMenu,
  note: iconNote,
  plus: iconAdd,
  profile: iconProfile,
  search: iconSearch,
  sun: iconThemeSun
}
