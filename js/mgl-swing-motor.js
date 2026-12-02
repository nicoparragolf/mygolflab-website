/* ═══════════════════════════════════════════════════════════════════════════
   MyGolfLab · Motor de swing (pose + fases + mediciones)
   Archivo: /js/mgl-swing-motor.js
   Versión: 1.6 · 2026-11-30  ·  iPhone: videos grandes

   ── v1.6: SEIS MEDICIONES MÁS, Y LAS 18 FALLAS QUEDAN CON NÚMERO ──────────

   · brazo_top — ángulo del codo de adelante en el top. ÚNICA con rango de
     origen externo (155-180°, de un proyecto abierto de análisis de swing).
     No es de Nico: hay que validarlo igual.
   · radio_temprano — casting, medido por el radio del arco en el pre-impacto
     contra el del impacto. NO es el ángulo de lag: eso necesita ver la
     varilla. Es la firma mecánica del casting medida con el cuerpo.
   · talon_atras_ms — negative footwork, por cuándo despega el talón de atrás
     respecto del impacto. MIDE EL MOVIMIENTO DEL PIE, NO LA FUERZA: una
     cámara no ve fuerza contra el suelo.
   · x_factor — cuánto más giraron los hombros que la pelvis en el top.
   · rodillas_impacto — flexión perdida entre el setup y el impacto.
   · equilibrio_finish — dónde queda la pelvis respecto de los tobillos.

   También: se guardan las rodillas, y el texto del rango dejó de decir
   "ideal entre 2% y 2%" para las mediciones que no son porcentajes.

   El swing sintético ahora rota los hombros (más que la pelvis, que es lo
   que crea el X-factor), flexiona las rodillas y levanta el talón, así que
   las seis se prueban inyectando su defecto.

   NO cambia ninguna medición de v1.5: comprobado alimentando las dos
   versiones con el mismo swing.

   ── v1.5: SE ACABAN LAS ETIQUETAS DE GRAVEDAD, Y 5 MEDICIONES NUEVAS ───────

   1. FUERA DE RANGO EN VEZ DE LEVE / MODERADO / SEVERO
      Una medición solo puede estar DENTRO o FUERA del rango bueno. Qué tan
      fuera lo dice un número continuo (campo `distancia`): 1.0 es el borde
      de lo que antes se llamaba "moderado", 1.8 es casi el doble. La escala
      de cada medición sale de sus propios umbrales, así que no se inventa
      ninguna referencia nueva. Ganamos: Nico define 12 rangos en vez de 36,
      y dejamos de perder información al meter un número continuo en cuatro
      baldes.

   2. EL TEMPO YA NO SE LE MUESTRA AL JUGADOR
      Cada jugador tiene su tempo: es una característica, no un defecto.
      Se sigue midiendo y guardando, pero no aparece en pantalla ni se le
      presenta a Claude como falla.

   3. PISO EN "MANOS HACIA AFUERA"
      Antes solo miraba hacia arriba (over the top) y cualquier valor
      negativo pasaba como bueno. El lado negativo es el path interno
      excesivo (stuck). El piso es PROVISIONAL, espejo del techo.

   4. CENTÍMETROS REALES
      Antes se asumían 50 cm de torso para todo el mundo. Ahora sale de los
      worldLandmarks, en metros, del propio jugador.

   5. P3, P5 y P9 POR GEOMETRÍA
      Antes P3 y P5 se estimaban como una fracción del arco recorrido. Ahora
      se busca el cuadro donde el brazo queda paralelo al suelo. P9 es nueva
      (brazo de atrás paralelo) y se calcula, pero NO se extrae como imagen:
      no agrega costo por análisis.
      OJO: esto CAMBIA el valor de manos_afuera_bajada, que usa P3 y P5. El
      valor nuevo es más correcto pero no es comparable con los de antes.

   6. CINCO MEDICIONES NUEVAS, TODAS SIN RANGO TODAVÍA
      codo_despegado (disconnection) · ancho_bajada (narrow downswing) ·
      muneca_top (cupping / bowing) · pelvis_frena (pivot stall) ·
      orden_secuencia (secuencia invertida).
      Reportan el número y nada más: no dicen si está bien o mal, porque
      nadie definió qué es "bien". Nico tiene que ver estos números en
      swings reales y recién ahí fijar los rangos. La única con rango es
      orden_secuencia, porque su rango es lógico, no una opinión.

   LÍMITE CONOCIDO: el signo de muneca_top (qué lado es cupping y cuál
   bowing) no se puede validar sin un video real. La magnitud y la simetría
   sí están comprobadas.

   ── v1.4: GUARDAR LO QUE YA SE LEÍA Y SE BOTABA ────────────────────────────
   Este cambio NO modifica ninguna medición ni ningún resultado. Solo deja
   disponibles datos que el detector ya producía y que se descartaban.

   1. worldLandmarks. MediaPipe entrega DOS salidas en la misma pasada: los
      puntos en la imagen (planos, en píxeles) y los worldLandmarks, que son
      coordenadas en METROS, en 3D, con origen en el centro de las caderas.
      El motor usaba solo los primeros. Ahora se guardan los dos. Leer el
      segundo no cuesta procesamiento: ya estaba calculado.

   2. Puntos individuales. Antes se leían los 33 puntos y se guardaban solo
      cuatro promedios (manos, pelvis, hombros, cabeza). Ahora se guardan
      además cada hombro, cada codo, cada muñeca, cada nudillo índice, cada
      cadera, cada tobillo y cada talón, más el ancho aparente de caderas.

   PARA QUÉ: habilita medir disconnection, narrow downswing, cupping, bowing,
   pivot stall, secuencia invertida y path interno excesivo, y detectar las
   posiciones P3, P5 y P9 de forma geométrica exacta en vez de por fracción
   del arco. Nada de eso está escrito todavía: esto solo abre la puerta.

   QUÉ NO CAMBIA: VIS_IDX, los UMBRALES, las 13 mediciones actuales, la
   detección de fases, la detección de vista y el hash del video. Un análisis
   hecho con v1.4 debe dar exactamente el mismo resultado que con v1.3.

   ── v1.2: NUNCA QUEDARSE PEGADO ─────────────────────────────────────────────
   · El detector ya no se precarga al abrir la página (en algunos equipos
     podía trabar la página). Se empieza a cargar recién cuando aparece la
     herramienta de recorte, mientras el jugador elige el tramo.
   · En Safari (Mac/iPhone) el detector usa CPU primero: la GPU de Safari
     puede colgarse al iniciar MediaPipe.
   · Si el detector no carga en 30 s, se sigue con el método básico.
   · Si algo falla antes del recorte, se usa la extracción original de
     coach-ai.html, así el jugador nunca queda con la pantalla detenida.


   ── v1.1: RECORTE ANTES DE ANALIZAR ─────────────────────────────────────────
   Igual que el analizador de CoachYard: al elegir o grabar un video aparece
   una tira de cuadros con bordes que se arrastran para dejar solo el swing.
   No se re-codifica nada (es instantáneo): solo se marca el tramo, y el motor
   analiza únicamente ese tramo, así que además el análisis queda más rápido.
   "Usar video completo" analiza todo como antes. El tramo puede durar hasta
   30 s, y el video original ahora puede durar hasta 3 minutos.

   ── QUÉ RESUELVE ────────────────────────────────────────────────────────────
   Antes, coach-ai.html sacaba 6 imágenes a intervalos iguales de TODO el clip.
   En un video de 8 s con un swing de 1,3 s, solo 1 o 2 imágenes caían dentro
   del swing y el impacto casi nunca aparecía. Además el canvas era fijo de
   640×360, así que los videos verticales del iPhone llegaban aplastados.

   Este motor:
     1. Recorre el video COMPLETO con MediaPipe Pose (33 puntos del cuerpo por
        cuadro). Todo corre en el teléfono/computador del alumno: no sube el
        video a ningún servidor y no cuesta nada.
     2. Encuentra solo el swing dentro del clip y lo vuelve a recorrer fino
        (hasta 60 cuadros por segundo en la bajada).
     3. Detecta automáticamente 9 posiciones: P1 Setup, P2 Takeaway,
        P3 Mitad del backswing, P4 Top, P5 Transición, P6 Pre-impacto,
        P7 Impacto, P8 Release, P10 Finish.
     4. Recorta al jugador respetando la orientación real del video
        (vertical u horizontal) y saca esas 9 imágenes.
     5. Mide el swing con números (sway, early extension, tempo, etc.),
        las clasifica con los UMBRALES de abajo y le entrega todo a Claude
        como evidencia. Claude ya no adivina: interpreta mediciones.
     6. Detecta solo si el video es de frente o de línea de tiro.
     7. Calcula una huella (hash) del video: si el alumno sube el mismo
        archivo dos veces, se le muestra el mismo análisis.
     8. Agrega el token de sesión a todas las llamadas a /api/coach
        (el backend ahora exige sesión y plan Pro/Elite).

   ── ORDEN DE LOS FRAMES (importante) ───────────────────────────────────────
   window.extractedFrames queda en este orden "canónico":
       1 P1 Setup · 2 P2 Takeaway · 3 P4 Top · 4 P5 Transición · 5 P7 Impacto
       6 P10 Finish · 7 P3 Mitad backswing · 8 P6 Pre-impacto · 9 P8 Release
   Así los primeros 6 siguen calzando con las etiquetas que ya usan el
   dashboard y el logbook (Setup, Takeaway, Top, Transición, Impacto,
   Finish) y no hubo que tocar esas páginas. En pantalla y para Claude se
   muestran en orden cronológico.

   ── CÓMO SE INSTALA ─────────────────────────────────────────────────────────
   En coach-ai.html, al final del body, ANTES de mgl-fase-a.js:
       script src="/js/mgl-swing-motor.js"
   Si el detector no carga (sin internet, navegador muy antiguo) el motor
   cae solo al método básico, sin romper la página.

   ── CALIBRACIÓN ─────────────────────────────────────────────────────────────
   Los umbrales del bloque UMBRALES son iniciales. Se ajustan con los swings
   reales que Nico revise. Cambiar un número ahí cambia la clasificación en
   todos los análisis siguientes.
   Unidad "% torso": distancia expresada como porcentaje del largo del torso
   del propio jugador (hombros → caderas, ~45–55 cm en un adulto). Se usa
   porque funciona igual sin importar a qué distancia esté la cámara.

   En la consola: MGL_MOTOR.ultimo → último resultado completo
                  MGL_MOTOR.test() → autotest con un swing sintético

   Sin template literals (el editor de GitHub los corrompe).
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  if (typeof window === 'undefined') return;
  if (window.MGL_MOTOR) return;

  var VERSION = '1.7';
  var ES_SAFARI = /^((?!chrome|android|crios|fxios|edgios).)*safari/i.test(navigator.userAgent || '');
  var TIMEOUT_DETECTOR = 30000;
  var MAX_TRAMO = 30;        // segundos máximos del tramo a analizar

  /* ═════════════════════════════════════════════════════════════════════════
     CONFIGURACIÓN
     ═════════════════════════════════════════════════════════════════════════ */
  var TV_VER   = '1.2.3';
  var TV_URL   = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@' + TV_VER + '/vision_bundle.mjs';
  var WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@' + TV_VER + '/wasm';
  var MODELOS  = [
    'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task',
    'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task',
    'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'
  ];

  var LADO_MAX_IMG   = 768;   // px del lado largo de cada imagen para Claude
  var CALIDAD_JPEG   = 0.82;
  var PASO_GRUESO    = 1 / 15; // primera pasada: 15 cuadros por segundo
  var MAX_GRUESO     = 160;    // tope de muestras en la primera pasada
  var PASO_FINO      = 1 / 60; // bajada e impacto
  var PASO_MEDIO     = 1 / 30; // backswing y follow-through
  var VEL_MIN_SWING  = 3;      // torsos por segundo: menos que esto no es un swing

  /* ── UMBRALES ──────────────────────────────────────────────────────────────
     Cada métrica tiene tres rangos anidados: ok ⊂ leve ⊂ moderado.
     Fuera de "moderado" es "severo". -99 / 99 = sin límite por ese lado. */
  var UMBRALES = {
    /* De frente (face-on) */
    sway_top:            { ok: [-99, 12], leve: [-99, 20], moderado: [-99, 30] },   // % torso hacia atrás
    pelvis_impacto:      { ok: [8, 40],   leve: [3, 48],   moderado: [-3, 58] },    // % torso hacia el target
    cabeza_top:          { ok: [-99, 6],  leve: [-99, 10], moderado: [-99, 16] },   // % torso hacia el target
    inclinacion_top:     { ok: [-99, 2],  leve: [-99, 6],  moderado: [-99, 12] },   // ° hacia el target
    inclinacion_impacto: { ok: [-40, -12], leve: [-46, -7], moderado: [-52, -2] },  // ° (negativo = lejos del target)
    manos_impacto:       { ok: [4, 40],   leve: [-2, 48],  moderado: [-10, 60] },   // % torso hacia el target
    cadera_lidera_ms:    { ok: [-400, 60], leve: [-400, 110], moderado: [-400, 170] }, // ms respecto del top
    /* Línea de tiro (down-the-line) */
    early_extension:     { ok: [-99, 5],  leve: [-99, 9],  moderado: [-99, 15] },   // % torso hacia la bola
    perdida_columna:     { ok: [-99, 5],  leve: [-99, 9],  moderado: [-99, 14] },   // ° perdidos
    /* v1.5 · PISO AGREGADO. Antes esta medición solo miraba hacia arriba
       (manos por fuera = over the top) y cualquier valor negativo pasaba
       como bueno. Pero el lado negativo tiene nombre propio en el catálogo:
       path interno excesivo (stuck). El piso es el espejo del techo:
       PROVISIONAL, pendiente de que Nico lo defina. */
    manos_afuera_bajada: { ok: [-4, 4],   leve: [-10, 10], moderado: [-18, 18] }, // % torso hacia afuera
    /* Ambas vistas */
    cabeza_vertical:     { ok: [-6, 6],   leve: [-10, 10], moderado: [-16, 16] },   // % torso (+ = sube)
    tempo:               { ok: [2.5, 3.6], leve: [2.1, 4.2], moderado: [1.7, 5.0] }, // backswing : bajada

    /* ── v1.5 · MEDICIONES NUEVAS ───────────────────────────────────────────
       SIN RANGO DEFINIDO TODAVÍA. El motor calcula y reporta el número, pero
       no dice si está bien o mal, porque nadie ha definido qué es "bien".
       No invento un rango: Nico tiene que ver estos números en swings reales
       de jugadores de nivel conocido y recién ahí fijarlos. Hasta entonces
       estas mediciones salen como dato, sin veredicto.
       La única con rango es el orden de la secuencia, porque su rango es
       lógico y no una opinión: lo correcto es que los dos pasos estén en
       orden (pelvis antes que torso, torso antes que manos). */
    codo_despegado:      null,
    ancho_bajada:        null,
    muneca_top:          null,
    pelvis_frena:        null,
    orden_secuencia:     { ok: [2, 2], leve: [2, 2], moderado: [1, 2] }, // pasos en orden, de 2

    /* ── v1.6 ───────────────────────────────────────────────────────────── */
    /* Única con rango de origen externo: el proyecto abierto de análisis de
       swing en el navegador publica 155-180° para el codo de adelante en el
       top. NO es de Nico: hay que validarlo igual. */
    brazo_top:           { ok: [155, 180], leve: [145, 190], moderado: [130, 200] }, // grados

    radio_temprano:      null,   // casting: el arco se estira antes del impacto
    talon_atras_ms:      null,   // negative footwork: cuándo despega el talón
    x_factor:            null,   // hombros menos pelvis en el top
    rodillas_impacto:    null,   // flexión perdida entre el setup y el impacto
    equilibrio_finish:   null    // cadera sobre los tobillos al terminar
  };

  var PILAR = { cara: 'WC', path: 'KS', lowpoint: 'BT', secuencia: 'KS',
                postura: 'BT', ground: 'GF', conexion: 'KS', distancia: 'WC' };

  /* Definición de cada métrica: qué componente evalúa y cómo se lee */
  var DEF = {
    sway_top: {
      nombre: 'Sway en el backswing', componente: 'ground', unidad: 'pct', confianza: 'alta',
      alto: 'la pelvis se desplaza hacia atrás en vez de rotar (sway)'
    },
    pelvis_impacto: {
      nombre: 'Pelvis hacia el target al impacto', componente: 'ground', unidad: 'pct', confianza: 'alta',
      bajo: 'la pelvis no llega adelante al impacto (hanging back)',
      alto: 'la pelvis se desliza de más hacia el target (slide)'
    },
    cabeza_top: {
      nombre: 'Cabeza hacia el target en el top', componente: 'postura', unidad: 'pct', confianza: 'alta',
      alto: 'la cabeza se va hacia el target en el backswing (patrón de reverse pivot)'
    },
    inclinacion_top: {
      nombre: 'Inclinación de columna en el top', componente: 'postura', unidad: 'grados', confianza: 'media',
      alto: 'el torso se inclina hacia el target en el top (reverse spine)'
    },
    inclinacion_impacto: {
      nombre: 'Side bend al impacto', componente: 'lowpoint', unidad: 'grados', confianza: 'media',
      bajo: 'el torso se inclina de más hacia atrás al impacto (hanging back, low point atrás)',
      alto: 'falta inclinación lateral al impacto: el torso queda vertical o hacia el target'
    },
    manos_impacto: {
      nombre: 'Manos adelante al impacto (shaft lean aprox.)', componente: 'cara', unidad: 'pct', confianza: 'media',
      bajo: 'las manos llegan atrasadas al impacto (posible flip / pérdida de shaft lean)',
      alto: 'las manos llegan muy adelantadas al impacto'
    },
    cadera_lidera_ms: {
      nombre: 'Inicio de la bajada: pelvis respecto del top', componente: 'secuencia', unidad: 'ms', confianza: 'media',
      alto: 'la pelvis empieza a moverse al target tarde: la bajada la inician brazos/torso'
    },
    early_extension: {
      nombre: 'Early extension (pelvis hacia la bola)', componente: 'postura', unidad: 'pct', confianza: 'alta',
      alto: 'la pelvis se acerca a la bola en la bajada (early extension)'
    },
    perdida_columna: {
      nombre: 'Pérdida del ángulo de columna al impacto', componente: 'postura', unidad: 'grados', confianza: 'alta',
      alto: 'el jugador se levanta: pierde la inclinación hacia adelante (standing up)'
    },
    manos_afuera_bajada: {
      nombre: 'Manos hacia afuera al inicio de la bajada', componente: 'path', unidad: 'pct', confianza: 'media',
      alto: 'las manos salen hacia la bola al bajar (patrón over-the-top)'
    },
    cabeza_vertical: {
      nombre: 'Movimiento vertical de la cabeza al impacto', componente: 'postura', unidad: 'pct', confianza: 'alta',
      bajo: 'la cabeza baja al impacto (dip)',
      alto: 'la cabeza sube al impacto (se levanta)'
    },
    brazo_top: {
      nombre: 'Extensión del brazo de adelante en el top', componente: 'conexion',
      unidad: 'grados', confianza: 'media',
      bajo: 'el brazo de adelante se dobla en el top y pierde ancho'
    },
    radio_temprano: {
      nombre: 'El arco se estira antes del impacto (casting)', componente: 'secuencia',
      unidad: 'porcentaje', confianza: 'baja', sinRango: true,
      alto: 'los brazos ya están estirados antes de llegar a la pelota (casting)'
    },
    talon_atras_ms: {
      nombre: 'Despegue del talón de atrás respecto del impacto', componente: 'ground',
      unidad: 'ms', confianza: 'baja', sinRango: true,
      bajo: 'el talón de atrás despega muy temprano',
      alto: 'el talón de atrás se queda pegado al suelo'
    },
    x_factor: {
      nombre: 'X-factor: hombros menos pelvis en el top', componente: 'secuencia',
      unidad: 'grados', confianza: 'media', sinRango: true,
      bajo: 'poca separación entre hombros y pelvis en el top'
    },
    rodillas_impacto: {
      nombre: 'Flexión de rodillas perdida al impacto', componente: 'postura',
      unidad: 'grados', confianza: 'media', sinRango: true,
      alto: 'las rodillas se estiran al impacto'
    },
    equilibrio_finish: {
      nombre: 'Equilibrio en el finish', componente: 'ground',
      unidad: 'pct', confianza: 'media', sinRango: true,
      alto: 'el peso queda adelantado respecto de los pies al terminar',
      bajo: 'el peso queda atrasado respecto de los pies al terminar'
    },
    codo_despegado: {
      nombre: 'Codo de adelante separado del cuerpo (P3)', componente: 'conexion',
      unidad: 'pct', confianza: 'media', sinRango: true,
      alto: 'el brazo de adelante se despega del torso en la subida (disconnection)'
    },
    ancho_bajada: {
      nombre: 'Ancho de la bajada respecto de la subida', componente: 'conexion',
      unidad: 'porcentaje', confianza: 'media', sinRango: true,
      bajo: 'las manos bajan más pegadas al cuerpo de lo que subieron (narrow downswing)'
    },
    muneca_top: {
      nombre: 'Ángulo de la muñeca de adelante en el top', componente: 'cara',
      unidad: 'grados', confianza: 'baja', sinRango: true,
      alto: 'la muñeca de adelante se quiebra hacia atrás (cupping)',
      bajo: 'la muñeca de adelante se arquea de más (bowing)'
    },
    pelvis_frena: {
      nombre: 'Rotación de pelvis al impacto respecto de su máximo', componente: 'secuencia',
      unidad: 'porcentaje', confianza: 'media', sinRango: true,
      bajo: 'la pelvis deja de rotar antes del impacto (pivot stall)'
    },
    orden_secuencia: {
      nombre: 'Orden de la secuencia: pelvis, torso, manos', componente: 'secuencia',
      unidad: 'pasos', confianza: 'media',
      bajo: 'los segmentos no aceleran en el orden correcto (secuencia invertida)'
    },
    tempo: {
      /* v1.5 · interno: el tempo es una CARACTERÍSTICA del jugador, no un
         defecto. Cada swing tiene el suyo. Se mide y se guarda para la
         plataforma, pero no se le muestra al jugador como si fuera una falla. */
      interno: true,
      nombre: 'Tempo backswing : bajada', componente: 'secuencia', unidad: 'ratio', confianza: 'media',
      bajo: 'backswing apurado respecto de la bajada',
      alto: 'backswing muy lento o bajada sin aceleración'
    }
  };

  /* Fases. "orden" es la posición canónica en extractedFrames (ver cabecera) */
  var FASES = [
    { id: 'P1',  etiqueta: 'P1 Setup/Address',          orden: 0 },
    { id: 'P2',  etiqueta: 'P2 Takeaway',               orden: 1 },
    { id: 'P3',  etiqueta: 'P3 Mitad del backswing',    orden: 6 },
    { id: 'P4',  etiqueta: 'P4 Top del backswing',      orden: 2 },
    { id: 'P5',  etiqueta: 'P5 Transición/Bajada',      orden: 3 },
    { id: 'P6',  etiqueta: 'P6 Pre-impacto',            orden: 7 },
    { id: 'P7',  etiqueta: 'P7 Impacto',                orden: 4 },
    { id: 'P8',  etiqueta: 'P8 Release',                orden: 8 },
    { id: 'P10', etiqueta: 'P10 Finish',                orden: 5 }
  ];

  /* v1.5 · Se eliminan las etiquetas de gravedad (leve/moderado/severo).
     Una medición solo puede estar DENTRO o FUERA del rango bueno, y qué tan
     fuera lo dice un número continuo (ver distanciaNormalizada). Las etiquetas
     eran el dato más inventado del sistema: ni Sportsbox ni Onform publican
     bandas de gravedad, y bucketizar un número continuo pierde información
     (14% y 11% caían en el mismo balde). */
  var NIVELES = ['ok', 'fuera'];
  var NIVEL_TXT = { ok: 'en rango', fuera: 'fuera de rango',
                    sin_rango: 'sin rango definido', no_evaluable: 'no evaluable' };


  /* ═════════════════════════════════════════════════════════════════════════
     UTILIDADES GEOMÉTRICAS
     ═════════════════════════════════════════════════════════════════════════ */
  function mid(a, b) { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
  function dist(a, b) { var dx = a.x - b.x, dy = a.y - b.y; return Math.sqrt(dx * dx + dy * dy); }
  function deg(r) { return r * 180 / Math.PI; }
  function sign(v) { return v > 0 ? 1 : v < 0 ? -1 : 0; }
  function r1(v) { return Math.round(v * 10) / 10; }
  /* v1.5 · distancia perpendicular de un punto a la recta que pasa por a y b */
  function distARecta(p, a, b) {
    var vx = b.x - a.x, vy = b.y - a.y;
    var L = Math.sqrt(vx * vx + vy * vy);
    if (!(L > 0)) return dist(p, a);
    return Math.abs((p.x - a.x) * vy - (p.y - a.y) * vx) / L;
  }
  /* v1.5 · ángulo entre dos vectores, con signo según el producto cruz */
  function anguloFirmado(ax, ay, bx, by) {
    var cruz = ax * by - ay * bx, punto = ax * bx + ay * by;
    return deg(Math.atan2(cruz, punto));
  }
  function mediana(arr) {
    var a = arr.filter(function (x) { return isFinite(x); }).slice().sort(function (p, q) { return p - q; });
    if (!a.length) return NaN;
    var m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }


  /* ═════════════════════════════════════════════════════════════════════════
     SERIE TEMPORAL A PARTIR DE LAS MUESTRAS DE POSE
     muestras: [{ t: segundos, lm: [33 × {x,y,v}] en PÍXELES | null }]
     ═════════════════════════════════════════════════════════════════════════ */
  /* VIS_IDX decide qué tan "visible" está el jugador y de eso depende que una
     medición sea evaluable o no. NO se toca: cambiarlo cambiaría qué análisis
     se consideran válidos en todos los videos anteriores. */
  var VIS_IDX = [0, 11, 12, 15, 16, 23, 24];

  /* Punto seguro: si el modelo no entregó ese landmark, devuelve el de
     respaldo en vez de romper. */
  function pt(lm, i, respaldo) {
    var p = lm[i];
    if (!p || !isFinite(p.x) || !isFinite(p.y)) return respaldo;
    return { x: p.x, y: p.y };
  }

  function derivar(lm) {
    var v = 0;
    VIS_IDX.forEach(function (k) { v += (lm[k].v == null ? 1 : lm[k].v); });
    var manos   = mid(lm[15], lm[16]);
    var pelvis  = mid(lm[23], lm[24]);
    var hombros = mid(lm[11], lm[12]);
    return {
      /* ─── lo que ya existía, sin cambios ─── */
      H:  manos,                         // manos
      HP: pelvis,                        // pelvis
      SH: hombros,                       // hombros
      HD: { x: lm[0].x, y: lm[0].y },    // cabeza (nariz)
      SW: dist(lm[11], lm[12]),          // ancho aparente de hombros
      TT: dist(hombros, pelvis),         // largo de torso
      V:  v / VIS_IDX.length,

      /* ─── v1.4 · puntos individuales ───────────────────────────────
         Antes se leían y se descartaban al promediarlos. Se guardan para
         poder medir disconnection, narrow downswing, cupping, bowing,
         pivot stall, secuencia invertida y las posiciones P3, P5 y P9
         exactas. Ningún cálculo actual los usa todavía. */
      SI: pt(lm, 11, hombros),           // hombro izquierdo
      SD: pt(lm, 12, hombros),           // hombro derecho
      CI: pt(lm, 13, hombros),           // codo izquierdo
      CD: pt(lm, 14, hombros),           // codo derecho
      MI: pt(lm, 15, manos),             // muñeca izquierda
      MD: pt(lm, 16, manos),             // muñeca derecha
      NI: pt(lm, 19, manos),             // nudillo índice izquierdo
      ND: pt(lm, 20, manos),             // nudillo índice derecho
      PI: pt(lm, 23, pelvis),            // cadera izquierda
      PD: pt(lm, 24, pelvis),            // cadera derecha
      RI: pt(lm, 25, pelvis),            // rodilla izquierda
      RD: pt(lm, 26, pelvis),            // rodilla derecha
      TI: pt(lm, 27, pelvis),            // tobillo izquierdo
      TD: pt(lm, 28, pelvis),            // tobillo derecho
      LI: pt(lm, 29, pelvis),            // talón izquierdo
      LD: pt(lm, 30, pelvis),            // talón derecho

      /* Ancho aparente de caderas: con los hombros (SW) permite estimar
         cuánto rota cada segmento visto de frente. */
      HW: dist(lm[23], lm[24])
    };
  }

  var PUNTOS = ['H', 'HP', 'SH', 'HD',
                'SI', 'SD', 'CI', 'CD', 'MI', 'MD', 'NI', 'ND',
                'PI', 'PD', 'RI', 'RD', 'TI', 'TD', 'LI', 'LD'];
  var ESCALARES = ['SW', 'TT', 'V', 'HW'];

  function construirSerie(muestras) {
    var t = [], d = [], lm = [], wlm = [], det = [];
    muestras.forEach(function (m) {
      t.push(m.t); lm.push(m.lm || null);
      wlm.push(m.wlm || null);           // v1.4 · 3D en metros, crudo
      d.push(m.lm ? derivar(m.lm) : null);
      det.push(!!m.lm);
    });
    var n = t.length;
    var detectados = det.filter(Boolean).length;
    if (detectados < 4) return null;

    /* Rellenar huecos por interpolación lineal en el tiempo */
    for (var i = 0; i < n; i++) {
      if (d[i]) continue;
      var a = i - 1; while (a >= 0 && !det[a]) a--;
      var b = i + 1; while (b < n && !det[b]) b++;
      if (a < 0 && b >= n) return null;
      if (a < 0) { d[i] = d[b]; continue; }
      if (b >= n) { d[i] = d[a]; continue; }
      var f = (t[i] - t[a]) / ((t[b] - t[a]) || 1);
      var o = {};
      PUNTOS.forEach(function (k) {
        o[k] = { x: d[a][k].x + (d[b][k].x - d[a][k].x) * f, y: d[a][k].y + (d[b][k].y - d[a][k].y) * f };
      });
      ESCALARES.forEach(function (k) { o[k] = d[a][k] + (d[b][k] - d[a][k]) * f; });
      o.V = 0; // los rellenados no cuentan como visibles
      d[i] = o;
    }

    /* Suavizado centrado de 3 muestras (quita el temblor del detector) */
    var S = { t: t, lm: lm, wlm: wlm, det: det, n: n };
    PUNTOS.forEach(function (k) {
      S[k] = d.map(function (_, j) {
        var x = 0, y = 0, c = 0;
        for (var q = Math.max(0, j - 1); q <= Math.min(n - 1, j + 1); q++) { x += d[q][k].x; y += d[q][k].y; c++; }
        return { x: x / c, y: y / c };
      });
    });
    ESCALARES.forEach(function (k) {
      S[k] = d.map(function (_, j) {
        if (k === 'V') return d[j].V;
        var s = 0, c = 0;
        for (var q = Math.max(0, j - 1); q <= Math.min(n - 1, j + 1); q++) { s += d[q][k]; c++; }
        return s / c;
      });
    });
    S.escala = mediana(S.TT);
    S.tasaDeteccion = detectados / n;
    return S;
  }

  function velocidades(S) {
    var v = [];
    for (var i = 0; i < S.n; i++) {
      var a = Math.max(0, i - 1), b = Math.min(S.n - 1, i + 1);
      var dt = S.t[b] - S.t[a];
      v.push(dt > 0 ? dist(S.H[a], S.H[b]) / dt / S.escala : 0);
    }
    return v;
  }


  /* ═════════════════════════════════════════════════════════════════════════
     DETECCIÓN DE FASES
     Usa la trayectoria de las manos (punto medio de las muñecas):
       · Pico de velocidad    → la bajada
       · Manos más altas antes del pico → Top (P4)
       · Último momento quieto antes del backswing → Setup (P1)
       · Manos de vuelta más cerca de su posición de setup → Impacto (P7)
       · Primer momento quieto después del impacto → Finish (P10)
     El resto de las posiciones sale por fracción del arco recorrido.
     ═════════════════════════════════════════════════════════════════════════ */
  function detectarFases(S) {
    if (!S || S.n < 8 || !(S.escala > 0)) return null;
    var v = velocidades(S);
    var iPeak = 0;
    for (var i = 1; i < S.n; i++) if (v[i] > v[iPeak]) iPeak = i;
    var vMax = v[iPeak];
    if (!(vMax >= VEL_MIN_SWING)) return null;
    var tPeak = S.t[iPeak];

    /* Top: manos más altas (y mínima) en los 1,8 s antes del pico */
    var iTop = -1, yMin = Infinity;
    for (i = 0; i <= iPeak; i++) {
      if (S.t[i] >= tPeak - 1.8 && S.H[i].y < yMin) { yMin = S.H[i].y; iTop = i; }
    }
    if (iTop < 1 || iTop >= iPeak) return null;

    /* Pico de velocidad del backswing (para caminar hacia atrás desde ahí) */
    var iBack = -1, vb = 0;
    for (i = 0; i < iTop; i++) {
      if (S.t[i] >= S.t[iTop] - 1.6 && v[i] > vb) { vb = v[i]; iBack = i; }
    }
    if (iBack < 0 || vb < 0.08 * vMax) return null;

    var quieto = Math.max(0.10 * vMax, 0.6);
    var iA = iBack;
    while (iA > 0 && v[iA] >= quieto) iA--;
    /* Afinar el inicio del takeaway por desplazamiento (más preciso que la
       velocidad, que tarda en subir porque el takeaway parte lento) */
    var iQ = iA;
    for (i = iA; i >= 0 && S.t[i] >= S.t[iA] - 0.5; i--) if (v[i] < v[iQ]) iQ = i;
    iA = iQ;
    for (i = iQ; i < iTop; i++) {
      if (dist(S.H[i], S.H[iQ]) > 0.02 * S.escala) break;
      iA = i;
    }

    /* Debe haber un backswing de verdad: manos suben al menos medio torso */
    if ((S.H[iA].y - S.H[iTop].y) < 0.5 * S.escala) return null;

    /* Impacto: manos de vuelta lo más cerca de su posición de setup */
    var Ha = S.H[iA], iImp = -1, dmin = Infinity;
    for (i = iTop + 1; i < S.n; i++) {
      if (S.t[i] > S.t[iTop] + 0.75 || S.t[i] > tPeak + 0.25) break;
      var dd = dist(S.H[i], Ha);
      if (dd < dmin) { dmin = dd; iImp = i; }
    }
    if (iImp < 0) return null;

    /* Finish */
    var iFin = S.n - 1;
    for (i = iImp + 1; i < S.n; i++) {
      var dtI = S.t[i] - S.t[iImp];
      if (dtI > 1.4) { iFin = i; break; }
      if (dtI >= 0.45 && v[i] < quieto && (i + 1 >= S.n || v[i + 1] < quieto)) { iFin = i; break; }
    }
    if (iFin <= iImp) iFin = Math.min(S.n - 1, iImp + 1);

    var idx = {
      P1: iA,
      P2: porArco(S, iA, iTop, 0.22),
      P3: porArco(S, iA, iTop, 0.60),
      P4: iTop,
      P5: porArco(S, iTop, iImp, 0.40),
      P6: porArco(S, iTop, iImp, 0.80),
      P7: iImp,
      P8: porArco(S, iImp, iFin, 0.30),
      P9: porArco(S, iImp, iFin, 0.65),
      P10: iFin
    };

    /* v1.5 · P3, P5 y P9 por geometría real en vez de por fracción del arco.
       Cada una solo se reemplaza si el cruce es creíble y si no rompe el
       orden cronológico; si no, se queda la estimación de siempre. */
    var F0 = { idx: idx };
    var lead = ladoAdelante(S, F0);
    var trail = lead === 'I' ? 'D' : 'I';
    var exactas = {
      P3: brazoParalelo(S, iA,   iTop, lead),
      P5: brazoParalelo(S, iTop, iImp, lead),
      P9: brazoParalelo(S, iImp, iFin, trail)
    };
    var geometricas = {};
    ['P3', 'P5', 'P9'].forEach(function (k) {
      var v = exactas[k];
      if (v == null) { geometricas[k] = false; return; }
      var min = k === 'P3' ? iA : (k === 'P5' ? iTop : iImp);
      var max = k === 'P3' ? iTop : (k === 'P5' ? iImp : iFin);
      if (v < min || v > max) { geometricas[k] = false; return; }
      idx[k] = v; geometricas[k] = true;
    });

    return { idx: idx, vMax: vMax, iPeak: iPeak, lado: lead, geometricas: geometricas };
  }

  /* ── v1.5 · BRAZO PARALELO AL SUELO ─────────────────────────────────────
     P3, P5 y P9 se definen por el brazo paralelo al suelo. Antes P3 y P5 se
     estimaban como "60% y 40% del arco recorrido", que es una aproximación
     arbitraria. Esto las calcula de verdad: busca, dentro del tramo, el
     cuadro donde el hombro y la muñeca de ese brazo están a la misma altura.

     OJO: esto CAMBIA el valor de manos_afuera_bajada, que usa P3 y P5. El
     valor nuevo es más correcto, pero no es comparable con los guardados
     antes de v1.5.

     Si no encuentra un cruce creíble devuelve null y el llamador usa la
     fracción de arco de siempre. */
  function brazoParalelo(S, i0, i1, lado) {
    var SS = S['S' + lado], MM = S['M' + lado];
    if (!SS || !MM || i1 <= i0) return null;
    var mejor = -1, min = Infinity;
    for (var i = i0; i <= i1; i++) {
      if (!SS[i] || !MM[i]) continue;
      var dy = Math.abs(MM[i].y - SS[i].y);
      if (dy < min) { min = dy; mejor = i; }
    }
    /* El cruce tiene que ser real: menos de un 15% del torso de diferencia */
    if (mejor < 0 || !(S.escala > 0) || min > 0.15 * S.escala) return null;
    return mejor;
  }

  function porArco(S, i0, i1, frac) {
    if (i1 <= i0) return i0;
    var tot = 0, k;
    for (k = i0 + 1; k <= i1; k++) tot += dist(S.H[k - 1], S.H[k]);
    if (!(tot > 0)) return i0;
    var acc = 0;
    for (k = i0 + 1; k <= i1; k++) {
      acc += dist(S.H[k - 1], S.H[k]);
      if (acc >= frac * tot) return k;
    }
    return i1;
  }


  /* ═════════════════════════════════════════════════════════════════════════
     VISTA (de frente / línea de tiro) Y DIRECCIONES
     ═════════════════════════════════════════════════════════════════════════ */
  function detectarVista(S, F) {
    var i0 = F.idx.P1, vals = [];
    for (var i = Math.max(0, i0 - 3); i <= Math.min(S.n - 1, i0 + 3); i++) vals.push(S.SW[i] / S.TT[i]);
    var ratio = mediana(vals);
    var vista = null, confianza = 'baja';
    if (ratio >= 0.55) { vista = 'face'; confianza = ratio >= 0.65 ? 'alta' : 'media'; }
    else if (ratio <= 0.42) { vista = 'dtl'; confianza = ratio <= 0.32 ? 'alta' : 'media'; }
    return { vista: vista, confianza: confianza, ratio: r1(ratio * 100) / 100 };
  }

  /* ── v1.5 · QUÉ LADO ES EL DE ADELANTE ──────────────────────────────────
     Para un diestro el lado de adelante es el izquierdo; para un zurdo, el
     derecho. Lo autoritativo es el perfil del jugador (mano_dominante), que
     mgl-fase-a.js deja en window.MGL_MANO. Si no está, se deduce del grip:
     en el agarre la mano de atrás va MÁS ABAJO en el palo, así que en el
     setup la muñeca de adelante queda más arriba en la imagen (menor y).
     Devuelve 'I' (izquierdo) o 'D' (derecho). */
  function ladoAdelante(S, F) {
    var mano = (typeof window !== 'undefined' && window.MGL_MANO) || null;
    if (mano === 'diestro') return 'I';
    if (mano === 'zurdo')   return 'D';
    var a = F.idx.P1;
    if (!S.MI || !S.MD || !S.MI[a] || !S.MD[a]) return 'I';
    return (S.MI[a].y <= S.MD[a].y) ? 'I' : 'D';
  }

  /* Face-on: +1 si el target está hacia la derecha de la imagen */
  function direccionTarget(S, F) {
    var a = F.idx.P1;
    var s = (S.H[F.idx.P10].x - S.H[a].x) - (S.H[F.idx.P4].x - S.H[a].x);
    return sign(s) || 1;
  }
  /* Down-the-line: +1 si la bola está hacia la derecha de la imagen */
  function direccionBola(S, F) {
    var a = F.idx.P1;
    return sign(S.H[a].x - S.HP[a].x) || 1;
  }


  /* ═════════════════════════════════════════════════════════════════════════
     MEDICIONES
     ═════════════════════════════════════════════════════════════════════════ */
  function clasificar(valor, spec) {
    return (valor >= spec.ok[0] && valor <= spec.ok[1]) ? 'ok' : 'fuera';
  }

  /* ── QUÉ TAN FUERA DEL RANGO ─────────────────────────────────────────────
     Devuelve un número sin unidad, para poder comparar mediciones que están
     en grados, en porcentaje de torso o en una razón de tiempos.

     0      = dentro del rango bueno
     1      = justo en el borde de lo que antes se llamaba "moderado"
     1.8    = casi el doble de esa distancia

     La escala de cada medición sale de sus propios umbrales: la distancia
     entre el borde del rango bueno y el borde de "moderado". Así no se
     inventa ninguna referencia nueva: se reusa la información que ya estaba
     en UMBRALES, pero como escala en vez de como etiqueta.

     Si una medición no tiene borde por ese lado (los -99 / 99), no hay escala
     posible y se devuelve null: el número se reporta sin distancia. */
  function distanciaNormalizada(valor, spec) {
    if (!isFinite(valor)) return null;
    if (valor >= spec.ok[0] && valor <= spec.ok[1]) return 0;

    var porAbajo = valor < spec.ok[0];
    var bordeOk  = porAbajo ? spec.ok[0] : spec.ok[1];
    var bordeMod = porAbajo ? spec.moderado[0] : spec.moderado[1];

    /* Sin borde real por ese lado no hay con qué escalar */
    if (!isFinite(bordeMod) || Math.abs(bordeMod) >= 99 || bordeMod <= -400) return null;

    var escala = Math.abs(bordeMod - bordeOk);
    if (!(escala > 0)) return null;
    return r1(Math.abs(valor - bordeOk) / escala);
  }

  function textoUnidad(valor, unidad, torsoCm) {
    if (unidad === 'pct') {
      /* v1.5 · con el torso real del jugador si lo tenemos; si no, el
         supuesto de 50 cm que se usaba antes para todos. */
      var cm = Math.round(Math.abs(valor) / 100 * (torsoCm || 50));
      return Math.round(valor) + '% del torso (≈' + cm + ' cm)';
    }
    if (unidad === 'grados') return Math.round(valor) + '°';
    if (unidad === 'ms') return (valor > 0 ? '+' : '') + Math.round(valor) + ' ms';
    if (unidad === 'ratio') return (Math.round(valor * 10) / 10) + ':1';
    if (unidad === 'pasos') return Math.round(valor) + ' de 2 en orden';
    if (unidad === 'porcentaje') return Math.round(valor) + '%';
    return String(valor);
  }
  function textoRango(spec, unidad) {
    var lo = spec.ok[0], hi = spec.ok[1];
    /* v1.6 · el orden de la secuencia no es un porcentaje: decía
       "ideal entre 2% y 2%", que no significa nada. */
    if (unidad === 'pasos') return 'ideal: los ' + hi + ' pasos en orden';
    function f(v) {
      if (unidad === 'ratio') return (Math.round(v * 10) / 10) + ':1';
      if (unidad === 'grados') return v + '°';
      if (unidad === 'ms') return v + ' ms';
      return v + '%';
    }
    if (lo === hi) return 'ideal ' + f(lo);
    if (lo <= -99 || lo <= -400) return 'ideal ≤ ' + f(hi);
    if (hi >= 99) return 'ideal ≥ ' + f(lo);
    return 'ideal entre ' + f(lo) + ' y ' + f(hi);
  }

  /* v1.5 · Largo real del torso del jugador, en centímetros.
     Antes los cm se calculaban asumiendo 50 cm de torso PARA TODO EL MUNDO
     (la línea `valor * 0.5`). Con los worldLandmarks que el motor guarda
     desde v1.4 tenemos la medida real en metros, así que el centímetro que
     ve cada jugador es el suyo. Si no hay worldLandmarks (navegador que no
     los entrega, o detección fallida), devuelve null y se usa el supuesto
     de siempre. */
  function torsoRealCm(S) {
    if (!S || !S.wlm) return null;
    var largos = [];
    for (var i = 0; i < S.n; i++) {
      var w = S.wlm[i];
      if (!w || !w[11] || !w[12] || !w[23] || !w[24]) continue;
      var hx = (w[11].x + w[12].x) / 2, hy = (w[11].y + w[12].y) / 2, hz = (w[11].z + w[12].z) / 2;
      var px = (w[23].x + w[24].x) / 2, py = (w[23].y + w[24].y) / 2, pz = (w[23].z + w[24].z) / 2;
      var d = Math.sqrt((hx - px) * (hx - px) + (hy - py) * (hy - py) + (hz - pz) * (hz - pz));
      if (isFinite(d) && d > 0.20 && d < 0.90) largos.push(d * 100); // 20–90 cm: fuera de ahí es error
    }
    if (largos.length < 4) return null;
    return Math.round(mediana(largos));
  }

  /* ═══════════════════════════════════════════════════════════════════════
     v1.5 · MEDICIONES NUEVAS
     Todas usan los puntos individuales que v1.4 empezó a guardar.
     Ninguna tiene rango definido todavía: reportan el número y nada más.
     ═══════════════════════════════════════════════════════════════════════ */

  /* Codo de adelante separado del cuerpo, en P3 (disconnection).
     Distancia perpendicular del codo al eje del torso, en % del torso. */
  function codoDespegado(S, F, lado) {
    var i = F.idx.P3, C = S['C' + lado];
    if (!C || !C[i] || !(S.escala > 0)) return NaN;
    return distARecta(C[i], S.SH[i], S.HP[i]) / S.escala * 100;
  }

  /* Ancho de la bajada respecto de la subida (narrow downswing).
     100% = baja igual de ancho que subió. Menos = baja más pegado. */
  function anchoBajada(S, F) {
    var i3 = F.idx.P3, i5 = F.idx.P5;
    if (!(S.escala > 0)) return NaN;
    var subida = distARecta(S.H[i3], S.SH[i3], S.HP[i3]);
    var bajada = distARecta(S.H[i5], S.SH[i5], S.HP[i5]);
    if (!(subida > 0.02 * S.escala)) return NaN;
    return bajada / subida * 100;
  }

  /* Ángulo de la muñeca de adelante en el top (cupping / bowing).
     Entre el antebrazo (codo→muñeca) y la mano (muñeca→nudillo índice).
     0 = muñeca recta. Positivo = cupping (se quiebra hacia atrás).
     Negativo = bowing (se arquea).

     OJO CON EL SIGNO: la magnitud y la simetría están comprobadas con el
     swing sintético, pero CUÁL de los dos lados es cupping y cuál es bowing
     no se puede validar sin un video real donde ya sepamos la respuesta.
     Si en el primer video real sale al revés, se invierte el signo acá y
     listo. Hasta entonces, esta medición dice cuánto se quiebra la muñeca,
     y hacia qué lado con la reserva anotada. */
  function munecaTop(S, F, lado) {
    var i = F.idx.P4, C = S['C' + lado], M = S['M' + lado], N = S['N' + lado];
    if (!C || !M || !N || !C[i] || !M[i] || !N[i]) return NaN;
    var ax = M[i].x - C[i].x, ay = M[i].y - C[i].y;
    var bx = N[i].x - M[i].x, by = N[i].y - M[i].y;
    if (!(Math.sqrt(ax * ax + ay * ay) > 0) || !(Math.sqrt(bx * bx + by * by) > 0)) return NaN;
    var g = anguloFirmado(ax, ay, bx, by);
    return lado === 'I' ? -g : g;
  }

  /* Serie de rotación de la pelvis, en grados.
     Con worldLandmarks es el ángulo real de la línea de caderas vista desde
     arriba. Sin ellos, cae al ancho aparente de caderas, que es el método
     estándar en 2D pero solo da la magnitud del giro, no su sentido. */
  function rotacionPelvis(S) {
    var out = [], i, w;
    var hay3D = !!S.wlm;
    if (hay3D) {
      for (i = 0; i < S.n; i++) {
        w = S.wlm[i];
        if (!w || !w[23] || !w[24]) { out.push(NaN); continue; }
        out.push(deg(Math.atan2(w[24].z - w[23].z, w[24].x - w[23].x)));
      }
      if (out.filter(function (v) { return isFinite(v); }).length >= 8) return out;
      out = [];
    }
    var ref = mediana(S.HW);
    for (i = 0; i < S.n; i++) {
      var r = (S.HW[i] || 0) / (ref || 1);
      out.push(deg(Math.acos(Math.max(-1, Math.min(1, r)))));
    }
    return out;
  }

  /* Velocidad de rotación de la pelvis al impacto, como % de su máximo
     durante la bajada. Bajo = la pelvis frenó antes de llegar (pivot stall). */
  function pelvisFrena(S, F) {
    var rot = rotacionPelvis(S), i0 = F.idx.P4, i1 = F.idx.P7;
    if (i1 - i0 < 3) return NaN;
    var vel = [], i;
    for (i = i0 + 1; i <= i1; i++) {
      var dt = S.t[i] - S.t[i - 1];
      var dr = Math.abs(rot[i] - rot[i - 1]);
      vel.push(dt > 0 && isFinite(dr) ? dr / dt : NaN);
    }
    var buenas = vel.filter(function (v) { return isFinite(v); });
    if (buenas.length < 3) return NaN;
    var max = Math.max.apply(null, buenas);
    if (!(max > 0)) return NaN;
    /* promedio de los últimos 3 tramos antes del impacto */
    var ult = vel.slice(-3).filter(function (v) { return isFinite(v); });
    if (!ult.length) return NaN;
    var prom = ult.reduce(function (a, b) { return a + b; }, 0) / ult.length;
    return prom / max * 100;
  }

  /* Orden de la secuencia en la bajada: pelvis, torso, manos.
     Devuelve cuántos de los dos pasos están en orden (0, 1 o 2). */
  function ordenSecuencia(S, F) {
    var i0 = F.idx.P4, i1 = F.idx.P7;
    if (i1 - i0 < 4) return NaN;
    var rot = rotacionPelvis(S);
    function picoDe(fn) {
      var mejor = -1, max = -Infinity;
      for (var i = i0 + 1; i <= i1; i++) {
        var dt = S.t[i] - S.t[i - 1];
        if (!(dt > 0)) continue;
        var v = fn(i) / dt;
        if (isFinite(v) && v > max) { max = v; mejor = i; }
      }
      return mejor;
    }
    var pPelvis  = picoDe(function (i) { return Math.abs(rot[i] - rot[i - 1]); });
    var pTorso   = picoDe(function (i) { return Math.abs(S.SW[i] - S.SW[i - 1]); });
    var pManos   = picoDe(function (i) { return dist(S.H[i], S.H[i - 1]); });
    if (pPelvis < 0 || pTorso < 0 || pManos < 0) return NaN;
    var pasos = 0;
    if (pPelvis <= pTorso) pasos++;
    if (pTorso  <= pManos) pasos++;
    return pasos;
  }

  /* ── v1.6 · MEDICIONES ADICIONALES ───────────────────────────────────── */

  /* Ángulo del codo de adelante en el top. 180° = brazo recto. */
  function brazoTop(S, F, lado) {
    var i = F.idx.P4, SS = S['S' + lado], CC = S['C' + lado], MM = S['M' + lado];
    if (!SS || !CC || !MM || !SS[i] || !CC[i] || !MM[i]) return NaN;
    var ax = SS[i].x - CC[i].x, ay = SS[i].y - CC[i].y;
    var bx = MM[i].x - CC[i].x, by = MM[i].y - CC[i].y;
    var la = Math.sqrt(ax * ax + ay * ay), lb = Math.sqrt(bx * bx + by * by);
    if (!(la > 0) || !(lb > 0)) return NaN;
    return deg(Math.acos(Math.max(-1, Math.min(1, (ax * bx + ay * by) / (la * lb)))));
  }

  /* Casting, por el radio del arco. Distancia manos→hombro de adelante en el
     pre-impacto comparada con la del impacto. Cerca de 100% = los brazos ya
     estaban estirados antes de llegar a la bola.
     NO es el ángulo de lag (eso necesita ver la varilla): es la firma
     mecánica del casting medida con el cuerpo. */
  function radioTemprano(S, F, lado) {
    var SS = S['S' + lado];
    if (!SS) return NaN;
    var r6 = dist(S.H[F.idx.P6], SS[F.idx.P6]);
    var r7 = dist(S.H[F.idx.P7], SS[F.idx.P7]);
    if (!(r7 > 0)) return NaN;
    return r6 / r7 * 100;
  }

  /* Negative footwork, por el talón de atrás. Milisegundos entre que el
     talón empieza a despegar y el impacto. Negativo = despegó antes.
     MIDE EL MOVIMIENTO DEL PIE, NO LA FUERZA: una cámara no ve fuerza. */
  function talonAtras(S, F, lado) {
    var trail = lado === 'I' ? 'D' : 'I';
    var LL = S['L' + trail], TT = S['T' + trail];
    if (!LL || !TT || !(S.escala > 0)) return NaN;
    var i0 = F.idx.P1, i1 = F.idx.P10;
    var base = LL[i0].y;
    for (var i = F.idx.P4; i <= i1; i++) {
      if (!LL[i]) continue;
      if ((base - LL[i].y) > 0.04 * S.escala) return (S.t[i] - S.t[F.idx.P7]) * 1000;
    }
    return NaN;
  }

  /* X-factor: cuánto más giraron los hombros que la pelvis en el top.
     En 2D se estima por cuánto se angostó cada ancho aparente respecto del
     setup. Es un indicador de separación, no un goniómetro. */
  function xFactor(S, F) {
    var i0 = F.idx.P1, i4 = F.idx.P4;
    function giro(ancho) {
      var r = (ancho[i4] || 0) / (ancho[i0] || 1);
      return deg(Math.acos(Math.max(-1, Math.min(1, r))));
    }
    if (!S.SW || !S.HW || !(S.SW[i0] > 0) || !(S.HW[i0] > 0)) return NaN;
    return giro(S.SW) - giro(S.HW);
  }

  /* Flexión de rodillas perdida entre el setup y el impacto.
     Positivo = las rodillas se estiraron. */
  function rodillasImpacto(S, F, lado) {
    function ang(i, L) {
      var P = S['P' + L], R = S['R' + L], T = S['T' + L];
      if (!P || !R || !T || !P[i] || !R[i] || !T[i]) return NaN;
      var ax = P[i].x - R[i].x, ay = P[i].y - R[i].y;
      var bx = T[i].x - R[i].x, by = T[i].y - R[i].y;
      var la = Math.sqrt(ax * ax + ay * ay), lb = Math.sqrt(bx * bx + by * by);
      if (!(la > 0) || !(lb > 0)) return NaN;
      return deg(Math.acos(Math.max(-1, Math.min(1, (ax * bx + ay * by) / (la * lb)))));
    }
    var a1 = ang(F.idx.P1, lado), a7 = ang(F.idx.P7, lado);
    if (!isFinite(a1) || !isFinite(a7)) return NaN;
    return a7 - a1;
  }

  /* Equilibrio en el finish: dónde quedó la pelvis respecto del punto medio
     de los tobillos, en % del torso. 0 = justo encima. */
  function equilibrioFinish(S, F) {
    var i = F.idx.P10;
    if (!S.TI || !S.TD || !S.TI[i] || !S.TD[i] || !(S.escala > 0)) return NaN;
    var tob = (S.TI[i].x + S.TD[i].x) / 2;
    return (S.HP[i].x - tob) / S.escala * 100;
  }

  function medir(S, F, vista) {
    var I = F.idx, E = S.escala;
    var out = [];
    var torsoCm = torsoRealCm(S);
    function pct(v) { return v / E * 100; }
    function vis(indices) {
      var m = 1;
      indices.forEach(function (i) { m = Math.min(m, S.V[i]); });
      return m;
    }
    function agregar(id, valor, indices, fase) {
      var def = DEF[id], spec = UMBRALES[id];
      var visible = vis(indices);
      /* v1.5 · spec null = medición sin rango definido todavía. Se reporta el
         número pero no se dice si está bien o mal: eso lo define Nico. */
      var nivel = (!isFinite(valor) || visible < 0.45) ? 'no_evaluable'
                : (!spec ? 'sin_rango' : clasificar(valor, spec));
      var lado = null;
      if (nivel === 'fuera') lado = valor < spec.ok[0] ? 'bajo' : 'alto';
      out.push({
        id: id,
        nombre: def.nombre,
        componente: def.componente,
        pilar: PILAR[def.componente],
        valor: isFinite(valor) ? r1(valor) : null,
        unidad: def.unidad,
        texto: isFinite(valor) ? textoUnidad(valor, def.unidad, torsoCm) : '—',
        nivel: nivel,
        /* v1.5 · qué tan fuera del rango, sin unidad, para poder priorizar */
        distancia: (nivel === 'no_evaluable' || !spec) ? null : distanciaNormalizada(valor, spec),
        /* v1.5 · interno: se guarda pero no se le muestra al jugador */
        interno: !!def.interno,
        /* v1.7 · de qué lado del rango cayó el valor: 'alto', 'bajo' o null.
           Se calculaba y se botaba. Hace falta para saber QUÉ falla comprueba
           la medición: una misma medición puede delatar dos fallas opuestas
           (muñeca copada hacia un lado, arqueada hacia el otro). */
        lado: lado,
        lectura: lado ? (def[lado] || '') : '',
        referencia: spec ? textoRango(spec, def.unidad) : 'rango por definir',
        confianza: visible < 0.6 ? 'baja' : def.confianza,
        fase: fase
      });
    }

    var tTempo = (S.t[I.P4] - S.t[I.P1]) / Math.max(0.001, S.t[I.P7] - S.t[I.P4]);

    if (vista === 'face') {
      var d = direccionTarget(S, F);
      agregar('sway_top', pct((S.HP[I.P4].x - S.HP[I.P1].x) * -d), [I.P1, I.P4], 'P4');
      agregar('pelvis_impacto', pct((S.HP[I.P7].x - S.HP[I.P1].x) * d), [I.P1, I.P7], 'P7');
      agregar('cabeza_top', pct((S.HD[I.P4].x - S.HD[I.P1].x) * d), [I.P1, I.P4], 'P4');
      agregar('inclinacion_top', inclinacionLateral(S, I.P4, d), [I.P4], 'P4');
      agregar('inclinacion_impacto', inclinacionLateral(S, I.P7, d), [I.P7], 'P7');
      agregar('manos_impacto', pct((S.H[I.P7].x - S.H[I.P1].x) * d), [I.P1, I.P7], 'P7');
      agregar('cadera_lidera_ms', caderaLidera(S, F, d), [I.P4, I.P7], 'P5');
    } else {
      var f = direccionBola(S, F);
      agregar('early_extension', pct((S.HP[I.P7].x - S.HP[I.P1].x) * f), [I.P1, I.P7], 'P7');
      agregar('perdida_columna', flexion(S, I.P1, f) - flexion(S, I.P7, f), [I.P1, I.P7], 'P7');
      agregar('manos_afuera_bajada',
        pct(((S.H[I.P5].x - S.HP[I.P5].x) - (S.H[I.P3].x - S.HP[I.P3].x)) * f),
        [I.P3, I.P5], 'P5');
    }
    agregar('cabeza_vertical', pct(S.HD[I.P1].y - S.HD[I.P7].y), [I.P1, I.P7], 'P7');

    /* v1.5 · mediciones nuevas, en ambas vistas. Sin rango definido todavía. */
    var lead = F.lado || 'I';
    agregar('codo_despegado',  codoDespegado(S, F, lead), [I.P3], 'P3');
    agregar('ancho_bajada',    anchoBajada(S, F),         [I.P3, I.P5], 'P5');
    agregar('muneca_top',      munecaTop(S, F, lead),     [I.P4], 'P4');
    agregar('pelvis_frena',    pelvisFrena(S, F),         [I.P4, I.P7], 'P7');
    agregar('orden_secuencia', ordenSecuencia(S, F),      [I.P4, I.P7], 'P5');

    /* v1.6 */
    agregar('brazo_top',         brazoTop(S, F, lead),        [I.P4], 'P4');
    agregar('radio_temprano',    radioTemprano(S, F, lead),   [I.P6, I.P7], 'P6');
    agregar('talon_atras_ms',    talonAtras(S, F, lead),      [I.P4, I.P7], 'P7');
    agregar('x_factor',          xFactor(S, F),               [I.P1, I.P4], 'P4');
    agregar('rodillas_impacto',  rodillasImpacto(S, F, lead), [I.P1, I.P7], 'P7');
    agregar('equilibrio_finish', equilibrioFinish(S, F),      [I.P10], 'P10');
    agregar('tempo', tTempo, [I.P1, I.P4, I.P7], 'P4');
    return out;
  }

  /* Inclinación lateral del torso (face-on). + = hacia el target */
  function inclinacionLateral(S, i, d) {
    return deg(Math.atan2((S.SH[i].x - S.HP[i].x) * d, S.HP[i].y - S.SH[i].y));
  }
  /* Flexión hacia adelante del torso (down-the-line). + = hacia la bola */
  function flexion(S, i, f) {
    return deg(Math.atan2((S.SH[i].x - S.HP[i].x) * f, S.HP[i].y - S.SH[i].y));
  }
  /* Cuándo la pelvis empieza a ir al target, respecto del top (ms) */
  function caderaLidera(S, F, d) {
    var I = F.idx, iMin = I.P1, k;
    for (k = I.P1; k <= I.P7; k++) if (S.HP[k].x * d < S.HP[iMin].x * d) iMin = k;
    for (k = iMin + 1; k <= I.P7; k++) {
      if ((S.HP[k].x - S.HP[iMin].x) * d >= 0.03 * S.escala) return (S.t[k] - S.t[I.P4]) * 1000;
    }
    return NaN;
  }

  function componentesMedidos(metricas) {
    var res = {};
    metricas.forEach(function (m) {
      if (m.nivel === 'no_evaluable' || m.nivel === 'sin_rango' || m.interno) return;
      var prev = res[m.componente];
      if (!prev || NIVELES.indexOf(m.nivel) > NIVELES.indexOf(prev)) res[m.componente] = m.nivel;
    });
    return res;
  }


  /* ═════════════════════════════════════════════════════════════════════════
     MEDIAPIPE
     ═════════════════════════════════════════════════════════════════════════ */
  var _pose = null;
  function cargarPose() {
    if (_pose) return _pose;
    _pose = (async function () {
      var mod = await import(TV_URL);
      var files = await mod.FilesetResolver.forVisionTasks(WASM_URL);
      var ultimo = null;
      for (var m = 0; m < MODELOS.length; m++) {
        var delegados = ES_SAFARI ? ['CPU', 'GPU'] : ['GPU', 'CPU'];
        for (var g = 0; g < delegados.length; g++) {
          try {
            var lm = await mod.PoseLandmarker.createFromOptions(files, {
              baseOptions: { modelAssetPath: MODELOS[m], delegate: delegados[g] },
              runningMode: 'IMAGE',
              numPoses: 1,
              minPoseDetectionConfidence: 0.5,
              minPosePresenceConfidence: 0.5
            });
            console.log('[MGL motor] Detector listo · ' + MODELOS[m].split('/').pop() + ' · ' + delegados[g]);
            return lm;
          } catch (e) { ultimo = e; }
        }
      }
      throw ultimo || new Error('No se pudo cargar el detector de pose');
    })();
    _pose.catch(function () { _pose = null; });
    return _pose;
  }
  /* Igual que cargarPose(), pero se rinde a los 30 s */
  function cargarPoseConLimite() {
    return Promise.race([
      cargarPose(),
      new Promise(function (_, rej) {
        setTimeout(function () { rej(new Error('El detector tardó demasiado en cargar')); }, TIMEOUT_DETECTOR);
      })
    ]);
  }

  function buscar(video, t) {
    return new Promise(function (resolve) {
      if (Math.abs(video.currentTime - t) < 0.0005 && video.readyState >= 2) return resolve(true);
      var listo = false;
      function fin(ok) { if (listo) return; listo = true; video.removeEventListener('seeked', alBuscar); resolve(ok); }
      function alBuscar() { fin(true); }
      video.addEventListener('seeked', alBuscar);
      setTimeout(function () { fin(false); }, 3000);
      try { video.currentTime = t; } catch (e) { fin(false); }
    });
  }

  async function muestrear(video, pose, tiempos, alAvanzar) {
    var W = video.videoWidth, H = video.videoHeight, res = [];
    for (var i = 0; i < tiempos.length; i++) {
      var t = tiempos[i];
      var ok = await buscar(video, t);
      var lm = null, wlm = null;
      if (ok) {
        try {
          var r = pose.detect(video);
          if (r && r.landmarks && r.landmarks[0]) {
            lm = r.landmarks[0].map(function (p) {
              return { x: p.x * W, y: p.y * H, v: p.visibility == null ? 1 : p.visibility };
            });
          }
          /* v1.4 · worldLandmarks. El detector ya los calcula en la misma
             pasada: son coordenadas en METROS, en 3D, con origen en el
             centro de las caderas. Antes se descartaban y solo se usaba la
             proyección plana. No se usan todavía para medir: se guardan
             crudos para las mediciones nuevas. Leerlos no cuesta
             procesamiento adicional. */
          if (r && r.worldLandmarks && r.worldLandmarks[0]) {
            wlm = r.worldLandmarks[0].map(function (p) {
              return { x: p.x, y: p.y, z: p.z,
                       v: p.visibility == null ? 1 : p.visibility };
            });
          }
        } catch (e) { lm = null; wlm = null; }
      }
      res.push({ t: t, lm: lm, wlm: wlm });
      if (alAvanzar && (i % 4 === 0 || i === tiempos.length - 1)) alAvanzar((i + 1) / tiempos.length);
    }
    return res;
  }


  /* ═════════════════════════════════════════════════════════════════════════
     ANÁLISIS COMPLETO DE UN VIDEO
     ═════════════════════════════════════════════════════════════════════════ */
  async function analizarVideo(video, alAvanzar, rango) {
    var dur = video.duration;
    var A = (rango && rango.a > 0) ? rango.a : 0;
    var B = (rango && rango.b > A && rango.b < dur) ? rango.b : dur;
    var W = video.videoWidth, H = video.videoHeight;
    if (!(dur > 0) || !W || !H) return { ok: false, motivo: 'video_ilegible' };
    try { video.pause(); } catch (e) {}

    var pose = await cargarPoseConLimite();
    function avance(base, peso, msg) {
      return function (p) { if (alAvanzar) alAvanzar(base + p * peso, msg); };
    }

    /* 1 · Pasada gruesa sobre todo el clip */
    var paso = Math.max(PASO_GRUESO, (B - A) / MAX_GRUESO), tiempos = [];
    for (var t = A + 0.02; t < B - 0.02; t += paso) tiempos.push(r3(t));
    var gruesas = await muestrear(video, pose, tiempos, avance(0, 0.45, 'Buscando tu swing en el video'));
    var Sg = construirSerie(gruesas);
    if (!Sg) return { ok: false, motivo: 'sin_cuerpo' };
    var Fg = detectarFases(Sg);
    if (!Fg) return { ok: false, motivo: 'sin_swing', tasa: Sg.tasaDeteccion };

    /* 2 · Pasada fina solo sobre el swing */
    var tA = Sg.t[Fg.idx.P1], tTop = Sg.t[Fg.idx.P4], tImp = Sg.t[Fg.idx.P7], tFin = Sg.t[Fg.idx.P10];
    var ini = Math.max(A + 0.01, tA - 0.3), fin = Math.min(B - 0.01, tFin + 0.3);
    var zIni = Math.max(ini, tTop - 0.2), zFin = Math.min(fin, tImp + 0.25);
    var finos = {};
    for (t = ini; t <= fin; t += (t >= zIni && t <= zFin) ? PASO_FINO : PASO_MEDIO) finos[r3(t)] = true;
    gruesas.forEach(function (m) { if (m.t >= ini && m.t <= fin) delete finos[r3(m.t)]; });
    var tf = Object.keys(finos).map(Number).sort(function (a, b) { return a - b; });
    var nuevas = await muestrear(video, pose, tf, avance(0.45, 0.45, 'Midiendo cada cuadro del swing'));
    var todas = nuevas.concat(gruesas.filter(function (m) { return m.t >= ini && m.t <= fin; }))
      .sort(function (a, b) { return a.t - b.t; });

    var S = construirSerie(todas);
    var F = S ? detectarFases(S) : null;
    if (!F) { S = Sg; F = Fg; }

    /* 3 · Vista, mediciones */
    var vistaDet = detectarVista(S, F);
    var vista = vistaDet.vista || (window.cameraAngle === 'dtl' ? 'dtl' : 'face');
    var metricas = medir(S, F, vista);

    /* 4 · Recorte común e imágenes */
    var rect = recorte(S, F, W, H);
    var imagenes = [];
    for (var k = 0; k < FASES.length; k++) {
      var fase = FASES[k], i = F.idx[fase.id];
      if (alAvanzar) alAvanzar(0.9 + 0.1 * k / FASES.length, 'Preparando las imágenes de cada fase');
      await buscar(video, S.t[i]);
      var img = capturar(video, rect, S.lm[i], S, F, i, vista);
      imagenes.push({ fase: fase.id, etiqueta: fase.etiqueta, orden: fase.orden, t: S.t[i],
                      limpio: img.limpio, esqueleto: img.esqueleto });
    }

    var calidad = [];
    if (S.tasaDeteccion < 0.8) calidad.push('el cuerpo no se vio bien en parte del swing');
    if (S.escala < 0.12 * H) calidad.push('el jugador aparece pequeño en el cuadro (cámara lejos)');
    var bajada = (S.t[F.idx.P7] - S.t[F.idx.P4]) * 1000;

    return {
      ok: true,
      version: VERSION,
      modo: 'motor',
      vista: vista,
      vistaDetectada: vistaDet,
      duracion: dur,
      tramo: { a: r3(A), b: r3(B) },
      cuadros: gruesas.length + nuevas.length,
      tasaDeteccion: r1(S.tasaDeteccion * 100),
      fases: FASES.map(function (f) { return { id: f.id, etiqueta: f.etiqueta, t: r3(S.t[F.idx[f.id]]) }; }),
      tiempos: {
        backswing_ms: Math.round((S.t[F.idx.P4] - S.t[F.idx.P1]) * 1000),
        bajada_ms: Math.round(bajada)
      },
      metricas: metricas,
      componentes: componentesMedidos(metricas),
      calidad: calidad,
      imagenes: imagenes,
      rect: rect
    };
  }
  function r3(v) { return Math.round(v * 1000) / 1000; }

  function recorte(S, F, W, H) {
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (var i = F.idx.P1; i <= F.idx.P10; i++) {
      var lm = S.lm[i]; if (!lm) continue;
      lm.forEach(function (p) {
        if (p.v < 0.5) return;
        if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x;
        if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y;
      });
    }
    if (!isFinite(x0)) return { x: 0, y: 0, w: W, h: H };
    var T = S.escala;
    x0 -= 0.85 * T; x1 += 0.85 * T; y0 -= 0.9 * T; y1 += 0.3 * T;
    x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(W, x1); y1 = Math.min(H, y1);
    return { x: Math.round(x0), y: Math.round(y0), w: Math.round(x1 - x0), h: Math.round(y1 - y0) };
  }

  var CONEXIONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24],
                    [23, 25], [25, 27], [24, 26], [26, 28]];

  function capturar(video, rect, lm, S, F, i, vista) {
    var esc = Math.min(1.5, LADO_MAX_IMG / Math.max(rect.w, rect.h));
    var cw = Math.round(rect.w * esc), ch = Math.round(rect.h * esc);
    var c = document.createElement('canvas'); c.width = cw; c.height = ch;
    var g = c.getContext('2d');
    g.drawImage(video, rect.x, rect.y, rect.w, rect.h, 0, 0, cw, ch);
    var limpio = c.toDataURL('image/jpeg', CALIDAD_JPEG);

    function P(p) { return { x: (p.x - rect.x) * esc, y: (p.y - rect.y) * esc }; }
    var lw = Math.max(2, Math.round(cw / 180));

    /* Líneas de referencia del setup (gold, punteadas) */
    var a = F.idx.P1;
    g.save();
    g.setLineDash([6, 6]); g.lineWidth = Math.max(1, lw - 1); g.strokeStyle = 'rgba(212,197,169,0.85)';
    if (vista === 'dtl') {
      var hp = P(S.HP[a]), sh = P(S.SH[a]);
      var dx = sh.x - hp.x, dy = sh.y - hp.y;
      g.beginPath(); g.moveTo(hp.x - dx * 0.6, hp.y - dy * 0.6); g.lineTo(sh.x + dx * 0.6, sh.y + dy * 0.6); g.stroke();
      g.beginPath(); g.moveTo(hp.x - 0.05 * cw * sign(dx || 1), 0); g.lineTo(hp.x - 0.05 * cw * sign(dx || 1), ch); g.stroke();
    } else {
      var hx = P(S.HP[a]).x, hd = P(S.HD[a]);
      g.beginPath(); g.moveTo(hx, 0); g.lineTo(hx, ch); g.stroke();
      g.beginPath(); g.arc(hd.x, hd.y, Math.max(10, S.escala * esc * 0.22), 0, Math.PI * 2); g.stroke();
    }
    g.restore();

    /* Esqueleto del cuadro actual */
    if (lm) {
      g.lineCap = 'round'; g.lineWidth = lw; g.strokeStyle = '#2dd4bf';
      CONEXIONES.forEach(function (cx) {
        var p1 = lm[cx[0]], p2 = lm[cx[1]];
        if (p1.v < 0.4 || p2.v < 0.4) return;
        var q1 = P(p1), q2 = P(p2);
        g.beginPath(); g.moveTo(q1.x, q1.y); g.lineTo(q2.x, q2.y); g.stroke();
      });
      g.fillStyle = '#D4C5A9';
      [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28].forEach(function (k) {
        if (lm[k].v < 0.4) return;
        var q = P(lm[k]);
        g.beginPath(); g.arc(q.x, q.y, lw * 1.1, 0, Math.PI * 2); g.fill();
      });
    }
    return { limpio: limpio, esqueleto: c.toDataURL('image/jpeg', CALIDAD_JPEG) };
  }


  /* ═════════════════════════════════════════════════════════════════════════
     MÉTODO BÁSICO (respaldo si el detector no carga)
     Igual al original, pero respetando la orientación del video.
     ═════════════════════════════════════════════════════════════════════════ */
  async function extraerBasico(video, rango) {
    var W = video.videoWidth, H = video.videoHeight;
    var A = rango ? rango.a : 0, dur = (rango ? rango.b : video.duration) - A;
    var esc = Math.min(1, LADO_MAX_IMG / Math.max(W, H));
    var c = document.createElement('canvas');
    c.width = Math.round(W * esc); c.height = Math.round(H * esc);
    var g = c.getContext('2d'), out = [], negros = 0;
    for (var i = 0; i < 6; i++) {
      var t = A + (dur / 7) * (i + 1);
      var ok = await buscar(video, t);
      var data = '';
      if (ok) {
        try {
          g.drawImage(video, 0, 0, c.width, c.height);
          var px = g.getImageData(c.width / 2 - 20, c.height / 2 - 20, 40, 40).data, s = 0;
          for (var k = 0; k < px.length; k += 4) s += px[k] + px[k + 1] + px[k + 2];
          if (s / (px.length / 4 * 3) < 8) negros++;
          data = c.toDataURL('image/jpeg', CALIDAD_JPEG);
        } catch (e) { negros++; }
      } else negros++;
      out.push({ t: t, data: data });
    }
    return { frames: out, negros: negros };
  }


  /* ═════════════════════════════════════════════════════════════════════════
     HUELLA DEL VIDEO (mismo archivo → mismo análisis)
     ═════════════════════════════════════════════════════════════════════════ */
  async function huella(file) {
    try {
      if (!file || !window.crypto || !crypto.subtle) return null;
      /* Videos grandes (iPhone 4K): se usa el inicio, el final y el tamaño,
         para no cargar cientos de MB en la memoria del teléfono */
      var MB8 = 8 * 1024 * 1024;
      var buf = file.size > 64 * 1024 * 1024
        ? await new Blob([file.slice(0, MB8), file.slice(file.size - MB8), String(file.size)]).arrayBuffer()
        : await file.arrayBuffer();
      var h = await crypto.subtle.digest('SHA-256', buf);
      return Array.prototype.map.call(new Uint8Array(h), function (b) {
        return ('0' + b.toString(16)).slice(-2);
      }).join('');
    } catch (e) { return null; }
  }


  /* ═════════════════════════════════════════════════════════════════════════
     TEXTO PARA CLAUDE
     ═════════════════════════════════════════════════════════════════════════ */
  function bloquePrompt(res) {
    if (!res || res.modo !== 'motor') return '';
    var vistaTxt = res.vista === 'face' ? 'de frente (face-on)' : 'línea de tiro (down-the-line)';
    var s = '\n\n════ EVIDENCIA MEDIDA · MOTOR DE POSE MGL v' + res.version + ' ════\n' +
      'Se procesó el video COMPLETO con detección de pose (33 puntos del cuerpo, ' + res.cuadros +
      ' cuadros, hasta 60 por segundo en la bajada). Las imágenes NO son al azar: son las posiciones ' +
      'del swing detectadas automáticamente. En cada imagen se identifica la fase con su código P.\n\n' +
      'Vista: ' + vistaTxt + (res.vistaDetectada.vista ? ' (detectada automáticamente, confianza ' +
        res.vistaDetectada.confianza + ')' : ' (indicada por el jugador)') + '\n' +
      'Fases (segundo del video): ' + res.fases.map(function (f) {
        return f.id + ' ' + f.t.toFixed(2) + 's';
      }).join(' · ') + '\n' +
      'Duración: backswing ' + res.tiempos.backswing_ms + ' ms · bajada ' + res.tiempos.bajada_ms + ' ms\n\n' +
      'Mediciones (100% del torso ≈ 45–55 cm en un adulto; los cm son aproximados):\n';
    res.metricas.forEach(function (m) {
      /* v1.5 · sin etiqueta de gravedad. En su lugar, qué tan fuera del rango
         está, como número sin unidad: 1.0 es el borde de lo que antes se
         llamaba moderado, 1.8 es casi el doble de esa distancia. */
      var estado = m.nivel === 'no_evaluable' ? 'NO EVALUABLE'
        : m.nivel === 'sin_rango' ? 'SIN RANGO DEFINIDO (dato informativo: no afirmes si está bien o mal)'
        : m.nivel === 'ok' ? 'EN RANGO'
        : 'FUERA DE RANGO' + (m.distancia != null ? ' (' + m.distancia + '× la escala de esta medición)' : '');
      s += '- [' + m.componente + ' · ' + m.pilar + '] ' + m.nombre + ': ' + m.texto +
           ' → ' + estado + ' (' + m.referencia + '; confianza ' + m.confianza +
           ', fase ' + m.fase + ')' +
           (m.interno ? '. CONTEXTO, no es una falla: no se lo menciones al jugador como defecto' : '') +
           (m.lectura ? '. Lectura: ' + m.lectura : '') + '\n';
    });
    var conMedida = Object.keys(res.componentes);
    var sinMedida = ['cara', 'path', 'lowpoint', 'secuencia', 'postura', 'ground', 'conexion', 'distancia']
      .filter(function (c) { return conMedida.indexOf(c) < 0; });
    s += '\nNivel base por componente según lo medido: ' +
      (conMedida.length ? conMedida.map(function (c) { return c + '=' + res.componentes[c]; }).join(', ') : 'ninguno') +
      '\nComponentes SIN medición directa (evalúalos mirando las imágenes): ' + sinMedida.join(', ');
    if (res.calidad.length) s += '\nAdvertencias de calidad: ' + res.calidad.join('; ');
    return s;
  }


  /* ═════════════════════════════════════════════════════════════════════════
     INTERFAZ
     ═════════════════════════════════════════════════════════════════════════ */
  function injectCSS() {
    if (document.getElementById('mgl-motor-css')) return;
    var css =
      '.mgl-fases{grid-template-columns:repeat(auto-fill,minmax(96px,1fr))!important}' +
      '.mgl-fases figure{margin:0;cursor:pointer}' +
      '.mgl-fases img{aspect-ratio:auto!important;height:150px;object-fit:contain!important;background:#000}' +
      '.mgl-toolbar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 10px}' +
      '.mgl-tag{font-family:var(--font-heading);font-size:.72rem;letter-spacing:1px;text-transform:uppercase;' +
        'padding:4px 10px;border-radius:999px;border:1px solid var(--border);color:var(--text-muted)}' +
      '.mgl-toggle{background:none;border:1px solid var(--accent,#2dd4bf);color:var(--accent,#2dd4bf);' +
        'border-radius:999px;padding:4px 12px;font-size:.75rem;cursor:pointer;font-family:inherit}' +
      '.mgl-medidas{margin-top:14px;display:grid;gap:6px}' +
      '.mgl-medidas-titulo{font-family:var(--font-heading);font-size:.85rem;font-weight:600;color:var(--text-muted);' +
        'text-transform:uppercase;letter-spacing:1.5px;margin:18px 0 4px}' +
      '.mgl-medida{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 12px;' +
        'border:1px solid var(--border);border-radius:8px;font-size:.82rem;background:var(--bg-card)}' +
      '.mgl-medida-nombre{color:var(--text-secondary)}' +
      '.mgl-medida-ref{display:block;font-size:.72rem;color:var(--text-muted)}' +
      '.mgl-medida-valor{white-space:nowrap;text-align:right}' +
      '.mgl-nivel{font-family:var(--font-heading);font-size:.7rem;letter-spacing:1px;text-transform:uppercase;margin-left:8px}' +
      '.mgl-nivel.ok{color:#10b981}.mgl-nivel.fuera{color:#E0A458}' +
      '.mgl-nivel.no_evaluable,.mgl-nivel.sin_rango{color:var(--text-muted)}' +
      '.diagnosis-frame img{aspect-ratio:auto!important;max-height:340px;object-fit:contain!important;background:#000}' +
      '.frames-mini img{aspect-ratio:auto!important;width:auto}' +
      /* recorte */
      '.mgl-trim{margin-top:14px;padding:14px;border:1px solid var(--border);border-radius:12px;background:var(--bg-card)}' +
      '.mgl-trtitle{display:flex;align-items:baseline;gap:8px;margin:0 2px 10px;font-size:.85rem;color:var(--text-muted)}' +
      '.mgl-trtitle b{font-family:var(--font-heading);font-weight:700;font-size:1rem;letter-spacing:.5px;text-transform:uppercase;color:var(--accent,#2dd4bf)}' +
      '.mgl-trrow{display:flex;align-items:stretch;gap:8px;margin-bottom:6px}' +
      '.mgl-trplay{width:46px;flex:0 0 auto;border-radius:10px;background:transparent;border:1px solid var(--border);color:var(--text-secondary,#ddd);display:flex;align-items:center;justify-content:center;cursor:pointer}' +
      '.mgl-trplay svg{width:20px;height:20px}' +
      '.mgl-trstrip{flex:1;min-width:0;height:58px;padding:0 18px;touch-action:none;cursor:pointer}' +
      '.mgl-trtrack{position:relative;height:100%}' +
      '.mgl-trfilm{position:absolute;left:0;right:0;top:4px;bottom:4px;overflow:hidden;background:#1c1c1c}' +
      '.mgl-trfilm canvas{display:block;width:100%;height:100%}' +
      '.mgl-trdim{position:absolute;top:4px;bottom:4px;background:rgba(0,0,0,.62);pointer-events:none}' +
      '.mgl-trframe{position:absolute;top:0;bottom:0;border-top:4px solid var(--accent,#2dd4bf);border-bottom:4px solid var(--accent,#2dd4bf);pointer-events:none}' +
      '.mgl-trgrip{position:absolute;top:-4px;bottom:-4px;width:18px;background:var(--accent,#2dd4bf);color:#06251f;display:flex;align-items:center;justify-content:center}' +
      '.mgl-trgrip svg{width:12px;height:12px}' +
      '.mgl-trgrip.l{left:-18px;border-radius:8px 0 0 8px}.mgl-trgrip.r{right:-18px;border-radius:0 8px 8px 0}' +
      '.mgl-trph{position:absolute;top:-2px;bottom:-2px;width:4px;margin-left:-2px;background:#fff;border-radius:3px;box-shadow:0 0 5px rgba(0,0,0,.75);pointer-events:none}' +
      '.mgl-trinfo{display:flex;justify-content:space-between;align-items:center;font-size:.8rem;color:var(--text-muted);font-variant-numeric:tabular-nums;margin:0 2px 12px 56px;min-height:20px}' +
      '.mgl-trinfo b{color:var(--accent,#2dd4bf);font-family:var(--font-heading);font-size:1rem}' +
      '.mgl-trinfo.largo b{color:#ef4444}' +
      '.mgl-tractions{display:flex;gap:10px;justify-content:space-between;flex-wrap:wrap}' +
      '.mgl-tractions button{flex:1;min-width:140px;padding:12px 16px;border-radius:10px;font-family:var(--font-heading);font-weight:700;letter-spacing:1px;text-transform:uppercase;font-size:.85rem;cursor:pointer}' +
      '.mgl-trfull{background:transparent;border:1px solid var(--border);color:var(--text-secondary,#ddd)}' +
      '.mgl-trok{background:var(--accent,#2dd4bf);border:1px solid var(--accent,#2dd4bf);color:#06251f}' +
      '.mgl-trok:disabled,.mgl-trfull:disabled{opacity:.4;cursor:not-allowed}' +
      '.mgl-aviso{margin:0 0 16px;padding:10px 14px;border-radius:8px;border:1px solid var(--accent,#2dd4bf);' +
        'font-size:.85rem;color:var(--text-secondary)}';
    var st = document.createElement('style');
    st.id = 'mgl-motor-css'; st.textContent = css;
    document.head.appendChild(st);
  }

  function esc(t) { var d = document.createElement('div'); d.textContent = t == null ? '' : String(t); return d.innerHTML; }

  /* Lista de mediciones (se usa aquí y en los resultados de Fase A) */
  function htmlMedidas(metricas, titulo) {
    if (!metricas || !metricas.length) return '';
    /* v1.5 · las mediciones marcadas como internas (el tempo) se guardan pero
       no se le muestran al jugador: no son defectos, son características. */
    var visibles = metricas.filter(function (m) { return !m.interno; });
    if (!visibles.length) return '';
    var h = '<div class="mgl-medidas-titulo">' + esc(titulo || 'Lo que medimos en tu swing') + '</div><div class="mgl-medidas">';
    visibles.forEach(function (m) {
      h += '<div class="mgl-medida"><span class="mgl-medida-nombre">' + esc(m.nombre) +
        '<span class="mgl-medida-ref">' + esc(m.referencia) + (m.lectura ? ' · ' + esc(m.lectura) : '') + '</span></span>' +
        '<span class="mgl-medida-valor">' + esc(m.texto) +
        '<span class="mgl-nivel ' + m.nivel + '">' + esc(NIVEL_TXT[m.nivel]) + '</span></span></div>';
    });
    return h + '</div>';
  }

  var verEsqueleto = true;

  function pintar(gridId, previewId, res) {
    var grid = document.getElementById(gridId), prev = document.getElementById(previewId);
    if (!grid || !prev) return;
    grid.innerHTML = '';
    grid.classList.add('mgl-fases');
    var lab = prev.querySelector('.frames-label');
    if (lab) lab.textContent = 'Fases detectadas de tu swing';

    var extra = document.getElementById(previewId + 'Motor');
    if (!extra) {
      extra = document.createElement('div'); extra.id = previewId + 'Motor';
      prev.appendChild(extra);
    }
    var bar = document.getElementById(previewId + 'Bar');
    if (!bar) {
      bar = document.createElement('div'); bar.id = previewId + 'Bar'; bar.className = 'mgl-toolbar';
      prev.insertBefore(bar, grid);
    }

    var vistaTxt = res.vista === 'face' ? 'De frente' : 'Línea de tiro';
    bar.innerHTML = '<span class="mgl-tag">' + esc(vistaTxt) + '</span>' +
      '<span class="mgl-tag">Tempo ' + esc((res.metricas.filter(function (m) { return m.id === 'tempo'; })[0] || {}).texto || '—') + '</span>' +
      '<span class="mgl-tag">' + res.cuadros + ' cuadros analizados</span>' +
      '<button type="button" class="mgl-toggle">' + (verEsqueleto ? 'Ver sin esqueleto' : 'Ver esqueleto') + '</button>';
    bar.querySelector('.mgl-toggle').onclick = function () {
      verEsqueleto = !verEsqueleto; pintar(gridId, previewId, res);
    };

    res.imagenes.forEach(function (im) {
      var fig = document.createElement('figure');
      var img = document.createElement('img');
      img.src = verEsqueleto ? im.esqueleto : im.limpio;
      img.alt = 'Fase del swing: ' + im.etiqueta;
      var cap = document.createElement('figcaption'); cap.className = 'frame-label';
      cap.textContent = im.etiqueta.split('/')[0] + ' · ' + im.t.toFixed(2) + 's';
      fig.appendChild(img); fig.appendChild(cap);
      fig.onclick = function () { if (typeof window.seekPreview === 'function') window.seekPreview(im.orden); };
      grid.appendChild(fig);
    });

    var obs = res.metricas.filter(function (m) {
      return !m.interno && m.nivel === 'fuera'; }).length;
    extra.innerHTML = htmlMedidas(res.metricas,
      'Mediciones · ' + res.metricas.filter(function (m) { return !m.interno; }).length +
      ' tomadas, ' + obs + ' con observaciones');
  }

  function limpiarPintado(gridId, previewId) {
    var g = document.getElementById(gridId); if (g) g.classList.remove('mgl-fases');
    var b = document.getElementById(previewId + 'Bar'); if (b) b.remove();
    var e = document.getElementById(previewId + 'Motor'); if (e) e.innerHTML = '';
  }

  var MENSAJE_FALLO = {
    sin_cuerpo: 'No logramos ver tu cuerpo en el video.',
    sin_swing: 'No encontramos un swing completo en el video.',
    video_ilegible: 'No pudimos leer el video.',
    error: 'El detector de movimiento no se pudo cargar.'
  };

  /* ═════════════════════════════════════════════════════════════════════════
     RECORTE (misma experiencia que el analizador de CoachYard)
     Tira de cuadros con bordes que se arrastran. Al mover un borde el video
     muestra ese cuadro; en el medio, mueve la línea blanca. No re-codifica:
     solo devuelve el tramo {a, b} en segundos.
     ═════════════════════════════════════════════════════════════════════════ */
  var RECORTE = null;   // recorte abierto: {cerrar}

  function fmtT(t) {
    if (!isFinite(t) || t < 0) t = 0;
    var m = Math.floor(t / 60), s = t - m * 60;
    return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2);
  }

  var ICO_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
  var ICO_PAUSA = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>';
  var ICO_L = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>';
  var ICO_R = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>';

  /* Contenedor del video según el panel de frames que llamó */
  function contenedorVideo(previewId) {
    if (previewId === 'webcamFramesPreview') return document.getElementById('webcamPreview');
    return document.getElementById('videoPreview');
  }

  function pedirRecorte(video, previewId) {
    if (RECORTE) RECORTE.cerrar(null);
    return new Promise(function (resolve) {
      var dur = video.duration;
      var cont = contenedorVideo(previewId);
      if (!cont || !(dur > 0)) { resolve({ a: 0, b: dur }); return; }

      var T = { a: 0, b: Math.min(dur, MAX_TRAMO), dur: dur, film: null, raf: 0, jugando: false };

      var panel = document.createElement('div');
      panel.className = 'mgl-trim';
      panel.innerHTML =
        '<div class="mgl-trtitle"><b>Recortar</b><span>Arrastra los bordes para dejar solo el swing</span></div>' +
        '<div class="mgl-trrow">' +
          '<button type="button" class="mgl-trplay" aria-label="Ver tramo">' + ICO_PLAY + '</button>' +
          '<div class="mgl-trstrip"><div class="mgl-trtrack">' +
            '<div class="mgl-trfilm"><canvas></canvas></div>' +
            '<div class="mgl-trdim" data-l></div><div class="mgl-trdim" data-r style="right:0"></div>' +
            '<div class="mgl-trframe"><span class="mgl-trgrip l">' + ICO_L + '</span><span class="mgl-trgrip r">' + ICO_R + '</span></div>' +
            '<div class="mgl-trph"></div>' +
          '</div></div>' +
        '</div>' +
        '<div class="mgl-trinfo"><span data-ta>0:00.00</span><span>Tramo: <b data-len>0:00.00</b></span><span data-tb>0:00.00</span></div>' +
        '<div class="mgl-tractions">' +
          '<button type="button" class="mgl-trfull">Usar video completo</button>' +
          '<button type="button" class="mgl-trok">Listo, analizar tramo</button>' +
        '</div>';
      cont.appendChild(panel);

      function q(sel) { return panel.querySelector(sel); }
      var btnPlay = q('.mgl-trplay'), strip = q('.mgl-trstrip'), track = q('.mgl-trtrack');
      var frame = q('.mgl-trframe'), dimL = q('[data-l]'), dimR = q('[data-r]'), head = q('.mgl-trph');
      var info = q('.mgl-trinfo'), btnFull = q('.mgl-trfull'), btnOk = q('.mgl-trok');

      if (dur > MAX_TRAMO) { btnFull.disabled = true; btnFull.title = 'El video completo dura más de ' + MAX_TRAMO + ' s'; }

      function dibujar() {
        var pa = T.a / dur * 100, pb = T.b / dur * 100;
        frame.style.left = pa + '%'; frame.style.width = (pb - pa) + '%';
        dimL.style.left = '0'; dimL.style.width = pa + '%';
        dimR.style.width = (100 - pb) + '%';
        var t = Math.max(T.a, Math.min(T.b, video.currentTime || 0));
        head.style.left = (t / dur * 100) + '%';
        q('[data-ta]').textContent = fmtT(T.a);
        q('[data-tb]').textContent = fmtT(T.b);
        q('[data-len]').textContent = fmtT(T.b - T.a);
        var largo = (T.b - T.a) > MAX_TRAMO + 0.01;
        info.classList.toggle('largo', largo);
        btnOk.disabled = largo;
        btnOk.textContent = largo ? 'Máximo ' + MAX_TRAMO + ' s' : 'Listo, analizar tramo';
      }

      function ir(t) { try { video.currentTime = Math.max(0, Math.min(dur - 0.01, t)); } catch (e) {} dibujar(); }

      /* Reproducir solo el tramo, en loop */
      function pausar() {
        T.jugando = false; cancelAnimationFrame(T.raf);
        try { video.pause(); } catch (e) {}
        btnPlay.innerHTML = ICO_PLAY;
      }
      function tick() {
        if (!T.jugando) return;
        if (video.currentTime >= T.b - 0.02 || video.ended) { try { video.currentTime = T.a; } catch (e) {} }
        dibujar();
        T.raf = requestAnimationFrame(tick);
      }
      btnPlay.onclick = function () {
        if (T.jugando) { pausar(); return; }
        if (video.currentTime < T.a || video.currentTime >= T.b - 0.05) { try { video.currentTime = T.a; } catch (e) {} }
        var pr = video.play();
        if (pr && pr.catch) pr.catch(function () {});
        T.jugando = true; btnPlay.innerHTML = ICO_PAUSA;
        tick();
      };

      /* Arrastre: cerca de un borde lo mueve; en el medio mueve la línea blanca */
      var modo = null;
      function geo(e) {
        var r = track.getBoundingClientRect(), x = e.clientX - r.left;
        return { x: x, w: r.width, t: Math.max(0, Math.min(1, x / r.width)) * dur };
      }
      strip.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        var g = geo(e), xa = T.a / dur * g.w, xb = T.b / dur * g.w;
        var cA = g.x >= xa - 28 && g.x <= xa + 10, cB = g.x >= xb - 10 && g.x <= xb + 28;
        if (cA && cB) modo = Math.abs(g.x - xa) <= Math.abs(g.x - xb) ? 'a' : 'b';
        else modo = cA ? 'a' : (cB ? 'b' : 'head');
        pausar();
        try { strip.setPointerCapture(e.pointerId); } catch (err) {}
        mover(e);
      });
      function mover(e) {
        if (!modo) return;
        var t = geo(e).t, gap = Math.min(0.8, dur / 4);
        if (modo === 'a') { T.a = Math.max(0, Math.min(t, T.b - gap)); ir(T.a); }
        else if (modo === 'b') { T.b = Math.min(dur, Math.max(t, T.a + gap)); ir(T.b); }
        else ir(Math.max(T.a, Math.min(T.b, t)));
      }
      strip.addEventListener('pointermove', mover);
      function soltar() { modo = null; }
      strip.addEventListener('pointerup', soltar);
      strip.addEventListener('pointercancel', soltar);

      function cerrar(valor) {
        pausar();
        matarTira(T);
        window.removeEventListener('resize', alRedim);
        if (panel.parentNode) panel.parentNode.removeChild(panel);
        if (RECORTE === ctl) RECORTE = null;
        resolve(valor);
      }
      var ctl = { cerrar: cerrar };
      RECORTE = ctl;

      btnFull.onclick = function () { cerrar({ a: 0, b: dur }); };
      btnOk.onclick = function () {
        cerrar({ a: Math.round(T.a * 1000) / 1000, b: Math.round(T.b * 1000) / 1000 });
      };

      var tr = null;
      function alRedim() { clearTimeout(tr); tr = setTimeout(function () { construirTira(T, video, q('canvas'), q('.mgl-trfilm')); }, 250); }
      window.addEventListener('resize', alRedim);

      dibujar();
      ir(0.001);
      construirTira(T, video, q('canvas'), q('.mgl-trfilm'));
      /* El detector se carga mientras el jugador recorta */
      setTimeout(function () { cargarPose().catch(function () {}); }, 600);
    });
  }

  /* Tira de cuadros: un <video> oculto salta a N momentos del clip y pinta
     cada cuadro. Si el navegador no coopera, la tira queda gris y el recorte
     igual funciona. */
  function matarTira(T) {
    if (!T || !T.film) return;
    var f = T.film; T.film = null;
    clearTimeout(f.to);
    var fv = f.v;
    fv.onloadeddata = fv.onseeked = fv.onerror = null;
    try { fv.pause(); } catch (e) {}
    fv.removeAttribute('src'); try { fv.load(); } catch (e) {}
    if (fv.parentNode) fv.parentNode.removeChild(fv);
  }

  function construirTira(T, video, cv, box) {
    matarTira(T);
    var W = box.clientWidth, H = box.clientHeight;
    if (!W || !H || !video.currentSrc && !video.src) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    var c = cv.getContext('2d');
    c.fillStyle = '#1c1c1c'; c.fillRect(0, 0, cv.width, cv.height);
    var vw = video.videoWidth || 720, vh = video.videoHeight || 1280;
    var tw = cv.height * vw / vh, n = Math.max(1, Math.min(24, Math.ceil(cv.width / tw)));
    tw = cv.width / n;
    var fv = document.createElement('video');
    fv.muted = true; fv.setAttribute('muted', ''); fv.playsInline = true;
    fv.setAttribute('playsinline', ''); fv.setAttribute('webkit-playsinline', '');
    fv.preload = 'auto';
    fv.style.cssText = 'position:absolute;width:1px;height:1px;opacity:0;pointer-events:none;left:-9999px';
    document.body.appendChild(fv);
    var film = { v: fv, to: null }; T.film = film;
    var i = 0, dur = T.dur;
    function vivo() { return T.film === film; }
    function pintar() {
      var sw = fv.videoWidth, sh = fv.videoHeight; if (!sw || !sh) return;
      var want = tw / cv.height, sx = 0, sy = 0, cw = sw, ch = sh;
      if (sw / sh > want) { cw = sh * want; sx = (sw - cw) / 2; } else { ch = sw / want; sy = (sh - ch) / 2; }
      c.drawImage(fv, sx, sy, cw, ch, Math.round(i * tw), 0, Math.ceil(tw) + 1, cv.height);
    }
    function sig() {
      if (!vivo()) return;
      if (i >= n) { matarTira(T); return; }
      fv.onseeked = function () {
        if (!vivo()) return;
        requestAnimationFrame(function () {
          if (!vivo()) return;
          try { pintar(); } catch (e) { matarTira(T); return; }
          i++; sig();
        });
      };
      try { fv.currentTime = Math.min(dur - 0.05, (i + 0.5) * dur / n); } catch (e) { matarTira(T); }
    }
    fv.onloadeddata = function () {
      fv.onloadeddata = null;
      if (!vivo()) return;
      /* Safari no entrega cuadros hasta reproducir: play/pause silencioso */
      var go = function () { try { fv.pause(); } catch (e) {} sig(); };
      try { var pr = fv.play(); if (pr && pr.then) pr.then(go).catch(go); else go(); } catch (e) { go(); }
    };
    fv.onerror = function () { matarTira(T); };
    film.to = setTimeout(function () { matarTira(T); }, 20000);
    fv.src = video.currentSrc || video.src;
    try { fv.load(); } catch (e) {}
  }


  /* ── Reemplazo de extractFrames() de coach-ai.html ── */
  async function extractFramesMotor(videoEl, gridId, previewId, btnId, statusId) {
    try {
      return await extractFramesMotorInterno(videoEl, gridId, previewId, btnId, statusId);
    } catch (e) {
      console.error('[MGL motor] Error inesperado, se usa la extracción original:', e);
      if (RECORTE) { try { RECORTE.cerrar(null); } catch (e2) {} }
      window.MGL_SWING = null;
      if (typeof window.__extractFramesOriginal === 'function') {
        return window.__extractFramesOriginal(videoEl, gridId, previewId, btnId, statusId);
      }
    }
  }

  async function extractFramesMotorInterno(videoEl, gridId, previewId, btnId, statusId) {
    window.extractedFrames = []; window.frameTimes = [];
    window.MGL_SWING = null;
    var grid = document.getElementById(gridId);
    if (grid) grid.innerHTML = '';
    limpiarPintado(gridId, previewId);
    if (btnId && document.getElementById(btnId)) document.getElementById(btnId).disabled = true;

    if (typeof window.fixVideoDuration === 'function') await window.fixVideoDuration(videoEl);
    var dur = videoEl.duration;
    if (!dur || dur === Infinity || isNaN(dur) || dur < 0.5) {
      window.showStatus(statusId, 'No pudimos leer la duración del video. Prueba con otro archivo (MP4 H.264).', 'error');
      return;
    }

    var file = window.currentVideoFile;
    var hashP = huella(file);

    /* ── Recorte: el jugador deja solo el swing ── */
    window.clearStatus(statusId);
    var rango = await pedirRecorte(videoEl, previewId);
    if (!rango) return;   // se eligió otro video mientras tanto
    var hashBase = hashP;
    hashP = hashBase.then(function (h) {
      return h ? h + '@' + rango.a.toFixed(2) + '-' + rango.b.toFixed(2) : null;
    });

    var res = null, motivo = null;
    try {
      window.showStatus(statusId, 'Cargando el detector de movimiento…', 'info');
      res = await analizarVideo(videoEl, function (p, msg) {
        window.showStatus(statusId, msg + '… ' + Math.round(p * 100) + '%', 'info');
      }, rango);
      if (!res.ok) { motivo = res.motivo; res = null; }
    } catch (e) {
      console.warn('[MGL motor] Falló el análisis de pose:', e);
      motivo = 'error'; res = null;
    }

    if (res) {
      /* Orden canónico en extractedFrames (compatible con dashboard/logbook) */
      var canon = res.imagenes.slice().sort(function (a, b) { return a.orden - b.orden; });
      window.extractedFrames = canon.map(function (im) { return im.limpio; });
      window.frameTimes = canon.map(function (im) { return im.t; });
      window.FRAME_LABELS = canon.map(function (im) { return im.etiqueta; });
      res.hash = await hashP;
      window.MGL_SWING = res;
      MOTOR.ultimo = res;

      /* Si la vista detectada no calza con la elegida, se corrige */
      var vd = res.vistaDetectada;
      var aviso = '';
      if (vd.vista && vd.confianza !== 'baja' && vd.vista !== window.cameraAngle && typeof window.setAngle === 'function') {
        window.setAngle(vd.vista);
        aviso = 'Detectamos que el video es ' + (vd.vista === 'face' ? 'de frente' : 'de línea de tiro') +
                ' y ajustamos el ángulo. ';
      }
      pintar(gridId, previewId, res);
      document.getElementById(previewId).classList.add('visible');
      if (btnId) document.getElementById(btnId).disabled = false;
      if (aviso || res.calidad.length) {
        window.showStatus(statusId, aviso + (res.calidad.length ? 'Ojo: ' + res.calidad.join('; ') +
          '. El análisis puede ser menos preciso.' : ''), 'info');
      } else {
        window.clearStatus(statusId);
      }
      console.log('%c[MGL motor] Swing analizado', 'color:#2dd4bf;font-weight:bold', res);
      return;
    }

    /* ── Respaldo: método básico ── */
    var b = await extraerBasico(videoEl, rango);
    if (b.negros >= 5) {
      window.showStatus(statusId, 'El video se ve en negro al procesarlo (problema de códec). Exporta como MP4 H.264 e inténtalo otra vez.', 'error');
      return;
    }
    window.extractedFrames = b.frames.map(function (f) { return f.data; });
    window.frameTimes = b.frames.map(function (f) { return f.t; });
    window.FRAME_LABELS = ['Setup/Address', 'Takeaway', 'Top del backswing', 'Transición/Downswing', 'Impacto', 'Follow-through'];
    window.MGL_SWING = { ok: false, modo: 'basico', motivo: motivo, hash: await hashP };
    MOTOR.ultimo = window.MGL_SWING;
    if (grid) {
      window.extractedFrames.forEach(function (src, i) {
        var fig = document.createElement('figure');
        var img = document.createElement('img'); img.src = src; img.alt = 'Frame del swing: ' + window.FRAME_LABELS[i];
        var cap = document.createElement('figcaption'); cap.className = 'frame-label';
        cap.textContent = window.FRAME_LABELS[i].split('/')[0];
        fig.appendChild(img); fig.appendChild(cap); grid.appendChild(fig);
      });
    }
    document.getElementById(previewId).classList.add('visible');
    if (btnId) document.getElementById(btnId).disabled = false;
    window.showStatus(statusId, (MENSAJE_FALLO[motivo] || MENSAJE_FALLO.error) +
      ' Igual puedes continuar, pero el análisis será menos preciso. Para el mejor resultado: un solo swing ' +
      'por video, cuerpo completo en cuadro, cámara fija a la altura de las manos y, si puedes, a 60 fps.', 'info');
  }


  /* ═════════════════════════════════════════════════════════════════════════
     TOKEN DE SESIÓN EN LAS LLAMADAS A /api/coach
     ═════════════════════════════════════════════════════════════════════════ */
  var SB_URL  = 'https://yulpqupmftdjbepqiscs.supabase.co';
  var SB_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl1bHBxdXBtZnRkamJlcHFpc2NzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQxNDA0NjYsImV4cCI6MjA4OTcxNjQ2Nn0.e-8SEni5uxUoigXCkVM2VYm7UrHYxxVl7hPsUrZvYao';
  var _sb = null;
  async function tokenSesion() {
    try {
      if (!_sb && window.supabase && window.supabase.createClient) _sb = window.supabase.createClient(SB_URL, SB_ANON);
      if (!_sb) return null;
      var r = await _sb.auth.getSession();
      return (r && r.data && r.data.session) ? r.data.session.access_token : null;
    } catch (e) { return null; }
  }

  function instalarAuthFetch() {
    if (typeof window.fetch !== 'function' || window.fetch.__mglAuth) return;
    var original = window.fetch;
    var envuelto = function (entrada, opciones) {
      var url = '';
      try { url = (typeof entrada === 'string') ? entrada : (entrada && entrada.url) || ''; } catch (e) {}
      if (url.indexOf('/api/coach') === -1) return original.apply(this, arguments);
      var self = this, args = arguments;
      return tokenSesion().then(function (tok) {
        if (!tok) return original.apply(self, args);
        var op = {};
        Object.keys(opciones || {}).forEach(function (k) { op[k] = opciones[k]; });
        var h = new Headers((opciones && opciones.headers) || {});
        if (!h.has('Authorization')) h.set('Authorization', 'Bearer ' + tok);
        op.headers = h;
        return original.call(self, entrada, op);
      });
    };
    envuelto.__mglAuth = true;
    window.fetch = envuelto;
  }


  /* ═════════════════════════════════════════════════════════════════════════
     AUTOTEST CON UN SWING SINTÉTICO
     ═════════════════════════════════════════════════════════════════════════ */
  function swingSintetico(vista, opts) {
    opts = opts || {};
    var muestras = [], W = 1080, H = 1920, T = 300; // torso de 300 px
    var tA = 1.0, tTop = 1.9, tImp = 2.18, tFin = 3.0;
    var d = 1; // target / bola hacia la derecha
    for (var t = 0; t <= 4; t += 1 / 60) {
      var hip = { x: 540, y: 1100 }, sh = { x: 540, y: 800 }, head = { x: 540, y: 680 };
      var hand;
      var swRatio = vista === 'face' ? 0.85 : 0.25;
      if (vista === 'dtl') { sh.x = hip.x + 200 * d; head.x = sh.x + 40 * d; }
      var addrHand = vista === 'face' ? { x: 540, y: 1150 } : { x: hip.x + 320 * d, y: 1200 };
      var topHand = vista === 'face' ? { x: 540 - 260 * d, y: 650 } : { x: hip.x + 60 * d, y: 600 };
      var finHand = vista === 'face' ? { x: 540 + 260 * d, y: 640 } : { x: hip.x - 80 * d, y: 620 };
      var p;
      if (t < tA) hand = addrHand;
      else if (t < tTop) { p = (t - tA) / (tTop - tA); p = 0.5 - 0.5 * Math.cos(Math.PI * p);
        hand = { x: addrHand.x + (topHand.x - addrHand.x) * p, y: addrHand.y + (topHand.y - addrHand.y) * p }; }
      else if (t < tImp) { p = (t - tTop) / (tImp - tTop); p = p * p;
        hand = { x: topHand.x + (addrHand.x + 40 * d - topHand.x) * p, y: topHand.y + (addrHand.y - 20 - topHand.y) * p }; }
      else if (t < tFin) { p = (t - tImp) / (tFin - tImp); p = Math.sin(Math.PI / 2 * p);
        var hi = { x: addrHand.x + 40 * d, y: addrHand.y - 20 };
        hand = { x: hi.x + (finHand.x - hi.x) * p, y: hi.y + (finHand.y - hi.y) * p }; }
      else hand = finHand;
      /* Defectos inyectados */
      if (opts.early && t > tTop) { var k = Math.min(1, (t - tTop) / (tImp - tTop)); hip.x += 45 * d * k; }
      if (opts.sway && t > tA && t <= tTop) { hip.x -= 90 * d * (t - tA) / (tTop - tA); }
      var lm = [];
      for (var i = 0; i < 33; i++) lm.push({ x: hip.x, y: hip.y, v: 0.95 });
      var halfSW = T * swRatio / 2;
      lm[0] = { x: head.x, y: head.y, v: 0.99 };
      /* v1.6 · los hombros también rotan, y más que la pelvis: eso es lo que
         crea el X-factor. Al rotar, el ancho aparente se angosta.
         En el setup la rotación es 0, así que detectarVista no se mueve. */
      var rotH = 0;
      if (t > tA && t <= tTop) rotH = -90 * (t - tA) / (tTop - tA);
      else if (t > tTop && t <= tImp) rotH = -90 + 130 * (t - tTop) / (tImp - tTop);
      else if (t > tImp) rotH = 40;
      var halfHom = halfSW * Math.max(0.15, Math.abs(Math.cos(rotH * Math.PI / 180)));
      lm[11] = { x: sh.x - halfHom, y: sh.y, v: 0.99 };
      lm[12] = { x: sh.x + halfHom, y: sh.y, v: 0.99 };
      lm[15] = { x: hand.x - 8, y: hand.y, v: 0.95 }; lm[16] = { x: hand.x + 8, y: hand.y, v: 0.95 };

      /* ── v1.5 · rotación de pelvis ──────────────────────────────────────
         El ancho aparente de caderas se angosta al rotar. Si opts.frena está
         puesto, la pelvis deja de girar justo antes del impacto. */
      var rotP = 0;
      if (t > tA && t <= tTop) rotP = -40 * (t - tA) / (tTop - tA);
      else if (t > tTop && t <= tImp) {
        var q = (t - tTop) / (tImp - tTop);
        if (opts.frena) q = Math.min(q, 0.35) / 0.35 * 0.55;  // frena al 55% y se queda
        rotP = -40 + 80 * q;
      } else if (t > tImp) rotP = 40;
      var cosP = Math.abs(Math.cos(rotP * Math.PI / 180));
      var halfHip = halfSW * 0.8 * Math.max(0.15, cosP);
      lm[23] = { x: hip.x - halfHip, y: hip.y, v: 0.99 };
      lm[24] = { x: hip.x + halfHip, y: hip.y, v: 0.99 };

      /* ── v1.5 · codos y nudillos ────────────────────────────────────────
         El codo va a mitad de camino entre hombro y muñeca, desplazado hacia
         afuera del eje del torso según opts.codo (disconnection).
         Los nudillos continúan la línea del antebrazo; opts.muneca la quiebra
         ese ángulo en grados (cupping positivo, bowing negativo). */
      [[11, 13, 15, -1], [12, 14, 16, 1]].forEach(function (par) {
        var hom = lm[par[0]], mun = lm[par[2]];
        var ex = (opts.codo || 0) * par[3];
        lm[par[1]] = { x: (hom.x + mun.x) / 2 + ex, y: (hom.y + mun.y) / 2, v: 0.93 };
        var fx = mun.x - lm[par[1]].x, fy = mun.y - lm[par[1]].y;
        var L = Math.sqrt(fx * fx + fy * fy) || 1;
        var g = (opts.muneca || 0) * par[3] * Math.PI / 180;
        var ux = (fx * Math.cos(g) - fy * Math.sin(g)) / L;
        var uy = (fx * Math.sin(g) + fy * Math.cos(g)) / L;
        lm[par[2] === 15 ? 19 : 20] = { x: mun.x + ux * 35, y: mun.y + uy * 35, v: 0.9 };
      });

      /* ── v1.6 · piernas: rodillas, tobillos y talones ───────────────────
         El talón de atrás despega en el momento que diga opts.talon (en
         segundos respecto del impacto). Las rodillas se estiran al impacto
         según opts.rodillas (en grados). */
      var yTob = hip.y + T * 1.05, yRod = hip.y + T * 0.55;
      /* La flexión de rodilla se representa como cuánto se adelanta la rodilla
         respecto de la línea cadera–tobillo. Estirarla acerca la rodilla a esa
         línea, o sea reduce el adelantamiento. */
      var flexBase = T * 0.18;
      var flex = flexBase;
      if (opts.rodillas && t > tTop) {
        var q2 = Math.min(1, (t - tTop) / (tImp - tTop));
        flex = flexBase * Math.max(0, 1 - q2 * (opts.rodillas / 40));
      }
      [[25, 27, 29, -1], [26, 28, 30, 1]].forEach(function (par) {
        var sx = par[3] * halfSW * 0.8;
        lm[par[0]] = { x: hip.x + sx + flex * d, y: yRod, v: 0.92 };           // rodilla
        lm[par[1]] = { x: hip.x + sx,       y: yTob, v: 0.92 };                // tobillo
        var sube = 0;
        var esAtras = (par[3] === 1); // lado derecho = atrás para un diestro
        if (esAtras && opts.talon != null && t >= tImp + opts.talon) sube = T * 0.10;
        lm[par[2]] = { x: hip.x + sx, y: yTob + T * 0.06 - sube, v: 0.9 };     // talón
      });

      /* ── v1.5 · worldLandmarks sintéticos, en metros ────────────────────
         Solo las caderas, que es lo que usa la rotación 3D. */
      var wlm = [];
      for (i = 0; i < 33; i++) wlm.push({ x: 0, y: 0, z: 0, v: 0.95 });
      var rr = rotP * Math.PI / 180;
      wlm[23] = { x: -0.16 * Math.cos(rr), y: 0, z: -0.16 * Math.sin(rr), v: 0.99 };
      wlm[24] = { x:  0.16 * Math.cos(rr), y: 0, z:  0.16 * Math.sin(rr), v: 0.99 };
      wlm[11] = { x: -0.20, y: -0.50, z: 0, v: 0.99 };
      wlm[12] = { x:  0.20, y: -0.50, z: 0, v: 0.99 };

      muestras.push({ t: r3(t), lm: lm, wlm: wlm });
    }
    return { muestras: muestras, W: W, H: H, esperado: { tA: tA, tTop: tTop, tImp: tImp } };
  }

  function test() {
    var fallas = [];
    ['face', 'dtl'].forEach(function (vista) {
      var sw = swingSintetico(vista);
      var S = construirSerie(sw.muestras), F = detectarFases(S);
      if (!F) { fallas.push(vista + ': no detectó fases'); return; }
      var tTop = S.t[F.idx.P4], tImp = S.t[F.idx.P7];
      if (Math.abs(tTop - sw.esperado.tTop) > 0.05) fallas.push(vista + ': top en ' + tTop);
      if (Math.abs(tImp - sw.esperado.tImp) > 0.04) fallas.push(vista + ': impacto en ' + tImp);
      var vd = detectarVista(S, F);
      if (vd.vista !== vista) fallas.push(vista + ': vista detectada ' + vd.vista);
      var orden = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8', 'P10'];
      for (var k = 1; k < orden.length; k++) {
        if (F.idx[orden[k]] < F.idx[orden[k - 1]]) fallas.push(vista + ': fases fuera de orden');
      }
      var M = medir(S, F, vista);
      var tempo = M.filter(function (m) { return m.id === 'tempo'; })[0];
      if (!tempo || tempo.nivel !== 'ok') fallas.push(vista + ': tempo ' + (tempo && tempo.texto));
      if (!tempo || !tempo.interno) fallas.push(vista + ': el tempo debería venir marcado como interno');
    });
    var swE = swingSintetico('dtl', { early: true });
    var SE = construirSerie(swE.muestras), FE = detectarFases(SE);
    var ee = FE && medir(SE, FE, 'dtl').filter(function (m) { return m.id === 'early_extension'; })[0];
    if (!ee || ee.nivel === 'ok') fallas.push('early extension inyectada no detectada (' + (ee && ee.texto) + ')');
    var swS = swingSintetico('face', { sway: true });
    var SS = construirSerie(swS.muestras), FS = detectarFases(SS);
    var sw2 = FS && medir(SS, FS, 'face').filter(function (m) { return m.id === 'sway_top'; })[0];
    if (!sw2 || sw2.nivel === 'ok') fallas.push('sway inyectado no detectado (' + (sw2 && sw2.texto) + ')');
    /* ── v1.5 · las mediciones nuevas detectan su defecto ──────────────── */
    function medirSint(vista, opts, id) {
      var sw = swingSintetico(vista, opts);
      var S = construirSerie(sw.muestras), F = detectarFases(S);
      if (!F) return null;
      var m = medir(S, F, vista).filter(function (x) { return x.id === id; })[0];
      return m ? m.valor : null;
    }
    var sano, malo;
    sano = medirSint('face', {}, 'codo_despegado');
    malo = medirSint('face', { codo: 70 }, 'codo_despegado');
    if (!(malo > sano + 5)) fallas.push('codo despegado no se detecta (' + sano + ' → ' + malo + ')');

    if (!(Math.abs(medirSint('face', {}, 'muneca_top')) < 5)) fallas.push('muñeca recta no mide ~0°');
    if (!(medirSint('face', { muneca: 35 }, 'muneca_top') > 20)) fallas.push('cupping no da ángulo positivo');
    if (!(medirSint('face', { muneca: -35 }, 'muneca_top') < -20)) fallas.push('bowing no da ángulo negativo');

    sano = medirSint('face', {}, 'pelvis_frena');
    malo = medirSint('face', { frena: true }, 'pelvis_frena');
    if (!(sano != null && malo != null && malo < sano - 15)) fallas.push('pivot stall no se detecta (' + sano + ' → ' + malo + ')');

    if (!(medirSint('dtl', {}, 'ancho_bajada') > 0)) fallas.push('ancho de bajada no mide');

    /* v1.6 · las seis nuevas */
    if (!(medirSint('face', {}, 'brazo_top') > 150)) fallas.push('brazo recto en el top no da >150°');
    sano = medirSint('face', {}, 'brazo_top');
    malo = medirSint('face', { codo: 70 }, 'brazo_top');
    if (!(malo < sano)) fallas.push('doblar el codo no baja el ángulo del brazo');

    if (!(medirSint('face', {}, 'radio_temprano') > 0)) fallas.push('radio_temprano no mide');

    sano = medirSint('face', { talon: 0.30 }, 'talon_atras_ms');
    malo = medirSint('face', { talon: -0.20 }, 'talon_atras_ms');
    if (!(sano != null && malo != null && malo < sano)) fallas.push('el talón temprano no se distingue del tardío');

    if (!(medirSint('face', {}, 'x_factor') > 0)) fallas.push('x_factor no da positivo (hombros deben girar más que pelvis)');

    sano = medirSint('face', {}, 'rodillas_impacto');
    malo = medirSint('face', { rodillas: 40 }, 'rodillas_impacto');
    if (!(sano != null && malo != null && malo > sano)) fallas.push('estirar las rodillas no se detecta');

    if (medirSint('face', {}, 'equilibrio_finish') == null) fallas.push('equilibrio_finish no mide');

    /* Las posiciones geométricas: el brazo tiene que quedar horizontal */
    var swG = swingSintetico('face', {});
    var SG = construirSerie(swG.muestras), FG = detectarFases(SG);
    if (FG) {
      ['P3', 'P5'].forEach(function (k) {
        if (!FG.geometricas || !FG.geometricas[k]) return;
        var i = FG.idx[k], L = FG.lado;
        var dy = Math.abs(SG['M' + L][i].y - SG['S' + L][i].y) / SG.escala * 100;
        if (dy > 15) fallas.push(k + ': el brazo no quedó horizontal (' + r1(dy) + '% del torso)');
      });
      var orden = ['P1','P2','P3','P4','P5','P6','P7','P8','P9','P10'];
      for (var q = 1; q < orden.length; q++) {
        if (FG.idx[orden[q]] != null && FG.idx[orden[q - 1]] != null &&
            FG.idx[orden[q]] < FG.idx[orden[q - 1]]) fallas.push('P1–P10 fuera de orden en ' + orden[q]);
      }
    }

    return { ok: fallas.length === 0, fallas: fallas };
  }


  /* ═════════════════════════════════════════════════════════════════════════
     API PÚBLICA E INSTALACIÓN
     ═════════════════════════════════════════════════════════════════════════ */
  var MOTOR = {
    version: VERSION,
    umbrales: UMBRALES,
    definiciones: DEF,
    fases: FASES,
    ultimo: null,
    bloquePrompt: bloquePrompt,
    htmlMedidas: htmlMedidas,
    /* "P4" → índice 1-based en extractedFrames (orden canónico) */
    indiceDeFase: function (code) {
      var c = String(code || '').toUpperCase().replace(/\s/g, '');
      for (var i = 0; i < FASES.length; i++) if (FASES[i].id === c) return FASES[i].orden + 1;
      return null;
    },
    analizarVideo: analizarVideo,
    cargarPose: cargarPose,
    test: test,
    _puro: { construirSerie: construirSerie, detectarFases: detectarFases, medir: medir,
             detectarVista: detectarVista, swingSintetico: swingSintetico, clasificar: clasificar }
  };
  window.MGL_MOTOR = MOTOR;

  if (typeof document === 'undefined') return;

  function instalar() {
    injectCSS();
    instalarAuthFetch();
    if (typeof window.extractFrames === 'function') {
      window.__extractFramesOriginal = window.extractFrames;
      window.extractFrames = extractFramesMotor;
    } else if (typeof window.analyzeSwing === 'function') {
      /* v1.7 · solo es un problema en la página que analiza. El dashboard
         carga este archivo nada más que por sus tablas de rangos, y ahí no
         hay nada que reemplazar: avisar sería ruido. */
      console.warn('[MGL motor] extractFrames() no existe: ¿el archivo se cargó antes del script principal?');
    }
    var r = test();
    console.log('%c 🏌️ MGL MOTOR v' + VERSION + (r.ok ? ' — INSTALADO, autotest OK ' : ' — AUTOTEST CON FALLAS '),
      'background:' + (r.ok ? '#2dd4bf' : '#ef4444') + ';color:#06251f;font-weight:bold', r.ok ? '' : r.fallas);
    /* El detector ya no se precarga aquí: se carga al abrir el recorte */
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', instalar);
  else instalar();
})();
