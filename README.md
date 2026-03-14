# ValuStrategy Terminal v4.0

A Bloomberg-style financial intelligence platform for corporate valuation, financial modelling, and strategic analysis — **powered by Claude AI** for real-time data fetching.

![ValuStrategy Terminal](https://img.shields.io/badge/version-4.0.0-bd93f9?style=flat-square&labelColor=0a0a0b)
![React](https://img.shields.io/badge/React-19-61dafb?style=flat-square&labelColor=0a0a0b)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6?style=flat-square&labelColor=0a0a0b)
![Tailwind](https://img.shields.io/badge/Tailwind-4.1-38bdf8?style=flat-square&labelColor=0a0a0b)
![Claude AI](https://img.shields.io/badge/Claude-Sonnet-bd93f9?style=flat-square&labelColor=0a0a0b)

---

## Features

### 📊 6 Analysis Modules

| Module | Description |
|---|---|
| **Overview** | Company snapshot — price, revenue trend, profitability matrix, moat indicators |
| **Live Data** | AI-fetched real-time market data via Claude Sonnet (P/E, margins, ownership, news, peers) |
| **Financials** | Full income statement across all years with Growth & Ratio tabs |
| **DCF Model** | Interactive 5-year DCF with 6 adjustable assumptions + intrinsic value verdict |
| **Strategy** | Competitive moat analysis, risk matrix, radar scoring, lifecycle positioning |
| **Scenario** | Monte Carlo simulation (up to 10,000 iterations) with probability distribution |

### 🤖 AI-Powered Live Data
The **Live Data** tab queries Claude Sonnet to fetch real financial data including:
- Live price, volume, market cap, 52-week range
- P/E, P/B, EPS, beta, dividend yield
- Gross / operating / net margins, ROE, debt/equity
- 12-month price history chart with 52W reference lines
- News sentiment feed (positive / negative / neutral)
- Analyst consensus rating and target price
- Insider & institutional ownership breakdown
- Peer comparison table

### 🏢 13 Companies Covered
Across 5 sectors (Auto Components, Banking, Financial Services, Entertainment, Software):
- Apollo Tyres, MRF, JK Tyres, CEAT
- HDFC Bank, ICICI Bank
- HDFC AMC, Aditya Birla AMC, Nippon AMC, UTI AMC
- Shree Cements
- Warner Bros. Discovery
- CrowdStrike

---

## Quick Start

### Prerequisites
- Node.js ≥ 18
- An [Anthropic API key](https://console.anthropic.com/) (for Live Data tab)

### Installation

```bash
git clone https://github.com/your-username/valustrategy-terminal.git
cd valustrategy-terminal
npm install
```

### Configuration

```bash
cp .env.example .env.local
```

Edit `.env.local`:
```env
VITE_ANTHROPIC_API_KEY=your_anthropic_api_key_here
```

> ⚠️ **Security Note**: The API key is used directly in the browser for the Live Data feature. For production deployments, proxy API calls through a backend server and never expose your key in client-side code.

### Run

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

---

## Project Structure

```
valustrategy-terminal/
├── src/
│   ├── App.tsx         # Main application — all views and components
│   ├── index.css       # Tailwind v4 theme + terminal design system
│   ├── main.tsx        # React entry point
│   └── data.json       # Company profiles and financial data
├── index.html
├── vite.config.ts
├── tsconfig.json
├── package.json
└── .env.example
```

---

## Tech Stack

| Library | Version | Purpose |
|---|---|---|
| React | 19 | UI framework |
| TypeScript | 5.8 | Type safety |
| Vite | 6 | Build tool |
| Tailwind CSS | 4 | Styling |
| Recharts | 3 | Charts (Area, Bar, Line, Radar, ComposedChart) |
| Motion (Framer) | 12 | Animations |
| Lucide React | 0.546 | Icons |
| Claude API | claude-sonnet-4-20250514 | Live data fetching |

---

## Extending

### Add a Company
Add an entry to `src/data.json` following the existing schema:

```json
{
  "id": "unique-id",
  "name": "Company Name",
  "person": "Analyst Name",
  "region": "India",
  "currency": "INR",
  "ticker": "TICKER.NS",
  "industry": "Sector",
  "lifecycle": "Growth",
  "overview": "Description...",
  "tam": "₹X T (Market)",
  "competitiveAdvantages": ["Advantage 1", "Advantage 2"],
  "strategicPositioning": "Position Label",
  "currentPrice": 1000.00,
  "changePercent": 1.25,
  "financials": {
    "historical": [...],
    "projections": [...]
  }
}
```

### Financial data units
- Indian companies: values in **₹ Lakhs** (100 = ₹1 Cr)
- US companies: values in **USD Millions**

---

## License

MIT — free to use, fork, and deploy.

---

*Built for financial analysts. Data sourced via Yahoo Finance, NSE India, SEC EDGAR, Bloomberg, and Reuters.*
