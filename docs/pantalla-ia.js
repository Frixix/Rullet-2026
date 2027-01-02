// ─────────────────────────────────────────────
// PANTALLA DE LA MINI IA
// ─────────────────────────────────────────────
import { COL } from './registro.js';
import { crearIA, puntoDePartida, mejorOpcion, EXPERTOS, AVISO, HALLAZGO } from './ia.js';

const $ = (id) => document.getElementById(id);
const miles = (n) => n.toLocaleString('es-CO');
const pct = (v) => `${(v * 100).toLocaleString('es-CO', { maximumFractionDigits: 1 })} %`;
const CLAVE = 'ruletaIA'; // { idMesa: { pesos, total } }
const MIN_MESA = 500; // con menos tiradas, una mesa no enseña nada a las demás

const leerMesas = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) ?? {}; } catch { return {}; } };

export const iniciarIA = ({ predictor, cilindro, mesa }) => {
  let base = null, ia = null, vistas = [], clave = '', mias = 0;

  const empezar = (id) => {
    const otras = Object.entries(leerMesas()).filter(([m, d]) => m !== id && d?.total >= MIN_MESA).map(([, d]) => d);
    mias = otras.length;
    ia = crearIA({ cilindro: cilindro(), colorDe: (n) => predictor.getColor(n), pesos: puntoDePartida(base, otras) });
    vistas = [];
  };

  const dibujar = () => {
    if (!base) return;
    const id = mesa();
    const numeros = predictor.registro.map((f) => f[COL.numero]);
    const nueva = `${id}:${predictor.casillas}`;
    // Si solo hay tiradas nuevas aprende de ellas; si algo cambió atrás, vuelve a empezar
    if (clave !== nueva || vistas.length > numeros.length || vistas.some((n, i) => n !== numeros[i])) { empezar(id); clave = nueva; }
    for (let i = vistas.length; i < numeros.length; i++) ia.aprender(numeros[i]);
    vistas = numeros;
    const e = ia.estado();
    try {
      const mesas = leerMesas();
      if (e.total) mesas[id] = { pesos: e.pesos, total: e.total }; else delete mesas[id];
      localStorage.setItem(CLAVE, JSON.stringify(mesas));
    } catch { /* sin almacenamiento */ }

    const nivel = e.maxima >= HALLAZGO ? 'senal' : e.maxima >= AVISO ? 'indicio' : 'nada';
    const orden = EXPERTOS.map(([, nombre], i) => ({ nombre, peso: e.pesos[i], i })).sort((a, b) => b.peso - a.peso);
    const pista = orden.find((x) => x.i > 0);
    const mejor = mejorOpcion(e.prob, cilindro());
    $('ia').dataset.nivel = nivel;
    $('iaTitulo').textContent = !e.total ? 'Lista para aprender de tu mesa'
      : nivel === 'senal' ? `Encontró algo: ${pista.nombre.toLowerCase()}`
        : nivel === 'indicio' ? `Está viendo algo: ${pista.nombre.toLowerCase()}`
          : `${pct(e.pesos[0])} segura de que la ruleta es pareja`;
    $('iaTexto').textContent = !e.total ? 'Con cada número que anotes, predice, se corrige y vuelve a aprender.'
      : nivel === 'nada' ? 'Todavía nada predice mejor que el azar. Sigue anotando: aprende con cada tirada.'
        : `Predijo mejor que el azar en tiradas que no había visto. A ${nivel === 'senal' ? '1' : '5'} de cada 100 ruletas sanas, como mucho, les pasa. Compruébalo en una mesa nueva con la misma ruleta antes de arriesgar plata.`;
    $('iaProxima').textContent = mejor.retorno > 0 && nivel !== 'nada'
      ? `Su mejor opción ahora: ${mejor.nombre}, ${pct(mejor.prob)}. Dejaría +${pct(mejor.retorno)} en promedio si acierta en lo que ve.`
      : 'Para la próxima tirada no encuentra ninguna apuesta con ventaja comprobada.';
    $('iaLista').replaceChildren(...orden.map((x) => {
      const tr = document.createElement('tr');
      const th = document.createElement('th');
      th.scope = 'row';
      th.textContent = x.nombre;
      const td = document.createElement('td');
      td.textContent = pct(x.peso);
      tr.append(th, td);
      return tr;
    }));
    $('iaPapel').textContent = e.papel.apuestas
      ? `En papel, cuando creyó ver ventaja, apostó ${miles(e.papel.apuestas)} veces y quedó en ${e.papel.saldo > 0 ? '+' : ''}${miles(Math.round(e.papel.saldo))} apuestas.`
      : 'En papel no ha apostado: aún no ha creído ver ventaja.';
    $('iaBase').textContent = `Empezó sabiendo lo de ${base.ruletas} ruletas recolectadas${mias ? ` y ${mias === 1 ? 'otra mesa tuya' : `${mias} mesas tuyas`}` : ''}. Lleva ${miles(e.total)} ${e.total === 1 ? 'tirada' : 'tiradas'} de esta.`;
  };

  fetch('datos/ia.json').then((r) => (r.ok ? r.json() : Promise.reject(new Error('sin datos'))))
    .then((d) => { base = d; dibujar(); })
    .catch(() => { $('iaTitulo').textContent = 'No se pudo cargar lo aprendido'; $('iaTexto').textContent = 'Revisa tu conexión y recarga la página.'; });
  return dibujar;
};
