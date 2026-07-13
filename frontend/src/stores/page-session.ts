import { defineStore } from 'pinia'
import { ref } from 'vue'
import { registerSessionResource } from '../utils/session-resource-registry'

export interface MainPageSessionState {
  search?: string
  filter?: string
  activeSection?: string
  scrollTop?: number
}

export const usePageSessionStore = defineStore('pageSession', () => {
  const states = ref<Record<string, MainPageSessionState>>({})

  function get (route: string) {
    return states.value[route] ?? {}
  }

  function patch (route: string, value: Partial<MainPageSessionState>) {
    states.value = {
      ...states.value,
      [route]: {
        ...get(route),
        ...value
      }
    }
  }

  function clear () {
    states.value = {}
  }

  registerSessionResource(clear)

  return { get, patch, clear }
})
