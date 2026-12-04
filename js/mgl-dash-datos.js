/* ═══════════════════════════════════════════════════════════════════════════
   MyGolfLab · mgl-dash-datos.js · v1.0
   LO QUE EL DASHBOARD SABE · todo sale de la base, nada está escrito a mano.

   Este archivo no dibuja nada. Solo junta los datos que cada bloque de la
   pantalla necesita y los deja listos. La pantalla se limita a pintarlos.

   REGLA DE LA CASA
     Si un dato no existe todavía, acá devuelve null o cero, nunca un número
     de relleno. La pantalla tiene un estado vacío diseñado para cada bloque
     (la pantalla "Día 1" del mockup), y ese es el que se muestra.

   LO QUE TODAVÍA NO ESTÁ DEFINIDO
     El objetivo de sesiones del mes y el de análisis del mes. En el mockup
     la cabecera dice "noviembre 9/12" y "análisis 6/8", pero de dónde salen
     el 12 y el 8 quedó pendiente junto con el tema de constancia y rachas.
     Mientras no se defina, `objetivo_sesiones` y `objetivo_analisis` vienen
     en null y la cabecera muestra el conteo sin barra. El día que se definan,
     se llenan acá y la barra aparece sola.
   ═══════════════════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  var VERSION = '1.0';

  var SB_URL  = 'https://yulpqupmftdjbepqiscs.supabase.co';
  var SB_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl1bHBxdXBtZnRkamJlcHFpc2NzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQxNDA0NjYsImV4cCI6MjA4OTcxNjQ2Nn0.e-8SEni5uxUoigXCkVM2VYm7UrHYxxVl7hPsUrZvYao';

  var AREAS = ['driving', 'approach', 'corto', 'putt'];
  var UMBRAL_SSC = 7;          // el 7 es el umbral de ejecución
  /* 2026-12-04 · La misma ventana que abre por defecto la pantalla del área,
     para que el número de Hoy y el de esa pantalla sean el mismo número. */
  var SSC_DIAS = 30;
  var SSC_MINIMO = 3;          // registros por área para que el número quede firme
  var LINEA_MINIMO = 3;        // mediciones para afirmar que el foco mejoró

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


  /* ═══ AYUDAS DE FECHA ═══ */
  function diaDe(fecha) { return String(fecha).slice(0, 10); }

  function inicioDeMes() {
    var d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1).toISOString();
  }

  function nombreDelMes() {
    return ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
            'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'][new Date().getMonth()];
  }

  /* Lunes de la semana a la que pertenece una fecha, como 'aaaa-mm-dd'.

     CORREGIDO. Antes decía "sin depender de la zona horaria" y dependía, por
     dos motivos que se sumaban:

     1. Una fecha escrita "2026-11-30", sin hora, el navegador la lee como
        medianoche UTC. En Chile (UTC−3) eso es el día anterior a las 21:00,
        y la semana salía corrida en uno.
     2. setHours(0,0,0,0) fija medianoche LOCAL y toISOString() la convierte a
        UTC: el lunes local a las 00:00 es domingo 03:00 UTC, así que la clave
        devuelta era siempre el domingo anterior.

     Las dos juntas no rompían el agrupamiento, porque todas las fechas se
     corrían igual, pero la clave nombraba un día que no era. Ahora el texto se
     arma con los componentes locales y nunca pasa por UTC.

     Esta regla tiene que dar lo mismo que claveSemana() de mgl-logros.js: la
     racha del dashboard y el logro Perseverante cuentan la misma cosa, y hay
     una prueba que lo exige. */
  function lunesDe(fecha) {
    var d = (typeof fecha === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(fecha))
      ? (function (p) { return new Date(+p[0], +p[1] - 1, +p[2]); })(fecha.split('-'))
      : new Date(fecha);
    var dia = (d.getDay() + 6) % 7;             // lunes = 0, domingo = 6
    d.setDate(d.getDate() - dia);
    d.setHours(0, 0, 0, 0);
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) +
           '-' + ('0' + d.getDate()).slice(-2);
  }

  function diasEntre(a, b) {
    return Math.abs(new Date(a) - new Date(b)) / 86400000;
  }

  function haceCuanto(fecha) {
    if (!fecha) return null;
    var d = Math.floor(diasEntre(new Date(), fecha));
    if (d <= 0) return 'hoy';
    if (d === 1) return 'ayer';
    if (d < 7) return 'hace ' + d + ' días';
    var s = Math.floor(d / 7);
    if (s === 1) return 'hace 1 semana';
    if (s < 9) return 'hace ' + s + ' semanas';
    var m = Math.floor(d / 30);
    return 'hace ' + m + (m === 1 ? ' mes' : ' meses');
  }


  /* ═══ MEDICIONES ═══ */
  function medicionDe(metricas, id) {
    if (!metricas || !id) return null;
    var lista = Array.isArray(metricas) ? metricas : (metricas.metricas || []);
    for (var i = 0; i < lista.length; i++) {
      if (lista[i] && lista[i].id === id) return lista[i];
    }
    return null;
  }

  function umbral(id) {
    var U = window.MGL_MOTOR && window.MGL_MOTOR.umbrales;
    return (U && U[id]) || null;
  }


  /* ═══ LA RACHA ═══
     Semanas seguidas con al menos una sesión, contando desde esta semana
     hacia atrás. La semana en curso no rompe la racha si todavía no hay
     sesión: recién empezó. */
  function rachaSemanas(sesiones) {
    if (!sesiones || !sesiones.length) return 0;
    var conSesion = {};
    sesiones.forEach(function (s) {
      var f = s.fin || s.inicio || s.creado;
      if (f) conSesion[lunesDe(f)] = true;
    });

    var cursor = new Date();
    cursor.setHours(0, 0, 0, 0);
    var semanaActual = lunesDe(cursor);
    var racha = 0;

    /* Si esta semana todavía no tiene sesión, se empieza a contar en la anterior */
    if (!conSesion[semanaActual]) cursor.setDate(cursor.getDate() - 7);

    for (var i = 0; i < 260; i++) {
      if (!conSesion[lunesDe(cursor)]) break;
      racha++;
      cursor.setDate(cursor.getDate() - 7);
    }
    return racha;
  }


  /* ═══ LA SSC ═══

     2026-12-04 · Promedio SIMPLE de los últimos 30 días. Antes era un promedio
     móvil ponderado de 6 semanas con media vida de 10 días, y se fue por una
     razón concreta: había TRES promedios distintos del mismo dato en pantalla
     y no coincidían.

       · Hoy mostraba el ponderado de 6 semanas:          7.3
       · La flecha compara los últimos 3 registros:        8.3 contra 8.0
       · La pantalla del área promediaba 30 días:          7.8

     El jugador veía "7.3" con una flecha hacia arriba y un "8.0" al lado, y la
     lectura natural era "bajó de 8 a 7.3, ¿por qué sube la flecha?".

     Ahora la ventana es la misma que la que abre por defecto la pantalla del
     área: 30 días. Tocar el 7.3 de Hoy lleva a una pantalla que dice 7.3.

     Y el ponderado no se extraña: existía para que lo reciente pesara más, y
     de eso ya se encarga la flecha, que compara los últimos registros contra
     los anteriores. Dos mecanismos para lo mismo era uno de más. */
  function sscDeArea(registros, area, hasta) {
    var corte = new Date(hasta || Date.now());
    var desde = new Date(corte.getTime() - SSC_DIAS * 86400000);
    var suma = 0, n = 0;

    registros.forEach(function (r) {
      if (r.area !== area) return;
      var f = new Date(r.fecha);
      if (f < desde || f > corte) return;
      suma += Number(r.valor);
      n++;
    });

    if (!n) return null;
    return { valor: Math.round((suma / n) * 10) / 10, registros: n };
  }

  /* El estado de un área según el umbral de ejecución (7) y hacia dónde va. */
  function estadoSSC(ahora, antes) {
    if (ahora == null) return 'sin_datos';
    if (ahora >= UMBRAL_SSC) return 'sobre_umbral';
    return 'bajo_umbral';
  }

  /* La flecha: tus últimos 3 registros contra TU PROPIO NÚMERO.

     2026-12-04 (tarde) · Antes comparaba los últimos 3 contra los 3
     anteriores. Funcionaba, pero medía contra algo que el jugador no ve en
     ninguna parte: ese "promedio de los 3 previos" era un cuarto número que
     sólo existía dentro del cálculo.

     Ahora compara los últimos 3 contra el promedio de 30 días, que es
     exactamente el número grande que está al lado. La flecha pasa a decir
     algo verificable de un vistazo: "tu promedio del mes es 6.7, y tus
     últimas 3 sesiones van 1.3 sobre eso".

     Es como lo lee el Whoop: una línea base móvil y qué tan lejos estás de
     ella hoy. Y tiene una ventaja sobre comparar tramos: la base se mueve
     sola a medida que entrenas, así que la flecha no se queda pegada
     celebrando una mejora de hace tres semanas. */
  var VENTANA_FLECHA = 3;

  function promedioDeTramo(lista) {
    if (!lista.length) return null;
    var s = 0;
    lista.forEach(function (r) { s += Number(r.valor); });
    return Math.round((s / lista.length) * 10) / 10;
  }

  /* Los últimos VENTANA_FLECHA registros del área, dentro de la misma ventana
     de 30 días que usa el promedio. Un registro de hace dos meses no debería
     contar como "lo último". */
  function ultimosDeArea(registros, area, hasta) {
    var corte = new Date(hasta || Date.now());
    var desde = new Date(corte.getTime() - SSC_DIAS * 86400000);
    var del = registros.filter(function (r) {
      if (r.area !== area) return false;
      var f = new Date(r.fecha);
      return f >= desde && f <= corte;
    }).sort(function (x, y) { return new Date(x.fecha) - new Date(y.fecha); });

    /* Con menos de 2 x VENTANA no hay flecha: si los últimos 3 son casi todo
       lo que hay, se estarían comparando consigo mismos. */
    if (del.length < VENTANA_FLECHA * 2) return null;
    return promedioDeTramo(del.slice(-VENTANA_FLECHA));
  }

  function construirSSC(registros) {
    var hoy = Date.now();
    var out = { hay_datos: false, umbral: UMBRAL_SSC, areas: {},
                ventana_flecha: VENTANA_FLECHA };

    AREAS.forEach(function (a) {
      var ahora = sscDeArea(registros, a, hoy);
      var v = ahora ? ahora.valor : null;

      /* El número grande sigue siendo el promedio ponderado de siempre: es el
         que dice cómo estás. La flecha sale de los tramos, que dicen hacia
         dónde vas. Son dos preguntas distintas y por eso dos cálculos. */
      /* El número grande es la base; los últimos 3 son lo que se compara
         con ella. Los dos salen de la misma ventana de 30 días. */
      var p = v;
      var vFlecha = ultimosDeArea(registros, a, hoy);

      var n = ahora ? ahora.registros : 0;

      out.areas[a] = {
        valor: v,
        /* Contra qué se compara la flecha: el propio promedio del mes, que
           es el número grande de al lado. */
        anterior: p,
        /* El promedio de los últimos VENTANA_FLECHA registros. */
        ultimos: vFlecha,

        /* 2026-12-04 · Cuánto se movió, que es lo que muestra la flecha.
           Antes se mostraba `anterior` tal cual, y al lado del número grande
           se leía como una contradicción: "7.3 ▲ 8.0" parece decir que bajó
           de 8 a 7.3. Son dos ventanas distintas — el número grande son 30
           días, la flecha son los últimos 3 registros — así que ponerlos lado
           a lado invitaba a restarlos. Una diferencia no se puede malinterpretar
           así: "▲ 0.3" dice lo que dice. */
        delta: (vFlecha == null || p == null) ? null
             : Math.round((vFlecha - p) * 10) / 10,
        tendencia: (vFlecha == null || p == null) ? null
                 : (vFlecha > p ? 'sube' : (vFlecha < p ? 'baja' : 'plano')),
        estado: estadoSSC(v, p),
        registros: n,

        /* ESTADO DE MADUREZ, por área y no por bloque.
           El número aparece desde el primer registro y se mueve, pero hasta
           los 3 queda EN PAUSA: se muestra apagado y la pantalla avisa desde
           cuántos queda firme. Cada área acumula a su ritmo — se puede tener
           5 registros de driving y 1 de putt — así que un área con datos de
           sobra no tiene por qué verse provisional por culpa de otra. */
        firme: n >= SSC_MINIMO,
        faltan: Math.max(0, SSC_MINIMO - n)
      };
      if (v != null) out.hay_datos = true;
    });

    out.total_registros = registros.length;
    out.minimo = SSC_MINIMO;
    out.en_pausa = AREAS.filter(function (a) {
      return out.areas[a].valor != null && !out.areas[a].firme;
    });
    out.todas_firmes = out.hay_datos && out.en_pausa.length === 0;
    return out;
  }


  /* ═══ LA LÍNEA DEL SWING ═══
     Una frase, una flecha y una pista fina con dónde estabas y dónde estás.
     Sin números: el dato duro aparece al tocarla.
     Todo sale de la medición que comprueba el foco. */
  function lineaDelSwing(foco, analisis) {
    if (!foco || !foco.medicion) return null;

    var conValor = [];
    analisis.forEach(function (a) {
      var m = medicionDe(a.metricas, foco.medicion);
      if (!m || m.valor == null) return;
      if (m.nivel === 'no_evaluable') return;
      conValor.push({ fecha: a.created_at, valor: Number(m.valor), nivel: m.nivel, id: a.id });
    });

    if (!conValor.length) return null;

    var ahora = conValor[0];
    var antes = conValor.length > 1 ? conValor[conValor.length - 1] : null;
    var spec = umbral(foco.medicion);

    /* ¿Mejoró? Mejorar es acercarse al rango, no subir ni bajar. Sin rango
       definido no se puede decir, y entonces no se afirma nada. */
    var mejoro = null;
    if (antes && spec) {
      mejoro = distanciaAlRango(ahora.valor, spec) < distanciaAlRango(antes.valor, spec);
    }

    return {
      falla: foco.falla,
      tecnico: foco.tecnico,
      simple: foco.simple,
      valor_actual: ahora.valor,
      valor_anterior: antes ? antes.valor : null,
      fecha_actual: ahora.fecha,
      fecha_anterior: antes ? antes.fecha : null,
      nivel: ahora.nivel,
      mejoro: mejoro,
      /* Para dibujar la pista: el rango bueno y los dos marcadores, todo en
         la misma escala. Sin rango definido no hay pista que dibujar. */
      pista: spec ? escalaDePista(spec, [antes && antes.valor, ahora.valor]) : null,
      mediciones: conValor.length,

      /* Mismo criterio que la regla de corrección: con menos de 3 mediciones
         el número se muestra y se mueve, pero no se afirma la dirección. Dos
         mediciones pueden ser dos ángulos de cámara distintos. */
      firme: conValor.length >= LINEA_MINIMO,
      minimo: LINEA_MINIMO,
      faltan: Math.max(0, LINEA_MINIMO - conValor.length)
    };
  }

  function distanciaAlRango(valor, spec) {
    if (valor >= spec.ok[0] && valor <= spec.ok[1]) return 0;
    return valor < spec.ok[0] ? (spec.ok[0] - valor) : (valor - spec.ok[1]);
  }

  /* Convierte valores reales en porcentajes de 0 a 100 sobre un eje que
     siempre contiene el rango bueno y los valores observados. */
  function escalaDePista(spec, valores) {
    var vals = valores.filter(function (v) { return v != null && isFinite(v); });
    var lo = Math.min.apply(null, vals.concat([spec.ok[0]]));
    var hi = Math.max.apply(null, vals.concat([spec.ok[1]]));
    var margen = (hi - lo) * 0.18 || 1;
    lo -= margen; hi += margen;
    var span = hi - lo;
    function pct(v) {
      if (v == null || !isFinite(v)) return null;
      return Math.max(0, Math.min(100, ((v - lo) / span) * 100));
    }
    return {
      ok_desde: pct(spec.ok[0]),
      ok_hasta: pct(spec.ok[1]),
      anterior: pct(valores[0]),
      actual: pct(valores[1])
    };
  }


  /* ═══ TU PRIMERA SEMANA ═══
     Reemplaza lo que todavía no existe y se va solo al completarse. */
  function primeraSemana(d) {
    var pasos = [
      /* 2026-12-03 · leía d.perfil_completo y el dato vive en
         datos.usuario.perfil_completo, así que daba siempre falso: el bloque
         "Tu primera semana" nunca llegaba a 5/5 y nunca desaparecía, para
         ningún jugador. */
      { t: 'Completar tu perfil de jugador',
        ok: !!(d.usuario && d.usuario.perfil_completo), ir: '/es/profile.html' },
      { t: 'Grabar tu primer swing',         ok: d.n_analisis > 0,    ir: '/es/coach-ai.html' },
      { t: 'Elegir tu foco',                 ok: !!d.foco,            ir: null },
      { t: 'Hacer tu primer drill',          ok: d.n_sesiones > 0,    ir: '/es/training.html' },
      { t: 'Contarnos cómo te sientes',      ok: d.n_ssc > 0,         ir: null }
    ];
    var hechos = pasos.filter(function (p) { return p.ok; }).length;
    if (hechos === pasos.length) return null;   /* completada: desaparece */
    return { pasos: pasos, hechos: hechos, total: pasos.length };
  }


  /* ═══ LA PILA DE TARJETAS ═══
     Teal = tienes que hacer algo · Dorado = te pasó algo · Gris = llegó en
     una fecha. Máximo una accionable viva; las demás esperan en la pila.

     De las tres definidas en el mockup, hoy se pueden armar dos:
       · Chequeo (teal)  · necesita el conteo de sesiones desde el último
                           análisis. Con cero sesiones no aparece, y eso es
                           correcto: todavía no hay de qué avisar.
       · Tu Coach (dorado) · la medición del foco mejoró entre los dos
                           últimos análisis. Sale del motor, no de una opinión.
     La tercera (Informe mensual) espera a que el informe exista. Mostrarla
     sin informe sería un botón que no lleva a nada. */
  function construirTarjetas(d) {
    var pila = [];

    /* ── Dorada · el Coach detectó un cambio real ── */
    if (d.linea && d.linea.mejoro === true && d.linea.mediciones >= 2) {
      pila.push({
        tipo: 'informativa', color: 'dorado', etiqueta: 'Tu Coach',
        titulo: d.linea.simple
          ? 'Tu medición de "' + d.linea.tecnico + '" se acercó al rango bueno.'
          : 'El Coach detectó un cambio real en tu foco.',
        texto: 'Es un cambio medido entre tu video de ' + fechaCorta(d.linea.fecha_anterior) +
               ' y el de ' + fechaCorta(d.linea.fecha_actual) + '.',
        acciones: [{ t: 'Ver la comparación', ir: '/es/logbook.html', principal: true }],
        clave: 'cambio:' + d.linea.falla + ':' + diaDe(d.linea.fecha_actual)
      });
    }

    /* ── Teal · chequeo de foco, dispara por sesiones ── */
    if (d.foco && d.sesiones_desde_analisis >= d.sesiones_para_chequeo) {
      pila.push({
        tipo: 'accionable', color: 'teal', etiqueta: 'Chequeo',
        titulo: 'Llevas ' + d.sesiones_desde_analisis + ' sesiones con este foco. ¿Vemos si la falla cambió?',
        texto: d.fecha_ultimo_analisis
          ? 'Sube un swing y el Coach lo compara con el del ' + fechaCorta(d.fecha_ultimo_analisis) + '.'
          : 'Sube un swing y el Coach lo mide.',
        acciones: [
          { t: 'Grabar swing',    ir: '/es/coach-ai.html', principal: true },
          /* 2026-12-03 · llevaba a MyLab, que son drills de rendimiento. Esta
             tarjeta sale de un foco técnico, así que va a la Biblioteca. */
          { t: 'Dame otro drill', ir: '/es/library.html', principal: false }
        ],
        clave: 'chequeo:' + d.foco.falla + ':' + d.sesiones_desde_analisis
      });
    }

    /* Orden de la pila. En el mockup el contador baja 3 → 2 → 1 sobre
       Chequeo, Tu Coach, Informe: primero lo que hay que hacer, después lo
       que pasó, al final lo administrativo. */
    var ORDEN = { accionable: 0, informativa: 1, administrativa: 2 };
    pila.sort(function (a, b) {
      return (ORDEN[a.tipo] == null ? 9 : ORDEN[a.tipo]) -
             (ORDEN[b.tipo] == null ? 9 : ORDEN[b.tipo]);
    });

    /* Solo una accionable viva por vez: las demás esperan en la pila */
    var vistas = 0;
    return pila.filter(function (t) {
      if (t.tipo !== 'accionable') return true;
      vistas++;
      return vistas === 1;
    });
  }

  function fechaCorta(f) {
    if (!f) return '';
    var d = new Date(f);
    var mes = ['ene', 'feb', 'mar', 'abr', 'may', 'jun',
               'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][d.getMonth()];
    return d.getDate() + ' de ' + mes;
  }


  /* ═══ CARGAR TODO ═══ */
  async function cargar() {
    ULTIMO_ERROR = null;
    var c = cliente();
    if (!c) { ULTIMO_ERROR = 'no hay conexión con el servidor'; return null; }

    var ses = await c.auth.getSession();
    var sesion = ses.data && ses.data.session;
    if (!sesion) { ULTIMO_ERROR = 'no hay una sesión iniciada'; return null; }
    var uid = sesion.user.id;
    var meta = sesion.user.user_metadata || {};

    /* Todo lo que se puede pedir a la vez, se pide a la vez. */
    var res = await Promise.all([
      c.from('profiles').select('plan, perfil_completo, mano_dominante, handicap')
        .eq('id', uid).maybeSingle(),
      c.from('swing_analyses')
        .select('id, created_at, metricas, resumen, swing_findings(falla, severidad, titulo, orden)')
        .eq('user_id', uid).order('created_at', { ascending: false }).limit(12),
      c.from('sesiones').select('id, estado, tipo, inicio, fin, creado, duracion_min, areas')
        .eq('user_id', uid).order('creado', { ascending: false }).limit(120),
      c.from('ssc_registros').select('area, valor, fecha, contexto')
        .eq('user_id', uid).order('fecha', { ascending: false }).limit(400),
      /* El último Lab Test completo, sólo para la línea de Hoy. El desglose
         por distancia no se pide acá: vive en su propia pantalla. */
      c.from('lab_tests').select('fecha, total, maximo')
        .eq('user_id', uid).eq('circuitos', 2)
        .order('fecha', { ascending: false }).limit(1)
    ]);

    var perfil   = (res[0] && res[0].data) || {};
    var analisis = (res[1] && res[1].data) || [];
    var sesiones = (res[2] && res[2].data) || [];
    var ssc      = (res[3] && res[3].data) || [];
    var labTest  = (res[4] && !res[4].error && res[4].data && res[4].data[0]) || null;

    /* Si alguna tabla todavía no existe, el bloque queda vacío, no roto. */
    [1, 2, 3, 4].forEach(function (i) {
      if (res[i] && res[i].error) console.warn('[MGL dash] ' + res[i].error.message);
    });

    /* El foco lo manda mgl-focos.js, que es su dueño. */
    var foco = null;
    if (window.MGL_FOCOS) {
      try { foco = await window.MGL_FOCOS.sincronizar(); }
      catch (e) { console.warn('[MGL dash] foco: ' + e.message); }
    }

    var desdeMes = inicioDeMes();
    var terminadas = sesiones.filter(function (s) { return s.estado === 'terminada'; });
    var sesionesMes = terminadas.filter(function (s) {
      return (s.fin || s.creado) >= desdeMes;
    }).length;
    var analisisMes = analisis.filter(function (a) { return a.created_at >= desdeMes; }).length;

    var ultimoAnalisis = analisis.length ? analisis[0].created_at : null;
    var sesionesDesde = ultimoAnalisis
      ? terminadas.filter(function (s) { return (s.fin || s.creado) > ultimoAnalisis; }).length
      : terminadas.length;

    var linea = lineaDelSwing(foco, analisis);

    var datos = {
      usuario: {
        nombre: meta.full_name ||
                [meta.first_name, meta.last_name].filter(Boolean).join(' ') ||
                (sesion.user.email || '').split('@')[0],
        avatar: meta.avatar_url || meta.picture || '',
        plan: perfil.plan || 'basico',
        perfil_completo: !!perfil.perfil_completo
      },

      cabecera: {
        racha_semanas:  rachaSemanas(terminadas),
        analisis_mes:   analisisMes,
        sesiones_mes:   sesionesMes,
        mes:            nombreDelMes(),
        /* Pendiente de definir. Mientras tanto la barra no se dibuja. */
        objetivo_sesiones: null,
        objetivo_analisis: null
      },

      foco: foco,
      linea: linea,
      ssc: construirSSC(ssc),
      lab_test: labTest ? {
        total: labTest.total, maximo: labTest.maximo,
        hace: haceCuanto(labTest.fecha)
      } : null,

      ultimo_analisis: ultimoAnalisis,
      ultimo_analisis_texto: haceCuanto(ultimoAnalisis),
      ultima_sesion: terminadas.length ? (terminadas[0].fin || terminadas[0].creado) : null,
      ultima_sesion_texto: haceCuanto(terminadas.length ? (terminadas[0].fin || terminadas[0].creado) : null),

      sesion_abierta: sesiones.filter(function (s) { return s.estado === 'en_curso'; })[0] || null,

      n_analisis: analisis.length,
      n_sesiones: terminadas.length,
      n_ssc: ssc.length,
      sesiones_desde_analisis: sesionesDesde,
      sesiones_para_chequeo: 6,
      fecha_ultimo_analisis: ultimoAnalisis
    };

    datos.primera_semana = primeraSemana(datos);
    datos.tarjetas = construirTarjetas(datos);
    datos.tiempo_foco = foco ? haceCuanto(foco.desde) : null;

    return datos;
  }


  window.MGL_DASH = {
    VERSION: VERSION,
    cargar: cargar,
    error: function () { return ULTIMO_ERROR; },
    /* Puras, para poder probarlas sin base de datos */
    _rachaSemanas: rachaSemanas,
    _construirSSC: construirSSC,
    _sscDeArea: sscDeArea,
    _ultimosDeArea: ultimosDeArea,
    _lineaDelSwing: lineaDelSwing,
    _escalaDePista: escalaDePista,
    _primeraSemana: primeraSemana,
    _construirTarjetas: construirTarjetas,
    _haceCuanto: haceCuanto,
    _lunesDe: lunesDe
  };
})();
