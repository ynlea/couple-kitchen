import { BadRequestException } from '@nestjs/common'
import { Buffer } from 'node:buffer'
import { EventEmitter } from 'node:events'
import type { IncomingMessage } from 'node:http'
import { setImmediate } from 'node:timers'
import sharp from 'sharp'
import { CurrentSessionService } from '../src/auth/current-session.service'
import { PrismaService } from '../src/prisma/prisma.service'
import {
  decodeBase64Image,
  fetchRemoteImage,
  isPrivateOrReservedIp,
  ResolvedAddress,
} from '../src/uploads/remote-image-fetcher'
import { UploadsService } from '../src/uploads/uploads.service'

function createMockIncomingMessage(input: {
  statusCode: number
  headers?: Record<string, string>
  chunks?: Buffer[]
}): IncomingMessage {
  const emitter = new EventEmitter() as IncomingMessage & {
    destroy: jest.Mock
    resume: jest.Mock
  }
  emitter.statusCode = input.statusCode
  emitter.headers = input.headers ?? {}
  emitter.destroy = jest.fn()
  emitter.resume = jest.fn()

  if (input.chunks) {
    setImmediate(() => {
      for (const chunk of input.chunks ?? []) {
        if (emitter.destroy.mock.calls.length > 0) return
        emitter.emit('data', chunk)
      }
      if (emitter.destroy.mock.calls.length === 0) {
        emitter.emit('end')
      }
    })
  }

  return emitter
}

async function createSamplePng(): Promise<Buffer> {
  return sharp({
    create: {
      width: 12,
      height: 12,
      channels: 4,
      background: { r: 240, g: 160, b: 140, alpha: 1 },
    },
  })
    .png()
    .toBuffer()
}

