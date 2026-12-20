import express, { type NextFunction, type Request, type Response } from 'express'
import { randomUUID } from 'node:crypto'
import type { Db } from './db.js'
import { createOpaqueToken, futureIso, hashPassword, hashToken, isFuture, nowIso, verifyPassword } from './security.js'
import { normalizeBusiness, normalizeProject, stringValue, validateBusiness, validateProfile, validateProject, validateRegistration } from './validation.js'
import { countryPairIdentity, getCountry, isCountryCode } from '../shared/countries.js'
import { getResearchCoverage } from './research/coverage.js'
import { runResearch } from './research/engine.js'

type UserRow = { id: string; full_name: string; email: string; email_verified: number; created_at: string; updated_at: string }
type AppOptions = { database: Db; isProduction?: boolean }
type AuthRequest = Request & { user?: UserRow }

const SESSION_COOKIE = 'borderless_session'
const SESSION_MINUTES = 60 * 24 * 14

function publicUser(user: UserRow) {
  return { id: user.id, fullName: user.full_name, email: user.email, emailVerified: Boolean(user.email_verified), createdAt: user.created_at, updatedAt: user.updated_at }
}

function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.cookie
  if (!header) return undefined
  const part = header.split(';').map((value) => value.trim()).find((value) => value.startsWith(`${name}=`))
  return part ? decodeURIComponent(part.slice(name.length + 1)) : undefined
}

function setSessionCookie(response: Response, token: string, isProduction: boolean): void {
  response.cookie(SESSION_COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: isProduction, maxAge: SESSION_MINUTES * 60 * 1000, path: '/' })
}

function clearSessionCookie(response: Response, isProduction: boolean): void {
  response.clearCookie(SESSION_COOKIE, { httpOnly: true, sameSite: 'lax', secure: isProduction, path: '/' })
}

function issueSession(database: Db, userId: string): string {
  const rawToken = createOpaqueToken()
  const now = nowIso()
  database.prepare('INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)').run(hashToken(rawToken), userId, futureIso(SESSION_MINUTES), now)
  return rawToken
}

function getUserFromRequest(request: Request, database: Db): UserRow | undefined {
  const rawToken = readCookie(request, SESSION_COOKIE)
  if (!rawToken) return undefined
  const session = database.prepare('SELECT user_id, expires_at FROM sessions WHERE token_hash = ?').get(hashToken(rawToken)) as { user_id: string; expires_at: string } | undefined
  if (!session) return undefined
  if (!isFuture(session.expires_at)) {
    database.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(rawToken))
    return undefined
  }
  return database.prepare('SELECT id, full_name, email, email_verified, created_at, updated_at FROM users WHERE id = ?').get(session.user_id) as UserRow | undefined
}

function requireAuth(database: Db) {
  return (request: AuthRequest, response: Response, next: NextFunction) => {
    const user = getUserFromRequest(request, database)
    if (!user) return response.status(401).json({ error: 'You need to sign in to continue.' })
    request.user = user
    return next()
  }
}

function getBusiness(database: Db, userId: string, businessId: string) {
  return database.prepare('SELECT id, business_name, description, industry, industry_category_key, specific_industry, business_model, business_type, website, country, location, products, stage, created_at, updated_at FROM businesses WHERE id = ? AND owner_id = ?').get(businessId, userId) as Record<string, string> | undefined
}

function publicBusiness(business: Record<string, string>) {
  return { id: business.id, businessName: business.business_name, description: business.description, industry: business.industry, industryCategoryKey: business.industry_category_key || '', specificIndustry: business.specific_industry || '', businessModel: business.business_model || '', businessType: business.business_type, website: business.website, country: business.country, location: business.location, products: business.products, stage: business.stage, createdAt: business.created_at, updatedAt: business.updated_at }
}

