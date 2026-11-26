// State + persistence for Dompet Rumah (in-memory state, localStorage mirror).
//
// The store owns all mutations: every write goes through validation here,
// so the views can stay dumb templates. Amounts are always whole rupiah;
// a value that rounds to Rp 0 (e.g. 0.4) is rejected everywhere, and any
// amount above MAX_AMOUNT is rejected. Loaded state is sanitised — a
// corrupt or foreign payload falls back to the seed data.

import { DATA } from './data.js';

export const STORAGE_KEY = 'dompet-rumah-v1';
export const MAX_AMOUNT = 1000000000;

export const VALID_CATEGORIES = [...DATA.categories.map((k) => k.name), 'Pemasukan'];
const KATEGORI_SAH = new Set(VALID_CATEGORIES);

let keadaan = null;
let peringatanSimpan = '';
let penghitungId = 100;

function salinSeed() {
  return {
    transactions: DATA.transactions.map((t) => ({ ...t })),
    bills: DATA.bills.map((b) => ({ ...b })),
    goals: DATA.goals.map((g) => ({ ...g })),
  };
}

function hariIniLokal() {
  const kini = new Date();
  const tahun = kini.getFullYear();
  const bulan = String(kini.getMonth() + 1).padStart(2, '0');
  const hari = String(kini.getDate()).padStart(2, '0');
  return `${tahun}-${bulan}-${hari}`;
}

export function getMaxAllowedDate() {
  const hariIni = hariIniLokal();
  if (hariIni > DATA.month.referenceDate) return hariIni;
  return DATA.month.referenceDate;
}

export function isValidIsoDate(teks) {
  if (typeof teks !== 'string') return false;
  const cocok = teks.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (cocok === null) return false;
  const tahun = Number(cocok[1]);
  const bulan = Number(cocok[2]);
  const hari = Number(cocok[3]);
  const tanggal = new Date(Date.UTC(tahun, bulan - 1, hari));
  return tanggal.getUTCFullYear() === tahun
    && tanggal.getUTCMonth() === bulan - 1
    && tanggal.getUTCDate() === hari;
}

// Returns the rounded whole-rupiah amount, or null when the raw value is
// not a usable amount (empty, non-numeric, <= 0, over the cap, or rounding
// down to zero).
function jumlahSah(mentah) {
  if (mentah === '' || mentah === null || mentah === undefined) return null;
  if (typeof mentah === 'boolean') return null;
  const angka = Number(mentah);
  if (Number.isFinite(angka) === false) return null;
  if (angka <= 0 || angka > MAX_AMOUNT) return null;
  const bulat = Math.round(angka);
  if (bulat <= 0) return null;
  return bulat;
}

function transaksiSah(tx) {
  if (tx === null || typeof tx !== 'object') return false;
  if (typeof tx.id !== 'string' || tx.id.trim() === '') return false;
  if (typeof tx.description !== 'string' || tx.description.trim() === '') return false;
  if (tx.type !== 'income' && tx.type !== 'expense') return false;
  if (KATEGORI_SAH.has(tx.category) === false) return false;
  if (isValidIsoDate(tx.date) === false) return false;
  if (tx.date > getMaxAllowedDate()) return false;
  if (typeof tx.amount !== 'number' || Number.isFinite(tx.amount) === false) return false;
  return tx.amount >= 1 && tx.amount <= MAX_AMOUNT;
}

function bersihkanMuatan(muatan) {
  if (muatan === null || typeof muatan !== 'object') return null;
  if (Array.isArray(muatan.transactions) === false) return null;
  if (Array.isArray(muatan.bills) === false) return null;
  if (Array.isArray(muatan.goals) === false) return null;

  const transaksi = muatan.transactions
    .filter(transaksiSah)
    .map((t) => ({
      id: t.id.trim(),
      date: t.date,
      description: t.description.trim(),
      category: t.category,
      amount: Math.round(t.amount),
      type: t.type,
    }));
  if (muatan.transactions.length > 0 && transaksi.length === 0) return null;

  const tagihan = muatan.bills
    .filter((b) => b !== null && typeof b === 'object'
      && typeof b.id === 'string' && typeof b.name === 'string'
      && isValidIsoDate(b.dueDate) && jumlahSah(b.amount) !== null)
    .map((b) => {
      const lunas = Boolean(b.paid || b.status === 'lunas');
      return {
        id: b.id,
        name: b.name,
        amount: Math.round(b.amount),
        dueDate: b.dueDate,
        paid: lunas,
        status: lunas ? 'lunas' : 'belum',
      };
    });
  if (tagihan.length === 0) return null;

  const tujuan = muatan.goals
    .filter((g) => g !== null && typeof g === 'object'
      && typeof g.id === 'string' && typeof g.name === 'string'
      && jumlahSah(g.target) !== null && Number.isFinite(Number(g.saved)))
    .map((g) => ({
      id: g.id,
      name: g.name,
      target: Math.round(g.target),
      saved: Math.min(MAX_AMOUNT, Math.max(0, Math.round(Number(g.saved)))),
    }));
  if (tujuan.length === 0) return null;

  return { transactions: transaksi, bills: tagihan, goals: tujuan };
}

