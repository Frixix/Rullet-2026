// ─────────────────────────────────────────────
// PANTALLA DE LA BITÁCORA Y DE LA CLASIFICACIÓN DE RULETAS
// ─────────────────────────────────────────────
import { leerNotas, guardarNotas, crearNota, agregarNota, resumen, textoDeCopia, unirCopia } from './almacen-bitacora.js';

const $ = (id) => document.getElementById(id);
const miles = (n) => Math.round(n).toLocaleString('es-CO');
const plata = (n) => `${n < 0 ? '−\u2060' : ''}$${miles(Math.abs(n))}`;
const conSigno = (n) => (n > 0 ? `+${plata(n)}` : plata(n));
const dia = (f) => new Date(`${f}T12:00:00`).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });
const hoy = () => new Date().toLocaleDateString('sv-SE');
const nodo = (tipo, texto, clase) => {
  const n = document.createElement(tipo);
  n.textContent = texto;
  if (clase) n.className = clase;
  return n;
};
// "1.500.000", "-20 000" o "$ 5,000" → número entero
const aNumero = (t) => {
  const limpio = String(t).trim().replace(/[−–]/g, '-');
  if (!limpio) return 0;
  const cifras = limpio.replace(/[^\d]/g, '');
  return cifras ? Number(cifras) * (limpio.includes('-') ? -1 : 1) : NaN;
};

