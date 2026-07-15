import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  UnauthorizedException
} from '@nestjs/common'
import { EmailVerificationPurpose } from '@prisma/client'
import { createHash } from 'node:crypto'
import { AttemptStore } from '../common/throttling/attempt.store'
import {
  EMAIL_CODE_LOCK_ERROR_MESSAGE,
  resolveAbuseProtectionConfig
} from '../common/throttling/throttling.constants'
import { PrismaService } from '../prisma/prisma.service'
import { PasswordService } from './password.service'
import { SesMailService } from './ses-mail.service'

const CODE_TTL_MINUTES = 5
const SEND_COOLDOWN_SECONDS = 60
const MAX_SENDS_PER_HOUR = 8

@Injectable()
export class EmailAccountService {
  private readonly logger = new Logger(EmailAccountService.name)

  constructor (
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
    private readonly sesMailService: SesMailService,
    private readonly attemptStore: AttemptStore
  ) {}

  async sendBindEmailCode (userId: string, email: string): Promise<{ expiresInSeconds: number }> {
    const normalizedEmail = this.normalizeEmail(email)
    this.logger.log(`bind-email send-code user=${userId} email=${normalizedEmail}`)
    const user = await this.requireUser(userId)
    await this.assertEmailAvailable(normalizedEmail, userId)
    await this.enforceSendRateLimit(normalizedEmail, EmailVerificationPurpose.bind_email)

    const code = this.sesMailService.createNumericCode()
    await this.storeCode({
      email: normalizedEmail,
      purpose: EmailVerificationPurpose.bind_email,
      code,
      userId
    })

    await this.sesMailService.sendTemplate({
      templateId: this.getTemplateId('bind'),
      to: normalizedEmail,
      templateData: {
        code,
        expireMinutes: CODE_TTL_MINUTES,
        email: normalizedEmail,
        wechatNickname: user.nickname?.trim() || '微信用户'
      },
      subject: `【月牙的厨房日记】绑定邮箱验证码 ${code}`
    })

    return { expiresInSeconds: CODE_TTL_MINUTES * 60 }
  }

