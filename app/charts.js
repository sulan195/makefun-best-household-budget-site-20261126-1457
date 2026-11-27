// SVG chart builders for Dompet Rumah — pure string builders, no DOM.
// Each function returns an SVG/HTML string the views embed as-is. The
// strings are built from line arrays so the layout of the generated markup
// stays exactly as the views expect (same tags, same whitespace).

import { formatRp, formatPct, escapeHtml } from './format.js';

const WARNA_BAR = '#1f7a4d';
const WARNA_BAR_LEBIH = '#c0392b';
const WARNA_TEKST = '#16324a';
const WARNA_TRACK = '#f1eadc';
const WARNA_SUMBU = '#dfd6c5';

function barisBatang(item, geometri) {
  const { labelX, barX, barMaxW, valX } = geometri;
  const y = geometri.topPad + item.posisi * geometri.rowH;
  const nilai = Math.max(0, Number(item.value) || 0);
  const batas = Math.max(0, Number(item.budget) || 0);
  const lebih = Boolean(item.over || (batas > 0 && nilai > batas));
  const lebarIsi = Math.min(barMaxW, Math.max(nilai > 0 ? 4 : 0, Math.round((nilai / geometri.maxVal) * barMaxW)));
  const posisiBatas = batas > 0 ? barX + Math.round((batas / geometri.maxVal) * barMaxW) : 0;
  const warnaIsi = lebih ? WARNA_BAR_LEBIH : WARNA_BAR;
  const warnaTeks = lebih ? WARNA_BAR_LEBIH : WARNA_TEKST;
  const nama = escapeHtml(item.label || '');
  const tampil = escapeHtml(formatRp(nilai));
  const penanda = batas > 0
    ? `<line x1="${posisiBatas}" y1="${y + 3}" x2="${posisiBatas}" y2="${y + 25}" stroke="${WARNA_TEKST}" stroke-width="2" stroke-dasharray="3,2" />`
    : '';
  return [
    '<g>',
    `      <text x="${labelX}" y="${y + 19}" fill="${warnaTeks}" font-size="13" font-weight="700">${nama}</text>`,
    `      <rect x="${barX}" y="${y + 6}" width="${barMaxW}" height="16" rx="6" fill="${WARNA_TRACK}" />`,
    `      <rect x="${barX}" y="${y + 6}" width="${lebarIsi}" height="16" rx="6" fill="${warnaIsi}" />`,
    '      ' + penanda,
    `      <text x="${valX}" y="${y + 19}" text-anchor="end" fill="${warnaTeks}" font-size="13" font-weight="700">${tampil}</text>`,
    '    </g>',
  ].join('\n');
}

export function barChart(items, options = {}) {
  const daftar = Array.isArray(items) ? items : [];
  const judul = escapeHtml(options.title || 'Grafik pengeluaran per kategori');
  if (daftar.length === 0) {
    return `<svg class="chart-svg" viewBox="0 0 600 80" role="img" aria-label="${judul}"><title>${judul}</title><text x="20" y="45" fill="#516577" font-size="14">Belum ada data kategori.</text></svg>`;
  }
  const geometri = {
    maxVal: Math.max(1, ...daftar.map((d) => Math.max(Number(d.value) || 0, Number(d.budget) || 0))),
    rowH: 38,
    topPad: 14,
    labelX: 8,
    barX: 162,
    barMaxW: 285,
    valX: 592,
  };
  geometri.tinggi = geometri.topPad + daftar.length * geometri.rowH + 10;
  const baris = daftar
    .map((d, i) => barisBatang({ ...d, posisi: i }, geometri))
    .join('');
  return [
    `<svg class="chart-svg" viewBox="0 0 600 ${geometri.tinggi}" role="img" aria-label="${judul}">`,
    `    <title>${judul}</title>`,
    '    <desc>Diagram batang pengeluaran per kategori dibandingkan batas anggaran.</desc>',
    '    ' + baris,
    '  </svg>',
  ].join('\n');
}

