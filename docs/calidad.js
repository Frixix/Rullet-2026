// ─────────────────────────────────────────────
// CALIDAD DE LOS DATOS Y CAMBIOS EN EL CILINDRO
// ─────────────────────────────────────────────
import { COL } from './registro.js';
import { contarNumeros, pChi } from './sesgo.js';

const Z_RARO = 3.3; // cerca de 1 de cada 1.000 por azar
const BLOQUE = 8; // 8 números seguidos iguales casi nunca se repiten por azar

const bloques = (numeros) => {
  const m = new Map();
  for (let i = 0; i + BLOQUE <= numeros.length; i++) {
    const clave = numeros.slice(i, i + BLOQUE).join(',');
    if (!m.has(clave)) m.set(clave, i);
  }
  return m;
};

// Cuántas tiradas de "nuevos" ya estaban, en el mismo orden, en "viejos"
export const tiradasRepetidas = (nuevos, viejos) => {
  const conocidos = bloques(viejos);
  const marcadas = new Set();
  for (let i = 0; i + BLOQUE <= nuevos.length; i++) {
    if (conocidos.has(nuevos.slice(i, i + BLOQUE).join(','))) for (let j = 0; j < BLOQUE; j++) marcadas.add(i + j);
  }
  return marcadas.size;
};

export const revisarCalidad = (filas, casillas, colorDe) => {
  const numeros = filas.map((f) => f[COL.numero]);
  const n = numeros.length;
  const avisos = [];
  if (n < 200) return { suficientes: false, avisos };

  const vistos = new Map();
  let copiadas = 0;
  for (let i = 0; i + BLOQUE <= n; i++) {
    const clave = numeros.slice(i, i + BLOQUE).join(',');
    if (vistos.has(clave) && i - vistos.get(clave) >= BLOQUE) copiadas++;
    else if (!vistos.has(clave)) vistos.set(clave, i);
  }
  if (copiadas) avisos.push('Hay bloques de números repetidos en el mismo orden. Puede que una parte se haya copiado dos veces.');

  // Cambios de color: la gente que inventa números alterna demasiado
  let cambios = 0, pares = 0, mismos = 0, seguidas = 0;
  filas.forEach((f, i) => {
    if (!i || f[COL.sesion]) return;
    const a = colorDe(numeros[i - 1]);
    const b = colorDe(numeros[i]);
    seguidas++;
    if (numeros[i - 1] === numeros[i]) mismos++;
    if (a === 'verde' || b === 'verde') return;
    pares++;
    if (a !== b) cambios++;
  });
  const zCambios = pares ? (cambios - pares / 2) / Math.sqrt(pares / 4) : 0;
  if (zCambios > Z_RARO) avisos.push('Los colores alternan demasiado para ser azar, como en los datos inventados.');
  if (zCambios < -Z_RARO) avisos.push('Hay demasiadas rachas largas de color. Revisa cómo se anotaron las tiradas.');

  const esperado = seguidas / casillas;
  const zMismos = seguidas ? (mismos - esperado) / Math.sqrt(esperado * (1 - 1 / casillas)) : 0;
  if (zMismos < -Z_RARO) avisos.push('Casi nunca se repite el mismo número dos veces seguidas. Por azar debería pasar más.');
  if (zMismos > Z_RARO) avisos.push('El mismo número se repite seguido demasiadas veces. Puede haber tiradas anotadas dos veces.');

  const conteo = contarNumeros(numeros, casillas);
  const chi = conteo.reduce((s, c) => s + (c - n / casillas) ** 2 / (n / casillas), 0);
  if (pChi(chi, casillas - 1) > 0.999) avisos.push('Los números salen demasiado parejos. Una ruleta real es más desordenada.');
  if (n >= 500 && conteo.some((c) => c === 0)) avisos.push('Hay números que nunca aparecen. Revisa si el tipo de ruleta es el correcto.');

  return { suficientes: true, avisos };
};

export const RECIENTES = 1000;

// ¿Las últimas 1.000 tiradas vienen del mismo cilindro que las anteriores?
export const revisarCambio = (numeros, casillas) => {
  if (numeros.length < RECIENTES * 2) return { suficientes: false, faltan: RECIENTES * 2 - numeros.length };
  const antes = contarNumeros(numeros.slice(0, -RECIENTES), casillas);
  const ahora = contarNumeros(numeros.slice(-RECIENTES), casillas);
  const nA = numeros.length - RECIENTES;
  const total = numeros.length;
  let chi = 0;
  for (let i = 0; i < casillas; i++) {
    const suma = antes[i] + ahora[i];
    if (!suma) continue;
    chi += (antes[i] - suma * nA / total) ** 2 / (suma * nA / total);
    chi += (ahora[i] - suma * RECIENTES / total) ** 2 / (suma * RECIENTES / total);
  }
  const p = pChi(chi, casillas - 1);
  return { suficientes: true, p, cambio: p < 0.001 };
};
