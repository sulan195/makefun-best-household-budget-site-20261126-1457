// Perencana Anggaran 50/30/20 — Dompet Rumah.
//
// Satu alat interaktif: keluarga memasukkan pemasukan, menggeser tiga
// pos (Kebutuhan / Keinginan / Tabungan), dan langsung melihat rupiah
// tiap pos plus perbandingannya dengan realisasi November 2026 yang
// sebenarnya. Modul ini murni: tanpa DOM, tanpa store — shell (main.js)
// yang memasang nilai slider ke ui.planner dan me-render ulang.
//
// Pemetaan aktual November (dari DATA seed):
//   Kebutuhan = Belanja Harian + Transport + Tagihan & Utilitas +
//     Pendidikan + Kesehatan + Lainnya = Rp 7.910.000 (63% pemasukan)
//   Keinginan = Hiburan = Rp 650.000 (5%)
//   Tabungan  = Tabungan = Rp 2.000.000 (16%)

import { DATA, PLANNER_DEFAULTS } from './data.js';
import { formatRp, formatPct, escapeHtml } from './format.js';

const POS_KEBUTUHAN = ['Belanja Harian', 'Transport', 'Tagihan & Utilitas', 'Pendidikan', 'Kesehatan', 'Lainnya'];
const POS_KEINGINAN = ['Hiburan'];
const POS_TABUNGAN = ['Tabungan'];

const BATAS_PEMASUKAN = 1000000000;

export function plannerDefaults() {
  return { ...PLANNER_DEFAULTS };
}

function persenAman(nilai, ganti) {
  const angka = Number(nilai);
  if (Number.isFinite(angka) === false) return ganti;
  return Math.max(0, Math.min(100, angka));
}

function pemasukanAman(nilai) {
  const angka = Number(nilai);
  if (Number.isFinite(angka) === false || angka < 0) return PLANNER_DEFAULTS.income;
  return Math.min(BATAS_PEMASUKAN, Math.round(angka));
}

function jumlahKategori(state, namaPos) {
  let jumlah = 0;
  for (const tx of state.transactions) {
    if (tx.type !== 'expense') continue;
    if (namaPos.includes(tx.category)) jumlah += tx.amount;
  }
  return jumlah;
}

export function computePlan(income, needsPct, wantsPct, savingsPct) {
  const pemasukan = pemasukanAman(income);
  let kebutuhan = persenAman(needsPct, PLANNER_DEFAULTS.needsPct);
  let keinginan = persenAman(wantsPct, PLANNER_DEFAULTS.wantsPct);
  let tabungan = persenAman(savingsPct, PLANNER_DEFAULTS.savingsPct);
  const total = kebutuhan + keinginan + tabungan;
  if (total <= 0) {
    // Ketiga slider nol: kembali ke default 50/30/20 agar pembagian
    // tetap 100% seperti janji UI (temuan Luna Fase 5).
    kebutuhan = PLANNER_DEFAULTS.needsPct;
    keinginan = PLANNER_DEFAULTS.wantsPct;
    tabungan = PLANNER_DEFAULTS.savingsPct;
  } else if (total !== 100) {
    kebutuhan = (kebutuhan / total) * 100;
    keinginan = (keinginan / total) * 100;
    tabungan = (tabungan / total) * 100;
  }
  const pemasukanAktual = DATA.income.total;
  const jumlahPos = (namaPos) => DATA.categories
    .filter((kat) => namaPos.includes(kat.name))
    .reduce((jumlah, kat) => jumlah + kat.spent, 0);
  const aktualKebutuhan = jumlahPos(POS_KEBUTUHAN);
  const aktualKeinginan = jumlahPos(POS_KEINGINAN);
  const aktualTabungan = jumlahPos(POS_TABUNGAN);
  const persenDari = (nilai) => (pemasukanAktual > 0 ? (nilai / pemasukanAktual) * 100 : 0);
  return {
    income: pemasukan,
    needsPct: kebutuhan,
    wantsPct: keinginan,
    savingsPct: tabungan,
    needsAmount: Math.round((pemasukan * kebutuhan) / 100),
    wantsAmount: Math.round((pemasukan * keinginan) / 100),
    savingsAmount: Math.round((pemasukan * tabungan) / 100),
    actual: {
      needs: aktualKebutuhan,
      wants: aktualKeinginan,
      savings: aktualTabungan,
      needsPct: persenDari(aktualKebutuhan),
      wantsPct: persenDari(aktualKeinginan),
      savingsPct: persenDari(aktualTabungan),
    },
    deltas: {
      // Delta = aktual November vs rencana PADA PEMASUKAN AKTUAL (Rp 12,5 jt)
      // dengan persen slider saat ini — jadi label "Lebih/Kurang dari target"
      // selalu cocok dengan kartu yang terlihat (temuan Luna Fase 5).
      needs: aktualKebutuhan - Math.round((pemasukanAktual * kebutuhan) / 100),
      wants: aktualKeinginan - Math.round((pemasukanAktual * keinginan) / 100),
      savings: aktualTabungan - Math.round((pemasukanAktual * tabungan) / 100),
    },
  };
}

export function actualSplit(state) {
  return {
    needs: jumlahKategori(state, POS_KEBUTUHAN),
    wants: jumlahKategori(state, POS_KEINGINAN),
    savings: jumlahKategori(state, POS_TABUNGAN),
  };
}

