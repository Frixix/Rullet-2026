// ─────────────────────────────────────────────
// PANTALLA DEL ASISTENTE
// Con la mesa anotada a mano, o con los conteos de 30 días de una ruleta en vivo.
// ─────────────────────────────────────────────
import { COL } from './registro.js';
import { CILINDRO_EUROPEO, contarNumeros } from './sesgo.js';
import { juzgar } from './veredicto.js';
import { opciones } from './asistente.js';
import { traerGuardadas, traerUna, pagoDe } from './radar.js';

const $ = (id) => document.getElementById(id);
const miles = (n) => n.toLocaleString('es-CO');
const pct = (v, signo = false) => `${signo && v > 0 ? '+' : ''}${(v * 100).toLocaleString('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;
const CADA = 5 * 60000; // la fuente gratuita se consulta cada 5 minutos, solo con la página a la vista
const clave = (mesa) => `ruletaAsistente:${mesa}`;
const INICIAL = { pago: 35, laPartage: false, fuente: '' };

export const iniciarAsistente = ({ predictor, cilindro, mesa }) => {
  let ajustes = { ...INICIAL };
  let deMesa = null;
  let vivo = null; // { slug, nombre, conteos, hora }
  let fallo = false;

  const leer = () => {
    deMesa = mesa();
    vivo = null;
    fallo = false;
    try { ajustes = { ...INICIAL, ...JSON.parse(localStorage.getItem(clave(deMesa))) }; } catch { ajustes = { ...INICIAL }; }
  };
  const guardar = () => { try { localStorage.setItem(clave(deMesa), JSON.stringify(ajustes)); } catch { /* sin almacenamiento */ } };

  const actualizar = async () => {
    const slug = ajustes.fuente;
    if (!slug) return;
    try {
      const r = await traerUna(slug);
      if (!r) throw new Error('incompleta');
      if (ajustes.fuente === slug) { vivo = { ...r, hora: new Date() }; fallo = false; }
    } catch { if (ajustes.fuente === slug) fallo = true; }
    dibujar();
  };

  const fila = (o, mejor) => {
    const tr = document.createElement('tr');
    if (o === mejor) tr.className = 'elegida';
    const th = document.createElement('th');
    th.scope = 'row';
    th.textContent = o.nombre;
    tr.append(th, ...[pct(o.prob), pct(o.retorno, true)].map((t) => { const td = document.createElement('td'); td.textContent = t; return td; }));
    return tr;
  };

  const dibujar = () => {
    if (deMesa !== mesa()) { leer(); actualizar(); }
    const enVivo = Boolean(ajustes.fuente);
    const cil = enVivo ? CILINDRO_EUROPEO : cilindro();
    const conteos = enVivo ? vivo?.conteos ?? null : contarNumeros(predictor.registro.map((f) => f[COL.numero]), predictor.casillas);
    $('asistenteFuente').value = ajustes.fuente;
    $('asistentePago').value = String(ajustes.pago);
    $('asistentePartage').checked = ajustes.laPartage;

    if (!conteos) {
      $('asistenteTitulo').textContent = fallo ? 'No se pudo leer la ruleta en vivo' : 'Leyendo la ruleta en vivo…';
      $('asistenteTexto').textContent = fallo ? 'Revisa tu conexión. Se vuelve a intentar en 5 minutos.' : '';
      $('asistenteLista').replaceChildren();
      $('asistenteDatos').textContent = '';
      $('asistenteCorto').textContent = '';
      return;
    }
    const total = conteos.reduce((a, b) => a + b, 0);
    const { lista, sencilla } = opciones(conteos, cil, ajustes);
    const hayVentaja = lista[0].retorno > 0;
    // Con ventaja, la zona antes que un solo número: gana más seguido con casi el mismo retorno
    const zona = lista.find((o) => o.id === 'zona');
    const mejor = !hayVentaja ? sencilla : lista[0].id === 'numero' && zona.retorno > 0 ? zona : lista[0];
    const probada = hayVentaja && juzgar({ conteos, cilindro: cil }).vencible.valor === 'si';

    $('asistenteTitulo').textContent = `${mejor.nombre}: ${pct(mejor.prob)}`;
    $('asistenteTexto').textContent = probada
      ? `La ruleta sale desviada y esta apuesta dejaría ${pct(mejor.retorno, true)} en promedio. Compruébala con tiradas nuevas: puede fallar y nunca asegura ganar.`
      : hayVentaja
        ? 'Parece tener ventaja, pero falta confirmarla. A cerca de 7 de cada 100 ruletas sanas les pasa. Sigue anotando sin apostar.'
        : `${total < 1000 ? 'Todavía todas las apuestas de este tipo son casi iguales' : 'En esta ruleta ninguna apuesta tiene ventaja'}. Esta es la menos mala: pierde ${pct(-mejor.retorno)} de lo apostado, en promedio.`;
    $('asistenteDatos').textContent = enVivo
      ? `${vivo.nombre}: ${miles(total)} tiradas de los últimos 30 días. Leído a las ${vivo.hora.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' })}${fallo ? ' (la última lectura falló)' : ''} · Datos: LiveCasinoData.com (CC BY 4.0).`
      : `${miles(total)} ${total === 1 ? 'tirada' : 'tiradas'} en esta mesa. Se actualiza con cada número que anotes.`;
    $('asistenteLista').replaceChildren(...lista.map((o) => fila(o, mejor)));
    $('asistenteCorto').textContent = `Mejor posibilidad: ${mejor.nombre}, ${pct(mejor.prob)}${probada ? '' : ' (sin ventaja probada)'}`;
  };

  const cambiar = (cambios) => { ajustes = { ...ajustes, ...cambios }; guardar(); dibujar(); };
  $('asistentePago').addEventListener('change', (e) => cambiar({ pago: Number(e.target.value) }));
  $('asistentePartage').addEventListener('change', (e) => cambiar({ laPartage: e.target.checked }));
  $('asistenteFuente').addEventListener('change', (e) => {
    vivo = null;
    fallo = false;
    cambiar({ fuente: e.target.value, ...(e.target.value ? { pago: pagoDe(e.target.value) ?? 35, laPartage: false } : {}) });
    actualizar();
  });
  setInterval(() => { if (!document.hidden) actualizar(); }, CADA);

  traerGuardadas().then(({ ruletas }) => {
    $('asistenteFuente').append(...[...ruletas].sort((a, b) => a.nombre.localeCompare(b.nombre)).map((r) => new Option(`${r.nombre} (en vivo)`, r.slug)));
    dibujar();
  }).catch(() => { /* sin la lista, queda la mesa propia */ });

  return dibujar;
};
