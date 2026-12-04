// Relatório por carro ou de todos os carros: dados (buildReport), CSV (reportCsv) e HTML (renderReport).
import { dashboardItems, currentKm, consumptionByRefuel, periodSummary, nextService } from './logic.js';
import { esc, fmtDate, plural, eur, n0, n1, n2, nl, periodLabel } from './format.js';
import { carBadge, stationBadge, empty, itemDetail } from './ui.js';

const ZERO = { key: 'all', count: 0, liters: 0, total: 0, distance: 0, litersCons: 0, consumption: null, pricePerLiter: null };
const byDateDesc = (a, b) => b.date.localeCompare(a.date) || b.km - a.km;

export function buildReport(data, scope, todayISO) {
  const valid = scope !== 'all' && data.cars.some((c) => c.id === scope) ? scope : 'all';
  const cars = valid === 'all' ? data.cars : data.cars.filter((c) => c.id === valid);
  const items = dashboardItems(data, todayISO);

  const out = cars.map((car) => {
    const own = data.refuels.filter((r) => r.carId === car.id);
    const cons = consumptionByRefuel(own);
    return {
      car,
      km: currentKm(car, data.refuels, data.services),
      deadlines: items.filter((i) => i.carId === car.id && i.kind !== 'service')
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((i) => ({ kind: i.kind, label: i.kindLabel, date: i.date, days: i.days, state: i.state, kmLeft: null, ratio: i.ratio })),
      services: data.services.filter((s) => s.carId === car.id).sort(byDateDesc).map((s) => {
        const next = nextService(s, car.rule);
        return { id: s.id, date: s.date, km: s.km, items: s.items, nextKm: next.km, nextDate: next.date, notes: s.notes ?? '' };
      }),
      refuels: [...own].sort(byDateDesc).map((r) => ({ ...r, consumption: cons[r.id] ?? null })),
      totals: periodSummary(own, 'all')[0] ?? ZERO,
      monthly: periodSummary(own, 'month'),
      yearly: periodSummary(own, 'year'),
    };
  });

  const sum = (f) => out.reduce((t, c) => t + c.totals[f], 0);
  const distance = sum('distance');
  const liters = sum('liters');
  const totals = {
    count: sum('count'), liters, total: sum('total'),
    consumption: distance > 0 ? (sum('litersCons') * 100) / distance : null,
    pricePerLiter: liters > 0 ? sum('total') / liters : null,
  };
  return { generatedAt: todayISO, scope: valid, cars: out, totals };
}

// ---- CSV (ponto e vírgula e vírgula decimal, para abrir direto no Excel em português) ----

export const CSV_HEADER = ['Carro', 'Tipo', 'Data', 'Km', 'Descrição', 'Litros', 'Valor (€)', 'Posto', 'Combustível', 'Consumo (L/100 km)', 'Observações'];

