// Format helpers for Dompet Rumah: rupiah, Indonesian dates, percents,
// HTML escaping and short display text. Pure functions, no DOM access.

const NAMA_BULAN = 'Jan Feb Mar Apr Mei Jun Jul Agu Sep Okt Nov Des'.split(' ');

const HTML_GANTI = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function kelompokRibuan(teksDigit) {
  const kelompok = [];
  let sisa = teksDigit;
  while (sisa.length > 3) {
    kelompok.unshift(sisa.slice(-3));
    sisa = sisa.slice(0, -3);
  }
  if (sisa.length > 0) kelompok.unshift(sisa);
  return kelompok.join('.');
}

export function formatRp(nilai) {
  const angka = Number(nilai);
  if (Number.isFinite(angka) === false) return 'Rp 0';
  const bulat = Math.round(angka);
  const tampilan = kelompokRibuan(String(Math.abs(bulat)));
  if (bulat < 0) return '-Rp ' + tampilan;
  return 'Rp ' + tampilan;
}

export function formatDate(tanggal) {
  if (typeof tanggal !== 'string') return String(tanggal ?? '-');
  const cocok = tanggal.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (cocok === null) return String(tanggal ?? '-');
  const tahun = Number(cocok[1]);
  const bulan = Number(cocok[2]);
  const hari = Number(cocok[3]);
  const labelBulan = NAMA_BULAN[bulan - 1];
  if (labelBulan === undefined || hari < 1 || hari > 31) return tanggal;
  return hari + ' ' + labelBulan + ' ' + tahun;
}

export function formatPct(nilai) {
  const angka = Number(nilai);
  if (Number.isFinite(angka) === false) return '0%';
  return Math.round(angka) + '%';
}

export function escapeHtml(nilai) {
  return String(nilai ?? '').replace(/[&<>"']/g, (kar) => HTML_GANTI[kar]);
}

export function truncateText(nilai, batas = 68) {
  const teks = String(nilai ?? '');
  if (teks.length <= batas) return teks;
  return teks.slice(0, batas - 1) + '…';
}
