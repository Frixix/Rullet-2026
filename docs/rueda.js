// ─────────────────────────────────────────────
// LA RULETA DIBUJADA CON LAS TIRADAS
// Cada barra es cuánto salió el número, en el orden real del cilindro.
// ─────────────────────────────────────────────
import { etiqueta } from './registro.js';

const SVG = 'http://www.w3.org/2000/svg';
const CENTRO = 200;
const [INTERIOR, ARO, MAXIMO] = [78, 104, 172];

const nodo = (tag, atributos, texto) => {
  const e = document.createElementNS(SVG, tag);
  Object.entries(atributos).forEach(([k, v]) => e.setAttribute(k, v));
  if (texto !== undefined) e.textContent = texto;
  return e;
};

const punto = (r, a) => `${(CENTRO + r * Math.sin(a)).toFixed(1)} ${(CENTRO - r * Math.cos(a)).toFixed(1)}`;
const sector = (r1, r2, a, b) =>
  `M${punto(r1, a)}A${r1} ${r1} 0 0 1 ${punto(r1, b)}L${punto(r2, b)}A${r2} ${r2} 0 0 0 ${punto(r2, a)}Z`;

export const dibujarRueda = (svg, { conteos, cilindro, colorDe, destacados }) => {
  const total = conteos.reduce((a, b) => a + b, 0);
  const n = cilindro.length;
  const vuelta = (2 * Math.PI) / n;
  const necesario = total / 36; // lo que hace falta para no perder
  // El tope deja sitio a la línea y evita que pocas tiradas llenen el dibujo
  const tope = Math.max(...conteos, necesario * 1.4, 1);
  const base = ARO + 3;
  const alto = (veces) => base + ((MAXIMO - base) * veces) / tope;
  const partes = [];

  cilindro.forEach((num, i) => {
    const a = (i - 0.46) * vuelta;
    const b = (i + 0.46) * vuelta;
    const marcado = destacados.has(num);
    partes.push(nodo('path', { d: sector(INTERIOR, ARO, a, b), class: `casilla ${colorDe(num)}` }));
    if (conteos[num]) {
      const barra = nodo('path', { d: sector(base, alto(conteos[num]), a, b), class: marcado ? 'barra marcada' : 'barra' });
      barra.append(nodo('title', {}, `${etiqueta(num)}: ${conteos[num]} veces`));
      partes.push(barra);
    }
    const x = CENTRO + 91 * Math.sin(i * vuelta);
    const y = CENTRO - 91 * Math.cos(i * vuelta);
    partes.push(nodo('text', { x, y, class: 'numero', transform: `rotate(${(360 * i) / n} ${x} ${y})` }, etiqueta(num)));
    if (marcado && destacados.size === 1) {
      const r = alto(conteos[num]) + 14;
      partes.push(nodo('text', { x: CENTRO + r * Math.sin(i * vuelta), y: CENTRO - r * Math.cos(i * vuelta), class: 'rotulo' }, etiqueta(num)));
    }
  });
  if (total) partes.push(nodo('circle', { cx: CENTRO, cy: CENTRO, r: alto(necesario), class: 'meta' }));
  partes.push(nodo('text', { x: CENTRO, y: 192, class: 'total' }, total.toLocaleString('es-CO')));
  partes.push(nodo('text', { x: CENTRO, y: 219, class: 'unidad' }, total === 1 ? 'tirada' : 'tiradas'));
  svg.replaceChildren(...partes);
};
