/* ───────────────────────────────────────────────────────────────────────────
   MGL · MARCO DE LA APLICACIÓN
   Versión: 1.0 · 2026-12-03

   QUÉ ES
   El header, la barra de pestañas y el menú del perfil, en un solo lugar, para
   las seis páginas con sesión. Antes cada página llevaba su propia copia del
   header y por eso se desviaron: el dashboard tenía la navegación que
   decidimos y las otras cinco seguían con el menú viejo del sitio web.

   OJO CON EL NOMBRE: /js/mgl-marco.js es de CoachYard y no se toca. Este es
   otro archivo, para MyGolfLab.

   LAS CUATRO PESTAÑAS
   Hoy · MyLab · MySwing · Biblioteca. Son los nombres de la familia de marca
   que se eligió el 3 de diciembre: MyLab y MySwing van en inglés los dos,
   porque mezclar "MyLab" con "Mi swing" es la misma construcción en dos
   idiomas y se lee como descuido.

   QUÉ HACE, EN CONCRETO
   · Reescribe el contenido de #siteHeader: logo, las cuatro pestañas con la
     activa marcada, la píldora de Coaches y la inicial del usuario.
   · El logo lleva a Hoy cuando hay sesión, y a la portada cuando no.
   · La inicial abre el menú del perfil, con el correo con el que entraste y
     "Cerrar sesión" abajo y separado.
   · En teléfono agrega la barra de pestañas abajo, igual en las seis páginas.
     Hasta hoy solo el dashboard la tenía: al tocar "Entrenar" desde ahí
     llegabas a una página sin barra, y la navegación desaparecía.

   POR QUÉ NO REESCRIBE EL HEADER ENTERO
   Reemplaza el CONTENIDO de #siteHeader y reutiliza las clases que cada
   página ya tiene (.logo, .nav-links, .nav-auth). Así cada página conserva su
   propio CSS y este archivo no tiene que traer una hoja de estilos que pelee
   con seis. Lo único que trae de estilo es lo que no existe en ninguna: el
   menú del perfil y la barra de abajo.

   LA SESIÓN SE LEE DOS VECES, A PROPÓSITO
   Primero del token en localStorage, que es inmediato y evita que el header
   parpadee del estado "visitante" al estado "con sesión". Después se confirma
   contra Supabase, que es la verdad. Si no coinciden, manda la segunda.
   ─────────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var VERSION = '1.0';
  var SB_KEY  = 'sb-yulpqupmftdjbepqiscs-auth-token';
  var SB_URL  = 'https://yulpqupmftdjbepqiscs.supabase.co';
  var SB_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl1bHBxdXBtZnRkamJlcHFpc2NzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQxNDA0NjYsImV4cCI6MjA4OTcxNjQ2Nn0.e-8SEni5uxUoigXCkVM2VYm7UrHYxxVl7hPsUrZvYao';

  /* Las cuatro, en orden. `ruta` es la página; `coincide` dice qué direcciones
     marcan esa pestaña como activa (el historial cuelga del perfil, no de una
     pestaña, así que no marca ninguna). */
  var PESTANAS = [
    { id: 'hoy',    nombre: 'Hoy',        ruta: '/es/dashboard.html', coincide: ['/es/dashboard.html'] },
    { id: 'mylab',  nombre: 'MyLab',      ruta: '/es/training.html',  coincide: ['/es/training.html'] },
    { id: 'myswing',nombre: 'MySwing',    ruta: '/es/coach-ai.html',  coincide: ['/es/coach-ai.html'] },
    { id: 'biblio', nombre: 'Biblioteca', ruta: '/es/library.html',   coincide: ['/es/library.html'] }
  ];

  /* El menú del perfil. `url` manda a otra página; sin `url`, es una sección
     del propio perfil (mgl-perfil-vitrina.js rutea por hash). */
  /* 2026-12-03 · De ocho entradas a tres. El criterio: acá va lo que es de
     tu CUENTA y se mira poco. Lo que es de tu golf vive en el producto.
       · Mi historial         → pasó a ser "Mi progreso", con su puerta en Hoy.
       · Cómo grabar          → sólo sirve al momento de grabar: vive en
                                MySwing y MyLab, y queda como artículo en Ayuda.
       · Apariencia           → es un interruptor, no una sección: va abajo.
       · Borrar mi cuenta     → una acción destructiva no va en la navegación:
                                vive al fondo de la página del perfil.
     Datos va primero a propósito: es la única que mejora el producto. */
  /* 2026-12-03 · Ninguna fila es una etiqueta pelada: cada una lleva una
     segunda línea que muestra su valor actual o dice qué gana el jugador al
     tocarla. Un índice no informa; esto sí. `pie` se calcula en pintar(),
     porque depende de los datos del jugador. */
  var MENU = [
    { t: 'Mi ficha',              url: '/es/profile.html#datos', pie: 'ficha' },
    { t: 'Mi plan y facturación', url: '/es/profile.html#plan',  pie: 'plan' },
    { t: 'Ayuda y contacto',      url: '/es/profile.html#ayuda',
      pie: function () { return 'Te contesta una persona'; } }
  ];

  var ICONOS = {
    hoy: '<svg viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M3 8.5L10 3l7 5.5V16a1 1 0 0 1-1 1h-3.5v-5h-5v5H4a1 1 0 0 1-1-1z"/></svg>',
    mylab: '<svg viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 18V2.5"/><path d="M6 3.2h8.2l-2.4 3 2.4 3H6"/><path d="M3.5 18h5"/></svg>',
    myswing: '<svg viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M2.5 6.5a1.5 1.5 0 0 1 1.5-1.5h2l1.2-1.6h4.6L13 5h3a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 16 16H4a1.5 1.5 0 0 1-1.5-1.5z"/><circle cx="10" cy="10.3" r="2.9"/></svg>',
    biblio: '<svg viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><rect x="2.5" y="4" width="15" height="12" rx="2"/><path d="M8.6 7.9l4 2.1-4 2.1z" fill="currentColor" stroke="none"/></svg>'
  };

  var S = { sesion: null, perfil: null, pintado: false };

  function $(s, r) { return (r || document).querySelector(s); }
  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function ruta() {
    var p = location.pathname;
    return p.replace(/\/index\.html$/, '/');
  }

  function activa() {
    var p = ruta();
    for (var i = 0; i < PESTANAS.length; i++) {
      if (PESTANAS[i].coincide.indexOf(p) > -1) return PESTANAS[i].id;
    }
    return null;
  }

  /* Hay sesión según el token guardado. Inmediato y sin red: sirve para
     pintar sin parpadeo. No es la verdad; la verdad llega después. */
  function haySesionRapido() {
    try { return !!localStorage.getItem(SB_KEY); } catch (e) { return false; }
  }

  function iniciales(n) {
    var p = String(n || '').trim().split(/\s+/).filter(Boolean);
    if (!p.length) return 'MG';
    if (p.length === 1) return p[0][0].toUpperCase();
    return (p[0][0] + p[1][0]).toUpperCase();
  }

  function nombreDe(u) {
    var m = (u && u.user_metadata) || {};
    return (S.perfil && S.perfil.full_name) || m.full_name ||
           [m.first_name, m.last_name].filter(Boolean).join(' ') ||
           ((u && u.email) || '').split('@')[0] || 'Jugador';
  }

  /* La segunda línea de cada entrada del menú. Si el dato todavía no se
     pudo leer devuelve vacío: la fila se dibuja sin ella en vez de inventar.

     La ficha son seis: los cinco de hoy más "¿juegas torneos?", que entra
     porque de ella depende la semana de torneo del Plan Pro. */
  var CAMPOS_FICHA = ['mano_dominante', 'handicap', 'anos_jugando',
                      'objetivo', 'frecuencia', 'juega_torneos'];

  function pieDe(m) {
    if (typeof m.pie === 'function') return m.pie();
    var p = S.perfil;
    if (!p) return '';

    if (m.pie === 'ficha') {
      var n = 0;
      CAMPOS_FICHA.forEach(function (k) {
        if (p[k] !== null && p[k] !== undefined && p[k] !== '') n++;
      });
      return 'Completa ' + n + ' de ' + CAMPOS_FICHA.length;
    }

    if (m.pie === 'plan') {
      var nom = planDe();
      if (!nom) return '';
      if (!p.pro_expires_at) return nom;
      var f = new Date(p.pro_expires_at);
      if (isNaN(f.getTime())) return nom;
      var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
                   'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
      return nom + ' · renueva el ' + f.getDate() + ' de ' + MESES[f.getMonth()];
    }
    return '';
  }

  function planDe() {
    var p = String((S.perfil && S.perfil.plan) || '').toLowerCase();
    if (p === 'pro' || p === 'elite') return 'Plan Pro';
    if (p === 'base' || p === 'basico' || p === 'free') return 'Plan Base';
    return null;
  }

  /* ── El CSS que ninguna página tiene ────────────────────────────────────── */
  var CSS = ''
    /* 2026-12-03 · Las pestañas las dimensionaba cada página por su cuenta:
       13px en el dashboard, 15px en cuatro, 20px en la Biblioteca. Quedaban
       chicas y apretadas en un header de 1360px, ocupando apenas un cuarto.
       Como el marco es el dueño de las pestañas, también les pone el tamaño,
       y así son iguales en las seis. */
    + '#siteHeader .nav-links{gap:38px!important}'
    + '#siteHeader .nav-links a{font-size:18px!important;letter-spacing:.085em!important;'
    + 'font-family:"Barlow Condensed",sans-serif!important;font-weight:600!important}'

    /* el menú del perfil */
    + '.mgm-av{position:relative}'
    /* El ">" importa: sin él esta regla también agarraba al interruptor de
       apariencia, que es un <button> dentro del menú, y lo dejaba redondo
       de 36px con el texto cortado. */
    + '.mgm-av > button{width:36px;height:36px;border-radius:50%;cursor:pointer;'
    + 'background:var(--teal-dim,#15211f);border:1px solid var(--border-mid,#2a5f58);'
    + 'display:grid;place-items:center;padding:0;overflow:hidden;'
    + 'font-family:"Barlow Condensed",sans-serif;font-weight:700;font-size:13px;'
    + 'color:var(--teal,#2dd4bf)}'
    + '.mgm-av > button img{width:100%;height:100%;object-fit:cover;display:block}'
    + '.mgm-menu{position:absolute;right:0;top:46px;width:286px;z-index:2000;'
    + 'background:var(--bg-card,#111);border:1px solid var(--border-mid,#2e2e2e);'
    + 'border-radius:16px;overflow:hidden;box-shadow:0 18px 50px rgba(0,0,0,.55);'
    + 'display:none;text-align:left}'
    + '.mgm-menu.on{display:block}'
    + '.mgm-menu a{display:flex;align-items:center;gap:10px;padding:11px 16px;font-size:13.5px;'
    + 'color:var(--text,#f4f4f4);text-decoration:none;border-top:1px solid rgba(255,255,255,.04)}'
    + '.mgm-menu a:hover{background:var(--bg-elevated,#171717)}'
    + '.mgm-menu a .d{color:var(--text-muted,#5e5e5e);font-size:10px;flex:none}'
    + '.mgm-menu a .ch{margin-left:auto;color:var(--text-muted,#5e5e5e);opacity:.6;font-size:15px}'
    /* la segunda línea: el valor actual, o qué gana al tocarla */
    + '.mgm-menu a .tx{flex:1;line-height:1.3}'
    + '.mgm-menu a .sub{display:block;font-size:12px;color:var(--text-muted,#8a8a8a);'
    + 'margin-top:1px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
    /* los rótulos de grupo */
    + '.mgm-gr{font-family:"Barlow Condensed",sans-serif;font-weight:600;font-size:10px;'
    + 'letter-spacing:.17em;text-transform:uppercase;color:var(--text-muted,#777);'
    + 'padding:14px 16px 6px}'
    + '.mgm-gr2{border-top:1px solid rgba(255,255,255,.04);margin-top:2px}'
    /* La cabecera también es <a>, así que gana a .mgm-menu a por especificidad
       y vuelve a ser un bloque en vez de una fila. */
    + '.mgm-menu a.mgm-cab{display:block;padding:15px 16px 13px;border-top:none;'
    + 'border-bottom:1px solid var(--border,#242424)}'
    + '.mgm-cab .nm{font-family:"Barlow Condensed",sans-serif;font-weight:700;font-size:16px;'
    + 'line-height:1.15;color:var(--text,#f4f4f4)}'
    + '.mgm-cab .ml{font-size:11.5px;color:var(--text-muted,#8a8a8a);margin-top:2px;'
    + 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
    + '.mgm-cab .pl{display:inline-block;margin-top:6px;font-family:"Barlow Condensed",sans-serif;'
    + 'font-weight:600;font-size:9px;letter-spacing:.12em;text-transform:uppercase;'
    + 'color:var(--gold,#D4C5A9);border:1px solid rgba(212,197,169,.3);border-radius:20px;padding:2px 8px}'
    + '.mgm-cab .ir{margin-top:9px;font-size:12px;color:var(--teal,#2ED3B7)}'
    + '.mgm-cab .ir span{margin-left:3px}'
    /* Apariencia es un interruptor, no una sección: un toque en vez de tres. */
    + '.mgm-tema{display:flex;align-items:center;gap:10px;width:100%;padding:11px 16px;'
    + 'font-size:13.5px;font-family:inherit;color:var(--text,#f4f4f4);background:none;'
    + 'border:none;border-top:1px solid rgba(255,255,255,.04);cursor:pointer;text-align:left}'
    + '.mgm-tema:hover{background:var(--bg-elevated,#171717)}'
    + '.mgm-tema .d{color:var(--text-muted,#5e5e5e);font-size:10px;flex:none}'
    + '.mgm-tema .sw{margin-left:auto;width:34px;height:19px;border-radius:19px;flex:none;'
    + 'background:var(--border-mid,#2e2e2e);position:relative;transition:background .18s ease}'
    + '.mgm-tema .sw i{position:absolute;top:2px;left:2px;width:15px;height:15px;border-radius:50%;'
    + 'background:var(--text-muted,#8a8a8a);transition:transform .18s ease,background .18s ease}'
    + '.mgm-tema.claro .sw{background:var(--teal,#2ED3B7)}'
    + '.mgm-tema.claro .sw i{transform:translateX(15px);background:#0a0a0a}'
    + '.mgm-salir{border-top:1px solid var(--border-mid,#2e2e2e)!important;'
    + 'color:var(--text-muted,#8a8a8a)!important}'
    + '.mgm-salir .d{color:#C85A4A!important}'

    /* la barra de abajo, en teléfono */
    + '#mglTabs{position:fixed;left:0;right:0;bottom:0;height:62px;z-index:1500;'
    + 'background:var(--bg-elevated,#0d0d0d);border-top:1px solid var(--border,#242424);'
    + 'display:none;grid-template-columns:repeat(4,1fr);align-items:center;padding-bottom:7px}'
    + '#mglTabs a{text-align:center;text-decoration:none;'
    + 'font-family:"Barlow Condensed",sans-serif;font-weight:600;font-size:9.5px;'
    + 'letter-spacing:.09em;text-transform:uppercase;color:var(--text-muted,#5e5e5e)}'
    + '#mglTabs a.on{color:var(--teal,#2dd4bf)}'
    + '#mglTabs a span{display:block;margin-bottom:3px;line-height:0}'
    /* 2026-12-03 · La barra de abajo aparecía por ANCHO, así que una ventana
       de computador angosta se quedaba sin las pestañas arriba y con una
       barra abajo, donde no hay pulgar que la alcance. Ahora depende del
       puntero: `pointer:coarse` es un dedo, `fine` es un ratón o un trackpad.
       En el teléfono sigue abajo, que es lo que hace una app; en el Safari
       angosto las pestañas se quedan arriba, en el header. */
    + '@media(max-width:899px) and (pointer:coarse){'
    +   '#mglTabs{display:grid}'
    +   'body{padding-bottom:62px}'
    /* en teléfono las pestañas están abajo: el menú plegable de arriba sobra */
    +   '#siteHeader .nav-links{display:none!important}'
    +   '#siteHeader .hamburger{display:none!important}'
    +   '#siteHeader .nav-collapse{display:contents!important;position:static!important;'
    +     'max-height:none!important;background:none!important;border:none!important;padding:0!important}'
    +   '#siteHeader .nav-auth{grid-column:3!important;justify-self:end!important;'
    +     'flex-direction:row!important;align-items:center!important;gap:10px!important;padding-top:0!important}'
    +   '#siteHeader .prod-switch{display:none}'  /* en teléfono no cabe el puente a Coaches */
    + '}'

    /* Con ratón y poco ancho las cuatro pestañas se quedan arriba, pero a
       18px no caben junto al logo y la inicial: se achican y se juntan. */
    + '@media(max-width:1100px) and (pointer:fine){'
    +   '#siteHeader .nav-links{gap:20px!important}'
    +   '#siteHeader .nav-links a{font-size:15px!important}'
    +   '#siteHeader .prod-switch{display:none}'
    + '}'
    + '@media(max-width:820px) and (pointer:fine){'
    +   '#siteHeader .nav-links{gap:13px!important}'
    +   '#siteHeader .nav-links a{font-size:13px!important;letter-spacing:.04em!important}'
    + '}';

  function inyectarCSS() {
    if ($('#mgmCSS')) return;
    var st = document.createElement('style');
    st.id = 'mgmCSS';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  /* ── El dibujo ──────────────────────────────────────────────────────────── */

  function pintarHeader() {
    var h = $('#siteHeader');
    if (!h) return;

    var con = !!S.sesion;
    var act = activa();

    /* El logo: a Hoy con sesión, a la portada sin ella. Hasta hoy llevaba
       siempre a la portada, así que un jugador con plan se salía de la
       aplicación sin darse cuenta. */
    var logo = $('.logo', h);
    if (logo) logo.setAttribute('href', con ? '/es/dashboard.html' : '/es/index.html');

    var ul = $('.nav-links', h);
    if (ul) {
      ul.innerHTML = con
        ? PESTANAS.map(function (p) {
            return '<li><a href="' + p.ruta + '"' + (p.id === act ? ' class="active"' : '') +
                   '>' + esc(p.nombre) + '</a></li>';
          }).join('')
        : '<li><a href="/es/index.html">Inicio</a></li>' +
          '<li><a href="/es/pricing.html">Planes</a></li>' +
          '<li><a href="/es/about.html">Quiénes Somos</a></li>';
    }

    var auth = $('.nav-auth', h) || $('#header-auth', h);
    if (!auth) return;

    if (!con) {
      auth.innerHTML =
        '<a href="/es/login.html" class="btn-outline">Iniciar Sesión</a>' +
        '<a href="/es/login.html" class="btn-primary">Únete</a>';
      return;
    }

    var u = S.sesion.user || {};
    var nombre = nombreDe(u);
    var avatar = (S.perfil && S.perfil.avatar_url) ||
                 ((u.user_metadata || {}).avatar_url) || '';
    var plan = planDe();

    /* La píldora de Coaches NO se dibuja acá: ya la inyecta
       js/mgl-products.js, que además sabe si el usuario es coach y a dónde
       mandarlo. Poner otra era duplicarla, y así se vio: salían las dos. */
    auth.innerHTML =
      '<div class="mgm-av">' +
        '<button id="mgmAvatar" aria-haspopup="true" aria-expanded="false" title="' + esc(nombre) + '">' +
          (avatar ? '<img src="' + esc(avatar) + '" alt="">' : esc(iniciales(nombre))) +
        '</button>' +
        '<div class="mgm-menu" id="mgmMenu" role="menu">' +
          /* La cabecera es un enlace al perfil, que es la versión completa de
             esto y donde están los logros. Lleva el "ver mi perfil" escrito
             porque un nombre no se ve como un enlace y nadie lo descubre. */
          '<a class="mgm-cab" href="/es/profile.html">' +
            '<div class="nm">' + esc(nombre) + '</div>' +
            (u.email ? '<div class="ml">' + esc(u.email) + '</div>' : '') +
            (plan ? '<span class="pl">' + esc(plan) + '</span>' : '') +
            '<div class="ir">Ver mi perfil y mis logros <span>&rsaquo;</span></div>' +
          '</a>' +
          '<div class="mgm-gr">Mi cuenta</div>' +
          MENU.map(function (m) {
            var sub = pieDe(m);
            return '<a href="' + m.url + '"><span class="d">&#9671;</span>' +
                   '<span class="tx">' + esc(m.t) +
                   (sub ? '<span class="sub">' + esc(sub) + '</span>' : '') +
                   '</span><span class="ch">&rsaquo;</span></a>';
          }).join('') +
          '<div class="mgm-gr mgm-gr2">Esta pantalla</div>' +
          '<button type="button" class="mgm-tema" id="mgmTema" role="menuitem">' +
            '<span class="d">&#9671;</span><span class="tx">Apariencia</span>' +
            '<span class="sw"><i></i></span>' +
          '</button>' +
          '<a href="#" class="mgm-salir" data-logout><span class="d">&#9671;</span>Cerrar sesión</a>' +
        '</div>' +
      '</div>';

    cablearMenu();
  }

  function cablearMenu() {
    var b = $('#mgmAvatar'), m = $('#mgmMenu');
    if (!b || !m) return;

    b.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      var abierto = m.classList.toggle('on');
      b.setAttribute('aria-expanded', abierto ? 'true' : 'false');
    });

    document.addEventListener('click', function (e) {
      if (!m.classList.contains('on')) return;
      if (m.contains(e.target) || b.contains(e.target)) return;
      m.classList.remove('on');
      b.setAttribute('aria-expanded', 'false');
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && m.classList.contains('on')) {
        m.classList.remove('on');
        b.setAttribute('aria-expanded', 'false');
      }
    });

    /* 2026-12-03 · El marco escribía "Cerrar sesión" pero no la cableaba:
       se apoyaba sin saberlo en el pintor viejo de cada página, que hacía
       un querySelectorAll('[data-logout]'). Al retirar esos pintores la
       salida habría dejado de funcionar, así que el marco se hace cargo. */
    var salir = $('[data-logout]', m);
    if (salir) salir.addEventListener('click', cerrarSesion);

    cablearTema();
  }

  /* El interruptor claro/oscuro. Se apoya en window.MGLTema, que es quien
     guarda la preferencia y la aplica; acá sólo se refleja y se alterna. */
  function cablearTema() {
    var b = $('#mgmTema');
    if (!b) return;

    function pintar() {
      var T = window.MGLTema;
      var claro = T ? T.efectivo() === 'claro'
                    : document.documentElement.getAttribute('data-theme') === 'light';
      b.classList.toggle('claro', claro);
      b.setAttribute('aria-pressed', claro ? 'true' : 'false');
      var tx = $('.tx', b);
      if (tx) tx.textContent = claro ? 'Modo claro' : 'Modo oscuro';
    }

    b.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      var T = window.MGLTema;
      if (!T) return;
      T.set(T.efectivo() === 'claro' ? 'oscuro' : 'claro');
      pintar();
    });

    /* Si el tema cambia desde otra parte (otra pestaña del navegador, o el
       sistema con la preferencia en automático), el interruptor se entera. */
    window.addEventListener('mgl-tema', pintar);
    pintar();
  }

  async function cerrarSesion(e) {
    if (e) e.preventDefault();
    var c = cliente();
    if (c) { try { await c.auth.signOut(); } catch (x) {} }
    /* Se limpia a mano por si el cliente no estaba: así el pintado rápido
       de la próxima página no cree que todavía hay sesión. */
    try {
      for (var i = localStorage.length - 1; i >= 0; i--) {
        var k = localStorage.key(i);
        if (k && k.indexOf('sb-') === 0 && k.indexOf('-auth-token') > 0) {
          localStorage.removeItem(k);
        }
      }
    } catch (x) {}
    window.location.href = '/es/index.html';
  }

  function pintarTabs() {
    if (!S.sesion) return;
    if ($('#mglTabs')) return;

    var act = activa();
    var n = document.createElement('nav');
    n.id = 'mglTabs';
    n.innerHTML = PESTANAS.map(function (p) {
      return '<a href="' + p.ruta + '"' + (p.id === act ? ' class="on"' : '') + '>' +
             '<span>' + ICONOS[p.id] + '</span>' + esc(p.nombre) + '</a>';
    }).join('');
    document.body.appendChild(n);
  }

  /* El dashboard trae su propia barra de abajo en el HTML. Con la del marco
     quedarían dos, así que la suya se retira: el marco es el único dueño. */
  function retirarBarraVieja() {
    var vieja = document.querySelector('nav.tabs');
    if (vieja && vieja.id !== 'mglTabs') vieja.remove();
  }

  /* ── La sesión ──────────────────────────────────────────────────────────── */

  /* Mismo criterio que mgl-dash-datos.js: se reutiliza el cliente que la
     página ya tenga y, si no hay ninguno, se crea uno y se deja en window.sb
     para que el siguiente módulo no abra un tercero.

     Hacía falta: solo profile.html expone su cliente, así que en las otras
     cinco el marco se quedaba sin confirmar la sesión y el menú salía sin
     nombre, sin correo y sin plan. */
  function cliente() {
    var cand = [window.MGL_SB, window.sb, window.supabaseClient, window._sb];
    for (var i = 0; i < cand.length; i++) {
      if (cand[i] && typeof cand[i].from === 'function' && cand[i].auth) return cand[i];
    }
    if (window.supabase && typeof window.supabase.createClient === 'function') {
      window.sb = window.supabase.createClient(SB_URL, SB_ANON);
      return window.sb;
    }
    return null;
  }

  async function confirmar() {
    var c = cliente();
    if (!c) return;
    try {
      var r = await c.auth.getSession();
      var ses = r && r.data ? r.data.session : null;
      if (!ses) { S.sesion = null; pintarHeader(); return; }

      S.sesion = ses;
      try {
        var p = await c.from('profiles')
          /* Los cinco de la ficha vienen en la misma consulta: la segunda
             línea del menú dice cuántos faltan, y una consulta más por eso
             sería cara para un menú que se abre de vez en cuando. */
          .select('plan, full_name, avatar_url, pro_expires_at, ' +
                  'mano_dominante, handicap, anos_jugando, objetivo, frecuencia, juega_torneos')
          .eq('id', ses.user.id).maybeSingle();
        if (!p.error && p.data) S.perfil = p.data;
      } catch (e) {}

      pintarHeader();
      pintarTabs();
      retirarBarraVieja();
    } catch (e) { /* se queda lo pintado rápido */ }
  }

  function arrancar() {
    inyectarCSS();

    /* Pintado rápido: con el token basta para no parpadear. El nombre y el
       plan llegan con la confirmación. */
    if (haySesionRapido()) {
      S.sesion = { user: {} };
      pintarHeader();
      pintarTabs();
      retirarBarraVieja();
    } else {
      pintarHeader();
    }
    S.pintado = true;

    confirmar();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', arrancar);
  } else {
    arrancar();
  }

  window.MGL_MARCO_APP = {
    version: VERSION,
    pestanas: PESTANAS,
    menu: MENU,
    _activa: activa,
    _iniciales: iniciales,
    _estado: S,
    _pintar: pintarHeader
  };
})();
