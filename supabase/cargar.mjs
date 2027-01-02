// Sube tiradas a Supabase. Repetir la carga no duplica.
// Uso: node supabase/cargar.mjs auto-roulette <carpeta con AAAA-MM-DD.json> [--probar]
// Necesita SUPABASE_URL y SUPABASE_SECRET_KEY en el entorno. La llave secreta nunca va en el código ni en docs/.
import fs from 'node:fs';
import path from 'node:path';

const LOTE = 5000;
const hora = (n) => String(n).padStart(6, '0').replace(/(..)(..)(..)/, '$1:$2:$3');

// Archivos de días: { day, rows: [[hhmmss, numero, estado], …] }. Solo entra el estado 0 (correcto).
export const leerCarpeta = (carpeta) => fs.readdirSync(carpeta).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort()
  .flatMap((f) => {
    const { rows } = JSON.parse(fs.readFileSync(path.join(carpeta, f), 'utf8'));
    return rows.map(([h, numero, estado], i) => ({ sesion: Number(f.slice(0, 10).replaceAll('-', '')), dia: f.slice(0, 10), orden: i + 1, hora: hora(h), numero, estado }))
      .filter((t) => t.estado === 0 && Number.isInteger(t.numero) && t.numero >= 0 && t.numero <= 37)
      .map(({ estado, ...t }) => t);
  });

const principal = async () => {
  const [clave, carpeta, modo] = process.argv.slice(2);
  if (!clave || !carpeta) throw new Error('Uso: node supabase/cargar.mjs <clave de la ruleta> <carpeta> [--probar]');
  const tiradas = leerCarpeta(carpeta);
  console.log(`${tiradas.length} tiradas, del ${tiradas[0]?.dia} al ${tiradas.at(-1)?.dia}`);
  if (modo === '--probar') return;

  const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: llave } = process.env;
  if (!url || !llave) throw new Error('Faltan SUPABASE_URL o SUPABASE_SECRET_KEY');
  const pedir = async (ruta, opciones = {}) => {
    const r = await fetch(`${url}/rest/v1/${ruta}`, { ...opciones, headers: { apikey: llave, 'Content-Type': 'application/json', ...opciones.headers } });
    if (!r.ok) throw new Error(`HTTP ${r.status}: ${await r.text()}`);
    return r;
  };
  const [ruleta] = await (await pedir(`ruletas?clave=eq.${encodeURIComponent(clave)}&select=id`)).json();
  if (!ruleta) throw new Error(`No existe la ruleta "${clave}"`);
  for (let i = 0; i < tiradas.length; i += LOTE) {
    await pedir('tiradas?on_conflict=ruleta_id,sesion,orden', {
      method: 'POST',
      headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
      body: JSON.stringify(tiradas.slice(i, i + LOTE).map((t) => ({ ruleta_id: ruleta.id, ...t })))
    });
    console.log(`${Math.min(i + LOTE, tiradas.length)} de ${tiradas.length}`);
  }
};
if (import.meta.main ?? process.argv[1]?.endsWith('cargar.mjs')) principal().catch((e) => { console.error(e.message); process.exit(1); });
