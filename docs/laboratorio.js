// ─────────────────────────────────────────────
// PANTALLA DEL LABORATORIO: buscar, confirmar y revisar datos
// ─────────────────────────────────────────────
import { COL } from './registro.js';
import { contarNumeros, confianzaEthier } from './sesgo.js';
import { MIN_BUSQUEDA, buscarPatrones, apuestasNecesarias, numerosPorRegla, evaluarPista, describir } from './buscador.js';
import { revisarCalidad, revisarCambio } from './calidad.js';
import { etiqueta } from './registro.js';

const $ = (id) => document.getElementById(id);
const pct = (v) => `${(v * 100).toLocaleString('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;
const signo = (v) => (v > 0 ? '+' : '') + pct(v);
const miles = (n) => Math.round(n).toLocaleString('es-CO');
const crear = (tag, texto, clase) => {
  const e = document.createElement(tag);
  if (texto !== undefined) e.textContent = texto;
  if (clase) e.className = clase;
  return e;
};

export const iniciarLaboratorio = ({ predictor, cilindro, guardar, avisar, alCambiarPistas }) => {
  let ultimaBusqueda = null; // { clave, resultado }

  const claveDatos = () => `${predictor.registro.length}:${predictor.totalTiradasContador}:${predictor.casillas}`;
  const primera = () => predictor.totalTiradasContador - predictor.registro.length + 1;

  const agregarPista = (clave, retorno) => {
    if (predictor.pistas.some((p) => p.clave === clave)) {
      avisar('Esa pista ya se está comprobando en esta mesa.', 'warn');
      return;
    }
    predictor.pistas.push({
      clave,
      desde: predictor.totalTiradasContador,
      fecha: Date.now(),
      meta: apuestasNecesarias(numerosPorRegla(clave), retorno)
    });
    guardar();
    dibujarPistas();
    alCambiarPistas();
    avisar(`Pista guardada: ${describir(clave, cilindro())}. Solo cuentan las tiradas nuevas.`, 'success');
  };

  const dibujarBusqueda = () => {
    const n = predictor.registro.length;
    const vigente = ultimaBusqueda?.clave === claveDatos();
    $('buscarBtn').disabled = n < MIN_BUSQUEDA;
    $('hallazgos').replaceChildren();
    if (n < MIN_BUSQUEDA) {
      $('buscarTexto').textContent = `Hacen falta ${miles(MIN_BUSQUEDA)} tiradas en la mesa. Llevas ${miles(n)}.`;
      return;
    }
    if (!vigente) {
      $('buscarTexto').textContent = 'Prueba cientos de reglas en el primer 60 % de las tiradas y examina las 5 mejores en el 40 % que no miró.';
      return;
    }
    const r = ultimaBusqueda.resultado;
    const pasan = r.finalistas.filter((f) => f.pasa).length;
    $('buscarTexto').textContent = pasan
      ? `De ${miles(r.probadas)} reglas, ${pasan} pasó el examen. Guárdala como pista y compruébala con tiradas nuevas: cerca de 1 de cada 20 búsquedas da un falso positivo.`
      : `Se probaron ${miles(r.probadas)} reglas y ninguna pasó el examen. Las mejores de la búsqueda no se sostuvieron en los datos nuevos.`;
    $('hallazgos').replaceChildren(...r.finalistas.map((f) => {
      const li = crear('li', undefined, f.pasa ? 'pasa' : '');
      const fila = crear('div', undefined, 'hallazgo__datos');
      const dato = (titulo, x) => {
        const d = crear('div');
        d.append(crear('span', titulo), crear('strong', signo(x.retorno)), crear('small', `${miles(x.aciertos)} de ${miles(x.apuestas)}`));
        return d;
      };
      fila.append(dato('Al buscar', f.busqueda), dato('En el examen', f.examen));
      const b = crear('button', 'Comprobar con tiradas nuevas', 'btn ghost btn--action');
      b.type = 'button';
      b.addEventListener('click', () => agregarPista(f.clave, Number($('pistaVentaja').value)));
      li.append(crear('h4', describir(f.clave, cilindro())), crear('p', f.pasa ? 'Pasó el examen' : 'No pasó el examen', 'hallazgo__estado'), fila, b);
      return li;
    }));
  };

  const ESTADO = { 'en-curso': 'En curso', confirmada: 'Confirmada', descartada: 'Descartada' };

  const dibujarPistas = () => {
    const lista = predictor.pistas;
    $('pistasVacio').hidden = lista.length > 0;
    $('pistas').replaceChildren(...lista.map((p) => {
      const v = evaluarPista(p, predictor.registro, cilindro(), primera());
      const li = crear('li', undefined, v.estado);
      const barra = crear('div', undefined, 'sesgo-progreso');
      const relleno = crear('div');
      relleno.style.width = `${(v.apuestas / p.meta) * 100}%`;
      barra.append(relleno);
      const texto = v.estado === 'en-curso'
        ? `${miles(v.apuestas)} de ${miles(p.meta)} apuestas. ${v.apuestas >= 100 ? `Por ahora ${signo(v.retorno)}, pero el veredicto espera a la meta.` : v.apuestas ? 'Muy pronto para mirar el resultado.' : 'Esperando tiradas nuevas.'}`
        : v.estado === 'confirmada'
          ? `Retorno ${signo(v.retorno)} en ${miles(v.apuestas)} apuestas. Aun así, 1 de cada 20 pistas falsas llega aquí. Repítela antes de creerle.`
          : `Retorno ${signo(v.retorno)} en ${miles(v.apuestas)} apuestas: no alcanza para hablar de ventaja.`;
      const quitar = crear('button', 'Quitar', 'btn ghost btn--action');
      quitar.type = 'button';
      quitar.addEventListener('click', () => {
        if (!confirm(`¿Quitar la pista "${describir(p.clave, cilindro())}"? Se pierde su avance.`)) return;
        predictor.pistas = predictor.pistas.filter((x) => x !== p);
        guardar();
        dibujarPistas();
        alCambiarPistas();
      });
      const cabeza = crear('div', undefined, 'pista__cabeza');
      cabeza.append(crear('h4', describir(p.clave, cilindro())), crear('strong', ESTADO[v.estado]));
      li.append(cabeza, barra, crear('p', texto), quitar);
      return li;
    }));
  };

  const dibujarOpciones = () => {
    const actual = $('pistaNumero').value;
    const orden = Array.from({ length: predictor.casillas }, (_, n) => n);
    $('pistaNumero').replaceChildren(...orden.map((n) => new Option(etiqueta(n), n)));
    if (orden.includes(Number(actual)) && actual !== '') $('pistaNumero').value = actual;
    $('pistaNumeroCampo').hidden = $('pistaTipo').value !== 'numero';
  };

  const claveElegida = () => {
    if ($('pistaTipo').value === 'etapa') return 'etapa:E';
    return `zona:1:${cilindro().indexOf(Number($('pistaNumero').value))}`;
  };

  const dibujarMeta = () => {
    const clave = claveElegida();
    const meta = apuestasNecesarias(numerosPorRegla(clave), Number($('pistaVentaja').value));
    // La Etapa E aparece cerca de 1 vez cada 5 tiradas
    const tiradas = clave === 'etapa:E' ? meta * 5.25 : meta;
    $('pistaMeta').textContent = clave === 'etapa:E'
      ? `Necesita ${miles(meta)} apuestas, unas ${miles(Math.ceil(tiradas / 100) * 100)} tiradas nuevas.`
      : `Necesita ${miles(meta)} tiradas nuevas de esta misma ruleta.`;
  };

  const dibujarEthier = (conteos) => {
    const e = confianzaEthier(conteos);
    $('ethier').textContent = !e ? '' :
      `El ${etiqueta(e.numero)} es el más frecuente: 1 de cada ${e.cadaCuantas.toLocaleString('es-CO', { maximumFractionDigits: 1 })}. ` +
      `Confianza de que haya un número rentable: ${e.confianza < 0.01 ? 'menos de 1 %' : e.confianza > 0.999 ? 'más de 99,9 %' : `${Math.round(e.confianza * 1000) / 10} %`.replace('.', ',')}. Lo usual es exigir 95 %` +
      (e.confianza < 0.95 && e.tiradasPara95
        ? `, que llegaría hacia las ${miles(Math.ceil(e.tiradasPara95 / 100) * 100)} tiradas si siguiera igual.`
        : '.');
  };

  const dibujarCalidad = (numeros) => {
    const q = revisarCalidad(predictor.registro, predictor.casillas, (n) => predictor.getColor(n));
    const c = revisarCambio(numeros, predictor.casillas);
    const items = q.avisos.map((t) => ['aviso', t]);
    if (!q.suficientes) items.push(['espera', 'La revisión empieza con 200 tiradas.']);
    else if (!q.avisos.length) items.push(['bien', 'Sin señales de datos copiados o inventados.']);
    items.push(!c.suficientes
      ? ['espera', `Cambio de cilindro: faltan ${miles(c.faltan)} tiradas para comparar las últimas 1.000 con las anteriores.`]
      : c.cambio
        ? ['aviso', 'Las últimas 1.000 tiradas no se parecen a las anteriores. Quizá movieron, repararon o cambiaron la ruleta: empieza una mesa nueva.']
        : ['bien', 'Las últimas 1.000 tiradas son compatibles con las anteriores.']);
    $('calidad').replaceChildren(...items.map(([tipo, texto]) => {
      const li = crear('li', undefined, tipo);
      li.append(crear('strong', { aviso: 'Atención', bien: 'Bien', espera: 'Pendiente' }[tipo]), crear('span', texto));
      return li;
    }));
  };

  $('buscarBtn').addEventListener('click', () => {
    ultimaBusqueda = { clave: claveDatos(), resultado: buscarPatrones(predictor.registro, cilindro()) };
    dibujarBusqueda();
  });
  $('pistaForm').addEventListener('submit', (e) => {
    e.preventDefault();
    agregarPista(claveElegida(), Number($('pistaVentaja').value));
  });
  ['pistaTipo', 'pistaNumero', 'pistaVentaja'].forEach((id) => $(id).addEventListener('change', () => {
    dibujarOpciones();
    dibujarMeta();
  }));

  return () => {
    const numeros = predictor.registro.map((f) => f[COL.numero]);
    dibujarEthier(contarNumeros(numeros, predictor.casillas));
    dibujarBusqueda();
    dibujarOpciones();
    dibujarMeta();
    dibujarPistas();
    dibujarCalidad(numeros);
  };
};
