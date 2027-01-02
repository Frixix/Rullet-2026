// ─────────────────────────────────────────────
// MINI IA QUE APRENDE DE LA MESA
// Varios expertos dan una probabilidad a cada número antes de cada tirada. El que mejor
// predice gana peso y el que falla lo pierde. Un experto dice siempre "es pareja": los
// demás tienen que ganarle con tiradas que no habían visto.
// ─────────────────────────────────────────────
import { alternativas } from './veredicto.js';
import { valorar } from './asistente.js';

export const EXPERTOS = [
  ['pareja', 'Es pareja'],
  ['sesgo', 'Números que salen de más'],
  ['reciente', 'Números calientes ahora'],
  ['zona', 'Zona cargada o inclinación'],
  ['salto', 'Distancia entre una bola y la siguiente'],
  ['racha', 'Color según los tres anteriores'],
  ['numero', 'Color según el último número']
];
export const AVISO = 20; // a lo sumo 5 de cada 100 ruletas sanas llegan alguna vez
export const HALLAZGO = 100; // a lo sumo 1 de cada 100
const CAMBIO = 1 / 5000; // parte del peso que vuelve al punto de partida, para no cerrarse a algo nuevo
const PREVIO = { sesgo: 8000, reciente: 2000, salto: 4000, racha: 400, numero: 200 };
const OLVIDO = 0.5 ** (1 / 500);
const CADA_ZONA = 10; // el experto de zona es el más pesado: se recalcula cada 10 tiradas
const INICIO = [0.94, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01];

// La zona antes que un solo número: gana más seguido con casi el mismo retorno
export const mejorOpcion = (p, cilindro, pago = 35) => {
  const { lista } = valorar(Array.from(p), cilindro, { pago });
  const zona = lista.find((o) => o.id === 'zona');
  return lista[0].id === 'numero' && zona.retorno > 0 ? zona : lista[0];
};

