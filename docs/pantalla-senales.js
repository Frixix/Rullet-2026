// ─────────────────────────────────────────────
// PANTALLA DE SEÑALES Y NOVEDADES DE LA MESA
// ─────────────────────────────────────────────
import { COL } from './registro.js';
import { contarNumeros } from './sesgo.js';
import { juzgar } from './veredicto.js';
import { senales, MIN_SENAL } from './senales.js';

const $ = (id) => document.getElementById(id);
const miles = (n) => Math.round(n).toLocaleString('es-CO');
const pct = (v) => `${v > 0 ? '+' : ''}${(v * 100).toLocaleString('es-CO', { maximumFractionDigits: 1 })} %`;
const NIVEL = { nada: 'Normal', indicio: 'Indicio', senal: 'Señal' };
const CADA_HITO = 500;
const MAX_NOVEDADES = 60;
const clave = (mesa) => `ruletaNovedades:${mesa}`;
const VACIO = { total: 0, niveles: {}, veredicto: '', lista: [] };

const leer = (mesa) => {
  try {
    const d = JSON.parse(localStorage.getItem(clave(mesa)));
    return d && Array.isArray(d.lista) ? { ...VACIO, ...d } : { ...VACIO };
  } catch { return { ...VACIO }; }
};

// Compara la mesa con lo último visto y devuelve lo que cambió
export const novedades = (antes, { total, lista, veredicto }) => {
  const niveles = Object.fromEntries(lista.filter((a) => a.nivel !== 'nada').map((a) => [a.id, a.nivel]));
  const nuevas = [];
  // Con menos tiradas que antes se deshizo o se reinició: se toma nota sin avisar
  if (total > antes.total) {
    lista.forEach((a) => {
      const previo = antes.niveles[a.id] ?? 'nada';
      if (a.nivel === previo) return;
      if (a.nivel === 'nada') nuevas.push(`${a.nombre} volvió a lo normal.`);
      else if (a.nivel === 'senal' || previo === 'nada') nuevas.push(`${NIVEL[a.nivel]} en ${a.nombre}: salió ${miles(a.veces)} veces y lo normal son ${miles(a.normal)}.`);
      else nuevas.push(`${a.nombre} bajó de señal a indicio.`);
    });
    if (antes.veredicto && antes.veredicto !== veredicto) nuevas.push(`¿Está descalibrada? Cambió de «${antes.veredicto}» a «${veredicto}».`);
    const hito = Math.floor(total / CADA_HITO);
    if (hito > Math.floor(antes.total / CADA_HITO)) nuevas.push(`Llegaste a ${miles(hito * CADA_HITO)} tiradas.`);
  }
  return { niveles, nuevas };
};

export const iniciarSenales = ({ predictor, cilindro, mesa }) => {
  const fila = (a) => {
    const tr = document.createElement('tr');
    tr.dataset.nivel = a.nivel;
    const th = document.createElement('th');
    th.scope = 'row';
    th.textContent = a.nombre;
    tr.append(th, ...[`${miles(a.veces)} de ${miles(a.normal)}`, pct(a.dejado), NIVEL[a.nivel]].map((t) => {
      const td = document.createElement('td');
      td.textContent = t;
      return td;
    }));
    return tr;
  };

  return () => {
    const conteos = contarNumeros(predictor.registro.map((f) => f[COL.numero]), predictor.casillas);
    const { total, lista } = senales(conteos);
    const veredicto = juzgar({ conteos, cilindro: cilindro() }).descalibrada.titulo;
    const id = mesa();
    const antes = leer(id);
    const { niveles, nuevas } = novedades(antes, { total, lista, veredicto });
    const guardado = {
      total, niveles, veredicto,
      lista: [...nuevas.map((texto) => ({ fecha: Date.now(), tiradas: total, texto })), ...(total ? antes.lista : [])].slice(0, MAX_NOVEDADES)
    };
    try { localStorage.setItem(clave(id), JSON.stringify(guardado)); } catch { /* sin almacenamiento */ }

    const activas = lista.filter((a) => a.nivel !== 'nada');
    const fuerte = activas.find((a) => a.nivel === 'senal');
    const primera = fuerte ?? activas[0];
    $('senales').dataset.nivel = primera?.nivel ?? 'nada';
    $('senalesTitulo').textContent = total < MIN_SENAL ? `Faltan ${MIN_SENAL - total} tiradas para buscar señales`
      : primera ? `${NIVEL[primera.nivel]} en ${primera.nombre}` : 'Ninguna apuesta da señal';
    $('senalesTexto').textContent = total < MIN_SENAL ? 'Con tan pocas tiradas, cualquier racha parece una señal.'
      : fuerte ? 'Sale más de lo que explica la suerte casi siempre: solo le pasa a 1 o 2 de cada 100 ruletas sanas. Compruébala con tiradas nuevas antes de arriesgar plata.'
        : primera ? 'Sale más de lo normal, pero a más o menos 1 de cada 8 ruletas sanas le pasa. Síguela sin apostar y mira si sube a señal.'
          : 'Las diferencias que ves son las normales de la suerte.';
    $('senalesLista').replaceChildren(...(total ? lista.slice(0, 6).map(fila) : []));
    $('senalCorta').textContent = primera ? `${NIVEL[primera.nivel]} en ${primera.nombre}${fuerte ? ': compruébala antes de apostar' : ': todavía puede ser suerte'}` : '';
    $('novedadesLista').replaceChildren(...guardado.lista.slice(0, 12).map((n) => {
      const li = document.createElement('li');
      const cuando = document.createElement('span');
      cuando.textContent = `${new Date(n.fecha).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })} · tirada ${miles(n.tiradas)}`;
      li.append(cuando, n.texto);
      return li;
    }));
    $('novedadesVacia').hidden = guardado.lista.length > 0;
    return { total, veredicto, primera, lista: guardado.lista };
  };
};
