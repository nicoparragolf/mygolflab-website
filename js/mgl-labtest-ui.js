/* mgl-labtest-ui.js · v1.0 · 2026-12-05
   ─────────────────────────────────────────────────────────────────────────
   La hoja para anotar un Lab Test.

   Cómo se anota, y por qué así:
     No se anota bola por bola. Son 48 bolas, y 48 toques después de una hora
     de pegar es la forma más segura de que nadie lo haga dos veces. Se anotan
     DOS NÚMEROS POR DISTANCIA — cuántas quedaron en zona A y cuántas en B —
     que son 16 toques para las 48 bolas, y es además como el jugador las
     cuenta en la cancha: mira el grupo y cuenta.

     Las que no quedaron en ninguna zona no se preguntan: valen cero y se
     deducen solas. Preguntarlas sería pedir un dato que ya tenemos.

   La hoja usa el mismo armazón que las demás (MGL_SESION_UI._hoja): mismo
   fondo, mismo Escape, mismo aviso de error.
   ───────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var VERSION = '1.0';
  var AL_GUARDAR = null;

  var VIENTOS = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];

  function H() { return (window.MGL_SESION_UI || {})._hoja; }
  function L() { return window.MGL_LABTEST; }

  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function cssUnaVez() {
    if (document.getElementById('mglLabCss')) return;
    var e = document.createElement('style');
    e.id = 'mglLabCss';
    e.textContent = [
      '.mlb-tabla{margin-top:10px;border:1px solid #242424;border-radius:11px;overflow:hidden}',
      '.mlb-th,.mlb-tr{display:grid;grid-template-columns:1fr 54px 54px 34px;',
      '  align-items:center;gap:8px;padding:8px 11px}',
      '.mlb-th{background:#161616;border-bottom:1px solid #242424;',
      '  font-family:"Barlow Condensed",sans-serif;font-weight:700;font-size:9px;',
      '  letter-spacing:.11em;text-transform:uppercase;color:#5e5e5e;text-align:center}',
      '.mlb-th span:first-child{text-align:left}',
      '.mlb-tr{border-bottom:1px solid rgba(255,255,255,.04)}',
      '.mlb-tr:last-child{border-bottom:none}',
      '.mlb-d{font-family:"Barlow Condensed",sans-serif;font-weight:700;font-size:13px;color:#fff}',
      '.mlb-d i{display:block;font-style:normal;font-size:9.5px;letter-spacing:.07em;',
      '  text-transform:uppercase;color:#5e5e5e;font-weight:600;margin-top:1px}',
      '.mlb-n{width:100%;box-sizing:border-box;background:#0f0f0f;border:1px solid #2e2e2e;',
      '  border-radius:8px;padding:8px 4px;min-height:38px;text-align:center;color:#fff;',
      '  font-family:"Bebas Neue",sans-serif;font-size:18px;letter-spacing:.5px}',
      '.mlb-n:focus{outline:none;border-color:#2dd4bf}',
      '.mlb-n.mal{border-color:#C85A4A}',
      '.mlb-n::-webkit-outer-spin-button,.mlb-n::-webkit-inner-spin-button{',
      '  -webkit-appearance:none;margin:0}',
      '.mlb-n{-moz-appearance:textfield}',
      '.mlb-p{font-family:"Bebas Neue",sans-serif;font-size:16px;text-align:right;color:#5e5e5e}',
      '.mlb-p.hay{color:#2dd4bf}',
      /* el total, pegado abajo para que se vea mientras se escribe */
      '.mlb-total{position:sticky;bottom:0;margin-top:12px;padding:11px 13px;',
      '  background:#161616;border:1px solid #2e2e2e;border-radius:11px;',
      '  display:flex;align-items:baseline;gap:8px}',
      '.mlb-total b{font-family:"Bebas Neue",sans-serif;font-size:27px;color:#2dd4bf;line-height:1}',
      '.mlb-total em{font-style:normal;font-size:12px;color:#5e5e5e}',
      '.mlb-total .q{margin-left:auto;font-size:11px;color:#5e5e5e}',
      '.mlb-cond{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}',
      '.mlb-cond .ancho{grid-column:1/-1}',
      '.mlb-sel{width:100%;box-sizing:border-box;background:#141414;border:1px solid #2e2e2e;',
      '  border-radius:10px;padding:11px 13px;min-height:44px;color:#fff;',
      '  font-family:"Barlow",sans-serif;font-size:15px;appearance:none;-webkit-appearance:none}',
      '.mlb-sel:focus{outline:none;border-color:#2dd4bf}'
    ].join('');
    document.head.appendChild(e);
  }

  /* ═══ LA HOJA ═══ */
  function abrir(opts) {
    opts = opts || {};
    var h = H(), M = L();
    if (!h || !M) return;
    cssUnaVez();

    var circuitos = opts.circuitos || 2;
    var dists = M.distancias();
    var tope = M.bolasPorBloque(circuitos);
    var maximo = M.maximoDe(circuitos);

    var hoy = new Date();
    var fin = new Date(Math.round(hoy.getTime() / 300000) * 300000);
    var ini = new Date(fin.getTime() - 3600000);

    var filas = dists.map(function (d, i) {
      return '<div class="mlb-tr">' +
               '<div class="mlb-d">' + esc(d.d) + (d.d === 'Drive' ? '' : ' y') +
                 '<i>zona ' + d.zona_a + ' / ' + d.zona_b + ' pasos' +
                 (d.solo_lateral ? ' · lateral' : '') + '</i></div>' +
               '<input type="number" inputmode="numeric" class="mlb-n" data-z="a" ' +
                 'data-i="' + i + '" min="0" max="' + tope + '" placeholder="0" ' +
                 'aria-label="Bolas en zona A a ' + esc(d.d) + '">' +
               '<input type="number" inputmode="numeric" class="mlb-n" data-z="b" ' +
                 'data-i="' + i + '" min="0" max="' + tope + '" placeholder="0" ' +
                 'aria-label="Bolas en zona B a ' + esc(d.d) + '">' +
               '<div class="mlb-p" data-p="' + i + '">0</div>' +
             '</div>';
    }).join('');

    var vientos = VIENTOS.map(function (v) {
      return '<option value="' + v + '">' + v + '</option>';
    }).join('');

    var html =
      '<h3>Lab Test</h3>' +
      '<div class="sub">' + dists.length + ' distancias, ' +
        (circuitos === 2 ? '3 bolas cada una y dos vueltas: 48 bolas'
                         : '3 bolas cada una: 24 bolas') +
        '. Zona A vale ' + M.PUNTOS_A + ' puntos, zona B vale ' + M.PUNTOS_B +
        ', fuera 0.</div>' +

      '<div class="et">¿Qué día?</div>' +
      '<input type="date" class="mgs-campo" id="mlbFecha" value="' + h.fecha(hoy) +
        '" max="' + h.fecha(hoy) + '" aria-label="Día">' +

      '<div class="et">¿A qué hora?</div>' +
      '<div class="mgs-horas">' +
        '<label>Empezó<input type="text" inputmode="numeric" class="mgs-hora" ' +
          'id="mgsIni" autocomplete="off" maxlength="5" value="' + h.hhmm(ini) + '"></label>' +
        '<label>Terminó<input type="text" inputmode="numeric" class="mgs-hora" ' +
          'id="mgsFin" autocomplete="off" maxlength="5" value="' + h.hhmm(fin) + '"></label>' +
        '<span class="mgs-dur" id="mgsDur2"></span>' +
      '</div>' +

      '<div class="et">Cuántas quedaron en cada zona<i>de ' + tope + ' por distancia</i></div>' +
      '<div class="mlb-tabla">' +
        '<div class="mlb-th"><span>Distancia</span><span>Zona A</span>' +
          '<span>Zona B</span><span></span></div>' +
        filas +
      '</div>' +

      '<div class="mlb-total">' +
        '<b id="mlbTotal">0</b><em>/ ' + maximo + '</em>' +
        '<span class="q" id="mlbQuedan">faltan ' + dists.length + ' distancias</span>' +
      '</div>' +

      '<div class="et">¿Cómo estaba?<i>opcional</i></div>' +
      '<div class="mlb-cond">' +
        '<input type="text" class="mgs-campo ancho" id="mlbLugar" ' +
          'placeholder="Dónde lo hiciste" aria-label="Lugar">' +
        '<input type="number" inputmode="numeric" class="mgs-campo" id="mlbTemp" ' +
          'placeholder="°C" aria-label="Temperatura">' +
        '<input type="number" inputmode="numeric" class="mgs-campo" id="mlbKmh" ' +
          'placeholder="km/h" aria-label="Viento en km por hora">' +
        '<select class="mlb-sel ancho" id="mlbDir" aria-label="Dirección del viento">' +
          '<option value="">Dirección del viento</option>' + vientos +
        '</select>' +
      '</div>' +

      '<button class="mgs-ok" id="mlbOk">Guardar el test</button>' +
      '<button class="mgs-sec" id="mlbNo">Cancelar</button>' +
      '<div class="mgs-mal"></div>';

    h.abrir(html, function (raiz) {
      var leerDur = h.horas(raiz);

      function leerBloques() {
        return dists.map(function (d, i) {
          var ca = raiz.querySelector('.mlb-n[data-z="a"][data-i="' + i + '"]');
          var cb = raiz.querySelector('.mlb-n[data-z="b"][data-i="' + i + '"]');
          return { d: d.d, a: Number(ca.value) || 0, b: Number(cb.value) || 0 };
        });
      }

      function pintar() {
        var bl = leerBloques();
        var sinTocar = 0;
        bl.forEach(function (x, i) {
          var p = M.puntosDeBloque(x.a, x.b);
          var cel = raiz.querySelector('.mlb-p[data-p="' + i + '"]');
          if (cel) {
            cel.textContent = p;
            cel.classList.toggle('hay', p > 0);
          }
          /* El borde rojo aparece en el acto, no al guardar: si te das cuenta
             de que pusiste 5 y 4 cuando tiraste 6, es ahora cuando te
             acuerdas de cuántas fueron. */
          var pasado = (x.a + x.b) > tope;
          ['a', 'b'].forEach(function (z) {
            var c = raiz.querySelector('.mlb-n[data-z="' + z + '"][data-i="' + i + '"]');
            if (c) c.classList.toggle('mal', pasado);
          });
          if (!raiz.querySelector('.mlb-n[data-z="a"][data-i="' + i + '"]').value &&
              !raiz.querySelector('.mlb-n[data-z="b"][data-i="' + i + '"]').value) sinTocar++;
        });

        raiz.querySelector('#mlbTotal').textContent = M.totalDe(bl);
        var q = raiz.querySelector('#mlbQuedan');
        q.textContent = sinTocar === 0 ? 'las ' + dists.length + ' anotadas'
          : 'faltan ' + sinTocar + (sinTocar === 1 ? ' distancia' : ' distancias');
      }

      raiz.querySelectorAll('.mlb-n').forEach(function (c) {
        c.addEventListener('input', pintar);
      });
      pintar();

      raiz.querySelector('#mlbNo').onclick = h.cerrar;
      raiz.querySelector('#mlbOk').onclick = async function () {
        var cFecha = raiz.querySelector('#mlbFecha');
        if (!cFecha.value) { h.mal(raiz, 'Falta el día.'); return; }

        var m = leerDur();
        if (m !== null && m <= 0) {
          h.mal(raiz, 'La hora de término tiene que ser posterior a la de inicio.');
          return;
        }

        var bl = leerBloques();
        var malos = M.revisar(bl, circuitos);
        if (malos.length) {
          h.mal(raiz, 'En ' + malos.join(', ') + ' hay más bolas en zona que bolas tiradas.');
          return;
        }

        /* "Se completa o no cuenta": un test a medias no es comparable con uno
           entero, y permitirlo abriría la puerta a abandonar justo cuando va
           mal. Un cero sí es un resultado; no haber tirado, no. */
        var vacias = bl.filter(function (x, i) {
          var ca = raiz.querySelector('.mlb-n[data-z="a"][data-i="' + i + '"]');
          var cb = raiz.querySelector('.mlb-n[data-z="b"][data-i="' + i + '"]');
          return ca.value === '' && cb.value === '';
        });
        if (vacias.length) {
          h.mal(raiz, 'Falta anotar ' + vacias.length +
                (vacias.length === 1 ? ' distancia' : ' distancias') +
                '. El test se completa o no cuenta; si en alguna no metiste ' +
                'ninguna, pon 0.');
          return;
        }

        var b = this; b.disabled = true; b.textContent = 'Guardando…';
        var cIni = raiz.querySelector('#mgsIni');
        var res = await M.guardar({
          fecha: cFecha.value + 'T' + ((cIni && cIni.value) || '12:00') + ':00',
          circuitos: circuitos,
          bloques: bl,
          lugar: (raiz.querySelector('#mlbLugar').value || '').trim() || null,
          temperatura: raiz.querySelector('#mlbTemp').value || null,
          viento_kmh: raiz.querySelector('#mlbKmh').value || null,
          viento_dir: raiz.querySelector('#mlbDir').value || null
        });

        if (!res) {
          h.mal(raiz, M.error() || 'No se pudo guardar.');
          b.disabled = false; b.textContent = 'Guardar el test';
          return;
        }
        h.cerrar();
        if (AL_GUARDAR) AL_GUARDAR(res);
        /* 2026-12-05 · Aterriza en el test recién hecho, no en el promedio.
           Si no, acabas de sacar 60 y la pantalla te dice 82: justo cuando
           más quieres ver tu número, te muestra otro. */
        else location.href = '/es/metrica.html?m=labtest&t=' +
               encodeURIComponent(res.fecha || '');
      };
    });
  }

  window.MGL_LABTEST_UI = {
    VERSION: VERSION,
    abrir: abrir,
    alGuardar: function (fn) { AL_GUARDAR = fn; }
  };
})();
