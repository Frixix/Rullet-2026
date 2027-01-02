// ─────────────────────────────────────────────
// BITÁCORA DEL DUEÑO, GUARDADA EN ESTE NAVEGADOR
// ─────────────────────────────────────────────
const CLAVE = 'ruletaBitacora';
const APP = 'ruleta-bitacora';
const plata = (v) => (Number.isFinite(v) ? v : 0);

const limpiar = (n) => {
  if (!n || typeof n.id !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(n.fecha)) return null;
  return {
    id: n.id, fecha: n.fecha, ruleta: String(n.ruleta ?? '').slice(0, 80), tiradas: Math.max(0, Math.round(plata(n.tiradas))),
    apostado: Math.max(0, plata(n.apostado)), resultado: plata(n.resultado), nota: String(n.nota ?? '').slice(0, 2000)
  };
};
const ordenar = (notas) => notas.sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id.localeCompare(a.id));

export const leerNotas = () => {
  try { return ordenar(JSON.parse(localStorage.getItem(CLAVE)).notas.map(limpiar).filter(Boolean)); } catch { return []; }
};
// Devuelve false si el navegador no dejó guardar
export const guardarNotas = (notas) => {
  try { localStorage.setItem(CLAVE, JSON.stringify({ app: APP, version: 1, notas })); return true; } catch { return false; }
};
export const crearNota = (datos, ahora = Date.now()) => limpiar({ id: `${ahora}-${Math.random().toString(36).slice(2, 7)}`, ...datos });
export const agregarNota = (notas, nota) => ordenar([...notas.filter((n) => n.id !== nota.id), nota]);

// Cuánto ha quedado y cuánto se esperaba perder por la ventaja de la casa
export const resumen = (notas, casa = 1 / 37) => {
  const apostado = notas.reduce((s, n) => s + n.apostado, 0);
  return { veces: notas.length, apostado, resultado: notas.reduce((s, n) => s + n.resultado, 0), esperado: -apostado * casa };
};

export const textoDeCopia = (notas) => JSON.stringify({ app: APP, version: 1, notas }, null, 1);
// Une una copia con lo que ya hay, sin borrar ni repetir nada
export const unirCopia = (notas, texto) => {
  const d = JSON.parse(texto);
  if (d?.app !== APP || !Array.isArray(d.notas)) throw new Error('no es una copia de la bitácora');
  const hay = new Set(notas.map((n) => n.id));
  const nuevas = d.notas.map(limpiar).filter((n) => n && !hay.has(n.id));
  return { notas: ordenar([...notas, ...nuevas]), nuevas: nuevas.length };
};