  async confirmBindEmail (
    userId: string,
    email: string,
    code: string,
    password: string
  ): Promise<{ email: string, emailVerifiedAt: string }> {
    const normalizedEmail = this.normalizeEmail(email)
    this.logger.log(`bind-email confirm start user=${userId} email=${normalizedEmail}`)
    this.assertPasswordStrength(password)
    await this.requireUser(userId)
    await this.assertEmailAvailable(normalizedEmail, userId)
    await this.consumeCode({
      email: normalizedEmail,
      purpose: EmailVerificationPurpose.bind_email,
      code,
      userId
    })

    const passwordHash = this.passwordService.hashPassword(password)
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        email: normalizedEmail,
        emailVerifiedAt: new Date(),
        passwordHash
      },
      select: {
        email: true,
        emailVerifiedAt: true
      }
    })

    this.logger.log(`bind-email confirm success user=${userId} email=${normalizedEmail}`)
    return {
      email: updated.email ?? normalizedEmail,
      emailVerifiedAt: (updated.emailVerifiedAt ?? new Date()).toISOString()
    }
  }

  async sendResetPasswordCode (email: string): Promise<{ expiresInSeconds: number }> {
    const normalizedEmail = this.normalizeEmail(email)
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true, email: true }
    })

    // Avoid email enumeration: always behave as if accepted.
    if (!user?.email) {
      return { expiresInSeconds: CODE_TTL_MINUTES * 60 }
    }

    await this.enforceSendRateLimit(normalizedEmail, EmailVerificationPurpose.reset_password)
    const code = this.sesMailService.createNumericCode()
    await this.storeCode({
      email: normalizedEmail,
      purpose: EmailVerificationPurpose.reset_password,
      code,
      userId: user.id
    })

    await this.sesMailService.sendTemplate({
      templateId: this.getTemplateId('reset'),
      to: normalizedEmail,
      templateData: {
        code,
        expireMinutes: CODE_TTL_MINUTES,
        email: normalizedEmail
      },
      subject: `【月牙的厨房日记】修改密码验证码 ${code}`
    })

    return { expiresInSeconds: CODE_TTL_MINUTES * 60 }
  }

  async resetPassword (email: string, code: string, password: string): Promise<{ updated: true }> {
    const normalizedEmail = this.normalizeEmail(email)
    this.assertPasswordStrength(password)
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true }
    })

    if (!user) {
      throw new UnauthorizedException('验证码无效或已过期')
    }

    await this.consumeCode({
      email: normalizedEmail,
      purpose: EmailVerificationPurpose.reset_password,
      code,
      userId: user.id
    })

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: this.passwordService.hashPassword(password)
      }
    })

    return { updated: true }
  }

  async sendRegisterCode (email: string): Promise<{ expiresInSeconds: number }> {
    const normalizedEmail = this.normalizeEmail(email)
    await this.assertEmailAvailable(normalizedEmail)
    await this.enforceSendRateLimit(normalizedEmail, EmailVerificationPurpose.register)

    const code = this.sesMailService.createNumericCode()
    await this.storeCode({
      email: normalizedEmail,
      purpose: EmailVerificationPurpose.register,
      code
    })

    await this.sesMailService.sendTemplate({
      templateId: this.getTemplateId('register'),
      to: normalizedEmail,
      templateData: {
        code,
        expireMinutes: CODE_TTL_MINUTES,
        email: normalizedEmail
      },
      subject: `【月牙的厨房日记】注册验证码 ${code}`
    })

    return { expiresInSeconds: CODE_TTL_MINUTES * 60 }
  }

  async registerWithEmail (email: string, code: string, password: string): Promise<{ userId: string }> {
    const normalizedEmail = this.normalizeEmail(email)
    this.assertPasswordStrength(password)
    await this.assertEmailAvailable(normalizedEmail)
    await this.consumeCode({
      email: normalizedEmail,
      purpose: EmailVerificationPurpose.register,
      code
    })

    // Register still creates a WeChat-less openid placeholder is intentionally not supported.
    // Pure email registration is only for linking later; require unique openid placeholder for local/dev.
    const openid = `email:${normalizedEmail}`
    const existing = await this.prisma.user.findUnique({
      where: { wechatOpenid: openid },
      select: { id: true }
    })

    if (existing) {
      throw new ConflictException('该邮箱账号已存在')
    }

    const user = await this.prisma.user.create({
      data: {
        wechatOpenid: openid,
        email: normalizedEmail,
        emailVerifiedAt: new Date(),
        passwordHash: this.passwordService.hashPassword(password),
        nickname: normalizedEmail.split('@')[0]
      },
      select: { id: true }
    })

    return { userId: user.id }
  }

  private async storeCode (input: {
    email: string
    purpose: EmailVerificationPurpose
    code: string
    userId?: string
  }): Promise<void> {
    const expiresAt = new Date(Date.now() + CODE_TTL_MINUTES * 60 * 1000)
    await this.prisma.emailVerificationCode.create({
      data: {
        email: input.email,
        purpose: input.purpose,
        codeHash: this.hashCode(input.code),
        userId: input.userId,
        expiresAt
      }
    })
  }

  private async consumeCode (input: {
    email: string
    purpose: EmailVerificationPurpose
    code: string
    userId?: string
  }): Promise<void> {
    const attemptKey = this.codeAttemptKey(input.purpose, input.email)
    this.assertCodeNotLocked(attemptKey)

    const now = new Date()
    const records = await this.prisma.emailVerificationCode.findMany({
      where: {
        email: input.email,
        purpose: input.purpose,
        consumedAt: null,
        expiresAt: { gt: now },
        ...(input.userId ? { userId: input.userId } : {})
      },
      orderBy: { createdAt: 'desc' },
      take: 5
    })

    const matched = records.find(record => this.safeCompareHash(input.code, record.codeHash))

    if (!matched) {
      this.recordCodeFailure(attemptKey)
      throw new UnauthorizedException('验证码无效或已过期')
    }

    this.attemptStore.clear(attemptKey)
    await this.prisma.emailVerificationCode.update({
      where: { id: matched.id },
      data: { consumedAt: now }
    })
  }

  private codeAttemptKey (purpose: EmailVerificationPurpose, email: string): string {
    return `code-fail:${purpose}:${email}`
  }

  private assertCodeNotLocked (attemptKey: string): void {
    if (this.attemptStore.isLocked(attemptKey)) {
      throw new HttpException(EMAIL_CODE_LOCK_ERROR_MESSAGE, HttpStatus.TOO_MANY_REQUESTS)
    }
  }

  private recordCodeFailure (attemptKey: string): void {
    const config = resolveAbuseProtectionConfig().emailCode
    const result = this.attemptStore.recordFailure(
      attemptKey,
      config.maxFailures,
      config.lockTtlMs,
      config.lockTtlMs
    )

    if (result.locked) {
      throw new HttpException(EMAIL_CODE_LOCK_ERROR_MESSAGE, HttpStatus.TOO_MANY_REQUESTS)
    }
  }

  private safeCompareHash (code: string, storedHash: string): boolean {
    return this.hashCode(code) === storedHash
  }

  private hashCode (code: string): string {
    return createHash('sha256').update(code).digest('hex')
  }

  private async enforceSendRateLimit (email: string, purpose: EmailVerificationPurpose): Promise<void> {
    const now = Date.now()
    const latest = await this.prisma.emailVerificationCode.findFirst({
      where: { email, purpose },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true }
    })

    if (latest && now - latest.createdAt.getTime() < SEND_COOLDOWN_SECONDS * 1000) {
      throw new HttpException('请稍后再请求验证码', HttpStatus.TOO_MANY_REQUESTS)
    }

    const hourAgo = new Date(now - 60 * 60 * 1000)
    const hourlyCount = await this.prisma.emailVerificationCode.count({
      where: {
        email,
        purpose,
        createdAt: { gte: hourAgo }
      }
    })

    if (hourlyCount >= MAX_SENDS_PER_HOUR) {
      throw new HttpException('验证码请求过于频繁，请稍后再试', HttpStatus.TOO_MANY_REQUESTS)
    }
  }

  private async assertEmailAvailable (email: string, excludeUserId?: string): Promise<void> {
    const existing = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true }
    })

    if (existing && existing.id !== excludeUserId) {
      throw new ConflictException('该邮箱已绑定其他账号')
    }
  }

  private async requireUser (userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        nickname: true,
        email: true
      }
    })

    if (!user) {
      throw new UnauthorizedException('用户不存在或已失效')
    }

    return user
  }

  private normalizeEmail (email: string): string {
    const normalized = email.trim().toLowerCase()
    if (!normalized || !normalized.includes('@') || normalized.length > 254) {
      throw new BadRequestException('请输入有效邮箱')
    }
    return normalized
  }

  private assertPasswordStrength (password: string): void {
    if (password.trim().length < 6 || password.length > 64) {
      throw new BadRequestException('密码长度需在 6 到 64 位之间')
    }
  }

  private getTemplateId (kind: 'bind' | 'register' | 'reset'): string {
    if (kind === 'bind') {
      return process.env.TENCENT_SES_TEMPLATE_BIND_EMAIL?.trim() || 'replace-with-bind-template-id'
    }
    if (kind === 'register') {
      return process.env.TENCENT_SES_TEMPLATE_REGISTER?.trim() || 'replace-with-register-template-id'
    }
    return process.env.TENCENT_SES_TEMPLATE_RESET_PASSWORD?.trim() || 'replace-with-reset-template-id'
  }
}
