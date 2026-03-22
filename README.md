# FinWise — Personal Finance Intelligence

A local-first personal finance web app. No server, no backend, no signup.
Open `index.html` in any browser and you're running.

---

## Quick start

```
finwise/
├── index.html          ← open this
├── css/
│   └── main.css
├── js/
│   ├── store.js        ← localStorage data layer
│   ├── parser.js       ← PDF / CSV statement parser
│   ├── analytics.js    ← analysis engine (local, no API)
│   ├── ui.js           ← shared helpers, demo data
│   └── dashboard.js    ← dashboard page logic
└── pages/
    ├── upload.html     ← import statements
    ├── transactions.html
    ├── emis.html       ← EMI tracker
    ├── budget.html     ← budget goals
    ├── insights.html   ← AI chat (Claude API)
    └── settings.html
```

**To run:** Double-click `index.html`. Or load demo data to explore immediately.

---

## Features

### Upload & Parse
- Drag-and-drop PDF or CSV
- Auto-detects HDFC Credit Card, HDFC Bank Account statements
- Generic CSV (any bank with date/description/debit/credit columns)
- Deduplicates transactions on re-import
- All parsing done in your browser via PDF.js

### Dashboard
- Monthly spend, EMI burden, food spend, projected next bill
- Cash flow bar chart (monthly or by category)
- Spend breakdown donut
- Recent transactions
- Local AI insights (rule-based, no API needed)

### Transactions
- Full searchable, filterable transaction list
- Filter by month, tag (EMI, food, grocery, fee, credit, rent)
- Source tracking per import

### EMI Tracker
- Add any EMI loan manually
- Live EMI calculator (principal × rate × tenure)
- Progress bars, months remaining, outstanding principal
- 8-month stacked repayment schedule chart

### Budget
- Set monthly limits per category
- Real-time vs-budget progress bars (green/amber/red)
- Over-budget alerts
- Savings opportunity calculator

### AI Insights
- Chat interface powered by Claude API (claude-sonnet-4)
- Your financial summary is sent as context — not raw transactions
- Quick prompt shortcuts
- Falls back to local rule-based analysis without an API key

### Settings
- Claude API key (stored in localStorage, never sent anywhere except Anthropic)
- Export all data as JSON
- Clear all data

---

## Adding your Claude API key

1. Go to [console.anthropic.com](https://console.anthropic.com)
2. Create an API key
3. Open FinWise → Settings → paste the key
4. Go to AI Insights and start chatting

The key is stored only in your browser. When you ask a question, a summary of your financial data (totals by category, EMI list, projections — not individual transactions) is sent to Anthropic's API.

---

## Supported statement formats

| Bank | Format | Notes |
|---|---|---|
| HDFC Credit Card | PDF | Download "Duplicate Statement" from NetBanking |
| HDFC Bank Account | PDF | Account statement PDF |
| Any bank | CSV | Needs: Date, Description, Debit, Credit columns |

---

## Privacy

- Zero backend. Everything runs in your browser.
- Data stored in `localStorage` — cleared when you clear browser data.
- AI queries send only aggregated summaries (not raw transactions) to Anthropic, using **your own API key**.
- No analytics, no tracking, no cookies.
