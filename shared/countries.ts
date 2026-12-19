import { countries, getEmojiFlag, type ICountry, type TCountryCode } from 'countries-list'

export type CountryOption = { code: string; name: string; flag: string; searchText: string }

const countryByCode = new Map(Object.entries(countries).map(([code, country]) => [code.toUpperCase(), { ...country, cca2: code.toUpperCase() }]))

export const countryOptions: CountryOption[] = [...countryByCode.values()]
  .map((country) => ({ code: country.cca2, name: country.name, flag: getEmojiFlag(country.cca2 as TCountryCode), searchText: `${country.name} ${country.cca2} ${(country as ICountry & { iso3?: string }).iso3 ?? ''} ${country.native}`.toLowerCase() }))
  .sort((a, b) => a.name.localeCompare(b.name))

export function getCountry(code: string): (ICountry & { cca2: string }) | undefined {
  return countryByCode.get(code.trim().toUpperCase())
}

export function isCountryCode(code: string): boolean {
  return Boolean(getCountry(code))
}

export function countryPairIdentity(originCode: string, destinationCode: string): string {
  const origin = originCode.trim().toUpperCase()
  const destination = destinationCode.trim().toUpperCase()
  if (!isCountryCode(origin) || !isCountryCode(destination)) throw new Error('Origin and destination must be valid ISO 3166-1 alpha-2 country codes.')
  if (origin === destination) throw new Error('Origin and destination must be different countries.')
  return [origin, destination].sort().join('-')
}