function cell(value, decimals = null) {
  if (value === null || value === undefined || value === '') return '';
  let text = typeof value === 'number' ? (decimals === null ? String(Math.round(value)) : value.toFixed(decimals).replace('.', ',')) : String(value);
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;   // evita que o Excel execute fórmulas
  return /[;"\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const line = (cols) => cols.join(';');

export function reportCsv(report) {
  const rows = [line(CSV_HEADER)];
  for (const c of report.cars) {
    const name = c.car.name;
    const row = (type, date, km, desc, liters, total, station, fuel, cons, notes = '') => rows.push(line([
      cell(name), type, cell(date), cell(km), cell(desc), cell(liters, 2), cell(total, 2), cell(station), cell(fuel), cell(cons, 2), cell(notes),
    ]));
    row('Carro', '', c.km, [c.car.plate, c.car.fuel].filter(Boolean).join(' · '), '', '', '', '', null);
    for (const d of c.deadlines) row('Vencimento', d.date, '', d.label, '', '', '', '', null);
    for (const s of c.services) {
      row('Revisão', s.date, s.km, `${s.items.join(', ') || 'Sem itens indicados'}. Próxima: ${n0.format(s.nextKm)} km ou ${fmtDate(s.nextDate)}`, '', '', '', '', null, s.notes);
    }
    for (const r of c.refuels) row('Abastecimento', r.date, r.km, '', r.liters, r.total, r.station ?? '', r.fuel, r.consumption, r.notes ?? '');
    for (const [type, list] of [['Resumo mensal', c.monthly], ['Resumo anual', c.yearly]]) {
      for (const p of list) row(type, p.key, '', plural(p.count, 'abastecimento', 'abastecimentos'), p.liters, p.total, '', '', p.consumption);
    }
  }
  if (report.scope === 'all' && report.cars.length > 1) {
    const t = report.totals;
    rows.push(line([cell('Todos os carros'), 'Resumo total', '', '', cell(plural(t.count, 'abastecimento', 'abastecimentos')), cell(t.liters, 2), cell(t.total, 2), '', '', cell(t.consumption, 2), '']));
  }
  return rows.join('\r\n');
}

// ---- HTML ----

const stat = (label, value) => `<div class="stat"><div class="muted">${label}</div><div class="title">${value}</div></div>`;
const consText = (v) => (v === null ? '—' : `${n1.format(v)} L/100 km`);

function periodTable(title, list) {
  if (!list.length) return '';
  const rows = list.map((p) => `<tr><td>${periodLabel(p.key)}</td><td>${p.count}</td><td>${nl.format(p.liters)} L</td><td>${eur(p.total)}</td><td>${p.consumption === null ? '—' : n1.format(p.consumption)}</td></tr>`).join('');
  return `<h3>${title}</h3><div class="table-wrap"><table class="rt"><thead><tr><th></th><th>Abast.</th><th>Litros</th><th>Valor</th><th>L/100</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

export function renderCarReport(c) {
  const sub = [c.car.plate, c.car.fuel, `${n0.format(c.km)} km`].filter(Boolean).map(esc).join(' · ');
  const deadlines = c.deadlines.map((d) => `<div class="row state-${d.state}"><span class="dot"></span><div class="grow"><div>${esc(d.label)}</div><div class="muted">${itemDetail(d)}</div><div class="gauge r-${Math.round(d.ratio * 20)}"><i></i></div></div></div>`).join('');
  const services = c.services.map((s) => `<div class="row"><div class="grow"><div>${fmtDate(s.date)} · ${n0.format(s.km)} km</div><div class="muted">${esc(s.items.join(', ') || 'Sem itens indicados')}</div><div class="muted">Próxima: ${n0.format(s.nextKm)} km · ${fmtDate(s.nextDate)}</div>${s.notes ? `<div class="muted note">${esc(s.notes)}</div>` : ''}</div></div>`).join('');
  const refuels = c.refuels.length ? `<h3>Abastecimentos</h3><div class="table-wrap"><table class="rt"><thead><tr><th>Data</th><th>Km</th><th>Litros</th><th>Valor</th><th>Posto</th><th>L/100</th></tr></thead><tbody>${
    c.refuels.map((r) => `<tr><td>${fmtDate(r.date)}</td><td>${n0.format(r.km)}</td><td>${nl.format(r.liters)}</td><td>${n2.format(r.total)}</td><td>${esc(r.station ?? '')}</td><td>${r.consumption === null ? '—' : n1.format(r.consumption)}</td></tr>${r.notes ? `<tr class="note"><td colspan="6" class="muted">${esc(r.notes)}</td></tr>` : ''}`).join('')
  }</tbody></table></div>` : '';
  return `<section class="report-car">
    <div class="car-head">${carBadge(c.car)}<div class="grow"><div class="title">${esc(c.car.name)}</div><div class="muted">${sub}</div></div></div>
    <div class="card">
      <div class="stats">${stat('Total gasto', eur(c.totals.total))}${stat('Litros', `${nl.format(c.totals.liters)} L`)}${stat('Consumo médio', consText(c.totals.consumption))}${stat('Preço médio', c.totals.pricePerLiter === null ? '—' : `${n2.format(c.totals.pricePerLiter)} €/L`)}</div>
      ${deadlines ? `<h3>Vencimentos</h3>${deadlines}` : ''}
      ${services ? `<h3>Revisões</h3>${services}` : ''}
      ${refuels}${periodTable('Resumo por mês', c.monthly)}${periodTable('Resumo por ano', c.yearly)}
    </div></section>`;
}

export function renderReport(report) {
  if (!report.cars.length) return empty('Ainda sem carros.');
  const t = report.totals;
  const all = report.scope === 'all' && report.cars.length > 1
    ? `<div class="card report-total"><h3>Todos os carros</h3><div class="stats">${stat('Total gasto', eur(t.total))}${stat('Litros', `${nl.format(t.liters)} L`)}${stat('Abastecimentos', t.count)}${stat('Consumo médio', consText(t.consumption))}</div></div>`
    : '';
  return `<div class="report"><p class="muted">Gerado em ${fmtDate(report.generatedAt)}</p>${all}${report.cars.map(renderCarReport).join('')}</div>`;
}
