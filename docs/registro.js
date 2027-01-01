// ─────────────────────────────────────────────
// REGISTRO DE TIRADAS: ESTADÍSTICA DE APUESTAS Y CSV
// Cada fila: [numero, fechaMs, etapa, aciertoPatron, señalUsada, objetivo,
//             monto, gano, saldo, proximaSeñal, proximoObjetivo, inicioSesion]
// ─────────────────────────────────────────────
export const COL = {
  numero: 0, fecha: 1, etapa: 2, aciertoPatron: 3, senal: 4, objetivo: 5,
  monto: 6, gano: 7, saldo: 8, proxSenal: 9, proxObjetivo: 10, sesion: 11
};

export const NOMBRE_SENAL = {
  ACCION_PATRON_E: 'Etapa E',
  CONDICION_FAVORABLE: 'Racha contraria',
  CONFLUENCIA_ALTA: 'Etapa E + racha',
  PRE_ALERTA: 'Pre-alerta',
  SEGUIMIENTO_PATRON: 'Esperando etapa D',
  ESPERAR: 'Esperar'
};

export const estadisticaApuestas = (registro) => {
  const vacio = () => ({ apuestas: 0, aciertos: 0, neto: 0, apostado: 0 });
  const total = vacio();
  const porSenal = {};
  const etapas = { C: [0, 0], D: [0, 0], E: [0, 0] }; // [aciertos, intentos]
  let racha = 0, peorRacha = 0, acumulado = 0, pico = 0, peorCaida = 0, mayorApuesta = 0;

  registro.forEach((f) => {
    if (etapas[f[COL.etapa]] && f[COL.aciertoPatron] !== null) {
      etapas[f[COL.etapa]][1]++;
      if (f[COL.aciertoPatron]) etapas[f[COL.etapa]][0]++;
    }
    if (f[COL.gano] === null || !f[COL.monto]) return;
    const cambio = f[COL.gano] ? f[COL.monto] : -f[COL.monto];
    const s = (porSenal[f[COL.senal]] ??= vacio());
    [total, s].forEach((x) => {
      x.apuestas++;
      x.apostado += f[COL.monto];
      x.neto += cambio;
      if (f[COL.gano]) x.aciertos++;
    });
    racha = f[COL.gano] ? 0 : racha + 1;
    peorRacha = Math.max(peorRacha, racha);
    mayorApuesta = Math.max(mayorApuesta, f[COL.monto]);
    acumulado += cambio;
    pico = Math.max(pico, acumulado);
    peorCaida = Math.max(peorCaida, pico - acumulado);
  });

  return { total, porSenal, etapas, peorRacha, peorCaida, mayorApuesta };
};

const ENCABEZADO = [
  'Tirada', 'Fecha', 'Número', 'Color', 'Etapa C-D-E', 'Acierto patrón', 'Señal usada',
  'Apostado a', 'Monto', 'Resultado apuesta', 'Ganancia', 'Saldo', 'Próxima señal', 'Próximo objetivo',
  'Inicio de sesión', 'Ruleta'
];

