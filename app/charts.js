import { formatRp, formatPct, escapeHtml } from './format.js';

export function barChart(items, options = {}) {
  const list = Array.isArray(items) ? items : [];
  const title = escapeHtml(options.title || 'Grafik pengeluaran per kategori');
  if (list.length === 0) {
    return `<svg class="chart-svg" viewBox="0 0 600 80" role="img" aria-label="${title}"><title>${title}</title><text x="20" y="45" fill="#516577" font-size="14">Belum ada data kategori.</text></svg>`;
  }

  const maxVal = Math.max(1, ...list.map((d) => Math.max(Number(d.value) || 0, Number(d.budget) || 0)));
  const rowH = 38;
  const topPad = 14;
  const height = topPad + list.length * rowH + 10;
  const labelX = 8;
  const barX = 162;
  const barMaxW = 285;
  const valX = 592;

  const rows = list.map((item, idx) => {
    const y = topPad + idx * rowH;
    const val = Math.max(0, Number(item.value) || 0);
    const budget = Math.max(0, Number(item.budget) || 0);
    const isOver = Boolean(item.over || (budget > 0 && val > budget));
    const fillW = Math.max(val > 0 ? 4 : 0, Math.round((val / maxVal) * barMaxW));
    const budgetX = budget > 0 ? barX + Math.round((budget / maxVal) * barMaxW) : 0;
    const fillColor = isOver ? '#c0392b' : '#1f7a4d';
    const textColor = isOver ? '#c0392b' : '#16324a';
    const name = escapeHtml(item.label || '');
    const formatted = escapeHtml(formatRp(val));

    const marker = budget > 0
      ? `<line x1="${budgetX}" y1="${y + 3}" x2="${budgetX}" y2="${y + 25}" stroke="#16324a" stroke-width="2" stroke-dasharray="3,2" />`
      : '';

    return `<g>
      <text x="${labelX}" y="${y + 19}" fill="${textColor}" font-size="13" font-weight="700">${name}</text>
      <rect x="${barX}" y="${y + 6}" width="${barMaxW}" height="16" rx="6" fill="#f1eadc" />
      <rect x="${barX}" y="${y + 6}" width="${fillW}" height="16" rx="6" fill="${fillColor}" />
      ${marker}
      <text x="${valX}" y="${y + 19}" text-anchor="end" fill="${textColor}" font-size="13" font-weight="700">${formatted}</text>
    </g>`;
  }).join('');

  return `<svg class="chart-svg" viewBox="0 0 600 ${height}" role="img" aria-label="${title}">
    <title>${title}</title>
    <desc>Diagram batang pengeluaran per kategori dibandingkan batas anggaran.</desc>
    ${rows}
  </svg>`;
}

export function comparisonBarChart(months) {
  const list = Array.isArray(months) ? months : [];
  const title = 'Perbandingan pemasukan dan pengeluaran September hingga November 2026';
  const maxVal = Math.max(1, ...list.flatMap((m) => [Number(m.income) || 0, Number(m.spent) || 0]));
  const chartTop = 44;
  const chartBottom = 215;
  const maxBarH = chartBottom - chartTop;

  const groups = list.map((m, idx) => {
    const baseX = 75 + idx * 170;
    const incH = Math.round(((Number(m.income) || 0) / maxVal) * maxBarH);
    const spnH = Math.round(((Number(m.spent) || 0) / maxVal) * maxBarH);
    const incY = chartBottom - incH;
    const spnY = chartBottom - spnH;
    const label = escapeHtml(m.month || '');
    const incLabel = escapeHtml(`${(Number(m.income) / 1000000).toFixed(1).replace('.', ',')} jt`);
    const spnLabel = escapeHtml(`${(Number(m.spent) / 1000000).toFixed(2).replace(/0$/, '').replace('.', ',')} jt`);

    return `<g>
      <rect x="${baseX}" y="${incY}" width="46" height="${incH}" rx="5" fill="#1f7a4d" />
      <text x="${baseX + 23}" y="${incY - 7}" text-anchor="middle" fill="#1f7a4d" font-size="12" font-weight="700">${incLabel}</text>
      <rect x="${baseX + 54}" y="${spnY}" width="46" height="${spnH}" rx="5" fill="#16324a" />
      <text x="${baseX + 77}" y="${spnY - 7}" text-anchor="middle" fill="#16324a" font-size="12" font-weight="700">${spnLabel}</text>
      <text x="${baseX + 50}" y="238" text-anchor="middle" fill="#16324a" font-size="13" font-weight="800">${label}</text>
    </g>`;
  }).join('');

  return `<svg class="chart-svg" viewBox="0 0 560 255" role="img" aria-label="${title}">
    <title>${title}</title>
    <rect x="20" y="10" width="14" height="14" rx="3" fill="#1f7a4d" />
    <text x="40" y="21" fill="#16324a" font-size="12" font-weight="700">Pemasukan</text>
    <rect x="130" y="10" width="14" height="14" rx="3" fill="#16324a" />
    <text x="150" y="21" fill="#16324a" font-size="12" font-weight="700">Pengeluaran</text>
    <line x1="35" y1="${chartBottom}" x2="535" y2="${chartBottom}" stroke="#dfd6c5" stroke-width="2" />
    ${groups}
  </svg>`;
}

export function progressBar(used, limit, label) {
  const safeUsed = Math.max(0, Number(used) || 0);
  const safeLimit = Math.max(1, Number(limit) || 1);
  const rawPct = (safeUsed / safeLimit) * 100;
  const clamped = Math.min(100, Math.max(0, rawPct));
  const isOver = safeUsed > safeLimit;
  const safeLabel = escapeHtml(`${label}: ${formatPct(rawPct)}`);

  return `<div class="progress-track" role="progressbar" aria-label="${safeLabel}" aria-valuenow="${Math.round(rawPct)}" aria-valuemin="0" aria-valuemax="100">
    <div class="progress-fill${isOver ? ' is-over' : ''}" style="width: ${clamped.toFixed(1)}%"></div>
  </div>`;
}
