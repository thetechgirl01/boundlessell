import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { countryOptions, countryPairIdentity, isCountryCode } from './countries'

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

  it('maps reviewed country codes to full names and flags', () => {
    const expected = [['DZ', 'Algeria', '🇩🇿'], ['DM', 'Dominica', '🇩🇲'], ['FR', 'France', '🇫🇷'], ['NG', 'Nigeria', '🇳🇬'], ['CA', 'Canada', '🇨🇦'], ['GB', 'United Kingdom', '🇬🇧']]
    for (const [code, name, flag] of expected) {
      const country = countryOptions.find((item) => item.code === code)
      assert.deepEqual([country?.name, country?.flag], [name, flag])
    }
  })
})
