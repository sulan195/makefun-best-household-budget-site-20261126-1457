import { DATA } from './data.js';

export const STORAGE_KEY = 'dompet-rumah-v1';
export const MAX_AMOUNT = 1000000000;
export const VALID_CATEGORIES = [...DATA.categories.map((c) => c.name), 'Pemasukan'];
const CATEGORY_SET = new Set(VALID_CATEGORIES);

let memoryState = null;
let storageWarning = '';
let idCounter = 100;

function cloneSeed() {
  return {
    transactions: DATA.transactions.map((t) => ({ ...t })),
    bills: DATA.bills.map((b) => ({ ...b })),
    goals: DATA.goals.map((g) => ({ ...g }))
  };
}

export function getMaxAllowedDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const localIso = `${y}-${m}-${d}`;
  return localIso > DATA.month.referenceDate ? localIso : DATA.month.referenceDate;
}

export function isValidIsoDate(str) {
  if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const [y, m, d] = str.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function parseValidAmount(raw) {
  if (raw === '' || raw === null || raw === undefined || typeof raw === 'boolean') return null;
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0 || num > MAX_AMOUNT) return null;
  const rounded = Math.round(num);
  if (rounded <= 0) return null; // e.g. 0.4 rounds to Rp 0 — not a valid amount
  return rounded;
}

function isValidTransaction(tx) {
  if (!tx || typeof tx !== 'object') return false;
  if (typeof tx.id !== 'string' || !tx.id.trim()) return false;
  if (typeof tx.description !== 'string' || !tx.description.trim()) return false;
  if (tx.type !== 'income' && tx.type !== 'expense') return false;
  if (!CATEGORY_SET.has(tx.category)) return false;
  if (!isValidIsoDate(tx.date) || tx.date > getMaxAllowedDate()) return false;
  return typeof tx.amount === 'number' && Number.isFinite(tx.amount) && tx.amount >= 1 && tx.amount <= MAX_AMOUNT;
}

function sanitizeLoaded(parsed) {
  if (!parsed || typeof parsed !== 'object') return null;
  if (!Array.isArray(parsed.transactions) || !Array.isArray(parsed.bills) || !Array.isArray(parsed.goals)) {
    return null;
  }
  const transactions = parsed.transactions.filter(isValidTransaction).map((t) => ({
    id: t.id.trim(),
    date: t.date,
    description: t.description.trim(),
    category: t.category,
    amount: Math.round(t.amount),
    type: t.type
  }));
  if (parsed.transactions.length > 0 && transactions.length === 0) return null;

  const bills = parsed.bills
    .filter((b) => b && typeof b.id === 'string' && typeof b.name === 'string' && isValidIsoDate(b.dueDate) && parseValidAmount(b.amount) !== null)
    .map((b) => {
      const paid = Boolean(b.paid || b.status === 'lunas');
      return { id: b.id, name: b.name, amount: Math.round(b.amount), dueDate: b.dueDate, paid, status: paid ? 'lunas' : 'belum' };
    });
  if (bills.length === 0) return null;

  const goals = parsed.goals
    .filter((g) => g && typeof g.id === 'string' && typeof g.name === 'string' && parseValidAmount(g.target) !== null && Number.isFinite(Number(g.saved)))
    .map((g) => ({
      id: g.id,
      name: g.name,
      target: Math.round(g.target),
      saved: Math.min(MAX_AMOUNT, Math.max(0, Math.round(Number(g.saved))))
    }));
  if (goals.length === 0) return null;

  return { transactions, bills, goals };
}

function saveState() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryState));
    storageWarning = '';
  } catch (err) {
    const isQuota = err && (err.name === 'QuotaExceededError' || err.code === 22);
    storageWarning = isQuota
      ? 'Penyimpanan lokal penuh (QuotaExceededError). Perubahan tetap aktif di memori sesi ini.'
      : 'Penyimpanan lokal tidak dapat diakses. Perubahan disimpan sementara di memori.';
  }
}

export function loadState() {
  storageWarning = '';
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      memoryState = cloneSeed();
      return memoryState;
    }
    const clean = sanitizeLoaded(JSON.parse(raw));
    memoryState = clean || cloneSeed();
  } catch (_err) {
    memoryState = cloneSeed();
  }
  return memoryState;
}

export function getState() {
  return memoryState || loadState();
}

export function getStorageWarning() {
  return storageWarning;
}

export function addTransaction(input) {
  const state = getState();
  const description = typeof input.description === 'string' ? input.description.trim() : '';
  if (!description) return { ok: false, error: 'Deskripsi transaksi wajib diisi.' };
  if (input.type !== 'income' && input.type !== 'expense') return { ok: false, error: 'Jenis transaksi tidak valid.' };
  if (!CATEGORY_SET.has(input.category)) return { ok: false, error: 'Kategori tidak dikenali.' };
  if (!isValidIsoDate(input.date)) return { ok: false, error: 'Format tanggal tidak valid.' };
  if (input.date > getMaxAllowedDate()) return { ok: false, error: 'Tanggal masa depan tidak diperbolehkan.' };

  const num = Number(input.amount);
  if (input.amount === '' || input.amount === null || !Number.isFinite(num) || num <= 0) {
    return { ok: false, error: 'Nominal harus berupa angka lebih dari Rp 0.' };
  }
  if (num > MAX_AMOUNT) return { ok: false, error: 'Nominal maksimal adalah Rp 1.000.000.000.' };
  const amount = Math.round(num);
  if (amount <= 0) return { ok: false, error: 'Nominal harus berupa angka lebih dari Rp 0.' };

  idCounter += 1;
  const tx = { id: `tx-u-${Date.now()}-${idCounter}`, date: input.date, description, category: input.category, amount, type: input.type };
  state.transactions.unshift(tx);
  saveState();
  return { ok: true, transaction: tx };
}

export function deleteTransaction(id) {
  const state = getState();
  state.transactions = state.transactions.filter((t) => t.id !== id);
  saveState();
  return { ok: true };
}

export function markBillPaid(id) {
  const state = getState();
  const bill = state.bills.find((b) => b.id === id);
  if (!bill) return { ok: false, error: 'Tagihan tidak ditemukan.' };
  if (bill.paid) return { ok: true, alreadyPaid: true };
  bill.paid = true;
  bill.status = 'lunas';
  saveState();
  return { ok: true, alreadyPaid: false };
}

export function addGoalDeposit(goalId, rawAmount) {
  const state = getState();
  const goal = state.goals.find((g) => g.id === goalId);
  if (!goal) return { ok: false, error: 'Tujuan tabungan tidak ditemukan.' };
  const num = Number(rawAmount);
  if (rawAmount === '' || rawAmount === null || !Number.isFinite(num) || num <= 0) {
    return { ok: false, error: 'Nominal setoran harus lebih dari Rp 0.' };
  }
  if (num > MAX_AMOUNT) return { ok: false, error: 'Nominal setoran maksimal Rp 1.000.000.000.' };
  const amount = Math.round(num);
  if (amount <= 0) return { ok: false, error: 'Nominal setoran harus lebih dari Rp 0.' };
  goal.saved = Math.min(MAX_AMOUNT, goal.saved + amount);
  saveState();
  return { ok: true, goal };
}
