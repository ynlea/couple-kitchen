import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  Optional
} from '@nestjs/common'
import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutBucketPolicyCommand,
  PutObjectCommand,
  S3Client,
  S3ServiceException
} from '@aws-sdk/client-s3'
import { Buffer } from 'buffer'
import { randomUUID } from 'crypto'
import { Readable } from 'node:stream'
import { CurrentSessionService } from '../auth/current-session.service'
import { PrismaService } from '../prisma/prisma.service'
import { UploadedObjectResponseDto } from './dto/uploaded-object-response.dto'
import { generateImageVariants, getVariantObjectKey } from './image-variants'
import {
  decodeBase64Image,
  fetchRemoteImage,
  RemoteImageFetchDeps,
} from './remote-image-fetcher'
import { MAX_UPLOAD_SIZE_BYTES } from './upload-limits'
import { StorageQuotaService } from './storage-quota.service'

export type OpenPlatformImagePurpose = 'dish' | 'recipe_step'

const OPEN_PLATFORM_IMAGE_FOLDERS: Record<OpenPlatformImagePurpose, string> = {
  dish: 'dish-images',
  recipe_step: 'recipe-steps',
}

export interface UploadedReviewPhoto {
  buffer: Buffer
  mimetype: string
  originalname: string
  size: number
}

export interface PublicUploadedObject {
  buffer: Buffer
  contentType: string
  size: number | undefined
}

export interface PublicUploadedObjectStream {
  stream: Readable
  contentType: string
  size: number | undefined
}

const DEFAULT_BUCKET = 'couple-meal'
const DEFAULT_REGION = 'us-east-1'
const IMMUTABLE_IMAGE_CACHE_CONTROL = 'public, max-age=31536000, immutable'
const SUPPORTED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp'
])
const THEME_PACK_THEME_PATTERN = /^[a-z0-9-]+$/
const THEME_PACK_VERSION_PATTERN = /^[A-Za-z0-9._-]+$/
const THEME_PACK_ICON_FILE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*\.png$/i

@Injectable()
export class UploadsService {
  private readonly bucket = process.env.S3_BUCKET ?? DEFAULT_BUCKET
  private readonly publicAssetsBaseUrl = process.env.PUBLIC_ASSETS_BASE_URL
  private readonly s3Client = new S3Client({
    region: process.env.S3_REGION ?? DEFAULT_REGION,
    endpoint: process.env.S3_ENDPOINT,
    forcePathStyle: Boolean(process.env.S3_ENDPOINT),
    credentials: process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY
      ? {
          accessKeyId: process.env.S3_ACCESS_KEY_ID,
          secretAccessKey: process.env.S3_SECRET_ACCESS_KEY
        }
      : undefined
  })
  private bucketReady?: Promise<void>

  constructor (
    private readonly prisma: PrismaService,
    private readonly currentSessionService: CurrentSessionService,
    @Optional() private readonly storageQuotaService?: StorageQuotaService
  ) {}

  async uploadDishReviewPhoto (
    userId: string,
    file: UploadedReviewPhoto | undefined
  ): Promise<UploadedObjectResponseDto> {
    return this.uploadScopedImage(userId, file, 'dish-reviews')
  }

  async uploadJournalSupplementPhoto (
    userId: string,
    file: UploadedReviewPhoto | undefined
  ): Promise<UploadedObjectResponseDto> {
    return this.uploadScopedImage(userId, file, 'journal-supplements')
  }

  async uploadMedicineImage (
    userId: string,
    file: UploadedReviewPhoto | undefined
  ): Promise<UploadedObjectResponseDto> {
    return this.uploadScopedImage(userId, file, 'medicine-images')
  }

  async uploadAvatar (
    userId: string,
    file: UploadedReviewPhoto | undefined
  ): Promise<UploadedObjectResponseDto> {
    return this.uploadScopedImage(userId, file, 'avatars')
  }

  private async uploadScopedImage (
    userId: string,
    file: UploadedReviewPhoto | undefined,
    folder: string
  ): Promise<UploadedObjectResponseDto> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    this.validateFile(file)

