// ─────────────────────────────────────────────
// PANTALLA DEL RADAR Y DEL MODO SUEÑO
// ─────────────────────────────────────────────
import { revisarRadar, crearVigilancia, diasQueFaltan, examinar, traerGuardadas, traerEnVivo, pagoDe } from './radar.js';
import { leerRadar, guardarRadar, agregarLectura, textoDeCopia, unirCopia } from './almacen-radar.js';
import { EUROPEA, tipico, probPerder, mejorParte } from './sueno.js';

const $ = (id) => document.getElementById(id);
const num = (v, d = 0) => v.toLocaleString('es-CO', { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (v, d = 1) => `${num(v * 100, d)} %`;
const signo = (v) => (Math.abs(v) < 0.0005 ? pct(0) : (v > 0 ? '+' : '') + pct(v));
const TOPE = 1e9; // más arriba el número deja de significar algo
const pesos = (v) => (v > TOPE ? 'Más de $1.000 millones' : `$${num(v)}`);
const dia = (f) => new Date(f).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });
const crear = (tag, texto, clase) => {
  const e = document.createElement(tag);
  if (texto !== undefined) e.textContent = texto;
  if (clase) e.className = clase;
  return e;
};

const ESTADOS = { desviada: 'Desviada', mira: 'En la mira', normal: 'Normal' };
const probTexto = (p) => (p < 0.001 ? 'menos de 1 de cada 1.000' : p < 0.1 ? `${num(p * 100, 1)} de cada 100` : `${num(p * 100)} de cada 100`);

