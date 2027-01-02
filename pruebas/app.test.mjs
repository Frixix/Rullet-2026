// Uso: node --test pruebas/app.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { CILINDRO_EUROPEO as EU, CILINDRO_AMERICANO as US } from '../docs/sesgo.js';
import { juzgar, evidencia } from '../docs/veredicto.js';
import { leerNumeros } from '../docs/registro.js';
import { opciones, probabilidades } from '../docs/asistente.js';
import { senales } from '../docs/senales.js';
import { novedades } from '../docs/pantalla-senales.js';
import { crearNota, agregarNota, resumen, textoDeCopia, unirCopia } from '../docs/almacen-bitacora.js';
import { RULETAS, apuestaFija, apuestaFuerte } from '../docs/plan.js';
import { correr, probabilidadRacha } from '../docs/modular.js';
import { PATRON_COLORES } from '../docs/patron.js';
import { crearIA, puntoDePartida, AVISO } from '../docs/ia.js';
import { MODELOS } from '../docs/modelos.js';

const azar = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// Conteos exactos de una ruleta con la forma dada: sin azar, la prueba siempre da lo mismo
const conteos = (cil, total, peso = () => 1) => {
  const c = new Array(cil.length);
  cil.forEach((n, i) => { c[n] = Math.round((total / cil.length) * peso(i)); });
  return c;
};
const inclinada = (i) => 1 + 0.15 * Math.cos((2 * Math.PI * i) / 37);
const fila = (n) => [n, 0, null, null, null, null, 0, null, 0, null, null, 0];
const ROJOS = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];

test('sin tiradas y con pocas, no da respuesta', () => {
  for (const total of [0, 370]) {
    const j = juzgar({ conteos: conteos(EU, total), cilindro: EU });
    assert.deepEqual([j.descalibrada.valor, j.vencible.valor], ['falta', 'falta']);
  }
});
test('ruleta pareja: no', () => {
  for (const cil of [EU, US]) {
    const j = juzgar({ conteos: conteos(cil, 8000), cilindro: cil });
    assert.deepEqual([j.descalibrada.valor, j.vencible.titulo], ['no', 'No']);
  }
});
test('ruleta muy inclinada: descalibrada y posiblemente vencible', () => {
  const j = juzgar({ conteos: conteos(EU, 8000, inclinada), cilindro: EU });
  assert.deepEqual([j.descalibrada.valor, j.vencible.valor], ['si', 'si']);
});
test('inclinación leve: avisa "Quizá" antes de confirmarla', () => {
  // Onda de 14: por encima del aviso (12) y por debajo de la confirmación (16,6)
  const a = Math.sqrt((2 * 14) / 5000);
  const j = juzgar({ conteos: conteos(EU, 5000, (i) => 1 + a * Math.cos((2 * Math.PI * i) / 37)), cilindro: EU });
  assert.deepEqual([j.descalibrada.valor, j.vencible.valor], ['quiza', 'quiza']);
});
test('datos dudosos o cambio de cilindro: no responde', () => {
  const c = conteos(EU, 8000, inclinada);
  assert.equal(juzgar({ conteos: c, cilindro: EU, avisos: ['copiados'] }).vencible.valor, 'falta');
  assert.equal(juzgar({ conteos: c, cilindro: EU, cambio: true }).descalibrada.valor, 'falta');
});
test('la evidencia es 1 sin datos y no se desborda con muchos', () => {
  assert.ok(Math.abs(evidencia(new Array(37).fill(0), EU) - 1) < 1e-9);
  assert.ok(Number.isFinite(evidencia(conteos(EU, 1e6, inclinada), EU)));
});
test('los modelos encuentran un patrón plantado y repiten el mismo resultado', () => {
  const r = azar(3);
  const negros = Array.from({ length: 36 }, (_, i) => i + 1).filter((n) => !ROJOS.includes(n));
  let rojo = true;
  // Después de un color sale el contrario el 75 % de las veces
  const filas = Array.from({ length: 3000 }, () => { if (r() < 0.75) rojo = !rojo; const g = rojo ? ROJOS : negros; return fila(g[Math.floor(r() * 18)]); });
  for (const [id, , entrenar] of MODELOS) {
    const a = entrenar(filas, EU);
    assert.ok(a.pasa, `${id} no encontró el patrón`);
    assert.deepEqual(entrenar(filas, EU), a);
  }
});
test('lee números pegados y no confunde fechas, horas ni mesas con tiradas', () => {
  assert.deepEqual(leerNumeros('[0, 36, 4]'), [0, 36, 4]);
  assert.deepEqual(leerNumeros('36\n00\n5 - 12'), [36, 37, 5, 12]);
  assert.deepEqual(leerNumeros('Tisch: Tisch 7 (franz. Roulette)\nDatum: 06.05.2020\nVersion: 1.01\n*** Gewinnzahlen ***\n20:15 17\n2026-01-17 32'), [17, 32]);
});
test('asistente: las probabilidades suman 1 y sin datos salen las de una ruleta sana', () => {
  for (const cil of [EU, US]) {
    for (const c of [conteos(cil, 0), conteos(cil, 8000, inclinada)]) assert.ok(Math.abs(probabilidades(c, cil).reduce((a, b) => a + b) - 1) < 1e-9);
  }
  const { lista, sencilla } = opciones(conteos(EU, 0), EU);
  assert.ok(Math.abs(sencilla.prob - 18 / 37) < 1e-9);
  assert.ok(lista.every((o) => Math.abs(o.retorno + 1 / 37) < 1e-9));
  assert.ok(Math.abs(opciones(conteos(EU, 0), EU, { laPartage: true }).sencilla.retorno + 0.5 / 37) < 1e-9);
  assert.ok(Math.abs(opciones(conteos(US, 0), US).sencilla.prob - 18 / 38) < 1e-9);
});
test('asistente: en una ruleta inclinada recomienda la zona cargada', () => {
  const [mejor] = opciones(conteos(EU, 8000, inclinada), EU).lista;
  assert.ok(mejor.retorno > 0.05);
  assert.ok(mejor.id === 'numero' || mejor.nombre.includes(' 0 '));
  assert.ok(opciones(conteos(EU, 8000, inclinada), EU, { pago: 29 }).lista.find((o) => o.id === 'zona').retorno < 0);
});

