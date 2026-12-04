// Vistas: funções puras que devolvem HTML em texto. Todo o texto do utilizador passa por esc().
import { dashboardGroups, fuelStats, nextService, currentKm, brandOf, consumptionByRefuel, periodSummary, STATIONS } from './logic.js';
import { BRANDS, STATION_LOGOS } from './logos.js';
import { esc, fmtDate, plural, eur, n0, n1, n2, nl, periodLabel } from './format.js';
import { svg, carBadge, stationLogo, stationBadge, empty, itemDetail, dueText } from './ui.js';
import { buildReport, renderReport, renderCarReport } from './report.js';

export { esc };

const TRASH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>';


const PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
const DOWNLOAD = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11"/><path d="M7 11l5 5 5-5"/><path d="M5 20h14"/></svg>';
const PRINTER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 9V3h10v6"/><path d="M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"/><path d="M7 14h10v7H7z"/></svg>';
const pill = (action, label, icon = PLUS) => `<button class="pill" data-action="${action}">${icon}<span>${label}</span></button>`;
const pageHead = (title, action = '') => `<div class="page-head"><h1>${title}</h1>${action}</div>`;

const tileNext = (i) => (i.kmLeft !== null && i.kmLeft > 0 ? `faltam ${n0.format(i.kmLeft)} km` : dueText(i.days));

// Uma janela quadrada por carro, com a pré-visualização do vencimento mais urgente. Ao tocar abre o detalhe.
export function renderDashboard(data, todayISO) {
  if (!data.cars.length) {
    return `${pageHead('Painel')}${empty('Adiciona o teu primeiro carro no separador Carros.')}`;
  }
  const tiles = dashboardGroups(data, todayISO).map(({ car, items }) => {
    const top = items[0];
    const next = top
      ? `<div class="car-next"><div>${esc(top.kindLabel)}</div><div class="muted">${tileNext(top)}</div><div class="gauge r-${Math.round(top.ratio * 20)}"><i></i></div></div>`
      : '<div class="car-next muted">Sem datas</div>';
    const dots = items.map((i) => `<span class="tdot state-${i.state}"></span>`).join('');
    return `<button class="car-tile state-${top ? top.state : 'none'}" data-open-car="${esc(car.id)}">
      <div class="car-top">${carBadge(car)}<div class="tdots">${dots}</div></div>
      <div class="car-name">${esc(car.name)}</div>
      <div class="muted car-sub">${esc(car.plate || car.fuel || '')}</div>
      ${next}
    </button>`;
  }).join('');
  return `${pageHead('Painel', pill('new-refuel', 'Abastecer'))}<div class="car-grid">${tiles}</div>`;
}

// Informação completa de um carro (abre ao tocar na janela do painel).
export function renderCarDetail(data, carId, todayISO) {
  const car = data.cars.find((c) => c.id === carId);
  if (!car) return renderDashboard(data, todayISO);
  const report = buildReport(data, carId, todayISO).cars[0];
  const s = fuelStats(data.refuels.filter((r) => r.carId === carId));
  const stats = s ? `${n1.format(s.lPer100)} L/100 km · ${n2.format(s.eurPerKm)} €/km` : 'Sem dados suficientes';
  return `<div class="form-header"><button class="link" data-action="close-detail">‹ Painel</button></div>
    <div class="actions">${pill('new-refuel', 'Abastecer')}${pill('new-service', 'Revisão')}</div>
    <div class="card"><div class="row"><div class="grow muted">Consumo recente</div><div class="muted">${stats}</div></div></div>
    ${renderCarReport(report)}`;
}

export function renderCarPicker(data, selectedId) {
  if (!data.cars.length) return '';
  const buttons = data.cars.map((c) =>
    `<button data-car="${esc(c.id)}" class="${c.id === selectedId ? 'active' : ''}">${carBadge(c, 'logo sm')}<span>${esc(c.name)}</span></button>`).join('');
  return `<div class="segmented">${buttons}</div>`;
}

export function renderCars(data) {
  const head = pageHead('Carros', pill('new-car', 'Carro'));
  if (!data.cars.length) return `${head}${empty('Ainda sem carros.')}`;
  const cards = data.cars.map((c) => {
    const dates = [['Inspeção', c.inspection], ['IUC', c.iuc], ['Seguro', c.insurance]]
      .filter(([, d]) => d).map(([l, d]) => `${l} ${fmtDate(d)}`).join(' · ');
    const sub = [c.plate, c.fuel, `${n0.format(currentKm(c, data.refuels, data.services))} km`].filter(Boolean).map(esc).join(' · ');
    return `<div class="card"><div class="row">${carBadge(c)}<div class="grow">
      <div class="title">${esc(c.name)}</div><div class="muted">${sub}</div>
      ${dates ? `<div class="muted">${esc(dates)}</div>` : ''}</div>
      <button class="link" data-edit-car="${esc(c.id)}">Editar</button></div></div>`;
  }).join('');
  return `${head}${cards}`;
}

