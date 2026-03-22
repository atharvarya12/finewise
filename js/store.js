/**
 * store.js — Centralised localStorage data layer
 *
 * Schema:
 *   finwise_transactions : Transaction[]
 *   finwise_emis         : EMI[]
 *   finwise_budgets      : Budget[]
 *   finwise_settings     : Settings
 */

const Store = (() => {
  const KEYS = {
    TX:       'finwise_transactions',
    EMIS:     'finwise_emis',
    BUDGETS:  'finwise_budgets',
    SETTINGS: 'finwise_settings',
  };

  /* ── helpers ── */
  function load(key, fallback = []) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch { return fallback; }
  }

  function save(key, data) {
    localStorage.setItem(key, JSON.stringify(data));
  }

  /* ─────────────────────────────────────────
     TRANSACTIONS
     {
       id, date (YYYY-MM-DD), name, amount,
       type ('dr'|'cr'), tag, source, month
     }
  ───────────────────────────────────────── */
  const Transactions = {
    all() { return load(KEYS.TX); },

    add(txArray) {
      const existing = this.all();
      // dedupe by id
      const ids = new Set(existing.map(t => t.id));
      const fresh = txArray.filter(t => !ids.has(t.id));
      save(KEYS.TX, [...existing, ...fresh]);
      return fresh.length;
    },

    replace(txArray) { save(KEYS.TX, txArray); },

    clear() { save(KEYS.TX, []); },

    byMonth(ym) { // ym = 'YYYY-MM'
      return this.all().filter(t => t.month === ym);
    },

    months() {
      const set = new Set(this.all().map(t => t.month));
      return [...set].sort().reverse();
    },

    summary() {
      const all = this.all();
      const debits  = all.filter(t => t.type === 'dr');
      const credits = all.filter(t => t.type === 'cr');
      return {
        totalDebit:  debits.reduce((s, t) => s + t.amount, 0),
        totalCredit: credits.reduce((s, t) => s + t.amount, 0),
        count: all.length,
        months: this.months(),
      };
    },
  };

  /* ─────────────────────────────────────────
     EMIs
     {
       id, name, principal, rate, tenureMonths,
       startMonth (YYYY-MM), monthlyEmi,
       source, notes
     }
  ───────────────────────────────────────── */
  const EMIs = {
    all()      { return load(KEYS.EMIS); },
    save(list) { save(KEYS.EMIS, list); },

    add(emi) {
      const list = this.all();
      emi.id = emi.id || `emi_${Date.now()}`;
      emi.monthlyEmi = emi.monthlyEmi || calcEmi(emi.principal, emi.rate, emi.tenureMonths);
      list.push(emi);
      this.save(list);
      return emi;
    },

    remove(id) {
      this.save(this.all().filter(e => e.id !== id));
    },

    update(id, patch) {
      const list = this.all().map(e => e.id === id ? { ...e, ...patch } : e);
      this.save(list);
    },

    active() {
      const now = new Date();
      return this.all().filter(e => {
        const [sy, sm] = e.startMonth.split('-').map(Number);
        const start = new Date(sy, sm - 1, 1);
        const end   = new Date(sy, sm - 1 + e.tenureMonths, 1);
        return end > now;
      });
    },

    monthsRemaining(emi) {
      const now = new Date();
      const [sy, sm] = emi.startMonth.split('-').map(Number);
      const end = new Date(sy, sm - 1 + emi.tenureMonths, 1);
      const diff = (end.getFullYear() - now.getFullYear()) * 12 +
                   (end.getMonth() - now.getMonth());
      return Math.max(0, diff);
    },

    totalMonthly() {
      return this.active().reduce((s, e) => s + (e.monthlyEmi || 0), 0);
    },
  };

  /* ─────────────────────────────────────────
     BUDGETS
     { id, category, limit, icon }
  ───────────────────────────────────────── */
  const Budgets = {
    all()      { return load(KEYS.BUDGETS, defaultBudgets()); },
    save(list) { save(KEYS.BUDGETS, list); },

    set(category, limit) {
      const list = this.all();
      const idx  = list.findIndex(b => b.category === category);
      if (idx >= 0) list[idx].limit = limit;
      else list.push({ id: `b_${Date.now()}`, category, limit, icon: '●' });
      this.save(list);
    },

    spentThisMonth(category) {
      const ym = currentYM();
      return Transactions.byMonth(ym)
        .filter(t => t.type === 'dr' && t.tag === category)
        .reduce((s, t) => s + t.amount, 0);
    },
  };

  /* ─────────────────────────────────────────
     SETTINGS
  ───────────────────────────────────────── */
  const Settings = {
    get()        { return load(KEYS.SETTINGS, { apiKey: '', currency: '₹', name: '' }); },
    save(data)   { save(KEYS.SETTINGS, { ...this.get(), ...data }); },
    apiKey()     { return this.get().apiKey || ''; },
    currency()   { return this.get().currency || '₹'; },
  };

  /* ─────────────────────────────────────────
     UTILITIES
  ───────────────────────────────────────── */
  function calcEmi(principal, annualRate, months) {
    if (!annualRate) return principal / months;
    const r = annualRate / 12 / 100;
    return principal * r * Math.pow(1 + r, months) / (Math.pow(1 + r, months) - 1);
  }

  function currentYM() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  function defaultBudgets() {
    return [
      { id: 'b1', category: 'food',    limit: 15000, icon: '🍕' },
      { id: 'b2', category: 'grocery', limit: 8000,  icon: '🛒' },
      { id: 'b3', category: 'emi',     limit: 20000, icon: '💳' },
      { id: 'b4', category: 'rent',    limit: 18000, icon: '🏠' },
      { id: 'b5', category: 'other',   limit: 10000, icon: '📦' },
    ];
  }

  function clearAll() {
    Object.values(KEYS).forEach(k => localStorage.removeItem(k));
  }

  function exportAll() {
    return {
      transactions: Transactions.all(),
      emis:         EMIs.all(),
      budgets:      Budgets.all(),
      settings:     { ...Settings.get(), apiKey: '***' }, // mask key
      exportedAt:   new Date().toISOString(),
    };
  }

  return { Transactions, EMIs, Budgets, Settings, calcEmi, currentYM, clearAll, exportAll };
})();
