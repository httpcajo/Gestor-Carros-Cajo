// Validação dos formulários. Recebe texto dos campos, devolve valores já convertidos.
import { parsePt, parseKm, isISODate, STATIONS } from './logic.js';
import { BRANDS } from './logos.js';

const result = (errors, value) => (Object.keys(errors).length ? { ok: false, errors } : { ok: true, value });

function positive(raw, label, errors, field, parse = parsePt) {
  const n = parse(raw);
  if (n === null || n <= 0) { errors[field] = `Indica ${label} maior que zero.`; return null; }
  return n;
}

function kmAtLeast(raw, minKm, errors, maxKm = Infinity) {
  const n = parseKm(raw);
  if (n === null) { errors.km = 'Indica o km.'; return null; }
  if (n < minKm) { errors.km = `O km tem de ser igual ou superior a ${minKm}`; return null; }
  if (n > maxKm) { errors.km = `O km não pode ser superior a ${maxKm}`; return null; }
  return n;
}

function notesOf(raw, errors) {
  const notes = (raw.notes ?? '').trim();
  if (notes.length > 500) { errors.notes = 'As observações podem ter até 500 caracteres.'; return null; }
  return notes;
}

function requiredDate(raw, errors, field = 'date') {
  if (!isISODate(raw)) { errors[field] = 'Indica uma data válida.'; return null; }
  return raw;
}

function optionalDate(raw, errors, field) {
  if (!raw) return null;
  return requiredDate(raw, errors, field);
}

export function validateRefuel(raw, minKm, maxKm = Infinity) {
  const errors = {};
  const fuel = (raw.fuel ?? '').trim();
  if (!fuel) errors.fuel = 'Indica o combustível.';
  if (!raw.station) errors.station = 'Escolhe o posto.';
  else if (!STATIONS.includes(raw.station)) errors.station = 'Escolhe um dos postos da lista.';
  const value = {
    date: requiredDate(raw.date, errors),
    km: kmAtLeast(raw.km, minKm, errors, maxKm),
    liters: positive(raw.liters, 'os litros', errors, 'liters'),
    total: positive(raw.total, 'o valor', errors, 'total'),
    fuel,
    station: raw.station,
    notes: notesOf(raw, errors),
  };
  return result(errors, value);
}

export function validateService(raw, minKm) {
  const errors = {};
  const nextKm = raw.nextKm ? positive(raw.nextKm, 'o km da próxima revisão', errors, 'nextKm', parseKm) : null;
  const value = {
    date: requiredDate(raw.date, errors),
    km: kmAtLeast(raw.km, minKm, errors),
    items: raw.items ?? [],
    nextKm,
    nextDate: optionalDate(raw.nextDate, errors, 'nextDate'),
    notes: notesOf(raw, errors),
  };
  return result(errors, value);
}

export function validateCar(raw) {
  const errors = {};
  const name = (raw.name ?? '').trim();
  const fuel = (raw.fuel ?? '').trim();
  if (!name) errors.name = 'Indica o nome do carro.';
  if (!fuel) errors.fuel = 'Indica o combustível.';
  const brand = raw.brand ?? '';
  if (brand && !BRANDS.some((b) => b.id === brand)) errors.brand = 'Escolhe uma marca da lista.';
  const km = parseKm(raw.km);
  if (km === null || km < 0) errors.km = 'Indica o km atual.';
  const value = {
    name,
    plate: (raw.plate ?? '').trim(),
    fuel,
    brand,
    km,
    inspection: optionalDate(raw.inspection, errors, 'inspection'),
    iuc: optionalDate(raw.iuc, errors, 'iuc'),
    insurance: optionalDate(raw.insurance, errors, 'insurance'),
    rule: {
      km: positive(raw.ruleKm, 'os km da regra de revisão', errors, 'ruleKm', parseKm),
      months: positive(raw.ruleMonths, 'os meses da regra de revisão', errors, 'ruleMonths'),
    },
  };
  return result(errors, value);
}
