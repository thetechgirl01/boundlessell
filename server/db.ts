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
`

export function createDatabase(databasePath: string): Db {
  if (databasePath !== ':memory:') mkdirSync(dirname(databasePath), { recursive: true })
  const database = new Database(databasePath)
  database.pragma('journal_mode = WAL')
  database.pragma('foreign_keys = ON')
  database.exec(schema)
  seedSources(database)
  return database
}

function seedSources(database: Db): void {
  const now = new Date().toISOString()
  const sources = [
    ['world_bank_wdi', 'World Bank', 'World Development Indicators', 'https://data.worldbank.org/', 'world_bank_indicators', 'economic_data', 'integrated', '["NG","CA","GB"]', '["cosmetics_and_skincare"]', 'https://datahelpdesk.worldbank.org/knowledgebase/articles/889392-about-the-indicators-api', 'Public API integration for country-level economic indicators. Not product-specific trade or competitor data.'],
    ['un_comtrade', 'United Nations Statistics Division', 'UN Comtrade', 'https://comtradeapi.un.org/', null, 'trade_data', 'evaluated', '[]', '["cosmetics_and_skincare"]', 'https://comtradeapi.un.org/', 'Candidate trade-data source; not integrated in this milestone.'],
    ['health_canada', 'Health Canada', 'Health Canada', 'https://www.canada.ca/en/health-canada.html', null, 'regulatory', 'evaluated', '["CA"]', '["cosmetics_and_skincare"]', 'https://www.canada.ca/en/health-canada/services/drugs-health-products/cosmetics.html', 'Official regulatory source reserved for the compliance milestone.'],
    ['uk_government', 'UK Government', 'Office for Product Safety and Standards', 'https://www.gov.uk/government/organisations/office-for-product-safety-and-standards', null, 'regulatory', 'evaluated', '["GB"]', '["cosmetics_and_skincare"]', 'https://www.gov.uk/government/organisations/office-for-product-safety-and-standards', 'Official source evaluated; not integrated in this milestone.'],
    ['european_commission', 'European Commission', 'European Commission', 'https://commission.europa.eu/', null, 'regulatory', 'evaluated', '["AT","BE","BG","HR","CY","CZ","DK","EE","FI","FR","DE","GR","HU","IE","IT","LV","LT","LU","MT","NL","PL","PT","RO","SK","SI","ES","SE"]', '["cosmetics_and_skincare"]', 'https://eur-lex.europa.eu/', 'Official source evaluated; not integrated in this milestone.'],
    ['nepc', 'Nigerian Export Promotion Council', 'Nigerian Export Promotion Council', 'https://nepc.gov.ng/', null, 'trade_support', 'evaluated', '["NG"]', '["cosmetics_and_skincare"]', 'https://nepc.gov.ng/', 'Official source evaluated; not integrated in this milestone.'],
  ]
  const insert = database.prepare('INSERT OR IGNORE INTO source_registry (id, organization, title, source_url, adapter_key, source_type, integration_status, supported_countries, supported_industries, api_documentation_url, usage_notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
  for (const source of sources) insert.run(...source, now, now)
}

export function closeDatabase(database: Db): void {
  database.close()
}
