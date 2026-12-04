// Armazenamento dos dados num único JSON (localStorage ou equivalente).

import { isISODate } from './logic.js';

const KEY = 'gestao-carros:v1';
const empty = () => ({ version: 1, cars: [], refuels: [], services: [] });

const isStr = (v) => typeof v === 'string';
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isDateOrNull = (v) => v === null || isISODate(v);
const isPositive = (v) => isNum(v) && v > 0;

const validCar = (c) => !!c && isStr(c.id) && isStr(c.name) && isNum(c.km)
  && (c.brand === undefined || isStr(c.brand))
  && ['inspection', 'iuc', 'insurance'].every((k) => isDateOrNull(c[k]))
  && !!c.rule && isPositive(c.rule.km) && isPositive(c.rule.months);
const validRefuel = (r) => !!r && isStr(r.id) && isStr(r.carId) && isISODate(r.date)
  && isNum(r.km) && isNum(r.liters) && isNum(r.total)
  && (r.station === undefined || isStr(r.station))
  && (r.notes === undefined || isStr(r.notes));
const validService = (s) => !!s && isStr(s.id) && isStr(s.carId) && isISODate(s.date) && isNum(s.km)
  && Array.isArray(s.items) && s.items.every(isStr)
  && (s.nextKm === null || isNum(s.nextKm)) && isDateOrNull(s.nextDate)
  && (s.notes === undefined || isStr(s.notes));

// Valida a forma completa: dados malformados rebentariam a app ao desenhar o painel.
function isValid(d) {
  return !!d && d.version === 1
    && Array.isArray(d.cars) && d.cars.every(validCar)
    && Array.isArray(d.refuels) && d.refuels.every(validRefuel)
    && Array.isArray(d.services) && d.services.every(validService);
}

export function createStore(storage, idFn = () => crypto.randomUUID()) {
  let data = load();

  function load() {
    const raw = storage.getItem(KEY);
    if (raw === null) return empty();
    try {
      const parsed = JSON.parse(raw);
      if (isValid(parsed)) return parsed;
    } catch { /* cai para a cópia do texto original */ }
    storage.setItem(`${KEY}:corrompido`, raw);
    return empty();
  }

  const save = () => storage.setItem(KEY, JSON.stringify(data));

  function add(list, input) {
    const item = { id: idFn(), ...input };
    data[list].push(item);
    save();
    return item;
  }

  return {
    get: () => data,
    addCar: (input) => add('cars', input),
    addRefuel: (input) => add('refuels', input),
    addService: (input) => add('services', input),
    updateCar(id, patch) {
      const car = data.cars.find((c) => c.id === id);
      if (!car) throw new Error(`Carro não encontrado: ${id}`);
      Object.assign(car, patch);
      save();
      return car;
    },
    updateRefuel(id, patch) {
      const r = data.refuels.find((x) => x.id === id);
      if (!r) throw new Error(`Abastecimento não encontrado: ${id}`);
      Object.assign(r, patch);
      save();
      return r;
    },
    deleteRefuel(id) {
      data.refuels = data.refuels.filter((r) => r.id !== id);
      save();
    },
    deleteService(id) {
      data.services = data.services.filter((s) => s.id !== id);
      save();
    },
    deleteCar(id) {
      data.cars = data.cars.filter((c) => c.id !== id);
      data.refuels = data.refuels.filter((r) => r.carId !== id);
      data.services = data.services.filter((s) => s.carId !== id);
      save();
    },
    exportJson: () => JSON.stringify(data, null, 2),
    importJson(text) {
      let parsed;
      try { parsed = JSON.parse(text); } catch { return { ok: false, error: 'O ficheiro não é um JSON válido.' }; }
      if (!isValid(parsed)) return { ok: false, error: 'O ficheiro não é uma cópia de segurança desta aplicação.' };
      data = parsed;
      save();
      return { ok: true };
    },
  };
}
