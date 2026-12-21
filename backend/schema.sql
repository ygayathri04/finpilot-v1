-- FinPilot core schema. Safe to re-run (idempotent). Apply with: npm run migrate

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT;

CREATE TABLE IF NOT EXISTS portfolios (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS holdings (
    id SERIAL PRIMARY KEY,
    portfolio_id INTEGER REFERENCES portfolios(id) ON DELETE CASCADE,
    symbol VARCHAR(20) NOT NULL,
    quantity DECIMAL(12,4) NOT NULL CHECK (quantity > 0),
    average_price DECIMAL(12,2) NOT NULL CHECK (average_price >= 0),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_holdings_portfolio ON holdings(portfolio_id);

CREATE TABLE IF NOT EXISTS watchlist (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    symbol VARCHAR(20) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, symbol)
);

-- Existing app code reads company_metadata (see database/import_company_metadata.py).
CREATE TABLE IF NOT EXISTS company_metadata (
    symbol VARCHAR(30) PRIMARY KEY,
    company_name TEXT,
    macro_sector TEXT,
    sector TEXT,
    industry TEXT,
    basic_industry TEXT,
    last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_company_name ON company_metadata (lower(company_name));

-- Price alerts. Types: price_above, price_below, change_above, change_below.
-- baseline_price is the previous close at creation time (used for change_* alerts' reference only in UI);
-- change_* alerts compare against the quote's own previous close.
CREATE TABLE IF NOT EXISTS alerts (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    symbol VARCHAR(20) NOT NULL,
    alert_type VARCHAR(30) NOT NULL,
    target_value DECIMAL(14,4),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    triggered_at TIMESTAMP,
    last_checked_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE alerts ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE alerts ADD COLUMN IF NOT EXISTS triggered_at TIMESTAMP;
ALTER TABLE alerts ADD COLUMN IF NOT EXISTS last_checked_at TIMESTAMP;
ALTER TABLE alerts ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
CREATE INDEX IF NOT EXISTS idx_alerts_active ON alerts(is_active) WHERE is_active;

-- A saved alert is not a notification: the worker inserts a row here when an alert actually fires.
CREATE TABLE IF NOT EXISTS notifications (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    alert_id INTEGER REFERENCES alerts(id) ON DELETE SET NULL,
    symbol VARCHAR(20) NOT NULL,
    message TEXT NOT NULL,
    price DECIMAL(14,4),
    data_date DATE,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read, created_at DESC);

CREATE TABLE IF NOT EXISTS learning_progress (
 user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 scenario INTEGER NOT NULL CHECK (scenario BETWEEN 0 AND 2),
 score INTEGER NOT NULL CHECK (score BETWEEN 0 AND 3),
 PRIMARY KEY(user_id, scenario)
);

CREATE TABLE IF NOT EXISTS learning_sessions (
 user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
 kind TEXT NOT NULL CHECK(kind IN ('game','teacher')), state JSONB NOT NULL,
 PRIMARY KEY(user_id,kind)
);

CREATE TABLE IF NOT EXISTS concept_mastery (
 user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 topic TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, correct INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY(user_id,topic)
);
CREATE TABLE IF NOT EXISTS adaptive_questions (
 id BIGSERIAL PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 payload JSONB NOT NULL, answered BOOLEAN NOT NULL DEFAULT FALSE, created_at TIMESTAMPTZ DEFAULT now()
);

-- Fixed 9: non-destructive recovery and session revocation migration.
ALTER TABLE users ADD COLUMN IF NOT EXISTS mobile VARCHAR(20);
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS session_version INTEGER NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS account_codes (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose VARCHAR(20) NOT NULL CHECK (purpose IN ('verify','reset')),
  code_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  issued_at TIMESTAMPTZ NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  send_count INTEGER NOT NULL DEFAULT 1,
  window_start TIMESTAMPTZ NOT NULL,
  consumed BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY(user_id,purpose)
);

-- Fixed-11: separate story missions; existing teacher/game saves remain intact.
CREATE TABLE IF NOT EXISTS adventure_sessions (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  state JSONB NOT NULL
);
