/**
 * ui.js — Shared UI helpers, chart defaults, demo data loader
 */

/* ── Chart defaults ── */
if (typeof Chart !== 'undefined') {
  Chart.defaults.color = '#94a3b8';
  Chart.defaults.borderColor = 'rgba(255,255,255,0.06)';
  Chart.defaults.font.family = "'Inter', system-ui, sans-serif";
}

/* ── Colour palette (Premium) ── */
const COLORS = {
  emi: '#6366f1', // Indigo
  food: '#fbbf24', // Amber
  grocery: '#10b981', // Emerald
  fee: '#ef4444', // Red
  credit: '#84cc16', // Lime
  rent: '#a855f7', // Purple
  travel: '#f97316', // Orange
  health: '#06b6d4', // Cyan
  shopping: '#ec4899', // Pink
  utility: '#3b82f6', // Blue
  transfer: '#14b8a6', // Teal
  other: '#64748b', // Slate
};

function tagColor(tag) { return COLORS[tag] || COLORS.other; }

/* ── Currency formatter ── */
function fmt(n, decimals = 0) {
  const cur = (typeof Store !== 'undefined') ? Store.Settings.currency() : '₹';
  return cur + Math.abs(n).toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/* ── Tag badge HTML (Tailwind) ── */
function tagBadge(tag) {
  const color = tagColor(tag);
  return `<span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-white/5 border border-white/10" style="color: ${color}; border-color: ${color}20">${tag}</span>`;
}

/* ── Highlight active nav item ── */
function highlightNav() {
  const path = window.location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-item').forEach(a => {
    const href = a.getAttribute('href').split('/').pop();
    const isActive = href === path;
    a.classList.toggle('active', isActive);
  });
}

/* ── Update sidebar data badge ── */
function updateDataBadge() {
  const el = document.getElementById('dataBadge');
  if (!el) return;
  const count = Store.Transactions.all().length;
  const months = Store.Transactions.months().length;
  el.textContent = count
    ? `${count} tx · ${months} month${months !== 1 ? 's' : ''}`
    : 'No data yet';
}

/* ── Log line helper (for upload page) ── */
function logLine(container, type, msg) {
  const icons = { ok: 'check-circle-2', warn: 'alert-circle', err: 'x-circle', info: 'info' };
  const colors = { ok: 'text-emerald-400', warn: 'text-amber-400', err: 'text-red-400', info: 'text-indigo-400' };

  const line = document.createElement('div');
  line.className = `flex items-start gap-2 text-xs py-1.5 border-b border-white/5 last:border-0 ${colors[type] || 'text-slate-400'}`;
  line.innerHTML = `<i data-lucide="${icons[type] || 'circle'}" class="w-3.5 h-3.5 mt-0.5"></i><span>${msg}</span>`;
  container.appendChild(line);
  container.scrollTop = container.scrollHeight;
  if (window.lucide) lucide.createIcons();
}

/* ── Toast notification (Tailwind) ── */
function toast(msg, type = 'info') {
  const el = document.createElement('div');
  const borderCol = type === 'ok' ? 'border-emerald-500/50' : type === 'err' ? 'border-red-500/50' : 'border-indigo-500/50';

  el.className = `fixed bottom-6 right-6 z-[100] glass-card px-4 py-3 text-sm flex items-center gap-3 border-l-4 ${borderCol} animate-in`;
  el.innerHTML = `
    <i data-lucide="${type === 'ok' ? 'check-circle-2' : 'info'}" class="w-4 h-4"></i>
    <span>${msg}</span>
  `;
  document.body.appendChild(el);
  if (window.lucide) lucide.createIcons();
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(10px)';
    setTimeout(() => el.remove(), 300);
  }, 3500);
}

