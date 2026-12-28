// ─────────────────────────────────────────────
// DETECTOR DE RULETA DESVIADA
// Busca números o zonas FÍSICAS del cilindro que salgan más de lo que
// una ruleta sana permite, y si eso alcanza para superar el pago del casino.
// ─────────────────────────────────────────────

// Orden real de los números en el cilindro europeo
export const CILINDRO_EUROPEO = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10,
  5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26
];

// El doble cero se guarda como 37
export const DOBLE_CERO = 37;
export const CILINDRO_AMERICANO = [
  0, 28, 9, 26, 30, 11, 7, 20, 32, 17, 5, 22, 34, 15, 3, 24, 36, 13, 1,
  DOBLE_CERO, 27, 10, 25, 29, 12, 8, 19, 31, 18, 6, 21, 33, 16, 4, 23, 35, 14, 2
];

export const MIN_TIRADAS = 1000;
const TAMANOS = [1, 2, 3, 5, 7, 9, 12, 18]; // números vecinos por zona

// Umbrales calibrados con 20.000 ruletas sanas simuladas de 1.000 a 20.000 tiradas,
// revisando el resultado durante toda la sesión. Las dos pruebas (zona e inclinación)
// juntas dan menos de 1 falsa confirmación por cada 100 ruletas sanas.
export const Z_CONFIRMADO = 4.5;
export const Z_SOSPECHA = 3.8;
const ONDA_CONFIRMADA = 16.6;

export const contarNumeros = (numeros, casillas) => {
  const c = new Array(casillas).fill(0);
  numeros.forEach((n) => { if (n >= 0 && n < casillas) c[n]++; });
  return c;
};

// Probabilidad de ver un desequilibrio general así o mayor en una ruleta sana
// (chi-cuadrado, aproximación de Wilson-Hilferty)
export const pChi = (x, grados) => {
  const g = 2 / (9 * grados);
  const z = (Math.cbrt(x / grados) - (1 - g)) / Math.sqrt(g);
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const cola = Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI) *
    t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z > 0 ? cola : 1 - cola;
};

export const analizarSesgo = (conteos, cilindro) => {
  const casillas = cilindro.length;
  const total = conteos.reduce((a, b) => a + b, 0);
  if (!total) return { total: 0, estado: 'sin-datos', pGlobal: 1, mejor: null };

  const esperado = total / casillas;
  const chi = conteos.reduce((s, c) => s + (c - esperado) ** 2 / esperado, 0);

  let mejor = null;
  TAMANOS.forEach((k) => {
    // k/36 es la frecuencia que hay que superar para ganar: el pleno paga 35 a 1
    const equilibrio = k / 36;
    const sd = Math.sqrt(total * equilibrio * (1 - equilibrio));
    for (let i = 0; i < casillas; i++) {
      const numeros = Array.from({ length: k }, (_, j) => cilindro[(i + j) % casillas]);
      const veces = numeros.reduce((s, n) => s + conteos[n], 0);
      const z = (veces - total * equilibrio) / sd;
      if (!mejor || z > mejor.z) mejor = { numeros, veces, z, k };
    }
  });

  const p = mejor.veces / total;
  const error = Math.sqrt(p * (1 - p) / total);
  mejor.frecuencia = p;
  mejor.ventaja = 36 * p / mejor.k - 1;
  mejor.piso = 36 * Math.max(0, p - Z_CONFIRMADO * error) / mejor.k - 1;
  // Si la tendencia fuera real y siguiera igual, cuándo se confirmaría
  mejor.tiradasNecesarias = mejor.z > 0
    ? Math.max(MIN_TIRADAS, Math.ceil(total * (Z_CONFIRMADO / mejor.z) ** 2 / 100) * 100)
    : null;

  let estado = 'sin-evidencia';
  if (total < MIN_TIRADAS) estado = 'faltan-datos';
  else if (mejor.z > Z_CONFIRMADO) estado = 'confirmado';
  else if (mejor.z > Z_SOSPECHA) estado = 'sospecha';

  return { total, estado, pGlobal: pChi(chi, casillas - 1), mejor };
};

