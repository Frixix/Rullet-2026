// ─────────────────────────────────────────────
// BUSCADOR Y CONFIRMACIÓN DE PATRONES
// Una regla es "cuando pase X, apostar a Y". Todas se miden igual: contra k/36,
// la frecuencia que hace falta para no perder al apostar a k números.
// ─────────────────────────────────────────────
import { COL, etiqueta } from './registro.js';

const ROJOS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const esCero = (n) => n === 0 || n === 37;
const color = (n) => (esCero(n) ? 'V' : ROJOS.has(n) ? 'R' : 'N');
const docena = (n) => (esCero(n) ? 0 : Math.ceil(n / 12));
const columna = (n) => (esCero(n) ? 0 : ((n - 1) % 3) + 1);
const ZONAS = [1, 3, 5, 9];
const VENTANAS_CALOR = [37, 100, 200];
const RADIO_SALTO = 4; // zona de 9 casillas

// Recorre las tiradas y avisa cada apuesta de cada regla: usar(clave, acierto, k, indice).
// Cada decisión usa solo tiradas anteriores. "familias" limita el trabajo.
export const recorrer = (filas, cilindro, usar, familias = null) => {
  const activa = (f) => !familias || familias.has(f);
  const casillas = cilindro.length;
  const lugar = new Array(casillas);
  cilindro.forEach((n, i) => { lugar[n] = i; });
  const conteos = VENTANAS_CALOR.map(() => new Array(casillas).fill(0));
  let previos = [];
  let esperaDocena = [0, 0, 0, 0];

  filas.forEach((f, i) => {
    const n = f[COL.numero];
    if (f[COL.sesion]) { previos = []; esperaDocena = [0, 0, 0, 0]; }
    const c = color(n);
    const ant = previos.at(-1);

    if (activa('etapa') && f[COL.etapa] === 'E' && f[COL.aciertoPatron] !== null) usar('etapa:E', f[COL.aciertoPatron], 18, i);

    if (activa('color')) {
      let contexto = '';
      for (let m = 1; m <= 4 && m <= previos.length; m++) {
        const p = color(previos[previos.length - m]);
        if (p === 'V') break;
        contexto = p + contexto;
        usar(`color:${contexto}:R`, c === 'R', 18, i);
        usar(`color:${contexto}:N`, c === 'N', 18, i);
      }
    }
    if (ant !== undefined) {
      if (activa('sigue')) {
        usar(`sigue:${ant}:R`, c === 'R', 18, i);
        usar(`sigue:${ant}:N`, c === 'N', 18, i);
      }
      if (activa('grupo') && !esCero(ant)) {
        for (let g = 1; g <= 3; g++) {
          usar(`grupo:D${docena(ant)}:${g}`, docena(n) === g, 12, i);
          usar(`grupo:C${columna(ant)}:${g}`, columna(n) === g, 12, i);
        }
      }
      if (activa('salto')) {
        const salto = (lugar[n] - lugar[ant] + casillas) % casillas;
        for (let d = 0; d < casillas; d++) {
          const lejos = Math.abs(salto - d);
          usar(`salto:${d}`, Math.min(lejos, casillas - lejos) <= RADIO_SALTO, 9, i);
        }
      }
    }
    if (activa('atraso')) {
      for (let g = 1; g <= 3; g++) if (esperaDocena[g] >= 5) usar(`atraso:${Math.min(esperaDocena[g], 9)}`, docena(n) === g, 12, i);
    }
    if (activa('zona')) {
      ZONAS.forEach((k) => {
        for (let s = 0; s < casillas; s++) usar(`zona:${k}:${s}`, (lugar[n] - s + casillas) % casillas < k, k, i);
      });
    }
    if (activa('calor')) {
      VENTANAS_CALOR.forEach((v, j) => {
        if (i >= v) {
          const cuantos = conteos[j];
          // Puesto por frecuencia; los empates se resuelven por número
          let antes = 0;
          for (let x = 0; x < casillas; x++) if (cuantos[x] > cuantos[n] || (cuantos[x] === cuantos[n] && x < n)) antes++;
          usar(`calor:C${v}`, antes < 5, 5, i);
          usar(`calor:F${v}`, antes >= casillas - 5, 5, i);
          cuantos[filas[i - v][COL.numero]]--;
        }
        conteos[j][n]++;
      });
    }

    previos.push(n);
    if (previos.length > 4) previos.shift();
    for (let g = 1; g <= 3; g++) esperaDocena[g] = docena(n) === g ? 0 : esperaDocena[g] + 1;
  });
};

export const medir = ({ apuestas, aciertos, k }) => {
  const q = k / 36;
  const p = apuestas ? aciertos / apuestas : 0;
  return {
    apuestas, aciertos, k, frecuencia: p,
    retorno: apuestas ? p / q - 1 : 0,
    margen: apuestas ? 1.96 * Math.sqrt(p * (1 - p) / apuestas) / q : 0,
    z: apuestas ? (aciertos - apuestas * q) / Math.sqrt(apuestas * q * (1 - q)) : 0
  };
};

