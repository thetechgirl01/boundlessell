import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { countryPairIdentity, isCountryCode } from './countries'

describe('country pair identity', () => {
  it('canonicalizes a pair regardless of research direction', () => {
    assert.equal(countryPairIdentity('NG', 'CA'), 'CA-NG')
    assert.equal(countryPairIdentity('CA', 'NG'), 'CA-NG')
  })

  it('keeps different country combinations distinct', () => {
    assert.equal(countryPairIdentity('NG', 'GB'), 'GB-NG')
    assert.notEqual(countryPairIdentity('NG', 'CA'), countryPairIdentity('NG', 'GB'))
  })

  it('rejects invalid and same-country codes', () => {
    assert.equal(isCountryCode('NG'), true)
    assert.equal(isCountryCode('ZZ'), false)
    assert.throws(() => countryPairIdentity('ZZ', 'CA'))
    assert.throws(() => countryPairIdentity('CA', 'CA'))
  })
})
