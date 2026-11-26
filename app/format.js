const MONTHS_ID = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
];

export function formatRp(n) {
  const num = Number(n);
  if (!Number.isFinite(num)) return 'Rp 0';
  const rounded = Math.round(num);
  const digits = String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return rounded < 0 ? `-Rp ${digits}` : `Rp ${digits}`;
}

export function formatDate(iso) {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    return String(iso ?? '-');
  }
  const [year, month, day] = iso.split('-').map(Number);
  const monthLabel = MONTHS_ID[month - 1];
  if (!monthLabel || day < 1 || day > 31) return iso;
  return `${day} ${monthLabel} ${year}`;
}

export function formatPct(n) {
  const num = Number(n);
  if (!Number.isFinite(num)) return '0%';
  return `${Math.round(num)}%`;
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function truncateText(value, maxLen = 68) {
  const text = String(value ?? '');
  return text.length > maxLen ? `${text.slice(0, maxLen - 1)}\u2026` : text;
}
