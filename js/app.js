// Ligação ao DOM: separadores, janelas dos carros, formulários, relatório e armazenamento no navegador.
import { createStore } from './store.js';
import { localISO, currentKm, kmBounds } from './logic.js';
import { validateRefuel, validateService, validateCar } from './validate.js';
import { buildReport, reportCsv } from './report.js';
import {
  renderTab, renderCarPicker, renderRefuelForm, renderServiceForm, renderCarForm,
} from './views.js';

function pickStorage() {
  try {
    localStorage.setItem('__teste', '1');
    localStorage.removeItem('__teste');
    return localStorage;
  } catch {
    const m = new Map();
    return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => void m.set(k, String(v)) };
  }
}

const store = createStore(pickStorage());
// detail: id do carro aberto no painel. form: null ou {kind: 'refuel'|'service'|'car', carId, edit, refuelId, ui: {values, errors}}
const state = { tab: 'painel', carId: null, detail: null, form: null, summary: 'month', scope: 'all' };
const app = document.getElementById('app');
const tabs = document.getElementById('tabs');
const today = () => localISO(new Date());
const TITLES = { refuel: 'Novo abastecimento', service: 'Nova revisão', car: 'Carro' };

const findCar = (id) => store.get().cars.find((c) => c.id === id) ?? store.get().cars[0] ?? null;
const minKmOf = (car) => currentKm(car, store.get().refuels, store.get().services);
const comma = (n) => String(n).replace('.', ',');
const refuelValues = (r) => ({
  date: r.date, km: String(r.km), liters: comma(r.liters), total: comma(r.total),
  station: r.station ?? '', fuel: r.fuel, notes: r.notes ?? '',
});

function renderForm() {
  const f = state.form;
  const data = store.get();
  const title = f.kind === 'refuel' && f.refuelId ? 'Editar abastecimento' : TITLES[f.kind];
  const head = `<div class="form-header"><button class="link" data-action="cancel">Cancelar</button></div><h1>${title}</h1>`;
  if (f.kind === 'car') {
    return head + renderCarForm(f.edit ? findCar(f.carId) : undefined, f.ui);
  }
  const car = findCar(f.carId);
  if (f.kind === 'refuel' && f.refuelId) return head + renderRefuelForm(car, 0, today(), f.ui, { id: f.refuelId });
  const picker = renderCarPicker(data, car.id);
  const form = f.kind === 'refuel'
    ? renderRefuelForm(car, minKmOf(car), today(), f.ui)
    : renderServiceForm(car, minKmOf(car), today(), f.ui);
  return head + picker + form;
}

function render({ keepScroll = false } = {}) {
  app.innerHTML = state.form
    ? renderForm()
    : renderTab(state.tab, store.get(), state.carId, today(), { summary: state.summary, scope: state.scope, detail: state.detail });
  for (const b of tabs.querySelectorAll('button')) {
    b.classList.toggle('active', !state.form && b.dataset.tab === state.tab);
  }
  if (!keepScroll) window.scrollTo(0, 0);
}

// ---- Histórico: o botão Voltar do Android fecha o formulário ou o detalhe em vez de sair da app ----
const stack = []; // entradas de histórico abertas: 'detail' | 'form'

function pushEntry(kind) {
  stack.push(kind);
  try { history.pushState({ n: stack.length }, ''); } catch { /* sem histórico: os botões Cancelar e Painel continuam a funcionar */ }
}

// Depois de mudar o estado, retira do histórico as entradas que já não correspondem a nada aberto.
function settleHistory() {
  const needed = (state.detail ? 1 : 0) + (state.form ? 1 : 0);
  const extra = stack.length - needed;
  if (extra > 0) {
    stack.length = needed;
    try { history.go(-extra); } catch { /* ignorar */ }
  }
}

window.addEventListener('popstate', (e) => {
  const n = e.state?.n ?? 0;
  let changed = false;
  while (stack.length > n) {
    if (stack.pop() === 'form') state.form = null; else state.detail = null;
    changed = true;
  }
  if (changed) render();
});

function closeForm() { state.form = null; render(); settleHistory(); }
function closeDetail() { state.detail = null; render(); settleHistory(); }
function openDetail(id) { state.detail = id; pushEntry('detail'); render(); }

function openForm(kind, carId, { edit = false, refuelId = null, ui = {} } = {}) {
  if (kind !== 'car' && !store.get().cars.length) {
    state.tab = 'carros';
    state.form = null;
  } else {
    state.form = { kind, carId: carId ?? state.detail ?? state.carId ?? store.get().cars[0]?.id ?? null, edit, refuelId, ui };
    pushEntry('form');
  }
  render();
}

function openEditRefuel(id) {
  const r = store.get().refuels.find((x) => x.id === id);
  if (r) openForm('refuel', r.carId, { refuelId: id, ui: { values: refuelValues(r) } });
}