export const iniciarRadar = ({ avisar }) => {
  const datos = leerRadar();
  let incluida = null; // lectura que trae la app, mientras no haya una propia más nueva
  const actual = () => {
    const mia = datos.lecturas.at(-1);
    return incluida && (!mia || mia.fecha < incluida.fecha) ? incluida : mia;
  };
  const guardar = () => {
    const ok = guardarRadar(datos);
    if (!ok) $('radarAviso').textContent = 'Este navegador no dejó guardar los datos. Descarga una copia para no perderlos.';
    return ok;
  };

  const tarjeta = (r) => {
    const li = crear('li', undefined, r.estado);
    const cabeza = crear('div', undefined, 'pista__cabeza');
    cabeza.append(crear('h4', r.nombre), crear('strong', ESTADOS[r.estado]));
    const pago = pagoDe(r.slug);
    li.append(
      cabeza,
      crear('p', `${r.proveedor} · ${num(r.total)} tiradas`),
      crear('p', `Más salió el ${r.lider}: ${num(r.conteos[r.lider])} veces; lo normal son ${num(r.total / 37)}.`),
      crear('p', `Una ruleta sana sale así o más rara ${probTexto(r.p)} veces.`)
    );
    if (r.estado !== 'normal') li.append(crear('p', `Carga hacia ${r.zona.join(' · ')}.`));
    const paga = pago === 35 ? '' : pago ? ` Ojo: aquí un número paga ${pago} a 1, salvo multiplicador.` : ' Ojo: confirma cuánto paga un número en esta mesa.';
    li.append(crear('p', `Ventaja esperada, si pagara 35 a 1: ${signo(r.esperada)}.${paga}`));
    if (r.estado !== 'normal') {
      const ya = datos.vigiladas.some((v) => v.slug === r.slug && !v.resultado);
      const b = crear('button', ya ? 'Vigilando' : 'Vigilar 30 días', 'btn ghost');
      b.type = 'button';
      b.disabled = ya;
      b.addEventListener('click', () => {
        datos.vigiladas.push(crearVigilancia(r, Date.now()));
        guardar();
        dibujar();
        avisar(`${r.nombre} quedó en vigilancia. Vuelve en 30 días y revisa el radar.`, 'success');
      });
      li.append(b);
    }
    return li;
  };

  const dibujarVigiladas = () => {
    $('vigiladasBloque').hidden = !datos.vigiladas.length;
    $('vigiladas').replaceChildren(...datos.vigiladas.map((v) => {
      const r = v.resultado;
      const faltan = diasQueFaltan(v, Date.now());
      const li = crear('li', undefined, r?.repite ? 'confirmada' : '');
      const cabeza = crear('div', undefined, 'pista__cabeza');
      cabeza.append(crear('h4', v.nombre), crear('strong', r ? (r.repite ? 'Se repitió' : 'Era suerte') : faltan ? `Faltan ${faltan} días` : 'Lista'));
      li.append(cabeza, crear('p', `Zona ${v.zona.join(' · ')}`));
      li.append(crear('p', r
        ? `Salió ${num(r.veces)} veces; lo normal eran ${num(r.normal)}. ` + (r.repite
          ? (r.alcanza ? 'Alcanzaría para ganarle a un pago de 35 a 1. Vigílala otra vez antes de creerle.' : 'La desviación parece real, pero no alcanza para ganarle a la casa.')
          : 'No le ganó al azar con tiradas nuevas.')
        : faltan ? 'Solo cuentan las tiradas nuevas, así que hay que esperar a que se llenen 30 días.' : 'Toca "Actualizar en vivo" para ver el resultado.'));
      const b = crear('button', 'Quitar', 'btn ghost');
      b.type = 'button';
      b.setAttribute('aria-label', `Quitar ${v.nombre} de vigilancia`);
      b.addEventListener('click', () => {
        datos.vigiladas = datos.vigiladas.filter((x) => x !== v);
        guardar();
        dibujar();
      });
      li.append(b);
      return li;
    }));
  };

  const dibujar = () => {
    dibujarVigiladas();
    const n = datos.lecturas.length;
    $('radarGuardado').textContent = n
      ? `${n === 1 ? '1 lectura guardada' : `${num(n)} lecturas guardadas`} en este navegador, desde el ${dia(datos.lecturas[0].fecha)}. Se guarda una por día.`
      : 'Aún no hay lecturas tuyas. La primera se guarda al tocar "Actualizar en vivo".';
    $('radarCopia').disabled = !n && !datos.vigiladas.length;
    const lectura = actual();
    if (!lectura) return;
    const { ruletas, fecha } = lectura;
    const lista = revisarRadar(ruletas);
    const total = lista.reduce((s, r) => s + r.total, 0);
    const desviadas = lista.filter((r) => r.estado === 'desviada').length;
    const mira = lista.filter((r) => r.estado === 'mira').length;
    $('radarTitulo').textContent = desviadas
      ? `${desviadas} de ${lista.length} se ${desviadas === 1 ? 've desviada' : 'ven desviadas'}`
      : mira ? `Ninguna desviada, ${mira} en la mira` : `Las ${lista.length} se ven normales`;
    $('radarTexto').textContent = `${num(total)} tiradas de 30 días, leídas el ${dia(fecha)}. ` + (lista[0].estado === 'normal'
      ? `Entre ${lista.length} ruletas sanas, alguna sale tan rara como la primera ${probTexto(lista[0].pGrupo)} veces.`
      : `Entre ${lista.length} ruletas sanas, alguna sale así de rara ${probTexto(lista[0].pGrupo)} veces. Por eso hay que comprobarla con tiradas nuevas.`);
    $('radarLista').replaceChildren(...lista.slice(0, 3).map(tarjeta));
    $('radarResto').replaceChildren(...lista.slice(3).map(tarjeta));
    $('radarRestoBloque').hidden = lista.length <= 3;
    $('radarRestoTitulo').textContent = `Ver las otras ${lista.length - 3}`;
  };

  // Guarda la lectura del día y examina las vigiladas que ya cumplieron 30 días
  const usar = (lectura) => {
    agregarLectura(datos, lectura);
    datos.vigiladas = datos.vigiladas.map((v) => {
      const r = lectura.ruletas.find((x) => x.slug === v.slug);
      return r ? examinar(v, r.conteos, lectura.fecha) : v;
    });
    const ok = guardar();
    dibujar();
    return ok;
  };

  $('radarBtn').addEventListener('click', async () => {
    const b = $('radarBtn');
    b.disabled = true;
    b.textContent = 'Leyendo…';
    try {
      const lectura = await traerEnVivo();
      if (usar(lectura)) $('radarAviso').textContent = lectura.faltaron ? `${lectura.faltaron === 1 ? '1 ruleta no respondió' : `${lectura.faltaron} ruletas no respondieron`}. Las demás están al día.` : 'Radar actualizado y guardado.';
    } catch {
      $('radarAviso').textContent = 'No se pudo leer la fuente ahora. Se muestran los últimos datos guardados; prueba más tarde.';
    } finally {
      b.disabled = false;
      b.textContent = 'Actualizar en vivo';
    }
  });

  $('radarCopia').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([textoDeCopia(datos)], { type: 'application/json' }));
    const a = crear('a');
    a.href = url;
    a.download = `radar-ruletas-${new Date().toLocaleDateString('sv-SE')}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  $('radarCargarBtn').addEventListener('click', () => $('radarCargar').click());
  $('radarCargar').addEventListener('change', async (ev) => {
    const archivo = ev.target.files[0];
    ev.target.value = '';
    if (!archivo) return;
    try {
      const nuevas = unirCopia(datos, await archivo.text());
      if (guardar()) $('radarAviso').textContent = `Copia cargada: ${nuevas === 1 ? '1 lectura nueva' : `${num(nuevas)} lecturas nuevas`}.`;
      dibujar();
    } catch {
      $('radarAviso').textContent = 'Ese archivo no es una copia del radar. No se cambió nada.';
    }
  });

  dibujar();
  traerGuardadas()
    .then((g) => { incluida = g; dibujar(); })
    .catch(() => { if (!actual()) $('radarTitulo').textContent = 'Toca "Actualizar en vivo" para empezar'; });
};

// ── MODO SUEÑO ──
const APUESTAS = 1000;
const SVG = 'http://www.w3.org/2000/svg';
const nodo = (tag, atributos, texto) => {
  const e = document.createElementNS(SVG, tag);
  Object.entries(atributos).forEach(([k, v]) => e.setAttribute(k, v));
  if (texto !== undefined) e.textContent = texto;
  return e;
};

export const iniciarSueno = () => {
  const dibujar = () => {
    const acierto = Number($('suenoAcierto').value) / 100;
    const parte = Number($('suenoParte').value) / 100;
    const plata = Math.min(1e9, Math.max(0, Number($('suenoPlata').value) || 0));
    const ventaja = 2 * acierto - 1;
    $('suenoAciertoValor').textContent = pct(acierto, 0);
    $('suenoParteValor').textContent = pct(parte, 0);

    const fin = tipico(plata, acierto, parte, APUESTAS);
    const casa = tipico(plata, EUROPEA, parte, APUESTAS);
    $('suenoFin').textContent = pesos(fin);
    $('suenoCasa').textContent = pesos(casa);
    $('suenoPerder').textContent = pct(probPerder(acierto, parte, APUESTAS));

    const mejor = mejorParte(acierto);
    $('suenoTexto').textContent = ventaja <= 0
      ? `Con ${pct(acierto, 0)} de acierto no hay ventaja: apostar más o menos solo cambia qué tan rápido baja la plata.`
      : parte > mejor + 1e-9
        ? `Ventaja de ${signo(ventaja)}, pero apuestas demasiado: con este acierto, pasar de ${pct(mejor, 0)} por apuesta crece menos y arriesga más.`
        : fin > TOPE ? `Ventaja de ${signo(ventaja)}. Con números así, el tope de apuesta de la mesa te frena mucho antes.`
          : `Ventaja de ${signo(ventaja)}. La plata crece porque hay ventaja, no por la forma de apostar.`;

    // Dibujo: las dos líneas salen del mismo punto
    const [an, al, izq, sup] = [340, 190, 8, 26];
    const tope = Math.max(plata, fin, 1) * 1.05;
    const linea = (p) => Array.from({ length: 41 }, (_, i) =>
      `${(izq + (an * i) / 40).toFixed(1)},${(sup + al * (1 - tipico(plata, p, parte, (APUESTAS * i) / 40) / tope)).toFixed(1)}`).join(' ');
    const y = (v) => sup + al * (1 - v / tope);
    $('suenoGrafica').replaceChildren(
      nodo('line', { x1: izq, x2: izq + an, y1: y(plata), y2: y(plata), class: 'inicio' }),
      nodo('polyline', { points: linea(EUROPEA), class: 'casa' }),
      nodo('polyline', { points: linea(acierto), class: 'sueno' }),
      nodo('text', { x: izq, y: 14 }, 'Plata típica'),
      nodo('text', { x: izq, y: sup + al + 18 }, '0 apuestas'),
      nodo('text', { x: izq + an, y: sup + al + 18, 'text-anchor': 'end' }, `${num(APUESTAS)} apuestas`)
    );
  };
  ['suenoAcierto', 'suenoParte', 'suenoPlata'].forEach((id) => $(id).addEventListener('input', dibujar));
  dibujar();
};
