// Vistas: funções puras que devolvem HTML em texto. Todo o texto do utilizador passa por esc().
import { dashboardItems, fuelStats, nextService, currentKm, brandOf, consumptionByRefuel, STATIONS } from './logic.js';
import { BRANDS, STATION_LOGOS } from './logos.js';
import { STATION_IMAGES } from './station-images.js';

const fmt = (min, max) => new Intl.NumberFormat('pt-PT', { minimumFractionDigits: min, maximumFractionDigits: max });
const n0 = fmt(0, 0);
const n1 = fmt(1, 1);
const n2 = fmt(2, 2);
const nl = fmt(0, 2);

export function esc(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

const fmtDate = (iso) => iso.split('-').reverse().join('/');
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function dueText(days) {
  if (days === 0) return 'hoje';
  return days > 0 ? `daqui a ${plural(days, 'dia', 'dias')}` : `venceu há ${plural(-days, 'dia', 'dias')}`;
}

const svg = (path, cls = 'logo') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;

function carBadge(car, cls = 'logo') {
  const b = BRANDS.find((x) => x.id === brandOf(car));
  if (b) return svg(b.path, cls);
  return `<span class="chip">${esc((car.name ?? '').trim().charAt(0).toUpperCase() || '?')}</span>`;
}

// Logótipo do posto: vetorial (Shell) ou imagem (BP, Repsol, Galp). Vazio se não houver.
function stationLogo(name, cls = 'logo') {
  if (STATION_LOGOS[name]) return svg(STATION_LOGOS[name], cls);
  if (STATION_IMAGES[name]) return `<img class="${cls}" src="${STATION_IMAGES[name]}" alt="">`;
  return '';
}

function stationBadge(name) {
  return stationLogo(name) || `<span class="chip">${esc(name === 'BP' ? 'BP' : name.charAt(0))}</span>`;
}

const TRASH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>';

const empty = (text) => `<div class="card empty"><p class="muted">${text}</p></div>`;

function itemDetail(item) {
  if (item.kmLeft === null) {
    return `${dueText(item.days)} · ${item.days < 0 ? 'Expirou a' : 'Expira a'} ${fmtDate(item.date)}`;
  }
  const when = `${dueText(item.days)} · ${fmtDate(item.date)}`;
  const km = item.kmLeft > 0 ? `faltam ${n0.format(item.kmLeft)} km` : `passou ${n0.format(-item.kmLeft)} km`;
  return `${km} · ${when}`;
}

export function renderDashboard(data, todayISO) {
  if (!data.cars.length) {
    return `<h1>Painel</h1>${empty('Adiciona o teu primeiro carro no separador Carros.')}`;
  }
  const items = dashboardItems(data, todayISO);
  const rows = items.map((i) => `
    <div class="row state-${i.state}">
      <span class="dot"></span>
      <div class="grow"><div>${esc(i.label)}</div><div class="muted">${itemDetail(i)}</div>
        <div class="gauge r-${Math.round(i.ratio * 20)}"><i></i></div></div>
    </div>`).join('');
  const stats = data.cars.map((c) => {
    const s = fuelStats(data.refuels.filter((r) => r.carId === c.id));
    const text = s ? `${n1.format(s.lPer100)} L/100 km · ${n2.format(s.eurPerKm)} €/km` : 'Sem dados suficientes';
    return `<div class="row"><div class="grow">${esc(c.name)}</div><div class="muted">${text}</div></div>`;
  }).join('');
  return `<h1>Painel</h1>
    <button class="primary" data-action="new-refuel">+ Abastecimento</button>
    <div class="card">${rows || '<p class="muted">Sem datas preenchidas. Edita um carro para indicar inspeção, IUC e seguro.</p>'}</div>
    <h2>Consumo</h2><div class="card">${stats}</div>`;
}

export function renderCarPicker(data, selectedId) {
  if (!data.cars.length) return '';
  const buttons = data.cars.map((c) =>
    `<button data-car="${esc(c.id)}" class="${c.id === selectedId ? 'active' : ''}">${carBadge(c, 'logo sm')}<span>${esc(c.name)}</span></button>`).join('');
  return `<div class="segmented">${buttons}</div>`;
}

export function renderCars(data) {
  const add = '<button class="primary" data-action="new-car">+ Carro</button>';
  if (!data.cars.length) return `<h1>Carros</h1>${add}${empty('Ainda sem carros.')}`;
  const cards = data.cars.map((c) => {
    const dates = [['Inspeção', c.inspection], ['IUC', c.iuc], ['Seguro', c.insurance]]
      .filter(([, d]) => d).map(([l, d]) => `${l} ${fmtDate(d)}`).join(' · ');
    const sub = [c.plate, c.fuel, `${n0.format(currentKm(c, data.refuels, data.services))} km`].filter(Boolean).map(esc).join(' · ');
    return `<div class="card"><div class="row">${carBadge(c)}<div class="grow">
      <div class="title">${esc(c.name)}</div><div class="muted">${sub}</div>
      ${dates ? `<div class="muted">${esc(dates)}</div>` : ''}</div>
      <button class="link" data-edit-car="${esc(c.id)}">Editar</button></div></div>`;
  }).join('');
  return `<h1>Carros</h1>${add}${cards}`;
}

export function renderRefuels(data, carId) {
  const list = data.refuels.filter((r) => r.carId === carId)
    .sort((a, b) => b.date.localeCompare(a.date) || b.km - a.km);
  if (!list.length) return empty('Ainda sem abastecimentos.');
  const consumption = consumptionByRefuel(data.refuels.filter((r) => r.carId === carId));
  const rows = list.map((r) => `
    <div class="row">${r.station ? stationBadge(r.station) : ''}<div class="grow">
      <div>${fmtDate(r.date)}</div>
      <div class="muted">${esc([`${n0.format(r.km)} km`, r.station, r.fuel].filter(Boolean).join(' · '))}</div>
      ${consumption[r.id] === undefined ? '' : `<div class="consumption">${n1.format(consumption[r.id])} L/100 km</div>`}</div>
      <div class="right"><div>${nl.format(r.liters)} L</div><div class="muted">${n2.format(r.total)} €</div></div>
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
    </div><button class="icon-btn" aria-label="Apagar" data-delete-service="${esc(s.id)}">${TRASH}</button></div>`;
  }).join('');
  return `<div class="card">${rows}</div>`;
}

