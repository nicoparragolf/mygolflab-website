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
     · La captura del Lab Test: la tarjeta existe, la forma de anotar las
       48 bolas todavía no.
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

  /* La misma ventana que usa la flecha de Hoy (VENTANA_FLECHA en
     mgl-dash-datos.js). Las dos pantallas tienen que responder lo mismo a
     "¿hacia dónde voy?", así que comparan los mismos tramos. */
  var VENTANA = 3;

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
      campo: 'penalidades', mejor: 'abajo', unidad: 'golpes' },

    /* El Lab Test. Es un evento como una vuelta, no un promedio: cada test es
       su propio punto y no se inventa nada entremedio. */
    { id: 'labtest', grupo: 'Lab Test', sub: 'Juego largo', fuente: 'labtest',
      mejor: 'arriba', unidad: '/ 144' }
  ];

  /* Las 8 distancias y sus zonas, en pasos. Zona A ≈ 9% de la distancia,
     Zona B el doble. El Drive mide sólo lateral, porque a esa distancia el
     largo lo decide el palo y no la puñtería.

     Estos números están pendientes de validar en terreno. Viven acá y no en
     la base porque son la definición del test, igual para todos: si
     cambiaran por jugador, dos tests dejarían de ser comparables, que es lo
     único que el test tiene que garantizar. */
  var LAB_DISTANCIAS = [
    { d: '50',    zona_a: 5,  zona_b: 10 },
    { d: '65',    zona_a: 6,  zona_b: 12 },
    { d: '80',    zona_a: 7,  zona_b: 14 },
    { d: '100',   zona_a: 9,  zona_b: 18 },
    { d: '125',   zona_a: 11, zona_b: 22 },
    { d: '150',   zona_a: 13, zona_b: 26 },
    { d: '175',   zona_a: 15, zona_b: 30 },
    { d: 'Drive', zona_a: 20, zona_b: 40, solo_lateral: true }
  ];

  /* Las bandas de hándicap del benchmark. El promedio de cada una todavía no
     existe: sale de Nico o de los primeros usuarios. Hasta entonces la barra
     muestra al jugador y su mejor marca, sin la raya del grupo. */
  var LAB_BANDAS = [
    { id: 'scratch', nombre: 'hcp \u2264 2',   min: -10, max: 2 },
    { id: 'bajo',    nombre: 'hcp 3\u20139',   min: 3,   max: 9 },
    { id: 'medio',   nombre: 'hcp 10\u201318', min: 10,  max: 18 },
    { id: 'alto',    nombre: 'hcp 19\u201328', min: 19,  max: 28 },
    { id: 'inicio',  nombre: 'hcp 29+',    min: 29,  max: 99 }
  ];

  function bandaDe(hcp) {
    if (hcp == null) return null;
    for (var i = 0; i < LAB_BANDAS.length; i++) {
      if (hcp >= LAB_BANDAS[i].min && hcp <= LAB_BANDAS[i].max) return LAB_BANDAS[i];
    }
    return null;
  }

  /* Los períodos del selector, en dos sabores.

     2026-12-04 · Para lo que se anota seguido — la SSC, las vueltas — el
     filtro cuenta días: Semana, Mes, Año. Quien entrena tres veces por semana
     quiere ver cómo le fue ESTA semana.

     2026-12-05 · Para el Lab Test cuenta TESTS, no días. Un test se hace una
     vez al mes, así que con el filtro de días la semana no tiene ninguno, el
     mes tiene uno — o sea, no hay promedio que sacar — y el año tiene doce,
     que promediados esconden un año entero de mejora. Un test es un evento, y
     los eventos se cuentan: uno no dice "mis tests de la última semana", dice
     "mis últimos tres". */
  var PERIODOS = [
    { id: 'semana', nombre: 'Semana', dias: 7 },
    { id: 'mes',    nombre: 'Mes',    dias: 30 },
    { id: 'ano',    nombre: 'A\u00f1o',   dias: 365 }
  ];

  var PERIODOS_TEST = [
    { id: 'u3',    nombre: '\u00daltimos 3', cuantos: 3 },
    { id: 'u6',    nombre: '\u00daltimos 6', cuantos: 6 },
    { id: 'todos', nombre: 'Todos',      cuantos: 0 }   // 0 = sin tope
  ];

  function porCantidad(m) { return !!m && m.fuente === 'labtest'; }

  function periodosDe(m) { return porCantidad(m) ? PERIODOS_TEST : PERIODOS; }

  function metricaPorId(id) {
    for (var i = 0; i < METRICAS.length; i++) if (METRICAS[i].id === id) return METRICAS[i];
    return null;
  }
  function periodoPorId(id, m) {
    var lista = periodosDe(m);
    for (var i = 0; i < lista.length; i++) if (lista[i].id === id) return lista[i];
    /* El Lab Test abre en "\u00faltimos 3"; las dem\u00e1s, en Mes. */
    return porCantidad(m) ? lista[0] : lista[1];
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

      var r3 = await c.from('lab_tests')
                      .select('fecha, total, maximo, circuitos, bloques, lugar, temperatura, viento_dir, viento_kmh')
                      .eq('user_id', u.id).order('fecha');
      /* Si la tabla todav\u00eda no existe en este entorno, el resto de la pantalla
         tiene que seguir funcionando: el Lab Test queda vac\u00edo y nada m\u00e1s. */
      var tests = (r3 && !r3.error && r3.data) ? r3.data : [];

      var r4 = await c.from('profiles').select('handicap').eq('id', u.id).limit(1);
      var hcp = (r4 && !r4.error && r4.data && r4.data[0]) ? r4.data[0].handicap : null;

      CACHE = { ssc: r1.data || [], sesiones: r2.data || [],
                labtests: tests, handicap: hcp };
      return CACHE;
    } catch (e) {
      ULTIMO_ERROR = e.message || String(e);
      return null;
    }
  }

  /* ═══ LAS SERIES ═══ */

  /* 2026-12-04 · Acá vivía sscEn(), que pedía al dashboard el promedio
     ponderado en una fecha dada para muestrear la línea. Ya no hace falta: el
     gráfico dibuja los registros tal cual.

     El promedio ponderado sigue existiendo, pero donde corresponde: es el
     número de Hoy, el que responde "cómo estoy". Acá el número grande es el
     promedio simple del período, que es otra cosa y por eso lleva su rango de
     fechas debajo. */

  /* Los valores crudos de una métrica dentro de una ventana. Para la SSC son
     los registros; para una vuelta, el campo de cada vuelta terminada. */
  function crudos(datos, m, desde, hasta) {
    var out = [];
    if (m.fuente === 'labtest') {
      (datos.labtests || []).forEach(function (t) {
        var f = new Date(t.fecha);
        if (f < desde || f > hasta) return;
        /* S\u00f3lo los completos. Un mini lab test son 24 bolas y un m\u00e1ximo
           distinto: meterlo en la misma l\u00ednea ser\u00eda comparar una foto con una
           radiograf\u00eda. Se mira aparte. */
        if (Number(t.circuitos) !== 2) return;
        out.push({ fecha: f, valor: Number(t.total), test: t });
      });
      out.sort(function (a, b) { return a.fecha - b.fecha; });
      return out;
    }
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

  /* Junta los registros de un mismo día en uno solo, con su promedio.

     2026-12-04 · Un jugador puede entrenar dos veces el mismo día, o anotar
     la sesión y después la vuelta. Dibujar cada registro por separado ponía
     varios puntos en la misma vertical: el gráfico se veía como una reja y la
     línea daba saltos que no son movimiento en el tiempo, sino dos lecturas
     del mismo día. Un día, un punto. */
  function porDia(lista) {
    var dias = {}, orden = [];
    lista.forEach(function (x) {
      var d = x.fecha;
      var k = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
      if (!dias[k]) { dias[k] = { suma: 0, n: 0, fecha: d, tests: [] }; orden.push(k); }
      dias[k].suma += x.valor;
      dias[k].n++;
      if (x.test) dias[k].tests.push(x.test);
      /* La fecha del punto es la del último registro del día, no la del
         primero: así el punto de hoy queda donde está el jugador ahora. */
      if (d > dias[k].fecha) dias[k].fecha = d;
    });
    return orden.map(function (k) {
      return { fecha: dias[k].fecha,
               valor: Math.round((dias[k].suma / dias[k].n) * 10) / 10,
               cuantos: dias[k].n,
               /* Los tests de ese día, para poder abrirlos al tocar el punto.
                  Vacío en la SSC, que no tiene nada que abrir. */
               tests: dias[k].tests };
    }).sort(function (a, b) { return a.fecha - b.fecha; });
  }

  /* La serie que se dibuja: UN PUNTO POR DÍA.

     2026-12-04 · Antes la SSC se muestreaba como promedio móvil. Se fue por
     dos razones.

     La primera es que el promedio móvil no es lo que el jugador quiere ver
     acá. El número de Hoy responde "cómo estoy" y para eso el promedio es lo
     correcto; el gráfico responde "qué me ha pasado", y eso son los días que
     entrenó, uno por uno.

     La segunda es que el promedio aplanaba la línea. Pesaba media vida 10
     días sobre una ventana de 6 semanas, así que en una semana de datos los
     pesos son casi iguales y la línea salía quieta aunque el jugador hubiera
     pasado de 9 a 5. */
  /* El conjunto de datos del período elegido, y el conjunto del período
     anterior para poder comparar. Una sola puerta: antes cada función
     calculaba su propia ventana y era cuestión de tiempo que dos de ellas
     calcularan ventanas distintas sin que nadie se enterara.

     `atras` corre la ventana hacia el pasado, que es lo que hacen las flechas
     ‹ › de la pantalla.

     Por días: una ventana de fechas.
     Por cantidad: los últimos N, sin importar cuándo fueron. */
  function conjunto(datos, m, periodo, corte, atras) {
    var p = periodoPorId(periodo, m);
    var hasta = new Date(corte || Date.now());
    atras = atras || 0;

    if (!porCantidad(m)) {
      var paso = p.dias * 86400000;
      var fin = new Date(hasta.getTime() - atras * paso);
      var ini = new Date(fin.getTime() - paso);
      return {
        periodo: p,
        ahora: crudos(datos, m, ini, fin),
        antes: crudos(datos, m, new Date(ini.getTime() - paso), ini),
        desde: ini, hasta: fin
      };
    }

    /* Todos los que existen hasta el corte, del más viejo al más nuevo. */
    var todos = crudos(datos, m, new Date(0), hasta);
    var n = p.cuantos || todos.length;
    var corta = todos.length - atras * n;
    var ahora = corta <= 0 ? [] : todos.slice(Math.max(0, corta - n), corta);
    var antes = corta - n <= 0 ? []
              : todos.slice(Math.max(0, corta - n * 2), corta - n);

    return {
      periodo: p, ahora: ahora, antes: antes,
      /* El rango de fechas es el que ocupan esos tests, no una ventana fija:
         "\u00faltimos 3" puede ser tres meses o tres semanas. */
      desde: ahora.length ? ahora[0].fecha : hasta,
      hasta: ahora.length ? ahora[ahora.length - 1].fecha : hasta
    };
  }

  function serie(datos, m, periodo, corte, atras) {
    var c = conjunto(datos, m, periodo, corte, atras);
    /* 2026-12-05 · El Lab Test también se junta por día. Si hiciste dos el
       mismo día, el punto es el promedio de los dos: dos puntos en la misma
       vertical no son movimiento en el tiempo. Los tests del día quedan
       guardados en el punto, para poder abrirlos al tocarlo. */
    if (m.fuente === 'ssc' || m.fuente === 'labtest') return porDia(c.ahora);
    return c.ahora.map(function (x) {
      return { fecha: x.fecha, valor: x.valor };
    });
  }

  /* ═══ EL RESUMEN ═══
     El promedio del período y el del período anterior, para el delta. */
  function resumen(datos, m, periodo, corte, atras) {
    var c = conjunto(datos, m, periodo, corte, atras);
    var ahora = c.ahora, antes = c.antes;
    var desde = c.desde, hasta = c.hasta;

    function prom(lista) {
      if (!lista.length) return null;
      var s = 0;
      lista.forEach(function (x) { s += x.valor; });
      return Math.round((s / lista.length) * 10) / 10;
    }

    /* 2026-12-05 · El Lab Test se mira como la SSC: el número grande es el
       PROMEDIO del conjunto elegido, y la variación es tu último test contra
       ese promedio.

       Antes el número era el último test y las barras promediaban: dos cosas
       distintas en la misma pantalla, y al sumar las barras no daba el número
       de arriba. Ahora los dos salen del mismo conjunto, así que cuadran
       siempre.

       Y la flecha sigue el mismo criterio que la de Hoy: lo reciente contra la
       línea base que está al lado. Comparar contra los 3 tests anteriores
       habría necesitado 6 tests — medio año haciendo uno al mes — antes de
       ver la primera flecha. */
    if (m.fuente === 'labtest') {
      var prom3 = prom(ahora);
      var ult = ahora.length ? ahora[ahora.length - 1] : null;
      var dif = (prom3 != null && ult)
              ? Math.round((ult.valor - prom3) * 10) / 10 : null;
      /* El personal best se busca en TODOS los tests, no sólo en los del
         conjunto: tu mejor marca es tu mejor marca aunque la hayas hecho hace
         un año. Es justo el dato que consuela cuando vienes bajo tu promedio. */
      var mejor = null, mejorFecha = null;
      (datos.labtests || []).forEach(function (t) {
        if (Number(t.circuitos) !== 2) return;
        if (mejor == null || Number(t.total) > mejor) {
          mejor = Number(t.total); mejorFecha = t.fecha;
        }
      });

      return {
        valor: prom3,
        mejor: mejor,
        mejor_fecha: mejorFecha,
        /* El último test, que es lo que la flecha compara con el promedio. */
        ultimo: ult ? ult.valor : null,
        ultimo_test: ult ? ult.test : null,
        anterior: prom3,
        n: ahora.length, n_antes: antes.length,
        /* Con un solo test no hay flecha: sería compararlo consigo mismo. */
        comparable: ahora.length > 1 && dif != null,
        delta: ahora.length > 1 ? dif : null,
        mejora: (ahora.length > 1 && dif != null) ? dif > 0 : null,
        por_registros: false,
        es_promedio_tests: true,
        /* Los tests del conjunto, para las barras y para el personal best. */
        tests: ahora.map(function (x) { return x.test; }),
        desde: desde, hasta: hasta, min_comparar: 1
      };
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
    var delta = comparable ? Math.round((v - a) * 10) / 10 : null;

    /* 2026-12-04 · Acá se sobrescribía `v` con el promedio de la mitad
       reciente. Era un error feo: el número grande dice "Promedio" y la frase
       dice "en este período", pero pasaba a ser el promedio de MEDIO período.
       Con 18 registros de approach mostraba 7.8 cuando el promedio real era
       7.3, y ese 7.8 no coincidía con nada en el resto de la app.

       El promedio del período es el promedio del período, siempre. Lo que se
       calcula aparte es sólo la COMPARACIÓN, cuando no hay período anterior
       contra el cual medirse.

       Y esa comparación usa LA MISMA REGLA que la flecha de Hoy: los últimos
       VENTANA registros contra EL PROMEDIO DEL PERÍODO, que es el número
       grande de esta misma pantalla.

       2026-12-04 (tarde) · Antes comparábamos contra los VENTANA registros
       previos. Era un cuarto número que no se ve en ninguna parte, y además
       no coincidía con lo que hacía Hoy. Comparar contra el promedio deja la
       cuenta a la vista: número + flecha = tus últimos 3. */
    if (!comparable && v != null && ahora.length >= VENTANA * 2) {
      var pn = prom(ahora.slice(-VENTANA));
      if (pn != null) {
        a = v;
        delta = Math.round((pn - v) * 10) / 10;
        comparable = true; porRegistros = true;
      }
    }

    return {
      valor: v,
      anterior: a,
      n: ahora.length,
      n_antes: antes.length,
      comparable: comparable,
      delta: delta,
      /* true cuando la comparación es contra los registros anteriores del
         mismo período y no contra el período previo: la pantalla lo dice,
         para que el jugador sepa contra qué se está comparando. */
      por_registros: porRegistros,
      /* "mejora" ya aplica la dirección: en el score, bajar es mejorar. */
      mejora: delta == null ? null
            : (m.mejor === 'abajo' ? delta < 0 : delta > 0),
      desde: desde, hasta: hasta,
      min_comparar: MIN_COMPARAR
    };
  }

  /* ═══ LA DISTRIBUCIÓN ═══
     Cómo se reparten los registros, no sólo su promedio. Dos jugadores con
     6.2 de promedio pueden ser uno que siempre anda en 6 y otro que alterna
     9 y 3, y el segundo tiene un problema que el promedio esconde. */
  function distribucion(datos, m, periodo, corte, atras) {
    var lista = conjunto(datos, m, periodo, corte, atras).ahora;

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
  function banda(datos, m, periodo, corte, atras) {
    /* Por día, igual que la línea: si la banda midiera los registros sueltos
       y la línea los días, el "rango habitual" sería de otra cosa que lo
       dibujado encima. */
    var vs = porDia(conjunto(datos, m, periodo, corte, atras).ahora)
               .map(function (x) { return x.valor; });
    if (vs.length < MIN_COMPARAR) return null;
    vs.sort(function (a, b) { return a - b; });
    function cuantil(q) {
      var i = (vs.length - 1) * q;
      var lo = Math.floor(i), hi = Math.ceil(i);
      return vs[lo] + (vs[hi] - vs[lo]) * (i - lo);
    }
    return { bajo: cuantil(0.25), alto: cuantil(0.75) };
  }

  /* El promedio por distancia de un conjunto de tests.

     2026-12-05 · Las barras promedian los mismos tests que el número grande.
     Un test son 6 bolas por distancia, que es muy poca muestra: una ráfaga
     cruzada a 150 y ese bloque marca 2 de 18 sin que signifique nada. Tres
     tests son 18 bolas por distancia, que ya aguanta una conclusión.

     Y promediando el mismo conjunto, la suma de las barras da el número de
     arriba. Si el número fuera el último test y las barras promediaran,
     serían dos cifras distintas en la misma pantalla sin forma de saber cuál
     creer. */
  function bloquesPromedio(tests) {
    var lista = (tests || []).filter(Boolean);
    if (!lista.length) return null;

    var suma = {}, orden = [], zonas = {};
    lista.forEach(function (t) {
      (t.bloques || []).forEach(function (b) {
        if (suma[b.d] == null) { suma[b.d] = 0; orden.push(b.d); zonas[b.d] = b; }
        suma[b.d] += Number(b.puntos) || 0;
      });
    });

    return orden.map(function (d) {
      return { d: d, zona_a: zonas[d].zona_a, zona_b: zonas[d].zona_b,
               puntos: Math.round((suma[d] / lista.length) * 10) / 10 };
    });
  }

  window.MGL_METRICA = {
    VERSION: VERSION,
    METRICAS: METRICAS,
    PERIODOS: PERIODOS,
    PERIODOS_TEST: PERIODOS_TEST,
    MIN_COMPARAR: MIN_COMPARAR,
    cargar: cargar,
    error: function () { return ULTIMO_ERROR; },
    LAB_DISTANCIAS: LAB_DISTANCIAS,
    LAB_BANDAS: LAB_BANDAS,
    bandaDe: bandaDe,
    periodosDe: periodosDe,
    bloquesPromedio: bloquesPromedio,
    metricaPorId: metricaPorId,
    periodoPorId: periodoPorId,
    serie: serie,
    resumen: resumen,
    distribucion: distribucion,
    banda: banda,
    _crudos: crudos,
    _porDia: porDia,
    _cache: function (v) { CACHE = v; }
  };
})();
