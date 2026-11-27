// View renderers for Dompet Rumah — pure functions from (state, ui) to
// HTML strings. Nothing here touches the DOM or the store; the app shell
// (app/main.js) mounts the returned markup and wires the events. All
// figures come from computeMetrics so every page agrees on the same
// totals; the same renderers are exercised by tests/smoke.mjs.

import { DATA, HEALTH_SCORE, RENCANA_DESEMBER, TIPS_HEMAT } from './data.js';
import { formatRp, formatDate, formatPct, escapeHtml, truncateText } from './format.js';
import { barChart, comparisonBarChart, progressBar, donutChart, healthGauge } from './charts.js';
import { VALID_CATEGORIES, getMaxAllowedDate } from './store.js';

function hariSejakEpoch(iso) {
  const [tahun, bulan, hari] = iso.split('-').map(Number);
  return Math.floor(Date.UTC(tahun, bulan - 1, hari) / 86400000);
}

export function computeMetrics(state) {
  let pemasukan = 0;
  let belanja = 0;
  const perKategori = {};
  for (const kat of DATA.categories) perKategori[kat.name] = 0;

  for (const tx of state.transactions) {
    if (tx.type === 'income') {
      pemasukan += tx.amount;
      continue;
    }
    if (tx.type !== 'expense') continue;
    belanja += tx.amount;
    perKategori[tx.category] = (perKategori[tx.category] || 0) + tx.amount;
  }

  const sisa = pemasukan - belanja;
  const setorTabungan = perKategori['Tabungan'] || 0;
  const lajuTabungan = pemasukan > 0 ? (setorTabungan / pemasukan) * 100 : 0;

  const kategori = DATA.categories.map((kat) => {
    const terpakai = perKategori[kat.name] || 0;
    const selisih = kat.budget - terpakai;
    const persen = kat.budget > 0 ? (terpakai / kat.budget) * 100 : 0;
    return { ...kat, spent: terpakai, diff: selisih, pct: persen, over: terpakai > kat.budget };
  });

  const totalAnggaran = DATA.categories.reduce((jumlah, kat) => jumlah + kat.budget, 0);
  const sisaAnggaran = totalAnggaran - belanja;

  const hariAcuan = hariSejakEpoch(DATA.month.referenceDate);
  const [tahunAcuan, bulanAcuan] = DATA.month.referenceDate.split('-').map(Number);
  const hariDalamBulan = new Date(Date.UTC(tahunAcuan, bulanAcuan, 0)).getUTCDate();
  const hariTersisa = Math.max(0, hariDalamBulan - Number(DATA.month.referenceDate.split('-')[2]));
  const tagihanSegera = state.bills
    .filter((tagihan) => tagihan.paid === false)
    .map((tagihan) => ({ ...tagihan, daysLeft: hariSejakEpoch(tagihan.dueDate) - hariAcuan }))
    .filter((tagihan) => tagihan.daysLeft >= -7 && tagihan.daysLeft <= 7)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  // Sisa per hari HANYA dari uang bebas: sisa dikurangi tagihan jatuh tempo
  // yang belum dibayar (temuan Luna Fase 5). Seed: Cicilan Motor Rp 650.000
  // + Asuransi Rp 275.000 = Rp 925.000 dicadangkan; bebas Rp 1.015.000.
  const tagihanDicadangkan = tagihanSegera.reduce((jumlah, tagihan) => jumlah + tagihan.amount, 0);
  const sisaBebas = Math.max(0, sisa - tagihanDicadangkan);
  const sisaPerHari = hariTersisa > 0 ? sisaBebas / hariTersisa : sisaBebas;

  return {
    totalIncome: pemasukan,
    totalSpent: belanja,
    remaining: sisa,
    tabunganSpent: setorTabungan,
    savingsRate: lajuTabungan,
    totalBudget: totalAnggaran,
    budgetRemaining: sisaAnggaran,
    categories: kategori,
    spentByCategory: perKategori,
    dueSoonBills: tagihanSegera,
    daysLeftInMonth: hariTersisa,
    remainingPerDay: sisaPerHari,
    reservedBills: tagihanDicadangkan,
    freeRemaining: sisaBebas,
  };
}