export function renderRefuels(data, carId) {
  const list = data.refuels.filter((r) => r.carId === carId)
    .sort((a, b) => b.date.localeCompare(a.date) || b.km - a.km);
  if (!list.length) return empty('Ainda sem abastecimentos.');
  const consumption = consumptionByRefuel(data.refuels.filter((r) => r.carId === carId));
  const rows = list.map((r) => `
    <div class="row"><button class="row-hit" data-edit-refuel="${esc(r.id)}" aria-label="Corrigir o abastecimento de ${fmtDate(r.date)}">${r.station ? stationBadge(r.station) : ''}<div class="grow">
      <div>${fmtDate(r.date)}</div>
      <div class="muted">${esc([`${n0.format(r.km)} km`, r.station, r.fuel].filter(Boolean).join(' · '))}</div>
      ${consumption[r.id] === undefined ? '' : `<div class="consumption">${n1.format(consumption[r.id])} L/100 km</div>`}
      ${r.notes ? `<div class="muted note">${esc(r.notes)}</div>` : ''}</div>
      <div class="right"><div>${nl.format(r.liters)} L</div><div class="muted">${n2.format(r.total)} €</div></div></button>
      <button class="icon-btn" aria-label="Apagar" data-delete-refuel="${esc(r.id)}">${TRASH}</button>
    </div>`).join('');
  return `<div class="card">${rows}</div>`;
}

export function renderServices(data, carId) {
  const car = data.cars.find((c) => c.id === carId);
  const list = data.services.filter((s) => s.carId === carId)
    .sort((a, b) => b.date.localeCompare(a.date) || b.km - a.km);
  if (!car || !list.length) return empty('Ainda sem revisões.');
  const rows = list.map((s, idx) => {
    const next = idx === 0 ? nextService(s, car.rule) : null;
    return `
    <div class="row"><div class="grow">
      <div>${fmtDate(s.date)} · ${n0.format(s.km)} km</div>
      <div class="muted">${esc(s.items.join(', ') || 'Sem itens indicados')}</div>
      ${next ? `<div class="muted">Próxima: ${n0.format(next.km)} km · ${fmtDate(next.date)}</div>` : ''}
      ${s.notes ? `<div class="muted note">${esc(s.notes)}</div>` : ''}
    </div><button class="icon-btn" aria-label="Apagar" data-delete-service="${esc(s.id)}">${TRASH}</button></div>`;
  }).join('');
  return `<div class="card">${rows}</div>`;
}

const TITLES = { abastecer: 'Abastecer', revisoes: 'Revisões' };

export function renderSummary(data, carId, mode = 'month') {
  const list = data.refuels.filter((r) => r.carId === carId);
  if (!list.length) return '';
  const rows = periodSummary(list, mode).slice(0, 12).map((p) => `
    <div class="row"><div class="grow">
      <div class="title">${periodLabel(p.key)}</div>
      <div class="muted">${plural(p.count, 'abastecimento', 'abastecimentos')} · ${nl.format(p.liters)} L${p.consumption === null ? '' : ` · ${n1.format(p.consumption)} L/100 km`}</div></div>
      <div class="right"><div class="title">${eur(p.total)}</div></div></div>`).join('');
  const btn = (m, label) => `<button data-summary="${m}" class="${mode === m ? 'active' : ''}">${label}</button>`;
  return `<div class="section-head"><h2>Resumo</h2><div class="segmented mini">${btn('month', 'Mês')}${btn('year', 'Ano')}</div></div>
    <div class="card">${rows}</div><h2>Registos</h2><p class="muted hint">Toca num abastecimento para o corrigir.</p>`;
}

