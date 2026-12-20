import Database from 'better-sqlite3'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

export type Db = Database.Database

const schema = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL COLLATE NOCASE UNIQUE,
  password_hash TEXT NOT NULL,
  email_verified INTEGER NOT NULL DEFAULT 0 CHECK (email_verified IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS sessions_user_id_idx ON sessions(user_id);
CREATE INDEX IF NOT EXISTS sessions_expires_at_idx ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS email_verification_tokens (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS businesses (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  business_name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  industry TEXT NOT NULL DEFAULT '',
  business_type TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  products TEXT NOT NULL DEFAULT '',
  stage TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS businesses_owner_id_idx ON businesses(owner_id);

CREATE TABLE IF NOT EXISTS industry_categories (
  key TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  parent_key TEXT REFERENCES industry_categories(key) ON DELETE SET NULL,
  description TEXT NOT NULL DEFAULT '',
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS business_models (
  key TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
  project_name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  origin_country_code TEXT NOT NULL,
  destination_country_code TEXT NOT NULL,
  country_pair_identity TEXT NOT NULL,
  industry TEXT NOT NULL DEFAULT '',
  product_category TEXT NOT NULL DEFAULT '',
  product_description TEXT NOT NULL DEFAULT '',
  expansion_objective TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'planning' CHECK (status IN ('planning', 'active', 'on_hold', 'completed')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (owner_id, business_id, project_name)
);

CREATE INDEX IF NOT EXISTS projects_owner_id_idx ON projects(owner_id);
CREATE INDEX IF NOT EXISTS projects_business_id_idx ON projects(business_id);
CREATE INDEX IF NOT EXISTS projects_country_pair_identity_idx ON projects(owner_id, country_pair_identity);

CREATE TABLE IF NOT EXISTS active_projects (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  selected_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS source_registry (
  id TEXT PRIMARY KEY,
  organization TEXT NOT NULL,
  title TEXT NOT NULL,
  source_url TEXT NOT NULL,
  adapter_key TEXT,
  source_type TEXT NOT NULL,
  integration_status TEXT NOT NULL CHECK (integration_status IN ('evaluated', 'available', 'integrated', 'requires_credentials', 'restricted', 'unavailable', 'not_yet_integrated')),
  supported_countries TEXT NOT NULL DEFAULT '[]',
  supported_industries TEXT NOT NULL DEFAULT '[]',
  api_documentation_url TEXT,
  usage_notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS research_runs (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('queued', 'running', 'completed', 'partial', 'failed')),
  coverage_status TEXT NOT NULL CHECK (coverage_status IN ('supported', 'unsupported', 'partial')),
  requested_at TEXT NOT NULL,
  started_at TEXT,
  completed_at TEXT,
  limitations TEXT NOT NULL DEFAULT '',
  error_message TEXT
);

CREATE INDEX IF NOT EXISTS research_runs_owner_project_idx ON research_runs(owner_id, project_id, requested_at);

CREATE TABLE IF NOT EXISTS evidence_records (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  research_run_id TEXT NOT NULL REFERENCES research_runs(id) ON DELETE CASCADE,
  source_id TEXT NOT NULL REFERENCES source_registry(id),
  source_organization TEXT NOT NULL,
  source_title TEXT NOT NULL,
  source_url TEXT NOT NULL,
  source_passage TEXT NOT NULL DEFAULT '',
  data_reference TEXT NOT NULL DEFAULT '',
  publication_date TEXT,
  data_period TEXT,
  retrieved_at TEXT NOT NULL,
  last_verified_at TEXT,
  country_applicability TEXT NOT NULL DEFAULT '[]',
  industry_applicability TEXT NOT NULL DEFAULT '[]',
  product_applicability TEXT NOT NULL DEFAULT '',
  evidence_category TEXT NOT NULL,
  module_key TEXT NOT NULL DEFAULT '',
  confidence_label TEXT NOT NULL CHECK (confidence_label IN ('strong_supporting_evidence', 'limited_supporting_evidence', 'conflicting_evidence', 'unverified')),
  limitations TEXT NOT NULL DEFAULT '',
  source_version TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS evidence_records_research_idx ON evidence_records(owner_id, project_id, research_run_id);

CREATE TABLE IF NOT EXISTS research_findings (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  research_run_id TEXT NOT NULL REFERENCES research_runs(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  finding_type TEXT NOT NULL CHECK (finding_type IN ('verified', 'estimate', 'recommendation', 'missing_information', 'conflicting_evidence', 'unverified')),
  confidence_label TEXT NOT NULL CHECK (confidence_label IN ('strong_supporting_evidence', 'limited_supporting_evidence', 'conflicting_evidence', 'unverified')),
  limitation TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS research_findings_research_idx ON research_findings(owner_id, project_id, research_run_id, category);

CREATE TABLE IF NOT EXISTS finding_evidence (
  finding_id TEXT NOT NULL REFERENCES research_findings(id) ON DELETE CASCADE,
  evidence_id TEXT NOT NULL REFERENCES evidence_records(id) ON DELETE CASCADE,
  PRIMARY KEY (finding_id, evidence_id)
);

CREATE TABLE IF NOT EXISTS source_retrieval_logs (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  research_run_id TEXT NOT NULL REFERENCES research_runs(id) ON DELETE CASCADE,
  source_id TEXT NOT NULL REFERENCES source_registry(id),
  retrieval_url TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('success', 'failed', 'timeout', 'invalid_response')),
  http_status INTEGER,
  retrieved_at TEXT NOT NULL,
  duration_ms INTEGER NOT NULL DEFAULT 0,
  error_message TEXT
);

CREATE INDEX IF NOT EXISTS source_retrieval_logs_research_idx ON source_retrieval_logs(research_run_id, source_id);

CREATE TABLE IF NOT EXISTS research_modules (
  key TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS source_module_coverage (
  source_id TEXT NOT NULL REFERENCES source_registry(id) ON DELETE CASCADE,
  module_key TEXT NOT NULL REFERENCES research_modules(key) ON DELETE CASCADE,
  industry_category_key TEXT,
  business_model TEXT,
  origin_country TEXT,
  destination_country TEXT,
  coverage_status TEXT NOT NULL CHECK (coverage_status IN ('integrated', 'partial', 'official_guidance_only', 'unavailable', 'not_relevant')),
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (source_id, module_key, industry_category_key, business_model, origin_country, destination_country)
);

CREATE INDEX IF NOT EXISTS source_module_coverage_lookup_idx ON source_module_coverage(module_key, industry_category_key, business_model, origin_country, destination_country);
`

export function createDatabase(databasePath: string): Db {
  if (databasePath !== ':memory:') mkdirSync(dirname(databasePath), { recursive: true })
  const database = new Database(databasePath)
  database.pragma('journal_mode = WAL')
  database.pragma('foreign_keys = ON')
  database.exec(schema)
  migrateUniversalClassification(database)
  seedCatalogs(database)
  seedSources(database)
  seedModuleCoverage(database)
  return database
}

function addColumnIfMissing(database: Db, table: string, column: string, definition: string): void {
  const columns = database.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>
  if (!columns.some((item) => item.name === column)) database.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`)
}

function migrateUniversalClassification(database: Db): void {
  addColumnIfMissing(database, 'businesses', 'industry_category_key', 'TEXT')
  addColumnIfMissing(database, 'businesses', 'specific_industry', "TEXT NOT NULL DEFAULT ''")
  addColumnIfMissing(database, 'businesses', 'business_model', "TEXT NOT NULL DEFAULT ''")
  addColumnIfMissing(database, 'projects', 'industry_category_key', 'TEXT')
  addColumnIfMissing(database, 'projects', 'business_model', "TEXT NOT NULL DEFAULT ''")
  addColumnIfMissing(database, 'projects', 'offering_description', "TEXT NOT NULL DEFAULT ''")
  addColumnIfMissing(database, 'evidence_records', 'module_key', "TEXT NOT NULL DEFAULT ''")
}

const industryCatalog = [
  ['fashion_apparel', 'Fashion and apparel', 'Clothing, textiles and apparel businesses.'],
  ['footwear_accessories', 'Footwear and accessories', 'Shoes, bags, jewelry and fashion accessories.'],
  ['beauty_personal_care', 'Beauty and personal care', 'Beauty, cosmetics, skincare and personal care.'],
  ['food_beverages', 'Food and beverages', 'Food, drinks, ingredients and hospitality products.'],
  ['agriculture', 'Agriculture', 'Farming, agricultural products and agritech activities.'],
  ['technology_electronics', 'Technology and electronics', 'Hardware, devices and technology products.'],
  ['software_saas', 'Software and SaaS', 'Software products, platforms and subscription services.'],
  ['professional_consulting', 'Professional and consulting services', 'Advisory, legal, financial and specialist services.'],
  ['web_digital_agencies', 'Web development and digital agencies', 'Web, engineering, design and digital agency services.'],
  ['marketing_creative', 'Marketing and creative services', 'Marketing, media, content and creative services.'],
  ['home_furniture', 'Home and furniture', 'Furniture, interiors and household products.'],
  ['industrial_manufacturing', 'Industrial and manufacturing', 'Industrial goods, equipment and manufacturing.'],
  ['health_wellness_products', 'Health and wellness products', 'Health, wellness and related consumer products.'],
  ['education_training', 'Education and training', 'Education, courses, training and learning services.'],
  ['other_businesses', 'Other businesses', 'A legitimate business that does not fit another category.'],
] as const

const modelCatalog = [
  ['physical_products', 'Physical products', 'Goods that are manufactured, sold or shipped.'],
  ['digital_products', 'Digital products', 'Downloadable or electronically delivered products.'],
  ['software_saas', 'Software and SaaS', 'Software products or subscription platforms.'],
  ['professional_services', 'Professional services', 'Expert, advisory or consulting services.'],
  ['digital_services', 'Digital services', 'Services delivered primarily online.'],
  ['manufacturing', 'Manufacturing', 'Manufacturing or contract production.'],
  ['import_distribution', 'Import and distribution', 'Import, wholesale or distribution activities.'],
  ['export_business', 'Export business', 'Businesses primarily exporting goods or services.'],
  ['other', 'Other business model', 'A valid model not covered by the initial options.'],
] as const

const researchModuleCatalog = [
  ['market_demand', 'Market demand and opportunity', 'Demand signals and opportunity evidence.'],
  ['market_size_growth', 'Market size and industry growth', 'Market size, growth and industry context.'],
  ['competitor_research', 'Competitor research', 'Identifiable competitors and competitive context.'],
  ['customer_insights', 'Consumer and customer insights', 'Customer segments, behavior and needs.'],
  ['trade_statistics', 'Trade statistics', 'Product or service trade activity.'],
  ['import_export', 'Import and export information', 'Import, export and customs information.'],
  ['regulatory_compliance', 'Regulatory and compliance research', 'Regulatory obligations and compliance requirements.'],
  ['market_entry_obligations', 'Business registration and market-entry obligations', 'Market-entry and registration requirements.'],
  ['tax_financial', 'Tax and financial considerations', 'Tax, financial and payment considerations.'],
  ['pricing_profitability', 'Pricing and profitability', 'Pricing, margins and profitability context.'],
  ['logistics_shipping', 'Logistics and shipping', 'Physical logistics, shipping and fulfillment.'],
  ['digital_service_requirements', 'Digital service delivery requirements', 'Digital delivery, data and service requirements.'],
  ['market_entry_recommendations', 'Market-entry recommendations', 'Recommendations based only on saved evidence.'],
] as const

function seedCatalogs(database: Db): void {
  const now = new Date().toISOString()
  const categoryInsert = database.prepare('INSERT OR IGNORE INTO industry_categories (key, label, description, is_active, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)')
  for (const item of industryCatalog) categoryInsert.run(...item, now, now)
  const modelInsert = database.prepare('INSERT OR IGNORE INTO business_models (key, label, description, is_active, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)')
  for (const item of modelCatalog) modelInsert.run(...item, now, now)
  const moduleInsert = database.prepare('INSERT OR IGNORE INTO research_modules (key, label, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
  for (const item of researchModuleCatalog) moduleInsert.run(...item, now, now)
  database.prepare("UPDATE businesses SET industry_category_key = 'beauty_personal_care' WHERE industry_category_key IS NULL AND lower(industry) LIKE '%cosmetic%'").run()
  database.prepare("UPDATE businesses SET industry_category_key = 'beauty_personal_care' WHERE industry_category_key IS NULL AND lower(industry) LIKE '%skincare%'").run()
  database.prepare("UPDATE projects SET industry_category_key = 'beauty_personal_care' WHERE industry_category_key IS NULL AND (lower(industry) LIKE '%cosmetic%' OR lower(industry) LIKE '%skincare%')").run()
}

function seedSources(database: Db): void {
  const now = new Date().toISOString()
  const sources = [
    ['world_bank_wdi', 'World Bank', 'World Development Indicators', 'https://data.worldbank.org/', 'world_bank_indicators', 'economic_data', 'integrated', '[]', '["all_industries"]', 'https://datahelpdesk.worldbank.org/knowledgebase/articles/889392-about-the-indicators-api', 'Public API integration for country-level economic indicators. Not product-specific demand, trade, competitor or regulatory data.'],
    ['un_comtrade', 'United Nations Statistics Division', 'UN Comtrade', 'https://comtradeapi.un.org/', null, 'trade_data', 'evaluated', '[]', '["all_industries"]', 'https://comtradeapi.un.org/', 'Candidate trade-data source; not integrated in this milestone.'],
    ['health_canada', 'Health Canada', 'Health Canada', 'https://www.canada.ca/en/health-canada.html', null, 'regulatory', 'evaluated', '["CA"]', '["all_industries"]', 'https://www.canada.ca/en/health-canada/services/drugs-health-products/cosmetics.html', 'Official source evaluated; not integrated in this milestone.'],
    ['uk_government', 'UK Government', 'Office for Product Safety and Standards', 'https://www.gov.uk/government/organisations/office-for-product-safety-and-standards', null, 'regulatory', 'evaluated', '["GB"]', '["all_industries"]', 'https://www.gov.uk/government/organisations/office-for-product-safety-and-standards', 'Official source evaluated; not integrated in this milestone.'],
    ['european_commission', 'European Commission', 'European Commission', 'https://commission.europa.eu/', null, 'regulatory', 'evaluated', '["AT","BE","BG","HR","CY","CZ","DK","EE","FI","FR","DE","GR","HU","IE","IT","LV","LT","LU","MT","NL","PL","PT","RO","SK","SI","ES","SE"]', '["all_industries"]', 'https://eur-lex.europa.eu/', 'Official source evaluated; not integrated in this milestone.'],
    ['nepc', 'Nigerian Export Promotion Council', 'Nigerian Export Promotion Council', 'https://nepc.gov.ng/', null, 'trade_support', 'evaluated', '["NG"]', '["all_industries"]', 'https://nepc.gov.ng/', 'Official source evaluated; not integrated in this milestone.'],
  ]
  const insert = database.prepare('INSERT OR IGNORE INTO source_registry (id, organization, title, source_url, adapter_key, source_type, integration_status, supported_countries, supported_industries, api_documentation_url, usage_notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
  for (const source of sources) insert.run(...source, now, now)
  database.prepare("UPDATE source_registry SET supported_industries = '[\"all_industries\"]' WHERE id IN ('world_bank_wdi', 'un_comtrade', 'health_canada', 'uk_government', 'european_commission', 'nepc')").run()
}

function seedModuleCoverage(database: Db): void {
  const now = new Date().toISOString()
  const worldBank = database.prepare('INSERT OR IGNORE INTO source_module_coverage (source_id, module_key, industry_category_key, business_model, origin_country, destination_country, coverage_status, notes, created_at, updated_at) VALUES (?, ?, NULL, NULL, NULL, NULL, ?, ?, ?, ?)')
  worldBank.run('world_bank_wdi', 'market_size_growth', 'partial', 'World Bank indicators provide general country-level economic context, not industry-specific market size.', now, now)
  worldBank.run('world_bank_wdi', 'market_demand', 'partial', 'Country-level population and GDP context only; no product or service demand claim is made.', now, now)
}

export function closeDatabase(database: Db): void {
  database.close()
}
