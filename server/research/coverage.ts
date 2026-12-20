export type CoverageResult = { supported: boolean; status: 'supported' | 'unsupported' | 'partial'; reason: string; supportedIndustry: string }

const EU_MEMBER_CODES = new Set(['AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE'])
const SUPPORTED_ORIGINS = new Set(['NG', 'CA'])
const SUPPORTED_DESTINATIONS = new Set(['NG', 'CA', 'GB', ...EU_MEMBER_CODES])

export function getResearchCoverage(originCode: string, destinationCode: string, industry: string): CoverageResult {
  const origin = originCode.trim().toUpperCase(); const destination = destinationCode.trim().toUpperCase(); const normalizedIndustry = industry.trim().toLowerCase()
  const supportedIndustry = normalizedIndustry.includes('cosmetic') || normalizedIndustry.includes('skincare') ? 'cosmetics_and_skincare' : ''
  if (!supportedIndustry) return { supported: false, status: 'unsupported', reason: 'This research foundation currently supports cosmetics and skincare only.', supportedIndustry: '' }
  if (!SUPPORTED_ORIGINS.has(origin) || !SUPPORTED_DESTINATIONS.has(destination)) return { supported: false, status: 'unsupported', reason: 'This country combination is outside the initial supported coverage. Supported origins are Nigeria and Canada; supported destinations include Canada, the United Kingdom and EU member countries.', supportedIndustry }
  return { supported: true, status: 'partial', reason: 'Country and industry coverage is supported. This milestone provides World Bank economic indicators; product-specific trade, demand and competitor data are not integrated yet.', supportedIndustry }
}

export function isEuMember(code: string): boolean { return EU_MEMBER_CODES.has(code.trim().toUpperCase()) }
