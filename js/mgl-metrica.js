/* mgl-metrica.js · v1.0 · 2026-12-03
   ─────────────────────────────────────────────────────────────────────────
   Los datos de UNA métrica a lo largo del tiempo, para la pantalla de
   profundidad que se abre al tocar un área en Hoy.

   Por qué existe:
     El dashboard muestra el número de hoy. Esta pantalla muestra de dónde
     viene. Son preguntas distintas y por eso no cabían en la misma celda:
     "¿cómo estoy?" se responde con un número, "¿estoy mejorando?" se
     responde con una serie.

   Una sola pantalla para todas las métricas, con selector arriba. No una
   tarjeta por área: las cuatro áreas de la SSC se miran igual, se calculan
   igual y se explican igual, así que cuatro páginas serían la misma página
   cuatro veces. El área llega por la URL (?m=ssc_driving) para que desde Hoy
   se pueda abrir directo la que se tocó.

   De dónde sale cada cosa:
     · SSC por área  → ssc_registros, con el mismo promedio ponderado que usa
                       el dashboard. Se importa de MGL_DASH para que las
                       dos pantallas no puedan dar números distintos.
     · Score, putts
       y penalidades → sesiones, sólo las vueltas terminadas.

   Lo que NO hay todavía, y por eso no aparece en el selector:
     · El índice técnico por falla: vive en swing_analyses y necesita su
       propia forma de agregar, que no es un promedio.
     · El combine: todavía no se registra en ninguna parte.
   ───────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var VERSION = '1.0';
  var ULTIMO_ERROR = null;

  var SB_URL  = 'https://yulpqupmftdjbepqiscs.supabase.co';
  var SB_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl1bHBxdXBtZnRkamJlcHFpc2NzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQxNDA0NjYsImV4cCI6MjA4OTcxNjQ2Nn0.e-8SEni5uxUoigXCkVM2VYm7UrHYxxVl7hPsUrZvYao';

  /* El mínimo para comparar dos períodos. Con menos, la diferencia entre un
     mes y otro es ruido: una sola sesión mala mueve el promedio medio punto
     y el jugador leería como caída lo que es azar. */
  var MIN_COMPARAR = 4;

  /* ═══ EL CATÁLOGO DE MÉTRICAS ═══
     `mejor` dice hacia dónde es mejorar: en la SSC subir, en el score bajar.
     Sin esto la flecha verde apuntaría hacia arriba en los putts, que es
     justo lo contrario de lo que el jugador quiere. */
  var METRICAS = [
    { id: 'ssc_driving',  grupo: 'SSC', sub: 'Driving',     fuente: 'ssc',
      area: 'driving',  min: 1, max: 10, umbral: 7, mejor: 'arriba', unidad: '/10' },
    { id: 'ssc_approach', grupo: 'SSC', sub: 'Approach',    fuente: 'ssc',
      area: 'approach', min: 1, max: 10, umbral: 7, mejor: 'arriba', unidad: '/10' },
    { id: 'ssc_corto',    grupo: 'SSC', sub: 'Juego corto', fuente: 'ssc',
      area: 'corto',    min: 1, max: 10, umbral: 7, mejor: 'arriba', unidad: '/10' },
    { id: 'ssc_putt',     grupo: 'SSC', sub: 'Putt',        fuente: 'ssc',
      area: 'putt',     min: 1, max: 10, umbral: 7, mejor: 'arriba', unidad: '/10' },

    { id: 'score',        grupo: 'Vuelta', sub: 'Score',        fuente: 'vuelta',
      campo: 'score',       mejor: 'abajo', unidad: 'golpes' },
    { id: 'putts',        grupo: 'Vuelta', sub: 'Putts',        fuente: 'vuelta',
      campo: 'putts',       mejor: 'abajo', unidad: 'putts' },
    { id: 'penalidades',  grupo: 'Vuelta', sub: 'Penalidades',  fuente: 'vuelta',
      campo: 'penalidades', mejor: 'abajo', unidad: 'golpes' }
  ];

  /* Los períodos del selector. No hay "Semana": con dos o tres registros
     semanales el gráfico son tres puntos y una línea que sube o baja al azar.
     El paso es cada cuánto se toma un punto de la serie. */
  var PERIODOS = [
    { id: 'mes', nombre: 'Mes', dias: 30,  pasoDias: 5 },
    { id: '6m',  nombre: '6M',  dias: 182, pasoDias: 14 },
    { id: 'ano', nombre: 'Año', dias: 365, pasoDias: 30 }
  ];

  function metricaPorId(id) {
    for (var i = 0; i < METRICAS.length; i++) if (METRICAS[i].id === id) return METRICAS[i];
    return null;
  }
  function periodoPorId(id) {
    for (var i = 0; i < PERIODOS.length; i++) if (PERIODOS[i].id === id) return PERIODOS[i];
    return PERIODOS[0];
  }

  /* ═══ LA CARGA ═══ */
  var CACHE = null;

  function cliente() {
    try {
      if (!window.supabase || !window.supabase.createClient) return null;
      return window.supabase.createClient(SB_URL, SB_ANON);
    } catch (e) { return null; }
  }

  async function cargar() {
    if (CACHE) return CACHE;
    var c = cliente();
    if (!c) { ULTIMO_ERROR = 'No se pudo conectar.'; return null; }
    try {
      var ses = await c.auth.getSession();
      var u = ses && ses.data && ses.data.session && ses.data.session.user;
      if (!u) { ULTIMO_ERROR = 'Sin sesión.'; return null; }

      var r1 = await c.from('ssc_registros').select('area, valor, fecha')
                      .eq('user_id', u.id).order('fecha');
      if (r1.error) throw r1.error;

      var r2 = await c.from('sesiones')
                      .select('inicio, fin, creado, tipo, estado, score, putts, penalidades, hoyos')
                      .eq('user_id', u.id).eq('estado', 'terminada').order('inicio');
      if (r2.error) throw r2.error;

      CACHE = { ssc: r1.data || [], sesiones: r2.data || [] };
      return CACHE;
    } catch (e) {
      ULTIMO_ERROR = e.message || String(e);
      return null;
    }
  }

  /* ═══ LAS SERIES ═══ */

  /* La SSC en una fecha: se delega en el dashboard a propósito. Si esta
     pantalla recalculara el promedio por su cuenta, bastaría con que alguien
     tocara una de las dos para que el número de Hoy y el de acá dejaran de
     coincidir, y el jugador no tendría forma de saber cuál creer. */
  function sscEn(registros, area, cuando) {
    var D = window.MGL_DASH;
    if (!D || !D._sscDeArea) return null;
    var r = D._sscDeArea(registros, area, cuando);
    return r ? r.valor : null;
  }

  /* Los valores crudos de una métrica dentro de una ventana. Para la SSC son
     los registros; para una vuelta, el campo de cada vuelta terminada. */
  function crudos(datos, m, desde, hasta) {
    var out = [];
    if (m.fuente === 'ssc') {
      datos.ssc.forEach(function (r) {
        if (r.area !== m.area) return;
        var f = new Date(r.fecha);
        if (f < desde || f > hasta) return;
        out.push({ fecha: f, valor: Number(r.valor) });
      });
    } else {
      datos.sesiones.forEach(function (s) {
        if (String(s.tipo || '').indexOf('vuelta') !== 0) return;
        if (s[m.campo] == null) return;
        var f = new Date(s.inicio || s.fin || s.creado);
        if (f < desde || f > hasta) return;
        out.push({ fecha: f, valor: Number(s[m.campo]) });
      });
    }
    out.sort(function (a, b) { return a.fecha - b.fecha; });
    return out;
  }

  /* La serie que se dibuja. La SSC se muestrea porque es un promedio móvil y
     tiene valor cualquier día; una vuelta es un evento, así que cada vuelta es
     su propio punto y no se inventa nada entremedio.

     2026-12-04 · El muestreo arranca en el PRIMER REGISTRO, no al principio
     del período, y el paso se calcula para que siempre salgan unos 8 puntos.

     Antes empezaba hace 30 días y avanzaba de 5 en 5. Para un jugador con 18
     registros en cuatro días, las seis primeras muestras caían antes de que
     tuviera un solo dato: devolvían null y la serie terminaba con UN punto.
     El gráfico decía "con un registro más vas a ver la línea" teniendo 18, y
     como la banda se dibuja dentro del gráfico, tampoco se veía. Justo al
     jugador que más registra le mostrábamos la pantalla vacía. */
  var PUNTOS_OBJETIVO = 8;
  /* Bajo este tramo, el promedio móvil aplana todo y se dibujan los
     registros crudos. Son dos medias vidas del ponderado (10 días). */
  var DIAS_CRUDOS = 20;

  function serie(datos, m, periodo, corte) {
    var p = periodoPorId(periodo);
    var hasta = new Date(corte || Date.now());
    var desde = new Date(hasta.getTime() - p.dias * 86400000);

    if (m.fuente !== 'ssc') {
      return crudos(datos, m, desde, hasta).map(function (x) {
        return { fecha: x.fecha, valor: x.valor };
      });
    }

    /* Dónde empieza de verdad el historial dentro de la ventana. */
    var dentro = crudos(datos, m, desde, hasta);
    if (!dentro.length) return [];
    var inicio = Math.max(desde.getTime(), dentro[0].fecha.getTime());
    var tramo = hasta.getTime() - inicio;

    /* Con historial corto se dibujan los REGISTROS, no el promedio móvil.

       El promedio pesa media vida 10 días sobre una ventana de 6 semanas: en
       un tramo de pocos días los pesos son casi iguales y la línea sale
       plana, aunque el jugador haya pasado de 8.7 a 5.3. Peor todavía: la
       flecha de Hoy compara registros, así que marcaría una caída fuerte
       mientras el gráfico muestra una línea quieta, y las dos cosas estarían
       en la misma pantalla contradiciéndose.

       Bajo el umbral, cada registro es su propio punto. Es lo que el jugador
       reportó, está en la misma escala que la banda gris, y coincide con la
       flecha. La pantalla dice cuál de las dos está mirando. */
    if (tramo < DIAS_CRUDOS * 86400000) {
      var pts = dentro.map(function (x) { return { fecha: x.fecha, valor: x.valor }; });
      pts.crudos = true;
      return pts;
    }

    var paso = Math.max(3600000, Math.min(p.pasoDias * 86400000,
                                          tramo / (PUNTOS_OBJETIVO - 1)));
    var puntos = [];
    for (var t = inicio; t <= hasta.getTime(); t += paso) {
      var v = sscEn(datos.ssc, m.area, t);
      if (v != null) puntos.push({ fecha: new Date(t), valor: v });
    }
    /* El último punto siempre es hoy, aunque no caiga en el paso: el jugador
       viene a ver dónde está ahora, no dónde estaba el martes. */
    var hoyV = sscEn(datos.ssc, m.area, hasta.getTime());
    if (hoyV != null) {
      var ultimo = puntos[puntos.length - 1];
      if (!ultimo || hasta - ultimo.fecha > paso / 2) {
        puntos.push({ fecha: hasta, valor: hoyV });
      }
    }
    return puntos;
  }

  /* ═══ EL RESUMEN ═══
     El promedio del período y el del período anterior, para el delta. */
  function resumen(datos, m, periodo, corte) {
    var p = periodoPorId(periodo);
    var hasta = new Date(corte || Date.now());
    var desde = new Date(hasta.getTime() - p.dias * 86400000);
    var antesDesde = new Date(desde.getTime() - p.dias * 86400000);

    var ahora = crudos(datos, m, desde, hasta);
    var antes = crudos(datos, m, antesDesde, desde);

    function prom(lista) {
      if (!lista.length) return null;
      var s = 0;
      lista.forEach(function (x) { s += x.valor; });
      return Math.round((s / lista.length) * 10) / 10;
    }

    var v = prom(ahora), a = prom(antes);
    /* El delta se calla cuando cualquiera de los dos lados es flaco. Mostrar
       "subiste 0.4" comparando contra dos registros es inventar precisión.

       2026-12-04 · Si el período anterior está vacío porque el jugador recién
       empezó, se compara contra sus propios registros anteriores en vez de
       contra un mes que no existe. Es la misma regla que la flecha de Hoy:
       quien más usa la app no tiene por qué ser el último en ver movimiento. */
    var comparable = v != null && a != null &&
                     ahora.length >= MIN_COMPARAR && antes.length >= MIN_COMPARAR;
    var porRegistros = false;

    if (!comparable && v != null && ahora.length >= MIN_COMPARAR * 2) {
      var mitad = Math.floor(ahora.length / 2);
      var viejos = ahora.slice(0, mitad), nuevos = ahora.slice(mitad);
      var pv = prom(viejos), pn = prom(nuevos);
      if (pv != null && pn != null) {
        v = pn; a = pv; comparable = true; porRegistros = true;
      }
    }

    return {
      valor: v,
      anterior: a,
      n: ahora.length,
      n_antes: antes.length,
      comparable: comparable,
      /* true cuando la comparación es contra los registros anteriores del
         mismo período y no contra el período previo: la pantalla lo dice,
         para que el jugador sepa contra qué se está comparando. */
      por_registros: porRegistros,
      delta: comparable ? Math.round((v - a) * 10) / 10 : null,
      /* "mejora" ya aplica la dirección: en el score, bajar es mejorar. */
      mejora: !comparable ? null
            : (m.mejor === 'abajo' ? v < a : v > a),
      desde: desde, hasta: hasta,
      min_comparar: MIN_COMPARAR
    };
  }

  /* ═══ LA DISTRIBUCIÓN ═══
     Cómo se reparten los registros, no sólo su promedio. Dos jugadores con
     6.2 de promedio pueden ser uno que siempre anda en 6 y otro que alterna
     9 y 3, y el segundo tiene un problema que el promedio esconde. */
  function distribucion(datos, m, periodo, corte) {
    var p = periodoPorId(periodo);
    var hasta = new Date(corte || Date.now());
    var desde = new Date(hasta.getTime() - p.dias * 86400000);
    var lista = crudos(datos, m, desde, hasta);

    if (m.fuente !== 'ssc') return null;   // sólo tiene sentido en una escala fija

    var tramos = [
      { id: 'sobre', nombre: 'Sobre 7',     color: '#2dd4bf', n: 0 },
      { id: 'medio', nombre: 'Entre 5 y 7', color: '#6f6f6f', n: 0 },
      { id: 'bajo',  nombre: 'Bajo 5',      color: '#C85A4A', n: 0 }
    ];
    lista.forEach(function (x) {
      if (x.valor >= 7) tramos[0].n++;
      else if (x.valor >= 5) tramos[1].n++;
      else tramos[2].n++;
    });
    return { total: lista.length, tramos: tramos };
  }

  /* ═══ LA BANDA DEL RANGO HABITUAL ═══
     El 25% y el 75% de los registros del período: dentro de esa banda está la
     mitad central de lo que le pasa al jugador. Sirve para que la línea no se
     lea como si cada subida y bajada significara algo. */
  function banda(datos, m, periodo, corte) {
    var p = periodoPorId(periodo);
    var hasta = new Date(corte || Date.now());
    var desde = new Date(hasta.getTime() - p.dias * 86400000);
    var vs = crudos(datos, m, desde, hasta).map(function (x) { return x.valor; });
    if (vs.length < MIN_COMPARAR) return null;
    vs.sort(function (a, b) { return a - b; });
    function cuantil(q) {
      var i = (vs.length - 1) * q;
      var lo = Math.floor(i), hi = Math.ceil(i);
      return vs[lo] + (vs[hi] - vs[lo]) * (i - lo);
    }
    return { bajo: cuantil(0.25), alto: cuantil(0.75) };
  }

  window.MGL_METRICA = {
    VERSION: VERSION,
    METRICAS: METRICAS,
    PERIODOS: PERIODOS,
    MIN_COMPARAR: MIN_COMPARAR,
    cargar: cargar,
    error: function () { return ULTIMO_ERROR; },
    metricaPorId: metricaPorId,
    periodoPorId: periodoPorId,
    serie: serie,
    resumen: resumen,
    distribucion: distribucion,
    banda: banda,
    _crudos: crudos,
    _cache: function (v) { CACHE = v; }
  };
})();
