// ─────────────────────────────────────────────
// PLAN DE APUESTA
// Probabilidad de llevar la plata hasta una meta antes de quedarse sin ella, apostando
// a color, par o mitades en una ruleta sana. Cambia la forma de apostar, no la ventaja.
// ─────────────────────────────────────────────
export const RULETAS = {
  partage: { nombre: 'Francesa con La Partage', gana: 18 / 37, pierde: 18 / 37, media: 1 / 37 },
  europea: { nombre: 'Europea', gana: 18 / 37, pierde: 19 / 37, media: 0 },
  americana: { nombre: 'Americana (0 y 00)', gana: 18 / 38, pierde: 20 / 38, media: 0 }
};
export const casaDe = (r) => r.pierde + r.media / 2 - r.gana;

// Siempre la misma apuesta. El paso es media apuesta, porque La Partage devuelve la mitad.
// Cada punto se escribe según los dos siguientes y se resuelve desde la meta hacia atrás.
const MAX_PASOS = 200000;
export const apuestaFija = (plata, meta, apuesta, r) => {
  const inicio = Math.floor((2 * plata) / apuesta + 1e-9);
  const llegar = inicio + Math.ceil((2 * (meta - plata)) / apuesta - 1e-9);
  if (llegar <= inicio) return 1;
  if (inicio < 2) return 0; // no alcanza ni para una apuesta
  if (llegar > MAX_PASOS) return null;
  const a = new Float64Array(llegar), b = new Float64Array(llegar);
  for (let i = 2; i < llegar; i++) {
    const c = r.pierde * a[i - 2] + r.media;
    const d = 1 - r.pierde * b[i - 2] - c * a[i - 1];
    a[i] = (c * b[i - 1]) / d;
    b[i] = r.gana / d;
  }
  let sig = 1, sig2 = 1;
  for (let i = llegar - 1; i >= inicio; i--) [sig, sig2] = [a[i] * sig + b[i] * sig2, sig];
  return sig;
};

// Lo justo para llegar a la meta, o todo lo que quede si no alcanza
export const apuestaFuerte = (plata, meta, r, nivel = 0) => {
  const x = plata / meta;
  if (x >= 1 - 1e-12) return 1;
  if (x <= 1e-12) return 0;
  if (nivel > 12) return x; // queda menos de 1 caso entre 4.000
  const a = Math.min(x, 1 - x);
  const seguir = (v) => apuestaFuerte(v, 1, r, nivel + 1);
  return r.gana * seguir(x + a) + r.pierde * seguir(x - a) + (r.media ? r.media * seguir(x - a / 2) : 0);
};
