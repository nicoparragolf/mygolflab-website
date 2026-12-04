/* ═══════════════════════════════════════════════════════════════════════════
   MyGolfLab · mgl-sesiones.js · v1.0
   LA SESIÓN · una tarde de práctica, con los drills colgando de ella.

   POR QUÉ EXISTE
     Hasta hoy el Training Lab guardaba UNA FILA POR DRILL, enterrada en el
     modal del ejercicio: había que entrar al Lab, abrir un drill, bajar en el
     modal y llenar tres campos. Nadie hace eso después de entrenar dos horas.
     Y cinco drills de una misma tarde quedaban como cinco sesiones.

     Ahora la sesión es una fila y los drills viven dentro de ella.

   LAS TRES PUERTAS DE ENTRADA
     1. "Entrenar ahora" abre una sesión y la deja en curso mientras entrena.
     2. Al terminar se cierra, y ahí se pregunta la SSC.
     3. "Ya entrené" registra una que ya pasó, en tres toques.

   LA SSC AL CERRAR
     Solo se pregunta por las áreas que la sesión tocó, y SIN mostrar la
     respuesta anterior, para no anclar al jugador en lo que puso la última vez.
     El 7 es el umbral de ejecución.

   NO TOCA NADA DE LO QUE YA FUNCIONA. Escribe en `sesiones` y `ssc_registros`,
   y le agrega `sesion_id` a los drills que ya se guardaban.
   ═══════════════════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  var VERSION = '1.0';

  var SB_URL  = 'https://yulpqupmftdjbepqiscs.supabase.co';
  var SB_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl1bHBxdXBtZnRkamJlcHFpc2NzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQxNDA0NjYsImV4cCI6MjA4OTcxNjQ2Nn0.e-8SEni5uxUoigXCkVM2VYm7UrHYxxVl7hPsUrZvYao';

  /* Las cuatro áreas de la SSC. Son las mismas por las que se pregunta al
     cerrar: no inventamos un quinto eje. */
  /* 2026-12-03 · La definición de la SSC vive ACÁ y en ningún otro lado.
     Antes estaba escrita a mano en el dashboard y la hoja de cierre no la
     tenía, así que el jugador podía leer una cosa en un sitio y otra en
     otro. Ahora las dos la leen de aquí y por construcción son iguales. */
  /* 2026-12-04 · Se fueron dos párrafos: el que explicaba el promedio
     ponderado y el que explicaba contra qué compara la flecha. Los dos
     describían la máquina, no el dato. Para ver cómo cambió el número está
     el filtro del gráfico, que lo muestra en vez de contarlo. */
  var SSC_QUE_ES =
    '<p><b>SSC</b> es tu sensaci\u00f3n subjetiva de control: del 1 al 10, qu\u00e9 tan ' +
    'en control te sentiste en cada \u00e1rea.</p>' +
    '<p>El <b>7 es el umbral de ejecuci\u00f3n</b>. De ah\u00ed para arriba tienes la ' +
    'confianza para ejecutar el tiro que quieres; de ah\u00ed para abajo te conviene ' +
    'cambiar de estrategia y jugar el tiro que te sale seguro. Por eso la ' +
    'marca est\u00e1 en el 7.</p>' +
    '<p>El n\u00famero que ves en Hoy es el <b>promedio de tus \u00faltimas sesiones</b>.</p>';

  /* Qué comprende cada área. Va aparte de SSC_QUE_ES porque es por área: en
     la pantalla de un área sale sólo la suya, no las cuatro. Sin esto, dos
     jugadores pueden estar puntuando cosas distintas bajo el mismo nombre
     — un tiro de 60 yardas es approach para uno y juego corto para otro — y
     entonces el número deja de ser comparable ni consigo mismo. */
  var AREA_QUE_ES = {
    driving:  'Todo lo que pegas <b>desde el tee</b>.',
    approach: 'Tus <b>tiros a green</b>, desde 50 yardas hacia atr\u00e1s.',
    corto:    'Todo lo que pasa a <b>menos de 50 yardas</b> del green.',
    putt:     'Lo que juegas <b>sobre el green</b>.'
  };

  var AREAS = [
    { id: 'driving',  nombre: 'Driving'    },
    { id: 'approach', nombre: 'Approach'   },
    { id: 'corto',    nombre: 'Juego corto' },
    { id: 'putt',     nombre: 'Putt'       }
  ];

  var TIPOS = [
    { id: 'entrenamiento',     nombre: 'Entrenamiento' },
    { id: 'vuelta_practica',   nombre: 'Vuelta de práctica' },
    { id: 'vuelta_campeonato', nombre: 'Vuelta de campeonato' },
    /* 2026-12-04 · "Combine" pasó a "Lab Test": Trackman Combine es un
       producto con dueño, y llamarlo igual nos ponía a parecer una
       imitación cuando el nuestro es otro test. */
    { id: 'lab_test',          nombre: 'Lab Test' },
    { id: 'mini_lab_test',     nombre: 'Mini Lab Test' }
  ];

  /* Los lugares que definimos para el planificador */
  var LUGARES = [
    'Cancha de práctica', 'Zona de approach', 'Bunker',
    'Putting green', 'Cancha', 'Fuera del club'
  ];

  /* De 15 en 15 hasta 120, como quedó definido */
  var DURACIONES = [15, 30, 45, 60, 75, 90, 105, 120];

  var UMBRAL_SSC = 7;

  /* Qué categoría del Training Lab cae en qué área de la SSC. Mental y
     Desafíos de Campo no mapean a ninguna: no se les pregunta SSC. */
  var CATEGORIA_A_AREA = {
    'Putting': 'putt',
    'Short Game': 'corto',
    'Short Game/Bunker': 'corto',
    'Approach': 'approach',
    'Tee': 'driving'
  };

  var ACTUAL = null;
  var ULTIMO_ERROR = null;


  /* ═══ CONEXIÓN ═══ Reutiliza el cliente que ya exista. */
  function cliente() {
    var cand = [window.sb, window.supabaseClient, window._sb, window.MGL_SB];
    for (var i = 0; i < cand.length; i++) {
      if (cand[i] && typeof cand[i].from === 'function' && cand[i].auth) return cand[i];
    }
    if (window.supabase && typeof window.supabase.createClient === 'function') {
      window.sb = window.supabase.createClient(SB_URL, SB_ANON);
      return window.sb;
    }
    return null;
  }

  async function usuario() {
    var c = cliente();
    if (!c) return null;
    try {
      var r = await c.auth.getSession();
      return (r.data && r.data.session) ? r.data.session.user : null;
    } catch (e) { return null; }
  }


  /* ═══ AYUDAS PURAS ═══ */

