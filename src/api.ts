export type User = { id: string; fullName: string; email: string; emailVerified: boolean; createdAt: string; updatedAt: string }
export type Business = { id: string; businessName: string; description: string; industry: string; businessType: string; website: string; country: string; location: string; products: string; stage: string; createdAt: string; updatedAt: string }

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(path, { ...options, headers: { 'Content-Type': 'application/json', ...(options.headers ?? {}) }, credentials: 'include' })
  const payload = await response.json().catch(() => ({})) as T & { error?: string; fields?: Record<string, string> }
  if (!response.ok) {
    const error = new Error(payload.error ?? 'Something went wrong.') as Error & { status?: number; fields?: Record<string, string> }
    error.status = response.status; error.fields = payload.fields
    throw error
  }
  return payload
}

export function formatDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value))
}
