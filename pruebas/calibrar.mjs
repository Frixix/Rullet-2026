// Mide en ruletas simuladas qué tan seguido acierta el veredicto. Uso: node pruebas/calibrar.mjs [ruletas]
import { CILINDRO_EUROPEO, CILINDRO_AMERICANO } from '../docs/sesgo.js';
import { juzgar } from '../docs/veredicto.js';
const M = Number(process.argv[2]) || 300;
let s = 5; const r = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const simular = (nombre, cil, peso, ruletas, tope = 20000) => {
  const K = cil.length, w = cil.map((_, i) => peso(i, K)), suma = w.reduce((a, b) => a + b), ac = []; w.reduce((a, x, i) => (ac[i] = a + x / suma), 0);
  const fin = { calibre: {}, vencer: {} }, primero = []; let alguna = 0, alguna6 = 0, vencer = 0;
  for (let m = 0; m < ruletas; m++) {
    const c = new Array(K).fill(0); let vio = 0, v = false;
    for (let n = 1; n <= tope; n++) {
      const u = r(); let i = 0; while (ac[i] < u && i < K - 1) i++; c[cil[i]]++;
      if (n % 100 === 0) { const j = juzgar({ conteos: c, cilindro: cil }); if (!vio && j.descalibrada.valor === 'si') vio = n; if (j.vencible.valor === 'si') v = true; if (vio && v) break; }
    }
    if (vio) { alguna++; primero.push(vio); if (vio <= 6000) alguna6++; } if (v) vencer++;
  }
  primero.sort((a, b) => a - b);
  console.log(`${nombre}: dice "sí, descalibrada" ${(100 * alguna / ruletas).toFixed(1)} % (antes de 6.000: ${(100 * alguna6 / ruletas).toFixed(1)} %), "se puede vencer" ${(100 * vencer / ruletas).toFixed(1)} %, mediana ${primero[primero.length >> 1] ?? '-'}`);
};
const onda = (a) => (i, K) => 1 + a * Math.cos((2 * Math.PI * i) / K);
simular('Europea sana', CILINDRO_EUROPEO, onda(0), M * 5);
simular('Americana sana', CILINDRO_AMERICANO, onda(0), M * 5);
simular('Inclinada 6 %', CILINDRO_EUROPEO, onda(0.06), M);
simular('Inclinada 10 %', CILINDRO_EUROPEO, onda(0.1), M);
simular('Inclinada 15 %', CILINDRO_EUROPEO, onda(0.15), M);
simular('Americana inclinada 15 %', CILINDRO_AMERICANO, onda(0.15), M);
simular('Zona de 5 con +20 %', CILINDRO_EUROPEO, (i) => (i < 5 ? 1.2 : 1), M);
simular('Un número con +30 %', CILINDRO_EUROPEO, (i) => (i ? 1 : 1.3), M);
