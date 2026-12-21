# FinPilot

### Financial Intelligence & Investment Analytics Platform

FinPilot is a full-stack financial research and education application that helps users understand stock movements, analyse portfolio risk and explore hypothetical investment scenarios.

## Key Features

- Portfolio tracking, historical returns and risk analytics
- NSE stock discovery, watchlists and price alerts
- Evidence-based stock movement analysis with market, sector and news context
- Interactive stock comparison
- What-If portfolio simulator
- CSV and PDF portfolio statements
- Context-aware financial assistant and Teacher Mode
- 14 curated quiz topics with 37 practice questions
- Time Machine: 12 illustrated financial adventures, each with six chapters and twelve investment decisions

## Technology Stack

React | TypeScript | Vite | Tailwind CSS | Node.js | Express | PostgreSQL | Docker | LangGraph

## Architecture

React frontend communicates with Express REST APIs.
PostgreSQL stores user accounts, holdings, watchlists,
alerts and learning progress. Data services retrieve
available market information, while deterministic
analytics compute portfolio and simulation results.

The assistant supports no-key data mode and optional
hosted language models.

## Local Setup

Requires Node.js 24 and Docker.

Copy backend/.env.example to backend/.env and configure
a unique JWT_SECRET. Keep credentials private.

Start PostgreSQL:
    docker compose --env-file backend/.env up -d

Backend:
    cd backend
    npm ci --ignore-scripts
    npm start

Frontend (in a separate terminal):
    cd frontend
    npm ci --ignore-scripts
    npm run dev

Open http://localhost:5173.

Company search requires an authorized company metadata
CSV at database/india_stock_metadata.csv with columns
name,ticker,market,sector. This dataset is intentionally
not redistributed.

## Testing

- 104 automated backend tests passed
- Frontend production build passed
- Fixture-based browser smoke testing
- Production dependency audits reported zero known
  vulnerabilities at the time of verification

## Limitations

This is a local educational prototype, not a production
trading service. Quotes may be delayed or unavailable.
Official filing retrieval requires authorized access.
Market-data redistribution rights must be verified.
Teacher Mode currently supports curated English content.
Simulations use hypothetical prices and do not predict
future returns.

## Author

Gayathri Yerraballi
