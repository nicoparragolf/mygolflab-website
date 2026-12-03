/* Comprueba el marco de la aplicación: que las seis páginas con sesión tengan
   las mismas cuatro pestañas, que la activa sea la correcta, que el logo lleve
   a Hoy, que esté el menú del perfil y la barra de abajo en teléfono — y que
   las páginas públicas sigan mostrando el menú de visitante.

   Necesita el sitio servido en el puerto 8099.
   Corre con: node pruebas/navegacion.js

   ── POR QUÉ SE REESCRIBIÓ ──
   La versión anterior se titulaba "con sesión" y NUNCA creaba una sesión: solo
   miraba el HTML escrito a mano de cada página. Pasaba por el motivo
   equivocado, y dejó de pasar en cuanto el header empezó a pintarse según si
   hay sesión o no. Ahora la simula de verdad. */
const { chromium } = require('playwright');

const PRIVADAS = [
  { f: 'dashboard', activa: 'Hoy' },
  { f: 'training',  activa: 'MyLab' },
  { f: 'coach-ai',  activa: 'MySwing' },
  { f: 'library',   activa: 'Biblioteca' },
  /* El historial y el perfil cuelgan del perfil, no de una pestaña: no marcan
     ninguna como activa, y eso es lo correcto. */
  { f: 'logbook',   activa: null },
  { f: 'profile',   activa: null }
];
const PUBLICAS = ['index', 'about', 'pricing'];

const CUATRO = 'Hoy·MyLab·MySwing·Biblioteca';

function stub() {
  return `(function(){
    try{ localStorage.setItem('sb-yulpqupmftdjbepqiscs-auth-token','x'); }catch(e){}
    var perfil = { id:'u1', plan:'pro', full_name:'Gabriel Morgan', avatar_url:null,
                   pro_expires_at:null, perfil_completo:true };
    window.supabase = { createClient: function(){
      return {
        auth: {
          getSession: function(){ return Promise.resolve({ data:{ session:{
            user:{ id:'u1', email:'gabriel@mygolflab.golf', user_metadata:{ full_name:'Gabriel Morgan' } } } } }); },
          getUser: function(){ return Promise.resolve({ data:{ user:{ id:'u1', email:'gabriel@mygolflab.golf' } } }); },
          onAuthStateChange: function(){ return { data:{ subscription:{ unsubscribe:function(){} } } }; },
          signOut: function(){ return Promise.resolve({ error:null }); }
        },
        from: function(n){
          var api = {
            select:function(){return api;}, eq:function(){return api;}, neq:function(){return api;},
            order:function(){return api;}, limit:function(){return Promise.resolve({data:[],error:null});},
            insert:function(){return api;}, update:function(){return api;},
            maybeSingle:function(){ return Promise.resolve({ data:(n==='profiles'?perfil:null), error:null }); },
            single:function(){ return Promise.resolve({ data:(n==='profiles'?perfil:null), error:null }); },
            then:function(r){ return Promise.resolve({data:[],error:null}).then(r); }
          };
          return api;
        }
      };
    } };
  })();`;
}

let ok_ = 0, mal = 0;
const ok = (n, c, d) => {
  if (c) { ok_++; console.log('  ✅ ' + n); }
  else { mal++; console.log('  ❌ ' + n + (d !== undefined ? '  → ' + d : '')); }
};

