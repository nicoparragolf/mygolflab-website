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
  var ESTADO = { metrica: 'ssc_driving', periodo: 'mes', atras: 0,
                 /* la fecha del test abierto, o null para ver el promedio */
                 test: null };

  function $(id) { return document.getElementById(id); }
  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  var MES = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
  function dm(d) { return d.getDate() + ' ' + MES[d.getMonth()]; }
  function dmy(d) { return dm(d) + ' ' + String(d.getFullYear()).slice(2); }

  /* El rango, escrito para que se entienda de un vistazo. Con el filtro de año
     las dos puntas caen en el mismo día y mes — "4 dic – 4 dic" — y había que
     adivinar que una es del año pasado: cuando los años difieren se escriben
     los dos. Dentro del mismo año basta con el de la derecha. */
  function rango(a, b) {
    return a.getFullYear() === b.getFullYear()
      ? dm(a) + ' – ' + dmy(b)
      : dmy(a) + ' – ' + dmy(b);
  }

  /* El corte del período, corrido hacia atrás por los botones ‹ ›. */
  /* 2026-12-05 · El corrimiento hacia atrás lo hace conjunto() en
     mgl-metrica.js, que es quien sabe si el período cuenta días o tests. Acá
     el corte es siempre ahora. */
  function corte() { return Date.now(); }

  /* La clave de un punto es su DÍA, no su instante. El punto del gráfico ya
     es un día — si hiciste dos tests, es su promedio — así que identificarlo
     por el instante exacto de uno de los dos no habría calzado nunca. */
  function claveDia(d) {
    var f = (d instanceof Date) ? d : new Date(d);
    return f.getFullYear() + '-' + (f.getMonth() + 1) + '-' + f.getDate();
  }

  /* El test que el jugador tocó en el gráfico, si tocó alguno y sigue dentro
     del período que está mirando. Si ese día hizo dos, se abre el último: es
     el que cuenta como "cómo terminé ese día". */
  function testElegido(r) {
    if (!ESTADO.test) return null;
    var hay = (r.tests || []).filter(function (t) {
      return t && claveDia(t.fecha) === String(ESTADO.test);
    });
    return hay.length ? hay[hay.length - 1] : null;
  }

  /* Cuántos tests hubo ese mismo día, para poder decirlo. */
  function cuantosEseDia(r, uno) {
    if (!uno) return 0;
    return (r.tests || []).filter(function (t) {
      return t && claveDia(t.fecha) === claveDia(uno.fecha);
    }).length;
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
  function cabecera(m, r, uno) {
    /* Con un test abierto, TODO el encabezado es de ese test: el número, el
       rótulo y la fecha. Dejar el promedio arriba mientras las barras de abajo
       son de un test es justo la mezcla que esta pantalla vino a eliminar. */
    if (uno) {
      return '<div class="avg">' +
               '<div><div class="k">Ese test</div>' +
                 '<div class="v"><b>' + uno.total + '</b>' +
                 '<em>/ ' + (uno.maximo || 144) + '</em></div>' +
               '</div>' +
             '</div>' +
             '<div class="rango">' + esc(dmy(new Date(uno.fecha))) + '</div>';
    }

    var per = M.periodosDe(m).map(function (p) {
      return '<button type="button" data-p="' + p.id + '"' +
             (p.id === ESTADO.periodo ? ' class="on"' : '') + '>' + esc(p.nombre) + '</button>';
    }).join('');

    /* El chip sólo aparece cuando hay con qué comparar. Un "sin cambios" con
       tres registros a cada lado diría algo que no sabemos. */
    var chip = '';
    if (r.comparable) {
      var signo = r.delta > 0 ? '▲ ' : (r.delta < 0 ? '▼ ' : '— ');
      var clase = r.delta === 0 ? '' : (r.mejora ? ' sube' : ' baja');
      /* El rótulo dice contra qué se compara, siempre. En el Lab Test la
         comparación es tu último test contra el promedio que está al lado,
         igual que la flecha de Hoy compara tus últimos 3 registros con tu
         promedio del mes. */
      chip = '<div class="chip' + clase + '">' + signo +
             (r.es_promedio_tests ? String(Math.abs(r.delta))
                                  : Math.abs(r.delta).toFixed(1)) +
             (r.es_promedio_tests ? ' tu último'
              : (r.por_registros ? ' tus últimos 3' : ' vs. período anterior')) +
             '</div>';
    } else if (r.valor != null) {
      chip = '<div class="chip">Sin comparación todavía</div>';
    }

    return '<div class="avg">' +
             '<div><div class="k">Promedio</div>' +
               '<div class="v"><b>' +
                 (r.valor == null ? '—' : r.valor.toFixed(1)) + '</b>' +
               (r.valor == null ? '' : '<em>' + esc(m.unidad) + '</em>') + '</div>' +
               chip +
             '</div>' +
             '<div class="per" id="mPer">' + per + '</div>' +
           '</div>' +
           '<div class="rango">' +
             '<button type="button" id="mAtras" aria-label="Período anterior">‹</button>' +
             esc(rango(r.desde, r.hasta)) +
             '<button type="button" id="mAdelante" aria-label="Período siguiente"' +
               (ESTADO.atras === 0 ? ' disabled' : '') + '>›</button>' +
           '</div>';
  }

  /* ═══ LA FRASE ═══
     Lo que el jugador le contaría a alguien. Si el gráfico se entiende sin
     leer esta línea, la línea sobra; pero con dos números y una dirección
     casi nadie lee bien un gráfico de un vistazo. */
  function frase(m, r, uno) {
    if (r.valor == null) return '';
    var t = '';
    var nombre = m.grupo === 'SSC'
      ? 'Tu control en ' + m.sub.toLowerCase()
      : 'Tu ' + m.sub.toLowerCase();

    var cl = r.mejora ? '' : ' class="baja"';
    if (r.es_promedio_tests && uno) {
      /* Un test abierto: todo lo que se dice es de él. */
      t = 'Tu test del <b>' + esc(dmy(new Date(uno.fecha))) + '</b> dio ' +
          '<b>' + uno.total + '</b> de ' + (uno.maximo || 144) + '.';
      var cuantos = cuantosEseDia(r, uno);
      if (cuantos > 1) {
        t += ' Ese día hiciste ' + cuantos + ', y este es el último; el punto ' +
             'del gráfico es el promedio de los dos.';
      }
    } else if (r.es_promedio_tests) {
      t = r.n === 1
        ? 'Tu único Lab Test dio <b>' + r.valor + '</b> de 144.'
        : 'Promedias <b>' + r.valor + '</b> de 144 en tus ' + r.n + ' tests.';
      if (r.comparable) {
        t += r.delta === 0 ? ' Tu último dio justo eso.'
           : (r.delta > 0
              ? ' Tu último dio ' + r.ultimo + ', ' + Math.abs(r.delta) +
                ' sobre tu promedio.'
              : ' Tu último dio ' + r.ultimo + ', ' + Math.abs(r.delta) +
                ' bajo tu promedio.');
      }
      /* El personal best vivía en la barra "Dónde estás", que se fue. Acá
         ocupa una línea y no un recuadro entero. */
      if (r.mejor != null && r.mejor_fecha) {
        t += ' Tu mejor marca es <b class="oro">' + r.mejor + '</b>, del ' +
             esc(dm(new Date(r.mejor_fecha))) + '.';
      }
    } else if (r.comparable && r.por_registros) {
      /* Sin período anterior, la comparación es la misma que hace la flecha de
         Hoy: tus últimos 3 registros contra los 3 previos. Decir "del período
         anterior" sería mentir sobre contra qué se está midiendo. */
      var dir = r.delta === 0 ? 'tus últimos 3 vienen justo en ese promedio'
              : (r.delta > 0 ? 'tus últimos 3 van ' + Math.abs(r.delta).toFixed(1) +
                               ' sobre ese promedio'
                             : 'tus últimos 3 van ' + Math.abs(r.delta).toFixed(1) +
                               ' bajo ese promedio');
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
  function grafico(m, puntos, b, r) {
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

    /* Sólo el Lab Test se puede abrir punto por punto: un test es una cosa
       concreta que se miró ese día. Un registro de SSC no tiene detalle que
       abrir. */
    var tocable = m.fuente === 'labtest';
    var elegido = tocable && ESTADO.test;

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
        var sel = elegido && claveDia(p.fecha) === String(elegido);
        s += '<circle cx="' + x(p.fecha).toFixed(1) + '" cy="' + y(p.valor).toFixed(1) +
             '" r="' + (sel ? '6' : '3.5') + '"' + (sel ? ' fill="#2dd4bf"' : '') + '/>';
      });
      s += '</g>';
    }

    /* La estrella del personal best, sobre su propio punto. Antes vivía en la
       barra "Dónde estás"; acá además dice CUÁNDO lo hiciste, que la barra no
       podía decir. */
    if (r && r.mejor != null && r.mejor_fecha) {
      puntos.forEach(function (p) {
        if (Math.abs(p.valor - r.mejor) > 0.05) return;
        var mx = x(p.fecha), my = y(p.valor) - 11;
        s += '<path d="M' + mx.toFixed(1) + ' ' + (my - 5).toFixed(1) +
             ' l2.6 5.3 5.9.5-4.5 3.9 1.4 5.8-5.4-3.1-5.4 3.1 1.4-5.8-4.5-3.9 5.9-.5z" ' +
             'fill="#D4C5A9"/>';
      });
    }

    /* Zonas de toque invisibles. Un punto de 3.5 píxeles no se puede tocar
       con el dedo: el área sensible tiene que ser de unos 20. */
    if (tocable) {
      s += '<g fill="transparent" style="cursor:pointer">';
      puntos.forEach(function (p) {
        s += '<circle class="mpunto" data-f="' + esc(claveDia(p.fecha)) + '" cx="' +
             x(p.fecha).toFixed(1) + '" cy="' + y(p.valor).toFixed(1) + '" r="13"/>';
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
    var queEs = m.grupo === 'SSC' ? 'cada punto es un día'
              : (m.fuente === 'labtest' ? 'cada punto es un test' : 'cada punto es una vuelta');
    var clave = '<div class="clave">' +
      (b ? '<i></i>Tu rango habitual<span class="sep">·</span>' : '') +
      queEs + '</div>';

    return '<div class="caja">' + clave + s + '</div>';
  }

  /* ═══ EL LAB TEST ═══
     Dos bloques que sólo tienen sentido acá: dónde cae tu puntaje, y cómo se
     reparte entre las 8 distancias. */

  /* 2026-12-05 · Acá vivía barraLab(), la barra "Dónde estás" con tu punto,
     tu personal best y el promedio de tu banda de hándicap. Se fue: ese
     promedio por banda no existe todavía, así que la barra mostraba un
     punto, una estrella y una nota diciendo que faltaba el dato.

     El personal best no se perdió: pasó a la frase de arriba y a una
     estrella dorada sobre su propio punto en el gráfico, que es donde el
     mockup lo prometía y nunca se había construido. */

  /* El desglose por distancia. Lo más útil del test: es lo que dice qué
     entrenar. La mejor y la peor se marcan con el color de su propia barra,
     no con dos recuadros de texto aparte.

     Recibe la lista de tests que hay que promediar, y `uno` cuando el jugador
     abrió un test concreto. El encabezado dice siempre de dónde salen los
     números: sin eso, nadie sabe si está viendo un test o un promedio. */
  function bloquesLab(tests, uno) {
    var lista = (tests || []).filter(Boolean);
    if (!lista.length) return '';

    var bloques = M.bloquesPromedio(lista);
    if (!bloques || !bloques.length) return '';

    var circuitos = Number(lista[0].circuitos) || 2;
    var porBloque = circuitos * 3 * 3;   // bolas x 3 puntos

    var vals = bloques.map(function (b) { return Number(b.puntos) || 0; });
    var alto = Math.max.apply(null, vals), bajo = Math.min.apply(null, vals);
    /* Si todas empatan no hay mejor ni peor que marcar: pintar una al azar
       sería inventar una diferencia. */
    var marcar = alto !== bajo;
    var yaMejor = false, yaPeor = false;

    var filas = bloques.map(function (b) {
      var v = Number(b.puntos) || 0;
      var cls = '';
      if (marcar && v === alto && !yaMejor) { cls = ' mejor'; yaMejor = true; }
      else if (marcar && v === bajo && !yaPeor) { cls = ' peor'; yaPeor = true; }
      /* Un promedio lleva decimal; el puntaje de un test es entero. */
      var txt = uno ? String(Math.round(v)) : (Math.round(v * 10) / 10).toFixed(1);
      return '<div class="tr' + cls + '">' +
               '<div class="d">' + esc(b.d) + (b.d === 'Drive' ? '' : ' y') + '</div>' +
               '<div class="barra"><i style="width:' +
                 ((v / porBloque) * 100).toFixed(0) + '%"></i></div>' +
               '<div class="n">' + txt + '</div>' +
             '</div>';
    }).join('');

    var deDonde = uno ? 'tu test del ' + dm(new Date(uno.fecha))
                : (lista.length === 1 ? 'tu \u00fanico test'
                   : 'promedio de tus ' + lista.length + ' tests');

    /* Las condiciones son de UN test. Con el promedio no se muestran: el
       lugar y el viento de uno no describen a los tres. */
    var cond = [];
    if (uno) {
      if (uno.lugar) cond.push(esc(uno.lugar));
      if (uno.temperatura != null) cond.push(uno.temperatura + ' \u00b0C');
      if (uno.viento_kmh != null) {
        cond.push(uno.viento_kmh + ' km/h' + (uno.viento_dir ? ' ' + esc(uno.viento_dir) : ''));
      }
    }

    return '<div class="sec">' +
             '<div class="sh">Por distancia <em>' + esc(deDonde) + '</em></div>' +
             '<div class="tabla">' + filas + '</div>' +
             (cond.length ? '<div class="aviso">' + cond.join(' \u00b7 ') + '</div>'
                          : '<div class="aviso">' + porBloque +
                            ' puntos como m\u00e1ximo en cada distancia</div>') +
           '</div>';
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
    if (m.fuente === 'labtest') {
      return '<div class="sec"><div class="exp">' +
               '<h3>\u00bfQu\u00e9 es el Lab Test?</h3>' +
               '<p><b>Driving y approach.</b></p>' +
               '<p>8 distancias, <b>3 bolas cada una, dos vueltas</b>: 48 bolas. ' +
               'Zona A vale 3 puntos, zona B vale 1, fuera 0. El m\u00e1ximo es 144.</p>' +
               /* 2026-12-05 \u00b7 Se fue el p\u00e1rrafo del "se completa o no cuenta".
                  Esa regla la hace cumplir la hoja de captura, que no deja
                  guardar a medias y lo explica en ese momento. Anunciarla por
                  adelantado era contar la regla antes de que estorbara. */
             '</div></div>';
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
    if (r.es_promedio_tests) return '';   // la frase ya dice cuántos tests hubo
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

    var r = M.resumen(DATOS, m, ESTADO.periodo, c, ESTADO.atras);
    var puntos = M.serie(DATOS, m, ESTADO.periodo, c, ESTADO.atras);
    var b = M.banda(DATOS, m, ESTADO.periodo, c, ESTADO.atras);

    var donde = { SSC: 'Se anota al terminar un entrenamiento o una vuelta.',
                  Vuelta: 'Se anota al terminar una vuelta.',
                  'Lab Test': 'Son 48 bolas y una hora. Se hace entero o no cuenta.' };

    var cuerpo;
    if (r.valor == null && !puntos.length) {
      /* 2026-12-05 · La explicación también va en el vacío, y sobre todo
         acá. Antes sólo se dibujaba cuando había datos, así que quien
         entraba por primera vez — que es justo el que no sabe qué es esto —
         veía una pantalla diciéndole que no tenía registros de algo que
         nunca le explicaron. */
      cuerpo = '<div class="vacio">Todav\u00eda no hay registros de ' +
               esc(m.grupo + ' \u00b7 ' + m.sub) + ' en este per\u00edodo.<br>' +
               (donde[m.grupo] || '') + '</div>' +
               explicacion(m);
    } else if (m.fuente === 'labtest') {
      /* El Lab Test no tiene "c\u00f3mo se reparten": su desglose es por
         distancia, que dice mucho m\u00e1s que un histograma de puntajes.

         Dos modos, y el mismo armaz\u00f3n en los dos: el promedio del conjunto, o
         UN test cuando el jugador toca su punto en el gr\u00e1fico. En el segundo
         todo lo de la pantalla es de ese test \u2014 n\u00famero, barras, condiciones \u2014
         para que nunca convivan dos cifras de cosas distintas. */
      var uno = testElegido(r);
      cuerpo = (uno ? '<button type="button" class="volver-prom" id="mTodos">' +
                      '\u2190 Ver el promedio</button>' : '') +
               frase(m, r, uno) + grafico(m, puntos, b, r) + aviso(r) +
               bloquesLab(uno ? [uno] : (r.tests || []), uno) +
               explicacion(m);
    } else {
      cuerpo = frase(m, r) + grafico(m, puntos, b) + aviso(r) +
               distribucion(M.distribucion(DATOS, m, ESTADO.periodo, c, ESTADO.atras)) +
               explicacion(m);
    }

    raiz.innerHTML =
      '<a class="volver" href="/es/dashboard.html">‹ Hoy</a>' +
      selector() + cabecera(m, r, m.fuente === 'labtest' ? testElegido(r) : null) + cuerpo +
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
      ESTADO.periodo = periodoPorDefecto(ESTADO.metrica);
      ESTADO.atras = 0;
      ESTADO.test = null;
      guardarURL();
      pintar();
    };

    var per = $('mPer');
    if (per) per.onclick = function (e) {
      var b = e.target.closest('button[data-p]'); if (!b) return;
      ESTADO.periodo = b.getAttribute('data-p');
      ESTADO.atras = 0;
      ESTADO.test = null;
      guardarURL();
      pintar();
    };

    /* 2026-12-05 · Tocar un punto abre ESE test: la pantalla entera cambia,
       no sólo las barras. Si cambiaran sólo las barras, arriba quedaría el
       promedio y abajo un test, que es la incoherencia que vinimos a sacar. */
    var raiz = $('app');
    if (raiz) raiz.addEventListener('click', function (e) {
      var pt = e.target.closest('.mpunto');
      if (pt) {
        var f = pt.getAttribute('data-f');
        /* Tocar el que ya está abierto lo cierra: la misma tecla para ir y
           volver, sin tener que buscar el chip. */
        ESTADO.test = (String(ESTADO.test) === String(f)) ? null : f;
        pintar();
        return;
      }
      if (e.target.closest('#mTodos')) { ESTADO.test = null; pintar(); }
    });

    var a = $('mAtras');
    if (a) a.onclick = function () { ESTADO.atras++; ESTADO.test = null; pintar(); };
    var d = $('mAdelante');
    if (d) d.onclick = function () {
      if (ESTADO.atras > 0) { ESTADO.atras--; ESTADO.test = null; pintar(); }
    };
  }

  /* La métrica vive en la URL para que desde Hoy se pueda abrir directo el
     área que se tocó, y para que el jugador pueda guardar la dirección. */
  /* Qué período abre cada métrica. La SSC se anota varias veces por semana y
     el mes es la vista natural; un Lab Test se hace una vez al mes, así que en
     la vista de mes lo normal es no ver ninguno. */
  function periodoPorDefecto(id) {
    var m = M.metricaPorId(id);
    return M.periodoPorId(null, m).id;
  }

  function leerURL() {
    var q = new URLSearchParams(location.search);
    var m = q.get('m');
    if (m && M.metricaPorId(m)) ESTADO.metrica = m;
    ESTADO.periodo = periodoPorDefecto(ESTADO.metrica);
    var p = q.get('p');
    if (p && M.periodoPorId(p, M.metricaPorId(ESTADO.metrica)).id === p) ESTADO.periodo = p;
    /* ?t=<fecha> abre ese test de entrada: es cómo aterriza el jugador después
       de anotar uno. */
    var t = q.get('t');
    if (t) ESTADO.test = t;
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
