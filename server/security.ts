import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

const KEY_LENGTH = 64

export function createOpaqueToken(): string {
  return randomBytes(32).toString('base64url')
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex')
  const derivedKey = scryptSync(password, salt, KEY_LENGTH, { N: 16384, r: 8, p: 1 })
  return `scrypt$${salt}$${derivedKey.toString('hex')}`
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [algorithm, salt, encodedKey] = storedHash.split('$')
  if (algorithm !== 'scrypt' || !salt || !encodedKey) return false
  try {
    const expected = Buffer.from(encodedKey, 'hex')
    const actual = scryptSync(password, salt, KEY_LENGTH, { N: 16384, r: 8, p: 1 })
    return expected.length === actual.length && timingSafeEqual(expected, actual)
  } catch {
    return false
  }
}

export function nowIso(): string {
  return new Date().toISOString()
}

export function futureIso(minutes: number): string {
  return new Date(Date.now() + minutes * 60 * 1000).toISOString()
}

export function isFuture(value: string): boolean {
  return Date.parse(value) > Date.now()
}
