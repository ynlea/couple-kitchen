import Taro from '@tarojs/taro'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { AUTH_SESSION_STORAGE_KEY, AUTH_TOKEN_STORAGE_KEY } from '../constants/storage'
import {
  createHousehold,
  getCurrentSession,
  getPublicConfig,
  joinHousehold,
  updateMyProfile,
  wechatLogin
} from '../services/auth'
import type { UpdateProfileRequest } from '../services/auth'
import type { AuthSessionResponse, AuthUserSummary, HouseholdSummary, SessionSummary } from '../types/auth'
import { isSessionSummary } from '../types/auth'
import { resetSessionResources } from '../utils/session-resource-registry'

function getStoredToken (): string | null {
  try {
    const stored = Taro.getStorageSync(AUTH_TOKEN_STORAGE_KEY) as unknown
    return typeof stored === 'string' && stored.length > 0 ? stored : null
  } catch (error) {
    console.warn('Failed to read auth token.', error)
    return null
  }
}

function getStoredSession (): SessionSummary | null {
  try {
    const stored = Taro.getStorageSync(AUTH_SESSION_STORAGE_KEY) as unknown
    return isSessionSummary(stored) ? stored : null
  } catch (error) {
    console.warn('Failed to read auth session.', error)
    return null
  }
}

export const useAuthStore = defineStore('auth', () => {
  const storedSession = getStoredSession()
  const accessToken = ref<string | null>(getStoredToken())
  const user = ref<AuthUserSummary | null>(storedSession?.user ?? null)
  const household = ref<HouseholdSummary | null>(storedSession?.household ?? null)
  // 默认按关闭（审核安全态）兜底，待服务端返回明确开关值后再放开共享与分享入口
  const sharingEnabled = ref<boolean>(Boolean(storedSession?.features?.sharingEnabled))
  const bootstrapped = ref(false)
  const isLoading = ref(false)

  const isAuthenticated = computed(() => Boolean(accessToken.value && user.value))
  const hasHousehold = computed(() => Boolean(household.value))

  async function refreshPublicConfig () {
    try {
      const config = await getPublicConfig()
      if (typeof config?.sharingEnabled === 'boolean') {
        sharingEnabled.value = config.sharingEnabled
        persistSessionSummary()
      }
    } catch {
      // 网络异常保持当前安全兜底值
    }
  }

  async function bootstrap (options: { force?: boolean } = {}) {
    if (bootstrapped.value && !options.force) {
      return getSessionState()
    }

    const token = accessToken.value ?? getStoredToken()
    if (!token) {
      clearSession()
      await refreshPublicConfig()
      bootstrapped.value = true
      return getSessionState()
    }

    isLoading.value = true
    try {
      accessToken.value = token
      const session = await getCurrentSession(token)
      setSessionSummary(session)
      bootstrapped.value = true
      return getSessionState()
    } finally {
      isLoading.value = false
    }
  }

  async function loginWithWechat () {
    isLoading.value = true
    try {
      const loginResult = await Taro.login()
      if (!loginResult.code) {
        throw new Error('WeChat login did not return a code.')
      }

      const session = await wechatLogin({ code: loginResult.code })
      setAuthSession(session)
      bootstrapped.value = true
      return session
    } finally {
      isLoading.value = false
    }
  }

  async function loginWithMock (openid?: string) {
    if (!__ENABLE_MOCK_LOGIN__) {
      throw new Error('Mock login is disabled.')
    }

    isLoading.value = true
    try {
      const session = await wechatLogin({
        mockOpenid: openid ?? 'local-dev-user-one',
        nickname: '本地调试'
      })
      setAuthSession(session)
      bootstrapped.value = true
      return session
    } finally {
      isLoading.value = false
    }
  }

  async function createCurrentHousehold (name?: string) {
    const token = requireToken()
    isLoading.value = true
    try {
      const currentHousehold = await createHousehold(token, { name: name?.trim() || undefined })
      resetSessionResources()
      household.value = currentHousehold
      persistSessionSummary()
      return currentHousehold
    } finally {
      isLoading.value = false
    }
  }

  async function joinCurrentHousehold (inviteCode: string) {
    const token = requireToken()
    isLoading.value = true
    try {
      const currentHousehold = await joinHousehold(token, {
        inviteCode: inviteCode.trim().toUpperCase()
      })
      resetSessionResources()
      household.value = currentHousehold
      persistSessionSummary()
      return currentHousehold
    } finally {
      isLoading.value = false
    }
  }

  async function updateProfile (request: UpdateProfileRequest) {
    const token = requireToken()
    isLoading.value = true
    try {
      const session = await updateMyProfile(token, request)
      setSessionSummary(session)
      return session
    } finally {
      isLoading.value = false
    }
  }

  function logout () {
    clearSession()
    bootstrapped.value = true
  }

  function setAuthSession (session: AuthSessionResponse) {
    resetSessionResources()
    accessToken.value = session.accessToken
    Taro.setStorageSync(AUTH_TOKEN_STORAGE_KEY, session.accessToken)
    setSessionSummary(session)
  }

  function setSessionSummary (session: SessionSummary) {
    if (hasSessionIdentityChanged(session)) {
      resetSessionResources()
    }
    user.value = session.user
    household.value = session.household
    if (typeof session.features?.sharingEnabled === 'boolean') {
      sharingEnabled.value = session.features.sharingEnabled
    }
    persistSessionSummary()
  }

  function setSharingEnabled (enabled: boolean) {
    sharingEnabled.value = enabled
    persistSessionSummary()
  }

  function setCurrentHousehold (currentHousehold: HouseholdSummary | null) {
    if (household.value?.id !== currentHousehold?.id) {
      resetSessionResources()
    }
    household.value = currentHousehold
    persistSessionSummary()
  }

  function clearSession () {
    resetSessionResources()
    accessToken.value = null
    user.value = null
    household.value = null
    sharingEnabled.value = false
    Taro.removeStorageSync(AUTH_TOKEN_STORAGE_KEY)
    Taro.removeStorageSync(AUTH_SESSION_STORAGE_KEY)
  }

  function persistSessionSummary () {
    if (!user.value) {
      Taro.removeStorageSync(AUTH_SESSION_STORAGE_KEY)
      return
    }

    Taro.setStorageSync(AUTH_SESSION_STORAGE_KEY, {
      user: user.value,
      household: household.value,
      features: {
        sharingEnabled: sharingEnabled.value
      }
    })
  }

  function hasSessionIdentityChanged (session: SessionSummary) {
    return user.value?.id !== session.user.id || household.value?.id !== session.household?.id
  }

  function requireToken () {
    if (!accessToken.value) {
      throw new Error('Authentication is required.')
    }
    return accessToken.value
  }

  function getSessionState () {
    if (!isAuthenticated.value) return 'guest'
    return hasHousehold.value ? 'ready' : 'needs-household'
  }

  return {
    accessToken,
    user,
    household,
    sharingEnabled,
    bootstrapped,
    isLoading,
    isAuthenticated,
    hasHousehold,
    bootstrap,
    refreshPublicConfig,
    loginWithWechat,
    loginWithMock,
    createCurrentHousehold,
    joinCurrentHousehold,
    updateProfile,
    logout,
    setSessionSummary,
    setCurrentHousehold,
    setSharingEnabled,
    clearSession
  }
})