function itemPeringkat(kat, peringkat, totalBelanja) {
  const pangsa = totalBelanja > 0 ? (kat.spent / totalBelanja) * 100 : 0;
  return `<li class="rank-item">
      <span class="rank-num">${peringkat + 1}</span>
      <div class="rank-main">
        <span class="rank-name">${escapeHtml(kat.name)}</span>
        <span class="rank-sub">${formatPct(pangsa)} dari total pengeluaran</span>
      </div>
      <span class="rank-amount">${formatRp(kat.spent)}</span>
    </li>`;
}

function itemTagihanJatuhTempo(tagihan) {
  const kapan = tagihan.daysLeft < 0
    ? `Lewat ${Math.abs(tagihan.daysLeft)} hari — segera lunasi`
    : tagihan.daysLeft === 0
      ? 'Jatuh tempo hari ini'
      : `${tagihan.daysLeft} hari lagi`;
  return `<li class="bill-due-item">
        <div>
          <strong>${escapeHtml(tagihan.name)}</strong>
          <div class="rank-sub">Jatuh tempo ${formatDate(tagihan.dueDate)} (${kapan})</div>
        </div>
        <div style="text-align:right">
          <div class="rank-amount text-danger">${formatRp(tagihan.amount)}</div>
          <a href="#/tagihan" class="rank-sub">Kelola tagihan</a>
        </div>
      </li>`;
}

function kotakSaran(kategoriLebih, sisa) {
  const butir = TIPS_HEMAT.map((tip) => `<li>${escapeHtml(tip)}</li>`).join('');
  const judul = kategoriLebih.length > 0
    ? `Saran Hemat Bulan Ini: Kendalikan Pos ${escapeHtml(kategoriLebih[0].name)} — lebih ${formatRp(Math.abs(kategoriLebih[0].diff))}`
    : 'Saran Hemat Bulan Ini: Pertahankan Disiplin Belanja';
  return `<section class="tip-box${kategoriLebih.length > 0 ? ' tip-alert' : ''}">
        <div class="tip-heading${kategoriLebih.length > 0 ? ' text-danger' : ' text-green'}">${judul}</div>
        <ul class="tip-list">${butir}</ul>
      </section>`;
}

function panelSkorKesehatan() {
  const komponen = HEALTH_SCORE.components.map((komponen) => (
    `<li class="health-row"><span>${escapeHtml(komponen.name)}</span><span><strong>${komponen.points}/${komponen.max}</strong> — ${escapeHtml(komponen.note)}</span></li>`
  )).join('');
  return `<section class="panel">
        <h2 class="panel-title">Skor Kesehatan Keuangan</h2>
        ${healthGauge(HEALTH_SCORE.total, { title: 'Skor kesehatan keuangan keluarga 78 dari 100' })}
        <ul class="health-list">${komponen}</ul>
      </section>`;
}

function panelDonut(ringkas) {
  // Seluruh pengeluaran termasuk Tabungan (tercatat sebagai expense),
  // agar total donut Rp 10.560.000 cocok dengan total pengeluaran
  // (temuan Luna Fase 5: sebelumnya Rp 8.560.000 tanpa penjelasan).
  const segmen = ringkas.categories
    .map((kat) => ({ label: kat.name, value: kat.spent }));
  return `<section class="panel">
        <h2 class="panel-title">Pangsa Pengeluaran November</h2>
        ${donutChart(segmen, { title: 'Pangsa pengeluaran per kategori November 2026' })}
      </section>`;
}

