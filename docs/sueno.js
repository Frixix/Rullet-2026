// ─────────────────────────────────────────────
// MODO SUEÑO: qué pasaría con cada porcentaje de acierto
// Apuestas a color (paga 1 a 1), siempre la misma parte de lo que haya.
// ─────────────────────────────────────────────
export const EUROPEA = 18 / 37;

// Resultado típico: la mitad de los jugadores termina por encima y la mitad por debajo
export const tipico = (plata, acierto, parte, apuestas) =>
  plata * Math.exp(apuestas * (acierto * Math.log(1 + parte) + (1 - acierto) * Math.log(1 - parte)));

// Probabilidad exacta (binomial) de terminar con menos de lo que se puso
export const probPerder = (acierto, parte, apuestas) => {
  const minimo = (-apuestas * Math.log(1 - parte)) / (Math.log(1 + parte) - Math.log(1 - parte));
  let logP = apuestas * Math.log(1 - acierto);
  let suma = 0;
  for (let k = 0; k < minimo; k++) {
    suma += Math.exp(logP);
    logP += Math.log((apuestas - k) / (k + 1)) + Math.log(acierto / (1 - acierto));
  }
  return Math.min(1, suma);
};

// La parte que más hace crecer la plata (Kelly). Con el doble ya no crece.
export const mejorParte = (acierto) => Math.max(0, 2 * acierto - 1);
