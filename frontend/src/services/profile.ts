import { discoverActionLabel, discoverFeature, discoverHighlight } from '../mock/discover'
import { moodCards, profileMenuGroups, profileSummary } from '../mock/profile'

export function getProfileSummary () {
  return profileSummary
}

export function getProfileMenuGroups () {
  return profileMenuGroups
}

export function getDiscoverContent () {
  return {
    discoverActionLabel,
    discoverFeature,
    discoverHighlight,
    moodCards
  }
}
