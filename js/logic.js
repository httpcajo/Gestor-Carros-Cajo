// Lógica pura de cálculo. Datas são sempre "AAAA-MM-DD" locais, sem hora nem fuso.

import { BRANDS } from './logos.js';

export const STATIONS = ['REPSOL', 'BP', 'GALP', 'SHELL', 'PRIO', 'AUCHAN', 'INTERMARCHÉ', 'MOEVE', 'ALVES BANDEIRA'];

const SOON_DAYS = 30;
const SOON_KM = 1000;
const LABELS = { inspection: 'Inspeção', iuc: 'IUC', insurance: 'Seguro', service: 'Revisão' };
const RANK = { overdue: 0, soon: 1, ok: 2 };

export function parsePt(text) {
  const s = String(text ?? '').replace(/[\s\u00a0]/g, '').replace(',', '.');
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null;
}

// "45.120" (ponto de milhares) vale 45120; caso contrário segue as regras de parsePt.
export function parseKm(text) {
  const s = String(text ?? '').replace(/[\s\u00a0]/g, '');
  return /^\d{1,3}(\.\d{3})+$/.test(s) ? Number(s.replace(/\./g, '')) : parsePt(s);
}

export function isISODate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s ?? '')) return false;
  const [y, m, d] = s.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

function utc(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function daysBetween(fromISO, toISO) {
  return Math.round((utc(toISO) - utc(fromISO)) / 86400000);
}

export function addMonths(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  const total = y * 12 + (m - 1) + n;
  const ny = Math.floor(total / 12);
  const nm = total % 12;
  const last = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate();
  const pad = (v) => String(v).padStart(2, '0');
  return `${ny}-${pad(nm + 1)}-${pad(Math.min(d, last))}`;
}

export function dueStatus(dueISO, todayISO) {
  const days = daysBetween(todayISO, dueISO);
  const state = days < 0 ? 'overdue' : days <= SOON_DAYS ? 'soon' : 'ok';
  return { state, days };
}

export function fuelStats(refuels, window = 5) {
  const rows = [...refuels].sort((a, b) => a.km - b.km).slice(-window);
  if (rows.length < 2) return null;
  const span = rows[rows.length - 1].km - rows[0].km;
  if (span <= 0) return null;
  const used = rows.slice(1);
  const liters = used.reduce((s, r) => s + r.liters, 0);
  const total = used.reduce((s, r) => s + r.total, 0);
  return { lPer100: (liters * 100) / span, eurPerKm: total / span };
}

// Consumo (L/100 km) de cada abastecimento face ao anterior do mesmo carro.
// Assume depósito cheio em cada abastecimento. O primeiro não tem anterior, por isso não aparece.
export function consumptionByRefuel(refuels) {
  const rows = [...refuels].sort((a, b) => a.km - b.km);
  const out = {};
  for (let i = 1; i < rows.length; i++) {
    const distance = rows[i].km - rows[i - 1].km;
    if (distance > 0) out[rows[i].id] = (rows[i].liters * 100) / distance;
  }
  return out;
}

export function nextService(service, rule) {
  return {
    km: service.nextKm ?? service.km + rule.km,
    date: service.nextDate ?? addMonths(service.date, rule.months),
  };
}

export function serviceStatus(next, currentKmValue, todayISO) {
  const kmLeft = next.km - currentKmValue;
  const days = daysBetween(todayISO, next.date);
  const state = kmLeft <= 0 || days < 0 ? 'overdue'
    : kmLeft < SOON_KM || days <= SOON_DAYS ? 'soon' : 'ok';
  return { state, kmLeft, days };
}

export function currentKm(car, refuels, services) {
  const own = (list) => list.filter((x) => x.carId === car.id).map((x) => x.km);
  return Math.max(car.km, ...own(refuels), ...own(services));
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));

