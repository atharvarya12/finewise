/**
 * dashboard.js — Main dashboard page logic
 */

let cashflowChartInst = null;
let breakdownChartInst = null;

document.addEventListener('DOMContentLoaded', () => {
  const txs = Store.Transactions.all();
  if (txs.length === 0) {
    document.getElementById('emptyState').classList.remove('hidden');
    document.getElementById('dashContent').classList.add('hidden');
    return;
  }

  document.getElementById('emptyState').classList.add('hidden');
  document.getElementById('dashContent').classList.remove('hidden');

  renderMetrics();
  renderCashflowChart('month');
  renderBreakdownChart();
  renderRecentTx();
  renderEmiSummary();
  renderAiSnapshot();
  updateDateRange();
});

function updateDateRange() {
  const months = Store.Transactions.months();
  if (!months.length) return;
  const el = document.getElementById('dateRange');
  const latest = months[0];
  const oldest = months[months.length - 1];
  el.textContent = oldest === latest ? latest : `${oldest} → ${latest}`;
}

function renderMetrics() {
  const months = Store.Transactions.months();
  const curr   = months.length ? Analytics.monthlySummary(months[0]) : null;
  const emis   = Analytics.emiSummary();
  const proj   = Analytics.projectedNextBill();

  const cards = [
    {
      label: 'Total spend (latest month)',
      value: curr ? Analytics.fmt(curr.totalSpend) : '—',
      sub:   curr ? curr.ym : '',
      color: 'red',
    },
    {
      label: 'Monthly EMI burden',
      value: Analytics.fmt(emis.totalMonthly),
      sub:   `${emis.active.length} active loans`,
      color: 'amber',
    },
    {
      label: 'Food & dining',
      value: curr ? Analytics.fmt(curr.byCategory['food'] || 0) : '—',
      sub:   curr ? 'this month' : '',
      color: 'amber',
    },
    {
      label: 'Projected next bill',
      value: Analytics.fmt(proj.total),
      sub:   'estimated',
      color: 'blue',
    },
  ];

  document.getElementById('metricsGrid').innerHTML = cards.map(c => `
    <div class="metric-card ${c.color}">
      <div class="metric-label">${c.label}</div>
      <div class="metric-value">${c.value}</div>
      <div class="metric-change">${c.sub}</div>
    </div>
  `).join('');
}

function renderCashflowChart(mode) {
  const ctx = document.getElementById('cashflowChart').getContext('2d');
  if (cashflowChartInst) { cashflowChartInst.destroy(); }

  if (mode === 'month') {
    const summaries = Analytics.allMonthsSummary().reverse();
    cashflowChartInst = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: summaries.map(s => s.ym),
        datasets: [
          {
            label: 'Spend',
            data: summaries.map(s => s.totalSpend),
            backgroundColor: 'rgba(240,80,80,0.6)',
            borderRadius: 4,
          },
          {
            label: 'Credits',
            data: summaries.map(s => s.totalCredit),
            backgroundColor: 'rgba(64,208,144,0.5)',
            borderRadius: 4,
          },
        ],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: {
          legend: { labels: { color: '#a09e97', boxWidth: 10, boxHeight: 10 } },
          tooltip: { callbacks: { label: ctx => ` ${Analytics.fmt(ctx.parsed.y)}` } },
        },
        scales: {
          x: { ticks: { color: '#5e5c57' }, grid: { display: false } },
          y: { ticks: { color: '#5e5c57', callback: v => '₹' + (v/1000).toFixed(0) + 'k' }, grid: { color: 'rgba(255,255,255,0.04)' } },
        },
      },
    });
  } else {
    const cats = Analytics.categoryTotals();
    cashflowChartInst = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: cats.map(c => c.tag),
        datasets: [{
          label: 'Total spend',
          data: cats.map(c => c.amount),
          backgroundColor: cats.map(c => tagColor(c.tag) + 'bb'),
          borderRadius: 4,
        }],
      },
      options: {
        indexAxis: 'y',
        responsive: true, maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: ctx => ` ${Analytics.fmt(ctx.parsed.x)}` } },
        },
        scales: {
          x: { ticks: { color: '#5e5c57', callback: v => '₹' + (v/1000).toFixed(0) + 'k' }, grid: { color: 'rgba(255,255,255,0.04)' } },
          y: { ticks: { color: '#a09e97' }, grid: { display: false } },
        },
      },
    });
  }
}