function publicProject(project: Record<string, string>) {
  return {
    id: project.id, businessId: project.business_id, businessName: project.business_name, projectName: project.project_name,
    description: project.description, originCountryCode: project.origin_country_code, destinationCountryCode: project.destination_country_code,
    originCountryName: getCountry(project.origin_country_code)?.name ?? project.origin_country_code,
    destinationCountryName: getCountry(project.destination_country_code)?.name ?? project.destination_country_code,
    countryPairIdentity: project.country_pair_identity, industry: project.industry, industryCategoryKey: project.industry_category_key || '', businessModel: project.business_model || '', productCategory: project.product_category,
    productDescription: project.product_description, offeringDescription: project.offering_description || project.product_description, expansionObjective: project.expansion_objective, status: project.status,
    createdAt: project.created_at, updatedAt: project.updated_at,
  }
}

const projectSelect = 'SELECT p.id, p.owner_id, p.business_id, b.business_name, p.project_name, p.description, p.origin_country_code, p.destination_country_code, p.country_pair_identity, p.industry, p.industry_category_key, p.business_model, p.product_category, p.product_description, p.offering_description, p.expansion_objective, p.status, p.created_at, p.updated_at FROM projects p JOIN businesses b ON b.id = p.business_id'

function getProject(database: Db, userId: string, projectId: string) {
  return database.prepare(`${projectSelect} WHERE p.id = ? AND p.owner_id = ?`).get(projectId, userId) as Record<string, string> | undefined
}

function publicSource(source: Record<string, string>) {
  return { id: source.id, organization: source.organization, title: source.title, sourceUrl: source.source_url, adapterKey: source.adapter_key, sourceType: source.source_type, integrationStatus: source.integration_status, supportedCountries: JSON.parse(source.supported_countries || '[]'), supportedIndustries: JSON.parse(source.supported_industries || '[]'), apiDocumentationUrl: source.api_documentation_url, usageNotes: source.usage_notes, updatedAt: source.updated_at }
}

function publicResearch(database: Db, run: Record<string, string>) {
  const findings = database.prepare('SELECT id, category, title, summary, finding_type, confidence_label, limitation, created_at FROM research_findings WHERE research_run_id = ? ORDER BY created_at ASC').all(run.id) as Record<string, string>[]
  const evidence = database.prepare('SELECT e.id, e.source_id, e.source_organization, e.source_title, e.source_url, e.source_passage, e.data_reference, e.publication_date, e.data_period, e.retrieved_at, e.last_verified_at, e.country_applicability, e.industry_applicability, e.product_applicability, e.evidence_category, e.module_key, e.confidence_label, e.limitations, e.source_version, fe.finding_id FROM evidence_records e JOIN finding_evidence fe ON fe.evidence_id = e.id WHERE e.research_run_id = ? ORDER BY e.retrieved_at ASC').all(run.id) as Record<string, string>[]
  return { id: run.id, projectId: run.project_id, status: run.status, coverageStatus: run.coverage_status, requestedAt: run.requested_at, startedAt: run.started_at, completedAt: run.completed_at, limitations: run.limitations, errorMessage: run.error_message, findings: findings.map((finding) => ({ id: finding.id, category: finding.category, title: finding.title, summary: finding.summary, findingType: finding.finding_type, confidenceLabel: finding.confidence_label, limitation: finding.limitation, createdAt: finding.created_at, evidenceIds: evidence.filter((item) => item.finding_id === finding.id).map((item) => item.id) })), evidence: evidence.map((item) => ({ id: item.id, findingId: item.finding_id, sourceId: item.source_id, sourceOrganization: item.source_organization, sourceTitle: item.source_title, sourceUrl: item.source_url, sourcePassage: item.source_passage, dataReference: item.data_reference, publicationDate: item.publication_date, dataPeriod: item.data_period, retrievedAt: item.retrieved_at, lastVerifiedAt: item.last_verified_at, countryApplicability: JSON.parse(item.country_applicability || '[]'), industryApplicability: JSON.parse(item.industry_applicability || '[]'), productApplicability: item.product_applicability, evidenceCategory: item.evidence_category, moduleKey: item.module_key, confidenceLabel: item.confidence_label, limitations: item.limitations, sourceVersion: item.source_version })) }
}