// `ratio` é a fração de tempo que falta (1 = um ano ou mais, 0 = vencido) e alimenta a linha de medição.
export function dashboardItems(data, todayISO) {
  const items = [];
  for (const car of data.cars) {
    for (const kind of ['inspection', 'iuc', 'insurance']) {
      if (!car[kind]) continue;
      const { state, days } = dueStatus(car[kind], todayISO);
      items.push({ carId: car.id, kind, kindLabel: LABELS[kind], label: `${LABELS[kind]} · ${car.name}`, state, days, kmLeft: null, date: car[kind], ratio: clamp01(days / 365) });
    }
    const mine = data.services.filter((s) => s.carId === car.id);
    if (mine.length) {
      const last = mine.reduce((a, b) => (b.km >= a.km ? b : a));
      const next = nextService(last, car.rule);
      const cur = currentKm(car, data.refuels, data.services);
      const { state, kmLeft, days } = serviceStatus(next, cur, todayISO);
      items.push({ carId: car.id, kind: 'service', kindLabel: LABELS.service, label: `${LABELS.service} · ${car.name}`, state, days, kmLeft, date: next.date,
        ratio: state === 'overdue' ? 0 : clamp01(Math.min(days / (car.rule.months * 30.4375), kmLeft / car.rule.km)) });
    }
  }
  const dayKey = (i) => (i.days === null ? Infinity : i.days);
  return items.sort((a, b) => RANK[a.state] - RANK[b.state] || dayKey(a) - dayKey(b));
}

export function localISO(date) {
  const pad = (v) => String(v).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// ---- Marca do carro ----
const plain = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const BRAND_KEYS = [
  ...BRANDS.flatMap((b) => [[plain(b.id), b.id], [plain(b.name), b.id]]),
  ['vw', 'volkswagen'], ['alfa', 'alfaromeo'],
];

// Reconhece a marca pelo nome do carro (palavras inteiras, sem acentos): "VW Golf" dá volkswagen.
export function guessBrand(name) {
  const text = ` ${plain(name)} `;
  for (const [key, id] of BRAND_KEYS) if (key && text.includes(` ${key} `)) return id;
  return '';
}

// A marca escolhida manda; sem escolha, usa a que o nome sugere.
export function brandOf(car) {
  if (car.brand) return BRANDS.some((b) => b.id === car.brand) ? car.brand : '';
  return guessBrand(car.name);
}

// ---- Resumo por mês/ano e painel por carro ----

// Distância percorrida desde o abastecimento anterior do mesmo carro (só onde há anterior).
function distances(refuels) {
  const rows = [...refuels].sort((a, b) => a.km - b.km);
  const out = {};
  for (let i = 1; i < rows.length; i++) {
    const d = rows[i].km - rows[i - 1].km;
    if (d > 0) out[rows[i].id] = d;
  }
  return out;
}

// mode: 'month' | 'year' | 'all'. Do período mais recente para o mais antigo.
// consumption = litros dos abastecimentos que têm anterior × 100 / km percorridos; null se não der para calcular.
export function periodSummary(refuels, mode) {
  const dist = distances(refuels);
  const keyOf = (r) => (mode === 'all' ? 'all' : r.date.slice(0, mode === 'year' ? 4 : 7));
  const rows = new Map();
  for (const r of refuels) {
    const k = keyOf(r);
    const row = rows.get(k) ?? { key: k, count: 0, liters: 0, total: 0, distance: 0, litersCons: 0 };
    row.count += 1; row.liters += r.liters; row.total += r.total;
    if (dist[r.id] !== undefined) { row.distance += dist[r.id]; row.litersCons += r.liters; }
    rows.set(k, row);
  }
  return [...rows.values()]
    .sort((a, b) => b.key.localeCompare(a.key))
    .map((row) => ({
      ...row,
      consumption: row.distance > 0 ? (row.litersCons * 100) / row.distance : null,
      pricePerLiter: row.liters > 0 ? row.total / row.liters : null,
    }));
}

// Um grupo por carro, com os vencimentos por ordem. O carro com o vencimento mais urgente vai primeiro.
export function dashboardGroups(data, todayISO) {
  const items = dashboardItems(data, todayISO);
  const groups = data.cars.map((car, index) => ({ car, index, items: items.filter((i) => i.carId === car.id) }));
  const urgency = (g) => (g.items.length ? items.indexOf(g.items[0]) : Infinity);
  return groups
    .sort((a, b) => urgency(a) - urgency(b) || a.index - b.index)
    .map(({ car, items: list }) => ({ car, items: list }));
}

// Limites de km de um abastecimento corrigido: não pode ficar abaixo do anterior nem acima do seguinte (por data).
export function kmBounds(refuels, carId, dateISO, ignoreId) {
  if (!isISODate(dateISO)) return { min: 0, max: Infinity };
  const others = refuels.filter((r) => r.carId === carId && r.id !== ignoreId);
  const before = others.filter((r) => r.date <= dateISO).map((r) => r.km);
  const after = others.filter((r) => r.date > dateISO).map((r) => r.km);
  return { min: before.length ? Math.max(...before) : 0, max: after.length ? Math.min(...after) : Infinity };
}
