import { DATA } from './data.js';
import { formatRp, formatDate, formatPct, escapeHtml, truncateText } from './format.js';
import { barChart, comparisonBarChart, progressBar } from './charts.js';
import { VALID_CATEGORIES, getMaxAllowedDate } from './store.js';

function isoToDays(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

export function computeMetrics(state) {
  let totalIncome = 0;
  let totalSpent = 0;
  const spentByCategory = {};
  for (const cat of DATA.categories) {
    spentByCategory[cat.name] = 0;
  }

  for (const tx of state.transactions) {
    if (tx.type === 'income') {
      totalIncome += tx.amount;
    } else if (tx.type === 'expense') {
      totalSpent += tx.amount;
      spentByCategory[tx.category] = (spentByCategory[tx.category] || 0) + tx.amount;
    }
  }

  const remaining = totalIncome - totalSpent;
  const tabunganSpent = spentByCategory['Tabungan'] || 0;
  const savingsRate = totalIncome > 0 ? (tabunganSpent / totalIncome) * 100 : 0;

  const categories = DATA.categories.map((c) => {
    const spent = spentByCategory[c.name] || 0;
    const diff = c.budget - spent;
    const pct = c.budget > 0 ? (spent / c.budget) * 100 : 0;
    return { ...c, spent, diff, pct, over: spent > c.budget };
  });

  const totalBudget = DATA.categories.reduce((acc, c) => acc + c.budget, 0);
  const budgetRemaining = totalBudget - totalSpent;

  const refDays = isoToDays(DATA.month.referenceDate);
  const dueSoonBills = state.bills
    .filter((b) => !b.paid)
    .map((b) => ({ ...b, daysLeft: isoToDays(b.dueDate) - refDays }))
    .filter((b) => b.daysLeft >= -7 && b.daysLeft <= 7)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  return {
    totalIncome,
    totalSpent,
    remaining,
    tabunganSpent,
    savingsRate,
    totalBudget,
    budgetRemaining,
    categories,
    spentByCategory,
    dueSoonBills
  };
}

export function renderDashboard(state) {
  const m = computeMetrics(state);
  const topThree = [...m.categories].sort((a, b) => b.spent - a.spent).slice(0, 3);
  const overCats = m.categories.filter((c) => c.over);

  const chartItems = m.categories.map((c) => ({
    label: c.name,
    value: c.spent,
    budget: c.budget,
    over: c.over
  }));

  const topHtml = topThree.map((c, idx) => {
    const share = m.totalSpent > 0 ? (c.spent / m.totalSpent) * 100 : 0;
    return `<li class="rank-item">
      <span class="rank-num">${idx + 1}</span>
      <div class="rank-main">
        <span class="rank-name">${escapeHtml(c.name)}</span>
        <span class="rank-sub">${formatPct(share)} dari total pengeluaran</span>
      </div>
      <span class="rank-amount">${formatRp(c.spent)}</span>
    </li>`;
  }).join('');

  const dueHtml = m.dueSoonBills.length === 0
    ? '<div class="empty-state">Semua tagihan dalam 7 hari ke depan sudah lunas.</div>'
    : `<ul class="bill-due-list">${m.dueSoonBills.map((b) => {
      const timing = b.daysLeft < 0
        ? `Lewat ${Math.abs(b.daysLeft)} hari — segera lunasi`
        : b.daysLeft === 0
          ? 'Jatuh tempo hari ini'
          : `${b.daysLeft} hari lagi`;
      return `<li class="bill-due-item">
        <div>
          <strong>${escapeHtml(b.name)}</strong>
          <div class="rank-sub">Jatuh tempo ${formatDate(b.dueDate)} (${timing})</div>
        </div>
        <div style="text-align:right">
          <div class="rank-amount text-danger">${formatRp(b.amount)}</div>
          <a href="#/tagihan" class="rank-sub">Kelola tagihan</a>
        </div>
      </li>`;
    }).join('')}</ul>`;

  const tipHtml = overCats.length > 0
    ? `<section class="tip-box tip-alert">
        <div class="tip-heading text-danger">Saran Hemat Bulan Ini: Kendalikan Pos ${escapeHtml(overCats[0].name)}</div>
        <p style="margin:0">Pos <strong>${escapeHtml(overCats[0].name)}</strong> telah melampaui anggaran dengan selisih <strong>LEBIH ${formatRp(Math.abs(overCats[0].diff))}</strong>. Jadwalkan aktivitas keluarga di taman kota gratis akhir pekan ini dan batasi makan di luar agar sisa kas tetap aman untuk tagihan jatuh tempo.</p>
      </section>`
    : `<section class="tip-box">
        <div class="tip-heading text-green">Saran Hemat Bulan Ini: Pertahankan Disiplin Belanja</div>
        <p style="margin:0">Seluruh pos anggaran terkendali di bawah batas. Sisihkan sebagian sisa kas ${formatRp(m.remaining)} ke Tujuan Dana Darurat sebelum akhir bulan.</p>
      </section>`;

  return `
    <section class="page-header">
      <div>
        <h1 class="page-title">Ringkasan Keuangan November 2026</h1>
        <p class="page-lead">${escapeHtml(DATA.family.name)} · ${escapeHtml(DATA.family.city)} (${DATA.family.members} anggota keluarga)</p>
      </div>
    </section>

    <section class="stats-grid" aria-label="Kartu ringkasan bulan ini">
      <article class="stat-card accent-green">
        <div class="stat-label">Pemasukan</div>
        <div class="stat-value text-green">${formatRp(m.totalIncome)}</div>
        <p class="stat-note">Gaji ${formatRp(DATA.income.gaji)} + Usaha ${formatRp(DATA.income.usahaSampingan)}${m.totalIncome > DATA.income.total ? ` + tambahan ${formatRp(m.totalIncome - DATA.income.total)}` : ''}</p>
      </article>
      <article class="stat-card">
        <div class="stat-label">Pengeluaran</div>
        <div class="stat-value">${formatRp(m.totalSpent)}</div>
        <p class="stat-note">Dari plafon anggaran ${formatRp(m.totalBudget)}</p>
      </article>
      <article class="stat-card${m.remaining < 0 ? ' accent-red' : ' accent-green'}">
        <div class="stat-label">Sisa</div>
        <div class="stat-value${m.remaining < 0 ? ' text-danger' : ''}">${formatRp(m.remaining)}</div>
        <p class="stat-note">${m.remaining < 0 ? 'Defisit terhadap pemasukan' : 'Surplus kas berjalan'}</p>
      </article>
      <article class="stat-card accent-green">
        <div class="stat-label">Tingkat Tabungan</div>
        <div class="stat-value">${formatPct(m.savingsRate)}</div>
        <p class="stat-note">Setoran tabungan ${formatRp(m.tabunganSpent)}</p>
      </article>
    </section>

    <div class="grid-two">
      <section class="panel">
        <h2 class="panel-title">Pengeluaran per Kategori vs Batas Anggaran</h2>
        <div class="chart-wrap">
          ${barChart(chartItems, { title: 'Pengeluaran per kategori bulan November 2026' })}
        </div>
        <p class="stat-note" style="margin-top:0.55rem">Garis putus-putus menandakan batas anggaran kategori. Batang merah menandakan pos melebihi anggaran.</p>
      </section>

      <div class="stack-col">
        <section class="panel">
          <h2 class="panel-title">3 Kategori Terbesar</h2>
          <ol class="rank-list">${topHtml}</ol>
        </section>

        <section class="panel">
          <h2 class="panel-title">Tagihan Jatuh Tempo (7 Hari)</h2>
          ${dueHtml}
        </section>
      </div>
    </div>

    ${tipHtml}
  `;
}

export function renderBudget(state) {
  const m = computeMetrics(state);

  const cards = m.categories.map((c) => {
    const overWarning = c.over
      ? `<span class="badge badge-over">LEBIH ${formatRp(c.spent - c.budget)}</span>`
      : `<span class="${c.diff < 0 ? 'text-danger' : 'text-green'}">Sisa ${formatRp(c.diff)}</span>`;

    return `<article class="budget-card${c.over ? ' is-over' : ''}">
      <div class="budget-top">
        <h2 class="budget-name">${escapeHtml(c.name)}</h2>
        <span class="budget-pct${c.over ? ' text-danger' : ''}">${formatPct(c.pct)}</span>
      </div>
      <div class="budget-figures">
        Terpakai <strong>${formatRp(c.spent)}</strong> dari anggaran <strong>${formatRp(c.budget)}</strong>
      </div>
      ${progressBar(c.spent, c.budget, c.name)}
      <div class="budget-foot">
        <span>Status Pos</span>
        ${overWarning}
      </div>
    </article>`;
  }).join('');

  const totalPct = m.totalBudget > 0 ? (m.totalSpent / m.totalBudget) * 100 : 0;

  return `
    <section class="page-header">
      <div>
        <h1 class="page-title">Anggaran per Kategori</h1>
        <p class="page-lead">Pemantauan batas belanja bulanan November 2026 terhadap realisasi kas.</p>
      </div>
    </section>

    <section class="stats-grid" aria-label="Total anggaran">
      <article class="stat-card">
        <div class="stat-label">Total Anggaran</div>
        <div class="stat-value">${formatRp(m.totalBudget)}</div>
        <p class="stat-note">8 kategori kebutuhan keluarga</p>
      </article>
      <article class="stat-card">
        <div class="stat-label">Total Terpakai</div>
        <div class="stat-value">${formatRp(m.totalSpent)}</div>
        <p class="stat-note">${formatPct(totalPct)} dari total anggaran</p>
      </article>
      <article class="stat-card${m.budgetRemaining < 0 ? ' accent-red' : ' accent-green'}">
        <div class="stat-label">Sisa Anggaran</div>
        <div class="stat-value${m.budgetRemaining < 0 ? ' text-danger' : ''}">${formatRp(m.budgetRemaining)}</div>
        <p class="stat-note">Sisa kas dari pemasukan: <strong class="${m.remaining < 0 ? 'text-danger' : ''}">${formatRp(m.remaining)}</strong></p>
      </article>
    </section>

    <section class="budget-list" aria-label="Rincian kategori anggaran">
      ${cards}
    </section>
  `;
}

export function renderTransactions(state, ui) {
  const maxDate = getMaxAllowedDate();
  const draft = ui.txDraft || {
    date: DATA.month.referenceDate,
    description: '',
    category: 'Belanja Harian',
    amount: '',
    type: 'expense'
  };

  const categoryOptions = VALID_CATEGORIES.map((cat) => (
    `<option value="${escapeHtml(cat)}"${draft.category === cat ? ' selected' : ''}>${escapeHtml(cat)}</option>`
  )).join('');

  const filterCatOptions = ['all', ...VALID_CATEGORIES].map((cat) => {
    const label = cat === 'all' ? 'Semua Kategori' : cat;
    return `<option value="${escapeHtml(cat)}"${ui.txFilterCategory === cat ? ' selected' : ''}>${escapeHtml(label)}</option>`;
  }).join('');

  const filtered = [...state.transactions]
    .filter((t) => (ui.txFilterType === 'all' ? true : t.type === ui.txFilterType))
    .filter((t) => (ui.txFilterCategory === 'all' ? true : t.category === ui.txFilterCategory))
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));

  const feedbackHtml = ui.txFeedback
    ? `<p id="tx-feedback" class="form-feedback ${ui.txFeedback.isError ? 'is-error' : 'is-ok'}" role="alert">${escapeHtml(ui.txFeedback.text)}</p>`
    : '';

  const listHtml = filtered.length === 0
    ? '<div class="empty-state" role="status">Tidak ada transaksi yang sesuai dengan filter yang dipilih.</div>'
    : `<table class="data-table">
        <thead>
          <tr>
            <th>Tanggal</th>
            <th>Deskripsi</th>
            <th>Kategori</th>
            <th>Jenis</th>
            <th class="num-col">Nominal</th>
            <th class="num-col">Aksi</th>
          </tr>
        </thead>
        <tbody>
          ${filtered.map((tx) => {
            const isInc = tx.type === 'income';
            const signed = isInc ? `+${formatRp(tx.amount)}` : formatRp(-tx.amount);
            const shortDesc = truncateText(tx.description, 68);
            return `<tr>
              <td data-label="Tanggal">${formatDate(tx.date)}</td>
              <td data-label="Deskripsi"><div class="tx-desc" title="${escapeHtml(tx.description)}">${escapeHtml(shortDesc)}</div></td>
              <td data-label="Kategori">${escapeHtml(tx.category)}</td>
              <td data-label="Jenis"><span class="badge ${isInc ? 'badge-income' : 'badge-expense'}">${isInc ? 'Pemasukan' : 'Pengeluaran'}</span></td>
              <td data-label="Nominal" class="num-col ${isInc ? 'text-green' : ''}"><strong>${signed}</strong></td>
              <td data-label="Aksi" class="num-col">
                <button type="button" class="btn btn-danger-outline btn-sm" data-delete-tx="${escapeHtml(tx.id)}" aria-label="Hapus ${escapeHtml(shortDesc)}">Hapus</button>
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>`;

  return `
    <section class="page-header">
      <div>
        <h1 class="page-title">Daftar & Catat Transaksi</h1>
        <p class="page-lead">Seluruh transaksi tersimpan otomatis di penyimpanan lokal peramban.</p>
      </div>
    </section>

    <section class="panel">
      <h2 class="panel-title">Tambah Transaksi Baru</h2>
      <form id="tx-form" class="form-grid" novalidate>
        <div class="field">
          <label for="tx-date">Tanggal</label>
          <input id="tx-date" name="date" type="date" value="${escapeHtml(draft.date)}" max="${escapeHtml(maxDate)}" required>
        </div>
        <div class="field field-wide">
          <label for="tx-description">Deskripsi</label>
          <input id="tx-description" name="description" type="text" maxlength="200" placeholder="Contoh: Belanja sayur di Pasar Minggu" value="${escapeHtml(draft.description)}" required>
        </div>
        <div class="field">
          <label for="tx-type">Jenis</label>
          <select id="tx-type" name="type">
            <option value="expense"${draft.type === 'expense' ? ' selected' : ''}>Pengeluaran</option>
            <option value="income"${draft.type === 'income' ? ' selected' : ''}>Pemasukan</option>
          </select>
        </div>
        <div class="field">
          <label for="tx-category">Kategori</label>
          <select id="tx-category" name="category">${categoryOptions}</select>
        </div>
        <div class="field">
          <label for="tx-amount">Nominal (Rp)</label>
          <input id="tx-amount" name="amount" type="number" step="1" min="1" placeholder="150000" value="${escapeHtml(draft.amount)}" required>
        </div>
        <div class="field">
          <button type="submit" class="btn btn-primary" data-submit-btn>Simpan Transaksi</button>
        </div>
      </form>
      ${feedbackHtml}
    </section>

    <section class="panel">
      <div class="filter-bar">
        <div class="pill-group" role="group" aria-label="Filter jenis transaksi">
          <button type="button" class="pill-btn${ui.txFilterType === 'all' ? ' is-active' : ''}" data-filter-type="all">Semua (${state.transactions.length})</button>
          <button type="button" class="pill-btn${ui.txFilterType === 'income' ? ' is-active' : ''}" data-filter-type="income">Pemasukan</button>
          <button type="button" class="pill-btn${ui.txFilterType === 'expense' ? ' is-active' : ''}" data-filter-type="expense">Pengeluaran</button>
        </div>
        <div>
          <select class="filter-select" id="filter-category" data-filter-category aria-label="Filter per kategori">
            ${filterCatOptions}
          </select>
        </div>
      </div>
      ${listHtml}
    </section>
  `;
}

export function renderBills(state, ui) {
  const paidBills = state.bills.filter((b) => b.paid);
  const unpaidBills = state.bills.filter((b) => !b.paid);
  const totalPaid = paidBills.reduce((s, b) => s + b.amount, 0);
  const totalUnpaid = unpaidBills.reduce((s, b) => s + b.amount, 0);
  const sorted = [...state.bills].sort((a, b) => Number(a.paid) - Number(b.paid) || a.dueDate.localeCompare(b.dueDate));

  const feedbackHtml = ui.billFeedback
    ? `<p class="form-feedback is-ok" role="status" style="margin-bottom:1rem">${escapeHtml(ui.billFeedback)}</p>`
    : '';

  return `
    <section class="page-header">
      <div>
        <h1 class="page-title">Jadwal Tagihan Bulanan</h1>
        <p class="page-lead">Pantau kewajiban rutin November 2026 agar terhindar dari denda keterlambatan.</p>
      </div>
    </section>

    <section class="stats-grid" aria-label="Ringkasan tagihan">
      <article class="stat-card accent-red">
        <div class="stat-label">Belum Dibayar (${unpaidBills.length})</div>
        <div class="stat-value${totalUnpaid > 0 ? ' text-danger' : ''}">${formatRp(totalUnpaid)}</div>
        <p class="stat-note">${unpaidBills.length > 0 ? 'Perlu pelunasan segera' : 'Seluruh tagihan beres'}</p>
      </article>
      <article class="stat-card accent-green">
        <div class="stat-label">Sudah Lunas (${paidBills.length})</div>
        <div class="stat-value text-green">${formatRp(totalPaid)}</div>
        <p class="stat-note">Dari total ${state.bills.length} tagihan rutin</p>
      </article>
    </section>

    <section class="panel">
      <h2 class="panel-title">Daftar Tagihan November 2026</h2>
      ${feedbackHtml}
      <table class="data-table">
        <thead>
          <tr>
            <th>Tagihan</th>
            <th>Jatuh Tempo</th>
            <th class="num-col">Nominal</th>
            <th>Status</th>
            <th class="num-col">Tindakan</th>
          </tr>
        </thead>
        <tbody>
          ${sorted.map((b) => `<tr>
            <td data-label="Tagihan"><strong>${escapeHtml(b.name)}</strong></td>
            <td data-label="Jatuh Tempo">${formatDate(b.dueDate)}</td>
            <td data-label="Nominal" class="num-col"><strong>${formatRp(b.amount)}</strong></td>
            <td data-label="Status">
              <span class="badge ${b.paid ? 'badge-paid' : 'badge-unpaid'}">${b.paid ? 'LUNAS' : 'BELUM'}</span>
            </td>
            <td data-label="Tindakan" class="num-col">
              ${b.paid
                ? `<button type="button" class="btn btn-paid btn-sm" data-pay-bill="${escapeHtml(b.id)}" disabled>Tandai lunas</button>`
                : `<button type="button" class="btn btn-primary btn-sm" data-pay-bill="${escapeHtml(b.id)}">Tandai lunas</button>`}
            </td>
          </tr>`).join('')}
        </tbody>
      </table>
    </section>
  `;
}

export function renderReport(state) {
  const m = computeMetrics(state);
  const months = DATA.history.map((h) => (
    h.id === '2026-11'
      ? { ...h, income: m.totalIncome, spent: m.totalSpent, byCategory: m.spentByCategory }
      : h
  ));

  const remainings = months.map((row) => row.income - row.spent);
  const avgRemaining = Math.round(remainings.reduce((a, b) => a + b, 0) / months.length);

  const octByCat = DATA.history[1].byCategory;
  const sepByCat = DATA.history[0].byCategory;
  let risingName = DATA.categories[0].name;
  let risingDelta = -Infinity;
  for (const cat of DATA.categories) {
    const delta = (m.spentByCategory[cat.name] || 0) - (octByCat[cat.name] || 0);
    if (delta > risingDelta) {
      risingDelta = delta;
      risingName = cat.name;
    }
  }
  const vsSep = (m.spentByCategory[risingName] || 0) - (sepByCat[risingName] || 0);

  return `
    <section class="page-header">
      <div>
        <h1 class="page-title">Laporan Perbandingan 3 Bulan</h1>
        <p class="page-lead">Evaluasi tren kas keluarga periode September, Oktober, dan November 2026.</p>
      </div>
    </section>

    <div class="grid-two">
      <section class="panel">
        <h2 class="panel-title">Grafik Pemasukan vs Pengeluaran</h2>
        <div class="chart-wrap">
          ${comparisonBarChart(months)}
        </div>
      </section>

      <section class="panel">
        <h2 class="panel-title">Wawasan Otomatis</h2>
        <div class="insight-grid">
          <div class="insight-card">
            <div class="stat-label">Kenaikan Kategori Terbesar</div>
            <p style="margin:0.35rem 0 0"><strong>${escapeHtml(risingName)}</strong> mengalami lonjakan tertinggi bulan ini (${risingDelta >= 0 ? `naik ${formatRp(risingDelta)}` : `turun ${formatRp(Math.abs(risingDelta))}`} dibanding Oktober, dan ${vsSep >= 0 ? `naik ${formatRp(vsSep)}` : `turun ${formatRp(Math.abs(vsSep))}`} dari September).</p>
          </div>
          <div class="insight-card">
            <div class="stat-label">Rata-rata Sisa Bulanan</div>
            <p style="margin:0.35rem 0 0">Rata-rata sisa kas bersih selama Sep–Nov 2026 adalah <strong class="${avgRemaining < 0 ? 'text-danger' : 'text-green'}">${formatRp(avgRemaining)}</strong> per bulan.</p>
          </div>
        </div>
      </section>
    </div>

    <section class="panel">
      <h2 class="panel-title">Tabel Perbandingan Bulanan (Sep–Nov 2026)</h2>
      <table class="data-table">
        <thead>
          <tr>
            <th>Bulan</th>
            <th class="num-col">Pemasukan</th>
            <th class="num-col">Pengeluaran</th>
            <th class="num-col">Sisa Bersih</th>
            <th class="num-col">Rasio Sisa</th>
          </tr>
        </thead>
        <tbody>
          ${months.map((row) => {
            const rem = row.income - row.spent;
            const ratio = row.income > 0 ? (rem / row.income) * 100 : 0;
            return `<tr>
              <td data-label="Bulan"><strong>${escapeHtml(row.fullLabel)}</strong></td>
              <td data-label="Pemasukan" class="num-col">${formatRp(row.income)}</td>
              <td data-label="Pengeluaran" class="num-col">${formatRp(row.spent)}</td>
              <td data-label="Sisa Bersih" class="num-col ${rem < 0 ? 'text-danger' : 'text-green'}"><strong>${formatRp(rem)}</strong></td>
              <td data-label="Rasio Sisa" class="num-col">${formatPct(ratio)}</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </section>
  `;
}

export function renderGoals(state, ui) {
  const draft = ui.goalDraft || { goalId: state.goals[0]?.id || 'goal-1', amount: '' };
  const goalOptions = state.goals.map((g) => (
    `<option value="${escapeHtml(g.id)}"${draft.goalId === g.id ? ' selected' : ''}>${escapeHtml(g.name)} (Target ${formatRp(g.target)})</option>`
  )).join('');

  const feedbackHtml = ui.goalFeedback
    ? `<p id="goal-feedback" class="form-feedback ${ui.goalFeedback.isError ? 'is-error' : 'is-ok'}" role="alert">${escapeHtml(ui.goalFeedback.text)}</p>`
    : '';

  const cardsHtml = state.goals.map((g) => {
    const pct = g.target > 0 ? (g.saved / g.target) * 100 : 0;
    const shortfall = Math.max(0, g.target - g.saved);
    const trackPct = Math.min(100, Math.max(0, pct));
    return `<article class="goal-card">
      <div class="budget-top">
        <h2 class="budget-name">${escapeHtml(g.name)}</h2>
        <span class="budget-pct text-green">${formatPct(pct)}</span>
      </div>
      <div class="stat-value" style="font-size:1.75rem;margin-bottom:0.25rem">${formatRp(g.saved)}</div>
      <div class="budget-figures">Target <strong>${formatRp(g.target)}</strong></div>
      <div class="progress-track" role="progressbar" aria-label="${escapeHtml(g.name)}" aria-valuenow="${Math.round(pct)}" aria-valuemin="0" aria-valuemax="100">
        <div class="progress-fill" style="width: ${trackPct.toFixed(1)}%"></div>
      </div>
      <div class="budget-foot">
        <span>${shortfall === 0 ? 'Target tercapai!' : `Kurang ${formatRp(shortfall)}`}</span>
      </div>
    </article>`;
  }).join('');

  return `
    <section class="page-header">
      <div>
        <h1 class="page-title">Tujuan Tabungan Keluarga</h1>
        <p class="page-lead">Progres dana jangka pendek dan panjang Keluarga Santoso.</p>
      </div>
    </section>

    <section class="goals-grid" aria-label="Daftar tujuan tabungan">
      ${cardsHtml}
    </section>

    <section class="panel">
      <h2 class="panel-title">Tambah Setoran Tujuan</h2>
      <form id="goal-form" class="form-grid" novalidate>
        <div class="field field-wide">
          <label for="goal-select">Pilih Tujuan</label>
          <select id="goal-select" name="goalId">${goalOptions}</select>
        </div>
        <div class="field">
          <label for="goal-amount">Nominal Setoran (Rp)</label>
          <input id="goal-amount" name="amount" type="number" step="1" placeholder="250000" value="${escapeHtml(draft.amount)}" required>
        </div>
        <div class="field">
          <button type="submit" class="btn btn-primary" data-submit-btn>Tambah Setoran</button>
        </div>
      </form>
      ${feedbackHtml}
    </section>
  `;
}