const sumar = (mapa, clave, acierto, k) => {
  let r = mapa.get(clave);
  if (!r) mapa.set(clave, (r = { apuestas: 0, aciertos: 0, k }));
  r.apuestas++;
  if (acierto) r.aciertos++;
};

export const MIN_BUSQUEDA = 1000;
const FINALISTAS = 5;
const MIN_APUESTAS = 40;
const Z_FINAL = 2.33; // 1 % por finalista: cerca de 5 % entre los cinco

// Encuentra en el primer 60 % y examina en el 40 % que no se miró
export const buscarPatrones = (filas, cilindro) => {
  const corte = Math.floor(filas.length * 0.6);
  const busqueda = new Map();
  const examen = new Map();
  recorrer(filas, cilindro, (clave, acierto, k, i) => sumar(i < corte ? busqueda : examen, clave, acierto, k));

  const orden = [...busqueda].filter(([, r]) => r.apuestas >= MIN_APUESTAS)
    .map(([clave, r]) => ({ clave, busqueda: medir(r) }))
    .sort((a, b) => b.busqueda.z - a.busqueda.z);
  // Una sola por familia y grupo parecido, para no repetir la misma idea cinco veces
  const finalistas = [];
  const vistos = {};
  orden.some((r) => {
    const familia = r.clave.split(':')[0];
    vistos[familia] = (vistos[familia] ?? 0) + 1;
    if (vistos[familia] <= 2) finalistas.push(r);
    return finalistas.length === FINALISTAS;
  });
  finalistas.forEach((r) => {
    r.examen = medir(examen.get(r.clave) ?? { apuestas: 0, aciertos: 0, k: r.busqueda.k });
    r.pasa = r.examen.apuestas >= 30 && r.examen.z > Z_FINAL;
  });
  return { probadas: orden.length, corte, total: filas.length, finalistas };
};

// Apuestas para detectar una ventaja con 5 % de falsa alarma y 80 % de acierto
export const apuestasNecesarias = (k, retorno) => {
  const q = k / 36;
  const p = q * (1 + retorno);
  return Math.ceil(((1.645 * Math.sqrt(q * (1 - q)) + 0.8416 * Math.sqrt(p * (1 - p))) / (p - q)) ** 2);
};

export const numerosPorRegla = (clave) => {
  const [familia, a] = clave.split(':');
  return { etapa: 18, color: 18, sigue: 18, grupo: 12, atraso: 12, salto: 9, calor: 5 }[familia] ?? Number(a);
};

// La meta se fija antes de ver tiradas nuevas y el veredicto usa justo esas apuestas:
// así, mirar todos los días no fabrica un resultado.
export const evaluarPista = (pista, filas, cilindro, primeraTirada) => {
  const r = { apuestas: 0, aciertos: 0, k: numerosPorRegla(pista.clave) };
  let tiradas = 0;
  const desde = pista.desde - primeraTirada + 1; // índice de la primera tirada nueva
  recorrer(filas, cilindro, (clave, acierto, k, i) => {
    if (clave !== pista.clave || i < desde || r.apuestas >= pista.meta) return;
    r.apuestas++;
    if (acierto) r.aciertos++;
    tiradas = i - desde + 1;
  }, new Set([pista.clave.split(':')[0]]));
  const m = medir(r);
  const estado = r.apuestas < pista.meta ? 'en-curso' : m.z > 1.645 ? 'confirmada' : 'descartada';
  return { ...m, estado, tiradas };
};

export const esDeCilindro = (clave) => clave.startsWith('zona:');

export const describir = (clave, cilindro) => {
  const [familia, a, b] = clave.split(':');
  const nombre = { R: 'rojo', N: 'negro' };
  const ordinal = ['', 'primera', 'segunda', 'tercera'];
  switch (familia) {
    case 'etapa': return 'Etapa E del patrón C-D-E';
    case 'color': return `Después de ${[...a].map((x) => nombre[x]).join(', ')}: ${nombre[b]}`;
    case 'sigue': return `Después del ${etiqueta(Number(a))}: ${nombre[b]}`;
    case 'grupo': return a[0] === 'D'
      ? `Después de la ${ordinal[a[1]]} docena: la ${ordinal[b]}`
      : `Después de la ${ordinal[a[1]]} columna: la ${ordinal[b]}`;
    case 'salto': return `Los 9 números a ${a} casillas del anterior`;
    case 'atraso': return a === '9' ? 'Docena que lleva 9 o más tiradas sin salir' : `Docena que lleva ${a} tiradas sin salir`;
    case 'calor': return `Los 5 más ${a[0] === 'C' ? 'calientes' : 'fríos'} de las últimas ${a.slice(1)}`;
    default: {
      const nums = Array.from({ length: Number(a) }, (_, j) => etiqueta(cilindro[(Number(b) + j) % cilindro.length]));
      return nums.length === 1 ? `Siempre el ${nums[0]}` : `Zona ${nums.join(' · ')}`;
    }
  }
};
