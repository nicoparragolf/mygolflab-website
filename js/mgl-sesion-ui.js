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
      '.mgs .et i{font-style:normal;text-transform:none;letter-spacing:0;font-size:11.5px;',
      '  color:#4a4a4a;margin-left:7px;font-family:"Barlow",sans-serif;font-weight:400}',
      /* 2026-12-03 · el calendario y las horas */
      '.mgs-campo{background:#141414;border:1px solid #2e2e2e;border-radius:10px;',
      '  padding:11px 13px;min-height:44px;color:#f0f0f0;font-family:"Barlow",sans-serif;',
      '  font-size:15px;width:100%;box-sizing:border-box;margin-top:8px}',
      '.mgs-campo:focus{outline:none;border-color:#2dd4bf}',
      '.mgs-campo::-webkit-calendar-picker-indicator{filter:invert(.7)}',
      /* 2026-12-03 · el buscador de drills */
      '.mgs-busca{position:relative}',
      '.mgs-busca input{width:100%;box-sizing:border-box;background:#141414;',
      '  border:1px solid #2e2e2e;border-radius:10px;padding:11px 13px;min-height:44px;',
      '  color:#fff;font-family:"Barlow",sans-serif;font-size:15px;margin-top:8px}',
      '.mgs-busca input:focus{outline:none;border-color:#2dd4bf}',
      '.mgs-busca input::placeholder{color:#4a4a4a}',
      '.mgs-result{display:none;position:absolute;left:0;right:0;top:100%;z-index:3;',
      '  background:#161616;border:1px solid #2e2e2e;border-radius:10px;margin-top:4px;',
      '  max-height:230px;overflow-y:auto;box-shadow:0 10px 28px rgba(0,0,0,.6)}',
      '.mgs-result.on{display:block}',
      '.mgs-op{display:block;width:100%;text-align:left;background:none;border:none;',
      '  border-bottom:1px solid rgba(255,255,255,.045);padding:11px 14px;cursor:pointer;',
      '  color:#f0f0f0;font-family:"Barlow",sans-serif;font-size:14.5px;line-height:1.3}',
      '.mgs-op:last-child{border-bottom:none}',
      '.mgs-op:hover{background:#1e1e1e}',
      '.mgs-op i{display:block;font-style:normal;font-size:11.5px;color:#5e5e5e;margin-top:2px}',
      '.mgs-result .nada{padding:12px 14px;font-size:13.5px;color:#5e5e5e}',
      /* 2026-12-03 · El bloque del buscador necesita su propio aire abajo: sin
         esto el campo quedaba pegado al título de la sensación de control y
         los dos bloques se leían como uno solo. Va en .mgs-elegidos porque es
         el último elemento del bloque, esté vacío o con drills dentro. */
      /* 2026-12-04 · Los drills elegidos pasaron de etiquetas sueltas a filas:
         nombre a la izquierda, resultado a la derecha, la x al final. En
         columna se leen como una lista de lo que hiciste, y cada uno tiene su
         propio lugar donde anotar cómo te fue. */
      '.mgs-elegidos{display:flex;flex-direction:column;gap:7px;margin-top:10px;margin-bottom:22px}',
      '.mgs-fila{display:flex;align-items:center;gap:10px;background:#141414;',
      '  border:1px solid #242424;border-radius:10px;padding:9px 10px 9px 12px}',
      '.mgs-dn{flex:1;min-width:0;font-family:"Barlow",sans-serif;font-size:13.5px;',
      '  color:#fff;line-height:1.25}',
      '.mgs-dn i{display:block;font-style:normal;font-family:"Barlow Condensed",sans-serif;',
      '  font-size:9.5px;letter-spacing:.1em;text-transform:uppercase;color:#5e5e5e;',
      '  margin-top:2px}',
      '.mgs-res{display:flex;align-items:center;gap:4px;flex:none}',
      '.mgs-num{width:58px;box-sizing:border-box;background:#0f0f0f;border:1px solid #2e2e2e;',
      '  border-radius:8px;padding:8px 6px;min-height:38px;text-align:center;color:#fff;',
      '  font-family:"Bebas Neue",sans-serif;font-size:18px;letter-spacing:.5px}',
      '.mgs-num:focus{outline:none;border-color:#2dd4bf}',
      '.mgs-num::placeholder{color:#3d3d3d}',
      /* el spinner de los <input type=number> roba ancho y no sirve con el dedo */
      '.mgs-num::-webkit-outer-spin-button,.mgs-num::-webkit-inner-spin-button{',
      '  -webkit-appearance:none;margin:0}',
      '.mgs-num{-moz-appearance:textfield}',
      '.mgs-un{font-family:"Barlow Condensed",sans-serif;font-size:11px;color:#5e5e5e}',
      '.mgs-sn{background:#0f0f0f;border:1px solid #2e2e2e;color:#8a8a8a;border-radius:8px;',
      '  min-width:40px;min-height:38px;padding:0 9px;cursor:pointer;',
      '  font-family:"Barlow Condensed",sans-serif;font-weight:700;font-size:12.5px}',
      '.mgs-sn.on{background:#0d2321;border-color:#2dd4bf;color:#2dd4bf}',
      '.mgs-x{background:none;border:none;color:#4a4a4a;cursor:pointer;font-size:19px;',
      '  line-height:1;padding:4px 2px;flex:none}',
      '.mgs-x:hover{color:#8a8a8a}',
      /* 2026-12-04 · La rueda de hora, en reemplazo del <input type="time">.
         Dos motivos. Uno: el control nativo toma el formato del SISTEMA, no
         del idioma de la página, así que en un teléfono en inglés mostraba
         "08:04 PM" aunque todo el resto estuviera en castellano, y no hay
         forma de forzarlo a 24 horas. Dos: para cambiarlo había que marcar el
         número en azul y teclear encima, que con una mano en la cancha de
         práctica es incómodo.

         El campo sigue siendo un input de texto editable: quien prefiera
         teclear 09:30 puede hacerlo, y el teclado y el lector de pantalla lo
         recorren como siempre. La rueda es lo que se abre al tocarlo. */
      '.mgs-hora{width:78px;box-sizing:border-box;background:#0f0f0f;',
      '  border:1px solid #2e2e2e;border-radius:8px;padding:7px 4px;min-height:36px;',
      '  text-align:center;color:#fff;font-family:"Bebas Neue",sans-serif;',
      '  font-size:19px;letter-spacing:1px;cursor:pointer}',
      '.mgs-hora:focus{outline:none;border-color:#2dd4bf}',
      '.mgs-rueda{position:absolute;z-index:6;background:#161616;border:1px solid #2e2e2e;',
      '  border-radius:12px;padding:6px;display:none;box-shadow:0 14px 34px rgba(0,0,0,.65)}',
      '.mgs-rueda.on{display:flex;gap:4px}',
      '.mgs-col{height:132px;overflow-y:auto;scroll-snap-type:y mandatory;',
      '  scrollbar-width:none;-ms-overflow-style:none;position:relative}',
      '.mgs-col::-webkit-scrollbar{display:none}',
      /* el relleno de arriba y abajo deja que el primero y el último lleguen
         al centro, que es donde se lee el valor elegido */
      '.mgs-col .pad{height:48px}',
      '.mgs-col button{display:block;width:56px;height:36px;scroll-snap-align:center;',
      '  background:none;border:none;cursor:pointer;color:#5e5e5e;',
      '  font-family:"Bebas Neue",sans-serif;font-size:19px;letter-spacing:1px}',
      '.mgs-col button.on{color:#2dd4bf}',
      '.mgs-sep{align-self:center;color:#3d3d3d;font-family:"Bebas Neue",sans-serif;font-size:19px}',
      /* la banda del centro, para que se vea cuál está elegido */
      '.mgs-rueda::after{content:"";position:absolute;left:6px;right:6px;top:50%;height:36px;',
      '  transform:translateY(-18px);border-top:1px solid #2e2e2e;border-bottom:1px solid #2e2e2e;',
      '  pointer-events:none;border-radius:6px}',
      /* la línea de las horas, arriba: un hecho que se puede corregir */
      '.mgs-horaarriba{position:relative;display:flex;align-items:center;gap:8px;margin:2px 0 20px;',
      '  padding:10px 12px;background:#141414;border:1px solid #242424;border-radius:10px}',
      '.mgs-horaarriba .mgs-campo{width:auto;min-width:92px;margin-top:0;padding:7px 9px;',
      '  min-height:36px;font-size:14px}',
      '.mgs-horaarriba .fl{color:#4a4a4a;font-size:13px;flex:none}',

      '.mgs-elegidos:empty{margin-top:0;margin-bottom:18px}',
      /* 2026-12-03 · Se llama .mgs-libre y no .mgs-nota porque .mgs-nota ya
         existía más abajo para los avisos de letra chica gris, y al declararse
         después pisaba el color y el tamaño: lo que escribías salía gris a
         11.5px, como si fuera un aviso del sistema y no tu propia nota. */
      '.mgs-libre{width:100%;box-sizing:border-box;background:#141414;border:1px solid #2e2e2e;',
      '  border-radius:10px;padding:11px 13px;color:#fff;font-family:"Barlow",sans-serif;',
      '  font-size:15px;line-height:1.5;resize:vertical;margin-top:8px}',
      '.mgs-libre:focus{outline:none;border-color:#2dd4bf}',
      '.mgs-libre::placeholder{color:#4a4a4a}',
      '.mgs-horas{display:flex;align-items:flex-end;gap:10px;flex-wrap:wrap;position:relative}',
      '.mgs-horas label{flex:1;min-width:112px;font-family:"Barlow Condensed",sans-serif;',
      '  font-weight:600;font-size:11px;letter-spacing:.1em;text-transform:uppercase;',
      '  color:#5e5e5e;display:block}',
      '.mgs-horas .mgs-campo{margin-top:5px}',
      '.mgs-dur{font-family:"Bebas Neue",sans-serif;font-size:19px;color:#2dd4bf;',
      '  padding-bottom:11px;white-space:nowrap}',
      '.mgs-dur.mal{font-family:"Barlow",sans-serif;font-size:13px;color:#C85A4A}',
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
      '.mgs-ssc .nm .mgs-val.puesto.bajo{color:#8a8a8a}',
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
      /* Sin tocar se ve apagado; al tocarlo toma color.
         2026-12-03 · Bajo el umbral era rojo (#C85A4A) y quedaba hostil:
         reportar honestamente un 5 no es un error que haya que marcar en
         rojo, y el rojo invita a inflar el número para que se vea bien, que
         es justo lo que arruinaría el dato. Gris claro: se distingue del teal
         sin acusar a nadie. El rojo se queda para los errores de verdad. */
      '.mgs-rango.tocado::-webkit-slider-thumb{background:#2dd4bf}',
      '.mgs-rango.tocado::-moz-range-thumb{background:#2dd4bf}',
      '.mgs-rango.tocado.bajo::-webkit-slider-thumb{background:#8a8a8a}',
      '.mgs-rango.tocado.bajo::-moz-range-thumb{background:#8a8a8a}',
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

    /* 2026-12-03 · Se cerraba tocando fuera, pero no con Escape. Un diálogo
       del que no se puede salir con el teclado deja encerrado a quien no usa
       el ratón, y es la tecla que todo el mundo prueba primero. */
    ESC = function (e) { if (e.key === 'Escape') cerrarHoja(); };
    document.addEventListener('keydown', ESC);

    if (alMontar) alMontar(HOJA);
  }

  var ESC = null;

  function cerrarHoja() {
    if (HOJA && HOJA.parentNode) HOJA.parentNode.removeChild(HOJA);
    HOJA = null;
    if (ESC) { document.removeEventListener('keydown', ESC); ESC = null; }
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
      if (et) {
        et.textContent = v;
        et.classList.add('puesto');
        /* El número sigue al punto: con el punto gris bajo el umbral, un
           número teal al lado se contradecía solo. */
        et.classList.toggle('bajo', v < 7);
      }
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

/* El buscador de drills del cierre. Carga una vez el catálogo de las áreas
     que se entrenaron y filtra mientras se escribe.

     2026-12-04 · Cada drill elegido deja de ser una etiqueta y pasa a ser una
     FILA: el nombre a la izquierda, el resultado a la derecha. Antes se podía
     decir qué drills hiciste pero no cómo te fue, que es justo el dato por el
     que existe un drill de rendimiento.

     El campo del resultado toma la forma del drill, que ya sabe cómo se puntúa
     (tipo_puntuacion en la base: 237 numerica, 21 logrado, 12 distancia). Pedir
     un número donde el drill es de logrado sería pedir algo que no existe.

     Todos son opcionales: el jugador pudo hacer el drill sin contar. Un drill
     sin resultado igual se anota; lo que no se hace es inventarle un cero, que
     en un promedio diría que lo hizo pésimo. */
  function cablearBuscador(raiz, areas) {
    var M = S();
    var campo = raiz.querySelector('#mgsBuscaDrill');
    var caja = raiz.querySelector('#mgsResult');
    var elegidosCont = raiz.querySelector('#mgsElegidos');
    if (!campo || !M || !M.drillsDeAreas) return function () { return []; };

    var catalogo = [], elegidos = [], listo = false;

    M.drillsDeAreas(areas).then(function (ds) {
      catalogo = ds || []; listo = true;
      if (!catalogo.length) {
        campo.placeholder = 'No pudimos cargar el cat\u00e1logo';
        campo.disabled = true;
      }
    });

    /* El campo de resultado según cómo se puntúa el drill. */
    function campoResultado(d, i) {
      var t = String(d.puntuacion || 'numerica');
      if (t === 'logrado') {
        return '<div class="mgs-res" role="group" aria-label="Resultado">' +
                 '<button type="button" class="mgs-sn" data-l="' + i + '" data-v="1">S\u00ed</button>' +
                 '<button type="button" class="mgs-sn" data-l="' + i + '" data-v="0">No</button>' +
               '</div>';
      }
      var sufijo = t === 'distancia' ? 'm' : '';
      return '<div class="mgs-res">' +
               '<input type="number" inputmode="decimal" class="mgs-num" data-n="' + i + '" ' +
                 'min="0" step="' + (t === 'distancia' ? '0.1' : '1') + '" ' +
                 'placeholder="\u2014" aria-label="Resultado de ' + esc(d.nombre) + '">' +
               (sufijo ? '<span class="mgs-un">' + sufijo + '</span>' : '') +
             '</div>';
    }

    function pintarElegidos() {
      elegidosCont.innerHTML = elegidos.map(function (d, i) {
        var pista = d.puntuacion === 'logrado' ? '\u00bfLo lograste?'
                  : (d.puntuacion === 'distancia' ? 'Distancia' : 'Cu\u00e1ntos');
        return '<div class="mgs-fila">' +
                 '<div class="mgs-dn">' + esc(d.nombre) +
                   '<i>' + esc(pista) + '</i></div>' +
                 campoResultado(d, i) +
                 '<button type="button" class="mgs-x" data-q="' + i + '" ' +
                   'aria-label="Sacar ' + esc(d.nombre) + '">\u00d7</button>' +
               '</div>';
      }).join('');
      /* Los valores ya escritos se vuelven a poner: pintarElegidos() corre de
         nuevo cada vez que se agrega o se saca un drill, y sin esto el jugador
         perdería lo que acaba de anotar en los de arriba. */
      elegidos.forEach(function (d, i) {
        if (d.resultado == null) return;
        if (d.puntuacion === 'logrado') {
          var b = elegidosCont.querySelector('.mgs-sn[data-l="' + i + '"][data-v="' +
                    (d.resultado ? '1' : '0') + '"]');
          if (b) b.classList.add('on');
        } else {
          var n = elegidosCont.querySelector('.mgs-num[data-n="' + i + '"]');
          if (n) n.value = d.resultado;
        }
      });
    }

    elegidosCont.addEventListener('click', function (e) {
      var x = e.target.closest('[data-q]');
      if (x) { elegidos.splice(Number(x.getAttribute('data-q')), 1); pintarElegidos(); return; }

      var sn = e.target.closest('.mgs-sn');
      if (sn) {
        var i = Number(sn.getAttribute('data-l'));
        var v = sn.getAttribute('data-v') === '1';
        /* Tocar el que ya estaba marcado lo desmarca: el jugador puede
           arrepentirse sin tener que sacar el drill y volver a buscarlo. */
        elegidos[i].resultado = (elegidos[i].resultado === v) ? null : v;
        pintarElegidos();
      }
    });

    elegidosCont.addEventListener('input', function (e) {
      var n = e.target.closest('.mgs-num'); if (!n) return;
      var i = Number(n.getAttribute('data-n'));
      var v = n.value === '' ? null : Number(n.value);
      elegidos[i].resultado = (v == null || !isFinite(v)) ? null : v;
    });

    function pintarResultados() {
      var q = campo.value;
      if (!listo || !q.trim()) { caja.classList.remove('on'); caja.innerHTML = ''; return; }
      var ya = {};
      elegidos.forEach(function (d) { ya[d.id] = true; });
      var r = M.buscarDrills(catalogo, q).filter(function (d) { return !ya[d.id]; });
      if (!r.length) {
        caja.innerHTML = '<div class="nada">Ninguno de tus \u00e1reas se llama as\u00ed</div>';
      } else {
        caja.innerHTML = r.map(function (d) {
          return '<button type="button" class="mgs-op" data-id="' + esc(d.id) + '" role="option">' +
            esc(d.nombre) + '<i>' + esc(d.categoria) +
            (d.tipologia ? ' \u00b7 ' + esc(d.tipologia) : '') + '</i></button>';
        }).join('');
      }
      caja.classList.add('on');
    }
    campo.addEventListener('input', pintarResultados);
    campo.addEventListener('focus', pintarResultados);

    caja.addEventListener('click', function (e) {
      var b = e.target.closest('[data-id]'); if (!b) return;
      var id = b.getAttribute('data-id');
      for (var i = 0; i < catalogo.length; i++) {
        if (String(catalogo[i].id) === id) {
          /* Se copia para que el resultado cuelgue de ESTA sesión y no del
             catálogo, que se cachea y vive más que la hoja. */
          elegidos.push({ id: catalogo[i].id, nombre: catalogo[i].nombre,
                          categoria: catalogo[i].categoria,
                          tipologia: catalogo[i].tipologia,
                          puntuacion: catalogo[i].puntuacion,
                          resultado: null });
          break;
        }
      }
      campo.value = '';
      caja.classList.remove('on'); caja.innerHTML = '';
      pintarElegidos();
      campo.focus();
    });

    return function () { return elegidos; };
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
      /* 2026-12-03 · Se fue "¿Dónde?". El lugar no se usa en ningún cálculo:
         el área de juego ya dice de qué se trató la sesión, y preguntar dónde
         era un toque más por un dato que nadie lee. Lo único que importa acá
         es qué vas a entrenar. El párrafo largo que explicaba el mecanismo de
         la sesión abierta quedó en una línea. */
      '<div class="sub">Queda abierta hasta que la termines.</div>' +
      /* 2026-12-03 · Las áreas no se preguntaban al empezar, así que la sesión
         quedaba sin ninguna. Y como areasAPreguntar() cae en "todas" cuando la
         sesión no tiene áreas, al terminar te pedía la SSC del putt aunque no
         hubieras tocado un putter. Se eligen acá, y pueden ser varias: nadie
         entrena una sola cosa en hora y media. */
      '<div class="et">¿Qué vas a entrenar?<i>puedes marcar varias</i></div>' +
      '<div class="mgs-chips" id="mgsAreasIni"></div>' +
      '<button class="mgs-ok" id="mgsIr">Empezar</button>' +
      '<button class="mgs-sec" id="mgsNo">Ahora no</button>' +
      '<div class="mgs-mal"></div>',
      function (raiz) {
        var leerAreas = chipsVarias(raiz.querySelector('#mgsAreasIni'), M.AREAS, opts.areas || []);
        raiz.querySelector('#mgsNo').onclick = cerrarHoja;
        raiz.querySelector('#mgsIr').onclick = async function () {
          var areas = leerAreas();
          /* Sin áreas no se bloquea: se puede empezar y decidir sobre la
             marcha. Al terminar se preguntan las cuatro, como antes. */
          var b = this; b.disabled = true; b.textContent = 'Abriendo…';
          var s = await M.abrir({ areas: areas.length ? areas : null,
                                  foco_id: opts.foco_id || null });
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

    /* Las dos horas que se muestran: el inicio real de la sesión, y ahora
       redondeado a los 5 minutos. Si la sesión no tiene inicio (no debería
       pasar, pero las filas viejas existen), se asume una hora antes. */
    var cierre0 = new Date(Math.round(Date.now() / 300000) * 300000);
    var arranque = s.inicio ? new Date(s.inicio) : new Date(cierre0.getTime() - 3600000);

    abrirHoja(
      /* 2026-12-03 · "Cerrar la sesión" se confunde con salir de la cuenta,
         que es lo que esas palabras significan en todo el resto del sitio. */
      '<h3>' + (esVuelta ? 'Terminar la vuelta' : 'Terminar entrenamiento') + '</h3>' +
      /* 2026-12-04 · Las horas van ARRIBA y ya no son una pregunta. El inicio
         lo sabemos (la sesión se abrió a una hora) y el término es ahora, así
         que llegan correctas: ponerlas como "¿A qué hora?" en medio de la hoja
         obligaba a detenerse en lo único que no había que contestar. Acá se
         leen de un vistazo y se corrigen sólo si están mal. */
      '<div class="mgs-horaarriba">' +
        '<input type="text" inputmode="numeric" class="mgs-hora" id="mgsIni" ' +
          'value="' + hhmm(arranque) + '" aria-label="Hora de inicio" ' +
          'autocomplete="off" maxlength="5">' +
        '<span class="fl" aria-hidden="true">\u2192</span>' +
        '<input type="text" inputmode="numeric" class="mgs-hora" id="mgsFin" ' +
          'value="' + hhmm(cierre0) + '" aria-label="Hora de t\u00e9rmino" ' +
          'autocomplete="off" maxlength="5">' +
        '<span class="mgs-dur" id="mgsDur2"></span>' +
      '</div>' +
      /* 2026-12-03 · Primero QUÉ hiciste, después CÓMO te sentiste. Los drills
         van antes porque el jugador los tiene frescos y porque la sensación
         se responde mejor mirando lo que acaba de hacer. */
      '<div class="et">¿Qué drills hiciste?<i>opcional</i></div>' +
      '<div class="mgs-busca">' +
        '<input type="search" id="mgsBuscaDrill" autocomplete="off" ' +
          'placeholder="Escribe y te voy reduciendo la lista…" ' +
          'aria-label="Buscar un drill">' +
        '<div class="mgs-result" id="mgsResult" role="listbox"></div>' +
      '</div>' +
      '<div class="mgs-elegidos" id="mgsElegidos"></div>' +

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
      /* 2026-12-03 · La nota. Va al final y es opcional a propósito: el
         jugador acaba de entrenar y lo que se le queda es una sensación —
         "hoy me salió mirando la bola un segundo más" — que a la semana se
         le olvida. Un campo vacío no cuesta nada; el que lo necesita, lo usa. */
      '<div class="et">¿Algo que quieras recordar?<i>opcional</i></div>' +
      '<textarea class="mgs-libre" id="mgsNota" rows="2" ' +
        'placeholder="Lo que te funcionó, lo que sentiste, lo que quieres probar la próxima."></textarea>' +
      '<button class="mgs-ok" id="mgsIr">Guardar y cerrar</button>' +
      '<button class="mgs-sec" id="mgsNo">Seguir entrenando</button>' +
      '<div class="mgs-mal"></div>' +
      /* 2026-12-04 · Acá decía "Puedes dejar la sensación de control en
         blanco; la sesión se guarda igual". Era verdad, pero puesta justo
         bajo el botón de guardar invitaba a saltarse el único dato de la
         hoja que no se puede medir de otra forma. Sigue siendo opcional;
         ya no se anuncia. En una vuelta sí hay que avisar, porque ahí el
         botón va a reclamar. */
      (obligatoria
        ? '<div class="mgs-nota">En una vuelta la sensación de control es obligatoria.</div>'
        : ''),
      function (raiz) {
        var leerSSC = cablearSSC(raiz);
        var leerDrills = cablearBuscador(raiz, areas);
        var leerHoyos = esVuelta
          ? chips(raiz.querySelector('#mgsHoyos'),
              [{ id: '18', nombre: '18 hoyos' }, { id: '9', nombre: '9 hoyos' }], '18')
          : function () { return null; };
        /* La duracion sale de las dos horas y se pinta en vivo, igual que
           en la hoja de registrar algo ya hecho. */
        var leerDur = cablearHoras(raiz);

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
          /* Las horas se validan ANTES de deshabilitar el botón: si el
             término quedo antes del inicio no hay nada que guardar. */
          var d = leerDur();
          if (d !== null && d <= 0) {
            mostrarMal(raiz, 'La hora de término tiene que ser posterior a la de inicio.');
            return;
          }
          var b = this; b.disabled = true; b.textContent = 'Guardando…';
          var nota = (raiz.querySelector('#mgsNota') || {}).value || '';
          var elegidos = leerDrills();
          var c = await M.cerrar({ duracion_min: d ? Number(d) : null, ssc: ssc,
                                   vuelta: extra,
                                   notas: nota.trim() || null });
          /* Los drills se anotan DESPUÉS de cerrar: si el cierre falla no
             queremos dejar drills colgando de una sesión que sigue abierta. */
          if (c && elegidos.length) { try { await M.anotarDrills(s.id, elegidos); } catch (x) {} }
          if (!c) { mostrarMal(raiz, M.error() || 'No se pudo cerrar.');
                    b.disabled = false; b.textContent = 'Guardar y cerrar'; return; }
          cerrarHoja();
          if (AL_TERMINAR) AL_TERMINAR('cerrada', c, M.error());
        };
      });
  }

  /* 2026-12-03 · Acá vivía cercana(), que redondeaba la duración real al
     chip más parecido de DURACIONES. Las dos hojas preguntan ahora la hora
     de inicio y la de término, así que la duración es una resta exacta y no
     hay a qué redondearla. */


  /* ═══ 3 · ANOTAR UNA QUE YA PASÓ ═══
     El camino corto. "Hoy" y "Entrenamiento" vienen elegidos: con tocar la
     duración y Guardar alcanza. */
  /* 2026-12-03 · Esta hoja la abren TRES botones distintos del recuadro de
     Hoy: "Ya entrené" y "Ya jugué". El tipo llega desde el botón,
     así que ya no se pregunta adentro: el jugador dice qué hizo antes de
     entrar, que es como lo tiene en la cabeza.

     Y se fue "¿Cuánto duró?". Ahora se pregunta a qué hora empezó y a qué
     hora terminó, y la duración se calcula. Dos razones: el jugador se
     acuerda de las horas mejor que de los minutos, y con la hora la sesión
     cae en su lugar en Mi progreso en vez de a las 12 del día. */
  function abrirRegistro(opts) {
    opts = opts || {};
    var M = S(); if (!M) return;
    var modo = opts.modo || 'entrenamiento';

    var TITULOS = { entrenamiento: 'Ya entren\u00e9', vuelta: 'Ya jugu\u00e9', lab_test: 'Lab Test' };
    var SUBS = {
      entrenamiento: 'Para dejar anotada una sesi\u00f3n que ya hiciste. ' +
        'No hace falta que haya sido con drills del cat\u00e1logo.',
      vuelta: 'Para anotar una vuelta que ya jugaste, con su score y sus putts.',
      lab_test: 'Para anotar un Lab Test que ya hiciste.'
    };

    var hoy = new Date();
    /* Por defecto, una sesi\u00f3n que termin\u00f3 reci\u00e9n y dur\u00f3 una hora. */
    var fin = new Date(Math.round(hoy.getTime() / 300000) * 300000);
    var ini = new Date(fin.getTime() - 3600000);

    var h = '<h3>' + TITULOS[modo] + '</h3>' +
      '<div class="sub">' + SUBS[modo] + '</div>' +

      /* 2026-12-03 · Se fueron los atajos "Hoy / Ayer / <día>". El
         calendario nativo ya abre en hoy y muestra la semana completa, así
         que los atajos duplicaban tres de sus casillas y hacían dudar cuál
         manda. Queda una sola forma de elegir el día. */
      '<div class="et">\u00bfQu\u00e9 d\u00eda?</div>' +
      '<input type="date" class="mgs-campo" id="mgsFecha" value="' + fecha(hoy) +
        '" max="' + fecha(hoy) + '" aria-label="D\u00eda">' +

      '<div class="et">\u00bfA qu\u00e9 hora?</div>' +
      '<div class="mgs-horas">' +
        '<label>Empez\u00f3<input type="text" inputmode="numeric" class="mgs-hora" ' +
          'id="mgsIni" autocomplete="off" maxlength="5" value="' + hhmm(ini) + '"></label>' +
        '<label>Termin\u00f3<input type="text" inputmode="numeric" class="mgs-hora" ' +
          'id="mgsFin" autocomplete="off" maxlength="5" value="' + hhmm(fin) + '"></label>' +
        '<span class="mgs-dur" id="mgsDur2">1 h</span>' +
      '</div>';

    if (modo === 'vuelta') {
      h += '<div class="et">\u00bfQu\u00e9 vuelta?</div>' +
           '<div class="mgs-chips" id="mgsTipoVuelta"></div>' +
           bloqueVuelta();
    } else {
      h += '<div class="et">\u00bfQu\u00e9 trabajaste?<i>puedes marcar varias</i></div>' +
           '<div class="mgs-chips" id="mgsAreas"></div>';
    }

    /* 2026-12-04 · Esta hoja y la de terminar preguntan lo mismo, porque son
       lo mismo contado en momentos distintos: una sesión que acaba de pasar.
       Que una pidiera los drills y la nota y la otra no dejaba la mitad de
       los datos fuera según por dónde hubiera entrado el jugador. */
    h += '<div class="et">\u00bfQu\u00e9 drills hiciste?<i>opcional</i></div>' +
         '<div class="mgs-busca">' +
           '<input type="search" id="mgsBuscaDrill" autocomplete="off" ' +
             'placeholder="Escribe y te voy reduciendo la lista\u2026" ' +
             'aria-label="Buscar un drill">' +
           '<div class="mgs-result" id="mgsResult" role="listbox"></div>' +
         '</div>' +
         '<div class="mgs-elegidos" id="mgsElegidos"></div>' +
         '<div class="et">\u00bfAlgo que quieras recordar?<i>opcional</i></div>' +
         '<textarea class="mgs-libre" id="mgsNota" rows="2" ' +
           'placeholder="Lo que te funcion\u00f3, lo que sentiste, lo que quieres probar la pr\u00f3xima."></textarea>';

    h += '<button class="mgs-ok" id="mgsIr">Guardar</button>' +
         '<button class="mgs-sec" id="mgsNo">Cancelar</button>' +
         '<div class="mgs-mal"></div>';

    abrirHoja(h, function (raiz) {
      var cFecha = raiz.querySelector('#mgsFecha');
      var cIni = raiz.querySelector('#mgsIni');
      var cFin = raiz.querySelector('#mgsFin');
      var etDur = raiz.querySelector('#mgsDur2');

      var minutos = cablearHoras(raiz);

      var leerAreas = modo === 'vuelta' ? null
        : chipsVarias(raiz.querySelector('#mgsAreas'), M.AREAS, []);
      var leerHoyos = modo === 'vuelta'
        ? chips(raiz.querySelector('#mgsHoyos'),
            [{ id: '18', nombre: '18 hoyos' }, { id: '9', nombre: '9 hoyos' }], '18')
        : function () { return null; };
      var leerTipoV = modo === 'vuelta'
        ? chips(raiz.querySelector('#mgsTipoVuelta'),
            [{ id: 'vuelta_practica', nombre: 'De pr\u00e1ctica' },
             { id: 'vuelta_campeonato', nombre: 'De campeonato' }], 'vuelta_practica')
        : null;

      /* El buscador trae los drills de las áreas marcadas, y acá las áreas
         se eligen en la misma hoja. Se arma al primer toque en los chips y
         no antes: armarlo vacío pediría los 270 del catálogo completo, que
         es justo lo que el filtro por área evita. */
      var leerDrills = function () { return []; };
      var buscadorListo = false;
      function armarBuscador() {
        if (buscadorListo) return;
        var as = leerAreas ? leerAreas() : [];
        if (modo !== 'vuelta' && !as.length) return;
        buscadorListo = true;
        leerDrills = cablearBuscador(raiz, as);
      }
      var contAreas = raiz.querySelector('#mgsAreas');
      if (contAreas) contAreas.addEventListener('click', armarBuscador);
      /* En una vuelta no hay áreas que marcar: se arma de entrada con las
         cuatro, porque en una vuelta se juega todo. */
      if (modo === 'vuelta') { buscadorListo = true; leerDrills = cablearBuscador(raiz, []); }

      raiz.querySelector('#mgsNo').onclick = cerrarHoja;
      raiz.querySelector('#mgsIr').onclick = async function () {
        var m = minutos();
        if (m === null || m <= 0) {
          mostrarMal(raiz, 'La hora de t\u00e9rmino tiene que ser posterior a la de inicio.');
          return;
        }
        if (!cFecha.value) { mostrarMal(raiz, 'Falta el d\u00eda.'); return; }

        var b = this; b.disabled = true; b.textContent = 'Guardando\u2026';
        var datos = {
          fecha: cFecha.value + 'T' + (cIni.value || '12:00') + ':00',
          duracion_min: m,
          areas: leerAreas ? leerAreas() : [],
          tipo: modo === 'vuelta' ? leerTipoV() : (modo === 'lab_test' ? 'lab_test' : 'entrenamiento')
        };
        if (modo === 'vuelta') {
          var sc = leerNumero(raiz, 'mgsScore', 40, 200);
          var pu = leerNumero(raiz, 'mgsPutts', 0, 90);
          var pe = leerNumero(raiz, 'mgsPen', 0, 50);
          if (sc === undefined) { mostrarMal(raiz, 'Ese score no parece una vuelta. Entre 40 y 200.');
                                  b.disabled = false; b.textContent = 'Guardar'; return; }
          if (pu === undefined) { mostrarMal(raiz, 'Esos putts no cuadran. Entre 0 y 90.');
                                  b.disabled = false; b.textContent = 'Guardar'; return; }
          if (pe === undefined) { mostrarMal(raiz, 'Esas penalidades no cuadran. Entre 0 y 50.');
                                  b.disabled = false; b.textContent = 'Guardar'; return; }
          var ho = leerHoyos();
          datos.hoyos = ho ? Number(ho) : null;
          datos.score = sc; datos.putts = pu; datos.penalidades = pe;
        }

        var nota = (raiz.querySelector('#mgsNota') || {}).value || '';
        datos.notas = nota.trim() || null;

        var s = await M.registrar(datos);
        if (!s) { mostrarMal(raiz, M.error() || 'No se pudo guardar.');
                  b.disabled = false; b.textContent = 'Guardar'; return; }

        /* Igual que al terminar: los drills se anotan DESPUÉS, para que
           ninguno quede colgando de una sesión que no se guardó. */
        var elegidos = leerDrills();
        if (elegidos.length) { try { await M.anotarDrills(s.id, elegidos); } catch (x) {} }
        cerrarHoja();
        var areas = M._areasAPreguntar(s);
        if (areas.length && (modo === 'vuelta' || (s.areas || []).length)) {
          abrirSSCSuelta(s, areas);
        } else if (AL_TERMINAR) { AL_TERMINAR('registrada', s); }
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

  /* ═══ LA RUEDA DE HORA ═══
     Convierte un campo de texto HH:MM en una rueda de dos columnas, 24 horas,
     minutos de 5 en 5. Devuelve nada: trabaja sobre el campo que recibe.

     Por qué de 5 en 5: nadie se acuerda de que terminó a las 19:43, y 60
     filas por columna convierten la rueda en un scroll largo. Quien necesite
     el minuto exacto lo escribe, porque el campo sigue siendo editable. */
  function cablearRueda(campo) {
    if (!campo) return;
    var caja = null;

    function partes() {
      var m = /^\s*(\d{1,2})\s*:\s*(\d{1,2})\s*$/.exec(campo.value || '');
      if (!m) return { h: 12, m: 0 };
      return { h: Math.min(23, Math.max(0, Number(m[1]))),
               m: Math.min(59, Math.max(0, Number(m[2]))) };
    }
    function dosDig(n) { return ('0' + n).slice(-2); }

    function poner(h, mi) {
      campo.value = dosDig(h) + ':' + dosDig(mi);
      /* El mismo evento que dispara un tecleo: así cablearHoras() recalcula la
         duración sin tener que enterarse de que existe una rueda. */
      campo.dispatchEvent(new Event('input', { bubbles: true }));
    }

    function columna(clase, valores, actual) {
      return '<div class="mgs-col" data-c="' + clase + '">' +
             '<div class="pad"></div>' +
             valores.map(function (v) {
               return '<button type="button" data-v="' + v + '"' +
                      (v === actual ? ' class="on"' : '') + '>' + dosDig(v) + '</button>';
             }).join('') +
             '<div class="pad"></div></div>';
    }

    function abrir() {
      if (caja) { cerrar(); return; }
      var p = partes();
      var horas = [], mins = [];
      for (var i = 0; i < 24; i++) horas.push(i);
      for (var j = 0; j < 60; j += 5) mins.push(j);
      /* El minuto se redondea al múltiplo de 5 más cercano sólo para marcar
         cuál resaltar; el valor del campo no se toca hasta que se elija. */
      var mCerca = mins.reduce(function (a, b) {
        return Math.abs(b - p.m) < Math.abs(a - p.m) ? b : a;
      }, mins[0]);

      caja = document.createElement('div');
      caja.className = 'mgs-rueda on';
      caja.innerHTML = columna('h', horas, p.h) +
                       '<span class="mgs-sep">:</span>' +
                       columna('m', mins, mCerca);
      campo.parentNode.appendChild(caja);

      /* Debajo del campo, y pegada a su borde izquierdo. */
      caja.style.left = campo.offsetLeft + 'px';
      caja.style.top = (campo.offsetTop + campo.offsetHeight + 6) + 'px';

      /* Cada columna arranca mostrando el valor actual en el centro. */
      caja.querySelectorAll('.mgs-col').forEach(function (col) {
        var on = col.querySelector('button.on');
        if (on) col.scrollTop = on.offsetTop - col.clientHeight / 2 + on.offsetHeight / 2;
      });

      caja.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-v]'); if (!b) return;
        var col = b.closest('.mgs-col');
        col.querySelectorAll('button').forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
        var h = caja.querySelector('.mgs-col[data-c="h"] button.on');
        var mi = caja.querySelector('.mgs-col[data-c="m"] button.on');
        poner(Number(h ? h.getAttribute('data-v') : 0),
              Number(mi ? mi.getAttribute('data-v') : 0));
      });
    }

    function cerrar() {
      if (!caja) return;
      caja.parentNode.removeChild(caja);
      caja = null;
    }

    campo.addEventListener('click', abrir);
    campo.addEventListener('blur', function () {
      /* El blur llega antes que el click de la rueda, así que se espera un
         momento: si no, elegir una hora cerraría la rueda sin elegir nada. */
      setTimeout(function () {
        if (caja && !caja.contains(document.activeElement)) cerrar();
      }, 180);
    });
    /* Escribir a mano también vale, y normaliza al salir: "9:5" queda 09:05. */
    campo.addEventListener('change', function () {
      var p = partes();
      campo.value = dosDig(p.h) + ':' + dosDig(p.m);
    });
  }

  /* Lee las dos horas de una hoja, pinta la duracion en vivo y la devuelve
     en minutos. Devuelve null si falta una hora, y un numero negativo o
     cero si el termino quedo antes del inicio: quien llama decide si eso
     es un error que hay que mostrar.

     Esta misma funcion la usan la hoja de terminar y la de registrar algo
     ya hecho, para que la duracion se calcule igual en las dos. */
  function cablearHoras(raiz) {
    var cIni = raiz.querySelector('#mgsIni');
    var cFin = raiz.querySelector('#mgsFin');
    var et   = raiz.querySelector('#mgsDur2');
    if (!cIni || !cFin) return function () { return null; };

    function minutos() {
      var a = (cIni.value || '').split(':'), b = (cFin.value || '').split(':');
      if (a.length < 2 || b.length < 2) return null;
      return (Number(b[0]) * 60 + Number(b[1])) - (Number(a[0]) * 60 + Number(a[1]));
    }
    function pintar() {
      if (!et) return;
      var m = minutos();
      if (m === null) { et.textContent = ''; et.classList.remove('mal'); return; }
      /* Una sesion que cruza la medianoche no existe en golf: si el fin
         queda antes del inicio, es que el jugador se equivoco. */
      if (m <= 0) { et.textContent = 'revisa las horas'; et.classList.add('mal'); return; }
      et.classList.remove('mal');
      var hh = Math.floor(m / 60), mm = m % 60;
      et.textContent = (hh ? hh + ' h' : '') + (hh && mm ? ' ' : '') + (mm ? mm + ' min' : '');
    }
    cablearRueda(cIni);
    cablearRueda(cFin);
    cIni.addEventListener('input', pintar);
    cFin.addEventListener('input', pintar);
    pintar();
    return minutos;
  }

  /* La hora en HH:MM para un <input type="time">. La usan las dos hojas
     que preguntan horas: la de registrar algo ya hecho y la de terminar. */
  function hhmm(d) {
    return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }

  function fecha(d) {
    return d.getFullYear() + '-' +
           String(d.getMonth() + 1).padStart(2, '0') + '-' +
           String(d.getDate()).padStart(2, '0');
  }
  /* 2026-12-03 · Acá vivía diaSemana(), que nombraba el tercer atajo de fecha
     ("Hoy / Ayer / Martes"). Esos atajos se fueron: el calendario nativo ya
     abre en hoy y muestra la semana, así que los duplicaba. */


  window.MGL_SESION_UI = {
    VERSION: VERSION,
    inicio: abrirInicio,
    cierre: abrirCierre,
    registro: abrirRegistro,
    cerrar: cerrarHoja,
    alTerminar: function (fn) { AL_TERMINAR = fn; },
    /* puras, para probarlas */
    _fecha: fecha,

    /* 2026-12-05 · La hoja, para que otros módulos abran una igual en vez de
       inventarse la suya. La captura del Lab Test vive en mgl-labtest-ui.js
       porque es larga, pero tiene que verse y cerrarse exactamente como las
       demás: mismo fondo, mismo Escape, mismo botón de error. */
    _hoja: {
      abrir: abrirHoja,
      cerrar: cerrarHoja,
      horas: cablearHoras,
      rueda: cablearRueda,
      hhmm: hhmm,
      fecha: fecha,
      mal: mostrarMal,
      esc: esc
    }
  };
})();
