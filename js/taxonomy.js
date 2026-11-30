/* ══════════════════════════════════════════════════════════════
   /js/taxonomy.js — MyGolfLab
   Fuente única de verdad de las taxonomías del swing.
   Lo usan: coach-ai.html, library.html y dashboard.html

   ── v2.2 · LAS 18 CON MEDICIÓN ────────────────────────────────
   casting y negative footwork quedaron conectadas a sus sustitutos
   del motor v1.6. Las dos miden algo cercano, no la cosa exacta:
   casting por el radio del arco (no por el ángulo de la varilla) y
   negative footwork por el talón (no por la fuerza contra el suelo).
   Está declarado en el propio motor. PENDIENTE de validar con Nico.

   ── v2.1 · CATÁLOGO DE 18, CONECTADO AL MOTOR v1.5 ────────────
   · Fuera cara abierta y cara cerrada: necesitan ver el palo.
   · low point behind the ball se fusionó con hanging back.
   · 7 fallas más quedaron conectadas a mediciones del motor v1.5.
   Las tres decisiones están PENDIENTES de confirmación de Nico.

   ── v2.0 · PASO 1 DE LA MIGRACIÓN A FALLAS ────────────────────
   QUÉ CAMBIA
   Se agrega el catálogo de FALLAS. Una falla es un defecto concreto
   del swing ("las caderas se acercan a la pelota en la bajada"), a
   diferencia de un componente, que es solo una categoría ("postura").

   QUÉ NO CAMBIA
   Nada de lo que ya había. Los 8 componentes, los pilares, los
   errores de vuelo, las severidades, los colores y los validadores
   quedan exactamente iguales. Las dos listas conviven.
   Este archivo, por sí solo, NO modifica el comportamiento de
   ninguna página: solo pone datos nuevos a disposición.

   QUIÉN LO USA TODAVÍA
   Nadie. Los pasos siguientes (motor, Coach IA, base de datos) van
   a leer de acá. Por eso este paso no puede romper nada.

   ── ORIGEN DEL CATÁLOGO ───────────────────────────────────────
   18 fallas. 15 están nombradas en el contenido de la Biblioteca
   de MyGolfLab; 4 se dedujeron de los drills que las atacan y
   están marcadas como 'por_validar' hasta que Nico las revise.

   ── LA JERARQUÍA DE PILARES ───────────────────────────────────
   El orden BT > GF > KS > WC es una propuesta de trabajo, no un
   hecho verificado en fuentes. Pendiente de validación de Nico.
   Cambiar el orden en PILAR_ORDEN de abajo cambia la prioridad en
   todo el sistema.

   Sin template literals (el editor de GitHub los corrompe).
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  /* ── Orden de prioridad entre pilares. Menor número = más prioritario.
        PENDIENTE: lo valida Nico. ─────────────────────────────── */
  var PILAR_ORDEN = { BT: 1, GF: 2, KS: 3, WC: 4 };

  /* ── CATÁLOGO DE FALLAS ─────────────────────────────────────────
     Cada falla tiene:
       tecnico    nombre estándar del golf. Es el que usa el Coach IA
                  internamente y el que nunca debe variar.
       simple     cómo se le dice al jugador. Sin ángulos ni jerga.
       pilar      pilar PRINCIPAL. Define la prioridad. Uno solo.
       relacion   otros pilares que toca. Para filtros y Biblioteca.
       medicion   qué métrica del motor la comprueba, y de qué lado
                  del rango. null = el motor todavía no la mide y
                  depende del criterio del Coach IA.
       vista      desde qué ángulo se ve: 'face', 'dtl' o 'ambas'.
       estado     'confirmada'  — nombrada en la Biblioteca
                  'por_validar' — deducida de los drills, falta Nico
     ──────────────────────────────────────────────────────────── */
  var FALLAS = {

    /* ─── BT · BODY TILTS · el chasis ───────────────────────── */
    early_extension: {
      tecnico: 'Early extension',
      simple: 'Tus caderas se acercan a la pelota en la bajada',
      pilar: 'BT', relacion: ['BT', 'GF'],
      medicion: { id: 'early_extension', lado: 'alto' },
      vista: 'dtl', estado: 'confirmada'
    },
    reverse_spine: {
      tecnico: 'Reverse spine',
      simple: 'Tu torso se inclina hacia el objetivo en el tope del swing',
      pilar: 'BT', relacion: ['BT'],
      medicion: { id: 'inclinacion_top', lado: 'alto' },
      vista: 'face', estado: 'confirmada'
    },
    standing_up: {
      tecnico: 'Standing up',
      simple: 'Te levantas en la bajada y pierdes la postura',
      pilar: 'BT', relacion: ['BT'],
      medicion: { id: 'perdida_columna', lado: 'alto' },
      vista: 'dtl', estado: 'confirmada'
    },
    sway: {
      tecnico: 'Sway',
      simple: 'Te desplazas hacia atrás en la subida en vez de rotar',
      pilar: 'BT', relacion: ['BT', 'GF'],
      medicion: { id: 'sway_top', lado: 'alto' },
      vista: 'face', estado: 'confirmada'
    },
    slide: {
      tecnico: 'Slide',
      simple: 'Te desplazas de más hacia el objetivo en la bajada',
      pilar: 'BT', relacion: ['BT', 'GF'],
      medicion: { id: 'pelvis_impacto', lado: 'alto' },
      vista: 'face', estado: 'confirmada'
    },
    /* ─── GF · GROUND FORCES · el motor ─────────────────────── */
    hanging_back: {
      /* v2.1 · aquí se fusionó "low point behind the ball": las dos apuntaban
         a la misma medición y describían el mismo patrón. Queda una sola,
         con este nombre. PENDIENTE de confirmar con Nico. */
      tecnico: 'Hanging back',
      simple: 'Te quedas apoyado en el pie de atrás y el palo toca el suelo antes que la pelota',
      pilar: 'GF', relacion: ['GF', 'BT'],
      medicion: { id: 'pelvis_impacto', lado: 'bajo' },
      medicionSecundaria: { id: 'inclinacion_impacto', lado: 'bajo' },
      vista: 'face', estado: 'confirmada'
    },
    negative_footwork: {
      tecnico: 'Negative footwork',
      simple: 'Tus pies trabajan en contra del giro',
      pilar: 'GF', relacion: ['GF'],
      medicion: { id: 'talon_atras_ms', lado: 'bajo' },
      vista: 'face', estado: 'confirmada'
    },

    /* ─── KS · KINEMATIC SEQUENCE · la transmisión ──────────── */
    over_the_top: {
      tecnico: 'Over the top',
      simple: 'El palo baja por fuera de la línea',
      pilar: 'KS', relacion: ['KS'],
      medicion: { id: 'manos_afuera_bajada', lado: 'alto' },
      vista: 'dtl', estado: 'confirmada'
    },
    path_interno_excesivo: {
      tecnico: 'Excessive in-to-out (stuck)',
      simple: 'El palo baja demasiado por dentro y te quedas atrapado',
      pilar: 'KS', relacion: ['KS'],
      medicion: { id: 'manos_afuera_bajada', lado: 'bajo' },
      vista: 'dtl', estado: 'por_validar'
    },
    pivot_stall: {
      tecnico: 'Pivot stall',
      simple: 'Tu cuerpo deja de girar antes de pegarle',
      pilar: 'KS', relacion: ['KS', 'GF'],
      medicion: { id: 'pelvis_frena', lado: 'bajo' },
      vista: 'face', estado: 'confirmada'
    },
    casting: {
      tecnico: 'Casting',
      simple: 'Sueltas el palo antes de tiempo en la bajada',
      pilar: 'KS', relacion: ['KS', 'WC'],
      medicion: { id: 'radio_temprano', lado: 'alto' },
      vista: 'dtl', estado: 'confirmada'
    },
    brazos_primero: {
      tecnico: 'Arms first',
      simple: 'La bajada la empiezan los brazos en vez de las caderas',
      pilar: 'KS', relacion: ['KS'],
      medicion: { id: 'cadera_lidera_ms', lado: 'alto' },
      vista: 'face', estado: 'confirmada'
    },
    secuencia_invertida: {
      tecnico: 'Reverse sequence',
      simple: 'Tu cuerpo se mueve en el orden equivocado',
      pilar: 'KS', relacion: ['KS', 'GF'],
      medicion: { id: 'orden_secuencia', lado: 'bajo' },
      vista: 'ambas', estado: 'confirmada'
    },
    disconnection: {
      tecnico: 'Disconnection',
      simple: 'Tus brazos se despegan del cuerpo',
      pilar: 'KS', relacion: ['KS'],
      medicion: { id: 'codo_despegado', lado: 'alto' },
      vista: 'ambas', estado: 'por_validar'
    },
    narrow_downswing: {
      tecnico: 'Narrow downswing',
      simple: 'Tus manos bajan muy pegadas al cuerpo y pierdes ancho',
      pilar: 'KS', relacion: ['KS'],
      medicion: { id: 'ancho_bajada', lado: 'bajo' },
      vista: 'dtl', estado: 'por_validar'
    },

    /* ─── WC · WRIST CONDITIONS · el volante ────────────────── */
    cupping: {
      tecnico: 'Cupping',
      simple: 'Tu muñeca de adelante se quiebra hacia atrás',
      pilar: 'WC', relacion: ['WC'],
      medicion: { id: 'muneca_top', lado: 'alto' },
      vista: 'dtl', estado: 'confirmada'
    },
    bowing_excesivo: {
      tecnico: 'Excessive bowing',
      simple: 'Tu muñeca de adelante se arquea de más',
      pilar: 'WC', relacion: ['WC'],
      medicion: { id: 'muneca_top', lado: 'bajo' },
      vista: 'dtl', estado: 'confirmada'
    },
    flip: {
      tecnico: 'Flip',
      simple: 'Tus manos llegan atrasadas y tratas de levantar la pelota',
      pilar: 'WC', relacion: ['WC', 'KS'],
      medicion: { id: 'manos_impacto', lado: 'bajo' },
      vista: 'face', estado: 'confirmada'
    },
    /* v2.1 · "cara abierta" y "cara cerrada" salieron del catálogo.
       La orientación de la cara del palo no se deduce del cuerpo: MediaPipe
       entrega 33 puntos humanos y ninguno es el palo. Ni siquiera Onform,
       que tiene un modelo 3D propio para golf, reconstruye el palo en 3D
       (lo aproxima desde el video y lo dibuja con línea punteada).
       Vuelven si algún día existe detección de palo. PENDIENTE de Nico. */
  };

  window.MGL_TAX = {

    /* ═══ LO QUE YA EXISTÍA — sin cambios ═══════════════════════ */

    /* ─── Listas cerradas: la IA solo puede usar estos valores ─── */
    componentes: ['cara', 'path', 'lowpoint', 'secuencia',
                  'postura', 'ground', 'conexion', 'distancia'],

    pilares: ['GF', 'KS', 'WC', 'BT'],

    errores: ['slice', 'hook', 'top', 'gordo', 'shank',
              'push', 'pull', 'potencia', 'distancia', 'spin'],

    severidades: ['alta', 'media', 'baja'],

    /* ─── Nombres bonitos para mostrar en pantalla ─── */
    componenteLabel: {
      cara:      'Cara del palo',
      path:      'Path / Trayectoria',
      lowpoint:  'Low point y contacto',
      secuencia: 'Secuencia y rotación',
      postura:   'Postura y ángulos',
      ground:    'Ground forces y presión',
      conexion:  'Conexión y ancho de arco',
      distancia: 'Control de distancia y spin'
    },

    pilarLabel: {
      GF: 'Ground Forces',
      KS: 'Kinematic Sequence',
      WC: 'Wrist Conditions',
      BT: 'Body Tilts'
    },

    errorLabel: {
      slice: 'Slice', hook: 'Hook', top: 'Top', gordo: 'Gordo',
      shank: 'Shank', push: 'Push', pull: 'Pull',
      potencia: 'Pérdida de potencia',
      distancia: 'Control de distancia',
      spin: 'Spin en wedges'
    },

    /* ─── Colores. Ninguno choca con el rojo de severidad alta ─── */
    componenteColor: {
      cara:      '#2dd4bf',
      path:      '#3b82f6',
      lowpoint:  '#f59e0b',
      secuencia: '#ec4899',
      postura:   '#8b5cf6',
      ground:    '#06b6d4',
      conexion:  '#10b981',
      distancia: '#fb923c'
    },

    /* ─── A qué pilar pertenece cada componente. Tabla fija. ─── */
    pilarDe: {
      cara: 'WC', path: 'KS', lowpoint: 'BT', secuencia: 'KS',
      postura: 'BT', ground: 'GF', conexion: 'KS', distancia: 'WC'
    },

    /* ─── Validadores ─── */
    esComponente: function (v) { return this.componentes.indexOf(v) >= 0; },
    esPilar:      function (v) { return this.pilares.indexOf(v)     >= 0; },
    esError:      function (v) { return this.errores.indexOf(v)     >= 0; },
    esSeveridad:  function (v) { return this.severidades.indexOf(v) >= 0; },

    /* ═══ NUEVO — el catálogo de fallas ═════════════════════════ */

    fallas: Object.keys(FALLAS),

    fallaInfo: FALLAS,

    pilarOrden: PILAR_ORDEN,

    esFalla: function (v) { return Object.prototype.hasOwnProperty.call(FALLAS, v); },

    /* Nombre técnico estándar. Es el que usa el Coach IA. */
    fallaTecnico: function (v) { return FALLAS[v] ? FALLAS[v].tecnico : null; },

    /* Nombre en castellano simple. Es el que ve el jugador. */
    fallaSimple: function (v) { return FALLAS[v] ? FALLAS[v].simple : null; },

    /* Pilar principal de una falla. */
    fallaPilar: function (v) { return FALLAS[v] ? FALLAS[v].pilar : null; },

    /* Todas las fallas de un pilar. */
    fallasDePilar: function (p) {
      var out = [];
      for (var k in FALLAS) {
        if (FALLAS[k].pilar === p) out.push(k);
      }
      return out;
    },

    /* Qué falla comprueba una medición del motor, según de qué lado
       del rango esté el valor. Devuelve el id de la falla o null. */
    fallaPorMedicion: function (idMedicion, lado) {
      for (var k in FALLAS) {
        var m = FALLAS[k].medicion;
        if (m && m.id === idMedicion && m.lado === lado) return k;
      }
      return null;
    },

    /* Las fallas que el motor sí puede comprobar con un número. */
    fallasMedibles: function () {
      var out = [];
      for (var k in FALLAS) { if (FALLAS[k].medicion) out.push(k); }
      return out;
    },

    /* Las que todavía dependen del criterio del Coach IA. */
    fallasNoMedibles: function () {
      var out = [];
      for (var k in FALLAS) { if (!FALLAS[k].medicion) out.push(k); }
      return out;
    },

    /* Las que están esperando validación de Nico. */
    fallasPorValidar: function () {
      var out = [];
      for (var k in FALLAS) { if (FALLAS[k].estado === 'por_validar') out.push(k); }
      return out;
    },

    /* Compara dos fallas y dice cuál tiene prioridad.
       Devuelve negativo si 'a' va primero. Para usar con .sort() */
    compararPrioridad: function (a, b) {
      var pa = PILAR_ORDEN[this.fallaPilar(a)] || 99;
      var pb = PILAR_ORDEN[this.fallaPilar(b)] || 99;
      return pa - pb;
    }
  };

  var medibles  = window.MGL_TAX.fallasMedibles().length;
  var porValidar = window.MGL_TAX.fallasPorValidar().length;

  console.log('✅ MGL_TAX v2.2 cargada —',
              window.MGL_TAX.componentes.length, 'componentes,',
              window.MGL_TAX.pilares.length, 'pilares,',
              window.MGL_TAX.fallas.length, 'fallas');
  console.log('   ' + medibles + ' fallas con medición del motor · ' +
              (window.MGL_TAX.fallas.length - medibles) + ' dependen del Coach IA · ' +
              porValidar + ' por validar con Nico');
})();