test('señales: pareja normal, cargada avisa, pocas tiradas callan', () => {
  assert.equal(senales(conteos(EU, 6000)).lista[0].nivel, 'nada');
  const cargada = conteos(EU, 6000); cargada[17] = 260;
  assert.deepEqual([senales(cargada).lista[0].id, senales(cargada).lista[0].nivel], ['n17', 'senal']);
  const pocas = new Array(37).fill(0); pocas[5] = 30;
  assert.ok(senales(pocas).lista.every((a) => a.nivel === 'nada'));
  assert.equal(senales(new Array(38).fill(0)).lista.length, 50);
});
test('novedades: avisa al subir y al cambiar el veredicto, y calla al deshacer', () => {
  const a = { id: 'n17', nombre: 'Número 17', nivel: 'indicio', veces: 30, normal: 15 };
  const antes = { total: 499, niveles: {}, veredicto: 'No' };
  assert.equal(novedades(antes, { total: 500, lista: [a], veredicto: 'Quizá' }).nuevas.length, 3);
  assert.deepEqual(novedades(antes, { total: 498, lista: [a], veredicto: 'Quizá' }).nuevas, []);
});
test('bitácora: resumen, orden y copias sin repetir', () => {
  const n = (fecha, resultado) => crearNota({ fecha, ruleta: 'x', apostado: 37000, resultado, nota: '' });
  const notas = agregarNota(agregarNota([], n('2027-01-01', -5000)), n('2027-01-03', 2000));
  assert.deepEqual([notas[0].fecha, resumen(notas).resultado, Math.round(resumen(notas).esperado)], ['2027-01-03', -3000, -2000]);
  assert.equal(unirCopia(notas, textoDeCopia(notas)).nuevas, 0);
  assert.equal(unirCopia([], textoDeCopia(notas)).nuevas, 2);
  assert.throws(() => unirCopia([], '{"app":"otra"}'));
});

