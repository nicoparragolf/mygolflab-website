/* ───────────────────────────────────────────────────────────────────────────
   MGL · LOGROS
   Versión: 2.0 · 2026-12-02

   QUÉ ES
   El catálogo completo de logros y el motor que decide cuáles están ganados.
   El catálogo salió del chat: propuesto en el turno 159, revisado nombre por
   nombre en el 161 y cerrado en el 163. Cada condición de acá está escrita
   ahí; ninguna la inventé.

   ── v2.0 · DOS CORRECCIONES Y CUATRO FAMILIAS QUE FALTABAN ────────────────
   La v1.0 tenía dos errores de lectura:
   · Trabajador contaba drills. Cuenta SESIONES.
   · En cancha contaba sesiones. Cuenta RONDAS.
   Y le faltaban las cuatro familias que no son escalonadas: Constancia,
   Rendimiento, Juego y Secretos. Están las 25.

   LA DECISIÓN DE FONDO, QUE YA ESTABA TOMADA
   Los logros NO se guardan como progreso. Se calculan al vuelo de los datos
   que ya existen, y la tabla user_badges solo registra DOS cosas: cuándo se
   ganó cada uno, y si ya se celebró. Mismo criterio que mgl-focos.js: la
   verdad vive en los datos, no en un contador que se puede desincronizar.

   TRES REGLAS QUE NO SE NEGOCIAN
   1. Ninguno es exclusivo de un plan. Un logro premia lo que el jugador hizo,
      no lo que pagó. (Los que dependen de una función de Pro se bloquean
      solos: no hace falta bloquearlos a mano.)
   2. Ninguno se puede perder. Una racha se corta; el logro de haberla tenido
      no se devuelve.
   3. Los de resultado no tienen plazo. Un objetivo con fecha que no se cumple
      es un fracaso; un logro sin fecha que no llegó, solo no llegó todavía.

   LOS BLOQUEADOS SE MUESTRAN, CON SU CONDICIÓN
   Lo que motiva es el que falta. Los SECRETOS son la excepción: no se ven
   hasta que se ganan, porque su valor es la sorpresa. En la lista aparecen
   como una casilla con un signo de interrogación.

   EL CAMPO `fuente` Y POR QUÉ IMPORTA
   Cada logro declara de qué sale su número. `fuente: null` significa que hoy
   no hay de dónde: se muestra bloqueado con su condición y NO se otorga
   nunca. Así el catálogo está completo sin que ninguno se regale ni se
   cuelgue de un dato que no existe.

   EL PERCENTIL
   Decidido: aparece solo cuando un logro tenga 500 usuarios o más con datos.
   Antes de eso, solo el nivel. No está implementado acá porque todavía no
   hay esa base.
   ─────────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var VERSION = '2.0';

  /* Los nombres de nivel aplican a las familias de cinco escalones. Las de
     siete se rotulan por su número, que es además cómo lo muestra el mockup
     ("48 · Trabajador"): el metal es decoración, el número es el dato. */
  var METALES = ['Bronce', 'Plata', 'Oro', 'Platino', 'Élite'];

  var MIN_USUARIOS_PERCENTIL = 500;

  /* ── ESCALONADOS ─────────────────────────────────────────────────────────
     Mismo logro, varios niveles. Cierra el problema de que un usuario de dos
     años se quede sin nada que ganar. */
  var ESCALONADOS = [
    { id: 'analista', nombre: 'Analista', que: 'swings analizados',
      umbrales: [10, 25, 50, 100, 250], fuente: 'swing_analyses',
      senal: 'analisis', unidad: 'swings' },

    /* v2.0 · cuenta SESIONES, no drills. */
    { id: 'trabajador', nombre: 'Trabajador', que: 'sesiones registradas',
      umbrales: [10, 25, 50, 100, 250], fuente: 'sesiones',
      senal: 'sesiones', unidad: 'sesiones' },

    { id: 'perseverante', nombre: 'Perseverante', que: 'semanas activas',
      umbrales: [4, 12, 26, 52, 104], fuente: 'sesiones',
      senal: 'semanas_activas', unidad: 'semanas' },

    /* v2.0 · cuenta RONDAS, no sesiones. Una ronda es una sesión de tipo
       vuelta, de práctica o de campeonato. */
    { id: 'en_cancha', nombre: 'En cancha', que: 'rondas jugadas',
      umbrales: [10, 25, 50, 100, 250], fuente: 'sesiones',
      senal: 'rondas', unidad: 'rondas' },

    /* Empieza en 1, a diferencia del criterio general de no premiar la
       primera vez. Es la excepción acordada: hacer el primer combine son 48
       bolas y una hora, o sea un acto de compromiso, no participación. */
    { id: 'combine', nombre: 'Combine', que: 'combines completados',
      umbrales: [1, 5, 10, 20, 50, 100, 150], fuente: null,
      senal: 'combines', unidad: 'combines',
      falta: 'el combine todavía no se registra en ninguna parte' },

    { id: 'bibliotecario', nombre: 'Bibliotecario', que: 'videos vistos completos',
      umbrales: [5, 10, 25, 50, 75, 100, 150], fuente: null,
      senal: 'videos', unidad: 'videos',
      falta: 'todavía no se registra qué videos ve cada jugador' }
  ];

  /* ── LOS DE UNA SOLA VEZ ─────────────────────────────────────────────────
     Cada uno con su condición tal como quedó escrita, y la función que la
     comprueba contra las señales. `fuente: null` = no se puede ganar hoy. */
  var UNICOS = [

    /* ── Constancia · los que más retienen ───────────────────────────────── */
    { id: 'primer_mes', nombre: 'Primer mes', familia: 'constancia',
      condicion: '4 semanas activas seguidas', fuente: 'sesiones',
      logrado: function (s) { return s.racha_maxima >= 4; } },

    { id: 'un_trimestre', nombre: 'Un trimestre', familia: 'constancia',
      condicion: '13 semanas seguidas', fuente: 'sesiones',
      logrado: function (s) { return s.racha_maxima >= 13; } },

    { id: 'media_temporada', nombre: 'Media temporada', familia: 'constancia',
      condicion: '26 semanas seguidas', fuente: 'sesiones',
      logrado: function (s) { return s.racha_maxima >= 26; } },

    { id: 'un_ano', nombre: 'Un año entero', familia: 'constancia',
      condicion: '52 semanas seguidas', fuente: 'sesiones', aspiracional: true,
      logrado: function (s) { return s.racha_maxima >= 52; } },

    /* El más importante del catálogo y el que nadie tiene: premia el regreso
       después de una ausencia. Convierte el peor momento en uno celebrado. */
    { id: 'de_vuelta', nombre: 'De vuelta', familia: 'constancia',
      condicion: 'Recuperar una racha perdida', fuente: 'sesiones',
      logrado: function (s) { return s.recupero_racha; } },

    /* ── Rendimiento ─────────────────────────────────────────────────────── */
    { id: 'puntaje_perfecto', nombre: 'Puntaje perfecto', familia: 'rendimiento',
      condicion: 'El máximo en un drill', fuente: 'training_sessions',
      logrado: function (s) { return s.drill_perfecto; } },

    { id: 'drill_dominado', nombre: 'Drill dominado', familia: 'rendimiento',
      condicion: 'Las 4 variantes de un mismo drill', fuente: 'training_sessions',
      logrado: function (s) { return s.drill_cuatro_variantes; } },

    { id: 'mapa_completo', nombre: 'Mapa completo', familia: 'rendimiento',
      condicion: 'Las 6 áreas del Training Lab en un mismo mes',
      fuente: 'training_sessions',
      logrado: function (s) { return s.seis_areas_un_mes; } },

    { id: 'record_propio', nombre: 'Récord propio', familia: 'rendimiento',
      condicion: 'Batir tu propia marca en el combine', fuente: null,
      falta: 'el combine todavía no se registra' },

    { id: 'tres_al_hilo', nombre: 'Tres al hilo', familia: 'rendimiento',
      condicion: 'Tres combines consecutivos mejorando', fuente: null,
      falta: 'el combine todavía no se registra' },

    { id: 'sobre_el_promedio', nombre: 'Sobre el promedio', familia: 'rendimiento',
      condicion: 'Tu combine supera el de tu grupo de hándicap', fuente: null,
      falta: 'hace falta el combine y la base de usuarios para el promedio' },

    /* ── Juego ───────────────────────────────────────────────────────────── */
    { id: 'primera_ronda', nombre: 'Primera ronda', familia: 'juego',
      condicion: 'Registrar una vuelta', fuente: 'sesiones',
      logrado: function (s) { return s.rondas >= 1; } },

    { id: 'analista_cancha', nombre: 'Analista de cancha', familia: 'juego',
      condicion: 'Tu primera vuelta con strokes gained', fuente: null,
      falta: 'strokes gained todavía no se calcula del lado del jugador' },

    { id: 'vuelta_limpia', nombre: 'Vuelta limpia', familia: 'juego',
      condicion: 'Una vuelta sin penalidades', fuente: 'sesiones',
      logrado: function (s) { return s.vuelta_sin_penalidades; } },

    { id: 'bajo_presion', nombre: 'Bajo presión', familia: 'juego',
      condicion: 'Tu primera vuelta de campeonato', fuente: 'sesiones',
      logrado: function (s) { return s.rondas_campeonato >= 1; } },

    /* ── Secretos ────────────────────────────────────────────────────────────
       No se ven hasta que se ganan: su valor es la sorpresa, no la meta. En la
       lista aparecen como una casilla con "?". Todos se pueden disparar desde
       el día 1, que era el punto: que el mes 1 no quede vacío. */
    { id: 'madrugador', nombre: 'Madrugador', familia: 'secretos', secreto: true,
      condicion: 'Una sesión registrada antes de las 7:00', fuente: 'sesiones',
      logrado: function (s) { return s.madrugador; } },

    { id: 'nocturno', nombre: 'Nocturno', familia: 'secretos', secreto: true,
      condicion: 'Una sesión después de las 21:00', fuente: 'sesiones',
      logrado: function (s) { return s.nocturno; } },

    { id: 'doble_jornada', nombre: 'Doble jornada', familia: 'secretos', secreto: true,
      condicion: 'Dos sesiones el mismo día', fuente: 'sesiones',
      logrado: function (s) { return s.doble_jornada; } },

    { id: 'perfeccion', nombre: 'Perfección', familia: 'secretos', secreto: true,
      condicion: 'Un bloque del combine sin una bola fuera de zona', fuente: null,
      falta: 'el combine todavía no se registra' },

    { id: 'sin_excusas', nombre: 'Sin excusas', familia: 'secretos', secreto: true,
      condicion: 'Una sesión un día que marcaste como "sin tiempo"', fuente: null,
      falta: 'todavía no existe la marca de "sin tiempo"' },

    /* Tiene un guiño: es lo que Gabriel describió que hace cuando trabaja
       duro un cambio. Se mide con video_hash: tres análisis del mismo video
       el mismo día. */
    { id: 'obsesivo', nombre: 'Obsesivo', familia: 'secretos', secreto: true,
      condicion: 'Tres análisis del mismo swing en una sesión', fuente: 'swing_analyses',
      logrado: function (s) { return s.obsesivo; } },

    { id: 'viaje_al_pasado', nombre: 'Viaje al pasado', familia: 'secretos', secreto: true,
      condicion: 'Abrir un análisis de hace más de 6 meses', fuente: null,
      falta: 'no se registra cuándo se abre un análisis' },

    { id: 'semaforo_verde', nombre: 'Semáforo verde', familia: 'secretos', secreto: true,
      condicion: 'Las 4 áreas de SSC sobre 7 a la vez', fuente: 'ssc_registros',
      logrado: function (s) { return s.semaforo_verde; } },

    { id: 'oxidado', nombre: 'Oxidado', familia: 'secretos', secreto: true,
      condicion: 'Volver después de 60 días sin actividad', fuente: 'sesiones',
      logrado: function (s) { return s.oxidado; } },

    { id: 'menos_de_30', nombre: '<30', familia: 'secretos', secreto: true,
      condicion: 'Una vuelta con 30 putts o menos', fuente: 'sesiones',
      logrado: function (s) { return s.putts_bajo_30; } }
  ];

  /* La familia de TÉCNICA quedó marcada "por rehacer" en el turno 163: sus
     cinco logros estaban escritos sobre la escala 0-100, que eliminamos en esa
     misma conversación. Hay que redefinirlos sobre las fallas y sus rangos.
     No se escriben acá hasta entonces. */

  /* ── Fechas ──────────────────────────────────────────────────────────────
     Una fecha sin hora el navegador la lee como medianoche UTC. En Chile
     (UTC−3) eso es el día anterior a las 21:00, y la semana sale corrida en
     uno. Por eso una fecha sin hora se arma como medianoche LOCAL. La semana
     de un golfista es la de su reloj, no la de Greenwich. */
  function aLocal(f) {
    if (typeof f === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(f)) {
      var p = f.split('-');
      return new Date(+p[0], +p[1] - 1, +p[2]);
    }
    return new Date(f);
  }

  function claveSemana(fecha) {
    var d = aLocal(fecha);
    d.setHours(0, 0, 0, 0);
    var dia = d.getDay();                   // 0 domingo … 6 sábado
    d.setDate(d.getDate() - (dia === 0 ? 6 : dia - 1));
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) +
           '-' + ('0' + d.getDate()).slice(-2);
  }

  function claveDia(fecha) {
    var d = aLocal(fecha);
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) +
           '-' + ('0' + d.getDate()).slice(-2);
  }

  function claveMes(fecha) {
    var d = aLocal(fecha);
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2);
  }

  /* Las semanas con al menos una sesión, ordenadas. */
  function semanasDe(fechas) {
    var k = {};
    (fechas || []).forEach(function (f) { if (f) k[claveSemana(f)] = true; });
    return Object.keys(k).sort();
  }

  /* La racha más larga de semanas consecutivas. Se mide sobre semanas y no
     sobre días: entrenar tres veces el sábado no es constancia; volver cada
     semana sí. */
  function rachaMaxima(fechas) {
    var l = semanasDe(fechas);
    if (!l.length) return 0;
    var mejor = 1, corrida = 1;
    for (var i = 1; i < l.length; i++) {
      var dias = Math.round((aLocal(l[i]) - aLocal(l[i - 1])) / 86400000);
      if (dias === 7) { corrida++; if (corrida > mejor) mejor = corrida; }
      else corrida = 1;
    }
    return mejor;
  }

  /* "De vuelta": recuperar una racha perdida. Se cumple cuando hubo una racha
     de al menos 2 semanas, se cortó, y después volvió a haber actividad. No
     pide que la racha nueva iguale la vieja: lo que se premia es el regreso.
     Dos semanas de mínimo para que "me fui un fin de semana" no cuente. */
  function recuperoRacha(fechas) {
    var l = semanasDe(fechas);
    if (l.length < 3) return false;

    var corrida = 1, huboRacha = false, seCorto = false;
    for (var i = 1; i < l.length; i++) {
      var dias = Math.round((aLocal(l[i]) - aLocal(l[i - 1])) / 86400000);
      if (dias === 7) {
        corrida++;
        /* volvió a sumar después de un corte y ya había tenido racha */
        if (seCorto && huboRacha) return true;
      } else {
        if (corrida >= 2) { huboRacha = true; seCorto = true; }
        corrida = 1;
      }
    }
    /* el último tramo cuenta como regreso si hubo corte y hay actividad nueva */
    return huboRacha && seCorto;
  }

  /* "Oxidado": volver después de 60 días sin nada. Mira el hueco más grande
     entre dos sesiones consecutivas. */
  function oxidado(fechas) {
    var l = (fechas || []).filter(Boolean).map(function (f) { return aLocal(f).getTime(); })
                          .sort(function (a, b) { return a - b; });
    for (var i = 1; i < l.length; i++) {
      if ((l[i] - l[i - 1]) / 86400000 >= 60) return true;
    }
    return false;
  }

  /* ── Las señales ─────────────────────────────────────────────────────────
     Todo lo que los logros necesitan saber, calculado una vez a partir de los
     datos crudos. Un logro nunca lee la base: lee señales. */
  function senales(d) {
    d = d || {};
    var ses = d.sesiones || [], ssc = d.ssc || [],
        an = d.analisis || [], dr = d.drills || [];

    var fechas = ses.map(function (s) { return s.inicio; });
    var rondas = ses.filter(function (s) {
      return s.tipo === 'vuelta_practica' || s.tipo === 'vuelta_campeonato';
    });

    /* dos sesiones el mismo día */
    var porDia = {};
    ses.forEach(function (s) {
      if (!s.inicio) return;
      var k = claveDia(s.inicio);
      porDia[k] = (porDia[k] || 0) + 1;
    });

    /* Madrugador y Nocturno: la hora local de inicio. Una sesión anotada
       después (origen 'registrada') no tiene hora real de entrenamiento, así
       que no dispara estos dos: sería premiar el momento de anotarla. */
    var madrugador = false, nocturno = false;
    ses.forEach(function (s) {
      if (!s.inicio || s.origen === 'registrada') return;
      var h = aLocal(s.inicio).getHours();
      if (h < 7) madrugador = true;
      if (h >= 21) nocturno = true;
    });

    /* Semáforo verde: las cuatro áreas sobre 7 en la misma semana. */
    var porSemana = {};
    ssc.forEach(function (r) {
      if (r.valor == null || !r.fecha) return;
      var k = claveSemana(r.fecha);
      if (!porSemana[k]) porSemana[k] = {};
      /* se queda el mejor registro de cada área en esa semana */
      if (porSemana[k][r.area] == null || r.valor > porSemana[k][r.area]) {
        porSemana[k][r.area] = r.valor;
      }
    });
    var semaforo = Object.keys(porSemana).some(function (k) {
      var a = porSemana[k];
      return ['driving', 'approach', 'corto', 'putt'].every(function (x) {
        return a[x] != null && a[x] > 7;
      });
    });

    /* Obsesivo: tres análisis del mismo video el mismo día. */
    var porVideoDia = {};
    an.forEach(function (a) {
      if (!a.video_hash || !a.created_at) return;
      var k = a.video_hash + '·' + claveDia(a.created_at);
      porVideoDia[k] = (porVideoDia[k] || 0) + 1;
    });

    /* Drills: puntaje perfecto, cuatro variantes, seis áreas en un mes.
       El máximo tiene que ser mayor que 1: hay 21 drills de tipo "logrado"
       que puntúan 1 de 1, y sin ese filtro el logro se regalaba en la
       primera sesión de cualquiera de ellos. */
    var perfecto = dr.some(function (x) {
      return x.puntaje != null && x.puntaje_max != null &&
             x.puntaje_max > 1 && x.puntaje >= x.puntaje_max;
    });

    var variantes = {};
    dr.forEach(function (x) {
      if (!x.drill_id || !x.variante) return;
      if (!variantes[x.drill_id]) variantes[x.drill_id] = {};
      variantes[x.drill_id][x.variante] = true;
    });
    var cuatroVariantes = Object.keys(variantes).some(function (k) {
      return Object.keys(variantes[k]).length >= 4;
    });

    var areasMes = {};
    dr.forEach(function (x) {
      if (!x.categoria || !x.created_at) return;
      var k = claveMes(x.created_at);
      if (!areasMes[k]) areasMes[k] = {};
      areasMes[k][x.categoria] = true;
    });
    var seisAreas = Object.keys(areasMes).some(function (k) {
      return Object.keys(areasMes[k]).length >= 6;
    });

    return {
      analisis: an.length,
      sesiones: ses.length,
      rondas: rondas.length,
      rondas_campeonato: ses.filter(function (s) {
        return s.tipo === 'vuelta_campeonato';
      }).length,
      semanas_activas: semanasDe(fechas).length,
      racha_maxima: rachaMaxima(fechas),
      recupero_racha: recuperoRacha(fechas),
      oxidado: oxidado(fechas),

      madrugador: madrugador,
      nocturno: nocturno,
      doble_jornada: Object.keys(porDia).some(function (k) { return porDia[k] >= 2; }),
      semaforo_verde: semaforo,
      obsesivo: Object.keys(porVideoDia).some(function (k) { return porVideoDia[k] >= 3; }),

      /* De la vuelta: score, putts y penalidades. */
      putts_bajo_30: rondas.some(function (s) {
        return s.putts != null && s.putts <= 30;
      }),
      vuelta_sin_penalidades: rondas.some(function (s) {
        return s.penalidades === 0;
      }),
      mejor_score: rondas.reduce(function (m, s) {
        if (s.score == null) return m;
        return (m == null || s.score < m) ? s.score : m;
      }, null),

      drill_perfecto: perfecto,
      drill_cuatro_variantes: cuatroVariantes,
      seis_areas_un_mes: seisAreas,

      /* todavía sin fuente */
      combines: 0,
      videos: 0
    };
  }

  /* ── El cálculo ───────────────────────────────────────────────────────── */

  function nivelDe(conteo, umbrales) {
    var nivel = 0;
    for (var i = 0; i < umbrales.length; i++) {
      if (conteo >= umbrales[i]) nivel = i + 1;
    }
    var sig = nivel < umbrales.length ? umbrales[nivel] : null;
    var base = nivel === 0 ? 0 : umbrales[nivel - 1];
    return {
      nivel: nivel, total: umbrales.length,
      siguiente: sig,
      faltan: sig == null ? 0 : sig - conteo,
      avance: sig == null ? 1 : Math.max(0, Math.min(1, (conteo - base) / (sig - base)))
    };
  }

  function rotulo(fam, nivel) {
    if (nivel < 1) return null;
    if (fam.umbrales.length === METALES.length) return METALES[nivel - 1];
    return 'Nivel ' + nivel;
  }

  function badgeId(fam, nivel) {
    return nivel == null ? fam.id : fam.id + '_' + nivel;
  }

  function evaluar(s, ganados) {
    s = s || senales({});
    ganados = ganados || {};
    var out = [];

    /* escalonados */
    ESCALONADOS.forEach(function (fam) {
      var sinFuente = !fam.fuente;
      var conteo = sinFuente ? null : (s[fam.senal] || 0);
      var n = sinFuente
        ? { nivel: 0, siguiente: fam.umbrales[0], faltan: fam.umbrales[0], avance: 0 }
        : nivelDe(conteo, fam.umbrales);

      fam.umbrales.forEach(function (u, i) {
        var nivel = i + 1;
        var id = badgeId(fam, nivel);
        var logrado = !sinFuente && nivel <= n.nivel;
        out.push({
          id: id, familia_id: fam.id, familia: 'escalonados', tipo: 'escalonado',
          nombre: fam.nombre, nivel: nivel, niveles: fam.umbrales.length,
          rotulo: rotulo(fam, nivel), umbral: u, unidad: fam.unidad,
          condicion: u + ' ' + fam.que,
          conteo: conteo, ganado: logrado, secreto: false,
          en_curso: !sinFuente && nivel === n.nivel + 1,
          avance: (!sinFuente && nivel === n.nivel + 1) ? n.avance : (logrado ? 1 : 0),
          faltan: (!sinFuente && nivel === n.nivel + 1) ? n.faltan : null,
          sin_fuente: sinFuente, falta: fam.falta || null,
          fecha: ganados[id] ? ganados[id].earned_at : null,
          visto: ganados[id] ? !!ganados[id].seen_at : false
        });
      });
    });

    /* los de una sola vez */
    UNICOS.forEach(function (l) {
      var sinFuente = !l.fuente;
      var logrado = false;
      if (!sinFuente && typeof l.logrado === 'function') {
        try { logrado = !!l.logrado(s); } catch (e) { logrado = false; }
      }
      out.push({
        id: l.id, familia_id: l.id, familia: l.familia, tipo: 'unico',
        nombre: l.nombre, nivel: null, niveles: 1, rotulo: null,
        umbral: null, unidad: '',
        condicion: l.condicion,
        conteo: null, ganado: logrado,
        secreto: !!l.secreto, aspiracional: !!l.aspiracional,
        en_curso: false, avance: logrado ? 1 : 0, faltan: null,
        sin_fuente: sinFuente, falta: l.falta || null,
        fecha: ganados[l.id] ? ganados[l.id].earned_at : null,
        visto: ganados[l.id] ? !!ganados[l.id].seen_at : false
      });
    });

    return out;
  }

  /* Los recién ganados y nunca mostrados. Se celebra UNA vez y se nombra el
     más importante: un secreto gana a un escalonado, porque la sorpresa es su
     valor; entre escalonados, el de umbral más alto. */
  function paraCelebrar(lista) {
    return lista
      .filter(function (b) { return b.ganado && !b.visto; })
      .sort(function (a, b) {
        if (a.secreto !== b.secreto) return a.secreto ? -1 : 1;
        return (b.umbral || 0) - (a.umbral || 0);
      });
  }

  /* El resumen de la cabecera. Los secretos NO cuentan en el total mientras
     estén sin ganar: si contaran, el "N de 59" delataría que existen y
     cuántos faltan, que es justo lo que no deben decir. */
  function resumen(lista) {
    var visibles = lista.filter(function (b) { return !b.secreto || b.ganado; });
    return {
      ganados: lista.filter(function (b) { return b.ganado; }).length,
      total: visibles.length,
      secretos_ocultos: lista.filter(function (b) { return b.secreto && !b.ganado; }).length
    };
  }

  /* Los tres que muestra el perfil: los dos últimos ganados y el que viene.

     2026-12-03 · Tres logros DISTINTOS, nunca tres escalones del mismo.
     El respaldo recorría la lista en orden y los tres primeros son
     analista 10, analista 25 y analista 50, así que el día 1 el perfil
     mostraba ANALISTA, ANALISTA, ANALISTA. Un muro de ceros con el mismo
     nombre repetido no es una promesa, parece un error. */
  function vitrina(lista) {
    var g = lista.filter(function (b) { return b.ganado; })
                 .sort(function (a, b) {
                   if (a.fecha && b.fecha) return new Date(b.fecha) - new Date(a.fecha);
                   return (b.umbral || 0) - (a.umbral || 0);
                 });
    var sig = lista.filter(function (b) { return b.en_curso; })
                   .sort(function (a, b) { return b.avance - a.avance; });

    var out = [], familias = {};
    function sumar(b) {
      if (!b || out.length >= 3) return;
      if (familias[b.familia_id]) return;
      familias[b.familia_id] = true;
      out.push(b);
    }

    g.forEach(function (b) { if (out.length < 2) sumar(b); });
    sig.forEach(sumar);

    /* Si todavía faltan, se completa con bloqueados de familias nuevas, del
       umbral más bajo al más alto: lo más cerca de ganarse va primero. */
    if (out.length < 3) {
      lista.filter(function (b) { return !b.ganado && !b.secreto; })
           .slice()
           .sort(function (a, b) { return (a.umbral || 0) - (b.umbral || 0); })
           .forEach(sumar);
    }

    /* Último recurso: una familia repetida es mejor que una casilla vacía. */
    if (out.length < 3) {
      lista.forEach(function (b) {
        if (out.length < 3 && out.indexOf(b) === -1 && !b.secreto) out.push(b);
      });
    }
    return out.slice(0, 3);
  }

  /* ── La parte que habla con la base ───────────────────────────────────── */

  function cliente() { return window.MGL_SB || window.sb || null; }

  /* Una consulta por tabla, y si una falla el resto sigue: un logro que no se
     puede calcular se queda bloqueado, no rompe la pantalla. */
  async function traer(sb, uid) {
    var d = { sesiones: [], ssc: [], analisis: [], drills: [] };

    async function pedir(tabla, cols, extra) {
      try {
        var q = sb.from(tabla).select(cols).eq('user_id', uid);
        if (extra) q = extra(q);
        var r = await q;
        return (!r.error && r.data) ? r.data : [];
      } catch (e) { return []; }
    }

    d.sesiones = await pedir('sesiones',
      'inicio, tipo, estado, origen, score, putts, penalidades, hoyos',
      function (q) { return q.eq('estado', 'terminada'); });
    d.ssc      = await pedir('ssc_registros', 'area, valor, fecha');
    d.analisis = await pedir('swing_analyses', 'id, created_at, video_hash');
    d.drills   = await pedir('training_sessions',
      'id, created_at, drill_id, variante, categoria, puntaje, puntaje_max');

    return d;
  }

  async function leerGanados(sb, uid) {
    var m = {};
    try {
      var r = await sb.from('user_badges').select('badge_id, earned_at, seen_at')
                      .eq('user_id', uid);
      if (!r.error && r.data) r.data.forEach(function (f) { m[f.badge_id] = f; });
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

  async function sincronizar() {
    var sb = cliente();
    if (!sb) return null;

    var ses = await sb.auth.getSession();
    var uid = ses && ses.data && ses.data.session && ses.data.session.user
            ? ses.data.session.user.id : null;
    if (!uid) return null;

    var datos = await traer(sb, uid);
    var ganados = await leerGanados(sb, uid);
    var s = senales(datos);

    var lista = evaluar(s, ganados);

    var nuevos = lista.filter(function (b) { return b.ganado && !ganados[b.id]; });
    await guardar(sb, uid, nuevos);

    var ahora = new Date().toISOString();
    nuevos.forEach(function (b) { b.fecha = ahora; b.visto = false; });

    return {
      lista: lista,
      resumen: resumen(lista),
      vitrina: vitrina(lista),
      celebrar: paraCelebrar(lista),
      senales: s
    };
  }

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

  /* Las familias, para dibujar la pantalla de "Ver todos". */
  var FAMILIAS = [
    { id: 'escalonados', nombre: 'Escalonados', que: 'mismo logro, varios niveles' },
    { id: 'constancia',  nombre: 'Constancia',  que: 'volver, semana a semana' },
    { id: 'rendimiento', nombre: 'Rendimiento', que: 'lo que logras entrenando' },
    { id: 'juego',       nombre: 'Juego',       que: 'lo que pasa en la cancha' },
    { id: 'secretos',    nombre: 'Secretos',    que: 'aparecen al conseguirlos' }
  ];

  window.MGL_LOGROS = {
    version: VERSION,
    catalogo: ESCALONADOS,
    unicos: UNICOS,
    familias: FAMILIAS,
    min_usuarios_percentil: MIN_USUARIOS_PERCENTIL,
    sincronizar: sincronizar,
    marcarVistos: marcarVistos,

    /* expuesto para las pruebas */
    _senales: senales,
    _evaluar: evaluar,
    _nivelDe: nivelDe,
    _rachaMaxima: rachaMaxima,
    _recuperoRacha: recuperoRacha,
    _oxidado: oxidado,
    _claveSemana: claveSemana,
    _claveDia: claveDia,
    _vitrina: vitrina,
    _resumen: resumen,
    _paraCelebrar: paraCelebrar,
    _badgeId: badgeId
  };
})();
