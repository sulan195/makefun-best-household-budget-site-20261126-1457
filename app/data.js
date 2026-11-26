export const DATA = {
  family: {
    name: 'Keluarga Santoso',
    city: 'Jakarta',
    members: 4
  },
  month: {
    id: '2026-11',
    label: 'November 2026',
    referenceDate: '2026-11-26'
  },
  income: {
    gaji: 10000000,
    usahaSampingan: 2500000,
    total: 12500000,
    sources: [
      { name: 'Gaji', amount: 10000000 },
      { name: 'Usaha Sampingan', amount: 2500000 }
    ]
  },
  categories: [
    { id: 'belanja-harian', name: 'Belanja Harian', budget: 3000000, spent: 2850000 },
    { id: 'transport', name: 'Transport', budget: 1200000, spent: 1050000 },
    { id: 'tagihan-utilitas', name: 'Tagihan & Utilitas', budget: 1800000, spent: 1780000 },
    { id: 'pendidikan', name: 'Pendidikan', budget: 1500000, spent: 1500000 },
    { id: 'kesehatan', name: 'Kesehatan', budget: 600000, spent: 420000 },
    { id: 'hiburan', name: 'Hiburan', budget: 500000, spent: 650000 },
    { id: 'tabungan', name: 'Tabungan', budget: 2000000, spent: 2000000 },
    { id: 'lainnya', name: 'Lainnya', budget: 400000, spent: 310000 }
  ],
  transactions: [
    {
      id: 'tx-01',
      date: '2026-11-01',
      description: 'Gaji November',
      category: 'Pemasukan',
      amount: 10000000,
      type: 'income'
    },
    {
      id: 'tx-02',
      date: '2026-11-02',
      description: 'Belanja sembako bulanan beras, minyak goreng & gula',
      category: 'Belanja Harian',
      amount: 1350000,
      type: 'expense'
    },
    {
      id: 'tx-03',
      date: '2026-11-03',
      description: 'Tabungan dana darurat',
      category: 'Tabungan',
      amount: 1500000,
      type: 'expense'
    },
    {
      id: 'tx-04',
      date: '2026-11-04',
      description: 'Bensin motor & isi kartu KRL Commuter',
      category: 'Transport',
      amount: 350000,
      type: 'expense'
    },
    {
      id: 'tx-05',
      date: '2026-11-05',
      description: 'SPP sekolah anak',
      category: 'Pendidikan',
      amount: 750000,
      type: 'expense'
    },
    {
      id: 'tx-06',
      date: '2026-11-07',
      description: 'Nonton bioskop keluarga & kudapan sore',
      category: 'Hiburan',
      amount: 290000,
      type: 'expense'
    },
    {
      id: 'tx-07',
      date: '2026-11-08',
      description: 'Belanja mingguan Pasar Minggu',
      category: 'Belanja Harian',
      amount: 685000,
      type: 'expense'
    },
    {
      id: 'tx-08',
      date: '2026-11-10',
      description: 'Internet IndiHome',
      category: 'Tagihan & Utilitas',
      amount: 350000,
      type: 'expense'
    },
    {
      id: 'tx-09',
      date: '2026-11-10',
      description: 'BPJS Kesehatan keluarga 4 orang',
      category: 'Kesehatan',
      amount: 300000,
      type: 'expense'
    },
    {
      id: 'tx-10',
      date: '2026-11-11',
      description: 'Les bahasa Inggris, buku & alat tulis anak',
      category: 'Pendidikan',
      amount: 750000,
      type: 'expense'
    },
    {
      id: 'tx-11',
      date: '2026-11-12',
      description: 'Langganan streaming & iuran kebersihan RT',
      category: 'Tagihan & Utilitas',
      amount: 280000,
      type: 'expense'
    },
    {
      id: 'tx-12',
      date: '2026-11-13',
      description: 'Donasi masjid & kas sosial warga',
      category: 'Lainnya',
      amount: 135000,
      type: 'expense'
    },
    {
      id: 'tx-13',
      date: '2026-11-14',
      description: 'Jualan online & katering usaha sampingan',
      category: 'Pemasukan',
      amount: 2500000,
      type: 'income'
    },
    {
      id: 'tx-14',
      date: '2026-11-15',
      description: 'Air PDAM',
      category: 'Tagihan & Utilitas',
      amount: 180000,
      type: 'expense'
    },
    {
      id: 'tx-15',
      date: '2026-11-15',
      description: 'Servis motor & ganti oli berkala',
      category: 'Transport',
      amount: 250000,
      type: 'expense'
    },
    {
      id: 'tx-16',
      date: '2026-11-16',
      description: 'Belanja ayam, ikan segar, telur & bumbu dapur',
      category: 'Belanja Harian',
      amount: 570000,
      type: 'expense'
    },
    {
      id: 'tx-17',
      date: '2026-11-17',
      description: 'Tabungan liburan keluarga',
      category: 'Tabungan',
      amount: 500000,
      type: 'expense'
    },
    {
      id: 'tx-18',
      date: '2026-11-18',
      description: 'Obat apotek & vitamin anak',
      category: 'Kesehatan',
      amount: 120000,
      type: 'expense'
    },
    {
      id: 'tx-19',
      date: '2026-11-20',
      description: 'Listrik PLN',
      category: 'Tagihan & Utilitas',
      amount: 420000,
      type: 'expense'
    },
    {
      id: 'tx-20',
      date: '2026-11-21',
      description: 'Makan di luar akhir pekan & mainan anak',
      category: 'Hiburan',
      amount: 360000,
      type: 'expense'
    },
    {
      id: 'tx-21',
      date: '2026-11-22',
      description: 'Bensin bulanan, tol & ojek stasiun',
      category: 'Transport',
      amount: 450000,
      type: 'expense'
    },
    {
      id: 'tx-22',
      date: '2026-11-23',
      description: 'Sayur & buah segar pasar pagi',
      category: 'Belanja Harian',
      amount: 245000,
      type: 'expense'
    },
    {
      id: 'tx-23',
      date: '2026-11-24',
      description: 'Pulsa, paket data keluarga & token listrik cadangan',
      category: 'Tagihan & Utilitas',
      amount: 550000,
      type: 'expense'
    },
    {
      id: 'tx-24',
      date: '2026-11-26',
      description: 'Perbaikan kran dapur & laundry selimut',
      category: 'Lainnya',
      amount: 175000,
      type: 'expense'
    }
  ],
  bills: [
    { id: 'bill-1', name: 'Listrik PLN', amount: 420000, dueDate: '2026-11-20', status: 'lunas', paid: true },
    { id: 'bill-2', name: 'Air PDAM', amount: 180000, dueDate: '2026-11-15', status: 'lunas', paid: true },
    { id: 'bill-3', name: 'Internet', amount: 350000, dueDate: '2026-11-10', status: 'lunas', paid: true },
    { id: 'bill-4', name: 'BPJS Kesehatan', amount: 300000, dueDate: '2026-11-10', status: 'lunas', paid: true },
    { id: 'bill-5', name: 'Cicilan Motor', amount: 650000, dueDate: '2026-11-25', status: 'belum', paid: false },
    { id: 'bill-6', name: 'SPP Sekolah', amount: 750000, dueDate: '2026-11-05', status: 'lunas', paid: true },
    { id: 'bill-7', name: 'Asuransi', amount: 275000, dueDate: '2026-11-28', status: 'belum', paid: false },
    { id: 'bill-8', name: 'Langganan Streaming', amount: 89000, dueDate: '2026-11-12', status: 'lunas', paid: true }
  ],
  goals: [
    { id: 'goal-1', name: 'Dana Darurat', target: 10000000, saved: 6250000 },
    { id: 'goal-2', name: 'Liburan Keluarga', target: 5000000, saved: 2100000 },
    { id: 'goal-3', name: 'DP Rumah', target: 50000000, saved: 8000000 }
  ],
  history: [
    {
      id: '2026-09',
      month: 'Sep 2026',
      fullLabel: 'September 2026',
      income: 12000000,
      spent: 10900000,
      byCategory: {
        'Belanja Harian': 2950000,
        'Transport': 1150000,
        'Tagihan & Utilitas': 1820000,
        'Pendidikan': 1500000,
        'Kesehatan': 580000,
        'Hiburan': 420000,
        'Tabungan': 2000000,
        'Lainnya': 480000
      }
    },
    {
      id: '2026-10',
      month: 'Okt 2026',
      fullLabel: 'Oktober 2026',
      income: 12500000,
      spent: 11200000,
      byCategory: {
        'Belanja Harian': 3100000,
        'Transport': 1180000,
        'Tagihan & Utilitas': 1850000,
        'Pendidikan': 1500000,
        'Kesehatan': 620000,
        'Hiburan': 480000,
        'Tabungan': 2000000,
        'Lainnya': 470000
      }
    },
    {
      id: '2026-11',
      month: 'Nov 2026',
      fullLabel: 'November 2026',
      income: 12500000,
      spent: 10560000,
      byCategory: {
        'Belanja Harian': 2850000,
        'Transport': 1050000,
        'Tagihan & Utilitas': 1780000,
        'Pendidikan': 1500000,
        'Kesehatan': 420000,
        'Hiburan': 650000,
        'Tabungan': 2000000,
        'Lainnya': 310000
      }
    }
  ]
};
