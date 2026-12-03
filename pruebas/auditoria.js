/* AUDITORÍA DE PESTAÑAS
   Carga cada página con una sesión simulada y reporta lo que un usuario vería
   mal: errores de consola, números escritos a mano, textos de relleno y
   botones que no llevan a ninguna parte.

   No es una prueba que pase o falle: es un inventario para decidir qué
   arreglar. Necesita el sitio servido en el puerto 8099.
   Corre con: node pruebas/auditoria.js            (todas)
              node pruebas/auditoria.js dashboard  (una)
*/
const { chromium } = require('playwright');

const PAGINAS = [
  { f: 'dashboard', n: 'Hoy' },
  { f: 'training',  n: 'Entrenar' },
  { f: 'library',   n: 'Biblioteca' },
  { f: 'coach-ai',  n: 'Mi swing' },
  { f: 'logbook',   n: 'Mi historial' },
  { f: 'profile',   n: 'Perfil' },
  { f: 'index',     n: 'Inicio (público)' },
  { f: 'pricing',   n: 'Precios (público)' },
  { f: 'about',     n: 'Quiénes somos (público)' },
  { f: 'login',     n: 'Entrar' },
  { f: 'recuperar', n: 'Recuperar clave' }
];

/* Señales de relleno: textos que no deberían llegar a un usuario que paga.
   OJO con dos trampas en las que caí al escribir esto:
   · innerText aplica text-transform, así que un chip "Todo" en mayúsculas por
     CSS se lee "TODO" y disparaba la señal de código sin terminar. Fuera.
   · "Próximamente" no es relleno: es una etiqueta honesta de contenido que no
     está grabado. Se cuenta aparte, porque el número importa. */
const RELLENO = [
  /lorem ipsum/i, /de ejemplo/i, /previsualizaci[óo]n/i,
  /placeholder/i, /en construcci[óo]n/i, /coming soon/i, /dummy/i, /\bfake\b/i
];

/* Errores que son de este entorno y no del sitio: acá se cortan los pedidos
   a cualquier host externo, así que las fuentes y los CDN siempre fallan. */
const RUIDO = [
  /net::ERR_FAILED/, /net::ERR_BLOCKED/, /Failed to load resource/,
  /ERR_NAME_NOT_RESOLVED/, /ERR_INTERNET_DISCONNECTED/
];

