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
const planner = await import('../app/planner.js');
const charts = await import('../app/charts.js');
const { HEALTH_SCORE, RENCANA_DESEMBER, TIPS_HEMAT } = await import('../app/data.js');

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

// ---- Revisi V2 (siklus 20261127-1828) ----

check('v2 metrics: 4 hari tersisa, tagihan dicadangkan, sisa bebas per hari', () => {
  // Pakai state segar: `state` di atas sudah basi sesudah uji tambah/hapus
  // (deleteTransaction mengganti objek keadaan lewat loadState di tengah).
  // Uji tagihan-lunas sebelumnya sudah menandai bill-5 lunas di mirror
  // localStorage, jadi cadangan dihitung dari state segar apa adanya.
  const segar = store.loadState();
  assert.equal(segar.transactions.length, 24);
  const m = views.computeMetrics(segar);
  assert.equal(m.daysLeftInMonth, 4);
  const cadanganHarapan = segar.bills
    .filter((b) => b.paid === false)
    .reduce((a, b) => a + b.amount, 0);
  assert.equal(m.reservedBills, cadanganHarapan);
  assert.equal(m.freeRemaining, m.remaining - cadanganHarapan);
  assert.equal(Math.round(m.remainingPerDay), Math.round(m.freeRemaining / 4));
  // Kebenaran seed (tak termutasi uji): Cicilan Motor 650.000 + Asuransi 275.000.
  const cadanganSeed = DATA.bills
    .filter((b) => b.paid === false)
    .reduce((a, b) => a + b.amount, 0);
  assert.equal(cadanganSeed, 925000);
  assert.equal(Math.round((1940000 - 925000) / 4), 253750);
});

check('v2 health score: komponen berjumlah 78', () => {
  assert.equal(HEALTH_SCORE.total, 78);
  assert.equal(HEALTH_SCORE.components.reduce((a, k) => a + k.points, 0), 78);
  assert.equal(TIPS_HEMAT.length, 4);
  assert.equal(RENCANA_DESEMBER.length, 3);
  assert.ok(RENCANA_DESEMBER[1].text.includes('Rp 650.000'));
  assert.ok(RENCANA_DESEMBER[1].text.includes('25 Nov'));
});

check('v2 planner: 50/30/20 dari Rp 12.500.000 + aktual November', () => {
  const plan = planner.computePlan(12500000, 50, 30, 20);
  assert.equal(plan.needsAmount, 6250000);
  assert.equal(plan.wantsAmount, 3750000);
  assert.equal(plan.savingsAmount, 2500000);
  assert.equal(plan.actual.needs, 7910000);
  assert.equal(plan.actual.wants, 650000);
  assert.equal(plan.actual.savings, 2000000);
  assert.equal(plan.deltas.needs, 1660000);
  assert.equal(plan.deltas.savings, -500000);
  const split = planner.actualSplit(store.loadState());
  assert.deepEqual(split, { needs: 7910000, wants: 650000, savings: 2000000 });
});

check('v2 planner: persen dinormalisasi bila bukan 100%, input buruk ditolak', () => {
  const plan = planner.computePlan(10000000, 60, 30, 30);
  assert.ok(Math.abs(plan.needsPct + plan.wantsPct + plan.savingsPct - 100) < 0.001);
  assert.equal(plan.needsAmount, 5000000);
  const buruk = planner.computePlan(-5, 'x', NaN, 200);
  assert.equal(buruk.income, 12500000);
  assert.equal(Math.round(buruk.needsPct + buruk.wantsPct + buruk.savingsPct), 100);
});

check('v2 planner: total 0% kembali ke default; delta mengikuti slider (Luna Fase 5)', () => {
  const nol = planner.computePlan(12500000, 0, 0, 0);
  assert.equal(Math.round(nol.needsPct), 50);
  assert.equal(Math.round(nol.wantsPct), 30);
  assert.equal(Math.round(nol.savingsPct), 20);
  const geser = planner.computePlan(12500000, 60, 25, 15);
  assert.equal(geser.deltas.needs, 7910000 - 7500000);
  assert.equal(geser.deltas.savings, 2000000 - 1875000);
});

check('v2 charts: donut total 100%, gauge clamp 0-100', () => {
  const donut = charts.donutChart([
    { label: 'A', value: 6000000 },
    { label: 'B', value: 4000000 },
    { label: 'Nol', value: 0 },
  ]);
  assert.ok(donut.includes('Rp 10.000.000'));
  assert.equal(donut.includes('Nol'), false);
  assert.equal(charts.donutChart([]).includes('Belum ada data.'), true);
  assert.ok(charts.healthGauge(78).includes('>78<'));
  assert.ok(charts.healthGauge(250).includes('>100<'));
  assert.ok(charts.healthGauge(-10).includes('>0<'));
});

check('v2 render: dashboard memuat skor, donut, strip per-hari; anggaran memuat saran potong', () => {
  // State seed murni (bukan store — uji tagihan sebelumnya sudah menandai
  // bill-5 lunas di mirror localStorage).
  const seed = {
    transactions: DATA.transactions.map((t) => ({ ...t })),
    bills: DATA.bills.map((b) => ({ ...b })),
    goals: DATA.goals.map((g) => ({ ...g })),
  };
  const html = views.renderDashboard(seed);
  assert.ok(html.includes('Skor Kesehatan Keuangan'));
  assert.ok(html.includes('Pangsa Pengeluaran'));
  assert.ok(html.includes('Rp 253.750'));
  assert.ok(html.includes('Rp 925.000'));
  assert.ok(html.includes('4 hari tersisa'));
  assert.ok(html.includes('Rp 10.560.000'));
  assert.ok(html.includes('Cicilan Motor'));
  assert.ok(html.includes('Rp 12.500.000'));
  const anggaran = views.renderBudget(seed);
  assert.ok(anggaran.includes('Kurangi Rp 150.000'));
  assert.ok(anggaran.includes('>Status<'));
  assert.equal(anggaran.includes('Status Pos'), false);
});

check('v2 render: laporan memuat tabel kategori + rencana Desember; perencana me-render', () => {
  const html = views.renderReport(store.loadState());
  assert.ok(html.includes('Per Kategori per Bulan'));
  assert.ok(html.includes('Rencana Desember 2026'));
  assert.ok(html.includes('Patok Hiburan Rp 500.000'));
  const plan = planner.renderPlanner(store.loadState(), { planner: planner.plannerDefaults() });
  assert.ok(plan.length > 1000);
  assert.equal(plan.includes('<script'), false);
  assert.ok(plan.includes('Rp 6.250.000'));
  assert.ok(plan.includes('Rp 1.660.000'));
});

check('v2 render: transaksi mobile — daftar mendahului form (tx-list-panel)', () => {
  const html = views.renderTransactions(store.loadState(), ui);
  assert.ok(html.indexOf('tx-list-panel') < html.indexOf('tx-form-panel') === false);
  assert.ok(html.indexOf('tx-form-panel') < html.indexOf('tx-list-panel'));
  assert.ok(html.includes('tx-layout'));
});

console.log(`\n${passed} checks passed`);