const dos = (n) => String(n).padStart(2, '0');
const fechaTexto = (ms) => {
  if (!ms) return '';
  const d = new Date(ms);
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())} ${dos(d.getHours())}:${dos(d.getMinutes())}:${dos(d.getSeconds())}`;
};
const siNo = (v) => (v === null ? '' : v ? 'Sí' : 'No');

// Punto y coma + BOM: Excel en español lo abre en columnas y con tildes
export const etiqueta = (n) => (n === 37 ? '00' : String(n));

export const crearCSV = (registro, primeraTirada, colorDe, ruleta) => {
  const filas = registro.map((f, i) => {
    const aposto = f[COL.gano] !== null && f[COL.monto];
    return [
      primeraTirada + i, fechaTexto(f[COL.fecha]), etiqueta(f[COL.numero]), colorDe(f[COL.numero]),
      f[COL.etapa] ?? '', siNo(f[COL.aciertoPatron]),
      aposto ? NOMBRE_SENAL[f[COL.senal]] ?? '' : '', aposto ? f[COL.objetivo] : '',
      aposto ? f[COL.monto] : '', aposto ? (f[COL.gano] ? 'Ganó' : 'Perdió') : '',
      aposto ? (f[COL.gano] ? f[COL.monto] : -f[COL.monto]) : '', f[COL.saldo],
      NOMBRE_SENAL[f[COL.proxSenal]] ?? '', f[COL.proxObjetivo] ?? '',
      f[COL.sesion] ? 'Sí' : '', ruleta
    ].join(';');
  });
  return '\uFEFF' + [ENCABEZADO.join(';'), ...filas].join('\r\n') + '\r\n';
};

// Lee los CSV de esta app y también los de la versión vieja (Python y primera web)
export const leerCSV = (texto) => {
  const lineas = texto.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
  if (!lineas.length) return null;
  const sep = lineas[0].includes(';') ? ';' : ',';
  const celdas = (l) => l.split(sep).map((c) => c.trim().replace(/^"|"$/g, ''));
  const cab = celdas(lineas[0]).map((c) => c.toLowerCase());
  const pos = (nombre) => cab.indexOf(nombre);
  const iNum = pos('número') !== -1 ? pos('número') : pos('numero');
  if (iNum === -1) return null;

  const completo = pos('tirada') !== -1 && pos('resultado apuesta') !== -1;
  const codigo = (nombre) => Object.keys(NOMBRE_SENAL).find((k) => NOMBRE_SENAL[k] === nombre) ?? null;
  const bool = (v, si) => (v === '' || v === undefined ? null : v === si);
  const filas = [];
  let descartadas = 0;
  let sesionAnterior = null;
  let americana = false;
  lineas.slice(1).forEach((l) => {
    const c = celdas(l);
    if (!/^\d+$/.test(c[iNum] ?? '') || Number(c[iNum]) > 36) { descartadas++; return; }
    const v = (nombre) => c[pos(nombre)] ?? '';
    const numero = c[iNum] === '00' ? 37 : Number(c[iNum]);
    if (numero === 37 || v('ruleta') === 'Americana') americana = true;
    const sesion = v('sesión');
    const inicio = completo ? v('inicio de sesión') === 'Sí' : sesion !== '' && sesion !== sesionAnterior;
    sesionAnterior = sesion;
    filas.push(completo
      ? [numero, Date.parse(v('fecha').replace(' ', 'T')) || 0, v('etapa c-d-e') || null,
        bool(v('acierto patrón'), 'Sí'), codigo(v('señal usada')), v('apostado a') || null,
        Number(v('monto')) || 0, bool(v('resultado apuesta'), 'Ganó'), Number(v('saldo')) || 0,
        codigo(v('próxima señal')), v('próximo objetivo') || null, inicio ? 1 : 0]
      : [numero, 0, null, null, null, null, 0, null, 0, null, null, inicio ? 1 : 0]);
  });
  const primera = completo ? Number(celdas(lineas[1] ?? '')[pos('tirada')]) || 1 : 1;
  return filas.length ? { filas, completo, primera, descartadas, americana } : null;
};

// Saca los números de un texto pegado o de un .txt
export const leerNumeros = (text) => {
  if (!text || typeof text !== 'string') return [];
  let clean = text.replace(/\/\*[\s\S]*?\*\//g, ' ');
  clean = clean
    .split(/\r?\n/)
    .map((line) => {
      const idx = line.search(/(\/\/|#)/);
      return idx !== -1 ? line.slice(0, idx) : line;
    })
    .join('\n');
  // Fechas, horas y encabezados de archivos de casinos ("Tisch: Tisch 7", "Version: 1.01") no son tiradas
  clean = clean
    .replace(/\b(\d{1,2}[./-]\d{1,2}[./-]\d{4}|\d{4}-\d{2}-\d{2}|\d{1,2}:\d{2}(:\d{2})?)\b/g, ' ')
    .replace(/\b(tisch|mesa|table|version|versión)\b[\s:]*\d+(\.\d+)?/gi, ' ');
  clean = clean.replace(/(?<=\d)\s*-\s*(?=\d)/g, ' ');

  const bracketMatches = [...clean.matchAll(/\[([\s\S]*?)\]/g)]
    .map((m) => m[1])
    .join(' ');
  const targetText = bracketMatches.trim().length > 0 ? bracketMatches : clean;
  const tokens = targetText.match(/-?\b\d+\b/g) || [];

  return tokens
    .filter((v) => v === '00' || (Number(v) >= 0 && Number(v) <= 36))
    .map((v) => (v === '00' ? 37 : Number(v)));
};
