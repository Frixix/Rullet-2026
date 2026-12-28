// ─────────────────────────────────────────────
// ÍCONOS SVG (heredan el color del texto)
// ─────────────────────────────────────────────
const TRAZOS = {
  bien: 'M5 12.5l4.5 4.5L19 7.5',
  mal: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
  reloj: 'M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 0 0 0-17M12 7.5V12l3 2',
  archivo: 'M6.5 3.5h7l4 4v13h-11zM13.5 3.5v4h4'
};

export const icono = (nombre) => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icono');
  svg.setAttribute('aria-hidden', 'true');
  const trazo = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  trazo.setAttribute('d', TRAZOS[nombre]);
  svg.append(trazo);
  return svg;
};

// Pone un texto con su ícono al lado, sin interpretar HTML
export const conIcono = (elemento, texto, nombre) =>
  elemento.replaceChildren(...(nombre ? [icono(nombre), texto] : [texto]));