// Confianza de que exista un número rentable, según el más frecuente (criterio de Ethier):
// se compara con 36 números que salieran justo lo necesario para no perder.
const Z_95 = 2.985;
export const confianzaEthier = (conteos) => {
  const total = conteos.reduce((a, b) => a + b, 0);
  if (!total) return null;
  const numero = conteos.indexOf(Math.max(...conteos));
  const q = 1 / 36;
  const sd = Math.sqrt(q * (1 - q));
  const p = conteos[numero] / total;
  const z = (p - q) * Math.sqrt(total) / sd;
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const cola = Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI) *
    t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  const debajo = z > 0 ? 1 - cola : cola;
  return {
    numero, veces: conteos[numero], cadaCuantas: total / conteos[numero],
    confianza: debajo ** 36,
    tiradasPara95: p > q ? Math.ceil((Z_95 * sd / (p - q)) ** 2) : null
  };
};

// ── RULETA INCLINADA ──
// Un cilindro torcido favorece un lado y castiga el contrario, como una onda.
// Buscar esa onda completa necesita unas 3 veces menos tiradas que buscar zonas.
export const analizarInclinacion = (conteos, cilindro) => {
  const total = conteos.reduce((a, b) => a + b, 0);
  const casillas = cilindro.length;
  if (!total) return { estado: 'faltan-datos', confirmada: false };
  let x = 0, y = 0;
  cilindro.forEach((n, i) => {
    x += conteos[n] * Math.cos((2 * Math.PI * i) / casillas);
    y += conteos[n] * Math.sin((2 * Math.PI * i) / casillas);
  });
  const fuerza = Math.hypot(x, y);
  const onda = (2 * fuerza ** 2) / total;
  const amplitud = (2 * fuerza) / total;
  const error = Math.sqrt(2 / total);
  const centro = (Math.round((Math.atan2(y, x) / (2 * Math.PI)) * casillas) + casillas) % casillas;
  const numeros = Array.from({ length: 9 }, (_, j) => cilindro[(centro - 4 + j + casillas) % casillas]);
  // Cuánto sube, en promedio, la zona de 9 casillas alrededor del punto más cargado
  let media = 0;
  for (let j = -4; j <= 4; j++) media += Math.cos((2 * Math.PI * j) / casillas) / 9;
  const ventaja = (a) => (36 / casillas) * (1 + a * media) - 1;
  const sinRuido = Math.sqrt(Math.max(0, amplitud ** 2 - 4 / total)); // quita lo que pone el azar
  const confirmada = total >= MIN_TIRADAS && onda > ONDA_CONFIRMADA;
  return {
    total, onda, numeros, confirmada,
    esperada: ventaja(sinRuido),
    piso: ventaja(Math.max(0, amplitud - 2.33 * error)),
    estado: total < MIN_TIRADAS ? 'faltan-datos' : confirmada ? 'confirmada' : 'sin-evidencia'
  };
};

// ── VENTAJA ESPERADA ──
// El número que va ganando siempre parece mejor de lo que es. Aquí cada frecuencia se
// acerca al promedio según cuánto desorden REAL (no de suerte) muestra la mesa.
export const ventajaEsperada = (conteos, numero) => {
  const total = conteos.reduce((a, b) => a + b, 0);
  const casillas = conteos.length;
  if (!total) return 36 / casillas - 1;
  const chi = conteos.reduce((s, c) => s + (c - total / casillas) ** 2 / (total / casillas), 0);
  const exceso = chi - (casillas - 1);
  if (exceso <= 0) return 36 / casillas - 1;
  const peso = Math.max(0.5, (((total - 1) * (casillas - 1)) / exceso - 1) / casillas);
  return (36 * (conteos[numero] + peso)) / (total + peso * casillas) - 1;
};
