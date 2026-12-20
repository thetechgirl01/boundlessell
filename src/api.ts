export type User = { id: string; fullName: string; email: string; emailVerified: boolean; createdAt: string; updatedAt: string }
export type IndustryCategory = { key: string; label: string; parent_key?: string | null; description: string; is_active?: number }
export type BusinessModel = { key: string; label: string; description: string; is_active?: number }
export type Business = { id: string; businessName: string; description: string; industry: string; industryCategoryKey: string; specificIndustry: string; businessModel: string; businessType: string; website: string; country: string; location: string; products: string; stage: string; createdAt: string; updatedAt: string }
export type ProjectStatus = 'planning' | 'active' | 'on_hold' | 'completed'
export type Project = { id: string; businessId: string; businessName: string; projectName: string; description: string; originCountryCode: string; destinationCountryCode: string; originCountryName: string; destinationCountryName: string; countryPairIdentity: string; industry: string; industryCategoryKey: string; businessModel: string; productCategory: string; productDescription: string; offeringDescription: string; expansionObjective: string; status: ProjectStatus; createdAt: string; updatedAt: string }
export type ResearchModuleCoverage = { key: string; label: string; description: string; relevant: boolean; status: 'integrated' | 'partial' | 'official_guidance_only' | 'unavailable' | 'not_relevant'; reason: string }
export type ResearchCoverage = { supported: boolean; status: 'supported' | 'partial' | 'unsupported'; reason: string; supportedIndustry: string; modules: ResearchModuleCoverage[] }
export type ResearchFinding = { id: string; category: string; title: string; summary: string; findingType: string; confidenceLabel: string; limitation: string; createdAt: string; evidenceIds: string[] }
export type EvidenceRecord = { id: string; findingId: string; sourceId: string; sourceOrganization: string; sourceTitle: string; sourceUrl: string; sourcePassage: string; dataReference: string; publicationDate: string | null; dataPeriod: string | null; retrievedAt: string; lastVerifiedAt: string | null; countryApplicability: string[]; industryApplicability: string[]; productApplicability: string; evidenceCategory: string; moduleKey: string; confidenceLabel: string; limitations: string; sourceVersion: string }
export type Research = { id: string; projectId: string; status: string; coverageStatus: string; requestedAt: string; startedAt: string | null; completedAt: string | null; limitations: string; errorMessage: string | null; findings: ResearchFinding[]; evidence: EvidenceRecord[] }
export type Source = { id: string; organization: string; title: string; sourceUrl: string; adapterKey: string | null; sourceType: string; integrationStatus: string; supportedCountries: string[]; supportedIndustries: string[]; apiDocumentationUrl: string | null; usageNotes: string; updatedAt: string }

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
    const error = new Error(payload.error ?? `The request failed (HTTP ${response.status}).`) as Error & { status?: number; fields?: Record<string, string>; path?: string }
    error.status = response.status; error.fields = payload.fields
    error.path = path
    throw error
  }
  return payload
}

export function formatDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value))
}

export async function listProjects(): Promise<{ projects: Project[]; activeProjectId: string | null }> {
  return api('/api/projects')
}

export async function getSources(): Promise<{ sources: Source[] }> {
  return api('/api/sources')
}

export async function getIndustryCategories(): Promise<{ categories: IndustryCategory[] }> {
  return api('/api/industry-categories')
}

export async function getBusinessModels(): Promise<{ models: BusinessModel[] }> {
  return api('/api/business-models')
}

export async function getProjectResearch(projectId: string): Promise<{ coverage: ResearchCoverage; history: Research[] }> {
  return api(`/api/projects/${projectId}/research`)
}

export async function runProjectResearch(projectId: string): Promise<{ research: Research; coverage: ResearchCoverage }> {
  return api(`/api/projects/${projectId}/research`, { method: 'POST' })
}
