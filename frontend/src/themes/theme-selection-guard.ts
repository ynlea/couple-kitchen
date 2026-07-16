import type { ThemeName } from './types'

export function resolveThemeStartupState (input: {
  legacyActive?: ThemeName
  storedPreference?: ThemeName
  defaultTheme: ThemeName
  canActivate: (theme: ThemeName) => boolean
}) {
  const preference = input.storedPreference ?? input.legacyActive ?? input.defaultTheme
  const active = input.canActivate(preference) ? preference : input.defaultTheme
  return { active, preference }
}

/** Keeps asynchronous theme preparation from overwriting a newer user choice. */
export function createThemeSelectionGuard (initialPreference: ThemeName) {
  let generation = 0
  let preference = initialPreference

  return {
    select (theme: ThemeName) {
      generation += 1
      preference = theme
      return generation
    },
    currentGeneration () {
      return generation
    },
    isCurrent (theme: ThemeName, candidateGeneration: number) {
      return candidateGeneration === generation && preference === theme
    }
  }
}
