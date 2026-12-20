import type { ModuleCoverageStatus, ResearchContext } from './types.js'

export type ModuleCoverage = { key: string; label: string; description: string; relevant: boolean; status: ModuleCoverageStatus; reason: string }
export type CoverageResult = { supported: boolean; status: 'supported' | 'unsupported' | 'partial'; reason: string; supportedIndustry: string; modules: ModuleCoverage[] }

const researchCountryRules = { worldBank: true }

function isPhysicalModel(model: string): boolean {
  return ['physical_products', 'manufacturing', 'import_distribution', 'export_business'].includes(model)
}

export const moduleDefinitions = [
  ['market_demand', 'Market demand and opportunity', 'Demand signals and opportunity evidence.'],
  ['market_size_growth', 'Market size and industry growth', 'Market size, growth and industry context.'],
  ['competitor_research', 'Competitor research', 'Identifiable competitors and competitive context.'],
  ['customer_insights', 'Consumer and customer insights', 'Customer segments, behavior and needs.'],
  ['trade_statistics', 'Trade statistics', 'Product or service trade activity.'],
  ['import_export', 'Import and export information', 'Import, export and customs information.'],
  ['regulatory_compliance', 'Regulatory and compliance research', 'Regulatory obligations and compliance requirements.'],
  ['market_entry_obligations', 'Business registration and market-entry obligations', 'Market-entry and registration requirements.'],
  ['tax_financial', 'Tax and financial considerations', 'Tax, financial and payment considerations.'],
  ['pricing_profitability', 'Pricing and profitability', 'Pricing, margins and profitability context.'],
  ['logistics_shipping', 'Logistics and shipping', 'Physical logistics, shipping and fulfillment.'],
  ['digital_service_requirements', 'Digital service delivery requirements', 'Digital delivery, data and service requirements.'],
  ['market_entry_recommendations', 'Market-entry recommendations', 'Recommendations based only on saved evidence.'],
] as const

export function getModuleCoverage(context: ResearchContext): ModuleCoverage[] {
  return moduleDefinitions.map(([key, label, description]) => {
    const digital = ['digital_products', 'software_saas', 'professional_services', 'digital_services'].includes(context.businessModel)
    const physical = isPhysicalModel(context.businessModel)
    const relevant = key === 'logistics_shipping' ? physical : key === 'digital_service_requirements' ? digital : true
    let status: ModuleCoverageStatus = 'unavailable'
    let reason = 'No verified integration is available for this module yet.'
    if (!relevant) { status = 'not_relevant'; reason = 'This module does not apply to the selected business model.' }
    else if (key === 'market_size_growth' && researchCountryRules.worldBank) { status = 'partial'; reason = 'World Bank indicators provide general country-level context, not industry-specific market size or growth.' }
    else if (key === 'market_demand') { status = 'partial'; reason = 'Population and GDP context may be available; no product or service demand claim is made.' }
    else if (key === 'regulatory_compliance' || key === 'market_entry_obligations') { status = 'official_guidance_only'; reason = 'Official source candidates are registered, but no live regulatory adapter is integrated.' }
    return { key, label, description, relevant, status, reason }
  })
}

export function getResearchCoverage(originCode: string, destinationCode: string, industry: string, industryCategoryKey = '', businessModel = ''): CoverageResult {
  const modules = getModuleCoverage({ originCode: originCode.trim().toUpperCase(), destinationCode: destinationCode.trim().toUpperCase(), industry, industryCategoryKey, businessModel, specificIndustry: '', productCategory: '', productDescription: '', offeringDescription: '' })
  const supportedIndustry = industryCategoryKey || (industry.trim() ? 'custom_industry' : '')
  const relevantModules = modules.filter((module) => module.relevant)
  const partial = relevantModules.some((module) => module.status === 'integrated' || module.status === 'partial' || module.status === 'official_guidance_only')
  const moduleSummary = modules.filter((module) => module.relevant).map((module) => `${module.label}: ${module.status}`).join('; ')
  const reason = partial ? `Coverage is available for some relevant modules. Unsupported modules are not presented as completed. ${moduleSummary}` : `No verified research coverage is currently available for the selected context. ${moduleSummary}`
  return { supported: Boolean(supportedIndustry), status: partial ? 'partial' : 'unsupported', reason, supportedIndustry, modules }
}

export function isEuMember(_code: string): boolean { return false }
