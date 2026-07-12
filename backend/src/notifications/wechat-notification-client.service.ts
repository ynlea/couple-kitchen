import { Injectable } from '@nestjs/common'
import type { WechatTemplateData } from './notification-template-registry.service'

interface TokenResponse { access_token?: string; expires_in?: number; errcode?: number }
interface SendResponse { errcode?: number; errmsg?: string }

@Injectable()
export class WechatNotificationClientService {
  private token: { value: string; expiresAt: number } | null = null

  async send (input: { openid: string; templateId: string; page: string; data: WechatTemplateData }) {
    const token = await this.accessToken()
    const response = await globalThis.fetch(`https://api.weixin.qq.com/cgi-bin/message/subscribe/send?access_token=${encodeURIComponent(token)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        touser: input.openid,
        template_id: input.templateId,
        page: input.page,
        miniprogram_state: process.env.WECHAT_MINIPROGRAM_STATE ?? 'formal',
        lang: 'zh_CN',
        data: input.data
      })
    })
    const data = await response.json() as SendResponse
    if (!response.ok || data.errcode) throw new Error(`wechat_${data.errcode ?? response.status}`)
  }

  private async accessToken () {
    if (this.token && this.token.expiresAt > Date.now() + 60_000) return this.token.value
    const appId = process.env.WECHAT_APP_ID
    const secret = process.env.WECHAT_APP_SECRET
    if (!appId || !secret) throw new Error('WeChat credentials are not configured.')
    const url = new URL('https://api.weixin.qq.com/cgi-bin/token')
    url.searchParams.set('grant_type', 'client_credential')
    url.searchParams.set('appid', appId)
    url.searchParams.set('secret', secret)
    const response = await globalThis.fetch(url)
    const data = await response.json() as TokenResponse
    if (!response.ok || !data.access_token) throw new Error(`wechat_token_${data.errcode ?? response.status}`)
    this.token = { value: data.access_token, expiresAt: Date.now() + Math.max(300, data.expires_in ?? 7200) * 1000 }
    return data.access_token
  }
}