/* Una sesión con datos suficientes para que las páginas se dibujen. */
function stub() {
  return `(function(){
    var d = function(n){ return new Date(Date.now()-n*86400000).toISOString(); };
    var perfil = { id:'u1', email:'g@mygolflab.golf', plan:'pro', pro_expires_at:null,
      full_name:'Gabriel Morgan', avatar_url:null, created_at:'2026-03-14T12:00:00Z',
      perfil_completo:true, mano_dominante:'diestro', handicap:2, role:'player',
      anos_jugando:'10+', objetivo:'competir', frecuencia:'4+-semana',
      prueba_usada:true, prueba_desde:null };

    var sesiones = [2,9,16,23].map(function(n,i){
      return { id:'s'+i, user_id:'u1', estado:'terminada', tipo: i===0?'vuelta_practica':'entrenamiento',
               inicio:d(n), fin:d(n), duracion_min:60, areas:['corto','putt'],
               origen:'abierta', hoyos:18, score: i===0?79:null, putts: i===0?28:null,
               penalidades: i===0?0:null }; });
    var ssc = [{ id:'c1', user_id:'u1', area:'corto', valor:8, fecha:d(2), sesion_id:'s0' },
               { id:'c2', user_id:'u1', area:'putt', valor:7, fecha:d(2), sesion_id:'s0' },
               { id:'c3', user_id:'u1', area:'driving', valor:6, fecha:d(9), sesion_id:'s1' },
               { id:'c4', user_id:'u1', area:'approach', valor:7, fecha:d(9), sesion_id:'s1' }];
    var analisis = [{ id:'a1', user_id:'u1', created_at:d(3), camera_angle:'face',
      nivel:'medio', resumen:'Tus caderas se acercan a la pelota en la bajada.',
      frame_paths:null, frame_times:null, prompt_version:'4', score:null,
      video_hash:'h1', motor_version:'1.7',
      metricas:[{ id:'early_extension', nivel:'fuera', valor:9, lado:'alto', distancia:0.4 }],
      fases:null }];
    var findings = [{ id:'f1', user_id:'u1', analysis_id:'a1', orden:0,
      componente:'lowpoint', pilar:'BT', error_tag:'early_extension', falla:'early_extension',
      severidad:'alta', titulo:'Early extension', que_pasa:'Te levantas al bajar',
      como_corregirlo:'Drill del muro' }];
    var focos = [{ id:'fo1', user_id:'u1', falla:'early_extension', pilar:'BT',
      estado:'en_curso', fecha_inicio:d(20), fecha_cierre:null, valor_inicial:11,
      valor_actual:9, medicion_id:'early_extension', analisis_contados:1,
      elegido_por:'sistema' }];
    var drills = [{ id:'t1', user_id:'u1', created_at:d(2), sesion_id:'s0',
      drill_id:'101', drill_nombre:'Escalera de putts', categoria:'Putting',
      variante:'beginner', puntaje:8, puntaje_max:10, duracion_min:25, falla:'early_extension' }];
    var badges = [{ user_id:'u1', badge_id:'analista_1', earned_at:d(1), seen_at:d(1) }];

    function tabla(n){
      return ({ profiles:[perfil], sesiones:sesiones, ssc_registros:ssc,
        swing_analyses:analisis, swing_findings:findings, swing_focos:focos,
        training_sessions:drills, user_badges:badges, drill_favoritos:[],
        coach_messages:[], finding_drills:[] })[n] || [];
    }

    window.supabase = { createClient: function(){
      return {
        auth: {
          getSession: function(){ return Promise.resolve({ data:{ session:{
            access_token:'t', user:{ id:'u1', email:perfil.email,
            created_at:perfil.created_at, user_metadata:{ full_name:perfil.full_name } } } } }); },
          getUser: function(){ return Promise.resolve({ data:{ user:{ id:'u1', email:perfil.email,
            user_metadata:{ full_name:perfil.full_name } } } }); },
          onAuthStateChange: function(){ return { data:{ subscription:{ unsubscribe:function(){} } } }; },
          signOut: function(){ return Promise.resolve({ error:null }); }
        },
        storage: { from: function(){ return {
          upload: function(){ return Promise.resolve({ data:{ path:'p' }, error:null }); },
          getPublicUrl: function(){ return { data:{ publicUrl:'' } }; },
          createSignedUrl: function(){ return Promise.resolve({ data:{ signedUrl:'' }, error:null }); }
        }; } },
        from: function(n){
          var filtros = [], op='select', payload=null;
          function filas(){ return tabla(n).filter(function(r){
            return filtros.every(function(f){ return f(r); }); }); }
          function correr(){
            if(op==='insert'){ var l = Array.isArray(payload)?payload:[payload];
              return Promise.resolve({ data:l, error:null }); }
            return Promise.resolve({ data:filas(), error:null }); }
          var api = {
            select: function(){ return api; },
            eq: function(k,v){ filtros.push(function(r){ return r[k]===v; }); return api; },
            neq: function(){ return api; }, in: function(){ return api; },
            gte: function(){ return api; }, lte: function(){ return api; },
            order: function(){ return api; }, range: function(){ return correr(); },
            limit: function(){ return correr(); },
            insert: function(p){ op='insert'; payload=p; return api; },
            update: function(p){ op='update'; payload=p; return api; },
            upsert: function(p){ op='insert'; payload=p; return api; },
            delete: function(){ op='delete'; return api; },
            maybeSingle: function(){ var f = filas(); return Promise.resolve({ data:f[0]||null, error:null }); },
            single: function(){ var f = filas(); return Promise.resolve({ data:f[0]||null, error:null }); },
            then: function(r,j){ return correr().then(r,j); }
          };
          return api;
        }
      };
    } };
  })();`;
}

