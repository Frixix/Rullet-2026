// ─────────────────────────────────────────────
// SELECTOR DE NÚMEROS
// Un toque anota la tirada. Quien prefiera revisar antes puede activar la confirmación.
// ─────────────────────────────────────────────
import { COL, etiqueta } from './registro.js';
import { DOBLE_CERO } from './sesgo.js';

const $ = (id) => document.getElementById(id);
const CLAVE = 'ruletaConfirmar';
const ULTIMAS = 12;
const TOQUE_DOBLE = 350; // ms: dos toques así de seguidos en un número son un accidente

const FILAS = [3, 2, 1].map((f) => Array.from({ length: 12 }, (_, i) => f + i * 3));
const plural = (n, uno, varios) => `${n.toLocaleString('es-CO')} ${n === 1 ? uno : varios}`;

export const iniciarSelector = ({ predictor, anotar, deshacer }) => {
  let elegido = null; // número en espera de confirmación
  let escrito = '';   // lo que se va tecleando
  let anterior = { n: null, hora: 0 };
  let confirmar = false;
  try { confirmar = localStorage.getItem(CLAVE) === '1'; } catch { /* sin almacenamiento */ }

  const colorDe = (n) => predictor.getColor(n);
  const nombre = (n) => `${etiqueta(n)} ${colorDe(n)}`;
  const boton = (n) => $('roulettePad').querySelector(`[data-num="${n}"]`);

  // Qué se sabe de un número en esta mesa, sin contar la tirada que se acaba de anotar
  const historia = (n, saltar) => {
    let veces = 0;
    let hace = 0;
    const fin = predictor.registro.length - 1 - saltar;
    for (let i = fin; i >= 0; i--) {
      if (predictor.registro[i][COL.numero] !== n) continue;
      if (!veces) hace = fin - i + 1;
      veces++;
    }
    if (!veces) return saltar ? 'Es la primera vez que sale en esta mesa.' : 'No ha salido en esta mesa.';
    return `${saltar ? 'Ya había salido' : 'Ha salido'} ${plural(veces, 'vez', 'veces')}; la última, hace ${plural(hace, 'tirada', 'tiradas')}.`;
  };

  const mostrar = (n, titulo, texto) => {
    const ficha = $('selectorFicha');
    ficha.textContent = n === null ? '' : etiqueta(n);
    ficha.className = `ficha ${n === null ? 'vacia' : colorDe(n)}`;
    $('selectorTitulo').textContent = titulo;
    $('selectorTexto').textContent = texto;
  };

  const marcar = (n) => {
    $('roulettePad').querySelectorAll('.selected').forEach((b) => b.classList.remove('selected'));
    if (n !== null) boton(n)?.classList.add('selected');
  };

  const dibujar = () => {
    const registro = predictor.registro;
    $('dobleCero').hidden = !predictor.americana;
    $('roulettePad').classList.toggle('americana', predictor.americana);
    $('deshacerBtn').disabled = !predictor.puedeDeshacer;
    $('submitNumBtn').hidden = elegido === null;
    $('selectorUltimas').replaceChildren(...registro.slice(-ULTIMAS).reverse().map((f) => {
      const li = document.createElement('li');
      li.textContent = etiqueta(f[COL.numero]);
      li.className = `ficha ${colorDe(f[COL.numero])}`;
      return li;
    }));
    if (elegido !== null) {
      mostrar(elegido, `¿Anotar el ${nombre(elegido)}?`, historia(elegido, 0));
      marcar(elegido);
    } else if (registro.length) {
      const n = registro.at(-1)[COL.numero];
      mostrar(n, `${nombre(n)}, tirada ${predictor.totalTiradasContador.toLocaleString('es-CO')}`, historia(n, 1));
      marcar(n);
    } else {
      mostrar(null, 'Toca el número que salió', confirmar ? 'Luego confírmalo.' : 'Se anota con un solo toque.');
      marcar(null);
    }
  };

  const registrar = (n) => {
    elegido = null;
    escrito = '';
    if (anotar(n)) navigator.vibrate?.(12);
    dibujar();
  };

  const tocar = (n) => {
    const ahora = performance.now();
    const repetido = anterior.n === n && ahora - anterior.hora < TOQUE_DOBLE;
    anterior = { n, hora: ahora };
    if (repetido) return;
    if (!confirmar || elegido === n) registrar(n);
    else {
      elegido = n;
      escrito = '';
      dibujar();
    }
  };

  const crearBoton = (n, clase) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = etiqueta(n);
    b.className = clase;
    b.dataset.num = n;
    b.setAttribute('aria-label', nombre(n));
    b.style.setProperty('--n', n);
    b.addEventListener('click', () => tocar(n));
    return b;
  };

  const doble = crearBoton(DOBLE_CERO, 'num-green num-doble');
  doble.id = 'dobleCero';
  $('roulettePad').replaceChildren(
    crearBoton(0, 'num-green'), doble,
    ...FILAS.flat().map((n) => crearBoton(n, colorDe(n) === 'rojo' ? 'num-red' : 'num-black'))
  );

  $('submitNumBtn').addEventListener('click', () => { if (elegido !== null) registrar(elegido); });
  $('deshacerBtn').addEventListener('click', () => {
    elegido = null;
    anterior.n = null;
    deshacer();
    dibujar();
  });
  $('confirmarToque').checked = confirmar;
  $('confirmarToque').addEventListener('change', (e) => {
    confirmar = e.target.checked;
    elegido = null;
    try { localStorage.setItem(CLAVE, confirmar ? '1' : '0'); } catch { /* sin almacenamiento */ }
    dibujar();
  });

  // Teclado: escribir el número y Enter. Ctrl+Z deshace.
  const numeroEscrito = () => (escrito === '00' ? (predictor.americana ? DOBLE_CERO : null) : Number(escrito) <= 36 ? Number(escrito) : null);
  document.addEventListener('keydown', (e) => {
    if (e.target.closest?.('input, select, textarea') || $('configModal').getAttribute('aria-hidden') === 'false') return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      if (!predictor.puedeDeshacer) return;
      e.preventDefault();
      $('deshacerBtn').click();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^\d$/.test(e.key)) {
      const antes = escrito;
      escrito = antes.length >= 2 ? e.key : antes + e.key;
      if (numeroEscrito() === null) escrito = e.key;
      elegido = numeroEscrito();
      dibujar();
    } else if (elegido !== null && e.key === 'Enter' && !e.repeat) {
      e.preventDefault(); // que Enter no pulse además el botón enfocado
      registrar(elegido);
    } else if (elegido !== null && (e.key === 'Backspace' || e.key === 'Escape')) {
      e.preventDefault();
      escrito = e.key === 'Escape' ? '' : escrito.slice(0, -1);
      elegido = escrito ? numeroEscrito() : null;
      dibujar();
    }
  });

  return () => {
    // Al cambiar de mesa o de tipo de ruleta, lo elegido puede ya no valer
    if (elegido === DOBLE_CERO && !predictor.americana) elegido = null;
    dibujar();
  };
};
