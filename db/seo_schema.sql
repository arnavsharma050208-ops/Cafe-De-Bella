-- Cafe de Bella — Autonomous AI SEO Engine Database Schema
-- Compatible with PostgreSQL (default) and easily adaptable to Hostinger MySQL 8+.
-- Note: The bundled Express runtime also persists these exact 10 collections in
-- data/seo-store.json for zero-setup Hostinger deployments.

-- 1. Indexable & non-indexable website pages
CREATE TABLE IF NOT EXISTS seo_pages (
  id VARCHAR(120) PRIMARY KEY,
  path VARCHAR(255) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  page_type VARCHAR(40) NOT NULL,
  indexable BOOLEAN NOT NULL DEFAULT TRUE,
  is_legal BOOLEAN NOT NULL DEFAULT FALSE,
  related_item_id VARCHAR(120),
  last_audited_at TIMESTAMP NULL,
  health_score SMALLINT NOT NULL DEFAULT 0,
  content_hash VARCHAR(64) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. Active SEO metadata for every page
CREATE TABLE IF NOT EXISTS seo_metadata (
  id VARCHAR(120) PRIMARY KEY,
  page_id VARCHAR(120) NOT NULL UNIQUE REFERENCES seo_pages(id) ON DELETE CASCADE,
  path VARCHAR(255) NOT NULL,
  seo_title VARCHAR(160) NOT NULL,
  meta_description VARCHAR(320) NOT NULL,
  h1_heading VARCHAR(200) NOT NULL,
  h2_headings JSONB NOT NULL DEFAULT '[]',
  h3_headings JSONB NOT NULL DEFAULT '[]',
  primary_keyword VARCHAR(160) NOT NULL DEFAULT '',
  secondary_keywords JSONB NOT NULL DEFAULT '[]',
  canonical_url VARCHAR(500) NOT NULL,
  robots_directive VARCHAR(40) NOT NULL DEFAULT 'index,follow',
  og_title VARCHAR(160) NOT NULL,
  og_description VARCHAR(320) NOT NULL,
  og_type VARCHAR(30) NOT NULL DEFAULT 'website',
  image_alt VARCHAR(255) NOT NULL DEFAULT '',
  schema_json_ld JSONB NOT NULL DEFAULT '{}',
  version INT NOT NULL DEFAULT 1,
  updated_by VARCHAR(20) NOT NULL DEFAULT 'system',
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 3. Central keyword database (prevents cannibalization)
CREATE TABLE IF NOT EXISTS seo_keywords (
  id VARCHAR(120) PRIMARY KEY,
  keyword VARCHAR(200) NOT NULL UNIQUE,
  intent VARCHAR(40) NOT NULL,
  role VARCHAR(30) NOT NULL,
  assigned_page_id VARCHAR(120) REFERENCES seo_pages(id) ON DELETE SET NULL,
  assigned_path VARCHAR(255),
  source VARCHAR(30) NOT NULL DEFAULT 'ai_research',
  is_cannibalized BOOLEAN NOT NULL DEFAULT FALSE,
  cannibalized_page_ids JSONB NOT NULL DEFAULT '[]',
  search_volume INT NULL,
  keyword_difficulty NUMERIC(5,2) NULL,
  cpc NUMERIC(8,2) NULL,
  current_position NUMERIC(5,2) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 4. Chronological SEO activity & audit logs
CREATE TABLE IF NOT EXISTS seo_audit_logs (
  id VARCHAR(120) PRIMARY KEY,
  page_id VARCHAR(120) REFERENCES seo_pages(id) ON DELETE SET NULL,
  path VARCHAR(255),
  action VARCHAR(80) NOT NULL,
  category VARCHAR(40) NOT NULL,
  summary TEXT NOT NULL,
  actor VARCHAR(20) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 5. Detected technical & content SEO issues (auto-fixed safe vs approval-required)
CREATE TABLE IF NOT EXISTS seo_issues (
  id VARCHAR(120) PRIMARY KEY,
  page_id VARCHAR(120) REFERENCES seo_pages(id) ON DELETE SET NULL,
  path VARCHAR(255) NOT NULL,
  issue_type VARCHAR(80) NOT NULL,
  severity VARCHAR(20) NOT NULL,
  risk_level VARCHAR(20) NOT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  current_value TEXT NOT NULL DEFAULT '',
  proposed_value TEXT NOT NULL DEFAULT '',
  auto_fix_eligible BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(20) NOT NULL DEFAULT 'open',
  detected_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resolved_at TIMESTAMP NULL
);

-- 6. Contextual internal link graph
CREATE TABLE IF NOT EXISTS seo_internal_links (
  id VARCHAR(120) PRIMARY KEY,
  source_path VARCHAR(255) NOT NULL,
  source_title VARCHAR(200) NOT NULL,
  target_path VARCHAR(255) NOT NULL,
  target_title VARCHAR(200) NOT NULL,
  anchor_text VARCHAR(200) NOT NULL,
  context_type VARCHAR(40) NOT NULL,
  is_valid BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 7. Versioned metadata snapshots with one-click restore
CREATE TABLE IF NOT EXISTS seo_optimization_history (
  id VARCHAR(120) PRIMARY KEY,
  page_id VARCHAR(120) NOT NULL REFERENCES seo_pages(id) ON DELETE CASCADE,
  path VARCHAR(255) NOT NULL,
  version INT NOT NULL,
  actor VARCHAR(20) NOT NULL,
  reason VARCHAR(255) NOT NULL,
  previous_snapshot JSONB NOT NULL,
  new_snapshot JSONB NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 8. Scheduled & manual background job execution log
CREATE TABLE IF NOT EXISTS seo_automation_jobs (
  id VARCHAR(120) PRIMARY KEY,
  cadence VARCHAR(30) NOT NULL,
  job_name VARCHAR(160) NOT NULL,
  status VARCHAR(20) NOT NULL,
  attempts INT NOT NULL DEFAULT 1,
  max_retries INT NOT NULL DEFAULT 3,
  pages_checked INT NOT NULL DEFAULT 0,
  issues_found INT NOT NULL DEFAULT 0,
  auto_fixes_applied INT NOT NULL DEFAULT 0,
  summary TEXT NOT NULL DEFAULT '',
  error_message TEXT NULL,
  started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  finished_at TIMESTAMP NULL
);

-- 9. Historical internal checklist scores & connected Search Console/GA4 telemetry
CREATE TABLE IF NOT EXISTS seo_performance (
  id VARCHAR(120) PRIMARY KEY,
  date DATE NOT NULL,
  source VARCHAR(40) NOT NULL,
  page_path VARCHAR(255),
  internal_checklist_score SMALLINT NULL,
  clicks INT NULL,
  impressions INT NULL,
  ctr NUMERIC(6,4) NULL,
  avg_position NUMERIC(6,2) NULL,
  organic_sessions INT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 10. AI-generated & SEO-optimized blog posts (structured content blocks)
CREATE TABLE IF NOT EXISTS blog_posts (
  id VARCHAR(120) PRIMARY KEY,
  slug VARCHAR(200) NOT NULL UNIQUE,
  title VARCHAR(200) NOT NULL,
  seo_title VARCHAR(160) NOT NULL,
  meta_description VARCHAR(320) NOT NULL,
  excerpt TEXT NOT NULL,
  category VARCHAR(80) NOT NULL,
  topic_tag VARCHAR(80) NOT NULL,
  author_name VARCHAR(120) NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'review_queue',
  h1_heading VARCHAR(200) NOT NULL,
  sections JSONB NOT NULL DEFAULT '[]',
  primary_keyword VARCHAR(160) NOT NULL,
  secondary_keywords JSONB NOT NULL DEFAULT '[]',
  long_tail_keywords JSONB NOT NULL DEFAULT '[]',
  semantic_keywords JSONB NOT NULL DEFAULT '[]',
  related_queries JSONB NOT NULL DEFAULT '[]',
  search_intent VARCHAR(40) NOT NULL,
  local_keywords JSONB NOT NULL DEFAULT '[]',
  internal_links JSONB NOT NULL DEFAULT '[]',
  image_meta JSONB NOT NULL,
  schema_json_ld JSONB NOT NULL DEFAULT '[]',
  quality_checks JSONB NOT NULL,
  reading_time_minutes SMALLINT NOT NULL DEFAULT 4,
  word_count INT NOT NULL DEFAULT 0,
  published_at TIMESTAMP NULL,
  original_published_at TIMESTAMP NULL,
  last_modified_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_freshness_check_at TIMESTAMP NULL,
  freshness_note TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_seo_issues_status ON seo_issues(status);
CREATE INDEX IF NOT EXISTS idx_seo_keywords_page ON seo_keywords(assigned_page_id);
CREATE INDEX IF NOT EXISTS idx_blog_posts_status ON blog_posts(status);
CREATE INDEX IF NOT EXISTS idx_seo_perf_date ON seo_performance(date);
