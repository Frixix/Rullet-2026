// ─────────────────────────────────────────────
// MODELOS: REGRESIÓN LOGÍSTICA, RED NEURONAL Y ALGORITMO GENÉTICO
// Los tres aprenden con el primer 60 % de las tiradas y se examinan una sola vez en el
// 40 % que no vieron. Pasan solo si le ganan a lo que paga el casino.
// ─────────────────────────────────────────────
import { COL, etiqueta } from './registro.js';
import { medir } from './buscador.js';

export const MIN_MODELOS = 1000;
const PARTE = 0.6;
const Z_PASA = 2.13; // 1,7 % por modelo: 5 % entre los tres
const ROJOS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const esCero = (n) => n === 0 || n === 37;
const signoColor = (n) => (esCero(n) ? 0 : ROJOS.has(n) ? 1 : -1);

// Azar con semilla: los mismos datos dan siempre la misma respuesta
const azar = (semilla) => () => {
  semilla = (semilla + 0x6D2B79F5) | 0;
  let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const sigmoide = (x) => 1 / (1 + Math.exp(-x));

const preparar = (filas, cilindro) => {
  const numeros = filas.map((f) => f[COL.numero]);
  const lugar = new Array(cilindro.length);
  cilindro.forEach((n, i) => { lugar[n] = i; });
  // Cuántas tiradas anteriores de la misma sesión hay antes de cada una
  const previas = [];
  filas.forEach((f, i) => { previas.push(!i || f[COL.sesion] ? 0 : previas[i - 1] + 1); });
  return { numeros, lugar, previas, casillas: cilindro.length, corte: Math.floor(filas.length * PARTE) };
};

// Examina un modelo de color: apuesta siempre al color que cree más probable
const examinarColor = (d, predecir) => {
  const cuenta = (desde, hasta) => {
    let apuestas = 0, aciertos = 0;
    for (let i = desde; i < hasta; i++) {
      if (!d.previas[i]) continue;
      apuestas++;
      if (signoColor(d.numeros[i]) === (predecir(i) >= 0.5 ? 1 : -1)) aciertos++;
    }
    return medir({ apuestas, aciertos, k: 18 });
  };
  const aprendio = cuenta(0, d.corte);
  const examen = cuenta(d.corte, d.numeros.length);
  const pasa = examen.z > Z_PASA;
  const rojo = predecir(d.numeros.length);
  return { aprendio, examen, pasa, proxima: pasa ? (rojo >= 0.5 ? 'rojo' : 'negro') : null };
};

// ── REGRESIÓN LOGÍSTICA ──
const MEMORIA = 6;
const rasgos = (d, i) => {
  const x = [1];
  const hay = i < d.numeros.length ? d.previas[i] : d.previas[i - 1] + 1;
  for (let m = 1; m <= MEMORIA; m++) x.push(m <= hay ? signoColor(d.numeros[i - m]) : 0);
  const ant = hay ? d.numeros[i - 1] : null;
  x.push(ant === null || esCero(ant) ? 0 : ant % 2 ? 1 : -1, ant === null || esCero(ant) ? 0 : ant > 18 ? 1 : -1);
  const giro = ant === null ? 0 : (2 * Math.PI * d.lugar[ant]) / d.casillas;
  x.push(ant === null ? 0 : Math.sin(giro), ant === null ? 0 : Math.cos(giro));
  return x;
};

export const regresionLogistica = (filas, cilindro) => {
  const d = preparar(filas, cilindro);
  const datos = [];
  for (let i = 0; i < d.corte; i++) {
    const y = signoColor(d.numeros[i]);
    if (d.previas[i] && y) datos.push([rasgos(d, i), y > 0 ? 1 : 0]);
  }
  const w = new Array(MEMORIA + 5).fill(0);
  for (let vuelta = 0; vuelta < 200; vuelta++) {
    const g = new Array(w.length).fill(0);
    datos.forEach(([x, y]) => {
      const error = sigmoide(x.reduce((s, v, j) => s + v * w[j], 0)) - y;
      x.forEach((v, j) => { g[j] += error * v; });
    });
    w.forEach((v, j) => { w[j] = v - (g[j] / datos.length + 0.001 * v); });
  }
  return examinarColor(d, (i) => sigmoide(rasgos(d, i).reduce((s, v, j) => s + v * w[j], 0)));
};

// ── RED NEURONAL RECURRENTE ──
// Lee las últimas 10 tiradas en orden y estima el color de la siguiente
const OCULTAS = 8, PASOS = 10, ENTRADAS = 4;
export const redNeuronal = (filas, cilindro, vueltas = 3) => {
  const d = preparar(filas, cilindro);
  const r = azar(2026);
  const ancho = ENTRADAS + OCULTAS + 1;
  const nPesos = OCULTAS * ancho + OCULTAS + 1;
  const w = Float64Array.from({ length: nPesos }, () => (r() - 0.5) * 0.4);
  const salida = OCULTAS * ancho;
  const entrada = d.numeros.map((n) => {
    const giro = (2 * Math.PI * d.lugar[n]) / d.casillas;
    return [signoColor(n), esCero(n) ? 1 : 0, Math.sin(giro), Math.cos(giro)];
  });
  const h = Array.from({ length: PASOS + 1 }, () => new Float64Array(OCULTAS));

  const avanzar = (i) => {
    const hay = i < d.numeros.length ? d.previas[i] : d.previas[i - 1] + 1;
    const pasos = Math.min(PASOS, hay);
    h[0].fill(0);
    for (let t = 1; t <= pasos; t++) {
      const x = entrada[i - pasos + t - 1];
      for (let a = 0; a < OCULTAS; a++) {
        const b = a * ancho;
        let s = w[b + ancho - 1];
        for (let j = 0; j < ENTRADAS; j++) s += w[b + j] * x[j];
        for (let j = 0; j < OCULTAS; j++) s += w[b + ENTRADAS + j] * h[t - 1][j];
        h[t][a] = Math.tanh(s);
      }
    }
    let s = w[salida + OCULTAS];
    for (let a = 0; a < OCULTAS; a++) s += w[salida + a] * h[pasos][a];
    return { p: sigmoide(s), pasos };
  };

  // Adam, en grupos de 32 tiradas
  const g = new Float64Array(nPesos), m1 = new Float64Array(nPesos), m2 = new Float64Array(nPesos);
  let paso = 0, enGrupo = 0;
  const ajustar = () => {
    paso++;
    for (let j = 0; j < nPesos; j++) {
      const v = g[j] / enGrupo + 0.0005 * w[j];
      m1[j] = 0.9 * m1[j] + 0.1 * v;
      m2[j] = 0.999 * m2[j] + 0.001 * v * v;
      w[j] -= (0.005 * (m1[j] / (1 - 0.9 ** paso))) / (Math.sqrt(m2[j] / (1 - 0.999 ** paso)) + 1e-8);
    }
    g.fill(0);
    enGrupo = 0;
  };
  const orden = [];
  for (let i = 0; i < d.corte; i++) if (d.previas[i] && signoColor(d.numeros[i])) orden.push(i);
  for (let v = 0; v < vueltas; v++) {
    for (let j = orden.length - 1; j > 0; j--) {
      const k = Math.floor(r() * (j + 1));
      [orden[j], orden[k]] = [orden[k], orden[j]];
    }
    orden.forEach((i) => {
      const { p, pasos } = avanzar(i);
      const error = p - (signoColor(d.numeros[i]) > 0 ? 1 : 0);
      let atras = new Float64Array(OCULTAS);
      for (let a = 0; a < OCULTAS; a++) { g[salida + a] += error * h[pasos][a]; atras[a] = error * w[salida + a]; }
      g[salida + OCULTAS] += error;
      for (let t = pasos; t >= 1; t--) {
        const x = entrada[i - pasos + t - 1];
        const previo = new Float64Array(OCULTAS);
        for (let a = 0; a < OCULTAS; a++) {
          const s = atras[a] * (1 - h[t][a] ** 2);
          const b = a * ancho;
          for (let j = 0; j < ENTRADAS; j++) g[b + j] += s * x[j];
          for (let j = 0; j < OCULTAS; j++) { g[b + ENTRADAS + j] += s * h[t - 1][j]; previo[j] += s * w[b + ENTRADAS + j]; }
          g[b + ancho - 1] += s;
        }
        atras = previo;
      }
      if (++enGrupo === 32) ajustar();
    });
    if (enGrupo) ajustar();
  }
  return examinarColor(d, (i) => avanzar(i).p);
};

// ── ALGORITMO GENÉTICO ──
// Cada individuo es una regla: hasta 2 condiciones sobre tiradas anteriores y una apuesta.
// Las mejores se cruzan y mutan; gana la que mejor resultado tuvo en el 60 % de aprendizaje.
const ATRIBUTOS = [
  ['color', (n) => (ROJOS.has(n) ? 1 : 0), ['negro', 'rojo']],
  ['paridad', (n) => n % 2, ['par', 'impar']],
  ['mitad', (n) => (n > 18 ? 1 : 0), ['del 1 al 18', 'del 19 al 36']],
  ['docena', (n) => Math.ceil(n / 12) - 1, ['de la primera docena', 'de la segunda docena', 'de la tercera docena']],
  ['columna', (n) => (n - 1) % 3, ['de la primera columna', 'de la segunda columna', 'de la tercera columna']]
];
const ZONA = ATRIBUTOS.length; // apuesta a 9 casillas vecinas del cilindro
const RADIO = 4;
const numerosDe = (tipo) => (tipo === ZONA ? 9 : tipo < 3 ? 18 : 12);

export const algoritmoGenetico = (filas, cilindro, { poblacion = 60, generaciones = 30 } = {}) => {
  const d = preparar(filas, cilindro);
  const r = azar(1977);
  const entero = (n) => Math.floor(r() * n);
  const valores = ATRIBUTOS.map(([, f]) => d.numeros.map((n) => (esCero(n) ? -1 : f(n))));
  const acierta = (b, i) => {
    if (b.tipo !== ZONA) return valores[b.tipo][i] === b.valor;
    const lejos = Math.abs(d.lugar[d.numeros[i]] - b.valor);
    return Math.min(lejos, d.casillas - lejos) <= RADIO;
  };
  const condicion = () => { const tipo = entero(ATRIBUTOS.length); return { atras: 1 + entero(3), tipo, valor: entero(ATRIBUTOS[tipo][2].length) }; };
  const apuesta = () => { const tipo = entero(ZONA + 1); return { tipo, valor: entero(tipo === ZONA ? d.casillas : ATRIBUTOS[tipo][2].length) }; };
  const nuevo = () => ({ si: Array.from({ length: entero(3) }, condicion), b: apuesta() });
  const probar = (x, desde, hasta) => {
    const fondo = x.si.reduce((m, c) => Math.max(m, c.atras), 0);
    let apuestas = 0, aciertos = 0;
    for (let i = desde; i < hasta; i++) {
      if (d.previas[i] < fondo || !x.si.every((c) => valores[c.tipo][i - c.atras] === c.valor)) continue;
      apuestas++;
      if (acierta(x.b, i)) aciertos++;
    }
    return medir({ apuestas, aciertos, k: numerosDe(x.b.tipo) });
  };
  const notas = new Map();
  const nota = (x) => {
    const clave = JSON.stringify(x);
    if (!notas.has(clave)) {
      const m = probar(x, 0, d.corte);
      notas.set(clave, m.apuestas < 100 ? -99 : m.z);
    }
    return notas.get(clave);
  };
  const mutar = (x) => {
    const y = structuredClone(x);
    const q = r();
    if (q < 0.35) y.b = r() < 0.5 && y.b.tipo === ZONA ? { tipo: ZONA, valor: (y.b.valor + entero(5) - 2 + d.casillas) % d.casillas } : apuesta();
    else if (q < 0.6 && y.si.length) y.si.splice(entero(y.si.length), 1);
    else if (q < 0.8 && y.si.length < 2) y.si.push(condicion());
    else if (y.si.length) y.si[entero(y.si.length)] = condicion();
    return y;
  };
  let gente = Array.from({ length: poblacion }, nuevo);
  const porNota = (a, b) => nota(b) - nota(a);
  for (let gen = 0; gen < generaciones; gen++) {
    gente.sort(porNota);
    const padres = gente.slice(0, Math.ceil(poblacion / 4));
    const hijos = Array.from({ length: poblacion - 2 }, () => {
      const a = padres[entero(padres.length)], b = padres[entero(padres.length)];
      const hijo = { si: structuredClone(r() < 0.5 ? a.si : b.si), b: { ...(r() < 0.5 ? a.b : b.b) } };
      return r() < 0.7 ? mutar(hijo) : hijo;
    });
    gente = [...gente.slice(0, 2), ...hijos];
  }
  const mejor = gente.sort(porNota)[0];
  const examen = probar(mejor, d.corte, d.numeros.length);
  return { aprendio: probar(mejor, 0, d.corte), examen, pasa: examen.apuestas >= 30 && examen.z > Z_PASA, probadas: notas.size, regla: describirRegla(mejor, cilindro) };
};

const describirRegla = ({ si, b }, cilindro) => {
  const que = b.tipo === ZONA
    ? `apostar a la zona ${Array.from({ length: 9 }, (_, j) => etiqueta(cilindro[(b.valor - RADIO + j + cilindro.length) % cilindro.length])).join(' · ')}`
    : `apostar a ${ATRIBUTOS[b.tipo][2][b.valor].replace(/^de la /, 'la ').replace(/^del /, 'números del ')}`;
  if (!si.length) return `Siempre ${que}`;
  const hace = ['', 'el anterior fue', 'el de hace 2 fue', 'el de hace 3 fue'];
  return `Si ${si.map((c) => `${hace[c.atras]} ${ATRIBUTOS[c.tipo][2][c.valor]}`).join(' y ')}, ${que}`;
};

export const MODELOS = [
  ['regresion', 'Regresión logística', regresionLogistica],
  ['red', 'Red neuronal', redNeuronal],
  ['genetico', 'Algoritmo genético', algoritmoGenetico]
];
