// ─────────────────────────────────────────────
// QUÉ HACER AHORA
// Solo recomienda mirar una apuesta si algo está demostrado. Una racha o una
// etapa del patrón no cuentan como prueba.
// ─────────────────────────────────────────────
import { etiqueta } from './registro.js';

const lista = (numeros) => numeros.map(etiqueta).join(' · ');

// sesgo, inclinacion: análisis de la mesa. pistas: [{ nombre, estado, apuestas, meta }]
export const decidir = ({ total, sesgo, inclinacion, pistas, cambio, sinDobleCero }) => {
  if (sinDobleCero) {
    return { tono: 'prueba', titulo: 'Revisa el tipo de ruleta', texto: 'La mesa está como americana y nunca ha salido el 00. Si es europea, cámbiala en Mesa y configuración: el orden del cilindro es otro.' };
  }
  if (cambio) {
    return { tono: 'alto', titulo: 'No apostar', texto: 'La ruleta parece otra desde hace poco. Empieza una mesa nueva: lo medido antes ya no sirve.' };
  }
  if (sesgo.estado === 'confirmado') {
    return { tono: 'ventaja', titulo: 'Ventaja medida', texto: `Zona ${lista(sesgo.mejor.numeros)}. Compruébala con tiradas nuevas antes de creerle: puede fallar y nunca asegura ganar.` };
  }
  if (inclinacion.confirmada) {
    return inclinacion.piso > 0
      ? { tono: 'ventaja', titulo: 'Ventaja medida', texto: `La ruleta está inclinada hacia ${lista(inclinacion.numeros)}. Compruébala con tiradas nuevas: nunca asegura ganar.` }
      : { tono: 'prueba', titulo: 'Inclinada, aún sin ventaja', texto: `Carga hacia ${lista(inclinacion.numeros)}, pero no está probado que alcance para ganarle a la casa. Sigue anotando.` };
  }
  const buena = pistas.find((p) => p.estado === 'confirmada');
  if (buena) {
    return { tono: 'prueba', titulo: 'Repite la prueba', texto: `"${buena.nombre}" llegó a su meta. Una de cada 20 pistas falsas también llega, así que compruébala otra vez.` };
  }
  const curso = pistas.filter((p) => p.estado === 'en-curso').sort((a, b) => b.apuestas / b.meta - a.apuestas / a.meta)[0];
  if (curso) {
    return { tono: 'alto', titulo: 'No apostar todavía', texto: `Comprobando "${curso.nombre}": ${curso.apuestas.toLocaleString('es-CO')} de ${curso.meta.toLocaleString('es-CO')} apuestas de prueba.` };
  }
  return {
    tono: 'alto', titulo: 'No apostar',
    texto: total < 1000 ? 'Faltan datos para saber si esta ruleta tiene algo raro.' : sesgo.estado === 'sospecha' ? 'La mesa es sospechosa, pero la ventaja no está probada. Sigue anotando.' : 'Nada de lo medido le gana a la casa en esta mesa.'
  };
};