function errorResponse(response: Response, status: number, message: string, fields?: Record<string, string>) {
  return response.status(status).json({ error: message, ...(fields ? { fields } : {}) })
}

function validateClassification(database: Db, input: Record<string, unknown>, fields: Record<string, string>): void {
  const category = stringValue(input.industryCategoryKey)
  const model = stringValue(input.businessModel)
  if (category && !database.prepare('SELECT key FROM industry_categories WHERE key = ? AND is_active = 1').get(category)) fields.industryCategoryKey = 'Select a valid industry category.'
  if (model && !database.prepare('SELECT key FROM business_models WHERE key = ? AND is_active = 1').get(model)) fields.businessModel = 'Select a valid business model.'
}

export function createApp({ database, isProduction = false }: AppOptions) {
  const app = express()
  const authAttempts = new Map<string, { count: number; resetAt: number }>()
  const researchAttempts = new Map<string, { count: number; resetAt: number }>()
  const authRateLimit = (request: Request, response: Response, next: NextFunction) => {
    const key = request.ip || 'local'
    const now = Date.now()
    const current = authAttempts.get(key)
    if (!current || current.resetAt <= now) authAttempts.set(key, { count: 1, resetAt: now + 15 * 60 * 1000 })
    else current.count += 1
    const updated = authAttempts.get(key)!
    if (updated.count > 30) return response.status(429).json({ error: 'Too many authentication attempts. Try again later.' })
    return next()
  }
  app.disable('x-powered-by')
  app.use(express.json({ limit: '100kb' }))
  app.use((_request, response, next) => { response.setHeader('X-Content-Type-Options', 'nosniff'); response.setHeader('X-Frame-Options', 'DENY'); response.setHeader('Referrer-Policy', 'same-origin'); next() })

  const auth = requireAuth(database)

  app.get('/api/health', (_request, response) => response.json({ ok: true }))

  app.get('/api/industry-categories', auth, (_request: AuthRequest, response) => {
    const categories = database.prepare('SELECT key, label, parent_key, description, is_active FROM industry_categories WHERE is_active = 1 ORDER BY label ASC').all()
    return response.json({ categories })
  })

  app.get('/api/business-models', auth, (_request: AuthRequest, response) => {
    const models = database.prepare('SELECT key, label, description, is_active FROM business_models WHERE is_active = 1 ORDER BY label ASC').all()
    return response.json({ models })
  })

  app.post('/api/auth/register', authRateLimit, (request, response) => {
    const input = request.body && typeof request.body === 'object' ? request.body as Record<string, unknown> : {}
    const fields = validateRegistration(input)
    if (Object.keys(fields).length) return errorResponse(response, 400, 'Check the highlighted fields.', fields)
    const email = stringValue(input.email).toLowerCase()
    const existing = database.prepare('SELECT id FROM users WHERE email = ?').get(email)
    if (existing) return errorResponse(response, 409, 'An account with that email already exists.')
    const userId = randomUUID()
    const now = nowIso()
    const verificationToken = createOpaqueToken()
    try {
      database.transaction(() => {
        database.prepare('INSERT INTO users (id, full_name, email, password_hash, email_verified, created_at, updated_at) VALUES (?, ?, ?, ?, 0, ?, ?)').run(userId, stringValue(input.fullName), email, hashPassword(String(input.password)), now, now)
        database.prepare('INSERT INTO email_verification_tokens (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)').run(hashToken(verificationToken), userId, futureIso(60), now)
      })()
    } catch (error) {
      if (error instanceof Error && error.message.includes('UNIQUE')) return errorResponse(response, 409, 'An account with that email already exists.')
      console.error('[auth.register] database operation failed:', error instanceof Error ? error.message : 'unknown error')
      return errorResponse(response, 500, 'We could not create your account. Check the local API logs and try again.')
    }
    const payload: Record<string, unknown> = { message: 'Account created. Verify your email before signing in.', verificationRequired: true }
    if (!isProduction) payload.developmentVerificationUrl = `/api/auth/verify-email?token=${encodeURIComponent(verificationToken)}`
    return response.status(201).json(payload)
  })

  app.get('/api/auth/verify-email', (request, response) => {
    const token = stringValue(request.query.token)
    if (!token) return errorResponse(response, 400, 'The verification link is invalid.')
    const row = database.prepare('SELECT user_id, expires_at FROM email_verification_tokens WHERE token_hash = ?').get(hashToken(token)) as { user_id: string; expires_at: string } | undefined
    if (!row || !isFuture(row.expires_at)) return errorResponse(response, 400, 'This verification link is invalid or expired.')
    const now = nowIso()
    database.transaction(() => {
      database.prepare('UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?').run(now, row.user_id)
      database.prepare('DELETE FROM email_verification_tokens WHERE token_hash = ?').run(hashToken(token))
    })()
    return response.json({ message: 'Email verified. You can now sign in.' })
  })

  app.post('/api/auth/login', authRateLimit, (request, response) => {
    const email = stringValue(request.body?.email).toLowerCase()
    const password = typeof request.body?.password === 'string' ? request.body.password : ''
    const userWithPassword = database.prepare('SELECT id, full_name, email, password_hash, email_verified, created_at, updated_at FROM users WHERE email = ?').get(email) as (UserRow & { password_hash: string }) | undefined
    if (!userWithPassword || !verifyPassword(password, userWithPassword.password_hash)) return errorResponse(response, 401, 'Email or password is incorrect.')
    if (!userWithPassword.email_verified) return errorResponse(response, 403, 'Verify your email before signing in.')
    const token = issueSession(database, userWithPassword.id)
    setSessionCookie(response, token, isProduction)
    return response.json({ user: publicUser(userWithPassword) })
  })

  app.post('/api/auth/logout', (request, response) => {
    const token = readCookie(request, SESSION_COOKIE)
    if (token) database.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token))
    clearSessionCookie(response, isProduction)
    return response.json({ message: 'Signed out.' })
  })

  app.get('/api/auth/me', auth, (request: AuthRequest, response) => response.json({ user: publicUser(request.user!) }))

  app.post('/api/auth/password-recovery/request', authRateLimit, (request, response) => {
    const email = stringValue(request.body?.email).toLowerCase()
    const user = database.prepare('SELECT id FROM users WHERE email = ?').get(email) as { id: string } | undefined
    const payload: Record<string, unknown> = { message: 'If an account exists for that email, recovery instructions will be sent.' }
    if (user) {
      const token = createOpaqueToken()
      database.prepare('INSERT INTO password_reset_tokens (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)').run(hashToken(token), user.id, futureIso(30), nowIso())
      if (!isProduction) payload.developmentResetUrl = `/reset-password?token=${encodeURIComponent(token)}`
    }
    return response.json(payload)
  })

  app.post('/api/auth/password-recovery/reset', authRateLimit, (request, response) => {
    const token = stringValue(request.body?.token)
    const password = typeof request.body?.password === 'string' ? request.body.password : ''
    if (password.length < 12) return errorResponse(response, 400, 'Use at least 12 characters for your password.')
    const row = database.prepare('SELECT user_id, expires_at, used_at FROM password_reset_tokens WHERE token_hash = ?').get(hashToken(token)) as { user_id: string; expires_at: string; used_at: string | null } | undefined
    if (!row || row.used_at || !isFuture(row.expires_at)) return errorResponse(response, 400, 'This recovery link is invalid or expired.')
    const now = nowIso()
    database.transaction(() => {
      database.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(hashPassword(password), now, row.user_id)
      database.prepare('UPDATE password_reset_tokens SET used_at = ? WHERE token_hash = ?').run(now, hashToken(token))
      database.prepare('DELETE FROM sessions WHERE user_id = ?').run(row.user_id)
    })()
    return response.json({ message: 'Password updated. You can now sign in.' })
  })

  app.get('/api/profile', auth, (request: AuthRequest, response) => response.json({ user: publicUser(request.user!) }))
  app.patch('/api/profile', auth, (request: AuthRequest, response) => {
    const fields = validateProfile(request.body ?? {})
    if (Object.keys(fields).length) return errorResponse(response, 400, 'Check the highlighted fields.', fields)
    const now = nowIso()
    database.prepare('UPDATE users SET full_name = ?, updated_at = ? WHERE id = ?').run(stringValue(request.body.fullName), now, request.user!.id)
    const user = database.prepare('SELECT id, full_name, email, email_verified, created_at, updated_at FROM users WHERE id = ?').get(request.user!.id) as UserRow
    return response.json({ user: publicUser(user) })
  })

  app.get('/api/projects', auth, (request: AuthRequest, response) => {
    const projects = database.prepare(`${projectSelect} WHERE p.owner_id = ? ORDER BY p.updated_at DESC`).all(request.user!.id) as Record<string, string>[]
    const active = database.prepare('SELECT project_id FROM active_projects WHERE user_id = ?').get(request.user!.id) as { project_id: string } | undefined
    return response.json({ projects: projects.map(publicProject), activeProjectId: active?.project_id ?? null })
  })

  app.get('/api/projects/:id', auth, (request: AuthRequest, response) => {
    const project = getProject(database, request.user!.id, stringValue(request.params.id))
    if (!project) return errorResponse(response, 404, 'Project not found.')
    return response.json({ project: publicProject(project) })
  })

  app.get('/api/sources', auth, (_request: AuthRequest, response) => {
    const sources = database.prepare('SELECT id, organization, title, source_url, adapter_key, source_type, integration_status, supported_countries, supported_industries, api_documentation_url, usage_notes, updated_at FROM source_registry ORDER BY organization ASC').all() as Record<string, string>[]
    return response.json({ sources: sources.map(publicSource) })
  })

  app.get('/api/projects/:id/research', auth, (request: AuthRequest, response) => {
    const project = getProject(database, request.user!.id, stringValue(request.params.id))
    if (!project) return errorResponse(response, 404, 'Project not found.')
    const history = database.prepare('SELECT id, project_id, status, coverage_status, requested_at, started_at, completed_at, limitations, error_message FROM research_runs WHERE project_id = ? AND owner_id = ? ORDER BY requested_at DESC').all(project.id, request.user!.id) as Record<string, string>[]
    return response.json({ coverage: getResearchCoverage(project.origin_country_code, project.destination_country_code, project.industry, project.industry_category_key, project.business_model), history: history.map((run) => publicResearch(database, run)) })
  })

  app.get('/api/projects/:id/research/:researchId', auth, (request: AuthRequest, response) => {
    const project = getProject(database, request.user!.id, stringValue(request.params.id))
    if (!project) return errorResponse(response, 404, 'Project not found.')
    const run = database.prepare('SELECT id, project_id, status, coverage_status, requested_at, started_at, completed_at, limitations, error_message FROM research_runs WHERE id = ? AND project_id = ? AND owner_id = ?').get(stringValue(request.params.researchId), project.id, request.user!.id) as Record<string, string> | undefined
    if (!run) return errorResponse(response, 404, 'Research run not found.')
    return response.json({ research: publicResearch(database, run), coverage: getResearchCoverage(project.origin_country_code, project.destination_country_code, project.industry, project.industry_category_key, project.business_model) })
  })

  app.post('/api/projects/:id/research', auth, async (request: AuthRequest, response) => {
    const project = getProject(database, request.user!.id, stringValue(request.params.id))
    if (!project) return errorResponse(response, 404, 'Project not found.')
    const now = Date.now()
    const current = researchAttempts.get(request.user!.id)
    if (!current || current.resetAt <= now) researchAttempts.set(request.user!.id, { count: 1, resetAt: now + 15 * 60 * 1000 })
    else current.count += 1
    if (researchAttempts.get(request.user!.id)!.count > 5) return response.status(429).json({ error: 'Research is limited to five runs every 15 minutes. Try again later.' })
    try {
      const result = await runResearch(database, { ownerId: request.user!.id, project })
      const run = database.prepare('SELECT id, project_id, status, coverage_status, requested_at, started_at, completed_at, limitations, error_message FROM research_runs WHERE id = ? AND owner_id = ?').get(result.runId, request.user!.id) as Record<string, string>
      return response.status(201).json({ research: publicResearch(database, run), coverage: result.coverage })
    } catch (error) {
      console.error('[research.run] request failed:', error instanceof Error ? error.message : 'unknown error')
      return errorResponse(response, 502, 'Research could not be completed. No unsupported claim was saved.')
    }
  })

  app.post('/api/projects', auth, (request: AuthRequest, response) => {
    const input = request.body && typeof request.body === 'object' ? request.body as Record<string, unknown> : {}
    const fields = validateProject(input)
    validateClassification(database, input, fields)
    const businessId = stringValue(input.businessId)
    if (!businessId) fields.businessId = 'Select a business for this project.'
    const business = businessId ? database.prepare('SELECT id FROM businesses WHERE id = ? AND owner_id = ?').get(businessId, request.user!.id) : undefined
    if (!business && businessId) fields.businessId = 'Select one of your businesses.'
    const project = normalizeProject(input)
    if (!isCountryCode(project.originCountryCode)) fields.originCountryCode = 'Select a valid origin country.'
    if (!isCountryCode(project.destinationCountryCode)) fields.destinationCountryCode = 'Select a valid destination country.'
    if (project.originCountryCode && project.destinationCountryCode && project.originCountryCode.toUpperCase() === project.destinationCountryCode.toUpperCase()) fields.destinationCountryCode = 'Origin and destination must be different countries.'
    if (Object.keys(fields).length) return errorResponse(response, 400, 'Check the highlighted project fields.', fields)
    let pairIdentity: string
    try { pairIdentity = countryPairIdentity(project.originCountryCode, project.destinationCountryCode) } catch { return errorResponse(response, 400, 'Select two different valid countries.') }
    const id = randomUUID(); const now = nowIso(); const status = project.status || 'planning'
    try {
      database.transaction(() => {
        database.prepare('INSERT INTO projects (id, owner_id, business_id, project_name, description, origin_country_code, destination_country_code, country_pair_identity, industry, industry_category_key, business_model, product_category, product_description, offering_description, expansion_objective, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(id, request.user!.id, businessId, project.projectName, project.description, project.originCountryCode.toUpperCase(), project.destinationCountryCode.toUpperCase(), pairIdentity, project.industry, project.industryCategoryKey, project.businessModel, project.productCategory, project.productDescription, project.offeringDescription || project.productDescription, project.expansionObjective, status, now, now)
        const existingActive = database.prepare('SELECT project_id FROM active_projects WHERE user_id = ?').get(request.user!.id)
        if (!existingActive) database.prepare('INSERT INTO active_projects (user_id, project_id, selected_at) VALUES (?, ?, ?)').run(request.user!.id, id, now)
      })()
    } catch (error) {
      if (error instanceof Error && error.message.includes('UNIQUE')) return errorResponse(response, 409, 'A project with this name already exists for that business.')
      console.error('[projects.create] database operation failed:', error instanceof Error ? error.message : 'unknown error')
      return errorResponse(response, 500, 'We could not create the project. Check the local API logs and try again.')
    }
    return response.status(201).json({ project: publicProject(getProject(database, request.user!.id, id)!), activeProjectId: (database.prepare('SELECT project_id FROM active_projects WHERE user_id = ?').get(request.user!.id) as { project_id: string } | undefined)?.project_id ?? id })
  })

  app.patch('/api/projects/:id', auth, (request: AuthRequest, response) => {
    const projectId = stringValue(request.params.id)
    const existing = getProject(database, request.user!.id, projectId)
    if (!existing) return errorResponse(response, 404, 'Project not found.')
    const input = { projectName: existing.project_name, description: existing.description, originCountryCode: existing.origin_country_code, destinationCountryCode: existing.destination_country_code, industry: existing.industry, industryCategoryKey: existing.industry_category_key || '', businessModel: existing.business_model || '', productCategory: existing.product_category, productDescription: existing.product_description, offeringDescription: existing.offering_description || existing.product_description, expansionObjective: existing.expansion_objective, status: existing.status, ...(request.body ?? {}) } as Record<string, unknown>
    const fields = validateProject(input); validateClassification(database, input, fields); const project = normalizeProject(input)
    if (!isCountryCode(project.originCountryCode)) fields.originCountryCode = 'Select a valid origin country.'
    if (!isCountryCode(project.destinationCountryCode)) fields.destinationCountryCode = 'Select a valid destination country.'
    if (project.originCountryCode.toUpperCase() === project.destinationCountryCode.toUpperCase()) fields.destinationCountryCode = 'Origin and destination must be different countries.'
    if (Object.keys(fields).length) return errorResponse(response, 400, 'Check the highlighted project fields.', fields)
    let pairIdentity: string
    try { pairIdentity = countryPairIdentity(project.originCountryCode, project.destinationCountryCode) } catch { return errorResponse(response, 400, 'Select two different valid countries.') }
    try {
      database.prepare('UPDATE projects SET project_name = ?, description = ?, origin_country_code = ?, destination_country_code = ?, country_pair_identity = ?, industry = ?, industry_category_key = ?, business_model = ?, product_category = ?, product_description = ?, offering_description = ?, expansion_objective = ?, status = ?, updated_at = ? WHERE id = ? AND owner_id = ?').run(project.projectName, project.description, project.originCountryCode.toUpperCase(), project.destinationCountryCode.toUpperCase(), pairIdentity, project.industry, project.industryCategoryKey, project.businessModel, project.productCategory, project.productDescription, project.offeringDescription || project.productDescription, project.expansionObjective, project.status || 'planning', nowIso(), projectId, request.user!.id)
    } catch (error) {
      if (error instanceof Error && error.message.includes('UNIQUE')) return errorResponse(response, 409, 'A project with this name already exists for that business.')
      console.error('[projects.update] database operation failed:', error instanceof Error ? error.message : 'unknown error')
      return errorResponse(response, 500, 'We could not update the project. Check the local API logs and try again.')
    }
    return response.json({ project: publicProject(getProject(database, request.user!.id, projectId)!) })
  })

  app.delete('/api/projects/:id', auth, (request: AuthRequest, response) => {
    const projectId = stringValue(request.params.id)
    if (!getProject(database, request.user!.id, projectId)) return errorResponse(response, 404, 'Project not found.')
    database.prepare('DELETE FROM projects WHERE id = ? AND owner_id = ?').run(projectId, request.user!.id)
    const nextActive = database.prepare('SELECT id FROM projects WHERE owner_id = ? ORDER BY updated_at DESC LIMIT 1').get(request.user!.id) as { id: string } | undefined
    if (nextActive) database.prepare('INSERT OR REPLACE INTO active_projects (user_id, project_id, selected_at) VALUES (?, ?, ?)').run(request.user!.id, nextActive.id, nowIso())
    else database.prepare('DELETE FROM active_projects WHERE user_id = ?').run(request.user!.id)
    return response.json({ message: 'Project deleted.', activeProjectId: nextActive?.id ?? null })
  })

  app.post('/api/projects/:id/activate', auth, (request: AuthRequest, response) => {
    const projectId = stringValue(request.params.id)
    if (!getProject(database, request.user!.id, projectId)) return errorResponse(response, 404, 'Project not found.')
    database.prepare('INSERT OR REPLACE INTO active_projects (user_id, project_id, selected_at) VALUES (?, ?, ?)').run(request.user!.id, projectId, nowIso())
    return response.json({ activeProjectId: projectId })
  })

  app.get('/api/businesses', auth, (request: AuthRequest, response) => {
    const businesses = database.prepare('SELECT id, business_name, description, industry, industry_category_key, specific_industry, business_model, business_type, website, country, location, products, stage, created_at, updated_at FROM businesses WHERE owner_id = ? ORDER BY created_at DESC').all(request.user!.id) as Record<string, string>[]
    return response.json({ businesses: businesses.map(publicBusiness) })
  })

  app.post('/api/businesses', auth, (request: AuthRequest, response) => {
    const fields = validateBusiness(request.body ?? {})
    validateClassification(database, request.body ?? {}, fields)
    if (Object.keys(fields).length) return errorResponse(response, 400, 'Check the highlighted fields.', fields)
    const business = normalizeBusiness(request.body)
    const id = randomUUID(); const now = nowIso()
    database.prepare('INSERT INTO businesses (id, owner_id, business_name, description, industry, industry_category_key, specific_industry, business_model, business_type, website, country, location, products, stage, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(id, request.user!.id, business.businessName, business.description, business.industry, business.industryCategoryKey, business.specificIndustry, business.businessModel, business.businessType, business.website, business.country, business.location, business.products, business.stage, now, now)
    return response.status(201).json({ business: publicBusiness(getBusiness(database, request.user!.id, id)!) })
  })

  app.patch('/api/businesses/:id', auth, (request: AuthRequest, response) => {
    const businessId = stringValue(request.params.id)
    const existing = getBusiness(database, request.user!.id, businessId)
    if (!existing) return errorResponse(response, 404, 'Business not found.')
    const input = { businessName: existing.business_name, description: existing.description, industry: existing.industry, industryCategoryKey: existing.industry_category_key || '', specificIndustry: existing.specific_industry || '', businessModel: existing.business_model || '', businessType: existing.business_type, website: existing.website, country: existing.country, location: existing.location, products: existing.products, stage: existing.stage, ...(request.body ?? {}) } as Record<string, unknown>
    const fields = validateBusiness(input)
    validateClassification(database, input, fields)
    if (Object.keys(fields).length) return errorResponse(response, 400, 'Check the highlighted fields.', fields)
    const business = normalizeBusiness(input); const now = nowIso()
    database.prepare('UPDATE businesses SET business_name = ?, description = ?, industry = ?, industry_category_key = ?, specific_industry = ?, business_model = ?, business_type = ?, website = ?, country = ?, location = ?, products = ?, stage = ?, updated_at = ? WHERE id = ? AND owner_id = ?').run(business.businessName, business.description, business.industry, business.industryCategoryKey, business.specificIndustry, business.businessModel, business.businessType, business.website, business.country, business.location, business.products, business.stage, now, businessId, request.user!.id)
    return response.json({ business: publicBusiness(getBusiness(database, request.user!.id, businessId)!) })
  })

  app.use((_request, response) => response.status(404).json({ error: 'Not found.' }))
  app.use((error: unknown, _request: Request, response: Response, _next: NextFunction) => {
    console.error('[api] request failed:', error instanceof Error ? error.message : 'unknown error')
    if (response.headersSent) return
    return response.status(500).json({ error: 'The server could not complete that request.' })
  })
  return app
}