function kelompokBulan(m, posisi, geometri) {
  const { chartBottom, maxBarH } = geometri;
  const xAwal = 75 + posisi * 170;
  const tinggiMasuk = Math.round(((Number(m.income) || 0) / geometri.maxVal) * maxBarH);
  const tinggiKeluar = Math.round(((Number(m.spent) || 0) / geometri.maxVal) * maxBarH);
  const yMasuk = chartBottom - tinggiMasuk;
  const yKeluar = chartBottom - tinggiKeluar;
  const label = escapeHtml(m.month || '');
  const labelMasuk = escapeHtml(`${(Number(m.income) / 1000000).toFixed(1).replace('.', ',')} jt`);
  const labelKeluar = escapeHtml(`${(Number(m.spent) / 1000000).toFixed(2).replace(/0$/, '').replace('.', ',')} jt`);
  return [
    '<g>',
    `      <rect x="${xAwal}" y="${yMasuk}" width="46" height="${tinggiMasuk}" rx="5" fill="${WARNA_BAR}" />`,
    `      <text x="${xAwal + 23}" y="${yMasuk - 7}" text-anchor="middle" fill="${WARNA_BAR}" font-size="12" font-weight="700">${labelMasuk}</text>`,
    `      <rect x="${xAwal + 54}" y="${yKeluar}" width="46" height="${tinggiKeluar}" rx="5" fill="${WARNA_TEKST}" />`,
    `      <text x="${xAwal + 77}" y="${yKeluar - 7}" text-anchor="middle" fill="${WARNA_TEKST}" font-size="12" font-weight="700">${labelKeluar}</text>`,
    `      <text x="${xAwal + 50}" y="238" text-anchor="middle" fill="${WARNA_TEKST}" font-size="13" font-weight="800">${label}</text>`,
    '    </g>',
  ].join('\n');
}

export function comparisonBarChart(months) {
  const daftar = Array.isArray(months) ? months : [];
  const judul = 'Perbandingan pemasukan dan pengeluaran September hingga November 2026';
  const geometri = {
    maxVal: Math.max(1, ...daftar.flatMap((m) => [Number(m.income) || 0, Number(m.spent) || 0])),
    chartTop: 44,
    chartBottom: 215,
  };
  geometri.maxBarH = geometri.chartBottom - geometri.chartTop;
  const kelompok = daftar.map((m, i) => kelompokBulan(m, i, geometri)).join('');
  return [
    `<svg class="chart-svg" viewBox="0 0 560 255" role="img" aria-label="${judul}">`,
    `    <title>${judul}</title>`,
    `    <rect x="20" y="10" width="14" height="14" rx="3" fill="${WARNA_BAR}" />`,
    `    <text x="40" y="21" fill="${WARNA_TEKST}" font-size="12" font-weight="700">Pemasukan</text>`,
    `    <rect x="130" y="10" width="14" height="14" rx="3" fill="${WARNA_TEKST}" />`,
    `    <text x="150" y="21" fill="${WARNA_TEKST}" font-size="12" font-weight="700">Pengeluaran</text>`,
    `    <line x1="35" y1="${geometri.chartBottom}" x2="535" y2="${geometri.chartBottom}" stroke="${WARNA_SUMBU}" stroke-width="2" />`,
    '    ' + kelompok,
    '  </svg>',
  ].join('\n');
}

const WARNA_DONUT = ['#1f7a4d', '#16324a', '#c9a227', '#4d8a6f', '#7a9ab0', '#c0392b', '#8a6d3b', '#5b7a99'];

function irisDonut(segmen, awal, total) {
  const r = 82;
  const keliling = 2 * Math.PI * r;
  const panjang = (segmen.value / total) * keliling;
  const celah = Math.max(0, keliling - panjang);
  const putar = -90 + (awal / total) * 360;
  return [
    '    <circle cx="110" cy="110" r="82" fill="none"',
    `      stroke="${segmen.color}" stroke-width="34"`,
    `      stroke-dasharray="${panjang.toFixed(2)} ${celah.toFixed(2)}"`,
    `      transform="rotate(${putar.toFixed(2)} 110 110)" />`,
  ].join('\n');
}

