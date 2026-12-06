import { BadRequestException } from '@nestjs/common'
import { Buffer } from 'node:buffer'
import type { LookupFunction } from 'node:net'
import { lookup as dnsLookupPromise } from 'node:dns/promises'
import http, { IncomingMessage } from 'node:http'
import https from 'node:https'
import { isIP } from 'node:net'
import { basename } from 'node:path'
import { clearTimeout, setTimeout } from 'node:timers'
import { MAX_UPLOAD_SIZE_BYTES } from './upload-limits'
import type { UploadedReviewPhoto } from './uploads.service'

const MAX_REDIRECTS = 3
const DEFAULT_FETCH_TIMEOUT_MS = 10_000
const ALLOWED_PROTOCOLS = new Set(['http:', 'https:'])
const BLOCKED_HOSTNAMES = new Set(['localhost', 'ip6-localhost', 'ip6-loopback'])
const BLOCKED_HOSTNAME_SUFFIXES = ['.localhost', '.local', '.internal', '.home.arpa']
const REDIRECT_STATUS_CODES = new Set([301, 302, 303, 307, 308])
const ALLOWED_REMOTE_BINARY_TYPES = new Set([
  'application/octet-stream',
  'binary/octet-stream',
])
const DATA_URL_PREFIX_PATTERN = /^data:([^;,]+);base64,(.+)$/i

export interface ResolvedAddress {
  address: string
  family: 4 | 6
}

export interface RemoteImageFetchDeps {
  dnsLookup?: (hostname: string) => Promise<ResolvedAddress[]>
  request?: (
    url: URL,
    resolved: ResolvedAddress,
    timeoutMs: number,
  ) => Promise<IncomingMessage>
}

export interface RemoteImageFetchOptions {
  maxBytes?: number
  timeoutMs?: number
  filename?: string
  deps?: RemoteImageFetchDeps
}

/** 校验 IPv4 地址是否属于内网、回环、链路本地或保留地址段 */
export function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split('.')
  if (parts.length !== 4) return true
  const octets = parts.map((part) => Number(part))
  if (octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true
  }

  const [a, b, c] = octets
  if (a === 0) return true // 0.0.0.0/8
  if (a === 10) return true // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true // 100.64.0.0/10 (CGNAT)
  if (a === 127) return true // 127.0.0.0/8 (loopback)
  if (a === 169 && b === 254) return true // 169.254.0.0/16 (link-local & metadata)
  if (a === 172 && b >= 16 && b <= 31) return true // 172.16.0.0/12
  if (a === 192 && b === 0 && c === 0) return true // 192.0.0.0/24
  if (a === 192 && b === 0 && c === 2) return true // 192.0.2.0/24 (TEST-NET-1)
  if (a === 192 && b === 168) return true // 192.168.0.0/16
  if (a === 198 && (b === 18 || b === 19)) return true // 198.18.0.0/15
  if (a === 198 && b === 51 && c === 100) return true // 198.51.100.0/24 (TEST-NET-2)
  if (a === 203 && b === 0 && c === 113) return true // 203.0.113.0/24 (TEST-NET-3)
  if (a >= 224) return true // 224.0.0.0/4 multicast & 240.0.0.0/4 reserved
  return false
}

/** 展开 IPv6（含内嵌 IPv4）为 8 个 16 位段，格式非法返回 null */
function parseIpv6Groups(rawIp: string): number[] | null {
  const withoutZone = rawIp.split('%')[0].toLowerCase()
  let input = withoutZone

  // 处理形如 ::ffff:127.0.0.1 的内嵌 IPv4 尾段
  const lastColon = input.lastIndexOf(':')
  if (lastColon !== -1 && input.slice(lastColon + 1).includes('.')) {
    const ipv4Part = input.slice(lastColon + 1)
    if (isIP(ipv4Part) !== 4) return null
    const octets = ipv4Part.split('.').map((part) => Number(part))
    const hi = ((octets[0] << 8) | octets[1]).toString(16)
    const lo = ((octets[2] << 8) | octets[3]).toString(16)
    input = `${input.slice(0, lastColon + 1)}${hi}:${lo}`
  }

  const doubleColonParts = input.split('::')
  if (doubleColonParts.length > 2) return null

  const left = doubleColonParts[0] ? doubleColonParts[0].split(':') : []
  const right =
    doubleColonParts.length === 2 && doubleColonParts[1]
      ? doubleColonParts[1].split(':')
      : []

  const missing = 8 - (left.length + right.length)
  if (doubleColonParts.length === 1 && missing !== 0) return null
  if (doubleColonParts.length === 2 && missing < 1) return null

  const rawGroups =
    doubleColonParts.length === 2
      ? [...left, ...Array<string>(missing).fill('0'), ...right]
      : left

  if (rawGroups.length !== 8) return null

  const groups: number[] = []
  for (const group of rawGroups) {
    if (!/^[0-9a-f]{1,4}$/.test(group)) return null
    groups.push(parseInt(group, 16))
  }
  return groups
}