test('plan: coincide con la fórmula de la ruina y con casos de una sola apuesta', () => {
  assert.ok(Math.abs(apuestaFija(100, 200, 5, RULETAS.europea) - 1 / (1 + (19 / 18) ** 20)) < 1e-9);
  assert.ok(Math.abs(apuestaFuerte(100, 200, RULETAS.europea) - 18 / 37) < 1e-9);
  assert.ok(apuestaFija(100, 200, 5, RULETAS.partage) > apuestaFija(100, 200, 5, RULETAS.europea));
  const chica = apuestaFija(1000, 2000, 0.1, RULETAS.partage);
  assert.ok(chica >= 0 && chica < 1e-6);
});

test('patrón modular: sigue la terna, dobla hasta el tope y aprende', () => {
  const opc = { patron: PATRON_COLORES, colorDe: (n) => (!n ? 'verde' : ROJOS.includes(n) ? 'rojo' : 'negro') };
  // 24 pide negro, rojo, negro
  assert.deepEqual(correr([24, 1], opc).proxima, { paso: 'apuesta', origen: 24, color: 'negro', monto: 1 });
  assert.equal(correr([24, 2], opc).proxima.paso, 'origen');
  const falla = [24, 1, 1];
  const r = correr([...falla, ...falla, ...falla, 24, 1], { ...opc, niveles: 3 });
  assert.deepEqual([r.apuestas, r.saldo, r.peorRacha, r.proxima.monto], [3, -7, 3, 1]);
  const veinte = Array.from({ length: 20 }, () => falla).flat();
  assert.equal(correr([...veinte, 24, 1], { ...opc, modo: 'ajustable' }).proxima.color, 'rojo');
  assert.ok(Math.abs(probabilidadRacha(7, 7) - (19 / 37) ** 7) < 1e-12);
});

test('mini IA: no ve nada en una sana y encuentra una inclinada y una firma de crupier', () => {
  const colorDe = (n) => (!n || n === 37 ? 'verde' : ROJOS.includes(n) ? 'rojo' : 'negro');
  const correrIA = (tirar, n = 6000) => {
    const ia = crearIA({ cilindro: EU, colorDe });
    for (let i = 0; i < n; i++) ia.aprender(tirar());
    return ia.estado();
  };
  const r = azar(5);
  const sana = correrIA(() => Math.floor(r() * 37));
  assert.ok(sana.maxima < AVISO);
  assert.ok(Math.abs(sana.prob.reduce((a, b) => a + b, 0) - 1) < 1e-9 && Math.abs(sana.pesos.reduce((a, b) => a + b, 0) - 1) < 1e-9);
  const peso = EU.map((_, i) => 1 + 0.2 * Math.cos((2 * Math.PI * i) / 37));
  const inclinadaIA = correrIA(() => { let u = r() * 37, i = 0; while (i < 36 && (u -= peso[i]) > 0) i++; return EU[i]; });
  assert.ok(inclinadaIA.maxima > 100);
  let pos = 0;
  const firma = correrIA(() => { pos = r() < 0.1 ? (pos + 10 + Math.floor(r() * 7)) % 37 : Math.floor(r() * 37); return EU[pos]; });
  assert.ok(firma.maxima > 100 && firma.pesos[4] > 0.5);
});
test('mini IA: el punto de partida suma 1 e ignora mesas dañadas', () => {
  const base = { ruletas: 30, pesos: [0.94, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01] };
  const p = puntoDePartida(base, [{ pesos: [0, 1, 0, 0, 0, 0, 0] }, { pesos: [1] }, null]);
  assert.ok(Math.abs(p.reduce((a, b) => a + b, 0) - 1) < 1e-9);
  assert.ok(p[1] > 0.03 && p[1] < 0.05);
});
