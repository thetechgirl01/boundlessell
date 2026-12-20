import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it } from 'node:test'
import request from 'supertest'
import { createApp } from './app.js'
import { createDatabase, type Db } from './db.js'

describe('market intelligence research', () => {
  let database: Db
  let app: ReturnType<typeof createApp>
  const originalFetch = globalThis.fetch

  beforeEach(() => { database = createDatabase(':memory:'); app = createApp({ database }) })
  afterEach(() => { globalThis.fetch = originalFetch; database.close() })

  async function authenticatedAgent(email: string) {
    const registration = await request(app).post('/api/auth/register').send({ fullName: 'Research Owner', email, password: 'a secure password 123' })
    assert.equal(registration.status, 201)
    assert.equal((await request(app).get(registration.body.developmentVerificationUrl)).status, 200)
    const agent = request.agent(app)
    assert.equal((await agent.post('/api/auth/login').send({ email, password: 'a secure password 123' })).status, 200)
    return agent
  }

  async function createProject(agent: ReturnType<typeof request.agent>, name = 'Research project') {
    const business = await agent.post('/api/businesses').send({ businessName: `${name} business`, industry: 'Cosmetics & skincare', products: 'Facial oils', country: 'Nigeria' })
    assert.equal(business.status, 201)
    const project = await agent.post('/api/projects').send({ businessId: business.body.business.id, projectName: name, originCountryCode: 'NG', destinationCountryCode: 'CA', industry: 'Cosmetics & skincare', productCategory: 'Facial skincare', productDescription: 'Botanical facial oils', expansionObjective: 'Validate the route to market.', status: 'planning' })
    assert.equal(project.status, 201)
    return project.body.project.id as string
  }

  it('exposes the source registry and persists a partial, cited research run', async () => {
    globalThis.fetch = async (input: string | URL | Request) => new Response(JSON.stringify([{ page: 1 }, [{ country: { value: 'Test country' }, date: '2024', value: 1234 }]]), { status: 200, headers: { 'content-type': 'application/json' } })
    const agent = await authenticatedAgent('research@example.com')
    const projectId = await createProject(agent)
    const sources = await agent.get('/api/sources')
    assert.equal(sources.status, 200)
    assert.equal(sources.body.sources.find((source: { id: string }) => source.id === 'world_bank_wdi').integrationStatus, 'integrated')
    const run = await agent.post(`/api/projects/${projectId}/research`)
    assert.equal(run.status, 201)
    assert.equal(run.body.research.status, 'partial')
    assert.equal(run.body.research.coverageStatus, 'partial')
    assert.ok(run.body.research.evidence.length > 0)
    assert.equal(run.body.research.evidence[0].sourceId, 'world_bank_wdi')
    assert.match(run.body.research.evidence[0].sourceUrl, /api\.worldbank\.org\/v2\/country\//)
    assert.match(run.body.research.evidence[0].sourcePassage, /Test country/)
    assert.ok(run.body.research.findings.some((finding: { findingType: string }) => finding.findingType === 'missing_information'))
    const history = await agent.get(`/api/projects/${projectId}/research`)
    assert.equal(history.status, 200)
    assert.equal(history.body.history.length, 1)
    assert.equal((database.prepare('SELECT COUNT(*) AS count FROM source_retrieval_logs').get() as { count: number }).count, 1)
  })

  it('allows a non-cosmetics business while reporting module-level limitations', async () => {
    let calls = 0
    globalThis.fetch = async () => { calls += 1; return new Response(JSON.stringify([{ page: 1 }, [{ country: { value: 'Food market' }, date: '2024', value: 321 }]]), { status: 200 }) }
    const agent = await authenticatedAgent('unsupported@example.com')
    const business = await agent.post('/api/businesses').send({ businessName: 'Digital agency', industry: 'Web development and digital agencies', businessModel: 'digital_services', country: 'Nigeria' })
    const project = await agent.post('/api/projects').send({ businessId: business.body.business.id, projectName: 'Agency expansion', originCountryCode: 'NG', destinationCountryCode: 'GB', industry: 'Web development and digital agencies', businessModel: 'digital_services', offeringDescription: 'Web development services', expansionObjective: 'Test', status: 'planning' })
    const run = await agent.post(`/api/projects/${project.body.project.id}/research`)
    assert.equal(run.status, 201)
    assert.equal(run.body.research.status, 'partial')
    assert.equal(run.body.research.coverageStatus, 'partial')
    assert.ok(calls > 0)
    assert.ok(run.body.coverage.modules.some((module: { key: string; status: string }) => module.key === 'logistics_shipping' && module.status === 'not_relevant'))
  })

  it('does not expose another owner’s research runs', async () => {
    globalThis.fetch = async () => new Response(JSON.stringify([{ page: 1 }, [{ country: { value: 'Test country' }, date: '2024', value: 1 }]]), { status: 200 })
    const owner = await authenticatedAgent('owner-research@example.com')
    const projectId = await createProject(owner, 'Private research')
    const other = await authenticatedAgent('other-research@example.com')
    assert.equal((await other.get(`/api/projects/${projectId}/research`)).status, 404)
    assert.equal((await other.get('/api/sources')).status, 200)
  })

  it('provides extensible catalogs and permits worldwide country pairs', async () => {
    const agent = await authenticatedAgent('worldwide@example.com')
    const categories = await agent.get('/api/industry-categories')
    const models = await agent.get('/api/business-models')
    assert.equal(categories.status, 200)
    assert.equal(categories.body.categories.length, 15)
    assert.ok(categories.body.categories.some((category: { key: string }) => category.key === 'software_saas'))
    assert.equal(models.status, 200)
    const business = await agent.post('/api/businesses').send({ businessName: 'Global SaaS', industryCategoryKey: 'software_saas', specificIndustry: 'Workflow software', businessModel: 'software_saas', description: 'A subscription software company.' })
    assert.equal(business.status, 201)
    const project = await agent.post('/api/projects').send({ businessId: business.body.business.id, projectName: 'Japan market entry', originCountryCode: 'NG', destinationCountryCode: 'JP', industryCategoryKey: 'software_saas', businessModel: 'software_saas', offeringDescription: 'Workflow software subscriptions', expansionObjective: 'Evaluate Japan.', status: 'planning' })
    assert.equal(project.status, 201)
    assert.equal(project.body.project.destinationCountryName, 'Japan')
  })
})