/* 2026-12-03 · El catálogo para el buscador del cierre.

     Trae sólo los drills de las áreas que el jugador entrenó: si trabajó
     driving y juego corto, buscar entre los 270 completos sería hacerle
     descartar a mano los de putting que no tocó.

     Se cachea por sesión: la hoja se puede abrir y cerrar varias veces y no
     tiene sentido volver a pedir lo mismo. */
  var CACHE_DRILLS = {};

  async function drillsDeAreas(areas) {
    var lista = unirAreas(areas);
    if (!lista.length) lista = AREAS.map(function (a) { return a.id; });

    var cats = [];
    Object.keys(CATEGORIA_A_AREA).forEach(function (cat) {
      if (lista.indexOf(CATEGORIA_A_AREA[cat]) > -1) cats.push(cat);
    });
    if (!cats.length) return [];

    var clave = cats.slice().sort().join('|');
    if (CACHE_DRILLS[clave]) return CACHE_DRILLS[clave];

    var c = cliente();
    if (!c) return [];
    try {
      var r = await c.from('drills')
        .select('id, name, category, tipologia, tipo_puntuacion')
        .in('category', cats)
        .order('name');
      if (r.error) throw r.error;
      CACHE_DRILLS[clave] = (r.data || []).map(function (d) {
        return { id: d.id, nombre: d.name, categoria: d.category,
                 tipologia: d.tipologia || null,
                 /* Cómo se puntúa este drill, para que la hoja de cierre
                    muestre el campo que corresponde: dos botones en los de
                    logrado, un número en los demás. */
                 puntuacion: d.tipo_puntuacion || 'numerica',
                 origen: 'rendimiento' };
      });
      return CACHE_DRILLS[clave];
    } catch (e) {
      ULTIMO_ERROR = e.message || String(e);
      return [];
    }
  }

  /* Busca sin acentos y sin mayúsculas: quien escribe "tecnica" tiene que
     encontrar "Técnica". Lo que empieza con el texto va primero, porque es
     lo que el jugador está tecleando. */
  function normalizar(t) {
    return String(t || '').toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  /* Elige unos pocos drills DISTINTOS entre sí.

     2026-12-04 · La pantalla de approach ofrecía "3 Lives 100-150Y",
     "3 Lives 150-200Y" y "3 Lives 50-100Y": el mismo drill tres veces, con
     otra distancia. Tres sugerencias que son una sola no son tres
     sugerencias. Es el mismo error que tuvo la vitrina de logros cuando
     mostraba ANALISTA tres veces.

     Se desempata por familia (las dos primeras palabras del nombre) y después
     por tipología, para que las tres trabajen cosas distintas. Si no alcanzan
     los distintos, se completa con lo que haya: mejor tres repetidos que dos. */
  function familiaDe(nombre) {
    return String(nombre || '').toLowerCase().split(/\s+/).slice(0, 2).join(' ');
  }

  function drillsVariados(lista, cuantos) {
    cuantos = cuantos || 3;
    var familias = {}, tipos = {}, elegidos = [], resto = [];

    lista.forEach(function (d) {
      var f = familiaDe(d.nombre), t = d.tipologia || '';
      if (elegidos.length < cuantos && !familias[f] && !tipos[t]) {
        familias[f] = true; tipos[t] = true; elegidos.push(d);
      } else { resto.push(d); }
    });
    /* Segunda pasada: sólo familia distinta, aflojando la tipología. */
    resto.forEach(function (d) {
      if (elegidos.length >= cuantos) return;
      var f = familiaDe(d.nombre);
      if (!familias[f]) { familias[f] = true; elegidos.push(d); }
    });
    for (var i = 0; elegidos.length < cuantos && i < resto.length; i++) {
      if (elegidos.indexOf(resto[i]) < 0) elegidos.push(resto[i]);
    }
    return elegidos;
  }

  function buscarDrills(lista, texto) {
    var q = normalizar(texto).trim();
    if (!q) return lista.slice(0, 30);
    var empiezan = [], contienen = [];
    lista.forEach(function (d) {
      var n = normalizar(d.nombre);
      if (n.indexOf(q) === 0) empiezan.push(d);
      else if (n.indexOf(q) > -1 || normalizar(d.tipologia).indexOf(q) > -1) contienen.push(d);
    });
    return empiezan.concat(contienen).slice(0, 30);
  }

  /* Anota los drills que el jugador dice haber hecho, colgados de la sesión.
     Sin puntaje: acá sólo se registra QUE los hizo; el puntaje se toma en
     MyLab, al hacerlos de verdad.

     Va a sesion_drills y NO a training_sessions, aunque las columnas se
     parezcan. training_sessions guarda el puntaje de los drills medidos en
     MyLab: si estos cayeran ahí, el logro "Mapa completo" (las 6 áreas en un
     mes) se ganaría sin haber hecho ningún drill, y el récord "Más drills en
     un mes" contaría drills que nadie midió. Son dos cosas distintas: lo
     técnico se hace en la cancha de práctica, lo de rendimiento en MyLab. */
  async function anotarDrills(sesionId, drills) {
    if (!sesionId || !drills || !drills.length) return 0;
    var c = cliente(); if (!c) return 0;
    var u = await usuario(); if (!u) return 0;

    var filas = drills.map(function (d) {
      var f = { user_id: u.id, sesion_id: sesionId, drill_id: String(d.id),
                drill_nombre: d.nombre || null, categoria: d.categoria || null,
                puntuacion: d.puntuacion || null, resultado: null, logrado: null };
      /* El resultado va al campo que corresponde a su tipo. Si el jugador
         no anotó nada, los dos quedan en null: hizo el drill sin contar,
         que no es lo mismo que haberlo hecho pésimo. */
      if (d.resultado != null) {
        if (d.puntuacion === 'logrado') f.logrado = !!d.resultado;
        else f.resultado = Number(d.resultado);
      }
      return f;
    });
    try {
      var r = await c.from('sesion_drills').insert(filas);
      if (r.error) throw r.error;
      return filas.length;
    } catch (e) {
      ULTIMO_ERROR = e.message || String(e);
      return 0;
    }
  }

  function areaDeCategoria(cat) {
    return CATEGORIA_A_AREA[cat] || null;
  }

  function nombreDeArea(id) {
    for (var i = 0; i < AREAS.length; i++) if (AREAS[i].id === id) return AREAS[i].nombre;
    return id;
  }

  /* Une áreas sin repetir y descartando lo que no es un área válida */
  function unirAreas() {
    var validas = {}, out = [];
    AREAS.forEach(function (a) { validas[a.id] = true; });
    for (var i = 0; i < arguments.length; i++) {
      var lista = arguments[i] || [];
      for (var j = 0; j < lista.length; j++) {
        var a = lista[j];
        if (validas[a] && out.indexOf(a) === -1) out.push(a);
      }
    }
    return out;
  }

  /* Por qué áreas hay que preguntar la SSC al cerrar.
     · Una vuelta toca las cuatro: se juega con todos los palos.
     · Un entrenamiento, solo las que trabajó.
     · Si no quedó registrada ninguna, se pregunta por las cuatro antes que
       por ninguna: es mejor preguntar de más que perder el dato. */
  function areasAPreguntar(sesion) {
    if (!sesion) return [];
    var tipo = sesion.tipo || 'entrenamiento';
    if (tipo === 'vuelta_practica' || tipo === 'vuelta_campeonato') {
      return AREAS.map(function (a) { return a.id; });
    }
    var suyas = unirAreas(sesion.areas);
    return suyas.length ? suyas : AREAS.map(function (a) { return a.id; });
  }

  /* La SSC de una vuelta es obligatoria; la de un entrenamiento se puede
     saltar. Lo definimos así en el tema 5. */
  function sscObligatoria(sesion) {
    var t = sesion && sesion.tipo;
    return t === 'vuelta_practica' || t === 'vuelta_campeonato';
  }

  /* Minutos entre el inicio y el fin, redondeado a 5. Null si no se puede. */
  function duracionReal(inicio, fin) {
    if (!inicio || !fin) return null;
    var min = (new Date(fin) - new Date(inicio)) / 60000;
    if (!(min > 0)) return null;
    if (min > 600) return 600;              /* el tope que acepta la base */
    return Math.max(5, Math.round(min / 5) * 5);
  }

  function validarSSC(valores) {
    var errores = [];
    Object.keys(valores || {}).forEach(function (a) {
      var v = valores[a];
      if (v == null || v === '') return;
      if (!nombreDeArea(a) || !areaValida(a)) { errores.push('Área desconocida: ' + a); return; }
      var n = Number(v);
      if (!isFinite(n) || n < 1 || n > 10) errores.push('La SSC de ' + nombreDeArea(a) + ' tiene que estar entre 1 y 10');
    });
    return errores;
  }

  function areaValida(id) {
    for (var i = 0; i < AREAS.length; i++) if (AREAS[i].id === id) return true;
    return false;
  }


  /* ═══ LEER ═══ */

  async function cargarActual() {
    ULTIMO_ERROR = null;
    var c = cliente(); if (!c) { ULTIMO_ERROR = 'no hay conexión con el servidor'; return null; }
    var u = await usuario(); if (!u) { ULTIMO_ERROR = 'no hay una sesión iniciada'; return null; }

    var r = await c.from('sesiones').select('*')
      .eq('user_id', u.id).eq('estado', 'en_curso').limit(1);
    if (r.error) { ULTIMO_ERROR = r.error.message; return null; }
    ACTUAL = (r.data && r.data[0]) || null;
    return ACTUAL;
  }

  function actual() { return ACTUAL; }

  async function recientes(n) {
    var c = cliente(); if (!c) return [];
    var u = await usuario(); if (!u) return [];
    var r = await c.from('sesiones').select('*')
      .eq('user_id', u.id).eq('estado', 'terminada')
      .order('fin', { ascending: false }).limit(n || 10);
    if (r.error) { ULTIMO_ERROR = r.error.message; return []; }
    return r.data || [];
  }


  /* ═══ ABRIR ═══
     Deja una sesión en curso mientras el jugador entrena. Solo puede haber
     una: la base lo impide con un índice único, así que si ya hay otra, se
     devuelve esa en vez de fallar. */
  async function abrir(opts) {
    opts = opts || {};
    ULTIMO_ERROR = null;
    var c = cliente(); if (!c) { ULTIMO_ERROR = 'no hay conexión con el servidor'; return null; }
    var u = await usuario(); if (!u) { ULTIMO_ERROR = 'no hay una sesión iniciada'; return null; }

    var yaHay = await cargarActual();
    if (yaHay) return yaHay;

    var fila = {
      user_id: u.id,
      estado: 'en_curso',
      tipo: opts.tipo || 'entrenamiento',
      inicio: new Date().toISOString(),
      lugar: opts.lugar || null,
      areas: unirAreas(opts.areas),
      duracion_min: opts.duracion_min || null,
      foco_id: opts.foco_id || null,
      origen: 'app'
    };

    var r = await c.from('sesiones').insert(fila).select('*').limit(1);
    if (r.error) {
      /* Carrera con otra pestaña: alguien la abrió primero */
      if (/duplicate key|unique/i.test(r.error.message)) return await cargarActual();
      ULTIMO_ERROR = r.error.message;
      return null;
    }
    ACTUAL = (r.data && r.data[0]) || null;
    return ACTUAL;
  }


  /* ═══ AGREGAR UN ÁREA SOBRE LA MARCHA ═══
     Cuando el jugador guarda un drill, su categoría suma el área a la sesión
     abierta. Así, al cerrar, se le pregunta la SSC de lo que de verdad tocó. */
  async function sumarArea(area) {
    if (!ACTUAL || !areaValida(area)) return ACTUAL;
    if ((ACTUAL.areas || []).indexOf(area) !== -1) return ACTUAL;

    var c = cliente(); if (!c) return ACTUAL;
    var nuevas = unirAreas(ACTUAL.areas, [area]);
    var r = await c.from('sesiones').update({ areas: nuevas })
      .eq('id', ACTUAL.id).select('*').limit(1);
    if (r.error) { ULTIMO_ERROR = r.error.message; return ACTUAL; }
    ACTUAL = (r.data && r.data[0]) || ACTUAL;
    return ACTUAL;
  }


  /* ═══ CERRAR ═══
     Termina la sesión y guarda la SSC. Si la SSC falla, la sesión igual queda
     cerrada: perder el registro de que entrenó sería peor que perder la SSC. */
  async function cerrar(opts) {
    opts = opts || {};
    ULTIMO_ERROR = null;
    var c = cliente(); if (!c) { ULTIMO_ERROR = 'no hay conexión con el servidor'; return null; }
    var u = await usuario(); if (!u) { ULTIMO_ERROR = 'no hay una sesión iniciada'; return null; }

    var s = ACTUAL || await cargarActual();
    if (!s) { ULTIMO_ERROR = 'no hay ninguna sesión abierta'; return null; }

    var malos = validarSSC(opts.ssc);
    if (malos.length) { ULTIMO_ERROR = malos[0]; return null; }

    var fin = new Date().toISOString();
    var cambios = {
      estado: 'terminada',
      fin: fin,
      duracion_min: opts.duracion_min || duracionReal(s.inicio, fin) || s.duracion_min || null,
      notas: opts.notas || s.notas || null
    };
    if (opts.areas) cambios.areas = unirAreas(s.areas, opts.areas);

    /* Los datos de la vuelta: hoyos, score, putts y penalidades. Solo se
       guardan en una vuelta, y solo los que vengan con valor: un campo que el
       jugador dejó en blanco tiene que quedar en null y no en cero, porque
       "cero penalidades" y "no me acuerdo" no son lo mismo — y de esa
       diferencia depende el logro "Vuelta limpia". */
    if (opts.vuelta && esVuelta(s)) {
      ['hoyos', 'score', 'putts', 'penalidades'].forEach(function (k) {
        var v = opts.vuelta[k];
        if (v === null || v === undefined || v === '') return;
        var n = Number(v);
        if (isFinite(n)) cambios[k] = Math.round(n);
      });
    }

    var r = await c.from('sesiones').update(cambios).eq('id', s.id).select('*').limit(1);
    if (r.error) { ULTIMO_ERROR = r.error.message; return null; }
    var cerrada = (r.data && r.data[0]) || null;
    ACTUAL = null;

    await guardarSSC(c, u, cerrada, opts.ssc);
    return cerrada;
  }

  function esVuelta(s) {
    var t = s && s.tipo;
    return t === 'vuelta_practica' || t === 'vuelta_campeonato';
  }

  async function guardarSSC(c, u, sesion, valores) {
    if (!valores || !sesion) return;
    var filas = [];
    Object.keys(valores).forEach(function (a) {
      var v = valores[a];
      if (v == null || v === '' || !areaValida(a)) return;
      filas.push({
        user_id: u.id,
        sesion_id: sesion.id,
        area: a,
        valor: Number(v),
        contexto: sesion.tipo || 'entrenamiento',
        fecha: sesion.fin || new Date().toISOString()
      });
    });
    if (!filas.length) return;
    var r = await c.from('ssc_registros').insert(filas);
    /* La sesión ya quedó cerrada. Si la SSC falla se avisa, pero no se
       deshace nada: el registro de que entrenó vale más. */
    if (r.error) ULTIMO_ERROR = 'La sesión quedó guardada, pero la SSC no: ' + r.error.message;
  }


  /* ═══ REGISTRAR UNA QUE YA PASÓ ═══
     El camino de tres toques: cuándo, cuánto, y listo. Sin abrir ni cerrar.
     Esto es lo que faltaba: hoy no hay forma de anotar que fuiste a la cancha
     de práctica si no abriste un drill del catálogo. */
  async function registrar(opts) {
    opts = opts || {};
    ULTIMO_ERROR = null;
    var c = cliente(); if (!c) { ULTIMO_ERROR = 'no hay conexión con el servidor'; return null; }
    var u = await usuario(); if (!u) { ULTIMO_ERROR = 'no hay una sesión iniciada'; return null; }

    var malos = validarSSC(opts.ssc);
    if (malos.length) { ULTIMO_ERROR = malos[0]; return null; }

    var cuando = opts.fecha ? new Date(opts.fecha) : new Date();
    if (isNaN(cuando.getTime())) { ULTIMO_ERROR = 'esa fecha no se entiende'; return null; }
    if (cuando > new Date()) { ULTIMO_ERROR = 'esa sesión todavía no ocurre'; return null; }

    var dur = opts.duracion_min ? Number(opts.duracion_min) : null;
    if (dur != null && (!isFinite(dur) || dur <= 0 || dur > 600)) {
      ULTIMO_ERROR = 'la duración tiene que estar entre 1 y 600 minutos'; return null;
    }

    var fila = {
      user_id: u.id,
      estado: 'terminada',
      tipo: opts.tipo || 'entrenamiento',
      inicio: cuando.toISOString(),
      fin: cuando.toISOString(),
      duracion_min: dur,
      lugar: opts.lugar || null,
      areas: unirAreas(opts.areas),
      foco_id: opts.foco_id || null,
      notas: opts.notas || null,
      origen: 'registrada'
    };

    var r = await c.from('sesiones').insert(fila).select('*').limit(1);
    if (r.error) { ULTIMO_ERROR = r.error.message; return null; }
    var creada = (r.data && r.data[0]) || null;

    await guardarSSC(c, u, creada, opts.ssc);
    return creada;
  }


  /* ═══ CANCELAR ═══ El jugador abrió una sesión y no entrenó. No cuenta. */
  async function cancelar() {
    ULTIMO_ERROR = null;
    var c = cliente(); if (!c) return false;
    var s = ACTUAL || await cargarActual();
    if (!s) return false;
    var r = await c.from('sesiones')
      .update({ estado: 'cancelada', fin: new Date().toISOString(), cuenta_racha: false })
      .eq('id', s.id);
    if (r.error) { ULTIMO_ERROR = r.error.message; return false; }
    ACTUAL = null;
    return true;
  }


  window.MGL_SESIONES = {
    SSC_QUE_ES: SSC_QUE_ES,
    AREA_QUE_ES: AREA_QUE_ES,
    drillsDeAreas: drillsDeAreas,
    buscarDrills: buscarDrills,
    drillsVariados: drillsVariados,
    anotarDrills: anotarDrills,
    VERSION: VERSION,
    AREAS: AREAS,
    TIPOS: TIPOS,
    LUGARES: LUGARES,
    DURACIONES: DURACIONES,
    UMBRAL_SSC: UMBRAL_SSC,

    abrir: abrir,
    actual: actual,
    cargarActual: cargarActual,
    sumarArea: sumarArea,
    cerrar: cerrar,
    registrar: registrar,
    cancelar: cancelar,
    recientes: recientes,
    error: function () { return ULTIMO_ERROR; },

    /* Puras, para poder probarlas sin base de datos */
    _areaDeCategoria: areaDeCategoria,
    _nombreDeArea: nombreDeArea,
    _unirAreas: unirAreas,
    _areasAPreguntar: areasAPreguntar,
    _sscObligatoria: sscObligatoria,
    _esVuelta: esVuelta,
    _duracionReal: duracionReal,
    _validarSSC: validarSSC
  };

  console.log('%c  ◆ MGL SESIONES v' + VERSION + ' — una sesión es una fila, los drills van adentro',
              'color:#D4C5A9');
})();
