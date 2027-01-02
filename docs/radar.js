// ─────────────────────────────────────────────
// RADAR DE RULETAS EN VIVO
// Trae cuántas veces salió cada número en los últimos 30 días y busca ruedas raras.
// Datos: LiveCasinoData.com (CC BY 4.0). La fuente da conteos, no tiradas una por una.
// ─────────────────────────────────────────────
import { CILINDRO_EUROPEO, analizarSesgo, analizarInclinacion, ventajaEsperada } from './sesgo.js';

const API = 'https://livecasinodata.com/api/v1/games';
const DIA = 86400000;
export const VENTANA = 30; // días que cubre cada lectura
const Z_REPITE = 2; // una zona inventada por la suerte pasa cerca de 2 de cada 100 veces

// Cuánto paga un número por cada peso, solo donde está comprobado
const PAGOS = { 'auto-roulette': 35, 'immersive-roulette': 35, 'lightning-roulette': 29, 'xxxtreme-lightning-roulette': 19 };
export const pagoDe = (slug) => PAGOS[slug] ?? null;

// ── ANÁLISIS ──
export const analizarRuleta = (r) => {
  const sesgo = analizarSesgo(r.conteos, CILINDRO_EUROPEO);
  const inclinacion = analizarInclinacion(r.conteos, CILINDRO_EUROPEO);
  const pOnda = Math.exp(-inclinacion.onda / 2);
  // Dos pruebas por ruleta: desorden general e inclinación
  const p = 1 - (1 - Math.min(sesgo.pGlobal, pOnda)) ** 2;
  const porOnda = pOnda < sesgo.pGlobal;
  const lider = r.conteos.indexOf(Math.max(...r.conteos));
  const zona = sesgo.estado === 'confirmado' ? sesgo.mejor.numeros
    : inclinacion.confirmada || porOnda ? inclinacion.numeros : sesgo.mejor.numeros;
  return {
    ...r, total: sesgo.total, p, porOnda, lider, zona,
    probada: sesgo.estado === 'confirmado' || (inclinacion.confirmada && inclinacion.piso > 0),
    // La inclinación sin confirmar también se estima, para saber si alcanzaría
    esperada: Math.max(ventajaEsperada(r.conteos, lider), porOnda ? inclinacion.esperada : -1)
  };
};

// Mirando muchas ruletas, alguna siempre parece rara. pGrupo es la probabilidad de que,
// con todas sanas, al menos una saliera así de rara.
export const revisarRadar = (ruletas) => {
  const lista = ruletas.map(analizarRuleta).sort((a, b) => a.p - b.p);
  return lista.map((r) => {
    const pGrupo = 1 - (1 - r.p) ** lista.length;
    return { ...r, pGrupo, estado: r.probada ? 'desviada' : pGrupo < 0.1 ? 'mira' : 'normal' };
  });
};

// ── VIGILANCIA ──
// La lectura cubre 30 días. Por eso la zona se fija hoy y se examina UNA vez, cuando
// todas las tiradas de la lectura sean posteriores a hoy.
export const crearVigilancia = (r, fecha) => ({ slug: r.slug, nombre: r.nombre, zona: r.zona, desde: fecha, resultado: null });
export const diasQueFaltan = (v, fecha) => Math.max(0, Math.ceil((v.desde + VENTANA * DIA - fecha) / DIA));

export const examinar = (v, conteos, fecha) => {
  if (v.resultado || diasQueFaltan(v, fecha)) return v;
  const total = conteos.reduce((a, b) => a + b, 0);
  const veces = v.zona.reduce((s, n) => s + conteos[n], 0);
  const q = v.zona.length / 37;
  const z = (veces - total * q) / Math.sqrt(total * q * (1 - q));
  const eq = v.zona.length / 36;
  return {
    ...v,
    resultado: {
      fecha, total, veces, normal: total * q, repite: z > Z_REPITE,
      // ¿Alcanza para ganarle a un pago de 35 a 1?
      alcanza: (veces - total * eq) / Math.sqrt(total * eq * (1 - eq)) > 1.645
    }
  };
};

// ── DATOS ──
const pedir = async (url) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
};

const PROVEEDORES = { evolution: 'Evolution', 'evolution gaming': 'Evolution', pragmatic: 'Pragmatic Play', playtech: 'Playtech' };

// Devuelve null si faltan números: una ruleta incompleta parecería desviada
export const leerRuleta = (juego) => {
  const conteos = new Array(37).fill(null);
  (juego?.segment_distribution_30d ?? []).forEach(({ result, count }) => {
    if (/^\d{1,2}$/.test(result) && Number(result) < 37 && Number.isInteger(count) && count >= 0) conteos[Number(result)] = count;
  });
  if (conteos.includes(null) || conteos.reduce((a, b) => a + b, 0) < 1000) return null;
  const proveedor = String(juego.provider ?? '');
  return { slug: String(juego.slug), nombre: String(juego.name), proveedor: PROVEEDORES[proveedor.toLowerCase()] ?? proveedor, conteos };
};

export const traerGuardadas = async () => {
  const d = await pedir('datos/radar.json');
  return { fecha: Date.parse(d.fecha), ruletas: d.ruletas };
};

export const traerUna = async (slug) => leerRuleta((await pedir(`${API}/${encodeURIComponent(slug)}`)).game);

export const traerEnVivo = async () => {
  const lista = await pedir(API);
  const slugs = lista.games.filter((g) => g.category === 'roulette').map((g) => g.slug);
  const pendientes = [...slugs];
  const ruletas = [];
  // De a 4 para no cargar la fuente gratuita
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (pendientes.length) {
      const slug = pendientes.shift();
      try {
        const r = leerRuleta((await pedir(`${API}/${encodeURIComponent(slug)}`)).game);
        if (r) ruletas.push(r);
      } catch { /* esa ruleta no respondió: se sigue con las demás */ }
    }
  }));
  if (!ruletas.length) throw new Error('sin ruletas');
  return { fecha: Date.now(), ruletas, faltaron: slugs.length - ruletas.length };
};