// colorDe devuelve 'rojo', 'negro' o 'verde'
export const crearIA = ({ cilindro, colorDe, pesos = INICIO, pago = 35 }) => {
  const k = cilindro.length;
  const puesto = new Int32Array(k);
  cilindro.forEach((n, i) => { puesto[n] = i; });
  const color = Array.from({ length: k }, (_, n) => ['verde', 'rojo', 'negro'].indexOf(colorDe(n)));
  const cuantos = [0, 1, 2].map((c) => color.filter((x) => x === c).length);
  const { ondas, zonas } = alternativas(k);
  const formas = [...ondas, ...zonas].map((f) => Float64Array.from(f));
  const factores = formas.map((f) => f.map(Math.exp));
  const grupos = formas.map((_, j) => -Math.log(j < ondas.length ? ondas.length : zonas.length));

  const w = Float64Array.from(pesos);
  const cuenta = new Float64Array(k), fresca = new Float64Array(k), saltos = new Float64Array(k);
  const rachas = new Float64Array(27 * 3), porNumero = new Float64Array(k * 3);
  const logs = new Float64Array(formas.length);
  const P = EXPERTOS.map(() => new Float64Array(k).fill(1 / k));
  const p = new Float64Array(k).fill(1 / k);
  let total = 0, sumaFresca = 0, ultimo = -1, memoria = 0, logVentaja = 0, maximo = 0;
  const papel = { apuestas: 0, saldo: 0 };

  const porColor = (destino, tabla, base, previo) => {
    const suma = tabla[base] + tabla[base + 1] + tabla[base + 2] + previo;
    for (let n = 0; n < k; n++) { const c = color[n]; destino[n] = (tabla[base + c] + (previo * cuantos[c]) / k) / suma / cuantos[c]; }
  };
  const predecir = () => {
    for (let n = 0; n < k; n++) {
      P[1][n] = (cuenta[n] + PREVIO.sesgo / k) / (total + PREVIO.sesgo);
      P[2][n] = (fresca[n] + PREVIO.reciente / k) / (sumaFresca + PREVIO.reciente);
      if (ultimo >= 0) P[4][n] = (saltos[(puesto[n] - puesto[ultimo] + k) % k] + PREVIO.salto / k) / (total - 1 + PREVIO.salto);
    }
    if (total && total % CADA_ZONA === 0) {
      let m = -Infinity, suma = 0;
      for (let j = 0; j < logs.length; j++) m = Math.max(m, logs[j] + grupos[j]);
      P[3].fill(0);
      for (let j = 0; j < logs.length; j++) {
        const v = Math.exp(logs[j] + grupos[j] - m);
        if (v < 1e-9) continue;
        suma += v;
        for (let i = 0; i < k; i++) P[3][cilindro[i]] += v * factores[j][i];
      }
      for (let n = 0; n < k; n++) P[3][n] /= suma * k;
    }
    if (total >= 3) porColor(P[5], rachas, memoria * 3, PREVIO.racha);
    if (ultimo >= 0) porColor(P[6], porNumero, ultimo * 3, PREVIO.numero);
    for (let n = 0; n < k; n++) { let s = 0; for (let e = 0; e < w.length; e++) s += w[e] * P[e][n]; p[n] = s; }
  };

  const aprender = (n) => {
    // Primero se le cobra lo que predijo; después aprende de la tirada
    if (maximo >= Math.log(AVISO)) {
      const mejor = mejorOpcion(p, cilindro, pago);
      if (mejor.retorno > 0) {
        papel.apuestas++;
        papel.saldo += mejor.tipo === 'numero' ? (`Número ${n === 37 ? '00' : n}` === mejor.nombre ? pago : -1)
          : mejor.cubre(n) ? (mejor.tipo === 'zona' ? (pago + 1) / 9 - 1 : mejor.tipo === 'sencilla' ? 1 : 2) : -1;
      }
    }
    logVentaja += Math.log(p[n] * k);
    maximo = Math.max(maximo, logVentaja);
    for (let e = 0; e < w.length; e++) w[e] = (w[e] * P[e][n] / p[n]) * (1 - CAMBIO) + CAMBIO * pesos[e];

    if (ultimo >= 0) { saltos[(puesto[n] - puesto[ultimo] + k) % k]++; porNumero[ultimo * 3 + color[n]]++; }
    if (total >= 3) rachas[memoria * 3 + color[n]]++;
    memoria = (memoria * 3 + color[n]) % 27;
    cuenta[n]++;
    for (let m = 0; m < k; m++) fresca[m] *= OLVIDO;
    fresca[n]++;
    sumaFresca = sumaFresca * OLVIDO + 1;
    const i = puesto[n];
    for (let j = 0; j < logs.length; j++) logs[j] += formas[j][i];
    ultimo = n;
    total++;
    predecir();
  };
  predecir();

  return {
    aprender,
    estado: () => ({
      total, pesos: Array.from(w), prob: Array.from(p), papel: { ...papel },
      evidencia: Math.exp(Math.min(700, logVentaja)), maxima: Math.exp(Math.min(700, maximo))
    })
  };
};

// Punto de partida: lo aprendido con las ruletas recolectadas más las mesas propias.
// Cada ruleta cuenta como un voto y ningún experto baja de 1 %.
export const puntoDePartida = (base, mesas = []) => {
  const validas = mesas.filter((m) => Array.isArray(m?.pesos) && m.pesos.length === EXPERTOS.length && m.pesos.every(Number.isFinite));
  const suma = EXPERTOS.map((_, e) => base.pesos[e] * base.ruletas + validas.reduce((s, m) => s + m.pesos[e], 0));
  const total = suma.reduce((a, b) => a + b, 0);
  const piso = suma.map((s) => Math.max(0.01, s / total));
  const t = piso.reduce((a, b) => a + b, 0);
  return piso.map((x) => x / t);
};
