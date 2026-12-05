import { PlatformRole } from '@prisma/client'

/** 解析用户在平台维度的管理员角色：数据库角色或环境变量白名单任一命中即视为 admin。 */
export function resolvePlatformRole (
  userId: string,
  wechatOpenid: string,
  platformRole?: PlatformRole | null
): PlatformRole {
  if (platformRole === PlatformRole.admin) {
    return PlatformRole.admin
  }

  const whitelist = (process.env.PLATFORM_ADMIN_USER_IDS ?? '')
    .split(',')
    .map(value => value.trim())
    .filter(Boolean)
  const openidWhitelist = (process.env.PLATFORM_ADMIN_OPENIDS ?? '')
    .split(',')
    .map(value => value.trim())
    .filter(Boolean)

  if (whitelist.includes(userId) || openidWhitelist.includes(wechatOpenid)) {
    return PlatformRole.admin
  }

  return platformRole ?? PlatformRole.none
}
