import { Injectable, InternalServerErrorException, NotFoundException } from '@nestjs/common'
import { CreateBucketCommand, DeleteObjectCommand, GetObjectCommand, HeadBucketCommand, PutObjectCommand, S3Client, S3ServiceException } from '@aws-sdk/client-s3'
import { Buffer } from 'node:buffer'

const DEFAULT_BUCKET = 'couple-meal-exports'

@Injectable()
export class MemoryExportStorageService {
  private readonly bucket = process.env.S3_EXPORT_BUCKET ?? DEFAULT_BUCKET
  private readonly client = new S3Client({
    region: process.env.S3_REGION ?? 'us-east-1', endpoint: process.env.S3_ENDPOINT,
    forcePathStyle: Boolean(process.env.S3_ENDPOINT),
    credentials: process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY
      ? { accessKeyId: process.env.S3_ACCESS_KEY_ID, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY }
      : undefined
  })
  private ready?: Promise<void>
  getBucketName () { return this.bucket }
  async putPdf (objectKey: string, buffer: Buffer) { await this.ensureBucket(); await this.client.send(new PutObjectCommand({ Bucket: this.bucket, Key: objectKey, Body: buffer, ContentType: 'application/pdf', CacheControl: 'private, no-store' })) }
  async getPdf (objectKey: string) {
    try {
      const value = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: objectKey }))
      if (!value.Body || typeof value.Body.transformToByteArray !== 'function') throw new InternalServerErrorException('Export body is unavailable.')
      return Buffer.from(await value.Body.transformToByteArray())
    } catch (error) { if (this.isMissing(error)) throw new NotFoundException('Export file not found.'); throw error }
  }
  async remove (objectKey: string) { await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: objectKey })) }
  private ensureBucket () { this.ready ??= this.createBucketIfMissing(); return this.ready }
  private async createBucketIfMissing () {
    try { await this.client.send(new HeadBucketCommand({ Bucket: this.bucket })) } catch (error) {
      if (!this.isMissing(error)) throw new InternalServerErrorException('Failed to verify export bucket.')
      try { await this.client.send(new CreateBucketCommand({ Bucket: this.bucket })) } catch (createError) {
        if (!(createError instanceof S3ServiceException) || !['BucketAlreadyOwnedByYou', 'BucketAlreadyExists'].includes(createError.name)) throw new InternalServerErrorException('Failed to create export bucket.')
      }
    }
  }
  private isMissing (error: unknown) { return error instanceof S3ServiceException && (['NotFound', 'NoSuchBucket', 'NoSuchKey'].includes(error.name) || error.$metadata.httpStatusCode === 404) }
}
