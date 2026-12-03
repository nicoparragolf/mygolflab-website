/* ═══════════════════════════════════════════════════════════════════════════
   MyGolfLab · mgl-sesion-ui.js · v1.0
   LAS TRES HOJAS DE LA SESIÓN · empezar, cerrar y anotar una que ya pasó.

   POR QUÉ ASÍ
     El requisito era "menos clicks". Antes había que entrar al Training Lab,
     abrir un drill, bajar en el modal y llenar tres campos. Acá:

       · Anotar una que ya pasó → 2 toques: la duración y Guardar.
         "Hoy" y "Entrenamiento" vienen elegidos, porque es lo más común.
       · Empezar una → 1 toque. El lugar es opcional.
       · Cerrar → la SSC de las áreas que tocó, y Guardar.

     La SSC se pregunta con diez botones y no con un deslizador: en un teléfono
     un deslizador de 1 a 10 es imposible de acertar. El 7 va marcado, porque
     es el umbral de ejecución.

     No se muestra la respuesta anterior a propósito, para no anclar al jugador
     en lo que puso la última vez.

   Se dibuja sola, con sus propios estilos, para poder vivir en cualquier
   página sin depender del CSS de esa página.
   ═══════════════════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  var VERSION = '1.0';
  var CSS_PUESTO = false;
  var HOJA = null;
  var AL_TERMINAR = null;

  function S() { return window.MGL_SESIONES || null; }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ═══ ESTILOS ═══ */
  function ponerCSS() {
    if (CSS_PUESTO) return;
    CSS_PUESTO = true;
    var st = document.createElement('style');
    st.id = 'mgl-sesion-css';
    st.textContent = [
      '.mgs-fondo{position:fixed;inset:0;z-index:9500;background:rgba(0,0,0,.66);',
      '  display:flex;align-items:flex-end;justify-content:center;',
      '  -webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px)}',
      '.mgs{background:#111;border-top:1px solid #2e2e2e;border-radius:18px 18px 0 0;',
      '  width:100%;max-width:430px;max-height:88vh;overflow:auto;color:#f4f4f4;',
      '  font-family:Barlow,system-ui,sans-serif;',
      '  padding:18px 18px calc(22px + env(safe-area-inset-bottom,0px))}',
      '@media(min-width:900px){.mgs-fondo{align-items:center}',
      '  .mgs{border-radius:16px;border:1px solid #2e2e2e;max-height:84vh}}',
      '.mgs-asa{width:38px;height:4px;border-radius:2px;background:#2e2e2e;margin:0 auto 14px}',
      '.mgs h3{font-family:"Barlow Condensed",sans-serif;font-weight:700;font-size:19px;',
      '  letter-spacing:.03em;text-transform:uppercase;margin-bottom:5px}',
      '.mgs .sub{font-size:12.5px;color:#8a8a8a;line-height:1.45;margin-bottom:16px}',
      '.mgs .et{font-family:"Barlow Condensed",sans-serif;font-weight:600;font-size:11px;',
      '  letter-spacing:.1em;text-transform:uppercase;color:#5e5e5e;margin:16px 0 8px}',
      '.mgs-chips{display:flex;flex-wrap:wrap;gap:7px}',
      '.mgs-chip{background:#1a1a1a;border:1px solid #2e2e2e;color:#b9b9b9;border-radius:9px;',
      '  padding:9px 13px;font-family:"Barlow Condensed",sans-serif;font-weight:600;',
      '  font-size:13px;letter-spacing:.04em;cursor:pointer}',
      '.mgs-chip.on{background:#0d2321;border-color:#2dd4bf;color:#2dd4bf}',
      '.mgs-ssc{margin-bottom:14px}',
      '.mgs-ssc .nm{font-family:"Barlow Condensed",sans-serif;font-weight:700;font-size:13.5px;',
      '  margin-bottom:7px;display:flex;align-items:baseline;gap:7px}',
      '.mgs-ssc .nm i{font-style:normal;font-size:11px;color:#5e5e5e;font-weight:400}',
      /* 2026-12-03 · la barra deslizable */
      '.mgs-ssc .nm .mgs-val{margin-left:auto;font-family:"Bebas Neue",sans-serif;',
      '  font-size:19px;color:#3d3d3d;line-height:1}',
      '.mgs-ssc .nm .mgs-val.puesto{color:#2dd4bf}',
      '.mgs-barra{position:relative;padding:3px 0}',
      '.mgs-rango{-webkit-appearance:none;appearance:none;width:100%;height:28px;',
      '  background:none;cursor:pointer;display:block;margin:0}',
      '.mgs-rango:focus{outline:none}',
      '.mgs-rango:focus-visible{outline:2px solid #2dd4bf;outline-offset:3px;border-radius:6px}',
      '.mgs-rango::-webkit-slider-runnable-track{height:6px;border-radius:6px;background:#242424}',
      '.mgs-rango::-moz-range-track{height:6px;border-radius:6px;background:#242424}',
      /* el pulgar: 28px, para que se agarre con el dedo */
      '.mgs-rango::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;',
      '  width:28px;height:28px;border-radius:50%;background:#3d3d3d;border:2px solid #0f0f0f;',
      '  margin-top:-11px;box-shadow:0 2px 6px rgba(0,0,0,.5)}',
      '.mgs-rango::-moz-range-thumb{width:28px;height:28px;border-radius:50%;',
      '  background:#3d3d3d;border:2px solid #0f0f0f;box-shadow:0 2px 6px rgba(0,0,0,.5)}',
      /* sin tocar se ve apagado; al tocarlo toma color, y rojo bajo el umbral */
      '.mgs-rango.tocado::-webkit-slider-thumb{background:#2dd4bf}',
      '.mgs-rango.tocado::-moz-range-thumb{background:#2dd4bf}',
      '.mgs-rango.tocado.bajo::-webkit-slider-thumb{background:#C85A4A}',
      '.mgs-rango.tocado.bajo::-moz-range-thumb{background:#C85A4A}',
      /* la marca del umbral, en la posición exacta del 7 de una escala 1-10 */
      '.mgs-umb{position:absolute;top:7px;left:66.666%;width:2px;height:18px;',
      '  background:#5e5e5e;border-radius:2px;pointer-events:none;transform:translateX(-1px)}',
      /* el título y su i */
      '.mgs-tit{display:flex;align-items:center;gap:9px;font-family:"Barlow Condensed",sans-serif;',
      '  font-weight:600;font-size:15px;letter-spacing:.04em;text-transform:uppercase;',
      '  color:#f0f0f0;margin-bottom:14px}',
      '.mgs-i{width:17px;height:17px;border-radius:50%;border:1px solid #3d3d3d;',
      '  background:none;color:#8a8a8a;font-size:10.5px;font-weight:700;line-height:1;',
      '  display:grid;place-items:center;cursor:pointer;padding:0;flex:none;font-family:inherit}',
      '.mgs-i:hover{border-color:#2dd4bf;color:#2dd4bf}',
      '.mgs-queEs{display:none;background:#141414;border:1px solid #242424;border-radius:11px;',
      '  padding:14px 16px;margin:-6px 0 16px;font-size:13.5px;line-height:1.6;color:#b9b9b9}',
      '.mgs-queEs.on{display:block}',
      '.mgs-queEs p{margin:0 0 9px}',
      '.mgs-queEs p:last-child{margin-bottom:0}',
      '.mgs-queEs b{color:#f0f0f0}',
      '.mgs-esc{display:flex;justify-content:space-between;font-size:10px;color:#5e5e5e;',
      '  margin-top:5px;font-family:"Barlow Condensed",sans-serif;letter-spacing:.05em;',
      '  text-transform:uppercase}',
      '.mgs-ok{margin-top:20px;width:100%;background:#2dd4bf;color:#07201d;border:none;',
      '  border-radius:11px;padding:14px;font-family:"Barlow Condensed",sans-serif;',
      '  font-weight:700;font-size:15px;letter-spacing:.09em;text-transform:uppercase;cursor:pointer}',
      '.mgs-ok[disabled]{opacity:.5;cursor:default}',
      '.mgs-sec{margin-top:8px;width:100%;background:transparent;color:#8a8a8a;',
      '  border:1px solid #2e2e2e;border-radius:11px;padding:11px;',
      '  font-family:"Barlow Condensed",sans-serif;font-weight:600;font-size:12.5px;',
      '  letter-spacing:.08em;text-transform:uppercase;cursor:pointer}',
      '.mgs-mal{margin-top:12px;font-size:12px;color:#C85A4A;line-height:1.45}',
      '.mgs-nota{margin-top:14px;font-size:11.5px;color:#5e5e5e;line-height:1.45}',

      /* los tres campos de la vuelta */
      '.mgs-vuelta{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:9px}',
      '.mgs-num-campo{display:block}',
      '.mgs-num-campo span{display:block;font-family:"Barlow Condensed",sans-serif;',
      '  font-weight:600;font-size:10px;letter-spacing:.08em;text-transform:uppercase;',
      '  color:#8a8a8a;margin-bottom:4px}',
      '.mgs-num-campo input{width:100%;background:#1a1a1a;border:1px solid #2e2e2e;',
      '  border-radius:10px;padding:11px 8px;color:#f4f4f4;',
      '  font-family:"Bebas Neue",sans-serif;font-size:21px;text-align:center}',
      '.mgs-num-campo input:focus{outline:none;border-color:#2dd4bf}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ═══ ARMAZÓN ═══ */
  function abrirHoja(html, alMontar) {
    ponerCSS();
    cerrarHoja();
    HOJA = document.createElement('div');
    HOJA.className = 'mgs-fondo';
    HOJA.innerHTML = '<div class="mgs" role="dialog" aria-modal="true">' +
                       '<div class="mgs-asa"></div>' + html + '</div>';
    HOJA.addEventListener('click', function (e) { if (e.target === HOJA) cerrarHoja(); });
    document.body.appendChild(HOJA);
    if (alMontar) alMontar(HOJA);
  }

  function cerrarHoja() {
    if (HOJA && HOJA.parentNode) HOJA.parentNode.removeChild(HOJA);
    HOJA = null;
  }

  /* Grupo de chips de una sola elección. Devuelve una función que lee el valor. */
  function chips(cont, opciones, elegido) {
    var valor = elegido;
    cont.innerHTML = opciones.map(function (o) {
      return '<button type="button" class="mgs-chip' + (o.id === elegido ? ' on' : '') +
             '" data-v="' + esc(o.id) + '">' + esc(o.nombre) + '</button>';
    }).join('');
    cont.addEventListener('click', function (e) {
      var b = e.target.closest('.mgs-chip'); if (!b) return;
      valor = b.getAttribute('data-v');
      Array.prototype.forEach.call(cont.querySelectorAll('.mgs-chip'), function (x) {
        x.classList.toggle('on', x === b);
      });
    });
    return function () { return valor; };
  }

  /* Chips de elección múltiple */
  function chipsVarias(cont, opciones, elegidas) {
    var sel = {};
    (elegidas || []).forEach(function (x) { sel[x] = true; });
    cont.innerHTML = opciones.map(function (o) {
      return '<button type="button" class="mgs-chip' + (sel[o.id] ? ' on' : '') +
             '" data-v="' + esc(o.id) + '">' + esc(o.nombre) + '</button>';
    }).join('');
    cont.addEventListener('click', function (e) {
      var b = e.target.closest('.mgs-chip'); if (!b) return;
      var v = b.getAttribute('data-v');
      sel[v] = !sel[v];
      b.classList.toggle('on', !!sel[v]);
    });
    return function () { return Object.keys(sel).filter(function (k) { return sel[k]; }); };
  }

  /* 2026-12-03 · Antes eran diez botones. Ahora es una barra que se arrastra:
     el valor es continuo en la cabeza del jugador, no diez casillas sueltas, y
     una barra se mueve con el pulgar sin apuntar a un cuadradito de 30px.
     La marca del 7 se dibuja encima, en su posición exacta. */
  function filaSSC(area, nombre) {
    return '<div class="mgs-ssc" data-area="' + area + '">' +
             '<div class="nm">' + esc(nombre) +
               '<b class="mgs-val" data-v="' + area + '">\u2014</b></div>' +
             '<div class="mgs-barra">' +
               '<input type="range" min="1" max="10" step="1" value="7" ' +
                 'class="mgs-rango" data-a="' + area + '" ' +
                 'aria-label="Sensaci\u00f3n subjetiva de control en ' + esc(nombre) + '">' +
               '<span class="mgs-umb" aria-hidden="true"></span>' +
             '</div>' +
             '<div class="mgs-esc"><span>sin control</span><span>umbral 7</span>' +
             '<span>total control</span></div>' +
           '</div>';
  }

  /* El área entra en el resultado sólo si el jugador TOCó su barra. Si no,
     queda fuera: una barra que arranca en 7 no significa que haya dicho 7. */
  function cablearSSC(raiz) {
    var valores = {};

    function pintar(r) {
      var a = r.getAttribute('data-a'), v = Number(r.value);
      valores[a] = v;
      var et = raiz.querySelector('.mgs-val[data-v="' + a + '"]');
      if (et) { et.textContent = v; et.classList.add('puesto'); }
      r.classList.add('tocado');
      r.classList.toggle('bajo', v < 7);
      r.setAttribute('aria-valuetext', v + ' de 10');
    }

    raiz.addEventListener('input', function (e) {
      var r = e.target.closest('.mgs-rango'); if (!r) return;
      pintar(r);
    });
    /* El teclado y el lector de pantalla disparan change, no siempre input. */
    raiz.addEventListener('change', function (e) {
      var r = e.target.closest('.mgs-rango'); if (!r) return;
      pintar(r);
    });

    /* La i con la definición, la misma que se lee en Hoy. */
    var i = raiz.querySelector('#mgsQueEs');
    if (i) i.addEventListener('click', function (e) {
      e.preventDefault();
      var caja = raiz.querySelector('#mgsQueEsCaja');
      if (!caja) return;
      var abierta = caja.classList.toggle('on');
      i.setAttribute('aria-expanded', abierta ? 'true' : 'false');
    });

    return function () { return valores; };
  }

  function mostrarMal(raiz, texto) {
    var p = raiz.querySelector('.mgs-mal');
    if (p) p.textContent = texto || '';
  }


  /* ═══ 1 · EMPEZAR UNA SESIÓN ═══ */
  function abrirInicio(opts) {
    opts = opts || {};
    var M = S(); if (!M) return;

    abrirHoja(
      '<h3>Empezar a entrenar</h3>' +
      '<div class="sub">Se queda abierta mientras entrenas. Los drills que hagas ' +
        'van a colgar de esta sesión, y al cerrarla te preguntamos cómo te fue.</div>' +
      '<div class="et">¿Dónde?</div><div class="mgs-chips" id="mgsLugar"></div>' +
      '<button class="mgs-ok" id="mgsIr">Empezar</button>' +
      '<button class="mgs-sec" id="mgsNo">Ahora no</button>' +
      '<div class="mgs-mal"></div>',
      function (raiz) {
        var leerLugar = chips(raiz.querySelector('#mgsLugar'),
          M.LUGARES.map(function (l) { return { id: l, nombre: l }; }), null);
        raiz.querySelector('#mgsNo').onclick = cerrarHoja;
        raiz.querySelector('#mgsIr').onclick = async function () {
          var b = this; b.disabled = true; b.textContent = 'Abriendo…';
          var s = await M.abrir({ lugar: leerLugar(), foco_id: opts.foco_id || null });
          if (!s) { mostrarMal(raiz, M.error() || 'No se pudo abrir la sesión.');
                    b.disabled = false; b.textContent = 'Empezar'; return; }
          cerrarHoja();
          if (AL_TERMINAR) AL_TERMINAR('abierta', s);
        };
      });
  }


  /* ═══ 2 · CERRAR LA SESIÓN ═══ */
  /* ── La tarjeta de la vuelta ─────────────────────────────────────────────
     Al cerrar una vuelta hay que anotar el score y los putts. Sin esos dos
     números no existen el récord de mejor vuelta, el logro "<30" ni el
     escalonado "En cancha", y son los datos que el jugador ya tiene en la
     mano al terminar: nunca van a estar más frescos que en ese momento.

     Los hoyos van primero porque sin ellos el score no se compara con nada:
     un 41 de nueve hoyos no es mejor que un 79 de dieciocho.

     Ninguno es obligatorio. Si el jugador no se acuerda de los putts, la
     vuelta se guarda igual con lo que haya: perder el registro de la vuelta
     por un dato que falta sería peor que guardarla incompleta. */
  function bloqueVuelta() {
    return '<div class="et">La vuelta</div>' +
      '<div class="mgs-chips" id="mgsHoyos"></div>' +
      '<div class="mgs-vuelta">' +
        campoNumero('mgsScore', 'Score', '79', 40, 200) +
        campoNumero('mgsPutts', 'Putts', '31', 0, 90) +
        campoNumero('mgsPen', 'Penalidades', '0', 0, 50) +
      '</div>';
  }

  function campoNumero(id, et, ph, min, max) {
    return '<label class="mgs-num-campo"><span>' + esc(et) + '</span>' +
      '<input type="number" inputmode="numeric" id="' + id + '" ' +
      'placeholder="' + esc(ph) + '" min="' + min + '" max="' + max + '"></label>';
  }

  function leerNumero(raiz, id, min, max) {
    var el = raiz.querySelector('#' + id);
    if (!el || el.value === '') return null;
    var n = Number(el.value);
    if (!isFinite(n) || n < min || n > max) return undefined;   // fuera de rango
    return Math.round(n);
  }

  function abrirCierre() {
    var M = S(); if (!M) return;
    var s = M.actual();
    if (!s) return;

    var areas = M._areasAPreguntar(s);
    var obligatoria = M._sscObligatoria(s);
    var esVuelta = obligatoria;          // vuelta de práctica o de campeonato
    var filas = areas.map(function (a) { return filaSSC(a, M._nombreDeArea(a)); }).join('');

    abrirHoja(
      /* 2026-12-03 · "Cerrar la sesión" se confunde con salir de la cuenta,
         que es lo que esas palabras significan en todo el resto del sitio. */
      '<h3>' + (esVuelta ? 'Terminar la vuelta' : 'Terminar entrenamiento') + '</h3>' +
      /* 2026-12-03 · La pregunta larga se fue. Queda el nombre de lo que se
         mide y una i que abre la definición, que vive en MGL_SESIONES para
         que sea la misma acá y en Hoy. */
      '<div class="mgs-tit">Sensación subjetiva de control' +
        '<button type="button" class="mgs-i" id="mgsQueEs" ' +
        'aria-label="Qué es la sensación subjetiva de control">i</button></div>' +
      '<div class="mgs-queEs" id="mgsQueEsCaja">' +
        ((window.MGL_SESIONES && window.MGL_SESIONES.SSC_QUE_ES) || '') + '</div>' +
      (esVuelta ? bloqueVuelta() : '') +
      filas +
      '<div class="et">¿Cuánto duró?</div><div class="mgs-chips" id="mgsDur"></div>' +
      '<button class="mgs-ok" id="mgsIr">Guardar y cerrar</button>' +
      '<button class="mgs-sec" id="mgsNo">Seguir entrenando</button>' +
      '<div class="mgs-mal"></div>' +
      (obligatoria
        ? '<div class="mgs-nota">En una vuelta la sensación de control es obligatoria.</div>'
        : '<div class="mgs-nota">Puedes dejar la sensación de control en blanco; la sesión se guarda igual.</div>'),
      function (raiz) {
        var leerSSC = cablearSSC(raiz);
        var leerHoyos = esVuelta
          ? chips(raiz.querySelector('#mgsHoyos'),
              [{ id: '18', nombre: '18 hoyos' }, { id: '9', nombre: '9 hoyos' }], '18')
          : function () { return null; };
        var sugerida = M._duracionReal(s.inicio, new Date().toISOString());
        var leerDur = chips(raiz.querySelector('#mgsDur'),
          M.DURACIONES.map(function (d) { return { id: String(d), nombre: d + ' min' }; }),
          sugerida ? String(cercana(sugerida, M.DURACIONES)) : null);

        raiz.querySelector('#mgsNo').onclick = cerrarHoja;
        raiz.querySelector('#mgsIr').onclick = async function () {
          /* Los avisos salen en el orden en que están los campos en la hoja:
             primero los números de la vuelta, que van arriba, y después la
             SSC. Reclamar por algo que está más abajo de lo que el jugador
             acaba de escribir lo manda a buscar el error al lugar
             equivocado. */
          var extra = {};
          if (esVuelta) {
            var sc = leerNumero(raiz, 'mgsScore', 40, 200);
            var pu = leerNumero(raiz, 'mgsPutts', 0, 90);
            var pe = leerNumero(raiz, 'mgsPen', 0, 50);
            if (sc === undefined) { mostrarMal(raiz, 'Ese score no parece una vuelta. Entre 40 y 200.'); return; }
            if (pu === undefined) { mostrarMal(raiz, 'Esos putts no cuadran. Entre 0 y 90.'); return; }
            if (pe === undefined) { mostrarMal(raiz, 'Esas penalidades no cuadran. Entre 0 y 50.'); return; }
            var ho = leerHoyos();
            extra.hoyos = ho ? Number(ho) : null;
            extra.score = sc;
            extra.putts = pu;
            extra.penalidades = pe;
          }

          var ssc = leerSSC();
          if (obligatoria && Object.keys(ssc).length < areas.length) {
            mostrarMal(raiz, 'En una vuelta hay que responder las cuatro áreas.');
            return;
          }
          var b = this; b.disabled = true; b.textContent = 'Guardando…';
          var d = leerDur();
          var c = await M.cerrar({ duracion_min: d ? Number(d) : null, ssc: ssc,
                                   vuelta: extra });
          if (!c) { mostrarMal(raiz, M.error() || 'No se pudo cerrar.');
                    b.disabled = false; b.textContent = 'Guardar y cerrar'; return; }
          cerrarHoja();
          if (AL_TERMINAR) AL_TERMINAR('cerrada', c, M.error());
        };
      });
  }

  function cercana(v, lista) {
    var mejor = lista[0];
    lista.forEach(function (x) { if (Math.abs(x - v) < Math.abs(mejor - v)) mejor = x; });
    return mejor;
  }


  /* ═══ 3 · ANOTAR UNA QUE YA PASÓ ═══
     El camino corto. "Hoy" y "Entrenamiento" vienen elegidos: con tocar la
     duración y Guardar alcanza. */
  function abrirRegistro() {
    var M = S(); if (!M) return;

    var hoy = new Date();
    var ayer = new Date(Date.now() - 86400000);
    var anteayer = new Date(Date.now() - 2 * 86400000);
    var cuando = [
      { id: fecha(hoy),      nombre: 'Hoy' },
      { id: fecha(ayer),     nombre: 'Ayer' },
      { id: fecha(anteayer), nombre: diaSemana(anteayer) }
    ];

    abrirHoja(
      '<h3>Ya entrené</h3>' +
      '<div class="sub">Para dejar anotada una sesión que ya hiciste. ' +
        'No hace falta que haya sido con drills del catálogo.</div>' +
      '<div class="et">¿Cuándo?</div><div class="mgs-chips" id="mgsCuando"></div>' +
      '<div class="et">¿Cuánto duró?</div><div class="mgs-chips" id="mgsDur"></div>' +
      '<div class="et">¿Qué trabajaste? <span style="text-transform:none;letter-spacing:0">' +
        '(opcional, para preguntarte la sensación)</span></div>' +
      '<div class="mgs-chips" id="mgsAreas"></div>' +
      '<div class="et">¿Qué tipo?</div><div class="mgs-chips" id="mgsTipo"></div>' +
      '<button class="mgs-ok" id="mgsIr">Guardar</button>' +
      '<button class="mgs-sec" id="mgsNo">Cancelar</button>' +
      '<div class="mgs-mal"></div>',
      function (raiz) {
        var leerCuando = chips(raiz.querySelector('#mgsCuando'), cuando, fecha(hoy));
        var leerDur = chips(raiz.querySelector('#mgsDur'),
          M.DURACIONES.map(function (d) { return { id: String(d), nombre: d + ' min' }; }), '60');
        var leerAreas = chipsVarias(raiz.querySelector('#mgsAreas'),
          M.AREAS.map(function (a) { return { id: a.id, nombre: a.nombre }; }), []);
        var leerTipo = chips(raiz.querySelector('#mgsTipo'), M.TIPOS, 'entrenamiento');

        raiz.querySelector('#mgsNo').onclick = cerrarHoja;
        raiz.querySelector('#mgsIr').onclick = async function () {
          var b = this; b.disabled = true; b.textContent = 'Guardando…';
          var s = await M.registrar({
            fecha: leerCuando() + 'T12:00:00',
            duracion_min: Number(leerDur()),
            areas: leerAreas(),
            tipo: leerTipo()
          });
          if (!s) { mostrarMal(raiz, M.error() || 'No se pudo guardar.');
                    b.disabled = false; b.textContent = 'Guardar'; return; }
          cerrarHoja();
          /* Si marcó áreas, se le pregunta la sensación ahora */
          var areas = M._areasAPreguntar(s);
          if (areas.length && (s.areas || []).length) abrirSSCSuelta(s, areas);
          else if (AL_TERMINAR) AL_TERMINAR('registrada', s);
        };
      });
  }

  /* La SSC de una sesión ya guardada, en una hoja aparte para no alargar la
     anterior. Se puede saltar. */
  function abrirSSCSuelta(sesion, areas) {
    var M = S(); if (!M) return;
    var filas = areas.map(function (a) { return filaSSC(a, M._nombreDeArea(a)); }).join('');

    abrirHoja(
      '<h3>¿Cómo te sentiste?</h3>' +
      '<div class="sub">Sobre 7 es que el golpe te sale cuando lo necesitas.</div>' +
      filas +
      '<button class="mgs-ok" id="mgsIr">Guardar</button>' +
      '<button class="mgs-sec" id="mgsNo">Ahora no</button>' +
      '<div class="mgs-mal"></div>',
      function (raiz) {
        var leerSSC = cablearSSC(raiz);
        raiz.querySelector('#mgsNo').onclick = function () {
          cerrarHoja();
          if (AL_TERMINAR) AL_TERMINAR('registrada', sesion);
        };
        raiz.querySelector('#mgsIr').onclick = async function () {
          var b = this; b.disabled = true; b.textContent = 'Guardando…';
          /* Se reutiliza el guardado del módulo: una sesión ya existente
             con su SSC es lo mismo que registrar sin crear la fila. */
          var ok = await guardarSSCDeSesion(sesion, leerSSC());
          if (!ok) { mostrarMal(raiz, M.error() || 'No se pudo guardar la sensación.');
                     b.disabled = false; b.textContent = 'Guardar'; return; }
          cerrarHoja();
          if (AL_TERMINAR) AL_TERMINAR('registrada', sesion);
        };
      });
  }

  async function guardarSSCDeSesion(sesion, valores) {
    var M = S(); if (!M) return false;
    var c = window.sb; if (!c) return false;
    var malos = M._validarSSC(valores);
    if (malos.length) return false;
    var r = await c.auth.getSession();
    var u = r.data && r.data.session && r.data.session.user;
    if (!u) return false;
    var filas = Object.keys(valores).map(function (a) {
      return { user_id: u.id, sesion_id: sesion.id, area: a, valor: Number(valores[a]),
               contexto: sesion.tipo || 'entrenamiento',
               fecha: sesion.fin || new Date().toISOString() };
    });
    if (!filas.length) return true;
    var ins = await c.from('ssc_registros').insert(filas);
    return !ins.error;
  }

  function fecha(d) {
    return d.getFullYear() + '-' +
           String(d.getMonth() + 1).padStart(2, '0') + '-' +
           String(d.getDate()).padStart(2, '0');
  }
  function diaSemana(d) {
    return ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'][d.getDay()];
  }


  window.MGL_SESION_UI = {
    VERSION: VERSION,
    inicio: abrirInicio,
    cierre: abrirCierre,
    registro: abrirRegistro,
    cerrar: cerrarHoja,
    alTerminar: function (fn) { AL_TERMINAR = fn; },
    /* puras, para probarlas */
    _cercana: cercana,
    _fecha: fecha
  };
})();
