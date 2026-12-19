export type ValidationErrors = Record<string, string>

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function stringValue(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

export function validateRegistration(input: Record<string, unknown>): ValidationErrors {
  const errors: ValidationErrors = {}
  const fullName = stringValue(input.fullName)
  const email = stringValue(input.email).toLowerCase()
  const password = typeof input.password === 'string' ? input.password : ''
  if (fullName.length < 2 || fullName.length > 100) errors.fullName = 'Enter your full name.'
  if (!emailPattern.test(email) || email.length > 254) errors.email = 'Enter a valid email address.'
  if (password.length < 12) errors.password = 'Use at least 12 characters for your password.'
  if (password.length > 200) errors.password = 'Your password is too long.'
  return errors
}

export function validateProfile(input: Record<string, unknown>): ValidationErrors {
  const errors: ValidationErrors = {}
  const fullName = stringValue(input.fullName)
  if (fullName.length < 2 || fullName.length > 100) errors.fullName = 'Enter your full name.'
  return errors
}

export const businessFields = ['businessName', 'description', 'industry', 'businessType', 'website', 'country', 'location', 'products', 'stage'] as const

export function normalizeBusiness(input: Record<string, unknown>): Record<string, string> {
  return Object.fromEntries(businessFields.map((field) => [field, stringValue(input[field])]))
}

export function validateBusiness(input: Record<string, unknown>): ValidationErrors {
  const errors: ValidationErrors = {}
  const business = normalizeBusiness(input)
  if (business.businessName.length < 2 || business.businessName.length > 160) errors.businessName = 'Enter a business name.'
  if (business.description.length > 2000) errors.description = 'Keep the description under 2,000 characters.'
  if (business.website && !/^https?:\/\/[^\s]+$/i.test(business.website)) errors.website = 'Use a full website URL, such as https://example.com.'
  if (business.products.length > 1000) errors.products = 'Keep products or services under 1,000 characters.'
  return errors
}
