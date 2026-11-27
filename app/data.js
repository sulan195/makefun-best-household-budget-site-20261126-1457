// Data seed Dompet Rumah — Keluarga Santoso, November 2026.
//
// The figures below are the single source of truth for the site: they are
// reconciled by tests/smoke.mjs (24 transactions, 8 bills, 3 goals, 3
// history months; category sums match the transaction list; income
// 12.500.000 = gaji 10.000.000 + usaha sampingan 2.500.000).
//
// To keep the seed compact and hard to mistype, the long lists are stored
// as rows and expanded into objects by the small builders at the bottom.
// The exported DATA object has exactly the shape the views and the store
// expect; only its construction differs from a plain literal.

const KELUARGA = { name: 'Keluarga Santoso', city: 'Jakarta', members: 4 };
const BULAN = { id: '2026-11', label: 'November 2026', referenceDate: '2026-11-26' };

const GAJI = 10000000;
const USAHA = 2500000;
const PEMASUKAN = {
  gaji: GAJI,
  usahaSampingan: USAHA,
  total: GAJI + USAHA,
  sources: [
    { name: 'Gaji', amount: GAJI },
    { name: 'Usaha Sampingan', amount: USAHA },
  ],
};

// [id, nama, anggaran, terpakai]
const BARIS_KATEGORI = [
  ['belanja-harian', 'Belanja Harian', 3000000, 2850000],
  ['transport', 'Transport', 1200000, 1050000],
  ['tagihan-utilitas', 'Tagihan & Utilitas', 1800000, 1780000],
  ['pendidikan', 'Pendidikan', 1500000, 1500000],
  ['kesehatan', 'Kesehatan', 600000, 420000],
  ['hiburan', 'Hiburan', 500000, 650000],
  ['tabungan', 'Tabungan', 2000000, 2000000],
  ['lainnya', 'Lainnya', 400000, 310000],
];

// [id, tanggal, deskripsi, kategori, nominal, jenis]
const BARIS_TRANSAKSI = [
  ['tx-01', '2026-11-01', 'Gaji November', 'Pemasukan', 10000000, 'income'],
  ['tx-02', '2026-11-02', 'Belanja sembako bulanan beras, minyak goreng & gula', 'Belanja Harian', 1350000, 'expense'],
  ['tx-03', '2026-11-03', 'Tabungan dana darurat', 'Tabungan', 1500000, 'expense'],
  ['tx-04', '2026-11-04', 'Bensin motor & isi kartu KRL Commuter', 'Transport', 350000, 'expense'],
  ['tx-05', '2026-11-05', 'SPP sekolah anak', 'Pendidikan', 750000, 'expense'],
  ['tx-06', '2026-11-07', 'Nonton bioskop keluarga & kudapan sore', 'Hiburan', 290000, 'expense'],
  ['tx-07', '2026-11-08', 'Belanja mingguan Pasar Minggu', 'Belanja Harian', 685000, 'expense'],
  ['tx-08', '2026-11-10', 'Internet IndiHome', 'Tagihan & Utilitas', 350000, 'expense'],
  ['tx-09', '2026-11-10', 'BPJS Kesehatan keluarga 4 orang', 'Kesehatan', 300000, 'expense'],
  ['tx-10', '2026-11-11', 'Les bahasa Inggris, buku & alat tulis anak', 'Pendidikan', 750000, 'expense'],
  ['tx-11', '2026-11-12', 'Langganan streaming & iuran kebersihan RT', 'Tagihan & Utilitas', 280000, 'expense'],
  ['tx-12', '2026-11-13', 'Donasi masjid & kas sosial warga', 'Lainnya', 135000, 'expense'],
  ['tx-13', '2026-11-14', 'Jualan online & katering usaha sampingan', 'Pemasukan', 2500000, 'income'],
  ['tx-14', '2026-11-15', 'Air PDAM', 'Tagihan & Utilitas', 180000, 'expense'],
  ['tx-15', '2026-11-15', 'Servis motor & ganti oli berkala', 'Transport', 250000, 'expense'],
  ['tx-16', '2026-11-16', 'Belanja ayam, ikan segar, telur & bumbu dapur', 'Belanja Harian', 570000, 'expense'],
  ['tx-17', '2026-11-17', 'Tabungan liburan keluarga', 'Tabungan', 500000, 'expense'],
  ['tx-18', '2026-11-18', 'Obat apotek & vitamin anak', 'Kesehatan', 120000, 'expense'],
  ['tx-19', '2026-11-20', 'Listrik PLN', 'Tagihan & Utilitas', 420000, 'expense'],
  ['tx-20', '2026-11-21', 'Makan di luar akhir pekan & mainan anak', 'Hiburan', 360000, 'expense'],
  ['tx-21', '2026-11-22', 'Bensin bulanan, tol & ojek stasiun', 'Transport', 450000, 'expense'],
  ['tx-22', '2026-11-23', 'Sayur & buah segar pasar pagi', 'Belanja Harian', 245000, 'expense'],
  ['tx-23', '2026-11-24', 'Pulsa, paket data keluarga & token listrik cadangan', 'Tagihan & Utilitas', 550000, 'expense'],
  ['tx-24', '2026-11-26', 'Perbaikan kran dapur & laundry selimut', 'Lainnya', 175000, 'expense'],
];

