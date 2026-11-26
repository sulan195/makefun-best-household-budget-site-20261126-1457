import { DATA } from './data.js';
import {
  loadState,
  getState,
  getStorageWarning,
  addTransaction,
  deleteTransaction,
  markBillPaid,
  addGoalDeposit
} from './store.js';
import {
  renderDashboard,
  renderBudget,
  renderTransactions,
  renderBills,
  renderReport,
  renderGoals
} from './views.js';

const ROUTES = {
  '#/': renderDashboard,
  '#/anggaran': renderBudget,
  '#/transaksi': renderTransactions,
  '#/tagihan': renderBills,
  '#/laporan': renderReport,
  '#/tujuan': renderGoals
};

const ui = {
  txFilterType: 'all',
  txFilterCategory: 'all',
  txDraft: null,
  txFeedback: null,
  billFeedback: '',
  goalDraft: null,
  goalFeedback: null
};

let savingLock = false;

function syncBanner() {
  const banner = document.getElementById('storage-banner');
  if (!banner) return;
  const warning = getStorageWarning();
  banner.textContent = warning;
  banner.hidden = !warning;
}

function currentRoute() {
  const raw = window.location.hash || '#/';
  if (!Object.prototype.hasOwnProperty.call(ROUTES, raw)) {
    window.location.replace('#/');
    return '#/';
  }
  return raw;
}

function renderApp() {
  const route = currentRoute();
  const mount = document.getElementById('app');
  if (!mount) return;
  mount.innerHTML = ROUTES[route](getState(), ui);

  for (const link of document.querySelectorAll('.nav-link')) {
    const active = link.getAttribute('data-route') === route;
    link.classList.toggle('is-active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  syncBanner();
}

function handleAppSubmit(event) {
  const form = event.target;
  if (!(form instanceof HTMLFormElement) || savingLock) return;
  event.preventDefault();
  savingLock = true;
  const btn = form.querySelector('[data-submit-btn]');
  if (btn) btn.disabled = true;

  try {
    const fd = new FormData(form);
    if (form.id === 'tx-form') {
      const payload = {
        date: String(fd.get('date') || ''),
        description: String(fd.get('description') || ''),
        category: String(fd.get('category') || ''),
        amount: String(fd.get('amount') || ''),
        type: String(fd.get('type') || '')
      };
      const res = addTransaction(payload);
      ui.txDraft = res.ok
        ? { date: DATA.month.referenceDate, description: '', category: 'Belanja Harian', amount: '', type: 'expense' }
        : payload;
      ui.txFeedback = { isError: !res.ok, text: res.ok ? 'Transaksi berhasil disimpan.' : res.error };
    } else if (form.id === 'goal-form') {
      const goalId = String(fd.get('goalId') || '');
      const amount = String(fd.get('amount') || '');
      const res = addGoalDeposit(goalId, amount);
      ui.goalDraft = res.ok ? { goalId, amount: '' } : { goalId, amount };
      ui.goalFeedback = { isError: !res.ok, text: res.ok ? 'Setoran berhasil ditambahkan ke tujuan.' : res.error };
    }
    renderApp();
  } finally {
    savingLock = false;
  }
}

function handleAppClick(event) {
  const target = event.target instanceof Element ? event.target.closest('button') : null;
  if (!target) return;

  if (target.hasAttribute('data-filter-type')) {
    ui.txFilterType = target.getAttribute('data-filter-type') || 'all';
    ui.txFeedback = null;
    renderApp();
  } else if (target.hasAttribute('data-delete-tx')) {
    deleteTransaction(target.getAttribute('data-delete-tx') || '');
    ui.txFeedback = { isError: false, text: 'Transaksi telah dihapus.' };
    renderApp();
  } else if (target.hasAttribute('data-pay-bill')) {
    const res = markBillPaid(target.getAttribute('data-pay-bill') || '');
    if (res.ok) ui.billFeedback = 'Status tagihan tercatat lunas.';
    renderApp();
  }
}

function handleAppChange(event) {
  const el = event.target;
  if (!(el instanceof HTMLSelectElement)) return;
  if (el.hasAttribute('data-filter-category')) {
    ui.txFilterCategory = el.value;
    ui.txFeedback = null;
    renderApp();
  } else if (el.id === 'tx-type' && el.value === 'income') {
    const catSelect = document.getElementById('tx-category');
    if (catSelect instanceof HTMLSelectElement && catSelect.value === 'Belanja Harian') {
      catSelect.value = 'Pemasukan';
    }
  }
}

loadState();
const appEl = document.getElementById('app');
if (appEl) {
  appEl.addEventListener('submit', handleAppSubmit);
  appEl.addEventListener('click', handleAppClick);
  appEl.addEventListener('change', handleAppChange);
}
window.addEventListener('hashchange', () => {
  ui.txFeedback = null;
  ui.billFeedback = '';
  ui.goalFeedback = null;
  renderApp();
});
renderApp();
