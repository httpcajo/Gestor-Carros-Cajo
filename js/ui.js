// Peças visuais partilhadas pelas vistas e pelo relatório.
import { brandOf } from './logic.js';
import { BRANDS, STATION_LOGOS } from './logos.js';
import { STATION_IMAGES } from './station-images.js';
import { esc, fmtDate, n0, plural } from './format.js';

export const svg = (path, cls = 'logo') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;

export function carBadge(car, cls = 'logo') {
  const b = BRANDS.find((x) => x.id === brandOf(car));
  if (b) return svg(b.path, cls);
  return `<span class="chip">${esc((car.name ?? '').trim().charAt(0).toUpperCase() || '?')}</span>`;
}

// Logótipo do posto: vetorial (Shell) ou imagem (BP, Repsol, Galp). Vazio se não houver.
export function stationLogo(name, cls = 'logo') {
  if (STATION_LOGOS[name]) return svg(STATION_LOGOS[name], cls);
  if (STATION_IMAGES[name]) return `<img class="${cls}" src="${STATION_IMAGES[name]}" alt="">`;
  return '';
}

export function stationBadge(name) {
  return stationLogo(name) || `<span class="chip">${esc(name === 'BP' ? 'BP' : name.charAt(0))}</span>`;
}

export const empty = (text) => `<div class="card empty"><p class="muted">${text}</p></div>`;

export function dueText(days) {
  if (days === 0) return 'hoje';
  return days > 0 ? `daqui a ${plural(days, 'dia', 'dias')}` : `venceu há ${plural(-days, 'dia', 'dias')}`;
}

export function itemDetail(item) {
  if (item.kmLeft === null) {
    return `${dueText(item.days)} · ${item.days < 0 ? 'Expirou a' : 'Expira a'} ${fmtDate(item.date)}`;
  }
  const when = `${dueText(item.days)} · ${fmtDate(item.date)}`;
  const km = item.kmLeft > 0 ? `faltam ${n0.format(item.kmLeft)} km` : `passou ${n0.format(-item.kmLeft)} km`;
  return `${km} · ${when}`;
}