function renderReportTab(data, scope, todayISO) {
  const head = pageHead('Relatório');
  if (!data.cars.length) return head + empty('Adiciona primeiro um carro no separador Carros.');
  const valid = scope === 'all' || data.cars.some((c) => c.id === scope) ? scope : 'all';
  const scopes = [['all', 'Todos'], ...data.cars.map((c) => [c.id, c.name])]
    .map(([id, name]) => `<button data-scope="${esc(id)}" class="${id === valid ? 'active' : ''}">${esc(name)}</button>`).join('');
  return `${head}<div class="segmented scroll no-print">${scopes}</div>
    <div class="actions no-print">${pill('export-csv', 'Exportar CSV', DOWNLOAD)}${pill('print', 'Imprimir / PDF', PRINTER)}</div>
    ${renderReport(buildReport(data, valid, todayISO))}`;
}

export function renderTab(tab, data, carId, todayISO, opts = {}) {
  if (tab === 'carros') return renderCars(data) + renderBackup();
  if (tab === 'relatorio') return renderReportTab(data, opts.scope ?? 'all', todayISO);
  if (tab === 'abastecer' || tab === 'revisoes') {
    const isRefuel = tab === 'abastecer';
    const head = pageHead(TITLES[tab], isRefuel ? pill('new-refuel', 'Abastecer') : pill('new-service', 'Revisão'));
    if (!data.cars.length) return head + empty('Adiciona primeiro um carro no separador Carros.');
    const car = data.cars.find((c) => c.id === carId) ?? data.cars[0];
    const body = isRefuel
      ? renderSummary(data, car.id, opts.summary ?? 'month') + renderRefuels(data, car.id)
      : renderServices(data, car.id);
    return head + renderCarPicker(data, car.id) + body;
  }
  if (opts.detail && data.cars.some((c) => c.id === opts.detail)) return renderCarDetail(data, opts.detail, todayISO);
  return renderDashboard(data, todayISO);
}

// ---- Formulários ----

const FUELS = ['Gasolina 95', 'Gasolina 98', 'Gasóleo', 'GPL', 'Elétrico', 'Híbrido'];
// Combustível em botões (não depende da lista nativa do telemóvel). Um valor antigo, fora da lista, também aparece.
const fuelChoice = (def, ui, label = 'Combustível') => {
  const current = ui.values && 'fuel' in ui.values ? ui.values.fuel : def;
  const options = current && !FUELS.includes(current) ? [...FUELS, current] : FUELS;
  return choiceField(label, 'fuel', options, ui, () => '', def, 'wrap');
};

function field(label, name, ui, { type = 'text', inputmode = '', def = '', extra = '', placeholder = '' } = {}) {
  const v = ui.values && name in ui.values ? ui.values[name] : def;
  const err = ui.errors?.[name];
  return `<label class="field${err ? ' invalid' : ''}"><span>${label}</span>
    <input type="${type}" name="${name}"${inputmode ? ` inputmode="${inputmode}"` : ''}${extra}${placeholder ? ` placeholder="${esc(placeholder)}"` : ''} value="${esc(v)}"></label>${err ? `<div class="error">${esc(err)}</div>` : ''}`;
}

function choiceField(label, name, options, ui, adorn = () => '', def = '', cls = '') {
  const v = ui.values && name in ui.values ? ui.values[name] : def;
  const err = ui.errors?.[name];
  const opts = options.map((o) =>
    `<label><input type="radio" name="${name}" value="${esc(o)}"${o === v ? ' checked' : ''}><span class="opt">${adorn(o)}<span class="opt-name">${esc(o)}</span></span></label>`).join('');
  return `<div class="field group${err ? ' invalid' : ''}"><div class="field-label">${label}</div><div class="choice ${cls}">${opts}</div></div>${err ? `<div class="error">${esc(err)}</div>` : ''}`;
}

function notesField(ui) {
  const v = ui.values?.notes ?? '';
  const err = ui.errors?.notes;
  return `<label class="field${err ? ' invalid' : ''}"><span>Observações (opcional)</span>
    <textarea name="notes" rows="2" maxlength="500">${esc(v)}</textarea></label>${err ? `<div class="error">${esc(err)}</div>` : ''}`;
}

export function renderRefuelForm(car, minKm, todayISO, ui = {}, editing = null) {
  return `<form data-form="refuel" data-car-id="${esc(car.id)}"${editing ? ` data-refuel-id="${esc(editing.id)}"` : ''}>
    ${field('Data', 'date', ui, { type: 'date', def: todayISO })}
    ${field('Km', 'km', ui, { inputmode: 'numeric', placeholder: editing ? '' : `Último: ${n0.format(minKm)} km` })}
    ${field('Litros', 'liters', ui, { inputmode: 'decimal' })}
    ${field('Valor pago (€)', 'total', ui, { inputmode: 'decimal' })}
    ${choiceField('Posto', 'station', STATIONS, ui, (o) => stationLogo(o, 'logo sm'), '', 'wrap')}
    ${fuelChoice(car.fuel, ui)}
    ${notesField(ui)}
    <button type="submit" class="primary">${editing ? 'Guardar alterações' : 'Guardar'}</button>
  </form>`;
}

