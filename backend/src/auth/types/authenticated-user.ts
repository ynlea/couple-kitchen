export interface AuthenticatedUser {
  id: string
  wechatOpenid: string
  nickname: string | null
  avatarUrl: string | null
}
