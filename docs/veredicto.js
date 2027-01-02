// ─────────────────────────────────────────────
// VEREDICTO DE LA RULETA
// Responde dos preguntas distintas con las tiradas anotadas:
//   1. ¿Está descalibrada?  (no es pareja)
//   2. ¿Se puede vencer?    (la desviación supera lo que paga el casino)
// ─────────────────────────────────────────────
import { MIN_TIRADAS, analizarSesgo, analizarInclinacion } from './sesgo.js';
import { etiqueta } from './registro.js';

// Con estas tiradas, una ruleta inclinada 10 % o más ya se habría detectado casi siempre
export const TIRADAS_PARA_NO = 6000;
const EVIDENCIA_SI = 100; // como mucho 1 falsa alarma por cada 100 ruletas sanas
const EVIDENCIA_QUIZA = 20;
// Aviso temprano de inclinación. Con él, 8 de cada 100 ruletas sanas dicen "Quizá" alguna
// vez (antes 6), pero una inclinada 6 % avisa a las 4.900 tiradas y no a las 6.400.
const ONDA_QUIZA = 12;

// ── PRUEBA SECUENCIAL ──
// Compara la ruleta pareja con muchas ruletas desviadas posibles (inclinadas o con una
// zona cargada). Se puede mirar en cada tirada sin inflar las falsas alarmas.
// Idea: Lindon y Malek, "Anytime-Valid Inference for Multinomial Count Data" (2022).
const INCLINACIONES = [0.05, 0.1, 0.15, 0.2, 0.3];
const ZONAS = [1, 3, 5];
const CARGAS = [0.15, 0.3];
const tablas = new Map();

export const alternativas = (casillas) => {
  if (tablas.has(casillas)) return tablas.get(casillas);
  const ondas = [], zonas = [];
  for (let f = 0; f < casillas; f++) {
    INCLINACIONES.forEach((a) => ondas.push(Array.from({ length: casillas },
      (_, i) => Math.log(1 + a * Math.cos((2 * Math.PI * (i - f)) / casillas)))));
    ZONAS.forEach((k) => CARGAS.forEach((b) => zonas.push(Array.from({ length: casillas },
      (_, i) => Math.log(((i - f + casillas) % casillas < k ? 1 + b : 1) / (1 + (k * b) / casillas))))));
  }
  const t = { ondas, zonas };
  tablas.set(casillas, t);
  return t;
};

// Qué tan bien explica los datos cada ruleta desviada posible, frente a una sana
// La pantalla la pide varias veces por tirada con los mismos conteos: se guarda la última
let ultima = { clave: '', valor: null };
export const explicaciones = (conteos, cilindro) => {
  const clave = conteos.join();
  if (ultima.clave !== clave) ultima = { clave, valor: explicar(conteos, cilindro) };
  return ultima.valor;
};
const explicar = (conteos, cilindro) => {
  const { ondas, zonas } = alternativas(cilindro.length);
  const enOrden = cilindro.map((n) => conteos[n]);
  const medir = (grupo) => grupo.map((g) => g.reduce((s, l, i) => s + l * enOrden[i], 0) - Math.log(2 * grupo.length));
  const logs = [...medir(ondas), ...medir(zonas)];
  return { logs, formas: [...ondas, ...zonas], maximo: Math.max(0, ...logs) };
};

// Cuántas veces mejor explica los datos una ruleta desviada que una sana
export const evidencia = (conteos, cilindro) => {
  const { logs: todos, maximo } = explicaciones(conteos, cilindro);
  return Math.exp(Math.min(700, maximo)) * todos.reduce((s, l) => s + Math.exp(l - maximo), 0);
};

const lista = (numeros) => numeros.map(etiqueta).join(' · ');
const miles = (n) => n.toLocaleString('es-CO');

// Cada respuesta: { valor: 'si' | 'quiza' | 'no' | 'falta', titulo, texto }
export const juzgar = ({ conteos, cilindro, cambio = false, avisos = [],
  sesgo = analizarSesgo(conteos, cilindro), inclinacion = analizarInclinacion(conteos, cilindro) }) => {
  const total = conteos.reduce((a, b) => a + b, 0);
  const progreso = Math.min(1, total / TIRADAS_PARA_NO);
  const armar = (descalibrada, vencible) => ({ total, progreso, descalibrada, vencible });
  const r = (valor, titulo, texto) => ({ valor, titulo, texto });

  if (cambio) {
    return armar(r('falta', 'No se sabe', 'La ruleta parece otra desde hace poco. Empieza una mesa nueva.'),
      r('falta', 'No se sabe', 'Lo medido antes ya no sirve para esta ruleta.'));
  }
  if (avisos.length) {
    return armar(r('falta', 'Revisa los datos', avisos[0]),
      r('falta', 'No se sabe', 'Con datos dudosos no se puede dar una respuesta.'));
  }

  const zona = sesgo.estado === 'confirmado';
  const e = total ? evidencia(conteos, cilindro) : 0;
  const ventaja = zona || (inclinacion.confirmada && inclinacion.piso > 0);

  if (zona || inclinacion.confirmada || e >= EVIDENCIA_SI) {
    const donde = zona ? `Carga hacia ${lista(sesgo.mejor.numeros)}.`
      : inclinacion.confirmada ? `Está inclinada hacia ${lista(inclinacion.numeros)}.`
        : `No sale pareja. Lo más cargado es ${lista(sesgo.mejor.numeros)}.`;
    return armar(
      r('si', 'Sí', `${donde} Cerca de 1 de cada 100 ruletas sanas también da esta señal.`),
      ventaja
        ? r('si', 'Posiblemente sí', 'La desviación supera lo que paga el casino a 35 a 1. Compruébala con tiradas nuevas antes de creerle: nunca asegura ganar.')
        : r('quiza', 'No está probado', 'Está desviada, pero todavía no se demuestra que alcance para ganarle a la casa.')
    );
  }
  const ladeada = total >= MIN_TIRADAS && inclinacion.onda > ONDA_QUIZA;
  if (ladeada || sesgo.estado === 'sospecha' || e >= EVIDENCIA_QUIZA) {
    const hacia = ladeada ? inclinacion.numeros : sesgo.mejor.numeros;
    return armar(r('quiza', 'Quizá', `Va más cargada hacia ${lista(hacia)}. Puede ser suerte: le pasa a cerca de 8 de cada 100 ruletas sanas. Sigue anotando.`),
      r('quiza', 'No está probado', 'No apuestes por esta señal: falta confirmarla.'));
  }
  if (total < MIN_TIRADAS) {
    return armar(r('falta', 'Aún no se sabe', `Llevas ${miles(total)} tiradas. La primera respuesta llega a las ${miles(MIN_TIRADAS)}.`),
      r('falta', 'Aún no se sabe', 'Mientras tanto, cuenta con que gana la casa.'));
  }
  if (total < TIRADAS_PARA_NO) {
    return armar(r('no', 'Por ahora no', `No se ve nada raro. Con ${miles(TIRADAS_PARA_NO)} tiradas se descarta una inclinación de 10 % o más.`),
      r('no', 'Por ahora no', 'Nada de lo medido le gana a la casa.'));
  }
  return armar(
    r('no', 'No se detecta', 'Una inclinación de 10 % o más casi seguro ya se habría visto. Una desviación pequeña o de un solo número puede necesitar más tiradas.'),
    r('no', 'No', 'No hay ninguna ventaja demostrada en esta ruleta.'));
};