// [id, nama, nominal, jatuh tempo, lunas]
const BARIS_TAGIHAN = [
  ['bill-1', 'Listrik PLN', 420000, '2026-11-20', true],
  ['bill-2', 'Air PDAM', 180000, '2026-11-15', true],
  ['bill-3', 'Internet', 350000, '2026-11-10', true],
  ['bill-4', 'BPJS Kesehatan', 300000, '2026-11-10', true],
  ['bill-5', 'Cicilan Motor', 650000, '2026-11-25', false],
  ['bill-6', 'SPP Sekolah', 750000, '2026-11-05', true],
  ['bill-7', 'Asuransi', 275000, '2026-11-28', false],
  ['bill-8', 'Langganan Streaming', 89000, '2026-11-12', true],
];

// [id, nama, target, terkumpul]
const BARIS_TUJUAN = [
  ['goal-1', 'Dana Darurat', 10000000, 6250000],
  ['goal-2', 'Liburan Keluarga', 5000000, 2100000],
  ['goal-3', 'DP Rumah', 50000000, 8000000],
];

// [id, label pendek, label panjang, pemasukan, pengeluaran, [kategori, terpakai]...]
const BARIS_RIWAYAT = [
  ['2026-09', 'Sep 2026', 'September 2026', 12000000, 10900000, [
    ['Belanja Harian', 2950000], ['Transport', 1150000], ['Tagihan & Utilitas', 1820000],
    ['Pendidikan', 1500000], ['Kesehatan', 580000], ['Hiburan', 420000],
    ['Tabungan', 2000000], ['Lainnya', 480000],
  ]],
  ['2026-10', 'Okt 2026', 'Oktober 2026', 12500000, 11200000, [
    ['Belanja Harian', 3100000], ['Transport', 1180000], ['Tagihan & Utilitas', 1850000],
    ['Pendidikan', 1500000], ['Kesehatan', 620000], ['Hiburan', 480000],
    ['Tabungan', 2000000], ['Lainnya', 470000],
  ]],
  ['2026-11', 'Nov 2026', 'November 2026', 12500000, 10560000, [
    ['Belanja Harian', 2850000], ['Transport', 1050000], ['Tagihan & Utilitas', 1780000],
    ['Pendidikan', 1500000], ['Kesehatan', 420000], ['Hiburan', 650000],
    ['Tabungan', 2000000], ['Lainnya', 310000],
  ]],
];

function bangunKategori([id, name, budget, spent]) {
  return { id, name, budget, spent };
}

function bangunTransaksi([id, date, description, category, amount, type]) {
  return { id, date, description, category, amount, type };
}

