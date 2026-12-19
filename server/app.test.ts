import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it } from 'node:test'
import request from 'supertest'
import { createApp } from './app.js'
import { createDatabase, type Db } from './db.js'

describe('local authentication and ownership boundaries', () => {
  let database: Db
  let app: ReturnType<typeof createApp>

  beforeEach(() => { database = createDatabase(':memory:'); app = createApp({ database }) })
  afterEach(() => database.close())

  async function registerAndVerify(email: string, fullName = 'Test User') {
    const registration = await request(app).post('/api/auth/register').send({ fullName, email, password: 'a secure password 123' })
    assert.equal(registration.status, 201)
    assert.match(registration.headers['content-type'], /application\/json/)
    assert.equal((database.prepare('SELECT email, email_verified FROM users WHERE email = ?').get(email) as { email: string; email_verified: number }).email, email)
    const verificationPath = registration.body.developmentVerificationUrl as string
    const verified = await request(app).get(verificationPath)
    assert.equal(verified.status, 200)
  }

  it('registers, verifies, logs in, persists a session, and rejects bad credentials', async () => {
    await registerAndVerify('kate@example.com', 'Kate Okafor')
    const invalid = await request(app).post('/api/auth/login').send({ email: 'kate@example.com', password: 'wrong password' })
    assert.equal(invalid.status, 401)
    const agent = request.agent(app)
    const login = await agent.post('/api/auth/login').send({ email: 'kate@example.com', password: 'a secure password 123' })
    assert.equal(login.status, 200)
    assert.equal(login.body.user.email, 'kate@example.com')
    assert.match(login.headers['set-cookie'][0], /borderless_session=/)
    assert.match(login.headers['set-cookie'][0], /HttpOnly/i)
    const me = await agent.get('/api/auth/me')
    assert.equal(me.status, 200)
    assert.equal(me.body.user.fullName, 'Kate Okafor')
    const logout = await agent.post('/api/auth/logout')
    assert.equal(logout.status, 200)
    assert.equal((await agent.get('/api/auth/me')).status, 401)
  })

  it('prevents duplicate accounts and enforces business ownership on the backend', async () => {
    await registerAndVerify('owner@example.com')
    const duplicate = await request(app).post('/api/auth/register').send({ fullName: 'Another User', email: 'owner@example.com', password: 'a secure password 123' })
    assert.equal(duplicate.status, 409)
    const owner = request.agent(app)
    await owner.post('/api/auth/login').send({ email: 'owner@example.com', password: 'a secure password 123' })
    const created = await owner.post('/api/businesses').send({ businessName: 'Aura Botanics', industry: 'Cosmetics & skincare', country: 'Nigeria' })
    assert.equal(created.status, 201)
    const businessId = created.body.business.id as string
    await registerAndVerify('other@example.com')
    const other = request.agent(app)
    await other.post('/api/auth/login').send({ email: 'other@example.com', password: 'a secure password 123' })
    assert.deepEqual((await other.get('/api/businesses')).body.businesses, [])
    assert.equal((await other.patch(`/api/businesses/${businessId}`).send({ businessName: 'Stolen' })).status, 404)
  })

  it('updates a profile and rejects protected requests without a session', async () => {
    assert.equal((await request(app).get('/api/businesses')).status, 401)
    await registerAndVerify('profile@example.com')
    const agent = request.agent(app)
    await agent.post('/api/auth/login').send({ email: 'profile@example.com', password: 'a secure password 123' })
    const update = await agent.patch('/api/profile').send({ fullName: 'Updated Name' })
    assert.equal(update.status, 200)
    assert.equal(update.body.user.fullName, 'Updated Name')
  })

  it('returns actionable JSON validation errors instead of a generic server response', async () => {
    const invalid = await request(app).post('/api/auth/register').send({ fullName: 'A', email: 'not-an-email', password: 'short' })
    assert.equal(invalid.status, 400)
    assert.match(invalid.headers['content-type'], /application\/json/)
    assert.deepEqual(Object.keys(invalid.body.fields).sort(), ['email', 'fullName', 'password'])
  })

  it('uses a single-use local recovery token and invalidates existing sessions', async () => {
    await registerAndVerify('recovery@example.com')
    const agent = request.agent(app)
    await agent.post('/api/auth/login').send({ email: 'recovery@example.com', password: 'a secure password 123' })
    const recovery = await request(app).post('/api/auth/password-recovery/request').send({ email: 'recovery@example.com' })
    assert.equal(recovery.status, 200)
    const resetPath = recovery.body.developmentResetUrl as string
    const token = new URL(`http://local${resetPath}`).searchParams.get('token')
    const reset = await request(app).post('/api/auth/password-recovery/reset').send({ token, password: 'an even safer password 456' })
    assert.equal(reset.status, 200)
    assert.equal((await agent.get('/api/auth/me')).status, 401)
    assert.equal((await request(app).post('/api/auth/login').send({ email: 'recovery@example.com', password: 'an even safer password 456' })).status, 200)
    assert.equal((await request(app).post('/api/auth/password-recovery/reset').send({ token, password: 'another password 789' })).status, 400)
  })
})
