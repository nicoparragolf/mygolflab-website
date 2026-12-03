/* ───────────────────────────────────────────────────────────────────────────
   MGL · DATOS DEL PERFIL
   Versión: 1.0 · 2026-12-02

   QUÉ ES
   Lo que el perfil necesita saber, sin dibujar nada. Mismo reparto que
   mgl-dash-datos.js con el dashboard: acá se calcula, allá se pinta.

   LA REGLA QUE ORDENA TODO ESTE ARCHIVO
   Cada récord declara DE DÓNDE sale su número. Si esa tabla no existe o no la
   escribe nadie todavía, el récord devuelve `valor: null` y un motivo. Nunca
   un número de relleno. El perfil muestra esos como "sin registro todavía",
   que es la verdad y además invita a generarlo.

   ── v1.1 · LA VUELTA YA GUARDA SU SCORE ──────────────────────────────────
   "Mejor vuelta" tenía un hueco: ninguna tabla del lado del jugador guardaba
   el score. Ahora `sesiones` tiene hoyos, score, putts y penalidades, y la
   hoja de cierre de una vuelta los pregunta. El récord sale de ahí.

   Se compara solo entre vueltas del MISMO número de hoyos: un 41 de nueve
   hoyos no es mejor que un 79 de dieciocho. Por defecto se muestran las de
   18; si solo hay de 9, se muestran esas y el rótulo lo dice.

   LO QUE SIGUE SIN FUENTE, Y HAY QUE DECIRLO
   · "Más drills en un mes": training_sessions existe y tiene la columna
     sesion_id, pero ninguna página escribe en ella. El récord está escrito y
     empieza a contar el día que se capture el resultado de un drill.

   Y UNA SUSTITUCIÓN DECLARADA
   El bloque "En qué entrenas" del mockup reparte DRILLS por área. Como los
   drills no se registran, acá reparte SESIONES por área, que sí se guardan
   desde que existe mgl-sesiones.js. Es un dato real que responde la misma
   pregunta; el rótulo lo dice.
   ─────────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var VERSION = '1.0';

  var AREAS = ['driving', 'approach', 'corto', 'putt'];
  var AREA_NOMBRE = { driving: 'Driving', approach: 'Approach',
                      corto: 'Juego corto', putt: 'Putt' };

  /* Mismo criterio de semana que mgl-logros.js y mgl-dash-datos.js. Una fecha
     sin hora se arma como medianoche local: leída como UTC, en Chile cae el
     día anterior y la semana sale corrida. */
  function aLocal(f) {
    if (typeof f === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(f)) {
      var p = f.split('-');
      return new Date(+p[0], +p[1] - 1, +p[2]);
    }
    return new Date(f);
  }

  function lunesDe(fecha) {
    var d = aLocal(fecha);
    var dia = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - dia);
    d.setHours(0, 0, 0, 0);
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) +
           '-' + ('0' + d.getDate()).slice(-2);
  }

  function rachaMasLarga(fechas) {
    if (!fechas || !fechas.length) return 0;
    var k = {};
    fechas.forEach(function (f) { if (f) k[lunesDe(f)] = true; });
    var l = Object.keys(k).sort();
    var mejor = 1, corrida = 1;
    for (var i = 1; i < l.length; i++) {
      var dias = Math.round((aLocal(l[i]) - aLocal(l[i - 1])) / 86400000);
      if (dias === 7) { corrida++; if (corrida > mejor) mejor = corrida; }
      else corrida = 1;
    }
    return mejor;
  }

  /* La racha vigente: semanas seguidas contando hacia atrás desde esta
     semana o la pasada. Si la última sesión fue hace más de dos semanas, la
     racha es cero, pero el récord histórico no se pierde. */
  function rachaActual(fechas) {
    if (!fechas || !fechas.length) return 0;
    var k = {};
    fechas.forEach(function (f) { if (f) k[lunesDe(f)] = true; });

    var cursor = new Date();
    cursor.setHours(0, 0, 0, 0);
    if (!k[lunesDe(cursor)]) {
      cursor.setDate(cursor.getDate() - 7);       // tolera la semana en curso
      if (!k[lunesDe(cursor)]) return 0;
    }
    var n = 0;
    while (k[lunesDe(cursor)]) {
      n++;
      cursor.setDate(cursor.getDate() - 7);
    }
    return n;
  }

  /* El mes con más filas, para los récords de tipo "más X en un mes". */
  function mejorMes(fechas) {
    if (!fechas || !fechas.length) return 0;
    var por = {};
    fechas.forEach(function (f) {
      if (!f) return;
      var d = aLocal(f);
      var k = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2);
      por[k] = (por[k] || 0) + 1;
    });
    var mx = 0;
    Object.keys(por).forEach(function (k) { if (por[k] > mx) mx = por[k]; });
    return mx;
  }

  /* El mejor score, comparando solo vueltas del mismo largo. Se prefieren las
     de 18 hoyos; si no hay ninguna, se usan las de 9 y se devuelve el largo
     para que el rótulo lo diga. Una vuelta sin hoyos anotados no entra: sin
     ese dato el número no se puede comparar con nada. */
  function mejorVuelta(sesiones) {
    function mejorDe(n) {
      var m = null;
      (sesiones || []).forEach(function (s) {
        if (s.score == null || s.hoyos !== n) return;
        if (m == null || s.score < m) m = s.score;
      });
      return m;
    }
    var de18 = mejorDe(18);
    if (de18 != null) return { valor: de18, hoyos: 18 };
    var de9 = mejorDe(9);
    if (de9 != null) return { valor: de9, hoyos: 9 };
    return { valor: null, hoyos: null };
  }

  function diasEntre(a, b) {
    return Math.round(Math.abs(aLocal(b) - aLocal(a)) / 86400000);
  }

  /* ── Los récords ─────────────────────────────────────────────────────────
     Cada uno con su fuente declarada. `valor: null` + `motivo` cuando no hay
     de dónde sacarlo; el perfil lo muestra igual, en gris, con el motivo. */
  function records(d) {
    var r = [];

    /* 1 · Mejor vuelta */
    var mv = mejorVuelta(d.sesiones);
    r.push({
      id: 'mejor_vuelta',
      titulo: mv.valor != null && mv.hoyos === 9 ? 'Mejor vuelta · 9 hoyos' : 'Mejor vuelta',
      valor: mv.valor, unidad: '', fuente: 'sesiones',
      motivo: 'Registra una vuelta con su score'
    });

    /* 2 · Racha más larga */
    r.push({
      id: 'racha', titulo: 'Racha más larga',
      valor: d.sesiones.length ? rachaMasLarga(d.sesiones.map(function (s) { return s.inicio; })) : null,
      unidad: 'semanas', fuente: 'sesiones',
      motivo: 'Registra una sesión para empezar'
    });

    /* 3 · Más drills en un mes — la tabla existe, nadie escribe en ella */
    r.push({
      id: 'drills_mes', titulo: 'Más drills en un mes',
      valor: d.drills.length ? mejorMes(d.drills.map(function (x) { return x.created_at; })) : null,
      unidad: 'drills', fuente: 'training_sessions',
      motivo: 'Se cuenta cuando se registre el resultado de un drill'
    });

    /* 4 · SSC más alta, con el área */
    var alta = null;
    d.ssc.forEach(function (x) {
      if (x.valor == null) return;
      if (!alta || x.valor > alta.valor) alta = x;
    });
    r.push({
      id: 'ssc_alta',
      titulo: alta ? 'SSC más alta · ' + (AREA_NOMBRE[alta.area] || alta.area) : 'SSC más alta',
      valor: alta ? alta.valor : null, unidad: '', fuente: 'ssc_registros',
      motivo: 'Cierra una sesión y cuéntanos cómo te sentiste'
    });

    /* 5 · Falla cerrada más rápido */
    var mejor = null;
    d.focos.forEach(function (f) {
      if (f.estado !== 'cerrado' || !f.fecha_inicio || !f.fecha_cierre) return;
      var sem = Math.max(1, Math.round(diasEntre(f.fecha_inicio, f.fecha_cierre) / 7));
      if (mejor == null || sem < mejor) mejor = sem;
    });
    r.push({
      id: 'falla_rapida', titulo: 'Falla cerrada más rápido',
      valor: mejor, unidad: 'semanas', fuente: 'swing_focos',
      motivo: 'Cuando cierres tu primera falla aparece acá'
    });

    /* 6 · Swings analizados */
    r.push({
      id: 'swings', titulo: 'Swings analizados',
      valor: d.analisis.length || null, unidad: '', fuente: 'swing_analyses',
      motivo: 'Graba tu primer swing'
    });

    return r;
  }

  /* ── "Lo mejor tuyo", con ventana de tiempo ──────────────────────────────
     Tres números, filtrables por 1 mes / 3 meses / siempre. Es el mismo dato
     que los récords, recortado en el tiempo: por eso sale de acá y no se
     calcula aparte. */
  function loMejor(d, meses) {
    var corte = null;
    if (meses) {
      corte = new Date();
      corte.setMonth(corte.getMonth() - meses);
    }
    function dentro(f) { return !corte || (f && aLocal(f) >= corte); }

    var ssc = null;
    d.ssc.forEach(function (x) {
      if (x.valor == null || !dentro(x.fecha)) return;
      if (ssc == null || x.valor > ssc) ssc = x.valor;
    });

    var rapida = null;
    d.focos.forEach(function (f) {
      if (f.estado !== 'cerrado' || !f.fecha_cierre || !dentro(f.fecha_cierre)) return;
      var sem = Math.max(1, Math.round(diasEntre(f.fecha_inicio, f.fecha_cierre) / 7));
      if (rapida == null || sem < rapida) rapida = sem;
    });

    var swings = d.analisis.filter(function (a) { return dentro(a.created_at); }).length;

    var vueltas = (d.sesiones || []).filter(function (s) { return dentro(s.inicio); });
    var mv = mejorVuelta(vueltas);

    return [
      { id: 'mejor_vuelta', valor: mv.valor, arriba: 'mejor',
        abajo: mv.hoyos === 9 ? 'vuelta · 9' : 'vuelta' },
      { id: 'ssc_alta', valor: ssc, arriba: 'ssc más', abajo: 'alta' },
      { id: 'swings', valor: swings || null, arriba: 'swings', abajo: 'analizados' },
      { id: 'falla_rapida', valor: rapida, arriba: 'semanas en', abajo: 'cerrar una falla' }
    ];
  }

  /* ── "En qué entrenas" ───────────────────────────────────────────────────
     Sesiones por área, no drills por área. La sustitución está explicada
     arriba y el rótulo que devuelve lo dice, para que nadie lea esto como si
     fueran drills. */
  function enQueEntrenas(d) {
    var cuenta = {}, total = 0;
    AREAS.forEach(function (a) { cuenta[a] = 0; });

    d.sesiones.forEach(function (s) {
      var as = s.areas;
      if (!as || !as.length) return;
      as.forEach(function (a) {
        if (cuenta[a] === undefined) return;
        cuenta[a]++; total++;
      });
    });

    var filas = AREAS.map(function (a) {
      return { id: a, nombre: AREA_NOMBRE[a], valor: cuenta[a],
               parte: total ? cuenta[a] / total : 0 };
    }).sort(function (x, y) { return y.valor - x.valor; });

    return {
      total: total,
      rotulo: total === 1 ? '1 área trabajada' : total + ' áreas trabajadas',
      unidad: 'sesiones',
      filas: filas.filter(function (f) { return f.valor > 0; }),
      vacio: total === 0
    };
  }

  /* ── Las dos tarjetas de arriba ─────────────────────────────────────────── */
  function tarjetas(d) {
    var racha = rachaActual(d.sesiones.map(function (s) { return s.inicio; }));
    var cerradas = d.focos.filter(function (f) { return f.estado === 'cerrado'; }).length;

    return [
      { id: 'racha', valor: racha, arriba: 'semanas', abajo: 'seguidas',
        llama: racha >= 2, ruta: '/es/dashboard.html' },
      { id: 'fallas', valor: cerradas,
        arriba: cerradas === 1 ? 'falla' : 'fallas',
        abajo: cerradas === 1 ? 'corregida' : 'corregidas',
        llama: false, ruta: '/es/coach-ai.html' }
    ];
  }

  function miembroDesde(creado) {
    if (!creado) return null;
    var d = aLocal(creado);
    var meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
                 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    return meses[d.getMonth()] + ' ' + d.getFullYear();
  }

  /* ── La lectura ─────────────────────────────────────────────────────────── */

  function cliente() { return window.MGL_SB || window.sb || null; }

  /* Una consulta por tabla, y si una falla el resto sigue: un bloque sin datos
     se muestra vacío con su invitación, no rompe la página. */
  async function traer(sb, uid) {
    var d = { sesiones: [], ssc: [], focos: [], analisis: [], drills: [], perfil: {} };

    async function pedir(tabla, cols, extra) {
      try {
        var q = sb.from(tabla).select(cols).eq('user_id', uid);
        if (extra) q = extra(q);
        var r = await q;
        return (!r.error && r.data) ? r.data : [];
      } catch (e) { return []; }
    }

    d.sesiones = await pedir('sesiones',
      'inicio, areas, tipo, estado, hoyos, score, putts, penalidades',
      function (q) { return q.eq('estado', 'terminada'); });
    d.ssc      = await pedir('ssc_registros', 'area, valor, fecha');
    d.focos    = await pedir('swing_focos', 'falla, estado, fecha_inicio, fecha_cierre');
    d.analisis = await pedir('swing_analyses', 'id, created_at');
    d.drills   = await pedir('training_sessions', 'id, created_at, categoria');

    try {
      var p = await sb.from('profiles')
        .select('plan, created_at, full_name, avatar_url, prueba_desde, prueba_usada, '
               /* la fecha de la proxima renovacion, para Mi plan */
               + 'pro_expires_at')
        .eq('id', uid).maybeSingle();
      if (!p.error && p.data) d.perfil = p.data;
    } catch (e) {}

    return d;
  }

  async function cargar() {
    var sb = cliente();
    if (!sb) return null;

    var ses = await sb.auth.getSession();
    var u = ses && ses.data && ses.data.session ? ses.data.session.user : null;
    if (!u) return null;

    var d = await traer(sb, u.id);

    return {
      perfil: d.perfil,
      email: u.email,
      miembro_desde: miembroDesde(d.perfil.created_at || (u && u.created_at)),
      tarjetas: tarjetas(d),
      records: records(d),
      lo_mejor: { mes: loMejor(d, 1), tres: loMejor(d, 3), siempre: loMejor(d, null) },
      entrenas: enQueEntrenas(d),
      crudo: d
    };
  }

  window.MGL_PERFIL = {
    version: VERSION,
    cargar: cargar,

    /* expuesto para las pruebas */
    _records: records,
    _loMejor: loMejor,
    _enQueEntrenas: enQueEntrenas,
    _tarjetas: tarjetas,
    _rachaActual: rachaActual,
    _rachaMasLarga: rachaMasLarga,
    _mejorMes: mejorMes,
    _mejorVuelta: mejorVuelta,
    _miembroDesde: miembroDesde,
    _lunesDe: lunesDe
  };
})();
