// ─────────────────────────────────────────────
// PATRÓN DE COLOR MODULAR
// Sale un número, sale un segundo color y se apuesta al tercero.
//   mio:       el segundo color debe cumplir la terna del número, y se apuesta al tercero de la terna.
//   ajustable: con cualquier segundo color, apuesta al que más ha seguido a ese número y ese color.
// Cada apuesta se decide solo con tiradas anteriores. La escalera de doblar tiene un tope.
// ─────────────────────────────────────────────
const VIDA = 50; // lo aprendido pesa la mitad después de 50 casos iguales
const OLVIDO = 0.5 ** (1 / VIDA);
const PREVIO = 5; // al empezar manda la terna original
const contrario = (c) => (c === 'rojo' ? 'negro' : 'rojo');

export const correr = (numeros, { patron, colorDe, modo = 'mio', niveles = 1 }) => {
  const memoria = new Map();
  let origen = null, segundo = null, nivel = 0, perdidas = 0;
  const r = { apuestas: 0, aciertos: 0, peorRacha: 0, saldo: 0, apostado: 0 };

  const elegir = () => {
    const tercero = patron[origen][2];
    if (modo === 'mio') return tercero;
    const m = memoria.get(`${origen}-${segundo}`);
    const ventaja = PREVIO + (m ? m[tercero] - m[contrario(tercero)] : 0);
    return ventaja >= 0 ? tercero : contrario(tercero);
  };
  const reiniciar = () => { origen = null; segundo = null; };

  numeros.forEach((n) => {
    const color = colorDe(n);
    const verde = color === 'verde';
    if (origen === null) { if (!verde) origen = n; return; }
    if (segundo === null) {
      if (verde || (modo === 'mio' && color !== patron[origen][1])) reiniciar();
      else segundo = color;
      return;
    }
    const monto = 2 ** nivel;
    const gana = color === elegir();
    r.apuestas++;
    r.apostado += monto;
    r.saldo += gana ? monto : -monto;
    if (gana) { r.aciertos++; perdidas = 0; nivel = 0; }
    else { perdidas++; r.peorRacha = Math.max(r.peorRacha, perdidas); nivel = (nivel + 1) % niveles; }
    if (modo === 'ajustable') {
      const clave = `${origen}-${segundo}`;
      const m = memoria.get(clave) ?? { rojo: 0, negro: 0 };
      m.rojo *= OLVIDO; m.negro *= OLVIDO;
      if (!verde) m[color]++;
      memoria.set(clave, m);
    }
    reiniciar();
  });

  r.proxima = origen === null ? { paso: 'origen' }
    : segundo === null ? { paso: 'segundo', origen, color: modo === 'mio' ? patron[origen][1] : null }
      : { paso: 'apuesta', origen, color: elegir(), monto: 2 ** nivel };
  return r;
};

// Probabilidad de ver al menos una racha de k pérdidas seguidas en n apuestas
export const probabilidadRacha = (n, k, pierde = 19 / 37) => {
  let estados = new Array(k).fill(0);
  estados[0] = 1;
  let vista = 0;
  for (let i = 0; i < n; i++) {
    vista += estados[k - 1] * pierde;
    const gana = estados.reduce((a, b) => a + b, 0) * (1 - pierde);
    estados = [gana, ...estados.slice(0, -1).map((e) => e * pierde)];
  }
  return vista;
};