export function donutChart(segments, options = {}) {
  const daftar = (Array.isArray(segments) ? segments : [])
    .map((s, i) => ({
      label: String(s.label || ''),
      value: Math.max(0, Number(s.value) || 0),
      color: s.color || WARNA_DONUT[i % WARNA_DONUT.length],
    }))
    .filter((s) => s.value > 0);
  const judul = escapeHtml(options.title || 'Pangsa pengeluaran per kategori');
  const total = daftar.reduce((a, s) => a + s.value, 0);
  if (daftar.length === 0 || total <= 0) {
    return `<svg class="chart-svg" viewBox="0 0 220 220" role="img" aria-label="${judul}"><title>${judul}</title><text x="110" y="115" text-anchor="middle" fill="#516577" font-size="14">Belum ada data.</text></svg>`;
  }
  let berjalan = 0;
  const iris = daftar.map((s) => {
    const baris = irisDonut(s, berjalan, total);
    berjalan += s.value;
    return baris;
  }).join('\n');
  const legenda = daftar.map((s) => {
    const pangsa = (s.value / total) * 100;
    return `<li class="donut-legend-item"><span class="donut-swatch" style="background:${s.color}"></span><span>${escapeHtml(s.label)}</span><strong>${formatPct(pangsa)} · ${escapeHtml(formatRp(s.value))}</strong></li>`;
  }).join('');
  return [
    '<div class="donut-wrap">',
    `<svg class="chart-svg donut-svg" viewBox="0 0 220 220" role="img" aria-label="${judul}">`,
    `    <title>${judul}</title>`,
    '    <circle cx="110" cy="110" r="82" fill="none" stroke="#f1eadc" stroke-width="34" />',
    '    ' + iris,
    `    <text x="110" y="104" text-anchor="middle" fill="#16324a" font-size="15" font-weight="700">Total</text>`,
    `    <text x="110" y="128" text-anchor="middle" fill="#16324a" font-size="17" font-weight="800">${escapeHtml(formatRp(total))}</text>`,
    '  </svg>',
    `<ul class="donut-legend">${legenda}</ul>`,
    '</div>',
  ].join('\n');
}

export function healthGauge(score, options = {}) {
  const nilai = Math.max(0, Math.min(100, Number(score) || 0));
  const judul = escapeHtml(options.title || 'Skor kesehatan keuangan');
  const warna = nilai >= 70 ? '#1f7a4d' : nilai >= 40 ? '#c9a227' : '#c0392b';
  const cx = 110;
  const cy = 115;
  const r = 88;
  const sudut = Math.PI * (1 - nilai / 100);
  const xUjung = cx + r * Math.cos(sudut);
  const yUjung = cy - r * Math.sin(sudut);
  // Busur maksimum 180° (setengah lingkaran penuh pada skor 100), jadi
  // large-arc-flag SELALU 0 — flag 1 justru menggambar busur yang salah.
  const label = nilai >= 70 ? 'Sehat' : nilai >= 40 ? 'Cukup' : 'Perlu perhatian';
  return [
    `<svg class="chart-svg gauge-svg" viewBox="0 0 220 135" role="img" aria-label="${judul}">`,
    `    <title>${judul}</title>`,
    `    <path d="M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}" fill="none" stroke="#f1eadc" stroke-width="16" stroke-linecap="round" />`,
    nilai > 0
      ? `    <path d="M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${xUjung.toFixed(2)} ${yUjung.toFixed(2)}" fill="none" stroke="${warna}" stroke-width="16" stroke-linecap="round" />`
      : '',
    `    <text x="110" y="96" text-anchor="middle" fill="#16324a" font-size="34" font-weight="800">${nilai}</text>`,
    `    <text x="110" y="114" text-anchor="middle" fill="#516577" font-size="13" font-weight="700">dari 100 · ${escapeHtml(label)}</text>`,
    '  </svg>',
  ].join('\n');
}

export function progressBar(used, limit, label) {
  const terpakai = Math.max(0, Number(used) || 0);
  const plafon = Math.max(1, Number(limit) || 1);
  const persenMentah = (terpakai / plafon) * 100;
  const persenTampil = Math.min(100, Math.max(0, persenMentah));
  const melampaui = terpakai > plafon;
  const labelAman = escapeHtml(`${label}: ${formatPct(persenMentah)}`);
  const kelasIsi = melampaui ? 'progress-fill is-over' : 'progress-fill';
  return `<div class="progress-track" role="progressbar" aria-label="${labelAman}" aria-valuenow="${Math.round(persenMentah)}" aria-valuemin="0" aria-valuemax="100">\n    <div class="${kelasIsi}" style="width: ${persenTampil.toFixed(1)}%"></div>\n  </div>`;
}
