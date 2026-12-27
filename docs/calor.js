// ─────────────────────────────────────────────
// NÚMEROS CALIENTES Y FRÍOS, Y PRUEBA DE SI SEGUIRLOS SIRVE
// ─────────────────────────────────────────────
export const CANTIDAD = 5; // números por grupo

// Orden de caliente a frío. Empates: primero el que salió hace menos.
const ordenar = (conteo, ultima) =>
  conteo.map((_, n) => n).sort((a, b) => conteo[b] - conteo[a] || ultima[b] - ultima[a]);

export const ranking = (numeros, ventana, casillas) => {
  const total = numeros.length;
  const desde = ventana ? Math.max(0, total - ventana) : 0;
  const conteo = new Array(casillas).fill(0);
  const ultima = new Array(casillas).fill(-1);
  numeros.forEach((n, i) => {
    ultima[n] = i;
    if (i >= desde) conteo[n]++;
  });
  const orden = ordenar(conteo, ultima);
  const dato = (n) => ({ numero: n, veces: conteo[n], sinSalir: ultima[n] < 0 ? total : total - 1 - ultima[n] });
  return {
    usadas: total - desde,
    esperado: (total - desde) / casillas,
    calientes: orden.slice(0, CANTIDAD).map(dato),
    frios: orden.slice(-CANTIDAD).reverse().map(dato)
  };
};

// En cada tirada elige los números mirando SOLO las anteriores y apuesta 1 a cada uno
export const probarSeguimiento = (numeros, ventana, casillas) => {
  const conteo = new Array(casillas).fill(0);
  const ultima = new Array(casillas).fill(-1);
  let jugadas = 0, calientes = 0, frios = 0;
  numeros.forEach((n, i) => {
    if (i >= ventana) {
      const orden = ordenar(conteo, ultima);
      const pos = orden.indexOf(n);
      jugadas++;
      if (pos < CANTIDAD) calientes++;
      if (pos >= casillas - CANTIDAD) frios++;
      conteo[numeros[i - ventana]]--;
    }
    conteo[n]++;
    ultima[n] = i;
  });
  const resumen = (aciertos) => {
    const p = jugadas ? aciertos / jugadas : 0;
    const margen = jugadas ? 1.96 * Math.sqrt(p * (1 - p) / jugadas) : 0;
    const retorno = (q) => (36 * q) / CANTIDAD - 1;
    return { aciertos, retorno: retorno(p), bajo: retorno(p - margen), alto: retorno(p + margen) };
  };
  return { ventana, jugadas, calientes: resumen(calientes), frios: resumen(frios) };
};