/** 校验 IP（IPv4 或 IPv6）是否属于禁止服务端访问的内网或保留地址 */
export function isPrivateOrReservedIp(rawIp: string): boolean {
  const normalized = rawIp.replace(/^\[|\]$/g, '').split('%')[0]
  const version = isIP(normalized)
  if (version === 4) {
    return isPrivateOrReservedIpv4(normalized)
  }
  if (version !== 6) {
    return true
  }

  const groups = parseIpv6Groups(normalized)
  if (!groups) return true

  const isAllZero = groups.every((g) => g === 0)
  if (isAllZero) return true // ::

  const isLoopback =
    groups.slice(0, 7).every((g) => g === 0) && groups[7] === 1
  if (isLoopback) return true // ::1

  // IPv4-mapped (::ffff:a.b.c.d) 或 IPv4-compatible (::a.b.c.d) 或 NAT64 (64:ff9b::/96)
  const isIpv4Mapped =
    groups.slice(0, 5).every((g) => g === 0) && groups[5] === 0xffff
  const isIpv4Compatible = groups.slice(0, 6).every((g) => g === 0)
  const isNat64WellKnown =
    groups[0] === 0x0064 &&
    groups[1] === 0xff9b &&
    groups.slice(2, 6).every((g) => g === 0)

  if (isIpv4Mapped || isIpv4Compatible || isNat64WellKnown) {
    const ipv4 = [
      (groups[6] >> 8) & 0xff,
      groups[6] & 0xff,
      (groups[7] >> 8) & 0xff,
      groups[7] & 0xff,
    ].join('.')
    return isPrivateOrReservedIpv4(ipv4)
  }

  if (groups[0] === 0x0064 && groups[1] === 0xff9b && groups[2] === 0x0001) {
    return true // 64:ff9b:1::/48 local-use NAT64
  }
  if ((groups[0] & 0xfe00) === 0xfc00) return true // fc00::/7 ULA
  if ((groups[0] & 0xffc0) === 0xfe80) return true // fe80::/10 link-local
  if ((groups[0] & 0xffc0) === 0xfec0) return true // fec0::/10 site-local
  if ((groups[0] & 0xff00) === 0xff00) return true // ff00::/8 multicast
  if (groups[0] === 0x2001 && groups[1] === 0x0db8) return true // 2001:db8::/32 docs
  if (groups[0] === 0x0100 && groups[1] === 0 && groups[2] === 0 && groups[3] === 0) {
    return true // 100::/64 discard
  }

  return false
}

function parseAndValidatePublicUrl(rawUrl: string): URL {
  const trimmed = rawUrl.trim()
  if (!trimmed) {
    throw new BadRequestException('图片链接不能为空')
  }

  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    throw new BadRequestException('图片链接格式无效')
  }

  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
    throw new BadRequestException('仅支持 http 或 https 图片链接')
  }

  if (parsed.username || parsed.password) {
    throw new BadRequestException('图片链接不允许包含认证凭据')
  }

  const host = parsed.hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '').toLowerCase()
  if (
    !host ||
    BLOCKED_HOSTNAMES.has(host) ||
    BLOCKED_HOSTNAME_SUFFIXES.some((suffix) => host.endsWith(suffix))
  ) {
    throw new BadRequestException('不允许访问内网或本地地址的图片链接')
  }

  return parsed
}

async function defaultDnsLookup(hostname: string): Promise<ResolvedAddress[]> {
  const results = await dnsLookupPromise(hostname, { all: true, verbatim: true })
  return results.map((entry) => ({
    address: entry.address,
    family: entry.family === 6 ? 6 : 4,
  }))
}