const CATALOGO = ['Putting', 'Short Game', 'Approach', 'Tee', 'Mental', 'Desafíos de Campo']
  .flatMap((c, ci) => [1, 2, 3].map(i => ({
    id: 'd' + ci + i, name: c + ' · ejercicio ' + i, category: c,
    tipologia: 'Precisión', objetivo: 'Objetivo del ejercicio.',
    tipo_puntuacion: 'puntos', nota: 'Nota del drill.',
    variaciones: { beginner: { nivel: 'beginner', duracion: '20 min', num_pelotas: 10,
      elementos: ['conos'], descripcion: 'Cómo se ejecuta.',
      puntuacion: { sistema: '1 punto por acierto, máximo 10.' } } }
  })));

(async () => {
  const soloUna = process.argv[2];
  const lista = soloUna ? PAGINAS.filter(p => p.f === soloUna) : PAGINAS;
  if (!lista.length) { console.log('No conozco esa página. Son: ' +
    PAGINAS.map(p => p.f).join(', ')); process.exit(1); }

  const b = await chromium.launch();
  const resumen = [];

  for (const pg of lista) {
    const p = await b.newPage({ viewport: { width: 390, height: 900 } });
    const errores = [], avisos = [], bloqueadas = [];

    const real = t => !RUIDO.some(r => r.test(t));
    p.on('pageerror', e => {
      const t = e.message.split('\n')[0].slice(0, 130);
      if (real(t)) errores.push(t);
    });
    p.on('console', m => {
      const t = m.text().slice(0, 130);
      if (m.type() === 'error' && real(t)) errores.push(t);
      if (m.type() === 'warning' && real(t)) avisos.push(t);
    });

    await p.route('**/*', r => {
      const u = r.request().url();
      if (/\/rest\/v1\/drills/.test(u)) {
        return r.fulfill({ status: 200, contentType: 'application/json',
                           body: JSON.stringify(CATALOGO) });
      }
      if (u.startsWith('http://localhost:8099')) return r.continue();
      bloqueadas.push(u.replace(/^https?:\/\//, '').split('/')[0]);
      return r.abort();
    });

    await p.addInitScript(stub());
    await p.goto('http://localhost:8099/es/' + pg.f + '.html',
                 { waitUntil: 'domcontentloaded' }).catch(e => errores.push('no cargó: ' + e.message));
    await p.waitForTimeout(3000);

    /* Si la página redirigió, todo lo que midamos es de OTRA página. Pasó:
       el dashboard mandaba al login y el informe daba los números del login
       como si fueran del dashboard. */
    const urlFinal = p.url();
    const redirigio = !urlFinal.includes('/' + pg.f + '.html');

    const texto = await p.evaluate(() => document.body.innerText).catch(() => '');
    const relleno = RELLENO.filter(r => r.test(texto))
      .map(r => (texto.match(r) || [''])[0]);

    /* botones y enlaces que no llevan a ninguna parte */
    const muertos = await p.evaluate(() => {
      const out = [];
      document.querySelectorAll('a').forEach(a => {
        const h = a.getAttribute('href');
        const t = (a.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 34);
        if (!t) return;
        /* href="#" con un data-* es un control cableado por delegación
           (data-logout, por ejemplo), no un enlace roto. */
        const cableado = Object.keys(a.dataset).length || a.getAttribute('onclick');
        if (!cableado && (h === null || h === '' || h === '#' ||
            /^javascript:\s*(void\(0\))?;?$/.test(h))) {
          out.push('a: ' + t);
        }
      });
      document.querySelectorAll('button').forEach(x => {
        const t = (x.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 34);
        if (!t) return;
        /* addEventListener no se puede detectar desde el DOM, así que un
           botón con id, data-* o clase propia se da por cableado: si no, el
           informe se llena de falsos positivos que tapan los de verdad. */
        const tiene = x.onclick || x.getAttribute('onclick') ||
                      x.closest('form') || x.type === 'submit' ||
                      x.id || x.className || Object.keys(x.dataset).length;
        if (!tiene) out.push('btn: ' + t);
      });
      return out.slice(0, 10);
    }).catch(() => []);

    /* Contenido anunciado pero no disponible. Es el número que de verdad
       dice cuánto le falta a una pestaña. */
    const porVenir = await p.evaluate(() => {
      const t = document.body.innerText || '';
      const n = (t.match(/pr[óo]ximamente/gi) || []).length;
      const fichas = document.querySelectorAll('.nflx-tile, .card, .drill-card').length;
      return { n: n, fichas: fichas };
    }).catch(() => ({ n: 0, fichas: 0 }));

    /* bloques visibles y si la página quedó en blanco */
    const medidas = await p.evaluate(() => ({
      alto: document.body.scrollHeight,
      textoLargo: (document.body.innerText || '').trim().length,
      imgsRotas: Array.from(document.images).filter(i => i.complete && i.naturalWidth === 0).length
    })).catch(() => ({ alto: 0, textoLargo: 0, imgsRotas: 0 }));

    const hosts = [...new Set(bloqueadas)];

    resumen.push({ pg, errores: [...new Set(errores)], relleno, muertos, medidas,
                   hosts, porVenir, redirigio, urlFinal, avisos: [...new Set(avisos)] });
    await p.close();
  }

  /* ── el informe ── */
  for (const r of resumen) {
    console.log('\n╭─ ' + r.pg.n + '  ·  es/' + r.pg.f + '.html');
    if (r.redirigio) {
      console.log('│  ✖ REDIRIGIÓ a ' + r.urlFinal.replace('http://localhost:8099', ''));
      console.log('│    (lo de abajo es de ESA página, no de esta)');
    }
    console.log('│  alto ' + r.medidas.alto + 'px · ' + r.medidas.textoLargo + ' caracteres de texto' +
                (r.medidas.imgsRotas ? ' · ' + r.medidas.imgsRotas + ' imágenes rotas' : ''));
    if (r.medidas.textoLargo < 200) console.log('│  ⚠ la página quedó casi vacía');
    if (r.errores.length) {
      console.log('│  ✖ ' + r.errores.length + ' error(es) de consola:');
      r.errores.slice(0, 6).forEach(e => console.log('│      ' + e));
    } else console.log('│  ✔ sin errores de consola');
    if (r.relleno.length) console.log('│  ✖ texto de relleno: ' + r.relleno.join(' · '));
    if (r.porVenir.n) {
      console.log('│  ✖ ' + r.porVenir.n + ' de ' + r.porVenir.fichas +
                  ' fichas dicen "Próximamente": el contenido no está');
    }
    if (r.muertos.length) {
      console.log('│  ⚠ ' + r.muertos.length + ' control(es) sin destino:');
      r.muertos.forEach(m => console.log('│      ' + m));
    }
    if (r.hosts.length) console.log('│  · externos cortados por el entorno: ' + r.hosts.join(', '));
    console.log('╰─');
  }

  const conError = resumen.filter(r => r.errores.length).length;
  const conRelleno = resumen.filter(r => r.relleno.length).length;
  console.log('\n════════════════════════════════════════');
  const redir = resumen.filter(r => r.redirigio);
  console.log(resumen.length + ' páginas · ' + conError + ' con errores de consola · ' +
              conRelleno + ' con texto de relleno · ' + redir.length + ' que redirigen');
  if (redir.length) console.log('redirigen: ' + redir.map(r => r.pg.f).join(', '));
  await b.close();
})();
