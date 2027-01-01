// ─────────────────────────────────────────────
// PANTALLA DE LOS MODELOS
// ─────────────────────────────────────────────
import { COL } from './registro.js';
import { MODELOS, MIN_MODELOS } from './modelos.js';

const $ = (id) => document.getElementById(id);
const miles = (n) => n.toLocaleString('es-CO');
const pct = (v) => `${v > 0 ? '+' : ''}${(v * 100).toLocaleString('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;
const crear = (tag, texto, clase) => {
  const e = document.createElement(tag);
  if (texto !== undefined) e.textContent = texto;
  if (clase) e.className = clase;
  return e;
};

export const iniciarModelos = ({ predictor, cilindro, mesa }) => {
  let trabajo = null;
  let clave = null; // de qué datos son los resultados
  let resultados = {};
  let fallo = '';

  const claveDatos = () => `${mesa()}:${predictor.totalTiradasContador}:${predictor.registro.length}:${predictor.registro.at(-1)?.[COL.numero]}:${predictor.casillas}`;
  const parar = () => { trabajo?.terminate(); trabajo = null; };

  const tarjeta = ([id, nombre]) => {
    const r = resultados[id];
    const li = crear('li', undefined, r?.pasa ? 'pasa' : '');
    li.append(crear('h4', nombre));
    if (!r) {
      li.append(crear('p', 'Aprendiendo…', 'hallazgo__estado'));
      return li;
    }
    li.append(crear('p', r.pasa ? 'Pasó el examen' : 'No pasó el examen', 'hallazgo__estado'));
    const fila = crear('div', undefined, 'hallazgo__datos');
    [['Al aprender', r.aprendio], ['En el examen', r.examen]].forEach(([titulo, x]) => {
      const caja = crear('div');
      caja.append(crear('span', titulo), crear('strong', x.apuestas ? pct(x.retorno) : '—'), crear('small', `${miles(x.aciertos)} de ${miles(x.apuestas)}`));
      fila.append(caja);
    });
    li.append(fila);
    if (r.regla) li.append(crear('p', `Mejor regla: ${r.regla[0].toLowerCase()}${r.regla.slice(1)}.`));
    if (r.proxima) li.append(crear('p', `Para la próxima tirada se inclina por ${r.proxima}. Compruébalo sin apostar.`));
    return li;
  };

  const dibujar = () => {
    const n = predictor.registro.length;
    if (clave && clave !== claveDatos()) { parar(); clave = null; resultados = {}; }
    $('modelosBtn').disabled = n < MIN_MODELOS || Boolean(trabajo);
    const listos = Object.values(resultados);
    const pasan = listos.filter((r) => r.pasa).length;
    $('modelosTexto').textContent = fallo || (n < MIN_MODELOS
      ? `Hacen falta ${miles(MIN_MODELOS)} tiradas en la mesa. Llevas ${miles(n)}.`
      : !clave ? 'Tres modelos aprenden con el primer 60 % de las tiradas y se examinan en el 40 % que no vieron.'
        : trabajo ? 'Aprendiendo con tus tiradas. Puede tardar unos segundos.'
          : pasan ? `${pasan} de 3 ${pasan === 1 ? 'pasó' : 'pasaron'} el examen. Puede ser suerte: compruébalo con tiradas nuevas antes de creerle.`
            : 'Ninguno pasó el examen: lo que aprendieron no le gana a la casa en tiradas nuevas.');
    $('modelos').replaceChildren(...(clave ? MODELOS.map(tarjeta) : []));
  };

  $('modelosBtn').addEventListener('click', () => {
    parar();
    clave = claveDatos();
    resultados = {};
    fallo = '';
    const terminar = (texto = '') => { parar(); if (texto) { fallo = texto; clave = null; } dibujar(); };
    trabajo = new Worker(new URL('./modelos-trabajo.js', import.meta.url), { type: 'module' });
    trabajo.onmessage = ({ data }) => {
      if (data.error) return terminar('No se pudieron entrenar los modelos. Intenta otra vez.');
      if (data.listo) return terminar();
      resultados[data.id] = data.resultado;
      dibujar();
    };
    trabajo.onerror = () => terminar('Este navegador no pudo entrenar los modelos.');
    trabajo.postMessage({ filas: predictor.registro, cilindro: cilindro() });
    dibujar();
  });

  return dibujar;
};
