/* ───────────────────────────────────────────────────────────────────────────
   MGL · LOGROS
   Versión: 1.0 · 2026-12-02

   QUÉ ES
   El catálogo de logros y el motor que decide cuáles están ganados.

   LA DECISIÓN DE FONDO, QUE YA ESTABA TOMADA
   Los logros NO se guardan como progreso. Se calculan al vuelo de los datos
   que ya existen, y la tabla user_badges solo registra DOS cosas: cuándo se
   ganó cada uno, y si ya se celebró. Mismo criterio que mgl-focos.js: la
   verdad vive en los datos, no en un contador que se puede desincronizar.

   Consecuencia práctica: si mañana cambia un umbral, los logros se recalculan
   solos. Y si alguien entra con historial, gana de golpe todo lo que le
   corresponde, sin necesidad de haber estado presente cuando ocurrió.

   DOS REGLAS QUE NO SE NEGOCIAN
   1. Ninguno es exclusivo de un plan. Un logro premia lo que el jugador hizo,
      no lo que pagó.
   2. Ninguno se puede perder. Una racha se corta; el logro de haberla tenido
      no se devuelve.

   LOS BLOQUEADOS SE MUESTRAN, CON SU CONDICIÓN
   Lo que motiva es el que falta, no el que ya se tiene. Una vitrina con solo
   lo ganado no le dice a nadie qué hacer después.

   EL CAMPO `fuente` Y POR QUÉ IMPORTA
   Cada familia declara de qué tabla sale su número. Si esa tabla todavía no
   la escribe nadie, la familia queda en 'sin_fuente': se muestra bloqueada
   con su condición, y NO se otorga nunca. Así el catálogo puede estar
   completo sin que ningún logro se regale por falta de datos.
   ─────────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var VERSION = '1.0';

  /* Los nombres de nivel aplican a las familias de cinco escalones. Las de
     siete se rotulan por su número, que es además cómo lo muestra el mockup
     ("48 · Trabajador"): el metal es decoración, el número es el dato. */
  var METALES = ['Bronce', 'Plata', 'Oro', 'Platino', 'Élite'];

  /* ── EL CATÁLOGO ─────────────────────────────────────────────────────────
     Seis familias escalonadas. Los umbrales están confirmados en el chat.
     `fuente` dice de dónde sale el número; null = todavía no hay de dónde. */
  var CATALOGO = [
    {
      id: 'analista',
      nombre: 'Analista',
      familia: 'escalonados',
      que: 'swings analizados',
      umbrales: [10, 25, 50, 100, 250],
      fuente: 'swing_analyses',
      unidad: 'swings'
    },
    {
      id: 'trabajador',
      nombre: 'Trabajador',
      familia: 'escalonados',
      que: 'drills completados',
      umbrales: [10, 25, 50, 100, 250],
      fuente: 'training_sessions',
      unidad: 'drills'
    },
    {
      id: 'perseverante',
      nombre: 'Perseverante',
      familia: 'escalonados',
      que: 'semanas seguidas entrenando',
      umbrales: [4, 12, 26, 52, 104],
      fuente: 'sesiones',
      unidad: 'semanas'
    },
    {
      id: 'en_cancha',
      nombre: 'En cancha',
      familia: 'escalonados',
      que: 'sesiones registradas',
      umbrales: [10, 25, 50, 100, 250],
      fuente: 'sesiones',
      unidad: 'sesiones'
    },
    {
      id: 'combine',
      nombre: 'Combine',
      familia: 'escalonados',
      que: 'combines completados',
      umbrales: [1, 5, 10, 20, 50, 100, 150],
      fuente: null,          /* el combine no se guarda en ninguna tabla */
      unidad: 'combines'
    },
    {
      id: 'bibliotecario',
      nombre: 'Bibliotecario',
      familia: 'escalonados',
      que: 'videos vistos en la Biblioteca',
      umbrales: [5, 10, 25, 50, 75, 100, 150],
      fuente: null,          /* no se registra qué videos ve cada jugador */
      unidad: 'videos'
    }
  ];

  /* Las otras cuatro familias (Constancia, Rendimiento, Juego y Secretos)
     tienen sus nombres definidos en el chat, pero la condición exacta de cada
     una no está en el código todavía. No se escriben acá hasta confirmarlas:
     un logro con una condición inventada es peor que un logro que falta. */

  /* ── Utilidades de fecha ───────────────────────────────────────────────── */

  /* Clave de semana: dos jugadores que entrenaron el mismo lunes caen en la
     misma clave, y el domingo cuenta con la semana que termina.

     OJO CON LA ZONA HORARIA. Una fecha escrita "2026-11-30", sin hora, el
     navegador la lee como medianoche UTC. En Chile (UTC−3) eso es el 29 a las
     21:00, o sea el día anterior: la semana salía corrida en uno. Por eso una
     fecha sin hora se arma a mano como medianoche LOCAL. Las marcas de tiempo
     completas, que es lo que guarda la base, ya traen su zona y se dejan
     tal cual. La semana de un golfista es la de su reloj, no la de Greenwich. */
  function soloFecha(t) {
    return typeof t === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t);
  }

  function aLocal(fecha) {
    if (soloFecha(fecha)) {
      var p = fecha.split('-');
      return new Date(+p[0], +p[1] - 1, +p[2]);
    }
    return new Date(fecha);
  }

  function claveSemana(fecha) {
    var d = aLocal(fecha);
    d.setHours(0, 0, 0, 0);
    /* lunes de esa semana */
    var dia = d.getDay();                   // 0 domingo … 6 sábado
    var resta = dia === 0 ? 6 : dia - 1;
    d.setDate(d.getDate() - resta);
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) +
           '-' + ('0' + d.getDate()).slice(-2);
  }

  /* La racha más larga de semanas consecutivas con al menos una sesión.
     Se mide sobre semanas, no sobre días: entrenar tres veces el sábado no es
     constancia, y volver cada semana sí. */
  function rachaSemanas(fechas) {
    if (!fechas || !fechas.length) return 0;

    var claves = {};
    fechas.forEach(function (f) { claves[claveSemana(f)] = true; });

    var lista = Object.keys(claves).sort();
    var mejor = 1, corrida = 1;

    for (var i = 1; i < lista.length; i++) {
      var ant = aLocal(lista[i - 1]);
      var act = aLocal(lista[i]);
      var dias = Math.round((act - ant) / 86400000);
      if (dias === 7) { corrida++; if (corrida > mejor) mejor = corrida; }
      else { corrida = 1; }
    }
    return mejor;
  }

  /* ── El cálculo ───────────────────────────────────────────────────────── */

  /* De un conteo y una lista de umbrales saca en qué nivel va, cuál es el
     siguiente y cuánto le falta. Nivel 0 = todavía ninguno. */
  function nivelDe(conteo, umbrales) {
    var nivel = 0;
    for (var i = 0; i < umbrales.length; i++) {
      if (conteo >= umbrales[i]) nivel = i + 1;
    }
    var sig = nivel < umbrales.length ? umbrales[nivel] : null;
    var base = nivel === 0 ? 0 : umbrales[nivel - 1];

    return {
      nivel: nivel,
      total: umbrales.length,
      alcanzado: nivel > 0 ? umbrales[nivel - 1] : null,
      siguiente: sig,
      faltan: sig == null ? 0 : sig - conteo,
      /* avance dentro del tramo actual, de 0 a 1 */
      avance: sig == null ? 1 : Math.max(0, Math.min(1, (conteo - base) / (sig - base)))
    };
  }

  /* El rótulo de un nivel. Cinco escalones llevan metal; siete, su número. */
  function rotulo(fam, nivel) {
    if (nivel < 1) return null;
    if (fam.umbrales.length === METALES.length) return METALES[nivel - 1];
    return 'Nivel ' + nivel;
  }

  /* El id con el que se guarda en user_badges. Lleva el nivel dentro, porque
     la tabla no tiene columna de nivel y cada escalón es un logro propio. */
  function badgeId(fam, nivel) { return fam.id + '_' + nivel; }

  /* Evalúa el catálogo completo contra los conteos.
     `conteos` es un objeto { analista: 12, en_cancha: 4, ... }. Una familia
     sin fuente o sin conteo queda bloqueada y no se otorga. */
  function evaluar(conteos, ganados) {
    conteos = conteos || {};
    ganados = ganados || {};

    var out = [];

    CATALOGO.forEach(function (fam) {
      var sinFuente = !fam.fuente;
      var conteo = sinFuente ? null : (conteos[fam.id] || 0);
      var n = sinFuente ? { nivel: 0, total: fam.umbrales.length, alcanzado: null,
                            siguiente: fam.umbrales[0], faltan: fam.umbrales[0],
                            avance: 0 }
                        : nivelDe(conteo, fam.umbrales);

      /* Cada escalón es una casilla propia: así el perfil puede mostrar los
         ganados y los que vienen con el mismo trato. */
      fam.umbrales.forEach(function (u, i) {
        var nivel = i + 1;
        var id = badgeId(fam, nivel);
        var logrado = !sinFuente && nivel <= n.nivel;

        out.push({
          id: id,
          familia_id: fam.id,
          familia: fam.familia,
          nombre: fam.nombre,
          nivel: nivel,
          niveles: fam.umbrales.length,
          rotulo: rotulo(fam, nivel),
          umbral: u,
          unidad: fam.unidad,
          /* la condición, en palabras, que es lo que se muestra bloqueado */
          condicion: u + ' ' + fam.que,
          conteo: conteo,
          ganado: logrado,
          /* el siguiente de la familia, para la barra de avance */
          en_curso: !sinFuente && nivel === n.nivel + 1,
          avance: (!sinFuente && nivel === n.nivel + 1) ? n.avance : (logrado ? 1 : 0),
          faltan: (!sinFuente && nivel === n.nivel + 1) ? n.faltan : null,
          sin_fuente: sinFuente,
          /* de user_badges */
          fecha: ganados[id] ? ganados[id].earned_at : null,
          visto: ganados[id] ? !!ganados[id].seen_at : false
        });
      });
    });

    return out;
  }

  /* Los que se acaban de ganar y nunca se mostraron. Se celebra UNA vez y se
     nombra el más importante: el de umbral más alto. */
  function paraCelebrar(lista) {
    return lista
      .filter(function (b) { return b.ganado && !b.visto; })
      .sort(function (a, b) { return b.umbral - a.umbral; });
  }

  /* Resumen para la cabecera del perfil: "7 de 24". Las familias sin fuente
     cuentan en el total, porque están en el catálogo y se van a poder ganar. */
  function resumen(lista) {
    return {
      ganados: lista.filter(function (b) { return b.ganado; }).length,
      total: lista.length
    };
  }

  /* Los tres que muestra el perfil: los dos últimos ganados y el que viene.
     Si no ganó ninguno, los tres primeros que puede ganar. */
  function vitrina(lista) {
    var g = lista.filter(function (b) { return b.ganado; })
                 .sort(function (a, b) {
                   if (a.fecha && b.fecha) return new Date(b.fecha) - new Date(a.fecha);
                   return b.umbral - a.umbral;
                 });
    var siguiente = lista.filter(function (b) { return b.en_curso; })
                         .sort(function (a, b) { return b.avance - a.avance; });

    var out = g.slice(0, 2).concat(siguiente.slice(0, 1));
    if (out.length < 3) {
      lista.forEach(function (b) {
        if (out.length < 3 && out.indexOf(b) === -1 && !b.ganado) out.push(b);
      });
    }
    return out.slice(0, 3);
  }

  /* ── La parte que habla con la base ───────────────────────────────────── */

  function cliente() {
    if (window.MGL_SB) return window.MGL_SB;
    if (window.sb) return window.sb;
    return null;
  }

  /* Junta los conteos de las fuentes que existen. Una consulta por fuente, y
     si una falla el resto sigue: un logro que no se puede calcular se queda
     bloqueado, no rompe la pantalla. */
  async function contar(sb, uid) {
    var c = {};

    try {
      var a = await sb.from('swing_analyses').select('id').eq('user_id', uid);
      if (!a.error && a.data) c.analista = a.data.length;
    } catch (e) {}

    try {
      var t = await sb.from('training_sessions').select('id').eq('user_id', uid);
      if (!t.error && t.data) c.trabajador = t.data.length;
    } catch (e) {}

    try {
      var s = await sb.from('sesiones').select('inicio, estado')
                      .eq('user_id', uid).eq('estado', 'terminada');
      if (!s.error && s.data) {
        c.en_cancha = s.data.length;
        c.perseverante = rachaSemanas(s.data.map(function (r) { return r.inicio; }));
      }
    } catch (e) {}

    return c;
  }

  async function leerGanados(sb, uid) {
    var m = {};
    try {
      var r = await sb.from('user_badges').select('badge_id, earned_at, seen_at')
                      .eq('user_id', uid);
      if (!r.error && r.data) {
        r.data.forEach(function (f) { m[f.badge_id] = f; });
      }
    } catch (e) {}
    return m;
  }

  /* Escribe los nuevos. Si el insert falla no se cae nada: la próxima
     sincronización lo vuelve a intentar, porque el cálculo no depende de la
     tabla. Por eso esta función no devuelve error.

     Y no hay riesgo de duplicados: user_badges tiene clave primaria
     (user_id, badge_id), así que un segundo insert del mismo logro —dos
     pestañas abiertas, por ejemplo— lo rechaza la base y acá se ignora, que
     es justo lo correcto: ese logro ya estaba ganado. */
  async function guardar(sb, uid, nuevos) {
    if (!nuevos.length) return;
    var filas = nuevos.map(function (b) {
      return { user_id: uid, badge_id: b.id, earned_at: new Date().toISOString() };
    });
    try { await sb.from('user_badges').insert(filas); } catch (e) {}
  }

  /* Lee, calcula, otorga lo que falte, y devuelve el estado completo. */
  async function sincronizar() {
    var sb = cliente();
    if (!sb) return null;

    var ses = await sb.auth.getSession();
    var uid = ses && ses.data && ses.data.session && ses.data.session.user
            ? ses.data.session.user.id : null;
    if (!uid) return null;

    var conteos = await contar(sb, uid);
    var ganados = await leerGanados(sb, uid);

    var lista = evaluar(conteos, ganados);

    /* los que corresponden y todavía no están en la tabla */
    var nuevos = lista.filter(function (b) { return b.ganado && !ganados[b.id]; });
    await guardar(sb, uid, nuevos);

    /* los recién escritos no tienen fecha en memoria: se la ponemos */
    var ahora = new Date().toISOString();
    nuevos.forEach(function (b) { b.fecha = ahora; b.visto = false; });

    return {
      lista: lista,
      resumen: resumen(lista),
      vitrina: vitrina(lista),
      celebrar: paraCelebrar(lista),
      conteos: conteos
    };
  }

  /* Marca como vistos los que ya se celebraron, para no repetir la tarjeta. */
  async function marcarVistos(ids) {
    var sb = cliente();
    if (!sb || !ids || !ids.length) return;

    var ses = await sb.auth.getSession();
    var uid = ses && ses.data && ses.data.session && ses.data.session.user
            ? ses.data.session.user.id : null;
    if (!uid) return;

    var ahora = new Date().toISOString();
    for (var i = 0; i < ids.length; i++) {
      try {
        await sb.from('user_badges').update({ seen_at: ahora })
                .eq('user_id', uid).eq('badge_id', ids[i]);
      } catch (e) {}
    }
  }

  window.MGL_LOGROS = {
    version: VERSION,
    catalogo: CATALOGO,
    sincronizar: sincronizar,
    marcarVistos: marcarVistos,

    /* expuesto para las pruebas */
    _evaluar: evaluar,
    _nivelDe: nivelDe,
    _rachaSemanas: rachaSemanas,
    _claveSemana: claveSemana,
    _vitrina: vitrina,
    _resumen: resumen,
    _paraCelebrar: paraCelebrar,
    _badgeId: badgeId
  };
})();
