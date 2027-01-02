// ─────────────────────────────────────────────
// SEÑALES: ¿ALGUNA APUESTA ESTÁ SALIENDO MÁS DE LO NORMAL?
// Mide cuánto mejor explica las tiradas una apuesta cargada que una pareja, y lo reparte
// entre todas las apuestas vigiladas. Así se puede mirar después de cada tirada sin que
// las rachas normales parezcan señales.
// ─────────────────────────────────────────────
import { etiqueta } from './registro.js';
import { APUESTAS } from './asistente.js';

const CARGAS_FUERA = [1.05, 1.1, 1.2, 1.35]; // cuánto más de lo normal saldría
const CARGAS_NUMERO = [1.1, 1.2, 1.35, 1.6, 2];
export const FUERZA_INDICIO = 4;
export const FUERZA_SENAL = 20;
export const MIN_SENAL = 100;

const media = (logs) => { const m = Math.max(...logs); return Math.exp(m) * logs.reduce((s, l) => s + Math.exp(l - m), 0) / logs.length; };
const fuerza = (veces, total, p, cargas) => media(cargas.map((c) => veces * Math.log(c) + (total - veces) * Math.log((1 - p * c) / (1 - p))));

// Todas las apuestas, de la que más se aparta de lo normal a la que menos
export const senales = (conteos, { pago = 35 } = {}) => {
  const k = conteos.length;
  const total = conteos.reduce((a, b) => a + b, 0);
  const armar = (id, nombre, veces, casillas, paga, cargas, peso) => {
    const p = casillas / k;
    const f = total ? fuerza(veces, total, p, cargas) * peso : 0;
    return {
      id, nombre, veces, normal: total * p, fuerza: f,
      dejado: total ? (veces * (paga + 1)) / total - 1 : 0, // lo que habría dejado por peso apostado
      nivel: total < MIN_SENAL || f < FUERZA_INDICIO ? 'nada' : f < FUERZA_SENAL ? 'indicio' : 'senal'
    };
  };
  const lista = [
    ...APUESTAS.map(([id, nombre, f, tipo]) => armar(id, nombre, conteos.reduce((s, c, n) => s + (f(n) ? c : 0), 0),
      conteos.filter((_, n) => f(n)).length, tipo === 'sencilla' ? 1 : 2, CARGAS_FUERA, 1 / (2 * APUESTAS.length))),
    ...conteos.map((c, n) => armar(`n${n}`, `Número ${etiqueta(n)}`, c, 1, pago, CARGAS_NUMERO, 1 / (2 * k)))
  ].sort((a, b) => b.fuerza - a.fuerza);
  return { total, lista };
};
