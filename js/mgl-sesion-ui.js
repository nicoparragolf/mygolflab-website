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
      '.mgs-nums{display:grid;grid-template-columns:repeat(10,1fr);gap:4px}',
      '.mgs-num{aspect-ratio:1;border-radius:7px;background:#1a1a1a;border:1px solid #242424;',
      '  color:#8a8a8a;font-family:"Bebas Neue",sans-serif;font-size:15px;line-height:1;',
      '  display:grid;place-items:center;cursor:pointer;padding:0}',
      '.mgs-num.umbral{border-color:#3d3d3d;color:#b9b9b9}',
      '.mgs-num.on{background:#2dd4bf;border-color:#2dd4bf;color:#07201d;font-weight:700}',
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
      '.mgs-nota{margin-top:14px;font-size:11.5px;color:#5e5e5e;line-height:1.45}'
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

  /* Los diez botones de la SSC de un área */
  function filaSSC(area, nombre) {
    var nums = '';
    for (var i = 1; i <= 10; i++) {
      nums += '<button type="button" class="mgs-num' + (i === 7 ? ' umbral' : '') +
              '" data-a="' + area + '" data-n="' + i + '">' + i + '</button>';
    }
    return '<div class="mgs-ssc" data-area="' + area + '">' +
             '<div class="nm">' + esc(nombre) + '<i>del 1 al 10</i></div>' +
             '<div class="mgs-nums">' + nums + '</div>' +
             '<div class="mgs-esc"><span>sin control</span><span>umbral 7</span>' +
             '<span>total control</span></div>' +
           '</div>';
  }

  function cablearSSC(raiz) {
    var valores = {};
    raiz.addEventListener('click', function (e) {
      var b = e.target.closest('.mgs-num'); if (!b) return;
      var a = b.getAttribute('data-a');
      valores[a] = Number(b.getAttribute('data-n'));
      var grupo = b.closest('.mgs-ssc');
      Array.prototype.forEach.call(grupo.querySelectorAll('.mgs-num'), function (x) {
        x.classList.toggle('on', x === b);
      });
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
  function abrirCierre() {
    var M = S(); if (!M) return;
    var s = M.actual();
    if (!s) return;

    var areas = M._areasAPreguntar(s);
    var obligatoria = M._sscObligatoria(s);
    var filas = areas.map(function (a) { return filaSSC(a, M._nombreDeArea(a)); }).join('');

    abrirHoja(
      '<h3>Cerrar la sesión</h3>' +
      '<div class="sub">¿Cuánto control sentiste en lo que trabajaste? ' +
        'Sobre 7 es que el golpe te sale cuando lo necesitas.</div>' +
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
        var sugerida = M._duracionReal(s.inicio, new Date().toISOString());
        var leerDur = chips(raiz.querySelector('#mgsDur'),
          M.DURACIONES.map(function (d) { return { id: String(d), nombre: d + ' min' }; }),
          sugerida ? String(cercana(sugerida, M.DURACIONES)) : null);

        raiz.querySelector('#mgsNo').onclick = cerrarHoja;
        raiz.querySelector('#mgsIr').onclick = async function () {
          var ssc = leerSSC();
          if (obligatoria && Object.keys(ssc).length < areas.length) {
            mostrarMal(raiz, 'En una vuelta hay que responder las cuatro áreas.');
            return;
          }
          var b = this; b.disabled = true; b.textContent = 'Guardando…';
          var d = leerDur();
          var c = await M.cerrar({ duracion_min: d ? Number(d) : null, ssc: ssc });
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
