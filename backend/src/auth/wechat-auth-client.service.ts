import { Injectable, UnauthorizedException } from '@nestjs/common'

interface WechatSessionResponse {
  openid?: string
  session_key?: string
  unionid?: string
  errcode?: number
  errmsg?: string
}

@Injectable()
export class WechatAuthClientService {
  async exchangeCodeForOpenid (code: string): Promise<string> {
    const appId = process.env.WECHAT_APP_ID
    const appSecret = process.env.WECHAT_APP_SECRET

    if (!appId || !appSecret || appId.startsWith('replace-') || appSecret.startsWith('replace-')) {
      throw new UnauthorizedException('WeChat login is not configured.')
    }

    const url = new URL('https://api.weixin.qq.com/sns/jscode2session')
    url.searchParams.set('appid', appId)
    url.searchParams.set('secret', appSecret)
    url.searchParams.set('js_code', code)
    url.searchParams.set('grant_type', 'authorization_code')

    try {
      const response = await globalThis.fetch(url)

      if (!response.ok) {
        throw new UnauthorizedException('WeChat login failed.')
      }

      const data = await response.json() as WechatSessionResponse

      if (data.errcode || !data.openid) {
        throw new UnauthorizedException('WeChat login failed.')
      }

      return data.openid
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error
      }

      throw new UnauthorizedException('WeChat login failed.')
    }
  }
}
