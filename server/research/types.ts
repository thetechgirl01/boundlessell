export type AdapterStatus = 'success' | 'failed' | 'timeout' | 'invalid_response'
export type EvidenceConfidence = 'strong_supporting_evidence' | 'limited_supporting_evidence' | 'conflicting_evidence' | 'unverified'

export type SourceAdapter = {
  key: string
  sourceId: string
  retrieve: (context: ResearchContext) => Promise<AdapterResult>
}

export type ModuleCoverageStatus = 'integrated' | 'partial' | 'official_guidance_only' | 'unavailable' | 'not_relevant'

export type ResearchModule = {
  key: string
  label: string
  description: string
  relevance: (context: ResearchContext) => boolean
  coverage: (context: ResearchContext) => ModuleCoverageStatus
  run?: (context: ResearchContext) => Promise<AdapterResult>
}

export type ResearchContext = {
  originCode: string
  destinationCode: string
  industry: string
  industryCategoryKey: string
  businessModel: string
  specificIndustry: string
  productCategory: string
  productDescription: string
  offeringDescription: string
}

export type AdapterEvidence = {
  sourceId: string
  sourceUrl?: string
  sourcePassage: string
  dataReference: string
  dataPeriod?: string
  countryApplicability: string[]
  industryApplicability: string[]
  evidenceCategory: string
  confidenceLabel: EvidenceConfidence
  limitations: string
  sourceVersion?: string
  claimTitle: string
  claimSummary: string
}

export type AdapterFinding = {
  moduleKey?: string
  category: string
  title: string
  summary: string
  findingType: 'verified' | 'estimate' | 'recommendation' | 'missing_information' | 'conflicting_evidence' | 'unverified'
  confidenceLabel: EvidenceConfidence
  limitation: string
  evidence: AdapterEvidence[]
}

export type AdapterResult = {
  moduleKey?: string
  status: AdapterStatus
  findings: AdapterFinding[]
  errorMessage?: string
  retrievalUrl: string
  httpStatus?: number
  durationMs: number
}
