# Antigravity Ruleta 2026

App web para registrar tiradas de ruleta, medir la estrategia C-D-E con martingala y buscar ruletas físicas desviadas. Funciona en el navegador, sin servidor. Une `Rullet-App` (Python y primera web) con esta versión.

## Qué hace

- **Veredicto:** la portada responde si la ruleta está descalibrada y si se puede vencer, a medida que anotas números.
- **Mesas:** cada ruleta física guarda sus tiradas por separado. No mezcles mesas: el sesgo es de un cilindro concreto.
- **Patrón C-D-E y martingala:** apuesta plana o escalonada de 4 o 6 niveles, en todas las señales o solo en Etapa E.
- **Estadística:** acierto, resultado, retorno, peor caída y pérdidas seguidas, por señal y por etapa.
- **Detector de ruleta desviada:** revisa números y zonas de 3, 5 y 9 vecinos en el orden real del cilindro.
- **Calientes y fríos:** los 5 más y menos frecuentes, y una prueba de si seguirlos habría dado ganancia.
- **Buscador de patrones:** prueba cientos de reglas en el 60 % de las tiradas y examina las 5 mejores en el 40 % restante.
- **Modelos que aprenden:** regresión logística, red neuronal y algoritmo genético, examinados con tiradas que no vieron.
- **Pistas en confirmación:** fija la meta antes de empezar y solo cuenta tiradas nuevas.
- **Calidad de los datos:** avisa de tiradas copiadas o inventadas y de un posible cambio de cilindro.
- **Ruleta europea o americana:** la americana incluye el 00.
- **CSV:** exporta todas las tiradas y vuelve a importarlas. También lee los CSV de la app vieja.

## Archivos

- `docs/index.html`: la página.
- `docs/main.js`: motor de patrones, apuestas e interfaz.
- `docs/sesgo.js`: detector de ruleta desviada o inclinada y ventaja esperada.
- `docs/veredicto.js`: si está descalibrada y si se puede vencer.
- `docs/modelos.js`: los tres modelos. `modelos-trabajo.js` los corre aparte y `pantalla-modelos.js` los muestra.
- `docs/decision.js`: la recomendación de la portada.
- `docs/rueda.js`: la ruleta de la portada.
- `docs/buscador.js`: reglas, búsqueda con examen y veredicto de las pistas.
- `docs/calidad.js`: revisión de datos y de cambio de cilindro.
- `docs/laboratorio.js`: pantalla del laboratorio.
- `docs/calor.js`: números calientes y fríos.
- `docs/datos/tiradas_2021.csv`: 1.749 tiradas de ruleta americana anotadas a mano en noviembre de 2021.
- `docs/registro.js`: estadística de apuestas y CSV.
- `docs/styles.css`: estilos y los dos temas, Negro y Petróleo.

## Cómo ejecutar

Usa módulos de JavaScript, así que necesita un servidor local:

```bash
cd docs
python -m http.server 8000
```

## Cómo responde el veredicto

Empieza a responder con 1.000 tiradas (antes, solo si la señal es muy fuerte) y da una respuesta firme con 6.000. Medido en ruletas simuladas de hasta 20.000 tiradas, revisadas cada 100:

- **Ruleta sana:** 0,9 % salió "descalibrada" en europea y 0,5 % en americana.
- **Inclinada 10 %:** detectada en todos los casos; 98 % antes de 6.000 tiradas.
- **Inclinada 6 %, zona de 5 con +20 % o un número con +30 %:** antes de 6.000 tiradas se detectan 30 %, 77 % y 22 %. Por eso un "No se detecta" no descarta desviaciones pequeñas.
- **"Posiblemente sí" se puede vencer:** exige que la desviación supere un pago de 35 a 1. Salió en 0,7 % de las europeas sanas.

- **"Quizá":** es un aviso temprano. En ruletas sanas salió alguna vez en 8 de cada 100. Con una inclinación de 6 % aparece a las 4.900 tiradas (mediana) y la confirmación a las 7.500.

