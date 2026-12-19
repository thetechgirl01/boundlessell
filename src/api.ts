export type User = { id: string; fullName: string; email: string; emailVerified: boolean; createdAt: string; updatedAt: string }
export type Business = { id: string; businessName: string; description: string; industry: string; businessType: string; website: string; country: string; location: string; products: string; stage: string; createdAt: string; updatedAt: string }

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, { ...options, headers: { 'Content-Type': 'application/json', ...(options.headers ?? {}) }, credentials: 'include' })
  } catch {
    throw new Error('The Borderless Sell API is not reachable. Start it with npm run dev:full and try again.')
  }
  const responseText = await response.text()
  let payload: T & { error?: string; fields?: Record<string, string> }
  try {
    payload = (responseText ? JSON.parse(responseText) : {}) as T & { error?: string; fields?: Record<string, string> }
  } catch {
    throw new Error(`The API returned an invalid response (HTTP ${response.status}). Restart the local app with npm run dev:full.`)
  }
  if (!response.ok) {
    const error = new Error(payload.error ?? `The request failed (HTTP ${response.status}).`) as Error & { status?: number; fields?: Record<string, string> }
    error.status = response.status; error.fields = payload.fields
    throw error
  }
  return payload
}

export function formatDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value))
}