describe('remote-image-fetcher & open-platform upload helpers', () => {
  it('detects private, loopback, metadata, CGNAT, and IPv4-mapped private IPs', () => {
    const blocked = [
      '127.0.0.1',
      '10.0.0.1',
      '172.16.5.1',
      '192.168.1.20',
      '169.254.169.254',
      '100.64.0.1',
      '0.0.0.0',
      '224.0.0.1',
      '255.255.255.255',
      '::1',
      '::',
      'fc00::1',
      'fd12:3456::1',
      'fe80::1',
      'ff02::1',
      '::ffff:127.0.0.1',
      '::ffff:169.254.169.254',
      '::ffff:10.0.0.2',
      'not-an-ip',
    ]
    for (const ip of blocked) {
      expect(isPrivateOrReservedIp(ip)).toBe(true)
    }

    const allowed = ['8.8.8.8', '1.1.1.1', '93.184.216.34', '2606:4700:4700::1111']
    for (const ip of allowed) {
      expect(isPrivateOrReservedIp(ip)).toBe(false)
    }
  })

  it('rejects non-http protocols, credentials, localhost, and private DNS resolutions', async () => {
    const request = jest.fn()

    await expect(
      fetchRemoteImage('file:///etc/passwd', { deps: { request } }),
    ).rejects.toBeInstanceOf(BadRequestException)
    await expect(
      fetchRemoteImage('https://user:pass@example.com/a.png', { deps: { request } }),
    ).rejects.toBeInstanceOf(BadRequestException)
    await expect(
      fetchRemoteImage('http://localhost:9000/secret.png', { deps: { request } }),
    ).rejects.toBeInstanceOf(BadRequestException)
    await expect(
      fetchRemoteImage('http://169.254.169.254/latest/meta-data/', {
        deps: { request },
      }),
    ).rejects.toBeInstanceOf(BadRequestException)
    await expect(
      fetchRemoteImage('https://mixed.example.com/dish.png', {
        deps: {
          dnsLookup: async (): Promise<ResolvedAddress[]> => [
            { address: '93.184.216.34', family: 4 },
            { address: '10.0.0.5', family: 4 },
          ],
          request,
        },
      }),
    ).rejects.toBeInstanceOf(BadRequestException)

    expect(request).not.toHaveBeenCalled()
  })

  it('blocks SSRF via redirect to private IP and limits redirect hops', async () => {
    const dnsLookup = jest.fn(async (host: string): Promise<ResolvedAddress[]> => {
      if (host === 'public.example.com') {
        return [{ address: '93.184.216.34', family: 4 }]
      }
      return [{ address: '127.0.0.1', family: 4 }]
    })

    await expect(
      fetchRemoteImage('https://public.example.com/start.png', {
        deps: {
          dnsLookup,
          request: async () =>
            createMockIncomingMessage({
              statusCode: 302,
              headers: { location: 'http://169.254.169.254/meta.png' },
            }),
        },
      }),
    ).rejects.toBeInstanceOf(BadRequestException)

    let hops = 0
    await expect(
      fetchRemoteImage('https://public.example.com/loop.png', {
        deps: {
          dnsLookup: async () => [{ address: '93.184.216.34', family: 4 }],
          request: async () => {
            hops += 1
            return createMockIncomingMessage({
              statusCode: 302,
              headers: { location: `https://public.example.com/hop-${hops}.png` },
            })
          },
        },
      }),
    ).rejects.toBeInstanceOf(BadRequestException)
    expect(hops).toBe(4)
  })

  it('rejects non-image content types and oversized responses', async () => {
    const publicDns = async (): Promise<ResolvedAddress[]> => [
      { address: '93.184.216.34', family: 4 },
    ]

    await expect(
      fetchRemoteImage('https://cdn.example.com/page.html', {
        deps: {
          dnsLookup: publicDns,
          request: async () =>
            createMockIncomingMessage({
              statusCode: 200,
              headers: { 'content-type': 'text/html; charset=utf-8' },
              chunks: [Buffer.from('<html>not an image</html>')],
            }),
        },
      }),
    ).rejects.toBeInstanceOf(BadRequestException)

    await expect(
      fetchRemoteImage('https://cdn.example.com/huge.png', {
        maxBytes: 100,
        deps: {
          dnsLookup: publicDns,
          request: async () =>
            createMockIncomingMessage({
              statusCode: 200,
              headers: { 'content-type': 'image/png' },
              chunks: [Buffer.alloc(60, 1), Buffer.alloc(60, 2)],
            }),
        },
      }),
    ).rejects.toBeInstanceOf(BadRequestException)
  })

  it('downloads public remote image after safe redirect and stores variants into household folder', async () => {
    const png = await createSamplePng()
    let callCount = 0
    const request = jest.fn(async () => {
      callCount += 1
      if (callCount === 1) {
        return createMockIncomingMessage({
          statusCode: 302,
          headers: { location: 'https://img.example.com/dishes/braised-pork.png' },
        })
      }
      return createMockIncomingMessage({
        statusCode: 200,
        headers: { 'content-type': 'image/png', 'content-length': String(png.length) },
        chunks: [png],
      })
    })

    const putObject = jest.fn().mockResolvedValue(undefined)
    const create = jest.fn().mockImplementation(
      (input: { data: { bucket: string; objectKey: string; contentType: string; size: number } }) =>
        Promise.resolve({
          id: 'obj-remote-1',
          ...input.data,
          createdAt: new Date('2026-12-06T00:00:00.000Z'),
        }),
    )

    const service = new UploadsService(
      { uploadedObject: { create } } as unknown as PrismaService,
      {} as CurrentSessionService,
    )
    const overrides = service as unknown as {
      putObject: jest.Mock
      getPublicUrl: (key: string) => string
    }
    overrides.putObject = putObject
    overrides.getPublicUrl = (key: string) => `https://assets.example.com/${key}`

    const uploaded = await service.uploadHouseholdImageFromUrl({
      householdId: 'hh-1',
      ownerUserId: 'user-1',
      purpose: 'recipe_step',
      imageUrl: 'https://cdn.example.com/go/1',
      deps: {
        dnsLookup: async () => [{ address: '93.184.216.34', family: 4 }],
        request,
      },
    })

    expect(uploaded.objectKey).toMatch(/^households\/hh-1\/recipe-steps\/\d{4}-\d{2}\/.+\.png$/)
    expect(uploaded.url).toBe(`https://assets.example.com/${uploaded.objectKey}`)
    // original + thumbnail + display
    expect(putObject).toHaveBeenCalledTimes(3)
    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        householdId: 'hh-1',
        ownerUserId: 'user-1',
        objectKey: uploaded.objectKey,
      }),
    })
  })

  it('decodes raw base64 and Data URL images and rejects invalid/oversized base64', async () => {
    const png = await createSamplePng()
    const dataUrl = `data:image/png;base64,${png.toString('base64')}`

    const decoded = decodeBase64Image({ base64Data: dataUrl, filename: 'step1.png' })
    expect(decoded.buffer.equals(png)).toBe(true)
    expect(decoded.mimetype).toBe('image/png')
    expect(decoded.originalname).toBe('step1.png')

    expect(() => decodeBase64Image({ base64Data: 'not valid base64!!!' })).toThrow(
      BadRequestException,
    )
    expect(() =>
      decodeBase64Image({
        base64Data: Buffer.alloc(128, 7).toString('base64'),
        maxBytes: 64,
      }),
    ).toThrow(BadRequestException)
  })
})
