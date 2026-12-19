import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it } from 'node:test'
import request from 'supertest'
import { createApp } from './app.js'
import { createDatabase, type Db } from './db.js'

describe('expansion projects', () => {
  let database: Db
  let app: ReturnType<typeof createApp>
  beforeEach(() => { database = createDatabase(':memory:'); app = createApp({ database }) })
  afterEach(() => database.close())

  async function authenticatedAgent(email: string) {
    const registration = await request(app).post('/api/auth/register').send({ fullName: 'Project Owner', email, password: 'a secure password 123' })
    const verified = await request(app).get(registration.body.developmentVerificationUrl)
    assert.equal(verified.status, 200)
    const agent = request.agent(app)
    assert.equal((await agent.post('/api/auth/login').send({ email, password: 'a secure password 123' })).status, 200)
    return agent
  }

  async function createBusiness(agent: ReturnType<typeof request.agent>, name = 'Aura Botanics') {
    const response = await agent.post('/api/businesses').send({ businessName: name, industry: 'Cosmetics & skincare', products: 'Facial oils', country: 'Nigeria' })
    assert.equal(response.status, 201)
    return response.body.business.id as string
  }

  function projectBody(businessId: string) {
    return { businessId, projectName: 'Canada market entry', description: 'Prepare the first Canada launch.', originCountryCode: 'NG', destinationCountryCode: 'CA', industry: 'Cosmetics & skincare', productCategory: 'Facial skincare', productDescription: 'Botanical facial oils', expansionObjective: 'Validate the route to market.', status: 'planning' }
  }

  it('creates, persists, lists, retrieves, edits, activates and deletes a project', async () => {
    const agent = await authenticatedAgent('projects-crud@example.com')
    const businessId = await createBusiness(agent)
    const created = await agent.post('/api/projects').send(projectBody(businessId))
    assert.equal(created.status, 201)
    assert.equal(created.body.project.countryPairIdentity, 'CA-NG')
    const projectId = created.body.project.id as string
    assert.equal(created.body.activeProjectId, projectId)
    assert.equal((await agent.get('/api/projects')).body.projects.length, 1)
    assert.equal((await agent.get(`/api/projects/${projectId}`)).body.project.projectName, 'Canada market entry')
    const edited = await agent.patch(`/api/projects/${projectId}`).send({ projectName: 'Canada launch plan', status: 'active' })
    assert.equal(edited.status, 200)
    assert.equal(edited.body.project.status, 'active')
    const second = await agent.post('/api/projects').send({ ...projectBody(businessId), projectName: 'UK market entry', destinationCountryCode: 'GB' })
    assert.equal(second.status, 201)
    assert.equal((await agent.post(`/api/projects/${second.body.project.id}/activate`)).body.activeProjectId, second.body.project.id)
    assert.equal((await agent.delete(`/api/projects/${second.body.project.id}`)).status, 200)
    assert.equal((await agent.get(`/api/projects/${second.body.project.id}`)).status, 404)
    assert.equal((await agent.get('/api/projects')).body.activeProjectId, projectId)
    assert.equal((await agent.delete(`/api/projects/${projectId}`)).status, 200)
    assert.deepEqual((await agent.get('/api/projects')).body.projects, [])
  })

  it('rejects invalid countries, duplicate names and foreign businesses', async () => {
    const owner = await authenticatedAgent('project-owner@example.com')
    const businessId = await createBusiness(owner)
    const first = await owner.post('/api/projects').send(projectBody(businessId))
    assert.equal(first.status, 201)
    assert.equal((await owner.post('/api/projects').send(projectBody(businessId))).status, 409)
    assert.equal((await owner.post('/api/projects').send({ ...projectBody(businessId), projectName: 'Bad route', destinationCountryCode: 'ZZ' })).status, 400)
    const other = await authenticatedAgent('other-project-owner@example.com')
    assert.equal((await other.post('/api/projects').send({ ...projectBody(businessId), projectName: 'Foreign business' })).status, 400)
    assert.equal((await other.get(`/api/projects/${first.body.project.id}`)).status, 404)
    assert.equal((await other.patch(`/api/projects/${first.body.project.id}`).send({ projectName: 'No access' })).status, 404)
    assert.equal((await other.delete(`/api/projects/${first.body.project.id}`)).status, 404)
  })

  it('requires authentication for every project endpoint', async () => {
    assert.equal((await request(app).get('/api/projects')).status, 401)
    assert.equal((await request(app).get('/api/projects/unknown')).status, 401)
    assert.equal((await request(app).post('/api/projects')).status, 401)
    assert.equal((await request(app).patch('/api/projects/unknown')).status, 401)
    assert.equal((await request(app).delete('/api/projects/unknown')).status, 401)
    assert.equal((await request(app).post('/api/projects/unknown/activate')).status, 401)
  })

  it('returns an explicit empty business collection for a new authenticated account', async () => {
    const agent = await authenticatedAgent('empty-business@example.com')
    const response = await agent.get('/api/businesses')
    assert.equal(response.status, 200)
    assert.deepEqual(response.body.businesses, [])
  })
})
