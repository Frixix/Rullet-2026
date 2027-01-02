// ─────────────────────────────────────────────
// ASISTENTE: LA MEJOR POSIBILIDAD PARA LA PRÓXIMA TIRADA
// Estima la probabilidad de cada número mezclando una ruleta sana con las desviadas
// posibles, según lo bien que cada una explica las tiradas. Sin evidencia, todos los
// números quedan casi iguales: el asistente no inventa diferencias que son suerte.
// ─────────────────────────────────────────────
import { etiqueta } from './registro.js';
import { explicaciones } from './veredicto.js';

// De 43 ruletas revisadas no salió ninguna desviada: se parte de 1 entre 50
const PREVIA = 1 / 50;
const ROJOS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

export const probabilidades = (conteos, cilindro) => {
  const k = cilindro.length;
  const total = conteos.reduce((a, b) => a + b, 0);
  const pareja = new Array(k).fill(1 / k);
  if (!total) return pareja;
  const { logs, formas, maximo } = explicaciones(conteos, cilindro);
  const sana = Math.exp(Math.log(1 - PREVIA) - maximo);
  const pesos = logs.map((l) => PREVIA * Math.exp(l - maximo));
  const suma = sana + pesos.reduce((a, b) => a + b, 0);
  return conteos.map((_, n) => {
    const i = cilindro.indexOf(n);
    return pesos.reduce((s, w, j) => s + w * Math.exp(formas[j][i]), sana) / (suma * k);
  });
};

const vale = (f) => (n) => n >= 1 && n <= 36 && f(n);
const SENCILLAS = [
  ['rojo', 'Rojo', vale((n) => ROJOS.has(n))], ['negro', 'Negro', vale((n) => !ROJOS.has(n))],
  ['par', 'Par', vale((n) => n % 2 === 0)], ['impar', 'Impar', vale((n) => n % 2 === 1)],
  ['bajo', '1 al 18', vale((n) => n <= 18)], ['alto', '19 al 36', vale((n) => n > 18)]
];
const DOBLES = [
  ...['1.ª docena', '2.ª docena', '3.ª docena'].map((t, i) => [`docena${i}`, t, vale((n) => Math.ceil(n / 12) === i + 1)]),
  ...['1.ª columna', '2.ª columna', '3.ª columna'].map((t, i) => [`columna${i}`, t, vale((n) => (n - 1) % 3 === i)])
];

export const APUESTAS = [...SENCILLAS.map((a) => [...a, 'sencilla']), ...DOBLES.map((a) => [...a, 'doble'])];

// Cada apuesta: probabilidad de ganar y cuánto deja por peso apostado, en promedio
export const opciones = (conteos, cilindro, ajustes) => valorar(probabilidades(conteos, cilindro), cilindro, ajustes);

// Lo mismo, con las probabilidades ya calculadas
export const valorar = (p, cilindro, { pago = 35, laPartage = false } = {}) => {
  const sumar = (f) => p.reduce((s, x, n) => s + (f(n) ? x : 0), 0);
  const armar = (tipo) => ([id, nombre, f]) => {
    const prob = sumar(f);
    const gana = tipo === 'sencilla' ? 1 : 2;
    return { id, nombre, tipo, prob, cubre: f, retorno: prob * (gana + 1) - 1 + (tipo === 'sencilla' && laPartage ? p[0] / 2 : 0) };
  };
  // Zona de 9 casillas vecinas: un peso repartido en 9 números
  let zona = null;
  cilindro.forEach((_, i) => {
    const numeros = Array.from({ length: 9 }, (_, j) => cilindro[(i + j) % cilindro.length]);
    const prob = numeros.reduce((s, n) => s + p[n], 0);
    if (!zona || prob > zona.prob + 1e-12) zona = { numeros, prob };
  });
  const numero = p.indexOf(Math.max(...p));
  const lista = [
    ...SENCILLAS.map(armar('sencilla')), ...DOBLES.map(armar('doble')),
    { id: 'zona', nombre: `Zona ${zona.numeros.map(etiqueta).join(' · ')}`, tipo: 'zona', prob: zona.prob, cubre: (n) => zona.numeros.includes(n), retorno: (zona.prob * (pago + 1)) / 9 - 1 },
    { id: 'numero', nombre: `Número ${etiqueta(numero)}`, tipo: 'numero', prob: p[numero], retorno: p[numero] * (pago + 1) - 1 }
  ];
  const porRetorno = (a, b) => b.retorno - a.retorno || b.prob - a.prob;
  return {
    lista: lista.sort(porRetorno),
    sencilla: lista.filter((o) => o.tipo === 'sencilla').sort(porRetorno)[0]
  };
};