// ---- Ficheiros ----
// Guarda um ficheiro: folha de partilha do telemóvel se existir, senão descarregamento.
async function saveFile(name, text, type) {
  const file = new File([text], name, { type });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

const exportBackup = () => saveFile(`gestao-carros-${today()}.json`, store.exportJson(), 'application/json');

function exportReport() {
  const report = buildReport(store.get(), state.scope, today());
  const who = report.scope === 'all' ? 'todos' : report.cars[0].car.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'carro';
  // O BOM inicial faz o Excel abrir os acentos corretamente.
  return saveFile(`relatorio-${who}-${today()}.csv`, `\ufeff${reportCsv(report)}`, 'text/csv;charset=utf-8');
}

// ---- Cliques ----
tabs.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-tab]');
  if (!b) return;
  state.tab = b.dataset.tab;
  state.form = null;
  state.detail = null;
  render();
  settleHistory();
});

app.addEventListener('click', (e) => {
  const carBtn = e.target.closest('button[data-car]');
  if (carBtn) {
    if (state.form) state.form = { ...state.form, carId: carBtn.dataset.car, ui: {} };
    else state.carId = carBtn.dataset.car;
    render({ keepScroll: !state.form });
    return;
  }
  const open = e.target.closest('button[data-open-car]');
  if (open) { openDetail(open.dataset.openCar); return; }
  const sum = e.target.closest('button[data-summary]');
  if (sum) { state.summary = sum.dataset.summary; render({ keepScroll: true }); return; }
  const scope = e.target.closest('button[data-scope]');
  if (scope) { state.scope = scope.dataset.scope; render({ keepScroll: true }); return; }
  const edit = e.target.closest('button[data-edit-car]');
  if (edit) { openForm('car', edit.dataset.editCar, { edit: true }); return; }
  const editRefuel = e.target.closest('button[data-edit-refuel]');
  if (editRefuel) { openEditRefuel(editRefuel.dataset.editRefuel); return; }
  const delRefuel = e.target.closest('button[data-delete-refuel]');
  if (delRefuel) {
    if (confirm('Apagar este abastecimento?')) { store.deleteRefuel(delRefuel.dataset.deleteRefuel); render({ keepScroll: true }); }
    return;
  }
  const delService = e.target.closest('button[data-delete-service]');
  if (delService) {
    if (confirm('Apagar esta revisão?')) { store.deleteService(delService.dataset.deleteService); render({ keepScroll: true }); }
    return;
  }
  const a = e.target.closest('button[data-action]');
  if (!a) return;
  const act = a.dataset.action;
  if (act === 'new-refuel') openForm('refuel', state.detail ?? state.carId);
  else if (act === 'new-service') openForm('service', state.detail ?? state.carId);
  else if (act === 'new-car') openForm('car', null);
  else if (act === 'cancel') closeForm();
  else if (act === 'close-detail') closeDetail();
  else if (act === 'export') exportBackup();
  else if (act === 'export-csv') exportReport();
  else if (act === 'print') window.print();
  else if (act === 'import') document.getElementById('import-file').click();
});

app.addEventListener('change', async (e) => {
  if (e.target.id !== 'import-file' || !e.target.files[0]) return;
  const text = await e.target.files[0].text();
  e.target.value = '';
  if (!confirm('Isto substitui todos os dados atuais pelos do ficheiro. Continuar?')) return;
  const r = store.importJson(text);
  if (r.ok) { state.carId = null; state.detail = null; render(); settleHistory(); } else alert(r.error);
});

app.addEventListener('submit', (e) => {
  e.preventDefault();
  const form = e.target;
  const kind = form.dataset.form;
  const refuelId = form.dataset.refuelId || null;
  const fd = new FormData(form);
  const raw = Object.fromEntries(fd.entries());
  raw.items = fd.getAll('items');
  const car = kind === 'car' ? null : findCar(form.dataset.carId);
  let res;
  if (kind === 'refuel' && refuelId) {
    // Ao corrigir, o km tem de ficar entre o abastecimento anterior e o seguinte (por data).
    const b = kmBounds(store.get().refuels, car.id, raw.date, refuelId);
    res = validateRefuel(raw, b.min, b.max);
  } else if (kind === 'refuel') res = validateRefuel(raw, minKmOf(car));
  else if (kind === 'service') res = validateService(raw, minKmOf(car));
  else res = validateCar(raw);
  if (!res.ok) {
    state.form = { ...state.form, ui: { values: raw, errors: res.errors } };
    render();
    // O ecrã volta ao topo; sem isto o erro ficava escondido mais abaixo e parecia que "não guardava".
    app.querySelector('.error')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    return;
  }
  if (kind === 'refuel' && refuelId) { store.updateRefuel(refuelId, res.value); state.tab = 'abastecer'; state.carId = car.id; }
  else {
    if (kind === 'refuel') store.addRefuel({ carId: car.id, ...res.value });
    else if (kind === 'service') store.addService({ carId: car.id, ...res.value });
    else if (state.form.edit) store.updateCar(form.dataset.carId, res.value);
    else state.carId = store.addCar(res.value).id;
    state.tab = 'painel';
  }
  state.form = null;
  render();
  settleHistory();
});

render();
