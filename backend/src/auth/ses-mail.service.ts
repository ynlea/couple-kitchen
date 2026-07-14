import { createHash, createHmac, randomBytes } from 'node:crypto'
import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common'

export type SesTemplateData = Record<string, string | number>

export interface SendTemplateMailInput {
  templateId: string
  to: string
  templateData: SesTemplateData
  subject?: string
}

@Injectable()
export class SesMailService {
  private readonly logger = new Logger(SesMailService.name)

  async sendTemplate (input: SendTemplateMailInput): Promise<void> {
    const secretId = process.env.TENCENT_SES_SECRET_ID?.trim()
    const secretKey = process.env.TENCENT_SES_SECRET_KEY?.trim()
    const region = process.env.TENCENT_SES_REGION?.trim() || 'ap-hongkong'
    const fromEmail = process.env.TENCENT_SES_FROM_EMAIL?.trim() || 'noreply@mail.your-domain.example'
    const fromName = process.env.TENCENT_SES_FROM_NAME?.trim() || '月牙的厨房日记'

    if (!secretId || !secretKey) {
      if (process.env.NODE_ENV === 'production') {
        throw new ServiceUnavailableException('Email delivery is not configured.')
      }

      const safeData = { ...input.templateData }
      if ('code' in safeData) {
        safeData.code = '******'
      }
      this.logger.warn(
        `SES credentials missing; skip sending template ${input.templateId} to ${input.to}. Data=${JSON.stringify(safeData)}`
      )
      return
    }

    const subject = input.subject?.trim() || '【月牙的厨房日记】邮箱验证码'
    const payload = {
      FromEmailAddress: `${fromName} <${fromEmail}>`,
      Destination: [input.to],
      Subject: subject,
      Template: {
        TemplateID: Number(input.templateId),
        TemplateData: JSON.stringify(input.templateData)
      }
    }

    await this.callTencentApi({
      action: 'SendEmail',
      region,
      secretId,
      secretKey,
      payload
    })
  }

  private async callTencentApi (input: {
    action: string
    region: string
    secretId: string
    secretKey: string
    payload: Record<string, unknown>
  }): Promise<void> {
    const host = 'ses.tencentcloudapi.com'
    const service = 'ses'
    const version = '2020-10-02'
    const timestamp = Math.floor(Date.now() / 1000)
    const date = new Date(timestamp * 1000).toISOString().slice(0, 10)
    const payload = JSON.stringify(input.payload)
    const hashedRequestPayload = createHash('sha256').update(payload).digest('hex')
    // Do not set a manual Host header on fetch (forbidden/undici issues).
    // Still sign host because the runtime will send Host from the URL.
    const canonicalHeaders = `content-type:application/json; charset=utf-8\nhost:${host}\nx-tc-action:${input.action.toLowerCase()}\n`
    const signedHeaders = 'content-type;host;x-tc-action'
    const canonicalRequest = [
      'POST',
      '/',
      '',
      canonicalHeaders,
      signedHeaders,
      hashedRequestPayload
    ].join('\n')
    const credentialScope = `${date}/${service}/tc3_request`
    const stringToSign = [
      'TC3-HMAC-SHA256',
      String(timestamp),
      credentialScope,
      createHash('sha256').update(canonicalRequest).digest('hex')
    ].join('\n')
    const secretDate = createHmac('sha256', `TC3${input.secretKey}`).update(date).digest()
    const secretService = createHmac('sha256', secretDate).update(service).digest()
    const secretSigning = createHmac('sha256', secretService).update('tc3_request').digest()
    const signature = createHmac('sha256', secretSigning).update(stringToSign).digest('hex')
    // TC3 format: "TC3-HMAC-SHA256 Credential=..., SignedHeaders=..., Signature=..."
    // Algorithm name must be followed by a space, not a comma.
    const authorization =
      `TC3-HMAC-SHA256 Credential=${input.secretId}/${credentialScope}, ` +
      `SignedHeaders=${signedHeaders}, Signature=${signature}`

    let response: Response
    try {
      response = await globalThis.fetch(`https://${host}/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'X-TC-Action': input.action,
          'X-TC-Timestamp': String(timestamp),
          'X-TC-Version': version,
          'X-TC-Region': input.region,
          Authorization: authorization
        },
        body: payload
      })
    } catch (error) {
      const cause = error instanceof Error && 'cause' in error
        ? (error as Error & { cause?: { code?: string, message?: string } }).cause
        : undefined
      this.logger.error(
        `SES network error: ${error instanceof Error ? error.message : String(error)}` +
        (cause ? ` cause=${cause.code || cause.message || JSON.stringify(cause)}` : '')
      )
      throw new ServiceUnavailableException('Failed to send verification email.')
    }

    const body = await response.text()

    if (!response.ok) {
      this.logger.error(`SES request failed: ${response.status} ${body}`)
      throw new ServiceUnavailableException('Failed to send verification email.')
    }

    try {
      const parsed = JSON.parse(body) as {
        Response?: { Error?: { Code?: string, Message?: string }, MessageId?: string }
      }
      if (parsed.Response?.Error?.Message) {
        this.logger.error(
          `SES API error: [${parsed.Response.Error.Code || 'unknown'}] ${parsed.Response.Error.Message}`
        )
        throw new ServiceUnavailableException('Failed to send verification email.')
      }
      this.logger.log(`SES mail accepted messageId=${parsed.Response?.MessageId || 'n/a'}`)
    } catch (error) {
      if (error instanceof ServiceUnavailableException) {
        throw error
      }
      this.logger.error(`SES response parse failed: ${body.slice(0, 300)}`)
      throw new ServiceUnavailableException('Failed to send verification email.')
    }
  }

  createNumericCode (length = 6): string {
    const max = 10 ** length
    const value = randomBytes(4).readUInt32BE(0) % max
    return String(value).padStart(length, '0')
  }
}
