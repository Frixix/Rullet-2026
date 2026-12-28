// ─────────────────────────────────────────────
// DATOS DEL RADAR GUARDADOS EN ESTE NAVEGADOR
// Una lectura por día. Todo el guardado pasa por aquí, para poder cambiar
// localStorage por una base de datos sin tocar el resto de la app.
// ─────────────────────────────────────────────
const CLAVE = 'ruletaRadar';
const VERSION = 1;
const MAX_DIAS = 400; // unos 4 KB por día: cabe de sobra en el navegador

const diaDe = (f) => new Date(f).toLocaleDateString('sv-SE'); // AAAA-MM-DD, hora local
const esFecha = (f) => Number.isFinite(f) && f > 0 && f < 4e12;
const esConteo = (c) => Array.isArray(c) && c.length === 37 && c.every((n) => Number.isInteger(n) && n >= 0);
const esZona = (z) => Array.isArray(z) && z.length > 0 && z.every((n) => Number.isInteger(n) && n >= 0 && n < 37);

const limpiarLectura = (l) => {
  if (!esFecha(l?.fecha) || !Array.isArray(l.ruletas)) return null;
  const ruletas = l.ruletas.filter((r) => r && typeof r.slug === 'string' && esConteo(r.conteos) && r.conteos.some(Boolean))
    .map((r) => ({ slug: r.slug, nombre: String(r.nombre ?? r.slug), proveedor: String(r.proveedor ?? ''), conteos: r.conteos }));
  return ruletas.length ? { fecha: l.fecha, ruletas } : null;
};

const limpiarVigilada = (v) => {
  if (!v || typeof v.slug !== 'string' || !esZona(v.zona) || !esFecha(v.desde)) return null;
  const r = v.resultado;
  const bueno = r && ['fecha', 'total', 'veces', 'normal'].every((k) => Number.isFinite(r[k]));
  return { slug: v.slug, nombre: String(v.nombre ?? v.slug), zona: v.zona, desde: v.desde, resultado: bueno ? r : null };
};

const limpiar = (d) => ({
  version: VERSION,
  lecturas: (Array.isArray(d?.lecturas) ? d.lecturas : []).map(limpiarLectura).filter(Boolean).sort((a, b) => a.fecha - b.fecha),
  vigiladas: (Array.isArray(d?.vigiladas) ? d.vigiladas : []).map(limpiarVigilada).filter(Boolean)
});

export const leerRadar = () => {
  try { return limpiar(JSON.parse(localStorage.getItem(CLAVE))); } catch { return limpiar(null); }
};

// Devuelve false si el navegador no dejó guardar
export const guardarRadar = (datos) => {
  try { localStorage.setItem(CLAVE, JSON.stringify(datos)); return true; } catch { return false; }
};

// La última lectura de cada día reemplaza a la anterior de ese mismo día
export const agregarLectura = (datos, { fecha, ruletas }) => {
  datos.lecturas = [...datos.lecturas.filter((l) => diaDe(l.fecha) !== diaDe(fecha)), { fecha, ruletas }]
    .sort((a, b) => a.fecha - b.fecha).slice(-MAX_DIAS);
};

export const textoDeCopia = (datos) => JSON.stringify({ app: 'ruleta-radar', ...datos });

// Une una copia con lo que ya hay, sin borrar ni repetir nada
export const unirCopia = (datos, texto) => {
  const crudo = JSON.parse(texto);
  if (crudo?.app !== 'ruleta-radar' || crudo.version !== VERSION) throw new Error('no es una copia del radar');
  const copia = limpiar(crudo);
  const dias = new Set(datos.lecturas.map((l) => diaDe(l.fecha)));
  const nuevas = copia.lecturas.filter((l) => !dias.has(diaDe(l.fecha)));
  nuevas.forEach((l) => agregarLectura(datos, l));
  copia.vigiladas.forEach((v) => {
    const i = datos.vigiladas.findIndex((x) => x.slug === v.slug && x.desde === v.desde);
    if (i < 0) datos.vigiladas.push(v);
    else if (!datos.vigiladas[i].resultado && v.resultado) datos.vigiladas[i] = v;
  });
  return nuevas.length;
};
