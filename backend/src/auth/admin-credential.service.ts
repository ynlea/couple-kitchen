import { Buffer } from 'node:buffer'
import { pbkdf2Sync, randomBytes, timingSafeEqual } from 'node:crypto'
import { Injectable } from '@nestjs/common'

const HASH_ALGORITHM = 'pbkdf2_sha256'
const HASH_ITERATIONS = 310000
const SALT_LENGTH_BYTES = 16
const DIGEST_LENGTH_BYTES = 32

@Injectable()
export class AdminCredentialService {
  hashCredential (credential: string): string {
    const salt = randomBytes(SALT_LENGTH_BYTES)
    const digest = this.deriveDigest(credential, salt, HASH_ITERATIONS)

    return [
      HASH_ALGORITHM,
      String(HASH_ITERATIONS),
      salt.toString('base64url'),
      digest.toString('base64url')
    ].join('$')
  }

  verifyCredential (credential: string, storedHash: string | null | undefined): boolean {
    if (!storedHash) {
      return false
    }

    const parts = storedHash.split('$')

    if (parts.length !== 4 || parts[0] !== HASH_ALGORITHM) {
      return false
    }

    const iterations = Number(parts[1])

    if (!Number.isInteger(iterations) || iterations <= 0) {
      return false
    }

    try {
      const salt = Buffer.from(parts[2], 'base64url')
      const expected = Buffer.from(parts[3], 'base64url')
      const received = this.deriveDigest(credential, salt, iterations)

      return expected.length === received.length && timingSafeEqual(received, expected)
    } catch {
      return false
    }
  }

  private deriveDigest (credential: string, salt: Buffer, iterations: number): Buffer {
    return pbkdf2Sync(credential, salt, iterations, DIGEST_LENGTH_BYTES, 'sha256')
  }
}
