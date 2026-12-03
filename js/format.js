// Formatação partilhada (números em português, datas, texto seguro para HTML).
const fmt = (min, max) => new Intl.NumberFormat('pt-PT', { minimumFractionDigits: min, maximumFractionDigits: max });
export const n0 = fmt(0, 0);
export const n1 = fmt(1, 1);
export const n2 = fmt(2, 2);
export const nl = fmt(0, 2);

export function esc(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export const fmtDate = (iso) => iso.split('-').reverse().join('/');
export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
export const eur = (v) => `${n2.format(v)} €`;

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
// "2026-11" -> "novembro 2026"; "2026" -> "2026"; "all" -> "Total"
export function periodLabel(key) {
  if (key === 'all') return 'Total';
  if (/^\d{4}$/.test(key)) return key;
  const [y, m] = key.split('-');
  return `${MONTHS[Number(m) - 1]} ${y}`;
}