La ventaja esperada solo se muestra si hay una desviación confirmada.

## De dónde sacar tiradas

- **Mesas físicas, tirada por tirada:** [Casino Hohensyburg](https://permanenzen.merkur-spielbanken.nrw/default.aspx?casino=13) y [Spielbank Wiesbaden](https://www.spielbank-wiesbaden.de/) publican sus números por mesa y fecha. Hohensyburg pide permiso escrito para reproducirlos: sirven para uso propio, no para subirlos a este repositorio.
- **Archivos viejos para practicar:** [paroli.de](https://www.paroli.de/dl1.htm) (Hamburgo 1999 y Dortmund 1998, .zip).
- **En vivo, solo conteos:** LiveCasinoData.com, que ya usa el radar (CC BY 4.0).

Cada mesa física va en su propia mesa de la app. No mezcles varias, ni uses datos generados por computador para buscar desviaciones.

## Asistente

Dice la mejor posibilidad para la próxima tirada: color, par, mitades, docenas, columnas, una zona o un número. Usa los números que anotas o los conteos de 30 días de una ruleta en vivo, que se leen cada 5 minutos. No recibe cada número en el instante en que cae.

Probado con 479.731 tiradas guardadas de Auto Roulette (6.845 estaban repetidas en la fuente): la apuesta sencilla que eligió acertó 48,63 % (por azar, 48,65 %) y nunca dijo que hubiera ventaja. En ruletas simuladas de 6.000 tiradas inclinadas 10 %, halló ventaja en el 97,5 %; en sanas, la sugirió por error alguna vez en el 6,8 %.

## Señales, novedades y bitácora

- **Señales** (`senales.js`): vigila color, par, mitades, docenas, columnas y cada número. En 600 ruletas sanas simuladas de 6.000 tiradas, el 10 % dio «Indicio» alguna vez y el 1 % «Señal» (14 % y 2 % en la americana). Un número que sale 50 % más de lo normal da señal hacia las 2.800 tiradas.
- **Novedades**: anota cada cambio de señal o de veredicto en la mesa.
- **Bitácora**: tus notas quedan en tu navegador y se pueden descargar o copiar. Las de Claude están en `docs/datos/bitacora.json`.
- **Ruletas por prioridad** (`docs/datos/clasificacion.json`): resultados de 52 ruletas. Los conteos originales no se publican aquí. Fuentes: LiveCasinoData.com (CC BY 4.0), roulette.tools, BetAutomator (MIT) y un archivo de mesas Pragmatic.

## Patrones y plan de apuesta

- **Patrones**: 43.056 combinaciones buscadas en el 60 % de 472.886 tiradas y comprobadas en el resto. Las 100 mejores pasaron de +5,5 % a −2,3 %. Ninguna sirve para apostar.
- **Plan** (`plan.js`): probabilidad de llegar a una meta con apuesta fija o con lo justo para llegar, en francesa con La Partage, europea y americana.

## Mini IA

`ia.js` mezcla siete expertos (uno dice siempre «es pareja») y mueve el peso hacia el que mejor predice tiradas que no había visto. El aviso (20) y el hallazgo (100) son cocientes de verosimilitud: una ruleta sana los alcanza, como mucho, 5 y 1 de cada 100 veces. `datos/ia.json` guarda el punto de partida, aprendido con 30 ruletas. En simulación: 0 falsas alarmas en 200 sanas, 88 % de las inclinadas 10 % con aviso antes de 6.000 tiradas y 100 % de las inclinadas 15 %.

## Patrón modular

`modular.js` compara el patrón C-D-E con una versión que aprende qué color sigue a cada número. Los dos doblan hasta un tope. En 472.886 tiradas acertaron 48,57 % y 48,58 %; por azar es 48,65 %. `patron.js` tiene las ternas.

## Modelos que aprenden

Aprenden con el 60 % de las tiradas y se examinan una vez en el otro 40 %. En 300 ruletas sanas de 2.000 tiradas, 1 pasó el examen por suerte. Con las tiradas de 2021 no pasó ninguno. La regresión y la red predicen color, así que no sirven para hallar una ruleta inclinada; de eso se encarga el veredicto.

## Pruebas

```bash
node --test pruebas/app.test.mjs
node pruebas/calibrar.mjs 200
```

## Cómo decide el detector

Compara cada zona con la frecuencia que hace falta para ganar (el pleno paga 35 a 1, así que un número debe salir más de 1 de cada 36 veces). Los umbrales se calibraron con 20.000 ruletas sanas simuladas, de 1.000 a 20.000 tiradas y con revisión continua:

- **Sospechosa** (z > 3.8): también le pasa a cerca de 1 de cada 20 ruletas sanas.
- **Confirmada** (z > 4.5): junto con la prueba de inclinación, le pasa a menos de 1 de cada 100.
- **Inclinada:** busca una onda alrededor del cilindro. Con una inclinación del 10 % la detecta hacia las 2.800 tiradas; buscando solo zonas harían falta unas 8.000.
- **Ventaja esperada:** descuenta la suerte del número que va adelante. En simulaciones con ruletas desviadas, lo que promete quedó a cerca de 1 punto de lo real. En una ruleta sana puede quedar hasta 2 o 3 puntos optimista.
- **Qué hacer ahora:** solo habla de ventaja si una zona o una inclinación está confirmada. Las rachas y las etapas no cuentan como prueba.

## Cómo se evita encontrar patrones falsos

- El examen usa tiradas que la búsqueda no vio. En 400 ruletas sanas simuladas de 3.000 tiradas, el 3 % dio un falso hallazgo.
- El veredicto de una pista se calcula una sola vez, al llegar a la meta. Una pista falsa se confirma como mucho 1 de cada 20 veces.
- Las tiradas que ya están en otra mesa no sirven para confirmar.

## Límites

- Las rachas y el patrón C-D-E no cambian la probabilidad de la siguiente tirada.
- Se guardan hasta 20.000 tiradas por mesa en el navegador. Exporta el CSV como respaldo.
- Los umbrales del detector se calibraron con ruleta europea. En la americana son más estrictos.

## Radar de ruletas en vivo

- `docs/radar.js` lee los conteos de 30 días de las ruletas en vivo que publica [LiveCasinoData.com](https://livecasinodata.com/research-api) (CC BY 4.0) y las ordena de más rara a más normal.
- `docs/datos/radar.json` guarda una lectura del 28 de diciembre de 2026 (UTC), por si la fuente no responde.
- Con 16 ruletas sanas simuladas, alguna queda "En la mira" en 9 de cada 100 revisiones; ninguna salió "Desviada" en 3.000. Una inclinación del 6 % se detecta el 99 % de las veces con 50.000 tiradas.
- "Vigilar 30 días" fija la zona y la examina una sola vez con tiradas nuevas. Una zona inventada por la suerte pasa cerca de 2 o 3 de cada 100 veces.
- La fuente no entrega las tiradas una por una, así que no sirve para probar secuencias como C-D-E.
- `docs/almacen-radar.js` guarda una lectura por día en `localStorage` (hasta 400 días) y descarga o une copias en JSON. Es el único archivo que toca el guardado del radar, para cambiarlo luego por una base de datos.

## Modo sueño

`docs/sueno.js` calcula el resultado típico y la probabilidad de terminar perdiendo para cada acierto a color. Es una simulación, no una predicción.

## Anotar tiradas

`docs/selector.js`: un toque anota el número y muestra qué se sabe de él en la mesa. "Deshacer" corrige hasta 20 tiradas seguidas. Se puede pedir confirmación antes de anotar o usar el teclado (número y Enter, Ctrl + Z).

Los íconos son SVG (`docs/iconos.js`); el proyecto no usa emojis.