(async () => {
  const b = await chromium.launch();

  async function abrir(f, ancho, conSesion) {
    const p = await b.newPage({ viewport: { width: ancho || 1360, height: 900 } });
    await p.route('**/*', r => {
      const u = r.request().url();
      if (/\/rest\/v1\/drills/.test(u)) {
        return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      }
      return u.startsWith('http://localhost:8099') ? r.continue() : r.abort();
    });
    if (conSesion !== false) await p.addInitScript(stub());
    await p.goto('http://localhost:8099/es/' + f + '.html',
                 { waitUntil: 'domcontentloaded' }).catch(() => {});
    await p.waitForTimeout(2600);
    return p;
  }

  const leer = p => p.evaluate(() => ({
    tabs: Array.from(document.querySelectorAll('#siteHeader .nav-links a'))
            .map(a => a.textContent.trim()).join('·'),
    activa: (document.querySelector('#siteHeader .nav-links a.active') || {}).textContent || null,
    logo: (document.querySelector('#siteHeader .logo') || {}).getAttribute
            ? document.querySelector('#siteHeader .logo').getAttribute('href') : null,
    avatar: !!document.querySelector('#mgmAvatar'),
    barra: !!document.getElementById('mglTabs'),
    textoHeader: (document.getElementById('siteHeader') || {}).innerText || ''
  }));

  console.log('\n── 1 · las seis páginas con sesión ──');
  for (const pg of PRIVADAS) {
    const p = await abrir(pg.f);
    const r = await leer(p);
    ok(pg.f.padEnd(10) + ' tiene las cuatro pestañas', r.tabs === CUATRO, r.tabs);
    ok(pg.f.padEnd(10) + ' marca ' + (pg.activa || 'ninguna'),
       (r.activa || null) === pg.activa, String(r.activa));
    ok(pg.f.padEnd(10) + ' el logo lleva a Hoy', r.logo === '/es/dashboard.html', r.logo);
    ok(pg.f.padEnd(10) + ' tiene el menú del perfil', r.avatar);
    await p.close();
  }

  console.log('\n── 2 · lo que ya no está en el header ──');
  {
    const p = await abrir('library');
    const t = (await leer(p)).textoHeader;
    for (const fuera of ['Planes', 'Quiénes Somos', 'Coach IA', 'Training Lab', 'Mi Dashboard', 'Cerrar Sesión']) {
      ok('ya no dice "' + fuera + '"', !new RegExp(fuera, 'i').test(t));
    }
    await p.close();
  }

  console.log('\n── 3 · el menú del perfil ──');
  {
    const p = await abrir('library');
    await p.click('#mgmAvatar');
    await p.waitForTimeout(300);
    const m = await p.evaluate(() => ({
      abierto: !!document.querySelector('#mgmMenu.on'),
      correo: (document.querySelector('#mgmMenu .ml') || {}).textContent || '',
      plan: (document.querySelector('#mgmMenu .pl') || {}).textContent || '',
      entradas: Array.from(document.querySelectorAll('#mgmMenu a'))
                  .map(a => a.textContent.replace(/[◇›]/g, '').trim()),
      salirUltimo: (() => {
        const a = document.querySelectorAll('#mgmMenu a');
        return a.length ? /Cerrar sesión/.test(a[a.length - 1].textContent) : false;
      })()
    }));
    ok('se abre al tocar la inicial', m.abierto);
    ok('muestra el correo con el que entraste', /gabriel@mygolflab\.golf/.test(m.correo), m.correo);
    ok('y el plan', m.plan === 'Plan Pro', m.plan);
    ok('ocho entradas', m.entradas.length === 8, String(m.entradas.length));
    ok('"Cerrar sesión" va al final, separada', m.salirUltimo, m.entradas.join(' | '));
    ok('"Mi historial" va primera', m.entradas[0] === 'Mi historial', m.entradas[0]);
    ok('dice "Borrar mi cuenta", no "Mi cuenta"',
       m.entradas.indexOf('Borrar mi cuenta') > -1, m.entradas.join(' | '));
    /* se cierra al tocar fuera */
    await p.click('body', { position: { x: 20, y: 400 } }).catch(() => {});
    await p.waitForTimeout(250);
    ok('se cierra al tocar fuera',
       !(await p.evaluate(() => !!document.querySelector('#mgmMenu.on'))));
    await p.close();
  }

  console.log('\n── 4 · en teléfono, la barra va abajo ──');
  for (const f of ['dashboard', 'training', 'library']) {
    const p = await abrir(f, 420);
    const r = await p.evaluate(() => {
      const n = document.getElementById('mglTabs');
      const cs = n ? getComputedStyle(n) : null;
      const arriba = Array.from(document.querySelectorAll('#siteHeader .nav-links'))
        .filter(e => getComputedStyle(e).display !== 'none').length;
      return { hay: !!n, display: cs && cs.display, alto: n ? Math.round(n.getBoundingClientRect().height) : 0,
               textos: n ? Array.from(n.querySelectorAll('a')).map(a => a.textContent.trim()).join('·') : '',
               dobles: document.querySelectorAll('nav.tabs, #mglTabs').length, arriba: arriba };
    });
    ok(f.padEnd(10) + ' la barra de abajo se ve', r.display === 'grid' && r.alto > 40,
       r.display + ' ' + r.alto + 'px');
    ok(f.padEnd(10) + ' con las cuatro', r.textos === CUATRO, r.textos);
    ok(f.padEnd(10) + ' y una sola barra, no dos', r.dobles === 1, String(r.dobles));
    ok(f.padEnd(10) + ' las pestañas de arriba se esconden', r.arriba === 0, String(r.arriba));
    await p.close();
  }

  console.log('\n── 5 · las páginas públicas, sin sesión ──');
  for (const f of PUBLICAS) {
    const p = await abrir(f, 1360, false);
    const t = (await leer(p)).textoHeader;
    ok(f.padEnd(8) + ' ofrece entrar', /Iniciar Sesión|Únete/i.test(t), t.replace(/\s+/g, ' ').slice(0, 60));
    ok(f.padEnd(8) + ' y muestra Planes', /Planes/i.test(t));
    ok(f.padEnd(8) + ' sin las pestañas de la aplicación', !/MyLab|MySwing/i.test(t));
    await p.close();
  }

  console.log('\n════════════════════════════════════════');
  console.log(ok_ + ' pasaron · ' + mal + ' fallaron');
  await b.close();
  process.exit(mal ? 1 : 0);
})();