function renderBreakdownChart() {
  const months = Store.Transactions.months();
  if (!months.length) return;
  const curr = Analytics.monthlySummary(months[0]);
  const cats = Object.entries(curr.byCategory).sort((a,b) => b[1]-a[1]);
  const ctx = document.getElementById('breakdownChart').getContext('2d');
  if (breakdownChartInst) breakdownChartInst.destroy();

  breakdownChartInst = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: cats.map(c => c[0]),
      datasets: [{
        data: cats.map(c => c[1]),
        backgroundColor: cats.map(c => tagColor(c[0])),
        borderWidth: 0,
        hoverOffset: 6,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      cutout: '65%',
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: ctx => ` ${Analytics.fmt(ctx.parsed)}` } },
      },
    },
  });

  // Build legend
  const total = cats.reduce((s,c) => s + c[1], 0);
  document.getElementById('breakdownLegend').innerHTML = cats.map(c => `
    <div class="legend-item">
      <div class="legend-dot" style="background:${tagColor(c[0])}"></div>
      ${c[0]} <span style="color:var(--text3);margin-left:3px">${((c[1]/total)*100).toFixed(0)}%</span>
    </div>
  `).join('');
}

function renderRecentTx() {
  const recent = [...Store.Transactions.all()]
    .filter(t => t.type === 'dr')
    .sort((a,b) => b.date.localeCompare(a.date))
    .slice(0, 7);

  document.getElementById('recentTxList').innerHTML = recent.length
    ? recent.map(t => `
      <div class="tx-compact-row">
        <div class="tx-compact-left">
          <div class="tx-compact-name">${t.name}</div>
          <div class="tx-compact-meta">
            <span class="tx-compact-date">${t.date}</span>
            ${tagBadge(t.tag)}
          </div>
        </div>
        <div class="tx-compact-amt ${t.type}">
          ${t.type === 'cr' ? '+' : '-'}${Analytics.fmt(t.amount)}
        </div>
      </div>
    `).join('')
    : '<div class="no-data">No transactions</div>';
}

function renderEmiSummary() {
  const { active, totalMonthly } = Analytics.emiSummary();
  if (!active.length) {
    document.getElementById('emiSummary').innerHTML = '<div class="no-data">No active EMIs. <a href="pages/emis.html" style="color:var(--accent)">Add one →</a></div>';
    return;
  }

  const rows = active.slice(0, 4).map(e => {
    const rem = Store.EMIs.monthsRemaining(e);
    const pct = ((e.tenureMonths - rem) / e.tenureMonths) * 100;
    return `
      <div class="emi-widget-row">
        <div>
          <div class="emi-widget-name">${e.name}</div>
          <div class="emi-widget-detail">${e.rate}% · ${rem}mo left</div>
          <div class="prog-bar" style="width:100px;margin-top:4px">
            <div class="prog-fill" style="width:${pct}%;background:var(--amber)"></div>
          </div>
        </div>
        <div class="emi-widget-amt">${Analytics.fmt(e.monthlyEmi)}</div>
      </div>
    `;
  }).join('');

  document.getElementById('emiSummary').innerHTML = rows + `
    <div class="emi-widget-total">
      <span>Total / month</span>
      <span style="color:var(--amber)">${Analytics.fmt(totalMonthly)}</span>
    </div>
  `;
}

function renderAiSnapshot() {
  const insights = Analytics.localInsights();
  const el = document.getElementById('aiSnapshot');

  if (!insights.length) {
    el.innerHTML = '<div class="insight-loading">Add more data for insights to appear.</div>';
    return;
  }

  el.innerHTML = insights.map(i => `
    <div class="insight-point">
      <div class="insight-icon ${i.type}">
        ${i.type === 'warn' ? '!' : i.type === 'good' ? '✓' : i.type === 'alert' ? '⚠' : 'i'}
      </div>
      <div>${i.text}</div>
    </div>
  `).join('');
}

function switchCashflow(mode, btn) {
  document.querySelectorAll('.toggle-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderCashflowChart(mode);
}
