import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'
import { api } from './api'

const originalFetch = globalThis.fetch

afterEach(() => { globalThis.fetch = originalFetch })

describe('API client error handling', () => {
  it('does not mask a non-JSON proxy response as a generic error', async () => {
    globalThis.fetch = async () => new Response('<!doctype html><html>Vite fallback</html>', { status: 404, headers: { 'content-type': 'text/html' } })
    await assert.rejects(() => api('/api/auth/register', { method: 'POST', body: '{}' }), /invalid response \(HTTP 404\)/)
  })

  it('reports when the local API cannot be reached', async () => {
    globalThis.fetch = async () => { throw new TypeError('fetch failed') }
    await assert.rejects(() => api('/api/auth/register', { method: 'POST', body: '{}' }), /API is not reachable.*npm run dev:full/)
  })
})
