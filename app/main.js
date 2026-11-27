// App shell for Dompet Rumah: routing (hash-based), event delegation and
// the localStorage banner. The views are pure renderers; this module is
// the only place that touches the DOM. All state mutations go through
// the store; after every mutation the current route is re-rendered.

import { DATA } from './data.js';
import {
  loadState,
  getState,
  getStorageWarning,
  addTransaction,
  deleteTransaction,
  markBillPaid,
  addGoalDeposit,
} from './store.js';
import {
  renderDashboard,
  renderBudget,
  renderTransactions,
  renderBills,
  renderReport,
  renderGoals,
} from './views.js';
import { renderPlanner, plannerDefaults } from './planner.js';

// [hash, renderer] — the order matches the nav in app/index.html.
const DAFTAR_RUTE = [
  ['#/', renderDashboard],
  ['#/anggaran', renderBudget],
  ['#/transaksi', renderTransactions],
  ['#/tagihan', renderBills],
  ['#/laporan', renderReport],
  ['#/tujuan', renderGoals],
  ['#/perencana', renderPlanner],
];
const PETA_RUTE = new Map(DAFTAR_RUTE);

// UI state that lives outside the store: the transaction form draft, the
// active filters and the one-line feedback shown after an action.
const ui = {
  txFilterType: 'all',
  txFilterCategory: 'all',
  txDraft: null,
  txFeedback: null,
  billFeedback: '',
  goalDraft: null,
  goalFeedback: null,
  planner: plannerDefaults(),
};

let sedangMenyimpan = false;

function perbaruiBanner() {
  const banner = document.getElementById('storage-banner');
  if (banner === null) return;
  const peringatan = getStorageWarning();
  banner.textContent = peringatan;
  banner.hidden = peringatan === '';
}

function ruteAktif() {
  const mentah = window.location.hash || '#/';
  if (PETA_RUTE.has(mentah) === false) {
    window.location.replace('#/');
    return '#/';
  }
  return mentah;
}

function gambarUlang() {
  const rute = ruteAktif();
  const wadah = document.getElementById('app');
  if (wadah === null) return;
  wadah.innerHTML = PETA_RUTE.get(rute)(getState(), ui);
  for (const tautan of document.querySelectorAll('.nav-link')) {
    const aktif = tautan.getAttribute('data-route') === rute;
    tautan.classList.toggle('is-active', aktif);
    if (aktif) tautan.setAttribute('aria-current', 'page');
    else tautan.removeAttribute('aria-current');
  }
  perbaruiBanner();
}

function bacaFormulir(form) {
  const data = new FormData(form);
  const ambil = (nama) => String(data.get(nama) || '');
  return { ambil, data };
}

function tanganiKirim(event) {
  const form = event.target;
  if (form instanceof HTMLFormElement === false) return;
  if (sedangMenyimpan) return;
  event.preventDefault();
  sedangMenyimpan = true;
  const tombol = form.querySelector('[data-submit-btn]');
  if (tombol !== null) tombol.disabled = true;

  try {
    if (form.id === 'tx-form') {
      const { ambil } = bacaFormulir(form);
      const kiriman = {
        date: ambil('date'),
        description: ambil('description'),
        category: ambil('category'),
        amount: ambil('amount'),
        type: ambil('type'),
      };
      const hasil = addTransaction(kiriman);
      ui.txDraft = hasil.ok
        ? { date: DATA.month.referenceDate, description: '', category: 'Belanja Harian', amount: '', type: 'expense' }
        : kiriman;
      ui.txFeedback = {
        isError: hasil.ok === false,
        text: hasil.ok ? 'Transaksi berhasil disimpan.' : hasil.error,
      };
    } else if (form.id === 'goal-form') {
      const { ambil } = bacaFormulir(form);
      const idTujuan = ambil('goalId');
      const jumlah = ambil('amount');
      const hasil = addGoalDeposit(idTujuan, jumlah);
      ui.goalDraft = hasil.ok ? { goalId: idTujuan, amount: '' } : { goalId: idTujuan, amount: jumlah };
      ui.goalFeedback = {
        isError: hasil.ok === false,
        text: hasil.ok ? 'Setoran berhasil ditambahkan ke tujuan.' : hasil.error,
      };
    }
    gambarUlang();
  } finally {
    sedangMenyimpan = false;
    if (tombol !== null) tombol.disabled = false;
  }
}

function tanganiKlik(event) {
  const target = event.target instanceof Element ? event.target.closest('button') : null;
  if (target === null) return;

  if (target.hasAttribute('data-filter-type')) {
    ui.txFilterType = target.getAttribute('data-filter-type') || 'all';
    ui.txFeedback = null;
    gambarUlang();
    return;
  }
  if (target.hasAttribute('data-delete-tx')) {
    deleteTransaction(target.getAttribute('data-delete-tx') || '');
    ui.txFeedback = { isError: false, text: 'Transaksi telah dihapus.' };
    gambarUlang();
    return;
  }
  if (target.hasAttribute('data-pay-bill')) {
    const hasil = markBillPaid(target.getAttribute('data-pay-bill') || '');
    if (hasil.ok) ui.billFeedback = 'Status tagihan tercatat lunas.';
    gambarUlang();
  }
}

function tanganiUbah(event) {
  const elemen = event.target;
  if (elemen instanceof HTMLInputElement && elemen.hasAttribute('data-planner-field')) {
    const bidang = elemen.getAttribute('data-planner-field') || '';
    const angka = Number(elemen.value);
    if (Number.isFinite(angka) === false) return;
    if (bidang === 'income') ui.planner.income = Math.max(0, Math.min(1000000000, Math.round(angka)));
    if (bidang === 'needsPct') ui.planner.needsPct = Math.max(0, Math.min(100, angka));
    if (bidang === 'wantsPct') ui.planner.wantsPct = Math.max(0, Math.min(100, angka));
    if (bidang === 'savingsPct') ui.planner.savingsPct = Math.max(0, Math.min(100, angka));
    gambarUlang();
    return;
  }
  if (elemen instanceof HTMLSelectElement === false) return;
  if (elemen.hasAttribute('data-filter-category')) {
    ui.txFilterCategory = elemen.value;
    ui.txFeedback = null;
    gambarUlang();
    return;
  }
  if (elemen.id === 'tx-type' && elemen.value === 'income') {
    const pilihKategori = document.getElementById('tx-category');
    const masihBelanja = pilihKategori instanceof HTMLSelectElement
      && pilihKategori.value === 'Belanja Harian';
    if (masihBelanja) pilihKategori.value = 'Pemasukan';
  }
}

loadState();
const wadahApp = document.getElementById('app');
if (wadahApp !== null) {
  wadahApp.addEventListener('submit', tanganiKirim);
  wadahApp.addEventListener('click', tanganiKlik);
  wadahApp.addEventListener('change', tanganiUbah);
}
window.addEventListener('hashchange', () => {
  ui.txFeedback = null;
  ui.billFeedback = '';
  ui.goalFeedback = null;
  gambarUlang();
});
gambarUlang();
