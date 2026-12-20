import { randomUUID } from 'node:crypto'
import type { Db } from '../db.js'
import { nowIso } from '../security.js'
import { getResearchCoverage } from './coverage.js'
import { worldBankAdapter } from './worldBankAdapter.js'
import type { AdapterFinding, ResearchContext } from './types.js'

const adapters = [worldBankAdapter]

export function runResearch(database: Db, input: { ownerId: string; project: Record<string, string> }) {
  const runId = randomUUID(); const requestedAt = nowIso(); const coverage = getResearchCoverage(input.project.origin_country_code, input.project.destination_country_code, input.project.industry)
  database.prepare('INSERT INTO research_runs (id, owner_id, project_id, status, coverage_status, requested_at, started_at, limitations) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(runId, input.ownerId, input.project.id, 'running', coverage.status, requestedAt, requestedAt, coverage.reason)
  if (!coverage.supported) {
    const completedAt = nowIso()
    database.prepare('UPDATE research_runs SET status = ?, completed_at = ?, limitations = ? WHERE id = ?').run('failed', completedAt, coverage.reason, runId)
    return { runId, status: 'failed', coverage, findings: [], evidence: [], limitations: coverage.reason }
  }
  const context: ResearchContext = { originCode: input.project.origin_country_code, destinationCode: input.project.destination_country_code, industry: input.project.industry, productCategory: input.project.product_category, productDescription: input.project.product_description }
  const findings: AdapterFinding[] = []
  const retrievals: Array<{ sourceId: string; url: string; status: string; httpStatus?: number; retrievedAt: string; durationMs: number; error?: string }> = []
  return executeAdapter(database, input, runId, coverage, context, findings, retrievals)
}

async function executeAdapter(database: Db, input: { ownerId: string; project: Record<string, string> }, runId: string, coverage: ReturnType<typeof getResearchCoverage>, context: ResearchContext, findings: AdapterFinding[], retrievals: Array<{ sourceId: string; url: string; status: string; httpStatus?: number; retrievedAt: string; durationMs: number; error?: string }>) {
  for (const adapter of adapters) {
    const result = await adapter.retrieve(context)
    findings.push(...result.findings)
    retrievals.push({ sourceId: adapter.sourceId, url: result.retrievalUrl, status: result.status, httpStatus: result.httpStatus, retrievedAt: nowIso(), durationMs: result.durationMs, error: result.errorMessage })
  }
  const missingFindings: AdapterFinding[] = [
    { category: 'trade_activity', title: 'Product-specific trade activity', summary: 'Unavailable in this research run. A compliant product-level trade adapter has not been integrated yet.', findingType: 'missing_information', confidenceLabel: 'unverified', limitation: 'No product classification or trade dataset was queried, so no import, export or tariff claim is made.', evidence: [] },
    { category: 'market_demand', title: 'Cosmetics demand indicators', summary: 'Unavailable in this research run. Country-level economic indicators should not be treated as cosmetics demand.', findingType: 'missing_information', confidenceLabel: 'unverified', limitation: 'No product-specific demand dataset was integrated.', evidence: [] },
    { category: 'industry_trends', title: 'Industry trends', summary: 'Unavailable in this research run because no permitted industry-trend source is integrated.', findingType: 'missing_information', confidenceLabel: 'unverified', limitation: 'No trend claim is made without a retrieved source.', evidence: [] },
    { category: 'competitive_landscape', title: 'Competitive landscape', summary: 'Unavailable in this research run because no identifiable competitor source was retrieved.', findingType: 'missing_information', confidenceLabel: 'unverified', limitation: 'No competitor list or market-share claim is made.', evidence: [] },
  ]
  findings.push(...missingFindings)
  const evidenceRows: Array<{ id: string; findingId: string; evidence: AdapterFinding['evidence'][number] }> = []
  const findingRows: Array<{ id: string; finding: AdapterFinding }> = findings.map((finding) => ({ id: randomUUID(), finding }))
  const completedAt = nowIso(); const hasSuccess = retrievals.some((retrieval) => retrieval.status === 'success'); const runStatus = hasSuccess ? 'partial' : 'failed'
  const persist = database.transaction(() => {
    for (const retrieval of retrievals) database.prepare('INSERT INTO source_retrieval_logs (id, owner_id, project_id, research_run_id, source_id, retrieval_url, status, http_status, retrieved_at, duration_ms, error_message) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(randomUUID(), input.ownerId, input.project.id, runId, retrieval.sourceId, retrieval.url, retrieval.status, retrieval.httpStatus ?? null, retrieval.retrievedAt, retrieval.durationMs, retrieval.error ?? null)
    for (const row of findingRows) {
      database.prepare('INSERT INTO research_findings (id, owner_id, project_id, research_run_id, category, title, summary, finding_type, confidence_label, limitation, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(row.id, input.ownerId, input.project.id, runId, row.finding.category, row.finding.title, row.finding.summary, row.finding.findingType, row.finding.confidenceLabel, row.finding.limitation, completedAt)
      for (const evidence of row.finding.evidence) {
        const evidenceId = randomUUID(); evidenceRows.push({ id: evidenceId, findingId: row.id, evidence })
        const source = database.prepare('SELECT organization, title, source_url FROM source_registry WHERE id = ?').get(evidence.sourceId) as { organization: string; title: string; source_url: string }
        database.prepare('INSERT INTO evidence_records (id, owner_id, project_id, research_run_id, source_id, source_organization, source_title, source_url, source_passage, data_reference, publication_date, data_period, retrieved_at, last_verified_at, country_applicability, industry_applicability, product_applicability, evidence_category, confidence_label, limitations, source_version) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(evidenceId, input.ownerId, input.project.id, runId, evidence.sourceId, source.organization, source.title, source.source_url, evidence.sourcePassage, evidence.dataReference, null, evidence.dataPeriod ?? null, completedAt, null, JSON.stringify(evidence.countryApplicability), JSON.stringify(evidence.industryApplicability), context.productDescription, evidence.evidenceCategory, evidence.confidenceLabel, evidence.limitations, evidence.sourceVersion ?? '')
        database.prepare('INSERT INTO finding_evidence (finding_id, evidence_id) VALUES (?, ?)').run(row.id, evidenceId)
      }
    }
    database.prepare('UPDATE research_runs SET status = ?, completed_at = ?, limitations = ? WHERE id = ?').run(runStatus, completedAt, coverage.reason, runId)
  })
  persist()
  return { runId, status: runStatus, coverage, findings: findingRows, evidence: evidenceRows, limitations: coverage.reason }
}