function simpanKeadaan() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(keadaan));
    peringatanSimpan = '';
  } catch (galat) {
    const penuh = galat !== null && (galat.name === 'QuotaExceededError' || galat.code === 22);
    peringatanSimpan = penuh
      ? 'Penyimpanan lokal penuh (QuotaExceededError). Perubahan tetap aktif di memori sesi ini.'
      : 'Penyimpanan lokal tidak dapat diakses. Perubahan disimpan sementara di memori.';
  }
}

export function loadState() {
  peringatanSimpan = '';
  try {
    const mentah = window.localStorage.getItem(STORAGE_KEY);
    if (mentah === null || mentah === '') {
      keadaan = salinSeed();
      return keadaan;
    }
    const bersih = bersihkanMuatan(JSON.parse(mentah));
    keadaan = bersih === null ? salinSeed() : bersih;
  } catch (_galat) {
    keadaan = salinSeed();
  }
  return keadaan;
}

export function getState() {
  if (keadaan === null) return loadState();
  return keadaan;
}

export function getStorageWarning() {
  return peringatanSimpan;
}

function gagal(pesan) {
  return { ok: false, error: pesan };
}

export function addTransaction(masukan) {
  const state = getState();
  const deskripsi = typeof masukan.description === 'string' ? masukan.description.trim() : '';
  if (deskripsi === '') return gagal('Deskripsi transaksi wajib diisi.');
  if (masukan.type !== 'income' && masukan.type !== 'expense') {
    return gagal('Jenis transaksi tidak valid.');
  }
  if (KATEGORI_SAH.has(masukan.category) === false) return gagal('Kategori tidak dikenali.');
  if (isValidIsoDate(masukan.date) === false) return gagal('Format tanggal tidak valid.');
  if (masukan.date > getMaxAllowedDate()) return gagal('Tanggal masa depan tidak diperbolehkan.');

  const jumlah = jumlahSah(masukan.amount);
  if (jumlah === null) {
    const angka = Number(masukan.amount);
    if (masukan.amount === '' || masukan.amount === null || Number.isFinite(angka) === false || angka <= 0) {
      return gagal('Nominal harus berupa angka lebih dari Rp 0.');
    }
    if (angka > MAX_AMOUNT) return gagal('Nominal maksimal adalah Rp 1.000.000.000.');
    return gagal('Nominal harus berupa angka lebih dari Rp 0.');
  }

  penghitungId += 1;
  const baru = {
    id: `tx-u-${Date.now()}-${penghitungId}`,
    date: masukan.date,
    description: deskripsi,
    category: masukan.category,
    amount: jumlah,
    type: masukan.type,
  };
  state.transactions.unshift(baru);
  simpanKeadaan();
  return { ok: true, transaction: baru };
}

export function deleteTransaction(id) {
  const state = getState();
  state.transactions = state.transactions.filter((t) => t.id !== id);
  simpanKeadaan();
  return { ok: true };
}

export function markBillPaid(id) {
  const state = getState();
  const tagihan = state.bills.find((b) => b.id === id);
  if (tagihan === undefined) return gagal('Tagihan tidak ditemukan.');
  if (tagihan.paid) return { ok: true, alreadyPaid: true };
  tagihan.paid = true;
  tagihan.status = 'lunas';
  simpanKeadaan();
  return { ok: true, alreadyPaid: false };
}

export function addGoalDeposit(goalId, mentahJumlah) {
  const state = getState();
  const tujuan = state.goals.find((g) => g.id === goalId);
  if (tujuan === undefined) return gagal('Tujuan tabungan tidak ditemukan.');
  const jumlah = jumlahSah(mentahJumlah);
  if (jumlah === null) {
    const angka = Number(mentahJumlah);
    if (mentahJumlah === '' || mentahJumlah === null || Number.isFinite(angka) === false || angka <= 0) {
      return gagal('Nominal setoran harus lebih dari Rp 0.');
    }
    if (angka > MAX_AMOUNT) return gagal('Nominal setoran maksimal Rp 1.000.000.000.');
    return gagal('Nominal setoran harus lebih dari Rp 0.');
  }
  tujuan.saved = Math.min(MAX_AMOUNT, tujuan.saved + jumlah);
  simpanKeadaan();
  return { ok: true, goal: tujuan };
}