export const iniciarBitacora = ({ nombreMesa, estadoMesa }) => {
  let notas = leerNotas();
  const avisar = (t) => { $('bitacoraAviso').textContent = t; };

  const tarjeta = (n) => {
    const li = document.createElement('li');
    li.append(nodo('strong', `${dia(n.fecha)}${n.ruleta ? ` · ${n.ruleta}` : ''}`));
    const datos = [n.tiradas && `${miles(n.tiradas)} tiradas`, n.apostado && `apostaste ${plata(n.apostado)}`, (n.apostado || n.resultado) && `quedaste en ${conSigno(n.resultado)}`].filter(Boolean);
    if (datos.length) li.append(nodo('p', datos.join(' · ')));
    if (n.nota) li.append(nodo('p', n.nota, 'bitacora__nota'));
    const borrar = nodo('button', 'Borrar', 'btn ghost');
    borrar.type = 'button';
    borrar.setAttribute('aria-label', `Borrar la nota del ${dia(n.fecha)}`);
    borrar.addEventListener('click', () => {
      if (!window.confirm('¿Borrar esta nota? No se puede recuperar.')) return;
      const quedan = notas.filter((x) => x.id !== n.id);
      if (!guardarNotas(quedan)) { avisar('No se pudo borrar: el navegador no deja guardar.'); return; }
      notas = quedan;
      avisar('Nota borrada.');
      dibujar();
    });
    li.append(borrar);
    return li;
  };

  const dibujar = () => {
    const r = resumen(notas);
    $('bitacoraResumen').textContent = !notas.length ? 'Todavía no has escrito nada.'
      : r.apostado ? `En ${miles(r.veces)} ${r.veces === 1 ? 'nota' : 'notas'} apostaste ${plata(r.apostado)} y quedaste en ${conSigno(r.resultado)}. Por la ventaja de la casa (2,7 %), lo esperado era ${plata(r.esperado)}.`
        : `${miles(r.veces)} ${r.veces === 1 ? 'nota' : 'notas'}.`;
    $('bitacoraMia').replaceChildren(...notas.map(tarjeta));
    $('bitacoraCopiar').disabled = $('bitacoraDescargar').disabled = !notas.length;
  };

  const limpiarFormulario = () => {
    $('bitacoraForm').reset();
    $('bitacoraFecha').value = hoy();
    $('bitacoraRuleta').value = nombreMesa();
  };

  $('bitacoraForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const [tiradas, apostado, monto] = ['bitacoraTiradas', 'bitacoraApostado', 'bitacoraResultado'].map((id) => aNumero($(id).value));
    const nota = $('bitacoraNota').value.trim();
    if ([tiradas, apostado, monto].some(Number.isNaN)) { avisar('Escribe solo números en tiradas, apostado y ganancia.'); return; }
    if (!nota && !tiradas && !apostado && !monto) { avisar('Escribe una nota o algún dato antes de guardar.'); return; }
    const resultado = $('bitacoraSigno').value === 'perdi' ? -Math.abs(monto) : Math.abs(monto);
    const nueva = crearNota({ fecha: $('bitacoraFecha').value || hoy(), ruleta: $('bitacoraRuleta').value.trim(), tiradas, apostado, resultado, nota });
    if (!nueva) { avisar('Revisa la fecha.'); return; }
    const todas = agregarNota(notas, nueva);
    if (!guardarNotas(todas)) { avisar('No se pudo guardar: el navegador no deja. Copia tu texto antes de salir.'); return; }
    notas = todas;
    limpiarFormulario();
    avisar('Guardado en este navegador.');
    dibujar();
  });

  $('bitacoraCopiar').addEventListener('click', async () => {
    const m = estadoMesa();
    const texto = [
      'Bitácora de la ruleta, para Claude',
      `Mesa ${nombreMesa()}: ${miles(m.total)} tiradas. ¿Descalibrada? ${m.veredicto}. ${m.primera ? `${m.primera.nivel === 'senal' ? 'Señal' : 'Indicio'} en ${m.primera.nombre} (${miles(m.primera.veces)} veces, normal ${miles(m.primera.normal)}).` : 'Sin señales.'}`,
      $('bitacoraResumen').textContent, '',
      ...notas.map((n) => `${n.fecha} | ${n.ruleta || 'sin ruleta'} | tiradas ${n.tiradas} | apostado ${n.apostado} | resultado ${n.resultado} | ${n.nota.replace(/\s+/g, ' ')}`)
    ].join('\n');
    try { await navigator.clipboard.writeText(texto); avisar('Copiado. Pégalo en el chat con Claude.'); }
    catch { avisar('El navegador no dejó copiar. Usa Descargar copia.'); }
  });

  $('bitacoraDescargar').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([textoDeCopia(notas)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `bitacora-ruleta-${hoy()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  $('bitacoraCargar').addEventListener('change', async (e) => {
    const archivo = e.target.files[0];
    e.target.value = '';
    if (!archivo) return;
    try {
      const r = unirCopia(notas, await archivo.text());
      if (!guardarNotas(r.notas)) throw new Error('lleno');
      notas = r.notas;
      avisar(r.nuevas ? `Notas agregadas: ${r.nuevas}.` : 'Esa copia no tenía notas nuevas.');
      dibujar();
    } catch { avisar('No se pudo cargar: ese archivo no es una copia de la bitácora.'); }
  });

  fetch('datos/bitacora.json').then((r) => (r.ok ? r.json() : Promise.reject(new Error('sin bitácora')))).then(({ entradas }) => {
    $('bitacoraClaude').replaceChildren(...entradas.map((x) => {
      const li = document.createElement('li');
      li.append(nodo('span', dia(x.fecha), 'bitacora__fecha'), nodo('strong', x.titulo), nodo('p', x.texto));
      return li;
    }));
  }).catch(() => $('bitacoraClaude').replaceChildren(nodo('li', 'No se pudo leer. Revisa tu conexión y recarga.')));

  limpiarFormulario();
  dibujar();
};

export const iniciarClasificacion = async () => {
  const fila = (r, i) => {
    const tr = document.createElement('tr');
    const th = nodo('th', `${i + 1}. ${r.nombre}`);
    th.scope = 'row';
    const posible = r.desviada < 0.001 ? '< 0,1 %' : `${(r.desviada * 100).toLocaleString('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;
    tr.append(th, nodo('td', miles(r.tiradas)), nodo('td', posible));
    return tr;
  };
  try {
    const r = await fetch('datos/clasificacion.json');
    if (!r.ok) throw new Error('sin datos');
    const { fecha, ruletas } = await r.json();
    const altas = ruletas.filter((x) => x.desviada >= 0.5).length;
    $('clasificacionTitulo').textContent = altas ? `${altas} de ${ruletas.length} parecen desviadas` : `${ruletas.length} ruletas revisadas, ninguna desviada`;
    $('clasificacionTexto').textContent = `Son ${miles(ruletas.reduce((s, x) => s + x.tiradas, 0))} tiradas. Arriba van las que más vale la pena seguir. Todas empiezan en 2 %: las tiradas suben o bajan ese número, y solo por encima de 50 % habría algo serio. Revisado el ${dia(fecha)}.`;
    $('clasificacionLista').replaceChildren(...ruletas.slice(0, 8).map(fila));
    $('clasificacionResto').replaceChildren(...ruletas.slice(8).map((x, i) => fila(x, i + 8)));
    $('clasificacionRestoTitulo').textContent = `Ver las otras ${ruletas.length - 8}`;
  } catch { $('clasificacionTitulo').textContent = 'No se pudo leer la clasificación'; }
};