function kartuRencana(judul, persen, rencanaRp, aktualRp, persenAktual, selisih, keterangan) {
  const arah = selisih > 0
    ? `Lebih ${formatRp(Math.abs(selisih))} dari target`
    : selisih < 0
      ? `Kurang ${formatRp(Math.abs(selisih))} dari target`
      : 'Tepat pada target';
  return `<article class="plan-card">
      <div class="stat-label">${escapeHtml(judul)}</div>
      <div class="stat-value">${formatPct(persen)}</div>
      <div class="budget-figures">Rencana <strong>${formatRp(rencanaRp)}</strong></div>
      <div class="budget-figures">Aktual Nov <strong>${formatRp(aktualRp)}</strong> (${formatPct(persenAktual)} pemasukan)</div>
      <div class="budget-foot"><span>${escapeHtml(keterangan)}</span><span class="${selisih > 0 ? 'text-danger' : 'text-green'}">${escapeHtml(arah)}</span></div>
    </article>`;
}

export function renderPlanner(state, ui) {
  const draf = ui.planner || plannerDefaults();
  const rencana = computePlan(draf.income, draf.needsPct, draf.wantsPct, draf.savingsPct);
  const aktual = actualSplit(state);
  const persenAktual = (nilai) => (state.transactions.length > 0 && DATA.income.total > 0
    ? (nilai / DATA.income.total) * 100
    : 0);

  return `
    <section class="page-header">
      <div>
        <h1 class="page-title">Perencana Anggaran 50/30/20</h1>
        <p class="page-lead">Atur pemasukan dan geser pembagiannya — bandingkan langsung dengan realisasi November 2026 Keluarga Santoso.</p>
      </div>
    </section>

    <section class="panel">
      <h2 class="panel-title">Atur Rencana Anda</h2>
      <form id="planner-form" class="form-grid" novalidate>
        <div class="field">
          <label for="planner-income">Pemasukan per Bulan (Rp)</label>
          <input id="planner-income" name="income" type="number" step="1" min="0" max="1000000000" value="${rencana.income}" data-planner-field="income">
        </div>
        <div class="field">
          <label for="planner-needs">Kebutuhan — ${formatPct(rencana.needsPct)}</label>
          <input id="planner-needs" name="needsPct" type="range" min="0" max="100" step="1" value="${Math.round(rencana.needsPct)}" data-planner-field="needsPct">
        </div>
        <div class="field">
          <label for="planner-wants">Keinginan — ${formatPct(rencana.wantsPct)}</label>
          <input id="planner-wants" name="wantsPct" type="range" min="0" max="100" step="1" value="${Math.round(rencana.wantsPct)}" data-planner-field="wantsPct">
        </div>
        <div class="field">
          <label for="planner-savings">Tabungan — ${formatPct(rencana.savingsPct)}</label>
          <input id="planner-savings" name="savingsPct" type="range" min="0" max="100" step="1" value="${Math.round(rencana.savingsPct)}" data-planner-field="savingsPct">
        </div>
      </form>
      <p class="stat-note">Bila ketiga pos tidak berjumlah 100%, pembagiannya dinormalisasi otomatis agar tetap 100%.</p>
    </section>

    <section class="stats-grid" aria-label="Hasil rencana 50/30/20">
      ${kartuRencana(`Kebutuhan (${formatPct(rencana.needsPct)})`, rencana.needsPct, rencana.needsAmount, aktual.needs, persenAktual(aktual.needs), rencana.deltas.needs, 'Belanja harian, transport, tagihan, pendidikan, kesehatan')}
      ${kartuRencana(`Keinginan (${formatPct(rencana.wantsPct)})`, rencana.wantsPct, rencana.wantsAmount, aktual.wants, persenAktual(aktual.wants), rencana.deltas.wants, 'Hiburan dan kesenangan keluarga')}
      ${kartuRencana(`Tabungan (${formatPct(rencana.savingsPct)})`, rencana.savingsPct, rencana.savingsAmount, aktual.savings, persenAktual(aktual.savings), rencana.deltas.savings, 'Dana darurat, liburan, DP rumah')}
    </section>

    <section class="panel">
      <h2 class="panel-title">Membaca Hasil November</h2>
      <p style="margin:0 0 0.5rem">Dari pemasukan Rp 12.500.000, aturan 50/30/20 berarti Rp 6.250.000 untuk kebutuhan, Rp 3.750.000 untuk keinginan, dan Rp 2.500.000 untuk tabungan.</p>
      <p style="margin:0 0 0.5rem">Realisasi November: kebutuhan mencapai Rp 7.910.000 (63% pemasukan) — lebih Rp 1.660.000 dari target, didorong biaya tetap seperti SPP, listrik, dan cicilan. Keinginan hanya Rp 650.000 (5%), jauh di bawah batas 30%.</p>
      <p style="margin:0">Tabungan Rp 2.000.000 (16%) masih kurang Rp 500.000 dari target Rp 2.500.000. Menutup selisih ini paling mudah dari pos keinginan yang longgar dan dari pengurangan Hiburan yang sudah melampaui anggaran.</p>
    </section>
  `;
}
