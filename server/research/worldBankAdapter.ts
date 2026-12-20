import { type AdapterResult, type ResearchContext, type SourceAdapter } from './types.js'

const INDICATORS = [
  { code: 'SP.POP.TOTL', label: 'Population, total', category: 'market_overview' },
  { code: 'NY.GDP.MKTP.CD', label: 'GDP (current US$)', category: 'market_overview' },
  { code: 'NY.GDP.MKTP.KD.ZG', label: 'GDP growth (annual %)', category: 'industry_context' },
] as const
const cache = new Map<string, { expiresAt: number; payload: unknown; retrievedAt: string }>()
const CACHE_MS = 15 * 60 * 1000
const TIMEOUT_MS = 8000

type WorldBankRow = { indicator?: { id?: string; value?: string }; country?: { id?: string; value?: string }; countryiso3code?: string; date?: string; value?: number | null; unit?: string; obs_status?: string }

function endpoint(countryCode: string, indicatorCode: string): string {
  return `https://api.worldbank.org/v2/country/${encodeURIComponent(countryCode)}/indicator/${encodeURIComponent(indicatorCode)}?format=json&per_page=5`
}

async function fetchIndicator(countryCode: string, indicatorCode: string): Promise<{ rows: WorldBankRow[]; url: string; retrievedAt: string }> {
  const url = endpoint(countryCode, indicatorCode); const cached = cache.get(url)
  if (cached && cached.expiresAt > Date.now()) return { rows: cached.payload as WorldBankRow[], url, retrievedAt: cached.retrievedAt }
  let lastError: unknown
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const controller = new AbortController(); const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS)
    try {
      const response = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } })
      if (!response.ok) throw new Error(`World Bank returned HTTP ${response.status}`)
      const payload = await response.json() as unknown
      if (!Array.isArray(payload) || !Array.isArray(payload[1])) throw new Error('World Bank returned an unexpected response.')
      const retrievedAt = new Date().toISOString(); const rows = payload[1] as WorldBankRow[]
      cache.set(url, { expiresAt: Date.now() + CACHE_MS, payload: rows, retrievedAt })
      return { rows, url, retrievedAt }
    } catch (error) { lastError = error } finally { clearTimeout(timeout) }
  }
  throw lastError instanceof Error ? lastError : new Error('World Bank retrieval failed.')
}

function countryName(rows: WorldBankRow[], fallback: string): string { return rows[0]?.country?.value ?? fallback }

export const worldBankAdapter: SourceAdapter = {
  key: 'world_bank_indicators',
  sourceId: 'world_bank_wdi',
  async retrieve(context: ResearchContext): Promise<AdapterResult> {
    const started = Date.now(); const findings: AdapterResult['findings'] = []; const countries = [context.originCode, context.destinationCode]
    try {
      for (const countryCode of countries) {
        for (const indicator of INDICATORS) {
          const result = await fetchIndicator(countryCode, indicator.code)
          const row = result.rows.find((candidate) => candidate.value !== null && candidate.value !== undefined)
          if (!row || row.value === undefined || row.value === null) continue
          const name = countryName(result.rows, countryCode); const value = new Intl.NumberFormat('en-US', { maximumFractionDigits: indicator.code === 'NY.GDP.MKTP.KD.ZG' ? 2 : 0 }).format(row.value)
          const unit = indicator.code === 'NY.GDP.MKTP.KD.ZG' ? '%' : indicator.code === 'NY.GDP.MKTP.CD' ? 'US$' : 'people'
          const evidence = { sourceId: 'world_bank_wdi', sourceUrl: result.url, sourcePassage: `${indicator.label} for ${name} in ${row.date ?? 'the reported period'}: ${value} ${unit}.`, dataReference: `${indicator.code}:${countryCode}:${row.date ?? 'unknown'}`, dataPeriod: row.date, countryApplicability: [countryCode], industryApplicability: ['all_industries'], evidenceCategory: indicator.category, confidenceLabel: 'strong_supporting_evidence' as const, limitations: 'This is a country-level World Bank indicator. It does not establish product or service demand, market size, trade activity, competitor share or regulatory obligations.', sourceVersion: row.date, claimTitle: `${indicator.label}: ${name}`, claimSummary: `${value} ${unit} in ${row.date ?? 'the reported period'}.` }
          findings.push({ moduleKey: 'market_size_growth', category: indicator.category, title: `${indicator.label}: ${name}`, summary: evidence.claimSummary, findingType: 'verified', confidenceLabel: evidence.confidenceLabel, limitation: evidence.limitations, evidence: [evidence] })
        }
      }
      return { moduleKey: 'market_size_growth', status: 'success', findings, retrievalUrl: 'https://api.worldbank.org/v2/', httpStatus: 200, durationMs: Date.now() - started }
    } catch (error) {
      return { moduleKey: 'market_size_growth', status: error instanceof Error && error.name === 'AbortError' ? 'timeout' : 'failed', findings, errorMessage: error instanceof Error ? error.message : 'World Bank retrieval failed.', retrievalUrl: 'https://api.worldbank.org/v2/', durationMs: Date.now() - started }
    }
  },
}
