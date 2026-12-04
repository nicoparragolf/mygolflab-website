/* mgl-metrica-ui.js · v1.0 · 2026-12-03
   ─────────────────────────────────────────────────────────────────────────
   Dibuja la pantalla de una métrica. Los datos los pone mgl-metrica.js;
   acá sólo se pintan.

   El orden de la pantalla responde preguntas en el orden en que el jugador
   se las hace:
     1. ¿Qué estoy mirando?        → el selector
     2. ¿Cómo estoy?               → el promedio
     3. ¿Comparado con qué?        → el delta y el período
     4. ¿Cómo fue cambiando?       → el gráfico
     5. ¿Es parejo o a saltos?     → la distribución
     6. ¿Qué significa este dato?  → la explicación
     7. ¿Qué hago al respecto?     → el contenido para mejorar
   Si un bloque no responde ninguna de esas preguntas, no va.
   ───────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var VERSION = '1.0';
  var M = null;                 // MGL_METRICA
  var DATOS = null;
  var ESTADO = { metrica: 'ssc_driving', periodo: 'mes', atras: 0 };

  function $(id) { return document.getElementById(id); }
  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  var MES = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
  function dm(d) { return d.getDate() + ' ' + MES[d.getMonth()]; }
  function dmy(d) { return dm(d) + ', ' + String(d.getFullYear()).slice(2); }

  /* El corte del período, corrido hacia atrás por los botones ‹ ›. */
  function corte() {
    var p = M.periodoPorId(ESTADO.periodo);
    return Date.now() - ESTADO.atras * p.dias * 86400000;
  }

  /* ═══ EL SELECTOR ═══ */
  function selector() {
    var grupos = [];
    M.METRICAS.forEach(function (x) {
      if (grupos.indexOf(x.grupo) < 0) grupos.push(x.grupo);
    });
    var ops = grupos.map(function (g) {
      var dentro = M.METRICAS.filter(function (x) { return x.grupo === g; })
        .map(function (x) {
          return '<option value="' + x.id + '"' +
                 (x.id === ESTADO.metrica ? ' selected' : '') + '>' +
                 esc(x.grupo + ' · ' + x.sub) + '</option>';
        }).join('');
      return '<optgroup label="' + esc(g) + '">' + dentro + '</optgroup>';
    }).join('');

    return '<div class="sel"><span class="ic">◉</span>' +
             '<select id="mSel" aria-label="Qué métrica mirar">' + ops + '</select>' +
             '<span class="cv">▾</span></div>';
  }

  /* ═══ EL PROMEDIO Y EL PERÍODO ═══ */
  function cabecera(m, r) {
    var per = M.PERIODOS.map(function (p) {
      return '<button type="button" data-p="' + p.id + '"' +
             (p.id === ESTADO.periodo ? ' class="on"' : '') + '>' + esc(p.nombre) + '</button>';
    }).join('');

    /* El chip sólo aparece cuando hay con qué comparar. Un "sin cambios" con
       tres registros a cada lado diría algo que no sabemos. */
    var chip = '';
    if (r.comparable) {
      var signo = r.delta > 0 ? '▲ ' : (r.delta < 0 ? '▼ ' : '— ');
      var clase = r.delta === 0 ? '' : (r.mejora ? ' sube' : ' baja');
      chip = '<div class="chip' + clase + '">' + signo +
             Math.abs(r.delta).toFixed(1) +
             (r.por_registros ? ' vs. tus 3 anteriores' : ' vs. período anterior') +
             '</div>';
    } else if (r.valor != null) {
      chip = '<div class="chip">Sin comparación todavía</div>';
    }

    return '<div class="avg">' +
             '<div><div class="k">Promedio</div>' +
               '<div class="v"><b>' + (r.valor == null ? '—' : r.valor.toFixed(1)) + '</b>' +
               (r.valor == null ? '' : '<em>' + esc(m.unidad) + '</em>') + '</div>' +
               chip +
             '</div>' +
             '<div class="per" id="mPer">' + per + '</div>' +
           '</div>' +
           '<div class="rango">' +
             '<button type="button" id="mAtras" aria-label="Período anterior">‹</button>' +
             esc(dm(r.desde) + ' – ' + dmy(r.hasta)) +
             '<button type="button" id="mAdelante" aria-label="Período siguiente"' +
               (ESTADO.atras === 0 ? ' disabled' : '') + '>›</button>' +
           '</div>';
  }

  /* ═══ LA FRASE ═══
     Lo que el jugador le contaría a alguien. Si el gráfico se entiende sin
     leer esta línea, la línea sobra; pero con dos números y una dirección
     casi nadie lee bien un gráfico de un vistazo. */
  function frase(m, r) {
    if (r.valor == null) return '';
    var t = '';
    var nombre = m.grupo === 'SSC'
      ? 'Tu control en ' + m.sub.toLowerCase()
      : 'Tu ' + m.sub.toLowerCase();

    var cl = r.mejora ? '' : ' class="baja"';
    if (r.comparable && r.por_registros) {
      /* Sin período anterior, la comparación es la misma que hace la flecha de
         Hoy: tus últimos 3 registros contra los 3 previos. Decir "del período
         anterior" sería mentir sobre contra qué se está midiendo. */
      var dir = r.delta === 0 ? 'vienes igual que en los 3 previos'
              : (r.delta > 0 ? 'tus últimos 3 van ' + Math.abs(r.delta).toFixed(1) +
                               ' sobre los 3 previos'
                             : 'tus últimos 3 van ' + Math.abs(r.delta).toFixed(1) +
                               ' bajo los 3 previos');
      t = nombre + ' promedia <b' + cl + '>' + r.valor.toFixed(1) +
          '</b> en este período, y ' + dir + '.';
    } else if (r.comparable) {
      var verbo = r.delta === 0 ? 'se mantuvo en'
                : (r.delta > 0 ? 'subió desde' : 'bajó desde');
      t = nombre + ' en este período (<b' + cl + '>' + r.valor.toFixed(1) + '</b>) ' +
          verbo + ' ' + r.anterior.toFixed(1) + ' del anterior.';
    } else {
      t = nombre + ' en este período es <b>' + r.valor.toFixed(1) + '</b>.';
    }

    /* El umbral sólo se menciona donde existe, que es en la SSC. */
    if (m.umbral != null) {
      t += r.valor >= m.umbral
        ? ' Estás sobre tu umbral de ' + m.umbral + '.'
        : ' Sigue bajo tu umbral de ' + m.umbral + '.';
    }
    return '<div class="frase">' + t + '</div>';
  }

  /* ═══ EL GRÁFICO ═══
     SVG a mano, sin librería: es una línea, una banda y una referencia. */
  function grafico(m, puntos, b) {
    if (puntos.length < 2) {
      return '<div class="vacio">Con un registro más vas a ver la línea.<br>' +
             'Un punto solo no es una tendencia.</div>';
    }

    var W = 350, H = 150, L = 28, R = 10, T = 14, B = 26;
    var lo, hi;
    if (m.min != null) { lo = m.min; hi = m.max; }
    else {
      lo = Math.min.apply(null, puntos.map(function (p) { return p.valor; }));
      hi = Math.max.apply(null, puntos.map(function (p) { return p.valor; }));
      var aire = Math.max(1, (hi - lo) * 0.2);
      lo = Math.floor(lo - aire); hi = Math.ceil(hi + aire);
    }
    if (hi === lo) hi = lo + 1;

    var t0 = puntos[0].fecha.getTime();
    var t1 = puntos[puntos.length - 1].fecha.getTime();
    var dt = (t1 - t0) || 1;

    function x(f) { return L + ((f.getTime() - t0) / dt) * (W - L - R); }
    function y(v) { return T + (1 - (v - lo) / (hi - lo)) * (H - T - B); }

    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" ' +
            'aria-label="Evolución de ' + esc(m.grupo + ' ' + m.sub) + '">';

    /* la banda del rango habitual, detrás de todo */
    if (b) {
      s += '<rect x="' + L + '" y="' + y(b.alto).toFixed(1) + '" width="' + (W - L - R) +
           '" height="' + Math.max(2, (y(b.bajo) - y(b.alto))).toFixed(1) +
           '" fill="#1f1f1f" rx="3"/>';
    }

    /* las guías horizontales y sus números */
    var marcas = m.min != null ? [m.max, m.umbral, 4, m.min] : [hi, (hi + lo) / 2, lo];
    marcas.forEach(function (v) {
      var esUmbral = m.umbral != null && v === m.umbral;
      s += '<line x1="' + L + '" y1="' + y(v).toFixed(1) + '" x2="' + (W - R) +
           '" y2="' + y(v).toFixed(1) + '" stroke="' + (esUmbral ? '#6b6b6b' : '#1c1c1c') + '"' +
           (esUmbral ? ' stroke-dasharray="3 4"' : '') + '/>';
      s += '<text x="' + (L - 8) + '" y="' + (y(v) + 3.5).toFixed(1) +
           '" text-anchor="end" font-family="Barlow Condensed" font-size="9.5" ' +
           'fill="#5e5e5e">' + (Math.round(v * 10) / 10) + '</text>';
    });

    /* la línea */
    var d = puntos.map(function (p) {
      return x(p.fecha).toFixed(1) + ',' + y(p.valor).toFixed(1);
    }).join(' ');
    s += '<polyline points="' + d + '" fill="none" stroke="#2dd4bf" stroke-width="2" ' +
         'stroke-linecap="round" stroke-linejoin="round"/>';

    /* los puntos, sólo si no son tantos que se vuelvan una mancha */
    if (puntos.length <= 14) {
      s += '<g fill="#0a0a0a" stroke="#2dd4bf" stroke-width="2">';
      puntos.forEach(function (p) {
        s += '<circle cx="' + x(p.fecha).toFixed(1) + '" cy="' + y(p.valor).toFixed(1) +
             '" r="3.5"/>';
      });
      s += '</g>';
    }

    /* tres fechas abajo: la primera, la del medio y la última */
    var cuales = [puntos[0], puntos[Math.floor(puntos.length / 2)], puntos[puntos.length - 1]];
    s += '<g font-family="Barlow Condensed" font-size="9.5" fill="#5e5e5e">';
    cuales.forEach(function (p, i) {
      var anc = i === 0 ? 'start' : (i === 2 ? 'end' : 'middle');
      s += '<text x="' + x(p.fecha).toFixed(1) + '" y="' + (H - 6) +
           '" text-anchor="' + anc + '">' + esc(dm(p.fecha)) + '</text>';
    });
    s += '</g></svg>';

    /* La clave dice QUÉ es cada punto. Con historial corto son los registros
       tal cual; con historial largo, el promedio móvil. Sin decirlo, dos
       pantallas de la misma métrica se leerían como la misma cosa. */
    /* La clave dice qué es cada punto. En la SSC, una sesión; en una métrica
       de vuelta, una vuelta. Sin eso, la línea podría leerse como un promedio
       suavizado, que es justo lo que dejó de ser. */
    var queEs = m.grupo === 'SSC' ? 'cada punto es una sesión' : 'cada punto es una vuelta';
    var clave = '<div class="clave">' +
      (b ? '<i></i>Tu rango habitual<span class="sep">·</span>' : '') +
      queEs + '</div>';

    return '<div class="caja">' + clave + s + '</div>';
  }

  /* ═══ LA DISTRIBUCIÓN ═══ */
  function distribucion(d) {
    if (!d || !d.total) return '';
    var pila = d.tramos.map(function (t) {
      var pc = (t.n / d.total) * 100;
      return pc <= 0 ? '' :
        '<i style="width:' + pc.toFixed(1) + '%;background:' + t.color + '"></i>';
    }).join('');
    var leyenda = d.tramos.map(function (t) {
      return '<div class="dr"><span class="sw" style="background:' + t.color + '"></span>' +
             esc(t.nombre) + '<b>' + t.n + '</b></div>';
    }).join('');
    return '<div class="sec"><div class="sh">Cómo se reparten</div>' +
             '<div class="dist"><div class="pila">' + pila + '</div>' +
             '<div class="dleg">' + leyenda + '</div></div></div>';
  }

  /* ═══ LA EXPLICACIÓN ═══
     La de la SSC se importa de MGL_SESIONES, que es donde vive la definición
     canónica. Si se escribiera otra vez acá, en algún momento diría algo
     distinto que la de Hoy y la del cierre. */
  function explicacion(m) {
    if (m.grupo === 'SSC') {
      var S = window.MGL_SESIONES || {};
      var txt = S.SSC_QUE_ES || '';
      if (!txt) return '';
      /* Qué comprende ESTA área, no las cuatro. Va primero porque es lo que el
         jugador necesita antes de interpretar su propio número: si no sabe
         dónde termina el approach y empieza el juego corto, está puntuando una
         cosa distinta cada vez y el número deja de compararse ni consigo mismo. */
      var area = (S.AREA_QUE_ES || {})[m.area];
      return '<div class="sec"><div class="exp">' +
               '<h3>¿Qué es la SSC?</h3>' +
               (area ? '<p><b>' + esc(m.sub) + '</b>: ' + area + '</p>' : '') +
               txt + '</div></div>';
    }
    return '<div class="sec"><div class="exp">' +
             '<h3>¿De dónde sale?</h3>' +
             '<p>De las vueltas que anotaste. Cada vuelta terminada aporta un ' +
             'punto; las sesiones de entrenamiento no entran acá.</p></div></div>';
  }

  /* ═══ QUÉ HACER AL RESPECTO ═══

     2026-12-04 · Antes era un solo bloque, "Para mejorar esto", con tres
     drills de rendimiento. Dos problemas.

     Uno: mezclaba dos cosas que en el producto están separadas a propósito.
     Lo técnico — cómo se hace el golpe — vive en la Biblioteca. Lo de
     rendimiento — cómo te sale bajo presión, con puntaje — vive en MyLab. Un
     título para las dos no decía a dónde iba cada cosa.

     Dos: los tres drills eran el mismo con otra distancia. Eso lo resuelve
     drillsVariados() en mgl-sesiones.js.

     Los nombres dicen lo que el jugador va a hacer, no la categoría interna:
     primero entender el golpe, después medirlo. */
  var SECCION_BIBLIO = {
    driving:  's3-dr', approach: 's3-ap', corto: 's3-sg', putt: 's3-pt'
  };

  async function queHacer(m) {
    if (m.grupo !== 'SSC') return '';
    var S = window.MGL_SESIONES;
    var h = '';

    /* 1 · La técnica. Los videos de la Biblioteca están escritos a mano en
       library.html y no hay tabla que consultar, así que no se listan uno por
       uno: se abre la sección del área. Prometer tres títulos que no podemos
       elegir sería peor que una puerta honesta. */
    var anc = SECCION_BIBLIO[m.area] || 's3';
    h += '<div class="sec"><div class="sh">C\u00f3mo se hace</div>' +
           '<div class="dl"><a class="dc" href="/es/library.html#' + anc + '">' +
             '<span class="th">\u25B6</span>' +
             '<span><span class="n">Los videos de ' + esc(m.sub.toLowerCase()) + '</span>' +
             '<span class="k">Biblioteca \u00b7 t\u00e9cnica</span></span>' +
             '<span class="cv">\u203A</span></a></div></div>';

    /* 2 · El rendimiento. */
    if (!S || !S.drillsDeAreas) return h;
    var lista = [];
    try { lista = await S.drillsDeAreas([m.area]); } catch (e) { return h; }
    if (!lista.length) return h;

    var tres = (S.drillsVariados ? S.drillsVariados(lista, 3) : lista.slice(0, 3))
      .map(function (d) {
        return '<a class="dc" href="/es/training.html">' +
                 '<span class="th">\u25B6</span>' +
                 '<span><span class="n">' + esc(d.nombre) + '</span>' +
                 '<span class="k">' + esc(d.tipologia || 'Drill') + '</span></span>' +
                 '<span class="cv">\u203A</span></a>';
      }).join('');

    h += '<div class="sec"><div class="sh">Ponlo a prueba</div>' +
           '<div class="dl">' + tres + '</div>' +
           '<div class="aviso">MyLab \u00b7 drills con puntaje</div></div>';
    return h;
  }

  /* ═══ EL AVISO ═══ */
  function aviso(r) {
    var t = r.n + (r.n === 1 ? ' registro' : ' registros') + ' en el período';
    if (!r.comparable && r.valor != null) {
      t += ' · bajo ' + r.min_comparar + ' a cada lado no mostramos comparación';
    }
    return '<div class="aviso">' + esc(t) + '</div>';
  }

  /* ═══ PINTAR ═══ */
  async function pintar() {
    var raiz = $('app'); if (!raiz) return;
    var m = M.metricaPorId(ESTADO.metrica) || M.METRICAS[0];
    var c = corte();

    var r = M.resumen(DATOS, m, ESTADO.periodo, c);
    var puntos = M.serie(DATOS, m, ESTADO.periodo, c);
    var b = M.banda(DATOS, m, ESTADO.periodo, c);

    var cuerpo;
    if (r.valor == null && !puntos.length) {
      cuerpo = '<div class="vacio">Todavía no hay registros de ' +
               esc(m.grupo + ' · ' + m.sub) + ' en este período.<br>' +
               (m.grupo === 'SSC'
                 ? 'Se anota al terminar un entrenamiento o una vuelta.'
                 : 'Se anota al terminar una vuelta.') + '</div>';
    } else {
      cuerpo = frase(m, r) + grafico(m, puntos, b) + aviso(r) +
               distribucion(M.distribucion(DATOS, m, ESTADO.periodo, c)) +
               explicacion(m);
    }

    raiz.innerHTML =
      '<a class="volver" href="/es/dashboard.html">‹ Hoy</a>' +
      selector() + cabecera(m, r) + cuerpo +
      '<div id="mMejorar"></div>';

    cablear();

    /* El contenido para mejorar llega después: pide drills por red y no
       tiene por qué hacer esperar al resto de la pantalla. */
    var extra = await queHacer(m);
    var caja = $('mMejorar');
    if (caja) caja.innerHTML = extra;
  }

  function cablear() {
    var sel = $('mSel');
    if (sel) sel.onchange = function () {
      ESTADO.metrica = this.value;
      ESTADO.atras = 0;
      guardarURL();
      pintar();
    };

    var per = $('mPer');
    if (per) per.onclick = function (e) {
      var b = e.target.closest('button[data-p]'); if (!b) return;
      ESTADO.periodo = b.getAttribute('data-p');
      ESTADO.atras = 0;
      guardarURL();
      pintar();
    };

    var a = $('mAtras');
    if (a) a.onclick = function () { ESTADO.atras++; pintar(); };
    var d = $('mAdelante');
    if (d) d.onclick = function () {
      if (ESTADO.atras > 0) { ESTADO.atras--; pintar(); }
    };
  }

  /* La métrica vive en la URL para que desde Hoy se pueda abrir directo el
     área que se tocó, y para que el jugador pueda guardar la dirección. */
  function leerURL() {
    var q = new URLSearchParams(location.search);
    var m = q.get('m');
    if (m && M.metricaPorId(m)) ESTADO.metrica = m;
    var p = q.get('p');
    if (p && M.periodoPorId(p).id === p) ESTADO.periodo = p;
  }
  function guardarURL() {
    try {
      history.replaceState(null, '',
        location.pathname + '?m=' + ESTADO.metrica + '&p=' + ESTADO.periodo);
    } catch (e) {}
  }

  async function arrancar() {
    M = window.MGL_METRICA;
    if (!M) return;
    leerURL();
    DATOS = await M.cargar();
    var cargando = $('cargando');
    if (cargando) cargando.classList.add('off');
    if (!DATOS) {
      var raiz = $('app');
      if (raiz) raiz.innerHTML =
        '<a class="volver" href="/es/dashboard.html">‹ Hoy</a>' +
        '<div class="vacio">No se pudieron cargar tus datos.<br>' + esc(M.error() || '') + '</div>';
      return;
    }
    await pintar();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', arrancar);
  } else { arrancar(); }

  window.MGL_METRICA_UI = {
    VERSION: VERSION,
    _pintar: pintar,
    _estado: function () { return ESTADO; }
  };
})();