async function resolveAndValidateHost(
  url: URL,
  dnsLookup: (hostname: string) => Promise<ResolvedAddress[]>,
): Promise<ResolvedAddress> {
  const host = url.hostname.replace(/^\[|\]$/g, '')
  const ipVersion = isIP(host)
  if (ipVersion === 4 || ipVersion === 6) {
    if (isPrivateOrReservedIp(host)) {
      throw new BadRequestException('不允许访问内网或保留地址的图片链接')
    }
    return { address: host, family: ipVersion }
  }

  let resolvedList: ResolvedAddress[]
  try {
    resolvedList = await dnsLookup(host)
  } catch {
    throw new BadRequestException('无法解析图片链接域名')
  }

  if (!resolvedList.length) {
    throw new BadRequestException('无法解析图片链接域名')
  }

  // 所有解析结果均须为公网地址，避免多 A/AAAA 记录混入内网地址
  for (const resolved of resolvedList) {
    if (isPrivateOrReservedIp(resolved.address)) {
      throw new BadRequestException('不允许访问内网或保留地址的图片链接')
    }
  }

  return resolvedList[0]
}

function createPinnedLookup(resolved: ResolvedAddress): LookupFunction {
  const pinned = (
    _hostname: string,
    lookupOptions: unknown,
    callback?: (...args: unknown[]) => void,
  ) => {
    if (typeof lookupOptions === 'function') {
      ;(lookupOptions as (err: null, address: string, family: number) => void)(
        null,
        resolved.address,
        resolved.family,
      )
      return
    }
    const wantsAll =
      typeof lookupOptions === 'object' &&
      lookupOptions !== null &&
      'all' in lookupOptions &&
      Boolean((lookupOptions as { all?: unknown }).all)

    if (wantsAll) {
      callback?.(null, [{ address: resolved.address, family: resolved.family }])
      return
    }
    callback?.(null, resolved.address, resolved.family)
  }

  return pinned as unknown as LookupFunction
}

function defaultPinnedRequest(
  url: URL,
  resolved: ResolvedAddress,
  timeoutMs: number,
): Promise<IncomingMessage> {
  const transport = url.protocol === 'https:' ? https : http

  return new Promise((resolve, reject) => {
    const req = transport.request(
      url,
      {
        method: 'GET',
        timeout: timeoutMs,
        headers: {
          'User-Agent': 'CoupleKitchen-ImageFetcher/1.0',
          Accept: 'image/webp,image/png,image/jpeg,image/*;q=0.8',
        },
        // 将连接固定到已通过 SSRF 校验的解析 IP，防止 DNS 重绑定
        lookup: createPinnedLookup(resolved),
      },
      (res) => {
        resolve(res)
      },
    )

    req.on('timeout', () => {
      req.destroy(new BadRequestException('拉取远程图片超时'))
    })
    req.on('error', (error) => {
      if (error instanceof BadRequestException) {
        reject(error)
        return
      }
      reject(new BadRequestException('拉取远程图片失败，请检查链接是否可访问'))
    })
    req.end()
  })
}

async function readResponseBuffer(
  res: IncomingMessage,
  maxBytes: number,
  timeoutMs: number,
): Promise<Buffer> {
  const rawLength = res.headers['content-length']
  if (typeof rawLength === 'string' && rawLength.trim()) {
    const declaredLength = Number(rawLength)
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      res.destroy()
      throw new BadRequestException('远程图片大小超过 10 MB 限制')
    }
  }

  return new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = []
    let totalBytes = 0
    let settled = false

    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      res.destroy()
      reject(new BadRequestException('拉取远程图片超时'))
    }, timeoutMs)

    const finish = (err?: Error, buffer?: Buffer) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      if (err) {
        reject(err)
      } else {
        resolve(buffer ?? Buffer.alloc(0))
      }
    }

    res.on('data', (chunk: Buffer | string) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      totalBytes += buf.length
      if (totalBytes > maxBytes) {
        res.destroy()
        finish(new BadRequestException('远程图片大小超过 10 MB 限制'))
        return
      }
      chunks.push(buf)
    })

    res.on('end', () => {
      finish(undefined, Buffer.concat(chunks, totalBytes))
    })

    res.on('error', () => {
      finish(new BadRequestException('读取远程图片数据流失败'))
    })
  })
}

function resolveRemoteFilename(url: URL, explicitFilename?: string): string {
  const custom = explicitFilename?.trim()
  if (custom) {
    return custom.slice(0, 120)
  }
  const fromPath = basename(url.pathname || '').trim()
  return fromPath && fromPath !== '/' ? fromPath.slice(0, 120) : 'remote-image'
}

function isAcceptableRemoteContentType(contentType: string): boolean {
  if (!contentType) return true
  if (contentType.startsWith('image/')) return true
  return ALLOWED_REMOTE_BINARY_TYPES.has(contentType)
}

