// ─────────────────────────────────────────────
// PANTALLA DEL PLAN DE APUESTA
// ─────────────────────────────────────────────
import { RULETAS, casaDe, apuestaFija, apuestaFuerte } from './plan.js';

const $ = (id) => document.getElementById(id);
const plata = (n) => `$${Math.round(n).toLocaleString('es-CO')}`;
const pct = (v) => (v > 0 && v < 0.001 ? '< 0,1 %' : `${(v * 100).toLocaleString('es-CO', { maximumFractionDigits: 1 })} %`);
const CLAVE = 'ruletaPlan';
const CAMPOS = ['planPlata', 'planMeta', 'planApuesta', 'planRuleta'];
const numero = (id) => Number($(id).value.replace(/[^\d]/g, ''));

export const iniciarPlan = () => {
  $('planRuleta').replaceChildren(...Object.entries(RULETAS).map(([id, r]) => new Option(r.nombre, id)));
  $('planRuleta').value = 'europea';
  try {
    const d = JSON.parse(localStorage.getItem(CLAVE)) ?? {};
    CAMPOS.forEach((id) => { if (typeof d[id] === 'string' && d[id]) $(id).value = d[id]; });
    if (!RULETAS[$('planRuleta').value]) $('planRuleta').value = 'europea';
  } catch { /* se quedan los valores de ejemplo */ }

  const dibujar = () => {
    const [tengo, meta, apuesta] = ['planPlata', 'planMeta', 'planApuesta'].map(numero);
    const r = RULETAS[$('planRuleta').value];
    try { localStorage.setItem(CLAVE, JSON.stringify(Object.fromEntries(CAMPOS.map((id) => [id, $(id).value])))); } catch { /* sin almacenamiento */ }
    const error = !tengo || !meta || !apuesta ? 'Escribe los tres valores.' : meta <= tengo ? 'La meta debe ser mayor que lo que tienes.' : apuesta > tengo ? 'La apuesta no puede ser mayor que lo que tienes.' : '';
    if (error) { $('planTitulo').textContent = error; $('planTexto').textContent = ''; $('planLista').replaceChildren(); return; }

    const fija = apuestaFija(tengo, meta, apuesta, r);
    const filas = [
      ['Lo justo para llegar', apuestaFuerte(tengo, meta, r)],
      [`Siempre ${plata(apuesta)}`, fija],
      [`Siempre ${plata(apuesta / 2)}`, apuestaFija(tengo, meta, apuesta / 2, r)]
    ].filter(([, p]) => p !== null);
    $('planTitulo').textContent = fija === null ? 'La apuesta es muy pequeña para calcularla' : `Llegas a ${plata(meta)} ${pct(fija)} de las veces`;
    $('planTexto').textContent = `Las otras veces te quedas sin plata. Cada apuesta pierde ${pct(casaDe(r))} en promedio, así que cuantas más hagas, menos probable es llegar.`;
    $('planLista').replaceChildren(...filas.map(([nombre, p], i) => {
      const tr = document.createElement('tr');
      if (i === 0) tr.className = 'elegida';
      const th = document.createElement('th');
      th.scope = 'row';
      th.textContent = nombre;
      tr.append(th, ...[pct(p), plata(Math.max(0, tengo - p * meta))].map((t) => { const td = document.createElement('td'); td.textContent = t; return td; }));
      return tr;
    }));
  };
  CAMPOS.forEach((id) => $(id).addEventListener('input', dibujar));
  dibujar();
};