export function renderDashboard(state) {
  const ringkas = computeMetrics(state);
  const tigaBesar = [...ringkas.categories].sort((a, b) => b.spent - a.spent).slice(0, 3);
  const kategoriLebih = ringkas.categories.filter((kat) => kat.over);

  const itemGrafik = ringkas.categories.map((kat) => ({
    label: kat.name,
    value: kat.spent,
    budget: kat.budget,
    over: kat.over,
  }));

  const htmlPeringkat = tigaBesar.map((kat, idx) => itemPeringkat(kat, idx, ringkas.totalSpent)).join('');

  const htmlTagihan = ringkas.dueSoonBills.length === 0
    ? '<div class="empty-state">Semua tagihan dalam 7 hari ke depan sudah lunas.</div>'
    : `<ul class="bill-due-list">${ringkas.dueSoonBills.map(itemTagihanJatuhTempo).join('')}</ul>`;

  const htmlSaran = kotakSaran(kategoriLebih, ringkas.remaining);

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
        <div class="stat-value text-green">${formatRp(ringkas.totalIncome)}</div>
        <p class="stat-note">Gaji ${formatRp(DATA.income.gaji)} + Usaha ${formatRp(DATA.income.usahaSampingan)}${ringkas.totalIncome > DATA.income.total ? ` + tambahan ${formatRp(ringkas.totalIncome - DATA.income.total)}` : ''}</p>
      </article>
      <article class="stat-card">
        <div class="stat-label">Pengeluaran</div>
        <div class="stat-value">${formatRp(ringkas.totalSpent)}</div>
        <p class="stat-note">Dari plafon anggaran ${formatRp(ringkas.totalBudget)}</p>
      </article>
      <article class="stat-card${ringkas.remaining < 0 ? ' accent-red' : ' accent-green'}">
        <div class="stat-label">Sisa</div>
        <div class="stat-value${ringkas.remaining < 0 ? ' text-danger' : ''}">${formatRp(ringkas.remaining)}</div>
        <p class="stat-note">${ringkas.remaining < 0 ? 'Defisit terhadap pemasukan' : 'Surplus kas berjalan'}</p>
      </article>
      <article class="stat-card accent-green">
        <div class="stat-label">Tingkat Tabungan</div>
        <div class="stat-value">${formatPct(ringkas.savingsRate)}</div>
        <p class="stat-note">Setoran tabungan ${formatRp(ringkas.tabunganSpent)}</p>
      </article>
    </section>

    <section class="per-day-strip" aria-label="Sisa kas per hari">
      <strong>Sisa bebas ${formatRp(ringkas.freeRemaining)} untuk ${ringkas.daysLeftInMonth} hari tersisa</strong>
      <span>— ${formatRp(Math.round(ringkas.remainingPerDay))} per hari sampai 30 November 2026 (sesudah mencadangkan tagihan ${formatRp(ringkas.reservedBills)})</span>
    </section>

    <div class="grid-two">
      ${panelSkorKesehatan()}
      ${panelDonut(ringkas)}
    </div>

    <div class="grid-two">
      <section class="panel">
        <h2 class="panel-title">Pengeluaran per Kategori vs Batas Anggaran</h2>
        <div class="chart-wrap">
          ${barChart(itemGrafik, { title: 'Pengeluaran per kategori bulan November 2026' })}
        </div>
        <p class="stat-note" style="margin-top:0.55rem">Garis putus-putus menandakan batas anggaran kategori. Batang merah menandakan pos melebihi anggaran.</p>
      </section>

      <div class="stack-col">
        <section class="panel">
          <h2 class="panel-title">3 Kategori Terbesar</h2>
          <ol class="rank-list">${htmlPeringkat}</ol>
        </section>

        <section class="panel">
          <h2 class="panel-title">Tagihan Jatuh Tempo (7 Hari)</h2>
          ${htmlTagihan}
        </section>
      </div>
    </div>

    ${htmlSaran}
  `;
}

function kartuAnggaran(kat) {
  const lencana = kat.over
    ? `<span class="badge badge-over">LEBIH ${formatRp(kat.spent - kat.budget)}</span>`
    : `<span class="${kat.diff < 0 ? 'text-danger' : 'text-green'}">Sisa ${formatRp(kat.diff)}</span>`;

  const saran = kat.over
    ? `<div class="budget-advice text-danger">Kurangi ${formatRp(kat.spent - kat.budget)} agar kembali ke anggaran.</div>`
    : '';

  return `<article class="budget-card${kat.over ? ' is-over' : ''}">
      <div class="budget-top">
        <h2 class="budget-name">${escapeHtml(kat.name)}</h2>
        <span class="budget-pct${kat.over ? ' text-danger' : ''}">${formatPct(kat.pct)}</span>
      </div>
      <div class="budget-figures">
        Terpakai <strong>${formatRp(kat.spent)}</strong> dari anggaran <strong>${formatRp(kat.budget)}</strong>
      </div>
      ${progressBar(kat.spent, kat.budget, kat.name)}
      ${saran}
      <div class="budget-foot">
        <span>Status</span>
        ${lencana}
      </div>
    </article>`;
}

export function renderBudget(state) {
  const ringkas = computeMetrics(state);
  const kartu = ringkas.categories.map(kartuAnggaran).join('');
  const persenTotal = ringkas.totalBudget > 0 ? (ringkas.totalSpent / ringkas.totalBudget) * 100 : 0;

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
        <div class="stat-value">${formatRp(ringkas.totalBudget)}</div>
        <p class="stat-note">8 kategori kebutuhan keluarga</p>
      </article>
      <article class="stat-card">
        <div class="stat-label">Total Terpakai</div>
        <div class="stat-value">${formatRp(ringkas.totalSpent)}</div>
        <p class="stat-note">${formatPct(persenTotal)} dari total anggaran</p>
      </article>
      <article class="stat-card${ringkas.budgetRemaining < 0 ? ' accent-red' : ' accent-green'}">
        <div class="stat-label">Sisa Anggaran</div>
        <div class="stat-value${ringkas.budgetRemaining < 0 ? ' text-danger' : ''}">${formatRp(ringkas.budgetRemaining)}</div>
        <p class="stat-note">Sisa kas dari pemasukan: <strong class="${ringkas.remaining < 0 ? 'text-danger' : ''}">${formatRp(ringkas.remaining)}</strong></p>
      </article>
    </section>

    <section class="budget-list" aria-label="Rincian kategori anggaran">
      ${kartu}
    </section>
  `;
}

