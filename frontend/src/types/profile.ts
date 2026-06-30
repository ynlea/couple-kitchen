export interface ProfileStat {
  label: string
  value: string
}

export interface TasteTag {
  id: string
  icon: string
  label: string
}

export interface ProfileSummary {
  nickname: string
  signature: string
  level: string
  stats: ProfileStat[]
  tasteTags: TasteTag[]
}

export interface MoodCard {
  id: string
  icon: string
  label: string
}

export interface ProfileMenuItem {
  id: string
  icon: IconName
  label: string
  action: 'favorites' | 'recent' | 'theme' | 'about' | 'kitchen'
  badge?: string
  highlight?: boolean
}

export interface ProfileMenuGroup {
  id: string
  title: string
  items: ProfileMenuItem[]
}
import type { IconName } from '../constants/icons'
