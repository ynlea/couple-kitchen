type SessionResetHandler = () => void

const resetHandlers = new Set<SessionResetHandler>()

export function registerSessionResource (reset: SessionResetHandler) {
  resetHandlers.add(reset)
  return () => resetHandlers.delete(reset)
}

export function resetSessionResources () {
  resetHandlers.forEach(reset => reset())
}