function barisTransaksi(tx) {
  const pemasukan = tx.type === 'income';
  const bertanda = pemasukan ? `+${formatRp(tx.amount)}` : formatRp(-tx.amount);
  const deskripsiSingkat = truncateText(tx.description, 68);
  return `<tr>
              <td data-label="Tanggal">${formatDate(tx.date)}</td>
              <td data-label="Deskripsi"><div class="tx-desc" title="${escapeHtml(tx.description)}">${escapeHtml(deskripsiSingkat)}</div></td>
              <td data-label="Kategori">${escapeHtml(tx.category)}</td>
              <td data-label="Jenis"><span class="badge ${pemasukan ? 'badge-income' : 'badge-expense'}">${pemasukan ? 'Pemasukan' : 'Pengeluaran'}</span></td>
              <td data-label="Nominal" class="num-col ${pemasukan ? 'text-green' : ''}"><strong>${bertanda}</strong></td>
              <td data-label="Aksi" class="num-col">
                <button type="button" class="btn btn-danger-outline btn-sm" data-delete-tx="${escapeHtml(tx.id)}" aria-label="Hapus ${escapeHtml(deskripsiSingkat)}">Hapus</button>
              </td>
            </tr>`;
}

export function renderTransactions(state, antar) {
  const tanggalMaks = getMaxAllowedDate();
  const draf = antar.txDraft || {
    date: DATA.month.referenceDate,
    description: '',
    category: 'Belanja Harian',
    amount: '',
    type: 'expense',
  };

  const opsiKategori = VALID_CATEGORIES.map((kat) => (
    `<option value="${escapeHtml(kat)}"${draf.category === kat ? ' selected' : ''}>${escapeHtml(kat)}</option>`
  )).join('');

  const opsiFilterKategori = ['all', ...VALID_CATEGORIES].map((kat) => {
    const label = kat === 'all' ? 'Semua Kategori' : kat;
    return `<option value="${escapeHtml(kat)}"${antar.txFilterCategory === kat ? ' selected' : ''}>${escapeHtml(label)}</option>`;
  }).join('');

  const tersaring = [...state.transactions]
    .filter((tx) => (antar.txFilterType === 'all' ? true : tx.type === antar.txFilterType))
    .filter((tx) => (antar.txFilterCategory === 'all' ? true : tx.category === antar.txFilterCategory))
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));

  const htmlUmpan = antar.txFeedback
    ? `<p id="tx-feedback" class="form-feedback ${antar.txFeedback.isError ? 'is-error' : 'is-ok'}" role="alert">${escapeHtml(antar.txFeedback.text)}</p>`
    : '';

  const htmlDaftar = tersaring.length === 0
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
          ${tersaring.map(barisTransaksi).join('')}
        </tbody>
      </table>`;

  return `
    <section class="page-header">
      <div>
        <h1 class="page-title">Daftar & Catat Transaksi</h1>
        <p class="page-lead">Seluruh transaksi tersimpan otomatis di penyimpanan lokal peramban.</p>
      </div>
    </section>

    <div class="tx-layout">
    <section class="panel tx-form-panel">
      <h2 class="panel-title">Tambah Transaksi Baru</h2>
      <form id="tx-form" class="form-grid" novalidate>
        <div class="field">
          <label for="tx-date">Tanggal</label>
          <input id="tx-date" name="date" type="date" value="${escapeHtml(draf.date)}" max="${escapeHtml(tanggalMaks)}" required>
        </div>
        <div class="field field-wide">
          <label for="tx-description">Deskripsi</label>
          <input id="tx-description" name="description" type="text" maxlength="200" placeholder="Contoh: Belanja sayur di Pasar Minggu" value="${escapeHtml(draf.description)}" required>
        </div>
        <div class="field">
          <label for="tx-type">Jenis</label>
          <select id="tx-type" name="type">
            <option value="expense"${draf.type === 'expense' ? ' selected' : ''}>Pengeluaran</option>
            <option value="income"${draf.type === 'income' ? ' selected' : ''}>Pemasukan</option>
          </select>
        </div>
        <div class="field">
          <label for="tx-category">Kategori</label>
          <select id="tx-category" name="category">${opsiKategori}</select>
        </div>
        <div class="field">
          <label for="tx-amount">Nominal (Rp)</label>
          <input id="tx-amount" name="amount" type="number" step="1" min="1" placeholder="150000" value="${escapeHtml(draf.amount)}" required>
        </div>
        <div class="field">
          <button type="submit" class="btn btn-primary" data-submit-btn>Simpan Transaksi</button>
        </div>
      </form>
      ${htmlUmpan}
    </section>

    <section class="panel tx-list-panel">
      <div class="filter-bar">
        <div class="pill-group" role="group" aria-label="Filter jenis transaksi">
          <button type="button" class="pill-btn${antar.txFilterType === 'all' ? ' is-active' : ''}" data-filter-type="all">Semua (${state.transactions.length})</button>
          <button type="button" class="pill-btn${antar.txFilterType === 'income' ? ' is-active' : ''}" data-filter-type="income">Pemasukan</button>
          <button type="button" class="pill-btn${antar.txFilterType === 'expense' ? ' is-active' : ''}" data-filter-type="expense">Pengeluaran</button>
        </div>
        <div>
          <select class="filter-select" id="filter-category" data-filter-category aria-label="Filter per kategori">
            ${opsiFilterKategori}
          </select>
        </div>
      </div>
      ${htmlDaftar}
    </section>
    </div>
  `;
}

function barisTagihan(tagihan) {
  return `<tr>
            <td data-label="Tagihan"><strong>${escapeHtml(tagihan.name)}</strong></td>
            <td data-label="Jatuh Tempo">${formatDate(tagihan.dueDate)}</td>
            <td data-label="Nominal" class="num-col"><strong>${formatRp(tagihan.amount)}</strong></td>
            <td data-label="Status">
              <span class="badge ${tagihan.paid ? 'badge-paid' : 'badge-unpaid'}">${tagihan.paid ? 'LUNAS' : 'BELUM'}</span>
            </td>
            <td data-label="Tindakan" class="num-col">
              ${tagihan.paid
                ? `<button type="button" class="btn btn-paid btn-sm" data-pay-bill="${escapeHtml(tagihan.id)}" disabled>Tandai lunas</button>`
                : `<button type="button" class="btn btn-primary btn-sm" data-pay-bill="${escapeHtml(tagihan.id)}">Tandai lunas</button>`}
            </td>
          </tr>`;
}

export function renderBills(state, antar) {
  const lunas = state.bills.filter((tagihan) => tagihan.paid);
  const belum = state.bills.filter((tagihan) => tagihan.paid === false);
  const totalLunas = lunas.reduce((jumlah, tagihan) => jumlah + tagihan.amount, 0);
  const totalBelum = belum.reduce((jumlah, tagihan) => jumlah + tagihan.amount, 0);
  const terurut = [...state.bills].sort((a, b) => Number(a.paid) - Number(b.paid) || a.dueDate.localeCompare(b.dueDate));

  const htmlUmpan = antar.billFeedback
    ? `<p class="form-feedback is-ok" role="status" style="margin-bottom:1rem">${escapeHtml(antar.billFeedback)}</p>`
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
        <div class="stat-label">Belum Dibayar (${belum.length})</div>
        <div class="stat-value${totalBelum > 0 ? ' text-danger' : ''}">${formatRp(totalBelum)}</div>
        <p class="stat-note">${belum.length > 0 ? 'Perlu pelunasan segera' : 'Seluruh tagihan beres'}</p>
      </article>
      <article class="stat-card accent-green">
        <div class="stat-label">Sudah Lunas (${lunas.length})</div>
        <div class="stat-value text-green">${formatRp(totalLunas)}</div>
        <p class="stat-note">Dari total ${state.bills.length} tagihan rutin</p>
      </article>
    </section>

    <section class="panel">
      <h2 class="panel-title">Daftar Tagihan November 2026</h2>
      ${htmlUmpan}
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
          ${terurut.map(barisTagihan).join('')}
        </tbody>
      </table>
    </section>
  `;
}

