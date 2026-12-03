// Ligação ao DOM: separadores, formulários, cópia de segurança e armazenamento no navegador.
import { createStore } from './store.js';
import { localISO, currentKm } from './logic.js';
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
// form: null ou {kind: 'refuel'|'service'|'car', carId, edit, ui: {values, errors}}
const state = { tab: 'painel', carId: null, form: null, summary: 'month', scope: 'all' };
const app = document.getElementById('app');
const tabs = document.getElementById('tabs');
const today = () => localISO(new Date());
const TITLES = { refuel: 'Novo abastecimento', service: 'Nova revisão', car: 'Carro' };

const findCar = (id) => store.get().cars.find((c) => c.id === id) ?? store.get().cars[0] ?? null;
const minKmOf = (car) => currentKm(car, store.get().refuels, store.get().services);

function renderForm() {
  const f = state.form;
  const data = store.get();
  const head = `<div class="form-header"><button class="link" data-action="cancel">Cancelar</button></div><h1>${TITLES[f.kind]}</h1>`;
  if (f.kind === 'car') {
    return head + renderCarForm(f.edit ? findCar(f.carId) : undefined, f.ui);
  }
  const car = findCar(f.carId);
  const picker = renderCarPicker(data, car.id);
  const form = f.kind === 'refuel'
    ? renderRefuelForm(car, minKmOf(car), today(), f.ui)
    : renderServiceForm(car, minKmOf(car), today(), f.ui);
  return head + picker + form;
}

function render() {
  app.innerHTML = state.form
    ? renderForm()
    : renderTab(state.tab, store.get(), state.carId, today(), { summary: state.summary, scope: state.scope });
  for (const b of tabs.querySelectorAll('button')) {
    b.classList.toggle('active', !state.form && b.dataset.tab === state.tab);
  }
  window.scrollTo(0, 0);
}

// O botão Voltar do Android fecha o formulário em vez de sair da app.
function closeForm() {
  if (!state.form) return;
  if (history.state?.form) history.back();
  else { state.form = null; render(); }
}

function leaveFormHistory() {
  if (history.state?.form) history.back();
}

window.addEventListener('popstate', () => {
  if (!state.form) return;
  state.form = null;
  render();
});

function openForm(kind, carId, edit = false) {
  if (kind !== 'car' && !store.get().cars.length) {
    state.tab = 'carros';
    state.form = null;
  } else {
    state.form = { kind, carId: carId ?? state.carId ?? store.get().cars[0]?.id ?? null, edit, ui: {} };
    try { history.pushState({ form: true }, ''); } catch { /* sem histórico: o Cancelar continua a funcionar */ }
  }
  render();
}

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

tabs.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-tab]');
  if (!b) return;
  state.tab = b.dataset.tab;
  state.form = null;
  render();
  leaveFormHistory();
});

app.addEventListener('click', (e) => {
  const carBtn = e.target.closest('button[data-car]');
  if (carBtn) {
    if (state.form) state.form = { ...state.form, carId: carBtn.dataset.car, ui: {} };
    else state.carId = carBtn.dataset.car;
    render();
    return;
  }
  const sum = e.target.closest('button[data-summary]');
  if (sum) { state.summary = sum.dataset.summary; render(); return; }
  const scope = e.target.closest('button[data-scope]');
  if (scope) { state.scope = scope.dataset.scope; render(); return; }
  const edit = e.target.closest('button[data-edit-car]');
  if (edit) { openForm('car', edit.dataset.editCar, true); return; }
  const delRefuel = e.target.closest('button[data-delete-refuel]');
  if (delRefuel) {
    if (confirm('Apagar este abastecimento?')) { store.deleteRefuel(delRefuel.dataset.deleteRefuel); render(); }
    return;
  }
  const delService = e.target.closest('button[data-delete-service]');
  if (delService) {
    if (confirm('Apagar esta revisão?')) { store.deleteService(delService.dataset.deleteService); render(); }
    return;
  }
  const a = e.target.closest('button[data-action]');
  if (!a) return;
  const act = a.dataset.action;
  if (act === 'new-refuel') openForm('refuel', state.carId);
  else if (act === 'new-service') openForm('service', state.carId);
  else if (act === 'new-car') openForm('car', null);
  else if (act === 'cancel') closeForm();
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
  if (r.ok) { state.carId = null; render(); } else alert(r.error);
});

app.addEventListener('submit', (e) => {
  e.preventDefault();
  const form = e.target;
  const kind = form.dataset.form;
  const fd = new FormData(form);
  const raw = Object.fromEntries(fd.entries());
  raw.items = fd.getAll('items');
  const car = kind === 'car' ? null : findCar(form.dataset.carId);
  const res = kind === 'refuel' ? validateRefuel(raw, minKmOf(car))
    : kind === 'service' ? validateService(raw, minKmOf(car))
      : validateCar(raw);
  if (!res.ok) {
    state.form = { ...state.form, ui: { values: raw, errors: res.errors } };
    render();
    // O ecrã volta ao topo; sem isto o erro ficava escondido mais abaixo e parecia que "não guardava".
    app.querySelector('.error')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    return;
  }
  if (kind === 'refuel') store.addRefuel({ carId: car.id, ...res.value });
  else if (kind === 'service') store.addService({ carId: car.id, ...res.value });
  else if (state.form.edit) store.updateCar(form.dataset.carId, res.value);
  else state.carId = store.addCar(res.value).id;
  state.form = null;
  state.tab = 'painel';
  render();
  leaveFormHistory();
});

render();
