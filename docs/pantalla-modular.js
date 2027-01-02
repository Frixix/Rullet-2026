// ─────────────────────────────────────────────
// PANTALLA DEL PATRÓN MODULAR
// ─────────────────────────────────────────────
import { COL, etiqueta } from './registro.js';
import { PATRON_COLORES } from './patron.js';
import { correr, probabilidadRacha } from './modular.js';

const $ = (id) => document.getElementById(id);
const miles = (n) => n.toLocaleString('es-CO');
const pct = (v) => (v > 0.999 && v < 1 ? '> 99,9 %' : `${(v * 100).toLocaleString('es-CO', { maximumFractionDigits: 1 })} %`);
const CLAVE = 'ruletaModular';
const MODOS = { mio: 'Tu patrón fijo', ajustable: 'El que se ajusta' };

export const iniciarModular = ({ predictor }) => {
  try {
    const d = JSON.parse(localStorage.getItem(CLAVE)) ?? {};
    if (MODOS[d.modo]) $('modularModo').value = d.modo;
    $('modularNiveles').value = '3';
    if ([...$('modularNiveles').options].some((o) => o.value === d.niveles)) $('modularNiveles').value = d.niveles;
  } catch { $('modularNiveles').value = '3'; }

  const dibujar = () => {
    const modo = $('modularModo').value;
    const niveles = Number($('modularNiveles').value);
    const numeros = predictor.registro.map((f) => f[COL.numero]);
    const resultados = Object.fromEntries(Object.keys(MODOS).map((m) => [m, correr(numeros, { patron: PATRON_COLORES, colorDe: (n) => predictor.getColor(n), modo: m, niveles })]));
    const { proxima: p } = resultados[modo];

    $('modularTitulo').textContent = p.paso === 'origen' ? 'Esperando el primer número'
      : p.paso === 'segundo' ? (p.color ? `Salió ${etiqueta(p.origen)}: espera ${p.color}` : `Salió ${etiqueta(p.origen)}: espera el segundo color`)
        : `El patrón pide ${p.color}, ${p.monto === 1 ? 'apuesta base' : `${miles(p.monto)} veces la base`}`;
    $('modularTexto').textContent = p.paso === 'apuesta'
      ? `Acierta ${pct(predictor.americana ? 18 / 38 : 18 / 37)} de las veces, como cualquier color. Anótalo sin plata y compara abajo.`
      : 'Con cada número que anotes avanza un paso: número, segundo color y apuesta.';
    const pierde = predictor.americana ? 20 / 38 : 19 / 37;
    const costo = 2 ** niveles - 1;
    $('modularRiesgo').textContent = niveles === 1
      ? 'Sin doblar, cada fallo cuesta una apuesta base y las rachas no te sacan.'
      : `Si fallan ${niveles} seguidas pierdes ${miles(costo)} apuestas base. En 100 apuestas eso pasa al menos una vez ${pct(probabilidadRacha(100, niveles, pierde))} de las veces. Después vuelve a la base.`;
    $('modularLista').replaceChildren(...Object.entries(resultados).map(([m, r]) => {
      const tr = document.createElement('tr');
      if (m === modo) tr.className = 'elegida';
      const th = document.createElement('th');
      th.scope = 'row';
      th.textContent = MODOS[m];
      tr.append(th, ...[r.apuestas ? `${pct(r.aciertos / r.apuestas)} de ${miles(r.apuestas)}` : '—', r.apuestas ? miles(r.peorRacha) : '—', r.apuestas ? `${r.saldo > 0 ? '+' : ''}${miles(r.saldo)}` : '—']
        .map((t) => { const td = document.createElement('td'); td.textContent = t; return td; }));
      return tr;
    }));
  };
  ['modularModo', 'modularNiveles'].forEach((id) => $(id).addEventListener('change', () => {
    try { localStorage.setItem(CLAVE, JSON.stringify({ modo: $('modularModo').value, niveles: $('modularNiveles').value })); } catch { /* sin almacenamiento */ }
    dibujar();
  }));
  return dibujar;
};