/* ── Demo data loader ── */
function loadDemoData() {
  Store.Transactions.clear();
  // ... (Demo data remains same, but we re-trigger reloads)
  const demo = [
    // Jan
    { date: '2026-01-25', name: 'Galaxy Watch EMI (Amazon)', amount: 15719.97, type: 'dr', tag: 'emi' },
    { date: '2026-01-25', name: 'Swiggy Food', amount: 1241, type: 'dr', tag: 'food' },
    { date: '2026-01-25', name: 'Swiggy Food', amount: 764, type: 'dr', tag: 'food' },
    { date: '2026-01-26', name: 'Swiggy Food', amount: 923, type: 'dr', tag: 'food' },
    { date: '2026-01-26', name: 'Zepto', amount: 421.90, type: 'dr', tag: 'grocery' },
    { date: '2026-01-27', name: 'Zepto', amount: 842.95, type: 'dr', tag: 'grocery' },
    { date: '2026-01-28', name: 'Galaxy Watch EMI credit', amount: 15719.97, type: 'cr', tag: 'credit' },
    { date: '2026-01-28', name: 'Instamart Grocery EMI', amount: 5357, type: 'dr', tag: 'emi' },
    { date: '2026-01-28', name: 'Swiggy Food', amount: 624, type: 'dr', tag: 'food' },
    { date: '2026-01-29', name: 'OFFUS EMI Processing Fee', amount: 299, type: 'dr', tag: 'fee' },
    { date: '2026-01-30', name: 'Mouse EMI (Amazon)', amount: 14500, type: 'dr', tag: 'emi' },
    { date: '2026-01-30', name: 'Swiggy', amount: 609, type: 'dr', tag: 'food' },
    { date: '2026-01-31', name: 'Swiggy Food', amount: 425, type: 'dr', tag: 'food' },
    // Feb
    { date: '2026-02-01', name: 'Bobs Bar Indiranagar EMI', amount: 10854, type: 'dr', tag: 'emi' },
    { date: '2026-02-03', name: 'Mouse EMI credit', amount: 14500, type: 'cr', tag: 'credit' },
    { date: '2026-02-07', name: 'Bobs Bar Indiranagar EMI', amount: 7310, type: 'dr', tag: 'emi' },
    { date: '2026-02-07', name: 'Swiggy Food', amount: 1364, type: 'dr', tag: 'food' },
    { date: '2026-02-07', name: 'Zudio (clothing)', amount: 2008, type: 'dr', tag: 'shopping' },
    { date: '2026-02-08', name: 'Bobs Bar Koramangala EMI', amount: 4825, type: 'dr', tag: 'emi' },
    { date: '2026-02-08', name: 'Zolo Rent EMI', amount: 17024, type: 'dr', tag: 'rent' },
    { date: '2026-02-08', name: 'Swiggy Food', amount: 867, type: 'dr', tag: 'food' },
    { date: '2026-02-08', name: 'Meghana Foods', amount: 1715, type: 'dr', tag: 'food' },
    { date: '2026-02-16', name: 'Blinkit', amount: 869, type: 'dr', tag: 'grocery' },
    { date: '2026-02-18', name: 'Instamart', amount: 514, type: 'dr', tag: 'grocery' },
    { date: '2026-02-18', name: 'ManMatters (health)', amount: 1197, type: 'dr', tag: 'health' },
    { date: '2026-02-20', name: 'OFFUS EMI Principal (Watch)', amount: 2528, type: 'dr', tag: 'emi' },
    { date: '2026-02-20', name: 'OFFUS EMI Principal (Mouse)', amount: 4761, type: 'dr', tag: 'emi' },
    { date: '2026-02-20', name: 'Swiggy Food', amount: 681, type: 'dr', tag: 'food' },
    { date: '2026-02-20', name: 'Blinkit', amount: 742.07, type: 'dr', tag: 'grocery' },
    { date: '2026-02-22', name: 'Swiggy Food', amount: 1086, type: 'dr', tag: 'food' },
    { date: '2026-02-22', name: 'Swiggy Food', amount: 739, type: 'dr', tag: 'food' },
    { date: '2026-02-25', name: 'CC Payment full bill', amount: 86716, type: 'cr', tag: 'credit' },
    { date: '2026-02-25', name: 'Cashback Redemption', amount: 1001, type: 'cr', tag: 'credit' },
    { date: '2026-02-26', name: 'Swiggy Food', amount: 667, type: 'dr', tag: 'food' },
    { date: '2026-02-26', name: 'Swiggy Food', amount: 993, type: 'dr', tag: 'food' },
    { date: '2026-02-28', name: 'Swiggy Food', amount: 593, type: 'dr', tag: 'food' },
    { date: '2026-02-28', name: 'Swiggy Food', amount: 993, type: 'dr', tag: 'food' },
    // Mar
    { date: '2026-03-01', name: 'Swiggy Food', amount: 1264, type: 'dr', tag: 'food' },
    { date: '2026-03-01', name: 'Zepto', amount: 527.45, type: 'dr', tag: 'grocery' },
    { date: '2026-03-04', name: 'Swiggy Food EMI', amount: 3259, type: 'dr', tag: 'emi' },
    { date: '2026-03-05', name: 'Amazon Pay appliances EMI', amount: 11158.98, type: 'dr', tag: 'emi' },
    { date: '2026-03-05', name: 'Swiggy Food', amount: 990, type: 'dr', tag: 'food' },
    { date: '2026-03-07', name: 'Swiggy Food', amount: 816, type: 'dr', tag: 'food' },
    { date: '2026-03-08', name: 'Blinkit', amount: 966, type: 'dr', tag: 'grocery' },
    { date: '2026-03-08', name: 'Swiggy Food', amount: 810, type: 'dr', tag: 'food' },
    { date: '2026-03-08', name: 'Zolo Rent EMI', amount: 17067, type: 'dr', tag: 'rent' },
    { date: '2026-03-09', name: 'Swiggy Food', amount: 1052, type: 'dr', tag: 'food' },
    { date: '2026-03-09', name: 'Blinkit', amount: 710, type: 'dr', tag: 'grocery' },
    { date: '2026-03-10', name: 'Dial-an-EMI credit (Zolo)', amount: 17067, type: 'cr', tag: 'credit' },
    { date: '2026-03-10', name: 'Amazon return credit', amount: 14599, type: 'cr', tag: 'credit' },
    { date: '2026-03-10', name: 'Swiggy Food', amount: 437, type: 'dr', tag: 'food' },
    { date: '2026-03-10', name: 'Monitor EMI (Amazon)', amount: 16228.01, type: 'dr', tag: 'emi' },
    { date: '2026-03-10', name: 'Table Chair EMI (Amazon)', amount: 37533.47, type: 'dr', tag: 'emi' },
    { date: '2026-03-11', name: 'Swiggy Food', amount: 438, type: 'dr', tag: 'food' },
    { date: '2026-03-13', name: 'Swiggy Food', amount: 613, type: 'dr', tag: 'food' },
    { date: '2026-03-13', name: 'Swiggy Food', amount: 404, type: 'dr', tag: 'food' },
  ].map(t => ({
    ...t,
    id: btoa(`${t.date}|${t.name.slice(0, 15)}|${t.amount}`).replace(/=/g, ''),
    month: t.date.slice(0, 7),
    source: 'Demo Data',
  }));

  Store.Transactions.add(demo);

  // Load demo EMIs
  Store.EMIs.save([]);
  const demoEmis = [
    { id: 'e1', name: 'Galaxy Watch', principal: 15720, rate: 17, tenureMonths: 6, startMonth: '2026-01', source: 'Amazon' },
    { id: 'e2', name: 'Mouse', principal: 14500, rate: 18, tenureMonths: 3, startMonth: '2026-01', source: 'Amazon' },
    { id: 'e3', name: 'Monitor', principal: 16228, rate: 17, tenureMonths: 6, startMonth: '2026-03', source: 'Amazon' },
    { id: 'e4', name: 'Table + Chair', principal: 21333, rate: 17, tenureMonths: 6, startMonth: '2026-03', source: 'Amazon' },
    { id: 'e5', name: 'Rent + Appliances + Food', principal: 31484, rate: 17, tenureMonths: 6, startMonth: '2026-03', source: 'Zolo / Amazon' },
  ];
  demoEmis.forEach(e => {
    e.monthlyEmi = Store.calcEmi(e.principal, e.rate, e.tenureMonths);
  });
  Store.EMIs.save(demoEmis);

  toast('Demo data loaded — 3 months of transactions imported', 'ok');
  setTimeout(() => window.location.reload(), 800);
}

/* ── Init on every page ── */
document.addEventListener('DOMContentLoaded', () => {
  highlightNav();
  updateDataBadge();
  if (window.lucide) lucide.createIcons();
});