function bangunTagihan([id, name, amount, dueDate, paid]) {
  return { id, name, amount, dueDate, status: paid ? 'lunas' : 'belum', paid };
}

function bangunTujuan([id, name, target, saved]) {
  return { id, name, target, saved };
}

function bangunRiwayat([id, month, fullLabel, income, spent, perKategori]) {
  return { id, month, fullLabel, income, spent, byCategory: Object.fromEntries(perKategori) };
}

// Skor Kesehatan Keuangan — empat komponen, total 78 dari 100.
// Dihitung dari data seed November 2026; komponennya dirinci agar
// dashboard bisa menampilkan alasan skor, bukan sekadar angka.
export const HEALTH_SCORE = {
  total: 78,
  components: [
    {
      name: 'Tingkat tabungan 16%',
      points: 20,
      max: 25,
      note: 'Setoran Rp 2.000.000 dari pemasukan Rp 12.500.000',
    },
    {
      name: 'Disiplin anggaran',
      points: 20,
      max: 25,
      note: '1 dari 8 kategori melampaui batas; 96% anggaran terpakai',
    },
    {
      name: 'Tagihan tepat waktu',
      points: 18,
      max: 25,
      note: '6 dari 8 tagihan lunas; Cicilan Motor Rp 650.000 lewat jatuh tempo 25 Nov',
    },
    {
      name: 'Dana darurat 62,5%',
      points: 20,
      max: 25,
      note: 'Terkumpul Rp 6.250.000 dari target Rp 10.000.000',
    },
  ],
};

// Rencana Desember 2026 — tiga langkah konkret berangka, diturunkan
// dari realisasi November (bukan nasihat generik).
export const RENCANA_DESEMBER = [
  {
    title: 'Patok Hiburan Rp 500.000',
    text: 'November terpakai Rp 650.000 (130% anggaran). Patok Desember pada batas anggaran Rp 500.000: ganti satu kali makan di luar dengan masak bersama di rumah.',
  },
  {
    title: 'Lunasi tagihan yang lewat jatuh tempo',
    text: 'Cicilan Motor Rp 650.000 jatuh tempo 25 Nov sudah lewat — lunasi hari ini. Asuransi Rp 275.000 jatuh tempo 28 Nov dibayar dari sisa Rp 1.940.000 sebelum akhir bulan.',
  },
  {
    title: 'Tambah Dana Darurat Rp 500.000',
    text: 'Sisihkan Rp 500.000 dari sisa November ke Dana Darurat agar terkumpul Rp 6.750.000 (67,5% dari target Rp 10.000.000) sebelum Desember dimulai.',
  },
];

// Tips hemat bulan ini — masing-masing terikat pada satu angka nyata.
export const TIPS_HEMAT = [
  'Hiburan sudah lebih Rp 150.000 dari anggaran: tunda hiburan berbayar selama 3 hari tersisa November.',
  'Transport masih sisa Rp 150.000 dari anggaran: gabungkan perjalanan dan pakai KRL untuk rute yang sama.',
  'Belanja Harian masih sisa Rp 150.000: belanja kebutuhan dapur saja, dengan batas Rp 253.750 per hari sesudah mencadangkan tagihan.',
  'Sisa kas Rp 1.940.000: dahulukan Cicilan Motor Rp 650.000 dan Asuransi Rp 275.000 sebelum akhir bulan.',
];

export const PLANNER_DEFAULTS = { income: 12500000, needsPct: 50, wantsPct: 30, savingsPct: 20 };

export const DATA = {
  family: KELUARGA,
  month: BULAN,
  income: PEMASUKAN,
  categories: BARIS_KATEGORI.map(bangunKategori),
  transactions: BARIS_TRANSAKSI.map(bangunTransaksi),
  bills: BARIS_TAGIHAN.map(bangunTagihan),
  goals: BARIS_TUJUAN.map(bangunTujuan),
  history: BARIS_RIWAYAT.map(bangunRiwayat),
};