    return this.storeUploadedImage({
      householdId: membership.householdId,
      ownerUserId: userId,
      file,
      objectKey: this.createObjectKey(membership.householdId, file, folder)
    })
  }

  async uploadDishImageForAdmin (
    householdId: string,
    file: UploadedReviewPhoto | undefined
  ): Promise<UploadedObjectResponseDto> {
    return this.uploadHouseholdImage({
      householdId,
      ownerUserId: null,
      purpose: 'dish',
      file
    })
  }

  /** 开放平台 / 管理端按家庭维度上传菜品图或菜谱步骤图 */
  async uploadHouseholdImage (input: {
    householdId: string
    ownerUserId: string | null
    purpose: OpenPlatformImagePurpose
    file: UploadedReviewPhoto | undefined
  }): Promise<UploadedObjectResponseDto> {
    this.validateFile(input.file)

    return this.storeUploadedImage({
      householdId: input.householdId,
      ownerUserId: input.ownerUserId,
      file: input.file,
      objectKey: this.createObjectKey(
        input.householdId,
        input.file,
        OPEN_PLATFORM_IMAGE_FOLDERS[input.purpose]
      )
    })
  }

  /** 将 Base64（或 Data URL）图片解码并存入当前家庭对象存储 */
  async uploadHouseholdImageFromBase64 (input: {
    householdId: string
    ownerUserId: string | null
    purpose: OpenPlatformImagePurpose
    base64Data: string
    filename?: string
    mimeType?: string
  }): Promise<UploadedObjectResponseDto> {
    const file = decodeBase64Image({
      base64Data: input.base64Data,
      filename: input.filename,
      mimeType: input.mimeType,
      maxBytes: MAX_UPLOAD_SIZE_BYTES
    })

    return this.uploadHouseholdImage({
      householdId: input.householdId,
      ownerUserId: input.ownerUserId,
      purpose: input.purpose,
      file
    })
  }

  /** 安全拉取公开远程图片并转存至当前家庭对象存储 */
  async uploadHouseholdImageFromUrl (input: {
    householdId: string
    ownerUserId: string | null
    purpose: OpenPlatformImagePurpose
    imageUrl: string
    filename?: string
    deps?: RemoteImageFetchDeps
  }): Promise<UploadedObjectResponseDto> {
    const file = await fetchRemoteImage(input.imageUrl, {
      maxBytes: MAX_UPLOAD_SIZE_BYTES,
      filename: input.filename,
      deps: input.deps
    })

    return this.uploadHouseholdImage({
      householdId: input.householdId,
      ownerUserId: input.ownerUserId,
      purpose: input.purpose,
      file
    })
  }

  getBucketName () {
    return this.bucket
  }

  getPublicUrl (objectKey: string) {
    const normalizedBase = this.getPublicBaseUrl().replace(/\/$/, '')
    const encodedKey = objectKey.split('/').map(part => encodeURIComponent(part)).join('/')
    return `${normalizedBase}/${encodedKey}`
  }

  async getPublicObject (objectKey: string): Promise<PublicUploadedObject> {
    const normalizedKey = this.normalizePublicObjectKey(objectKey)

    try {
      const object = await this.s3Client.send(new GetObjectCommand({
        Bucket: this.bucket,
        Key: normalizedKey
      }))
      const body = object.Body

      if (!body || typeof body.transformToByteArray !== 'function') {
        throw new InternalServerErrorException('Uploaded object body is unavailable.')
      }

      return {
        buffer: Buffer.from(await body.transformToByteArray()),
        contentType: object.ContentType ?? 'application/octet-stream',
        size: object.ContentLength
      }
    } catch (error) {
      if (this.isMissingObjectError(error)) {
        throw new NotFoundException('Uploaded object not found.')
      }

      throw error
    }
  }

  async getPublicObjectStream (objectKey: string): Promise<PublicUploadedObjectStream> {
    const normalizedKey = this.normalizePublicObjectKey(objectKey)

    try {
      const object = await this.s3Client.send(new GetObjectCommand({
        Bucket: this.bucket,
        Key: normalizedKey
      }))
      const body = object.Body as AsyncIterable<Uint8Array> | undefined

      if (!body || typeof body[Symbol.asyncIterator] !== 'function') {
        throw new InternalServerErrorException('Uploaded object stream is unavailable.')
      }

      return {
        stream: Readable.from(body),
        contentType: object.ContentType ?? 'application/octet-stream',
        size: object.ContentLength
      }
    } catch (error) {
      if (this.isMissingObjectError(error)) {
        throw new NotFoundException('Uploaded object not found.')
      }

      throw error
    }
  }

  async findScopedObject (householdId: string, objectKey: string) {
    return this.prisma.uploadedObject.findFirst({
      where: {
        householdId,
        bucket: this.bucket,
        objectKey
      }
    })
  }

  private async getCurrentMembershipOrThrow (userId: string) {
    const membership = await this.currentSessionService.getCurrentMembershipForUserId(userId)

    if (!membership) {
      throw new NotFoundException('User does not belong to a household.')
    }

    return membership
  }

  /** 删除对象存储中的原图及其缩略图/展示图；对象不存在视为已删，其他存储异常抛出 */
  async deleteObjectWithVariants (bucket: string, objectKey: string): Promise<void> {
    const targetBucket = bucket || this.bucket
    const keys = [
      objectKey,
      getVariantObjectKey(objectKey, 'thumbnail'),
      getVariantObjectKey(objectKey, 'display')
    ]

    for (const key of keys) {
      try {
        await this.s3Client.send(new DeleteObjectCommand({
          Bucket: targetBucket,
          Key: key
        }))
      } catch (error) {
        if (!this.isMissingObjectError(error)) {
          throw error
        }
      }
    }
  }

  private async storeUploadedImage (input: {
    householdId: string
    ownerUserId: string | null
    file: UploadedReviewPhoto
    objectKey: string
  }): Promise<UploadedObjectResponseDto> {
    let variantObjects
    try {
      variantObjects = await generateImageVariants(input.file.buffer)
    } catch {
      throw new BadRequestException('Uploaded image could not be decoded.')
    }
    const objectKeys = [
      input.objectKey,
      ...variantObjects.map(item => getVariantObjectKey(input.objectKey, item.variant))
    ]
    const totalStorageBytes = input.file.size +
      variantObjects.reduce((sum, item) => sum + item.buffer.length, 0)

    const executeStore = async (): Promise<UploadedObjectResponseDto> => {
      if (this.storageQuotaService) {
        await this.storageQuotaService.assertCanUpload(input.householdId, totalStorageBytes)
      }

      try {
        await this.putObject(input.objectKey, input.file)
        for (const variant of variantObjects) {
          await this.putObject(getVariantObjectKey(input.objectKey, variant.variant), {
            buffer: variant.buffer,
            mimetype: variant.contentType,
            originalname: `${input.file.originalname}.${variant.variant}.webp`,
            size: variant.buffer.length
          })
        }

        const uploadedObject = await this.prisma.uploadedObject.create({
          data: {
            householdId: input.householdId,
            ownerUserId: input.ownerUserId,
            bucket: this.bucket,
            objectKey: input.objectKey,
            contentType: input.file.mimetype,
            size: input.file.size,
            storageBytes: totalStorageBytes
          }
        })

        return {
          id: uploadedObject.id,
          bucket: uploadedObject.bucket,
          objectKey: uploadedObject.objectKey,
          url: this.getPublicUrl(uploadedObject.objectKey),
          contentType: uploadedObject.contentType,
          size: uploadedObject.size,
          storageBytes: uploadedObject.storageBytes ?? totalStorageBytes,
          createdAt: uploadedObject.createdAt.toISOString()
        }
      } catch (error) {
        await this.deleteObjectsBestEffort(objectKeys)
        throw error
      }
    }

    if (this.storageQuotaService) {
      return this.storageQuotaService.withHouseholdUploadLock(input.householdId, executeStore)
    }

    return executeStore()
  }

  private async deleteObjectsBestEffort (objectKeys: string[]) {
    await Promise.all(objectKeys.map(async objectKey => {
      try {
        await this.s3Client.send(new DeleteObjectCommand({
          Bucket: this.bucket,
          Key: objectKey
        }))
      } catch {
        return
      }
    }))
  }

  private validateFile (file: UploadedReviewPhoto | undefined): asserts file is UploadedReviewPhoto {
    if (!file) {
      throw new BadRequestException('Photo file is required.')
    }

    // WeChat chooseAvatar often uploads with empty / octet-stream mime; infer from name or magic bytes.
    file.mimetype = this.resolveImageMimeType(file)

    if (!SUPPORTED_IMAGE_TYPES.has(file.mimetype)) {
      throw new BadRequestException('Only JPEG, PNG, and WebP images are supported.')
    }

    if (file.size <= 0 || file.size > MAX_UPLOAD_SIZE_BYTES) {
      throw new BadRequestException('Photo size must be between 1 byte and 10 MB.')
    }
  }

  private resolveImageMimeType (file: UploadedReviewPhoto) {
    const rawMime = (file.mimetype || '').toLowerCase().trim()
    if (SUPPORTED_IMAGE_TYPES.has(rawMime)) {
      return rawMime
    }

    const lowerName = (file.originalname || '').toLowerCase()
    if (lowerName.endsWith('.png')) return 'image/png'
    if (lowerName.endsWith('.webp')) return 'image/webp'
    if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) return 'image/jpeg'

    if (file.buffer?.length >= 12) {
      if (file.buffer[0] === 0x89 && file.buffer[1] === 0x50 && file.buffer[2] === 0x4e && file.buffer[3] === 0x47) {
        return 'image/png'
      }
      if (file.buffer[0] === 0xff && file.buffer[1] === 0xd8 && file.buffer[2] === 0xff) {
        return 'image/jpeg'
      }
      if (
        file.buffer.toString('ascii', 0, 4) === 'RIFF' &&
        file.buffer.toString('ascii', 8, 12) === 'WEBP'
      ) {
        return 'image/webp'
      }
    }

    // Default WeChat avatar temp files to jpeg when type is missing.
    if (!rawMime || rawMime === 'application/octet-stream' || rawMime === 'binary/octet-stream') {
      return 'image/jpeg'
    }

    return rawMime
  }

  private async putObject (objectKey: string, file: UploadedReviewPhoto) {
    await this.ensureBucket()

    const input = {
      Bucket: this.bucket,
      Key: objectKey,
      Body: file.buffer,
      ContentType: file.mimetype,
      CacheControl: IMMUTABLE_IMAGE_CACHE_CONTROL,
      ACL: 'public-read' as const
    }

    try {
      await this.s3Client.send(new PutObjectCommand(input))
    } catch (error) {
      if (this.shouldRetryWithoutAcl(error)) {
        await this.s3Client.send(new PutObjectCommand({
          Bucket: input.Bucket,
          Key: input.Key,
          Body: input.Body,
          ContentType: input.ContentType,
          CacheControl: IMMUTABLE_IMAGE_CACHE_CONTROL
        }))
        return
      }

      throw error
    }
  }

  private ensureBucket () {
    if (!this.bucketReady) {
      this.bucketReady = this.createBucketIfMissing()
    }

    return this.bucketReady
  }

  private async createBucketIfMissing () {
    try {
      await this.s3Client.send(new HeadBucketCommand({
        Bucket: this.bucket
      }))
      await this.ensurePublicReadPolicy()
      return
    } catch (error) {
      if (!this.isMissingBucketError(error)) {
        throw new InternalServerErrorException('Failed to verify object storage bucket.')
      }
    }

    try {
      await this.s3Client.send(new CreateBucketCommand({
        Bucket: this.bucket
      }))
      await this.ensurePublicReadPolicy()
    } catch (error) {
      if (!this.isBucketAlreadyOwnedError(error)) {
        throw new InternalServerErrorException('Failed to create object storage bucket.')
      }
      await this.ensurePublicReadPolicy()
    }
  }

  private async ensurePublicReadPolicy () {
    if (process.env.S3_SKIP_BUCKET_POLICY === 'true') {
      return
    }

    try {
      await this.s3Client.send(new PutBucketPolicyCommand({
        Bucket: this.bucket,
        Policy: JSON.stringify({
          Version: '2012-10-17',
          Statement: [
            {
              Effect: 'Allow',
              Principal: '*',
              Action: ['s3:GetObject'],
              Resource: [`arn:aws:s3:::${this.bucket}/*`]
            }
          ]
        })
      }))
    } catch {
      return
    }
  }

  private isMissingBucketError (error: unknown) {
    return error instanceof S3ServiceException &&
      (error.name === 'NotFound' || error.name === 'NoSuchBucket' || error.$metadata.httpStatusCode === 404)
  }

  private isBucketAlreadyOwnedError (error: unknown) {
    return error instanceof S3ServiceException &&
      (error.name === 'BucketAlreadyOwnedByYou' || error.name === 'BucketAlreadyExists')
  }

  private isMissingObjectError (error: unknown) {
    return error instanceof S3ServiceException &&
      (error.name === 'NoSuchKey' || error.name === 'NotFound' || error.$metadata.httpStatusCode === 404)
  }

  private shouldRetryWithoutAcl (error: unknown) {
    return error instanceof S3ServiceException &&
      (error.name === 'AccessControlListNotSupported' || error.name === 'NotImplemented')
  }

  private normalizePublicObjectKey (objectKey: string) {
    const normalized = objectKey
      .split('/')
      .map(part => part.trim())
      .filter(Boolean)
      .join('/')

    if (!normalized || normalized.startsWith('/') || normalized.includes('..')) {
      throw new BadRequestException('Uploaded object key is invalid.')
    }

    if (!normalized.startsWith('households/') && !this.isPublicThemePackObjectKey(normalized)) {
      throw new BadRequestException('Uploaded object key is invalid.')
    }

    return normalized
  }

  /** Allow only immutable theme-pack manifests and PNG assets, not arbitrary bucket keys. */
  private isPublicThemePackObjectKey (objectKey: string) {
    const segments = objectKey.split('/')
    if (
      segments[0] !== 'theme-packs' ||
      !THEME_PACK_THEME_PATTERN.test(segments[1] ?? '') ||
      !THEME_PACK_VERSION_PATTERN.test(segments[2] ?? '')
    ) {
      return false
    }

    if (segments.length === 4) {
      return segments[3] === 'manifest.json'
    }

    return segments.length === 5 &&
      segments[3] === 'icons' &&
      THEME_PACK_ICON_FILE_PATTERN.test(segments[4] ?? '')
  }

  private createObjectKey (
    householdId: string,
    file: UploadedReviewPhoto,
    folder = 'dish-reviews'
  ) {
    const now = new Date()
    const year = now.getFullYear()
    const month = String(now.getMonth() + 1).padStart(2, '0')
    return `households/${householdId}/${folder}/${year}-${month}/${randomUUID()}${this.getFileExtension(file)}`
  }

  private getFileExtension (file: UploadedReviewPhoto) {
    if (file.mimetype === 'image/png') return '.png'
    if (file.mimetype === 'image/webp') return '.webp'
    return '.jpg'
  }

  private getPublicBaseUrl () {
    if (this.publicAssetsBaseUrl) {
      return this.publicAssetsBaseUrl
    }

    if (process.env.S3_ENDPOINT) {
      return `${process.env.S3_ENDPOINT.replace(/\/$/, '')}/${this.bucket}`
    }

    throw new InternalServerErrorException('PUBLIC_ASSETS_BASE_URL is required for object URLs.')
  }
}
