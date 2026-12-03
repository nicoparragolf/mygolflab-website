/* ───────────────────────────────────────────────────────────────────────────
   MGL · PERFIL · VITRINA Y SECCIONES
   Versión: 1.0 · 2026-12-02

   QUÉ ES
   La pantalla de entrada al perfil, según el mockup aprobado: cabecera,
   rachas, logros, lo mejor tuyo, récords, en qué entrenas, y el menú.
   Y el ruteo por hash de las secciones que cuelgan de ahí.

   POR QUÉ UN MÓDULO Y NO REESCRIBIR LA PÁGINA
   es/profile.html ya tiene el formulario de datos del jugador funcionando, con
   su guardado probado. Reescribir la página entera para agregar una vitrina
   arriba sería arriesgar lo que ya anda. Así que la vitrina entra como módulo
   con su CSS, y el formulario de siempre pasa a vivir detrás de #datos.

   EL RUTEO, Y POR QUÉ IMPORTA MÁS DE LO QUE PARECE
   auth-guard manda a /es/profile.html?redirect=…#plan a cualquiera sin plan
   activo. Antes mandaba a /es/upgrade.html, que no existe: era un 404. El
   ancla #plan tiene que resolver a una sección de verdad, y la de plan es la
   única que además lee el ?redirect= para devolver al usuario a donde iba.

   LO QUE NO SE MUESTRA SI NO HAY DATO
   Un récord sin fuente se dibuja en gris con su motivo, nunca con un número
   de relleno. Un logro bloqueado se dibuja con su condición, porque lo que
   motiva es el que falta. Las dos reglas vienen de decisiones ya tomadas.
   ─────────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var VERSION = '1.0';

  /* Las secciones que viven en el DOM de la página, no acá. */
  var EXTERNAS = { datos: 'app', apariencia: 'zonaTema', cuenta: 'zonaCuenta' };

  var S = { datos: null, logros: null, ventana: 'siempre', seccion: '' };

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function iniciales(n) {
    return String(n || '').trim().split(/\s+/).filter(Boolean).slice(0, 2)
      .map(function (w) { return w[0].toUpperCase(); }).join('') || 'MG';
  }
  function nombrePlan(p) {
    var x = String(p || '').trim().toLowerCase();
    if (x === 'pro') return 'Plan Pro';
    if (x === 'base' || x === 'basico' || x === 'free') return 'Plan Base';
    return 'Plan Base';
  }

  /* ── CSS propio ──────────────────────────────────────────────────────────
     Usa las variables del sitio (--teal, --gold, --bg-card…) para que el modo
     claro de mgl-tema.js lo siga sin tocar nada acá. */
  var CSS = ''
    /* 2026-12-03 · 620px era un ancho de teléfono estirado: en un monitor
       la columna quedaba flaca al lado del dashboard, que está a 880. */
    + '#vitrina{max-width:880px;margin:0 auto;padding:0 16px 64px}'
    + '.mgv-hide{display:none!important}'

    /* cabecera */
    + '.mgv-cab{display:flex;align-items:center;gap:14px;padding:22px 0 18px}'
    + '.mgv-av{width:58px;height:58px;border-radius:50%;flex:none;background:var(--teal-dim);'
    + 'border:1px solid var(--border-mid);display:grid;place-items:center;overflow:hidden}'
    + '.mgv-av img{width:100%;height:100%;object-fit:cover}'
    + '.mgv-av span{font-family:"Barlow Condensed",sans-serif;font-weight:700;font-size:21px;color:var(--teal)}'
    + '.mgv-id{min-width:0;flex:1}'
    + '.mgv-nom{font-family:"Barlow Condensed",sans-serif;font-weight:700;font-size:22px;line-height:1.15}'
    + '.mgv-desde{font-size:12.5px;color:var(--text-muted);margin-top:2px}'
    + '.mgv-plan{display:inline-block;margin-top:7px;font-family:"Barlow Condensed",sans-serif;'
    + 'font-weight:600;font-size:10.5px;letter-spacing:.11em;text-transform:uppercase;'
    + 'color:var(--gold);border:1px solid var(--border-mid);border-radius:20px;padding:3px 10px}'
    + '.mgv-eng{flex:none;width:38px;height:38px;border-radius:50%;background:transparent;'
    + 'border:1px solid var(--border);color:var(--text-muted);font-size:17px;cursor:pointer}'
    + '.mgv-eng:hover{color:var(--teal);border-color:var(--teal-mid)}'

    /* dos tarjetas de racha */
    + '.mgv-duo{display:grid;grid-template-columns:1fr 1fr;gap:9px}'
    + '.mgv-t{background:var(--bg-card);border:1px solid var(--border);border-radius:14px;'
    + 'padding:14px;display:flex;align-items:center;gap:10px;cursor:pointer;text-decoration:none;color:inherit}'
    + '.mgv-t:hover{border-color:var(--border-mid)}'
    + '.mgv-t .n{font-family:"Bebas Neue",sans-serif;font-size:34px;line-height:.85;color:var(--text)}'
    + '.mgv-t .n.cero{color:var(--text-muted);opacity:.5}'
    + '.mgv-t .w{font-family:"Barlow Condensed",sans-serif;font-weight:600;font-size:11px;'
    + 'letter-spacing:.05em;text-transform:uppercase;color:var(--text-muted);line-height:1.3}'
    + '.mgv-t .ch{margin-left:auto;color:var(--text-muted);opacity:.55;font-size:17px}'
    + '.mgv-fuego{color:var(--gold)}'

    /* bloques */
    + '.mgv-b{margin-top:26px}'
    + '.mgv-bh{display:flex;align-items:baseline;gap:10px;margin-bottom:11px}'
    + '.mgv-bt{font-family:"Barlow Condensed",sans-serif;font-weight:700;font-size:17px;'
    + 'letter-spacing:.04em;text-transform:uppercase}'
    + '.mgv-bc{font-family:"Barlow Condensed",sans-serif;font-weight:600;font-size:12.5px;color:var(--gold)}'
    + '.mgv-bl{margin-left:auto;font-family:"Barlow Condensed",sans-serif;font-weight:600;'
    + 'font-size:11.5px;letter-spacing:.07em;text-transform:uppercase;color:var(--teal);'
    + 'background:none;border:none;cursor:pointer;padding:0}'

    /* logros: tres casillas */
    + '.mgv-lg{display:grid;grid-template-columns:repeat(3,1fr);gap:9px}'
    + '.mgv-l{background:var(--bg-card);border:1px solid var(--border);border-radius:14px;'
    + 'padding:13px 10px;text-align:center}'
    + '.mgv-l.on{border-color:var(--teal-mid);background:var(--teal-dim)}'
    + '.mgv-l .ic{font-size:17px;line-height:1;color:var(--gold)}'
    + '.mgv-l.off .ic{color:var(--text-muted);opacity:.5}'
    + '.mgv-l .n{font-family:"Bebas Neue",sans-serif;font-size:26px;line-height:.9;margin-top:5px}'
    + '.mgv-l.off .n{color:var(--text-muted);opacity:.45}'
    + '.mgv-l .nm{font-family:"Barlow Condensed",sans-serif;font-weight:700;font-size:12px;'
    + 'letter-spacing:.04em;text-transform:uppercase;margin-top:3px}'
    + '.mgv-l .cd{font-size:10.5px;color:var(--text-muted);line-height:1.3;margin-top:4px}'
    + '.mgv-l .bar{height:3px;border-radius:2px;background:var(--border);margin-top:8px;overflow:hidden}'
    + '.mgv-l .bar i{display:block;height:100%;background:var(--teal);border-radius:2px}'

    /* lo mejor tuyo */
    + '.mgv-tabs{display:flex;gap:5px;margin-left:auto}'
    + '.mgv-tabs button{font-family:"Barlow Condensed",sans-serif;font-weight:600;font-size:11px;'
    + 'letter-spacing:.07em;text-transform:uppercase;color:var(--text-muted);background:transparent;'
    + 'border:1px solid var(--border);border-radius:16px;padding:4px 10px;cursor:pointer}'
    + '.mgv-tabs button.on{color:var(--teal);border-color:var(--teal-mid);background:var(--teal-dim)}'
    + '.mgv-mej{display:grid;grid-template-columns:repeat(2,1fr);gap:9px}'
    + '@media(min-width:520px){.mgv-mej{grid-template-columns:repeat(4,1fr)}}'
    + '.mgv-m{background:var(--bg-card);border:1px solid var(--border);border-radius:14px;padding:14px 12px}'
    + '.mgv-m .n{font-family:"Bebas Neue",sans-serif;font-size:32px;line-height:.85}'
    + '.mgv-m.vacia .n{color:var(--text-muted);opacity:.45}'
    + '.mgv-m .w{font-family:"Barlow Condensed",sans-serif;font-weight:600;font-size:10.5px;'
    + 'letter-spacing:.05em;text-transform:uppercase;color:var(--text-muted);line-height:1.3;margin-top:6px}'

    /* récords */
    + '.mgv-rec{background:var(--bg-card);border:1px solid var(--border);border-radius:14px;overflow:hidden}'
    + '.mgv-r{display:flex;align-items:center;gap:11px;padding:13px 14px;border-top:1px solid var(--border)}'
    + '.mgv-r:first-child{border-top:none}'
    + '.mgv-r .d{color:var(--gold);font-size:11px;flex:none}'
    + '.mgv-r.vacio .d{color:var(--text-muted);opacity:.4}'
    + '.mgv-r .t{font-size:13.5px;min-width:0}'
    + '.mgv-r.vacio .t{color:var(--text-muted)}'
    + '.mgv-r .v{margin-left:auto;font-family:"Bebas Neue",sans-serif;font-size:22px;'
    + 'line-height:1;flex:none;display:flex;align-items:baseline;gap:5px}'
    + '.mgv-r .v u{font-family:"Barlow Condensed",sans-serif;font-weight:600;font-size:10.5px;'
    + 'letter-spacing:.05em;text-transform:uppercase;color:var(--text-muted);text-decoration:none}'
    + '.mgv-r .mot{margin-left:auto;font-size:11.5px;color:var(--text-muted);opacity:.75;'
    + 'text-align:right;max-width:52%;line-height:1.3;flex:none}'

    /* en qué entrenas */
    + '.mgv-ent{background:var(--bg-card);border:1px solid var(--border);border-radius:14px;padding:14px}'
    + '.mgv-e{margin-top:11px}'
    + '.mgv-e:first-child{margin-top:0}'
    + '.mgv-eh{display:flex;align-items:baseline;gap:8px;font-size:13px}'
    + '.mgv-eh b{margin-left:auto;font-family:"Bebas Neue",sans-serif;font-size:18px;font-weight:400}'
    + '.mgv-eb{height:5px;border-radius:3px;background:var(--border);margin-top:5px;overflow:hidden}'
    + '.mgv-eb i{display:block;height:100%;background:var(--teal);border-radius:3px}'

    /* menú */
    /* mi plan */
    + '.mgv-plancab{display:flex;align-items:center;gap:11px;flex-wrap:wrap;margin-top:18px}'
    + '.mgv-plancab .nom{font-family:"Barlow Condensed",sans-serif;font-weight:700;'
    + 'font-size:24px;letter-spacing:.02em}'
    + '.mgv-plancab .on{font-family:"Barlow Condensed",sans-serif;font-weight:600;'
    + 'font-size:10.5px;letter-spacing:.14em;text-transform:uppercase;color:#07100f;'
    + 'background:var(--teal);border-radius:20px;padding:4px 11px}'
    + '.mgv-plancab .off{font-family:"Barlow Condensed",sans-serif;font-weight:600;'
    + 'font-size:10.5px;letter-spacing:.14em;text-transform:uppercase;'
    + 'color:var(--text-muted);border:1px solid var(--border-mid);border-radius:20px;'
    + 'padding:3px 11px}'
    + '.mgv-plandat{display:flex;gap:42px;flex-wrap:wrap;margin-top:16px;'
    + 'background:var(--bg-card);border:1px solid var(--border);border-radius:14px;'
    + 'padding:18px 22px}'
    + '.mgv-plandat .t{font-family:"Barlow Condensed",sans-serif;font-weight:600;'
    + 'font-size:10.5px;letter-spacing:.14em;text-transform:uppercase;color:var(--text-muted)}'
    + '.mgv-plandat .v{font-family:"Barlow Condensed",sans-serif;font-weight:700;'
    + 'font-size:22px;margin-top:3px}'
    + '.mgv-planes{display:grid;grid-template-columns:1fr 1fr;gap:12px}'
    + '@media (max-width:620px){.mgv-planes{grid-template-columns:1fr}'
    + '.mgv-plandat{gap:24px}}'
    + '.mgv-plan1{background:var(--bg-card);border:1px solid var(--border);'
    + 'border-radius:16px;padding:20px 22px 22px}'
    + '.mgv-plan1.mio{border-color:var(--teal-mid);background:var(--teal-dim)}'
    + '.mgv-plan1 .n{font-family:"Barlow Condensed",sans-serif;font-weight:700;'
    + 'font-size:20px;display:flex;align-items:center;gap:9px;flex-wrap:wrap}'
    + '.mgv-plan1 .n .mio{font-size:10px;font-weight:600;letter-spacing:.14em;'
    + 'text-transform:uppercase;color:var(--teal);border:1px solid var(--teal-mid);'
    + 'border-radius:20px;padding:2px 9px}'
    + '.mgv-plan1 .pr{font-family:"Barlow Condensed",sans-serif;font-weight:700;'
    + 'font-size:30px;margin-top:4px}'
    + '.mgv-plan1 .pr span{font-family:"Barlow",sans-serif;font-weight:400;'
    + 'font-size:13px;color:var(--text-muted);margin-left:7px}'
    + '.mgv-plan1 ul{margin:13px 0 0;padding-left:17px;font-size:14px;'
    + 'color:var(--text-soft,#b4b4b4);line-height:1.8}'

    /* ayuda */
    + '.mgv-ayu{display:flex;align-items:center;gap:20px;flex-wrap:wrap;margin-top:18px;'
    + 'background:var(--teal-dim);border:1px solid var(--teal-mid);border-radius:16px;'
    + 'padding:22px 24px}'
    + '.mgv-ayu .tx{flex:1;min-width:260px}'
    + '.mgv-ayu .t{font-family:"Barlow Condensed",sans-serif;font-weight:700;font-size:21px}'
    + '.mgv-ayu p{margin:6px 0 0;font-size:14.5px;color:var(--text-soft,#b4b4b4);line-height:1.6}'
    + '.mgv-guia{display:flex;align-items:center;gap:16px;margin-top:13px;'
    + 'background:var(--bg-card);border:1px solid var(--border);border-radius:14px;'
    + 'padding:18px 22px;text-decoration:none;color:var(--text)}'
    + '.mgv-guia:hover{background:var(--bg-elevated)}'
    + '.mgv-guia .tx{flex:1}'
    + '.mgv-guia .t{display:block;font-family:"Barlow Condensed",sans-serif;'
    + 'font-weight:700;font-size:18px}'
    + '.mgv-guia .d{display:block;font-size:13.5px;color:var(--text-muted);'
    + 'margin-top:3px;line-height:1.55}'
    + '.mgv-guia .ch{color:var(--text-muted);font-size:18px}'
    + '.mgv-faq{background:var(--bg-card);border:1px solid var(--border);'
    + 'border-radius:14px;overflow:hidden}'
    + '.mgv-faq .f{padding:16px 22px;border-top:1px solid rgba(255,255,255,.055)}'
    + '.mgv-faq .f:first-child{border-top:none}'
    + '.mgv-faq .f .t{font-size:15.5px;font-weight:600}'
    + '.mgv-faq .f p{margin:4px 0 0;font-size:14px;color:var(--text-muted);line-height:1.6}'

    /* el referido y el pie */
    + '.mgv-ref{margin-top:30px;border:1px solid var(--teal-mid,#2a5f58);border-radius:16px;'
    + 'padding:24px 26px;background:linear-gradient(90deg,'
    + 'rgba(var(--r45_212_191,45,212,191),0.09),rgba(var(--r45_212_191,45,212,191),0.02))}'
    + '.mgv-ref .ojo{font-family:"Barlow Condensed",sans-serif;font-weight:600;font-size:11.5px;'
    + 'letter-spacing:.16em;text-transform:uppercase;color:var(--teal)}'
    + '.mgv-ref .tit{font-family:"Barlow Condensed",sans-serif;font-weight:700;font-size:25px;'
    + 'line-height:1.15;margin-top:6px}'
    + '.mgv-ref p{margin:7px 0 0;font-size:14.5px;color:var(--text-soft,#b4b4b4);line-height:1.6}'
    + '.mgv-ref .bot{display:flex;gap:10px;margin-top:17px;flex-wrap:wrap}'
    + '.mgv-pie{display:flex;gap:26px;margin-top:34px;padding-top:20px;'
    + 'border-top:1px solid var(--border)}'
    + '.mgv-pie a{font-size:13.5px;color:var(--text-muted);text-decoration:none}'
    + '.mgv-pie a:hover{color:var(--text)}'

    + '.mgv-men{margin-top:26px;background:var(--bg-card);border:1px solid var(--border);'
    + 'border-radius:14px;overflow:hidden}'
    + '.mgv-mi{display:flex;align-items:center;gap:11px;padding:15px 14px;border-top:1px solid var(--border);'
    + 'cursor:pointer;background:none;border-left:none;border-right:none;border-bottom:none;'
    + 'width:100%;text-align:left;color:inherit;font:inherit;text-decoration:none}'
    + '.mgv-mi:first-child{border-top:none}'
    + '.mgv-mi:hover{background:var(--bg-elevated)}'
    + '.mgv-mi .d{color:var(--text-muted);font-size:11px;flex:none}'
    + '.mgv-mi .t{font-size:14px}'
    + '.mgv-mi .ch{margin-left:auto;color:var(--text-muted);opacity:.55;font-size:17px}'

    /* secciones internas */
    + '.mgv-sec{max-width:880px;margin:0 auto;padding:0 16px 64px}'
    + '.mgv-volver{display:inline-flex;align-items:center;gap:7px;margin:18px 0 6px;'
    + 'font-family:"Barlow Condensed",sans-serif;font-weight:600;font-size:12px;letter-spacing:.08em;'
    + 'text-transform:uppercase;color:var(--text-muted);background:none;border:none;cursor:pointer;padding:0}'
    + '.mgv-volver:hover{color:var(--teal)}'
    + '.mgv-st{font-family:"Barlow Condensed",sans-serif;font-weight:700;font-size:24px;'
    + 'letter-spacing:.02em;margin:6px 0 4px}'
    + '.mgv-sd{font-size:13.5px;color:var(--text-muted);line-height:1.55;margin-bottom:18px}'
    + '.mgv-caja{background:var(--bg-card);border:1px solid var(--border);border-radius:14px;'
    + 'padding:16px;margin-bottom:12px}'
    + '.mgv-caja h4{font-family:"Barlow Condensed",sans-serif;font-weight:700;font-size:14px;'
    + 'letter-spacing:.06em;text-transform:uppercase;margin-bottom:8px}'
    + '.mgv-caja p{font-size:13.5px;color:var(--text-muted);line-height:1.6}'
    + '.mgv-caja p + p{margin-top:9px}'
    + '.mgv-caja ol,.mgv-caja ul{margin:8px 0 0 18px;font-size:13.5px;color:var(--text-muted);line-height:1.7}'
    + '.mgv-cta{display:inline-block;margin-top:13px;background:var(--teal);color:#0a0a0a;'
    + 'border:none;border-radius:10px;padding:12px 20px;font-family:"Barlow Condensed",sans-serif;'
    + 'font-weight:700;font-size:14px;letter-spacing:.08em;text-transform:uppercase;'
    + 'cursor:pointer;text-decoration:none}'
    + '.mgv-cta2{display:inline-block;margin-top:13px;margin-left:8px;background:transparent;'
    + 'color:var(--text);border:1px solid var(--border-mid);border-radius:10px;padding:12px 20px;'
    + 'font-family:"Barlow Condensed",sans-serif;font-weight:700;font-size:14px;letter-spacing:.08em;'
    + 'text-transform:uppercase;cursor:pointer;text-decoration:none}'
    + '.mgv-aviso{background:var(--teal-dim);border:1px solid var(--teal-mid);border-radius:12px;'
    + 'padding:13px 15px;font-size:13px;line-height:1.55;margin-bottom:16px}'

    /* todos los logros */
    + '.mgv-fam{margin-top:20px}'
    + '.mgv-famh{display:flex;align-items:baseline;gap:9px;margin-bottom:9px}'
    + '.mgv-famt{font-family:"Barlow Condensed",sans-serif;font-weight:700;font-size:15px;'
    + 'letter-spacing:.05em;text-transform:uppercase}'
    + '.mgv-famq{font-size:12px;color:var(--text-muted)}'
    + '.mgv-esc{display:flex;gap:7px;flex-wrap:wrap}'
    + '.mgv-es{flex:1;min-width:88px;background:var(--bg-card);border:1px solid var(--border);'
    + 'border-radius:12px;padding:10px 8px;text-align:center}'
    + '.mgv-es.on{border-color:var(--teal-mid);background:var(--teal-dim)}'
    + '.mgv-es .n{font-family:"Bebas Neue",sans-serif;font-size:21px;line-height:.9}'
    + '.mgv-es.off .n{color:var(--text-muted);opacity:.45}'
    + '.mgv-es .r{font-family:"Barlow Condensed",sans-serif;font-weight:600;font-size:9.5px;'
    + 'letter-spacing:.09em;text-transform:uppercase;color:var(--text-muted);margin-top:3px}'
    + '.mgv-sinf{font-size:11.5px;color:var(--text-muted);opacity:.8;margin-top:7px;line-height:1.4}'
    + '.mgv-es.secreto .n{font-family:"Barlow Condensed",sans-serif;font-weight:700}'
    + '.mgv-uni{display:flex;flex-direction:column;gap:7px}'
    + '.mgv-u{display:flex;align-items:center;gap:11px;background:var(--bg-card);'
    + 'border:1px solid var(--border);border-radius:12px;padding:11px 13px}'
    + '.mgv-u.on{border-color:var(--teal-mid);background:var(--teal-dim)}'
    + '.mgv-u .d{color:var(--gold);font-size:11px;flex:none}'
    + '.mgv-u.off .d{color:var(--text-muted);opacity:.5}'
    + '.mgv-u .tx{min-width:0}'
    + '.mgv-u .nm{font-family:"Barlow Condensed",sans-serif;font-weight:700;font-size:14px;'
    + 'letter-spacing:.03em}'
    + '.mgv-u.off .nm{color:var(--text-muted)}'
    + '.mgv-u .cd{font-size:12px;color:var(--text-muted);line-height:1.35;margin-top:2px}'
    + '.mgv-u .asp{font-family:"Barlow",sans-serif;font-weight:500;font-size:9.5px;'
    + 'letter-spacing:.08em;text-transform:uppercase;color:var(--gold);opacity:.85}'
    + '.mgv-u .tic{margin-left:auto;color:var(--teal);font-size:14px;flex:none}'
    + '.mgv-u .pend{margin-left:auto;font-family:"Barlow Condensed",sans-serif;'
    + 'font-weight:600;font-size:9.5px;letter-spacing:.08em;text-transform:uppercase;'
    + 'color:var(--text-muted);opacity:.7;flex:none}';

  function inyectarCSS() {
    if ($('mgvCSS')) return;
    var st = document.createElement('style');
    st.id = 'mgvCSS';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  /* ── Dibujo de la vitrina ───────────────────────────────────────────────── */

  function cabecera(d) {
    var p = d.perfil || {};
    var nom = p.full_name || (d.email ? d.email.split('@')[0] : 'Jugador');
    var av = p.avatar_url
      ? '<img src="' + esc(p.avatar_url) + '" alt="">'
      : '<span>' + esc(iniciales(nom)) + '</span>';

    return '<div class="mgv-cab">'
      + '<div class="mgv-av">' + av + '</div>'
      + '<div class="mgv-id">'
      +   '<div class="mgv-nom">' + esc(nom) + '</div>'
      +   (d.miembro_desde
            ? '<div class="mgv-desde">Miembro desde ' + esc(d.miembro_desde) + '</div>' : '')
      +   '<span class="mgv-plan">' + esc(nombrePlan(p.plan)) + '</span>'
      + '</div>'
      /* El engranaje abría #ajustes, que era el mismo menú de la GM otra vez. */
      + '</div>';
  }

  function duo(d) {
    return '<div class="mgv-duo">' + d.tarjetas.map(function (t) {
      /* 2026-12-03 · Vacío es un guión, nunca un cero. Mismo principio que
         la SSC en Hoy: un cero dice fracaso, un guión dice todavía no. */
      return '<a class="mgv-t" href="' + t.ruta + '">'
        + '<div class="n' + (t.valor ? '' : ' cero') + '">'
        + (t.valor ? t.valor : '&mdash;') + '</div>'
        + '<div class="w">' + esc(t.arriba) + '<br>' + esc(t.abajo)
        + (t.llama ? ' <span class="mgv-fuego">&#9650;</span>' : '') + '</div>'
        + '<div class="ch">&rsaquo;</div></a>';
    }).join('') + '</div>';
  }

  function casillaLogro(b) {
    var ic = b.ganado ? '&#9670;' : (b.sin_fuente ? '&#9675;' : '&#9711;');
    /* Un escalonado se identifica por su número; uno de una sola vez no tiene
       número, así que en su lugar va el rombo de la familia. */
    var centro = b.umbral != null ? b.umbral : '&#9671;';
    return '<div class="mgv-l ' + (b.ganado ? 'on' : 'off') + '">'
      + '<div class="ic">' + ic + '</div>'
      + '<div class="n">' + centro + '</div>'
      + '<div class="nm">' + esc(b.nombre) + '</div>'
      + '<div class="cd">' + esc(b.ganado ? (b.rotulo || '') : b.condicion) + '</div>'
      + (b.en_curso && b.avance > 0
          ? '<div class="bar"><i style="width:' + Math.round(b.avance * 100) + '%"></i></div>' : '')
      + '</div>';
  }

  function bloqueLogros(l) {
    if (!l) {
      return '<div class="mgv-b"><div class="mgv-bh"><div class="mgv-bt">Logros</div></div>'
        + '<div class="mgv-caja"><p>Los logros aparecen cuando empieces a registrar '
        + 'entrenamientos y análisis.</p></div></div>';
    }
    return '<div class="mgv-b">'
      + '<div class="mgv-bh"><div class="mgv-bt">Logros</div>'
      +   '<div class="mgv-bc">' + l.resumen.ganados + ' de ' + l.resumen.total + '</div>'
      +   '<button class="mgv-bl" id="mgvVerLogros">Ver todos &rarr;</button></div>'
      + '<div class="mgv-lg">' + l.vitrina.map(casillaLogro).join('') + '</div>'
      + '</div>';
  }

  /* bloqueMejor() se retiró el 2026-12-03: mostraba los mismos cuatro
     números que bloqueRecords una fila más abajo. */

    function bloqueRecords(d) {
    return '<div class="mgv-b">'
      + '<div class="mgv-bh"><div class="mgv-bt">Tus récords</div></div>'
      + '<div class="mgv-rec">' + d.records.map(function (r) {
          var hay = r.valor != null;
          return '<div class="mgv-r' + (hay ? '' : ' vacio') + '">'
            + '<div class="d">&#9670;</div>'
            + '<div class="t">' + esc(r.titulo) + '</div>'
            + (hay
                ? '<div class="v">' + r.valor
                    + (r.unidad ? '<u>' + esc(r.unidad) + '</u>' : '') + '</div>'
                : '<div class="mot">' + esc(r.motivo) + '</div>')
            + '</div>';
        }).join('') + '</div></div>';
  }

  /* bloqueEntrenas() se retiró el 2026-12-03: repartía esfuerzo, no
     progreso, y las cuatro áreas con su SSC ya están en Hoy. Su rótulo
     además sumaba pares área-sesión, así que decía "19 áreas trabajadas"
     cuando sólo existen 4. */

    /* `url` manda a otra página; sin `url`, es una sección de este mismo perfil.
     Mi progreso es la línea de tiempo (es/logbook.html). Salió de esta lista:
     contenido, no configuración. */
  var MENU = [
    /* 2026-12-03 · Mismo orden que el menú de la GM, para que las dos
       listas de lo mismo no se contradigan. Borrar va al fondo. */
    { id: 'datos',      t: 'Mis datos de jugador' },
    { id: 'plan',       t: 'Mi plan y facturación' },
    { id: 'ayuda',      t: 'Ayuda y contacto' },
    { id: 'apariencia', t: 'Apariencia' },
    { id: 'cuenta',     t: 'Borrar mi cuenta' }
  ];

  /* La lista completa de secciones. Vive acá porque las secciones son de
     esta página; el menú de la GM sólo lleva un atajo a tres de ellas. */
  function menu() {
    return '<div class="mgv-men">' + MENU.map(function (m) {
      return '<a class="mgv-mi" href="' + (m.url || '#' + m.id) + '">'
        + '<div class="d">&#9671;</div><div class="t">' + esc(m.t) + '</div>'
        + '<div class="ch">&rsaquo;</div></a>';
    }).join('') + '</div>';
  }

  /* 2026-12-03 · Un mes para los dos: el amigo que no se habría suscrito no
     cuesta nada, así que premiar a los dos duplica el incentivo sin duplicar
     el costo real. Vive sólo acá y no en el menú de la GM: dos lugares para
     lo mismo es justo lo que se vino sacando de esta pantalla. */
  function bloqueReferido() {
    return '<div class="mgv-ref">'
      + '<div class="ojo">Refiere a un amigo</div>'
      + '<div class="tit">Un mes gratis para los dos</div>'
      + '<p>Por cada amigo que se suscriba, él gana un mes y tú ganas otro. Sin tope.</p>'
      + '<div class="bot">'
      +   '<button type="button" class="mgv-cta" id="mgvRefEnlace">Compartir mi enlace</button>'
      +   '<button type="button" class="mgv-cta2" id="mgvRefContactos">Invitar contactos</button>'
      + '</div></div>';
  }

  /* Apariencia y Borrar mi cuenta no están en el menú de la GM, así que sin
     esto se quedarían sin puerta. No es el cuadro de antes de vuelta: aquel
     repetía las cinco entradas del menú, éste tiene sólo las que no están. */
  function pie() {
    return '<div class="mgv-pie">'
      + '<a href="#apariencia">Apariencia</a>'
      + '<a href="#cuenta">Borrar mi cuenta</a>'
      + '</div>';
  }

  function pintarVitrina() {
    var c = $('vitrina');
    if (!c) return;
    var d = S.datos;

    if (!d) {
      c.innerHTML = '<div class="mgv-sec"><div class="mgv-caja">'
        + '<p>No pudimos leer tu perfil. Recarga la página; si sigue igual, '
        + 'entra de nuevo a tu cuenta.</p></div></div>';
      return;
    }

    /* 2026-12-03 · De siete bloques a cuatro.
       · "Lo mejor tuyo" mostraba los MISMOS cuatro números que "Tus récords"
         una fila más abajo: récords era lo mejor en ventana "siempre" más
         dos filas. Un récord además es de siempre por definición; lo del
         último mes es forma reciente, y eso vive en Mi progreso.
       · "En qué entrenas" repartía esfuerzo, no progreso, y las cuatro áreas
         con su SSC ya están en Hoy. Tres vistas de lo mismo era una de más.
       · El cuadro del final repetía el menú de la GM, igual que el engranaje
         de la cabecera: la misma lista en tres lugares. */
    c.innerHTML = cabecera(d) + duo(d) + bloqueLogros(S.logros)
                + bloqueRecords(d) + bloqueReferido() + pie();

    var ver = $('mgvVerLogros');
    if (ver) ver.addEventListener('click', function () { location.hash = '#logros'; });
  }

  /* ── Las secciones ──────────────────────────────────────────────────────── */

  function volver() {
    return '<button class="mgv-volver" onclick="location.hash=\'\'">&lsaquo; Perfil</button>';
  }

  /* El plan. Es la sección a la que manda auth-guard, así que además de contar
     qué plan tiene, lee el ?redirect= para devolver al usuario a donde iba. */
  function secPlan() {
    var p = (S.datos && S.datos.perfil) || {};
    var plan = String(p.plan || '').toLowerCase();
    var tienePlan = plan === 'base' || plan === 'pro';
    var esPro = plan === 'pro' || plan === 'elite';

    var destino = '';
    try {
      destino = new URLSearchParams(location.search).get('redirect') || '';
    } catch (e) {}

    var h = volver()
      + '<div class="mgv-st">Mi plan y facturación</div>';

    if (destino) {
      h += '<div class="mgv-aviso">Para entrar a esa parte necesitas un plan activo. '
         + 'Al activarlo te devolvemos ahí mismo.</div>';
    }

    /* 2026-12-03 · Los tres datos que un suscriptor pregunta de verdad:
       cuánto paga, cada cuánto, y cuándo se vuelve a cobrar. Antes esta
       sección era un enlace que llevaba a verlos a otra página. */
    h += '<div class="mgv-plancab">'
      +   '<div class="nom">' + esc(nombrePlan(plan)).toUpperCase() + '</div>'
      +   (tienePlan ? '<span class="on">Activo</span>' : '<span class="off">Sin activar</span>')
      + '</div>';

    if (tienePlan) {
      h += '<div class="mgv-plandat">'
        +   dato('Precio', esPro ? 'USD 45' : 'USD 32')
        +   dato('Se cobra', 'Cada mes')
        +   dato('Próxima renovación', fechaPlan(p.pro_expires_at))
        + '</div>';
    }

    if (p.prueba_desde && !p.prueba_usada) {
      h += '<div class="mgv-caja"><p>Tu prueba de 7 días empezó el '
         + esc(String(p.prueba_desde).slice(0, 10)) + '.</p></div>';
    }

    h += '<div class="mgv-bh" style="margin-top:28px"><div class="mgv-bt">Los dos planes</div></div>'
      +  '<div class="mgv-planes">'
      +    tarjetaPlan('Plan Base', 'USD 32', 'al mes · 290 al año',
             ['MySwing y el Coach', 'Biblioteca y MyLab', 'Tus focos y tu progreso'],
             !esPro && tienePlan)
      +    tarjetaPlan('Plan Pro', 'USD 45', 'al mes · 420 al año',
             ['Todo lo del Base', 'Plan periodizado', 'La semana de torneo',
              'La sesión mensual'],
             esPro)
      +  '</div>';

    /* Sin plan activo hay que poder activar uno: auth-guard manda acá con
       ?redirect=, y el botón se lo lleva de vuelta a donde iba. Con plan
       no se muestra: desde acá no se cobra. */
    if (!tienePlan) {
      h += '<a class="mgv-cta" style="margin-top:16px" href="/es/pricing.html'
        +  (destino ? '?redirect=' + encodeURIComponent(destino) : '')
        +  '">Activar mi plan</a>';
    }

    return h;
  }

  function dato(t, v) {
    return '<div class="d"><div class="t">' + esc(t) + '</div>'
         + '<div class="v">' + esc(v) + '</div></div>';
  }

  /* Sin fecha guardada no se inventa una: se dice que no la hay. */
  function fechaPlan(iso) {
    if (!iso) return 'Sin fecha';
    var f = new Date(iso);
    if (isNaN(f.getTime())) return 'Sin fecha';
    var M = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
             'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    return f.getDate() + ' de ' + M[f.getMonth()];
  }

  /* El que tiene el jugador se marca con una píldora y nada más: no lleva
     botón de cambio, porque el cobro no se maneja desde acá. */
  function tarjetaPlan(nombre, precio, cada, puntos, mio) {
    return '<div class="mgv-plan1' + (mio ? ' mio' : '') + '">'
      + '<div class="n">' + esc(nombre)
      +   (mio ? '<span class="mio">El tuyo</span>' : '') + '</div>'
      + '<div class="pr">' + esc(precio) + '<span>' + esc(cada) + '</span></div>'
      + '<ul>' + puntos.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('')
      + '</ul></div>';
  }

  function secGrabar() {
    return volver()
      + '<div class="mgv-st">Cómo grabar tus swings</div>'
      + '<div class="mgv-sd">La calidad del análisis depende casi entera del video. '
      + 'Cinco minutos acá te ahorran análisis que no sirven.</div>'

      + '<div class="mgv-caja"><h4>Los dos ángulos</h4>'
      + '<p><b>De frente.</b> La cámara mira tu pecho, a la altura de tus manos, '
      + 'perpendicular a la línea de tiro. Sirve para caderas, hombros e inclinaciones.</p>'
      + '<p><b>De lado (down the line).</b> La cámara va detrás de la pelota, '
      + 'en la línea hacia el objetivo, también a la altura de las manos. '
      + 'Sirve para el plano y el camino del palo.</p></div>'

      + '<div class="mgv-caja"><h4>Qué tiene que pasar en el video</h4>'
      + '<ol><li>Que se vea tu cuerpo completo, de la cabeza a los pies, en todo el swing.</li>'
      + '<li>Que el teléfono esté quieto. Apóyalo en algo; nada de pulso.</li>'
      + '<li>Unos 10 segundos: un poco antes del setup y un poco después del finish.</li>'
      + '<li>Un solo swing por video.</li>'
      + '<li>Con luz. A contraluz el detector pierde las articulaciones.</li></ol></div>'

      + '<div class="mgv-caja"><h4>Si tu teléfono lo permite, graba a 120 fps</h4>'
      + '<p>El análisis mide posiciones entre cuadros. Con más cuadros por segundo, '
      + 'las posiciones caen más cerca de donde pasaron de verdad. '
      + 'En iPhone es el modo cámara lenta; en Android suele estar como 120 o 240 fps.</p></div>'

      + '<div class="mgv-caja"><h4>Qué no puede medir todavía</h4>'
      + '<p>El análisis lee articulaciones del cuerpo, no el palo. Las posiciones que '
      + 'dependen de dónde está la cara del palo no se miden en esta versión, y '
      + 'preferimos decírtelo antes que darte un número que no podemos respaldar.</p></div>'

      + '<a class="mgv-cta" href="/es/coach-ai.html">Grabar un swing</a>';
  }

  function secAyuda() {
    /* 2026-12-03 · Lo primero es escribir, no un buscador de artículos que
       no tenemos. La guía de grabar vive acá además de en MySwing, al
       momento de subir el video, que es cuando de verdad sirve. */
    return volver()
      + '<div class="mgv-st">Ayuda y contacto</div>'

      + '<div class="mgv-ayu">'
      +   '<div class="tx"><div class="t">Te contesta una persona</div>'
      +   '<p>No hay centro de ayuda automático. Si es un problema con un análisis, '
      +   'cuéntanos la fecha del video y qué esperabas ver.</p></div>'
      +   '<a class="mgv-cta" href="mailto:hola@mygolflab.golf">hola@mygolflab.golf</a>'
      + '</div>'

      + '<a class="mgv-guia" href="#grabar">'
      +   '<span class="tx"><span class="t">Cómo grabar tus swings</span>'
      +   '<span class="d">Los dos ángulos, qué tiene que verse, y por qué conviene '
      +   '120 fps. Cinco minutos acá te ahorran análisis que no sirven.</span></span>'
      +   '<span class="ch">&rsaquo;</span></a>'

      + '<div class="mgv-bh" style="margin-top:28px"><div class="mgv-bt">Lo que más nos preguntan</div></div>'
      + '<div class="mgv-faq">'
      +   faq('Mi análisis no salió',
             'Casi siempre es el video: cuerpo cortado, teléfono en movimiento o poca '
             + 'luz. Mira cómo grabar, acá arriba.')
      +   faq('Mis números están en gris',
             'Es a propósito. Aparecen desde tu primer registro, pero recién se afirman '
             + 'con tres: dos mediciones pueden ser dos ángulos de cámara distintos. '
             + 'Cada bloque dice cuántas faltan.')
      +   faq('Quiero cambiar de plan',
             'Escríbenos y lo resolvemos. Lo que tienes hoy está en Mi plan y facturación.')
      +   faq('¿Quién ve mis datos y mis videos?',
             'Sólo tú. Tu ficha la usa el Coach para analizarte y no sale de tu cuenta.')
      + '</div>';
  }

  function faq(t, d) {
    return '<div class="f"><div class="t">' + esc(t) + '</div>'
         + '<p>' + esc(d) + '</p></div>';
  }

  /* secAjustes() se retiró el 2026-12-03 junto con el engranaje que la
     abría: mostraba el mismo menú de la GM una tercera vez. */

  

  /* Todos los logros, por familia.

     Los bloqueados van con su condición, y una familia sin fuente de datos lo
     dice en una línea: es más honesto que dejar al usuario esperando un logro
     que todavía no puede ganar.

     Los SECRETOS son la excepción a mostrar la condición: no se ven hasta que
     se ganan. En su lugar va una casilla con "?" por cada uno que falta. Si se
     mostrara la condición, dejarían de ser secretos. */
  function secLogros() {
    var h = volver() + '<div class="mgv-st">Logros</div>';

    if (!S.logros) {
      return h + '<div class="mgv-sd">Todavía no pudimos calcular tus logros.</div>';
    }

    var r = S.logros.resumen;
    h += '<div class="mgv-sd">' + r.ganados + ' de ' + r.total + '. '
       + 'Los que faltan se muestran con su condición: lo que sirve saber es '
       + 'qué viene, no solo qué ya tienes.</div>';

    var L = window.MGL_LOGROS;
    if (!L) return h;

    /* ── escalonados, familia por familia, con sus escalones ── */
    L.catalogo.forEach(function (fam) {
      var casillas = S.logros.lista.filter(function (b) { return b.familia_id === fam.id; });
      var ganados = casillas.filter(function (b) { return b.ganado; }).length;

      h += '<div class="mgv-fam">'
        +  '<div class="mgv-famh"><div class="mgv-famt">' + esc(fam.nombre) + '</div>'
        +    '<div class="mgv-famq">' + esc(fam.que) + '</div>'
        +    '<div class="mgv-bc" style="margin-left:auto">' + ganados + '/' + casillas.length + '</div>'
        +  '</div>'
        +  '<div class="mgv-esc">' + casillas.map(function (b) {
             return '<div class="mgv-es ' + (b.ganado ? 'on' : 'off') + '">'
               + '<div class="n">' + b.umbral + '</div>'
               + '<div class="r">' + esc(b.rotulo || '') + '</div></div>';
           }).join('') + '</div>'
        +  (fam.fuente ? '' : '<div class="mgv-sinf">' + esc(mayus(fam.falta)) + '.</div>')
        +  '</div>';
    });

    /* ── las tres familias de una sola vez ── */
    ['constancia', 'rendimiento', 'juego'].forEach(function (fid) {
      var meta = L.familias.filter(function (f) { return f.id === fid; })[0] || { nombre: fid, que: '' };
      var casillas = S.logros.lista.filter(function (b) { return b.familia === fid; });
      if (!casillas.length) return;
      var ganados = casillas.filter(function (b) { return b.ganado; }).length;

      h += '<div class="mgv-fam">'
        +  '<div class="mgv-famh"><div class="mgv-famt">' + esc(meta.nombre) + '</div>'
        +    '<div class="mgv-famq">' + esc(meta.que) + '</div>'
        +    '<div class="mgv-bc" style="margin-left:auto">' + ganados + '/' + casillas.length + '</div>'
        +  '</div>'
        +  '<div class="mgv-uni">' + casillas.map(function (b) {
             return '<div class="mgv-u ' + (b.ganado ? 'on' : 'off') + '">'
               + '<div class="d">' + (b.ganado ? '&#9670;' : '&#9671;') + '</div>'
               + '<div class="tx"><div class="nm">' + esc(b.nombre)
               +   (b.aspiracional ? ' <span class="asp">aspiracional</span>' : '') + '</div>'
               +   '<div class="cd">' + esc(b.condicion) + '</div></div>'
               + (b.sin_fuente
                   ? '<div class="pend" title="' + esc(b.falta || '') + '">por venir</div>'
                   : (b.ganado ? '<div class="tic">&#10003;</div>' : ''))
               + '</div>';
           }).join('') + '</div></div>';
    });

    /* ── secretos ── */
    var secretos = S.logros.lista.filter(function (b) { return b.secreto; });
    var vistos = secretos.filter(function (b) { return b.ganado; });
    var ocultos = secretos.length - vistos.length;

    h += '<div class="mgv-fam">'
      +  '<div class="mgv-famh"><div class="mgv-famt">Secretos</div>'
      +    '<div class="mgv-famq">aparecen al conseguirlos</div>'
      +    '<div class="mgv-bc" style="margin-left:auto">' + vistos.length + '/' + secretos.length + '</div>'
      +  '</div>';

    if (vistos.length) {
      h += '<div class="mgv-uni">' + vistos.map(function (b) {
        return '<div class="mgv-u on"><div class="d">&#9670;</div>'
          + '<div class="tx"><div class="nm">' + esc(b.nombre) + '</div>'
          +   '<div class="cd">' + esc(b.condicion) + '</div></div>'
          + '<div class="tic">&#10003;</div></div>';
      }).join('') + '</div>';
    }

    if (ocultos > 0) {
      h += '<div class="mgv-esc" style="margin-top:7px">';
      for (var i = 0; i < ocultos; i++) {
        h += '<div class="mgv-es off secreto"><div class="n">?</div>'
          +  '<div class="r">oculto</div></div>';
      }
      h += '</div>'
        +  '<div class="mgv-sinf">Hay ' + ocultos + (ocultos === 1 ? ' secreto' : ' secretos')
        +  ' que no se muestran hasta que los consigues. Aparecen entrenando.</div>';
    }

    h += '</div>';

    /* ── la familia que falta, dicha sin rodeos ── */
    h += '<div class="mgv-fam"><div class="mgv-famh">'
      +  '<div class="mgv-famt">Técnica</div>'
      +  '<div class="mgv-famq">por definir</div></div>'
      +  '<div class="mgv-sinf">Los cinco logros de técnica estaban escritos sobre '
      +  'una escala de 0 a 100 que eliminamos. Hay que rehacerlos sobre las fallas '
      +  'y sus rangos, y por eso todavía no están acá.</div></div>';

    return h;
  }

  function mayus(t) {
    t = String(t || '');
    return t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
  }

  var SECCIONES = {
    plan:   secPlan,
    grabar: secGrabar,
    ayuda:  secAyuda,
    logros: secLogros
  };

  /* ── El ruteo ───────────────────────────────────────────────────────────── */

  function mostrar(cual) {
    S.seccion = cual;

    var vit = $('vitrina');
    var sec = $('mgvSec');
    if (!sec) {
      sec = document.createElement('div');
      sec.id = 'mgvSec';
      sec.className = 'mgv-sec mgv-hide';
      if (vit && vit.parentNode) vit.parentNode.insertBefore(sec, vit.nextSibling);
      else document.body.appendChild(sec);
    }

    /* las tres que viven en el DOM de la página */
    Object.keys(EXTERNAS).forEach(function (k) {
      var el = $(EXTERNAS[k]);
      if (el) el.classList.toggle('mgv-hide', cual !== k);
    });

    /* El encabezado de la página habla del formulario de datos ("estos datos
       los usa el Coach IA"), así que solo corresponde ahí. En la vitrina
       sobraría: el nombre y el avatar ya están en su propia cabecera. */
    var hero = $('pageHero');
    if (hero) hero.classList.toggle('mgv-hide', cual !== 'datos');

    var esInterna = !!SECCIONES[cual];
    if (vit) vit.classList.toggle('mgv-hide', !!cual);
    sec.classList.toggle('mgv-hide', !esInterna);

    if (esInterna) {
      sec.innerHTML = SECCIONES[cual]();
    } else {
      sec.innerHTML = '';
    }

    /* Si la sección pedida no existe, se cae a la vitrina en vez de dejar la
       pantalla en blanco. */
    if (cual && !esInterna && !EXTERNAS[cual]) {
      if (vit) vit.classList.remove('mgv-hide');
      S.seccion = '';
    }

    window.scrollTo(0, 0);
  }

  function rutear() {
    var h = (location.hash || '').replace(/^#/, '');
    /* "upgrade" y "planes" llegan de enlaces viejos: los dos son el plan */
    if (h === 'upgrade' || h === 'planes') h = 'plan';
    mostrar(h);
  }

  /* ── Arranque ───────────────────────────────────────────────────────────── */

  async function iniciar() {
    inyectarCSS();

    if (window.MGL_PERFIL) {
      try { S.datos = await window.MGL_PERFIL.cargar(); } catch (e) { S.datos = null; }
    }
    if (window.MGL_LOGROS) {
      try { S.logros = await window.MGL_LOGROS.sincronizar(); } catch (e) { S.logros = null; }
    }

    pintarVitrina();
    rutear();

    /* los logros recién ganados se celebran una vez: se marcan vistos acá */
    if (S.logros && S.logros.celebrar && S.logros.celebrar.length) {
      try {
        await window.MGL_LOGROS.marcarVistos(
          S.logros.celebrar.map(function (b) { return b.id; }));
      } catch (e) {}
    }

    window.addEventListener('hashchange', rutear);
  }

  window.MGL_PERFIL_UI = {
    version: VERSION,
    iniciar: iniciar,
    _estado: S,
    _rutear: rutear,
    _secciones: Object.keys(SECCIONES),
    _menu: MENU,
    _nombrePlan: nombrePlan
  };
})();
