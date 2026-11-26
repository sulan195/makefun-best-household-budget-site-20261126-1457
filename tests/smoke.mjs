// Dompet Rumah — smoke tests (Node 22+, no dependencies).
// Run: node tests/smoke.mjs
// Exercises the same checks the build was verified against by hand:
// data reconciliation, store validation, XSS escaping, metrics, billing,
// goals. Exits non-zero on the first failure; prints one line per check.

import { strict as assert } from 'node:assert';

// Minimal browser stand-in: the store only needs window.localStorage.
globalThis.window = {
  localStorage: {
    _m: {},
    getItem(k) { return this._m[k] ?? null; },
    setItem(k, v) { this._m[k] = String(v); },
    removeItem(k) { delete this._m[k]; },
  },
};

const { DATA } = await import('../app/data.js');
const store = await import('../app/store.js');
const views = await import('../app/views.js');
const { formatRp, formatDate, escapeHtml } = await import('../app/format.js');

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`ok - ${name}`);
}

const state = store.loadState();
const ui = { txFilterType: 'all', txFilterCategory: 'all', txFeedback: null };

check('data: 24 transactions, 8 bills, 3 goals, 3 history months', () => {
  assert.equal(DATA.transactions.length, 24);
  assert.equal(DATA.bills.length, 8);
  assert.equal(DATA.goals.length, 3);
  assert.equal(DATA.history.length, 3);
});

check('data: income 12.500.000 = gaji 10.000.000 + usaha 2.500.000', () => {
  assert.equal(DATA.income.total, 12_500_000);
  assert.equal(DATA.income.gaji + DATA.income.usahaSampingan, DATA.income.total);
});

check('data: budget 11.000.000, spent 10.560.000, per-category tx sums match', () => {
  const byCat = {};
  for (const t of DATA.transactions.filter((t) => t.type === 'expense')) {
    byCat[t.category] = (byCat[t.category] || 0) + t.amount;
  }
  assert.equal(DATA.categories.reduce((a, c) => a + c.budget, 0), 11_000_000);
  assert.equal(DATA.categories.reduce((a, c) => a + c.spent, 0), 10_560_000);
  for (const c of DATA.categories) assert.equal(byCat[c.name], c.spent, c.name);
  assert.equal(
    DATA.transactions.filter((t) => t.type === 'expense').reduce((a, t) => a + t.amount, 0),
    10_560_000,
  );
  assert.equal(
    DATA.transactions.filter((t) => t.type === 'income').reduce((a, t) => a + t.amount, 0),
    12_500_000,
  );
});

check('data: only Hiburan is over budget (+150.000)', () => {
  const over = DATA.categories.filter((c) => c.spent > c.budget);
  assert.equal(over.length, 1);
  assert.equal(over[0].name, 'Hiburan');
  assert.equal(over[0].spent - over[0].budget, 150_000);
});

check('metrics: remaining 1.940.000, savings rate 16%, budget remaining 440.000', () => {
  const m = views.computeMetrics(state);
  assert.equal(m.totalIncome, 12_500_000);
  assert.equal(m.totalSpent, 10_560_000);
  assert.equal(m.remaining, 1_940_000);
  assert.equal(m.savingsRate, 16);
  assert.equal(m.budgetRemaining, 440_000);
});

check('store: rejects zero, negative, future date, unknown category', () => {
  const base = { description: 'Uji', type: 'expense', category: 'Belanja Harian', date: '2026-11-26' };
  assert.equal(store.addTransaction({ ...base, amount: 0 }).ok, false);
  assert.equal(store.addTransaction({ ...base, amount: -5000 }).ok, false);
  assert.equal(store.addTransaction({ ...base, amount: 0.4 }).ok, false); // rounds to Rp 0 (Luna Fase 5)
  assert.equal(store.addTransaction({ ...base, amount: 1000, date: '2999-01-01' }).ok, false);
  assert.equal(store.addTransaction({ ...base, amount: 1000, category: 'Tidak Ada' }).ok, false);
  assert.equal(store.addTransaction({ ...base, amount: 1_000_000_001 }).ok, false);
});

check('store: accepts a valid transaction and it renders', () => {
  const res = store.addTransaction({
    description: 'Uji belanja',
    type: 'expense',
    category: 'Belanja Harian',
    amount: 50000,
    date: '2026-11-26',
  });
  assert.equal(res.ok, true);
  assert.ok(store.loadState().transactions.some((t) => t.id === res.transaction.id));
  store.deleteTransaction(res.transaction.id);
  assert.equal(store.loadState().transactions.length, 24);
});

check('render: user text is escaped, no literal <script> can be injected', () => {
  const res = store.addTransaction({
    description: '<script>alert(1)</script>',
    type: 'expense',
    category: 'Belanja Harian',
    amount: 1000,
    date: '2026-11-26',
  });
  assert.equal(res.ok, true);
  const html = views.renderTransactions(store.loadState(), ui);
  assert.equal(html.includes('<script>'), false);
  assert.ok(html.includes('&lt;script&gt;'));
  store.deleteTransaction(res.transaction.id);
});

check('store: paying a bill is idempotent, missing bill errors', () => {
  assert.deepEqual(store.markBillPaid('bill-5'), { ok: true, alreadyPaid: false });
  assert.deepEqual(store.markBillPaid('bill-5'), { ok: true, alreadyPaid: true });
  assert.equal(store.markBillPaid('tidak-ada').ok, false);
});

check('store: goal deposit adds, zero rejected', () => {
  const before = store.loadState().goals.find((g) => g.id === 'goal-1').saved;
  assert.equal(store.addGoalDeposit('goal-1', 100000).ok, true);
  assert.equal(store.loadState().goals.find((g) => g.id === 'goal-1').saved, before + 100000);
  assert.equal(store.addGoalDeposit('goal-1', 0).ok, false);
  assert.equal(store.addGoalDeposit('goal-1', 0.4).ok, false); // rounds to Rp 0 (Luna Fase 5)
});

check('format: Rp, dates, escaping', () => {
  assert.equal(formatRp(12500000), 'Rp 12.500.000');
  assert.equal(formatRp(-150000), '-Rp 150.000');
  assert.equal(formatDate('2026-11-25'), '25 Nov 2026');
  assert.equal(escapeHtml('<a href="x">&\'</a>'), '&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;');
});

check('render: all six views produce non-empty HTML without <script>', () => {
  const s = store.loadState();
  for (const fn of [
    views.renderDashboard,
    views.renderBudget,
    views.renderReport,
    views.renderGoals,
  ]) {
    const html = fn(s, ui);
    assert.ok(html.length > 1000);
    assert.equal(html.includes('<script'), false);
  }
  assert.ok(views.renderTransactions(s, ui).length > 1000);
  assert.ok(views.renderBills(s, ui).length > 1000);
});

check('render: income note stays consistent after extra income (Luna Fase 5)', () => {
  const s = store.loadState();
  const base = views.renderDashboard(s);
  assert.ok(base.includes('Gaji Rp 10.000.000 + Usaha Rp 2.500.000'));
  assert.equal(base.includes('tambahan'), false);
  const extra = { ...s, transactions: [{ id: 'tx-test', date: '2026-11-26', description: 'Bonus', category: 'Pemasukan', amount: 500000, type: 'income' }, ...s.transactions] };
  const html = views.renderDashboard(extra);
  assert.ok(html.includes('Rp 13.000.000'));
  assert.ok(html.includes('tambahan Rp 500.000'));
});

console.log(`\n${passed} checks passed`);