const TITLES = { abastecer: 'Abastecer', revisoes: 'Revisões' };

export function renderTab(tab, data, carId, todayISO) {
  if (tab === 'carros') return renderCars(data) + renderBackup();
  if (tab === 'abastecer' || tab === 'revisoes') {
    const title = `<h1>${TITLES[tab]}</h1>`;
    if (!data.cars.length) return title + empty('Adiciona primeiro um carro no separador Carros.');
    const car = data.cars.find((c) => c.id === carId) ?? data.cars[0];
    const body = tab === 'abastecer' ? renderRefuels(data, car.id) : renderServices(data, car.id);
    const action = tab === 'abastecer'
      ? '<button class="primary" data-action="new-refuel">+ Abastecimento</button>'
      : '<button class="primary" data-action="new-service">+ Revisão</button>';
    return title + renderCarPicker(data, car.id) + action + body;
  }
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

export function renderRefuelForm(car, minKm, todayISO, ui = {}) {
  return `<form data-form="refuel" data-car-id="${esc(car.id)}">
    ${field('Data', 'date', ui, { type: 'date', def: todayISO })}
    ${field('Km', 'km', ui, { inputmode: 'numeric', placeholder: `Último: ${n0.format(minKm)} km` })}
    ${field('Litros', 'liters', ui, { inputmode: 'decimal' })}
    ${field('Valor pago (€)', 'total', ui, { inputmode: 'decimal' })}
    ${choiceField('Posto', 'station', STATIONS, ui, (o) => stationLogo(o, 'logo sm'))}
    ${fuelChoice(car.fuel, ui)}
    <button type="submit" class="primary">Guardar</button>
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