const SERVICE_ITEMS = ['Óleo', 'Filtro do óleo', 'Filtro do ar', 'Filtro do habitáculo', 'Filtro de combustível', 'Outros'];

export function renderServiceForm(car, minKm, todayISO, ui = {}) {
  const chosen = ui.values?.items ?? [];
  const boxes = SERVICE_ITEMS.map((i) =>
    `<label class="check"><input type="checkbox" name="items" value="${esc(i)}"${chosen.includes(i) ? ' checked' : ''}> ${esc(i)}</label>`).join('');
  return `<form data-form="service" data-car-id="${esc(car.id)}">
    ${field('Data', 'date', ui, { type: 'date', def: todayISO })}
    ${field('Km', 'km', ui, { inputmode: 'numeric', def: minKm })}
    <div class="checks">${boxes}</div>
    <p class="muted">Próxima revisão (opcional). Se deixares vazio, usa a regra do carro: ${n0.format(car.rule.km)} km ou ${car.rule.months} meses.</p>
    ${field('Próxima revisão, km', 'nextKm', ui, { inputmode: 'numeric' })}
    ${field('Próxima revisão, data', 'nextDate', ui, { type: 'date' })}
    ${notesField(ui)}
    <button type="submit" class="primary">Guardar</button>
  </form>`;
}

function brandField(car, ui) {
  const current = ui.values && 'brand' in ui.values ? ui.values.brand : (car ? brandOf(car) : '');
  const tile = (id, name, art) => `<label class="tile"><input type="radio" name="brand" value="${esc(id)}"${id === current ? ' checked' : ''}><span class="tile-body">${art}<span class="tile-name">${esc(name)}</span></span></label>`;
  const tiles = [tile('', 'Outra', '<span class="chip">?</span>'), ...BRANDS.map((b) => tile(b.id, b.name, svg(b.path)))].join('');
  const err = ui.errors?.brand;
  return `<div class="field group"><div class="field-label">Marca</div><div class="brands">${tiles}</div></div>${err ? `<div class="error">${esc(err)}</div>` : ''}`;
}

export function renderCarForm(car, ui = {}) {
  const c = car ?? { name: '', plate: '', fuel: '', km: '', inspection: '', iuc: '', insurance: '', rule: { km: 15000, months: 12 } };
  return `<form data-form="car"${car ? ` data-car-id="${esc(car.id)}"` : ''}>
    ${field('Nome', 'name', ui, { def: c.name, placeholder: 'Obrigatório', extra: ' autocapitalize="words" autocomplete="off"' })}
    ${fuelChoice(c.fuel, ui, 'Combustível (obrigatório)')}
    ${field('Km atuais', 'km', ui, { inputmode: 'numeric', def: c.km, placeholder: 'Obrigatório' })}
    ${brandField(car, ui)}
    ${field('Matrícula', 'plate', ui, { def: c.plate, extra: ' autocapitalize="characters" autocomplete="off" spellcheck="false"' })}
    ${field('Inspeção (vencimento)', 'inspection', ui, { type: 'date', def: c.inspection ?? '' })}
    ${field('IUC (vencimento)', 'iuc', ui, { type: 'date', def: c.iuc ?? '' })}
    ${field('Seguro (vencimento)', 'insurance', ui, { type: 'date', def: c.insurance ?? '' })}
    ${field('Revisão a cada (km)', 'ruleKm', ui, { inputmode: 'numeric', def: c.rule.km })}
    ${field('Revisão a cada (meses)', 'ruleMonths', ui, { inputmode: 'numeric', def: c.rule.months })}
    <button type="submit" class="primary">Guardar</button>
  </form>`;
}

export function renderBackup() {
  return `<h2>Cópia de segurança</h2>
    <div class="card"><div class="row"><div class="grow muted">Guarda um ficheiro com todos os dados, para o caso de trocares de telemóvel.</div></div>
    <div class="row"><button class="link" data-action="export">Exportar cópia</button>
    <button class="link" data-action="import">Importar cópia</button></div>
    <input type="file" id="import-file" accept="application/json,.json" hidden></div>`;
}