export function renderReport(state) {
  const ringkas = computeMetrics(state);
  const bulanan = DATA.history.map((riwayat) => (
    riwayat.id === '2026-11'
      ? { ...riwayat, income: ringkas.totalIncome, spent: ringkas.totalSpent, byCategory: ringkas.spentByCategory }
      : riwayat
  ));

  const sisaPerBulan = bulanan.map((baris) => baris.income - baris.spent);
  const rataSisa = Math.round(sisaPerBulan.reduce((a, b) => a + b, 0) / bulanan.length);

  const perKategoriOkt = DATA.history[1].byCategory;
  const perKategoriSep = DATA.history[0].byCategory;
  let namaNaik = DATA.categories[0].name;
  let deltaNaik = -Infinity;
  for (const kat of DATA.categories) {
    const delta = (ringkas.spentByCategory[kat.name] || 0) - (perKategoriOkt[kat.name] || 0);
    if (delta > deltaNaik) {
      deltaNaik = delta;
      namaNaik = kat.name;
    }
  }
  const dariSep = (ringkas.spentByCategory[namaNaik] || 0) - (perKategoriSep[namaNaik] || 0);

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
          ${comparisonBarChart(bulanan)}
        </div>
      </section>

      <section class="panel">
        <h2 class="panel-title">Wawasan Otomatis</h2>
        <div class="insight-grid">
          <div class="insight-card">
            <div class="stat-label">Kenaikan Kategori Terbesar</div>
            <p style="margin:0.35rem 0 0"><strong>${escapeHtml(namaNaik)}</strong> mengalami lonjakan tertinggi bulan ini (${deltaNaik >= 0 ? `naik ${formatRp(deltaNaik)}` : `turun ${formatRp(Math.abs(deltaNaik))}`} dibanding Oktober, dan ${dariSep >= 0 ? `naik ${formatRp(dariSep)}` : `turun ${formatRp(Math.abs(dariSep))}`} dari September).</p>
          </div>
          <div class="insight-card">
            <div class="stat-label">Rata-rata Sisa Bulanan</div>
            <p style="margin:0.35rem 0 0">Rata-rata sisa kas bersih selama Sep–Nov 2026 adalah <strong class="${rataSisa < 0 ? 'text-danger' : 'text-green'}">${formatRp(rataSisa)}</strong> per bulan.</p>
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
          ${bulanan.map((baris) => {
            const sisaBulan = baris.income - baris.spent;
            const rasio = baris.income > 0 ? (sisaBulan / baris.income) * 100 : 0;
            return `<tr>
              <td data-label="Bulan"><strong>${escapeHtml(baris.fullLabel)}</strong></td>
              <td data-label="Pemasukan" class="num-col">${formatRp(baris.income)}</td>
              <td data-label="Pengeluaran" class="num-col">${formatRp(baris.spent)}</td>
              <td data-label="Sisa Bersih" class="num-col ${sisaBulan < 0 ? 'text-danger' : 'text-green'}"><strong>${formatRp(sisaBulan)}</strong></td>
              <td data-label="Rasio Sisa" class="num-col">${formatPct(rasio)}</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </section>

    <section class="panel">
      <h2 class="panel-title">Per Kategori per Bulan (Sep–Nov 2026)</h2>
      <table class="data-table">
        <thead>
          <tr>
            <th>Kategori</th>
            <th class="num-col">Sep 2026</th>
            <th class="num-col">Okt 2026</th>
            <th class="num-col">Nov 2026</th>
            <th class="num-col">Selisih Nov–Okt</th>
          </tr>
        </thead>
        <tbody>
          ${DATA.categories.map((kat) => {
            const sep = DATA.history[0].byCategory[kat.name] || 0;
            const okt = DATA.history[1].byCategory[kat.name] || 0;
            const nov = ringkas.spentByCategory[kat.name] || 0;
            const selisih = nov - okt;
            return `<tr>
              <td data-label="Kategori"><strong>${escapeHtml(kat.name)}</strong></td>
              <td data-label="Sep 2026" class="num-col">${formatRp(sep)}</td>
              <td data-label="Okt 2026" class="num-col">${formatRp(okt)}</td>
              <td data-label="Nov 2026" class="num-col">${formatRp(nov)}</td>
              <td data-label="Selisih Nov–Okt" class="num-col ${selisih > 0 ? 'text-danger' : 'text-green'}"><strong>${selisih >= 0 ? '+' : ''}${formatRp(selisih)}</strong></td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </section>

    <section class="panel">
      <h2 class="panel-title">Rencana Desember 2026</h2>
      <ol class="plan-list">
        ${RENCANA_DESEMBER.map((rencana) => `<li><strong>${escapeHtml(rencana.title)}.</strong> ${escapeHtml(rencana.text)}</li>`).join('')}
      </ol>
      <p class="stat-note">Rencana ini diturunkan dari realisasi November: patok Hiburan, lunasi tagihan yang lewat jatuh tempo, dan tambah Dana Darurat sebelum Desember dimulai.</p>
    </section>
  `;
}

function kartuTujuan(tujuan) {
  const persen = tujuan.target > 0 ? (tujuan.saved / tujuan.target) * 100 : 0;
  const kurang = Math.max(0, tujuan.target - tujuan.saved);
  const persenBatang = Math.min(100, Math.max(0, persen));
  return `<article class="goal-card">
      <div class="budget-top">
        <h2 class="budget-name">${escapeHtml(tujuan.name)}</h2>
        <span class="budget-pct text-green">${formatPct(persen)}</span>
      </div>
      <div class="stat-value" style="font-size:1.75rem;margin-bottom:0.25rem">${formatRp(tujuan.saved)}</div>
      <div class="budget-figures">Target <strong>${formatRp(tujuan.target)}</strong></div>
      <div class="progress-track" role="progressbar" aria-label="${escapeHtml(tujuan.name)}" aria-valuenow="${Math.round(persen)}" aria-valuemin="0" aria-valuemax="100">
        <div class="progress-fill" style="width: ${persenBatang.toFixed(1)}%"></div>
      </div>
      <div class="budget-foot">
        <span>${kurang === 0 ? 'Target tercapai!' : `Kurang ${formatRp(kurang)}`}</span>
      </div>
    </article>`;
}

export function renderGoals(state, antar) {
  const draf = antar.goalDraft || { goalId: state.goals[0]?.id || 'goal-1', amount: '' };
  const opsiTujuan = state.goals.map((tujuan) => (
    `<option value="${escapeHtml(tujuan.id)}"${draf.goalId === tujuan.id ? ' selected' : ''}>${escapeHtml(tujuan.name)} (Target ${formatRp(tujuan.target)})</option>`
  )).join('');

  const htmlUmpan = antar.goalFeedback
    ? `<p id="goal-feedback" class="form-feedback ${antar.goalFeedback.isError ? 'is-error' : 'is-ok'}" role="alert">${escapeHtml(antar.goalFeedback.text)}</p>`
    : '';

  const htmlKartu = state.goals.map(kartuTujuan).join('');

  return `
    <section class="page-header">
      <div>
        <h1 class="page-title">Tujuan Tabungan Keluarga</h1>
        <p class="page-lead">Progres dana jangka pendek dan panjang Keluarga Santoso.</p>
      </div>
    </section>

    <section class="goals-grid" aria-label="Daftar tujuan tabungan">
      ${htmlKartu}
    </section>

    <section class="panel">
      <h2 class="panel-title">Tambah Setoran Tujuan</h2>
      <form id="goal-form" class="form-grid" novalidate>
        <div class="field field-wide">
          <label for="goal-select">Pilih Tujuan</label>
          <select id="goal-select" name="goalId">${opsiTujuan}</select>
        </div>
        <div class="field">
          <label for="goal-amount">Nominal Setoran (Rp)</label>
          <input id="goal-amount" name="amount" type="number" step="1" placeholder="250000" value="${escapeHtml(draf.amount)}" required>
        </div>
        <div class="field">
          <button type="submit" class="btn btn-primary" data-submit-btn>Tambah Setoran</button>
        </div>
      </form>
      ${htmlUmpan}
    </section>
  `;
}
