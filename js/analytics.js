/**
 * analytics.js — Local financial analysis engine
 * Runs entirely in browser, no API needed.
 */

const Analytics = (() => {

  const fmt = (n) => '₹' + Math.round(n).toLocaleString('en-IN');

  /* ── Monthly summary ── */
  function monthlySummary(ym) {
    const txs = Store.Transactions.byMonth(ym);
    const debits  = txs.filter(t => t.type === 'dr');
    const credits = txs.filter(t => t.type === 'cr');

    const totalSpend  = debits.reduce((s, t) => s + t.amount, 0);
    const totalCredit = credits.reduce((s, t) => s + t.amount, 0);

    const byCategory = {};
    for (const t of debits) {
      byCategory[t.tag] = (byCategory[t.tag] || 0) + t.amount;
    }

    return { ym, totalSpend, totalCredit, byCategory, txCount: txs.length };
  }

  /* ── All months summary ── */
  function allMonthsSummary() {
    return Store.Transactions.months().map(monthlySummary);
  }

  /* ── Category totals (all time) ── */
  function categoryTotals() {
    const txs = Store.Transactions.all().filter(t => t.type === 'dr');
    const cats = {};
    for (const t of txs) {
      cats[t.tag] = (cats[t.tag] || 0) + t.amount;
    }
    return Object.entries(cats)
      .map(([tag, amount]) => ({ tag, amount }))
      .sort((a, b) => b.amount - a.amount);
  }

  /* ── Budget status for current month ── */
  function budgetStatus() {
    const budgets = Store.Budgets.all();
    return budgets.map(b => {
      const spent = Store.Budgets.spentThisMonth(b.category);
      const pct   = b.limit > 0 ? (spent / b.limit) * 100 : 0;
      const status = pct >= 100 ? 'over' : pct >= 80 ? 'warn' : 'ok';
      return { ...b, spent, pct: Math.min(pct, 100), status };
    });
  }

  /* ── EMI summary ── */
  function emiSummary() {
    const active = Store.EMIs.active();
    const total  = active.reduce((s, e) => s + (e.monthlyEmi || 0), 0);
    const totalInterest = active.reduce((e_sum, e) => {
      const rem = Store.EMIs.monthsRemaining(e);
      const totalPay = (e.monthlyEmi || 0) * rem;
      const outstanding = estimateOutstanding(e);
      return e_sum + Math.max(0, totalPay - outstanding);
    }, 0);

    return { active, totalMonthly: total, totalInterest };
  }

  function estimateOutstanding(emi) {
    const rem = Store.EMIs.monthsRemaining(emi);
    const r   = emi.rate / 12 / 100;
    if (!r) return (emi.monthlyEmi || 0) * rem;
    const pv = (emi.monthlyEmi || 0) * (1 - Math.pow(1 + r, -rem)) / r;
    return pv;
  }

  /* ── Month-over-month change ── */
  function momChange(category) {
    const months = Store.Transactions.months();
    if (months.length < 2) return null;
    const curr = monthlySummary(months[0]);
    const prev = monthlySummary(months[1]);
    const a = curr.byCategory[category] || 0;
    const b = prev.byCategory[category] || 0;
    if (!b) return null;
    return ((a - b) / b) * 100;
  }

  /* ── Top merchants ── */
  function topMerchants(n = 10) {
    const txs = Store.Transactions.all().filter(t => t.type === 'dr');
    const map = {};
    for (const t of txs) {
      const key = normalizeMerchant(t.name);
      map[key] = (map[key] || 0) + t.amount;
    }
    return Object.entries(map)
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, n);
  }

  function normalizeMerchant(name) {
    return name
      .replace(/PYU\*|PTM\*|RSP\*|IND\*/gi, '')
      .replace(/Bangalore|BANGAL?ORE|GURGAON|BENGALURU|MUMBAI|DELHI/gi, '')
      .replace(/\s+/g, ' ')
      .trim()
      .split(' ').slice(0, 3).join(' ');
  }

  /* ── Projected next bill (CC) ── */
  function projectedNextBill() {
    const emiTotal = Store.EMIs.totalMonthly();
    const months = Store.Transactions.months();
    if (!months.length) return { emiTotal, foodAvg: 0, grocAvg: 0, total: emiTotal };

    // Average food/grocery from last 2 months
    const recent = months.slice(0, 2).map(ym => monthlySummary(ym));
    const foodAvg  = avg(recent.map(m => m.byCategory['food']  || 0));
    const grocAvg  = avg(recent.map(m => m.byCategory['grocery'] || 0));
    const otherAvg = avg(recent.map(m => {
      const ex = (m.byCategory['food'] || 0) +
                 (m.byCategory['grocery'] || 0) +
                 (m.byCategory['emi'] || 0);
      return Math.max(0, m.totalSpend - ex);
    }));

    const total = emiTotal + foodAvg + grocAvg + otherAvg;
    return { emiTotal, foodAvg, grocAvg, otherAvg, total };
  }

  function avg(arr) {
    return arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : 0;
  }

  /* ── Local AI insights (rule-based) ── */
  function localInsights() {
    const insights = [];
    const months = Store.Transactions.months();
    if (!months.length) return insights;

    const curr = monthlySummary(months[0]);
    const prev = months.length > 1 ? monthlySummary(months[1]) : null;

    // Food spend check
    const foodSpend = curr.byCategory['food'] || 0;
    if (foodSpend > 15000) {
      insights.push({
        type: 'warn',
        text: `Food delivery spend is ${fmt(foodSpend)} this month. Cooking 4 meals/week could save ~${fmt(foodSpend * 0.4)}.`,
      });
    }

    // EMI burden
    const emiTotal = Store.EMIs.totalMonthly();
    if (emiTotal > 0) {
      const burden = (emiTotal / curr.totalSpend) * 100;
      if (burden > 40) {
        insights.push({
          type: 'alert',
          text: `EMIs are ${burden.toFixed(0)}% of total spend (${fmt(emiTotal)}/mo). Financial advisors recommend keeping this below 40%.`,
        });
      }
    }

    // MoM food increase
    if (prev) {
      const prevFood = prev.byCategory['food'] || 0;
      if (prevFood > 0) {
        const chg = ((foodSpend - prevFood) / prevFood) * 100;
        if (chg > 20) {
          insights.push({
            type: 'warn',
            text: `Food spend increased ${chg.toFixed(0)}% vs last month (${fmt(prevFood)} → ${fmt(foodSpend)}).`,
          });
        }
      }
    }

    // Credit utilisation
    // (Derived from transaction data if available)
    const creditTx = Store.Transactions.all()
      .filter(t => t.tag === 'credit' && /cc payment|bill payment/i.test(t.name));
    if (creditTx.length === 0 && emiTotal > 0) {
      insights.push({
        type: 'info',
        text: `You have ${Store.EMIs.active().length} active EMI loan(s) totalling ${fmt(emiTotal)}/month. Pay bills in full each cycle to avoid interest.`,
      });
    }

    // Swiggy specific
    const swiggySpend = Store.Transactions.all()
      .filter(t => /swiggy/i.test(t.name) && t.type === 'dr')
      .reduce((s, t) => s + t.amount, 0);
    if (swiggySpend > 5000) {
      insights.push({
        type: 'info',
        text: `Total Swiggy spend across all data: ${fmt(swiggySpend)}. Consider Swiggy One membership to save on delivery fees.`,
      });
    }

    // Good: bill paid on time
    const billPaid = Store.Transactions.all()
      .some(t => /cc payment|bill payment/i.test(t.name) && t.type === 'cr');
    if (billPaid) {
      insights.push({
        type: 'good',
        text: 'Credit card bill was paid in full — no interest charged. Keep it up for a healthy CIBIL score.',
      });
    }

    return insights.slice(0, 5);
  }

  /* ── Build context summary for Claude API ── */
  function buildAiContext() {
    const months = Store.Transactions.months();
    const summaries = months.slice(0, 3).map(monthlySummary);
    const emis = Store.EMIs.active();
    const cats = categoryTotals().slice(0, 8);
    const topM = topMerchants(8);
    const proj = projectedNextBill();

    return `You are a personal finance advisor analyzing the user's Indian credit card and bank data.

FINANCIAL SUMMARY:
Monthly data (most recent first):
${summaries.map(s =>
  `• ${s.ym}: Spent ₹${Math.round(s.totalSpend).toLocaleString('en-IN')} | ` +
  Object.entries(s.byCategory)
    .sort((a,b) => b[1]-a[1])
    .slice(0,5)
    .map(([k,v]) => `${k}: ₹${Math.round(v).toLocaleString('en-IN')}`)
    .join(', ')
).join('\n')}

ACTIVE EMIs (${emis.length} loans, ₹${Math.round(Store.EMIs.totalMonthly()).toLocaleString('en-IN')}/month total):
${emis.map(e =>
  `• ${e.name}: ₹${Math.round(e.monthlyEmi).toLocaleString('en-IN')}/mo @ ${e.rate}% for ${e.tenureMonths}mo (${Store.EMIs.monthsRemaining(e)} months left)`
).join('\n') || '• None'}

TOP SPENDING CATEGORIES (all time):
${cats.map(c => `• ${c.tag}: ₹${Math.round(c.amount).toLocaleString('en-IN')}`).join('\n')}

TOP MERCHANTS:
${topM.map(m => `• ${m.name}: ₹${Math.round(m.amount).toLocaleString('en-IN')}`).join('\n')}

PROJECTED NEXT BILL: ~₹${Math.round(proj.total).toLocaleString('en-IN')}
  EMIs: ₹${Math.round(proj.emiTotal).toLocaleString('en-IN')}
  Food (avg): ₹${Math.round(proj.foodAvg).toLocaleString('en-IN')}
  Groceries (avg): ₹${Math.round(proj.grocAvg).toLocaleString('en-IN')}
  Other: ₹${Math.round(proj.otherAvg || 0).toLocaleString('en-IN')}

User is based in Bangalore, India. Currency is INR (₹).
Be specific, concise, and actionable. Use bullet points. Reference actual numbers.`;
  }

  return {
    monthlySummary,
    allMonthsSummary,
    categoryTotals,
    budgetStatus,
    emiSummary,
    projectedNextBill,
    topMerchants,
    localInsights,
    buildAiContext,
    fmt,
    momChange,
  };
})();