/** 安全拉取公开远程图片（含 SSRF 校验、有限重定向校验、超时与流式大小上限） */
export async function fetchRemoteImage(
  rawUrl: string,
  options: RemoteImageFetchOptions = {},
): Promise<UploadedReviewPhoto> {
  const maxBytes = options.maxBytes ?? MAX_UPLOAD_SIZE_BYTES
  const timeoutMs = options.timeoutMs ?? DEFAULT_FETCH_TIMEOUT_MS
  const dnsLookup = options.deps?.dnsLookup ?? defaultDnsLookup
  const requestImpl = options.deps?.request ?? defaultPinnedRequest

  let currentUrl = parseAndValidatePublicUrl(rawUrl)

  for (let redirectCount = 0; redirectCount <= MAX_REDIRECTS; redirectCount++) {
    const resolved = await resolveAndValidateHost(currentUrl, dnsLookup)
    const res = await requestImpl(currentUrl, resolved, timeoutMs)
    const statusCode = res.statusCode ?? 0

    if (REDIRECT_STATUS_CODES.has(statusCode)) {
      const locationHeader = res.headers.location
      res.resume()
      if (!locationHeader || typeof locationHeader !== 'string') {
        throw new BadRequestException('远程图片重定向缺少目标地址')
      }
      if (redirectCount === MAX_REDIRECTS) {
        throw new BadRequestException('远程图片重定向次数过多')
      }
      try {
        currentUrl = parseAndValidatePublicUrl(
          new URL(locationHeader, currentUrl).toString(),
        )
      } catch (error) {
        if (error instanceof BadRequestException) throw error
        throw new BadRequestException('远程图片重定向地址无效')
      }
      continue
    }

    if (statusCode < 200 || statusCode >= 300) {
      res.resume()
      throw new BadRequestException(`远程图片下载失败（HTTP ${statusCode}）`)
    }

    const rawContentType =
      typeof res.headers['content-type'] === 'string'
        ? res.headers['content-type'].split(';')[0].trim().toLowerCase()
        : ''

    if (!isAcceptableRemoteContentType(rawContentType)) {
      res.resume()
      throw new BadRequestException('远程地址返回的不是图片内容')
    }

    const buffer = await readResponseBuffer(res, maxBytes, timeoutMs)
    if (buffer.length === 0) {
      throw new BadRequestException('远程图片内容为空')
    }

    return {
      buffer,
      mimetype: rawContentType,
      originalname: resolveRemoteFilename(currentUrl, options.filename),
      size: buffer.length,
    }
  }

  throw new BadRequestException('远程图片重定向次数过多')
}

/** 解码 Base64 或 Data URL 图片并在解码前校验大小上限 */
export function decodeBase64Image(input: {
  base64Data: string
  filename?: string
  mimeType?: string
  maxBytes?: number
}): UploadedReviewPhoto {
  const maxBytes = input.maxBytes ?? MAX_UPLOAD_SIZE_BYTES
  const trimmed = input.base64Data.trim()
  if (!trimmed) {
    throw new BadRequestException('base64Data 不能为空')
  }

  let inferredMime = input.mimeType?.trim().toLowerCase() ?? ''
  let rawPayload = trimmed
  const dataUrlMatch = DATA_URL_PREFIX_PATTERN.exec(trimmed)
  if (dataUrlMatch) {
    if (!inferredMime) {
      inferredMime = dataUrlMatch[1].trim().toLowerCase()
    }
    rawPayload = dataUrlMatch[2]
  }

  const compact = rawPayload
    .replace(/\s+/g, '')
    .replace(/-/g, '+')
    .replace(/_/g, '/')

  if (!compact || !/^[A-Za-z0-9+/]+={0,2}$/.test(compact)) {
    throw new BadRequestException('base64Data 格式无效')
  }

  const paddingLength = compact.endsWith('==') ? 2 : compact.endsWith('=') ? 1 : 0
  const estimatedBytes = Math.floor((compact.length * 3) / 4) - paddingLength
  if (estimatedBytes <= 0 || estimatedBytes > maxBytes) {
    throw new BadRequestException('Photo size must be between 1 byte and 10 MB.')
  }

  const buffer = Buffer.from(compact, 'base64')
  if (buffer.length <= 0 || buffer.length > maxBytes) {
    throw new BadRequestException('Photo size must be between 1 byte and 10 MB.')
  }

  return {
    buffer,
    mimetype: inferredMime,
    originalname: input.filename?.trim().slice(0, 120) || 'mcp-upload',
    size: buffer.length,
  }
}
