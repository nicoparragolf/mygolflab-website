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

  /* 2026-12-03 · `dedo` simula una pantalla táctil. La barra de abajo ya no
     depende del ancho sino del puntero: con ratón las pestañas se quedan
     arriba aunque la ventana sea angosta, porque abajo no hay pulgar. */
  async function abrir(f, ancho, conSesion, dedo) {
    const p = await b.newPage({
      viewport: { width: ancho || 1360, height: 900 },
      hasTouch: !!dedo, isMobile: !!dedo
    });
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

  /* 2026-12-03 · Esto se comprobaba en UNA página, library, y por eso no se
     vio que cinco páginas seguían teniendo su propio pintor del header: en
     library ganaba el marco, en el perfil y el historial ganaba el viejo.
     Ahora se comprueban las seis. */
  console.log('\n── 2 · lo que ya no está en el header, en las seis ──');
  for (const pg of PRIVADAS) {
    const p = await abrir(pg.f);
    const t = (await leer(p)).textoHeader;
    for (const fuera of ['Planes', 'Quiénes Somos', 'Coach IA', 'Training Lab', 'Mi Dashboard', 'Cerrar Sesión']) {
      ok(pg.f.padEnd(10) + ' ya no dice "' + fuera + '"', !new RegExp(fuera, 'i').test(t),
         t.replace(/\s+/g, ' ').slice(0, 70));
    }
    await p.close();
  }

  console.log('\n── 3 · el menú del perfil ──');
  {
    const p = await abrir('library');
    await p.click('#mgmAvatar');
    await p.waitForTimeout(300);
    const m = await p.evaluate(() => {
      const filas = Array.from(document.querySelectorAll('#mgmMenu a:not(.mgm-cab)'));
      const cab = document.querySelector('#mgmMenu a.mgm-cab');
      return {
        abierto: !!document.querySelector('#mgmMenu.on'),
        correo: (document.querySelector('#mgmMenu .ml') || {}).textContent || '',
        plan: (document.querySelector('#mgmMenu .pl') || {}).textContent || '',
        cabHref: cab ? cab.getAttribute('href') : null,
        cabIr: (document.querySelector('#mgmMenu .ir') || {}).textContent || '',
        /* 2026-12-03 · Cada fila lleva ahora una segunda línea con su valor,
           así que el título se lee del .tx sin su .sub. */
        entradas: filas.map(a => {
          const tx = a.querySelector('.tx');
          if (!tx) return a.textContent.replace(/[◇›]/g, '').trim();
          const sub = tx.querySelector('.sub');
          return tx.textContent.replace(sub ? sub.textContent : '', '')
                   .replace(/[◇›]/g, '').trim();
        }),
        subs: filas.map(a => {
          const s = a.querySelector('.sub');
          return s ? s.textContent.trim() : '';
        }),
        grupos: Array.from(document.querySelectorAll('#mgmMenu .mgm-gr'))
                  .map(g => g.textContent.trim()),
        salirUltimo: filas.length
          ? /Cerrar sesión/.test(filas[filas.length - 1].textContent) : false,
        tema: !!document.querySelector('#mgmTema')
      };
    });
    ok('se abre al tocar la inicial', m.abierto);
    ok('muestra el correo con el que entraste', /gabriel@mygolflab\.golf/.test(m.correo), m.correo);
    ok('y el plan', m.plan === 'Plan Pro', m.plan);

    /* La cabecera es la puerta al perfil, que es la versión completa de esto.
       Lleva el texto escrito porque un nombre no se ve como un enlace. */
    ok('el nombre lleva al perfil', m.cabHref === '/es/profile.html', m.cabHref);
    ok('y lo dice: "ver mi perfil y mis logros"',
       /ver mi perfil y mis logros/i.test(m.cabIr), m.cabIr);

    ok('tres entradas más "Cerrar sesión"', m.entradas.length === 4, m.entradas.join(' | '));
    ok('"Mi ficha" va primera, antes que el plan',
       m.entradas[0] === 'Mi ficha', m.entradas[0]);

    /* 2026-12-03 · Ninguna fila es una etiqueta pelada: cada una muestra su
       valor actual o dice qué gana el jugador al tocarla. */
    ok('la ficha dice cuánto le falta', /completa \d+ de \d+/i.test(m.subs[0]), m.subs[0]);
    ok('ayuda dice qué pasa al tocarla',
       /contesta una persona/i.test(m.subs[2] || ''), m.subs[2]);
    ok('y van agrupadas, como en Whoop', m.grupos.length === 2, m.grupos.join(' | '));
    ok('tiene el interruptor de apariencia', m.tema);
    ok('"Cerrar sesión" va al final, separada', m.salirUltimo, m.entradas.join(' | '));

    /* Lo que salió del menú: historial, cómo grabar y borrar la cuenta. */
    for (const fuera of ['Mi historial', 'Cómo grabar', 'Borrar mi cuenta']) {
      ok('ya no está "' + fuera + '"',
         !m.entradas.some(e => e.indexOf(fuera) > -1), m.entradas.join(' | '));
    }
    /* se cierra al tocar fuera */
    await p.click('body', { position: { x: 20, y: 400 } }).catch(() => {});
    await p.waitForTimeout(250);
    ok('se cierra al tocar fuera',
       !(await p.evaluate(() => !!document.querySelector('#mgmMenu.on'))));
    await p.close();
  }

  console.log('\n── 4 · en teléfono, la barra va abajo ──');
  for (const f of ['dashboard', 'training', 'library']) {
    const p = await abrir(f, 420, true, true);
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

  /* El caso que lo motivó: Safari achicado en un computador. Ahí no hay
     pulgar que alcance una barra abajo, así que las pestañas se quedan
     arriba, en el header, por angosta que esté la ventana. */
  console.log('\n── 4b · ventana angosta con ratón: las pestañas se quedan arriba ──');
  for (const f of ['dashboard', 'library']) {
    const p = await abrir(f, 760, true, false);
    const r = await p.evaluate(() => {
      const t = document.getElementById('mglTabs');
      const ul = document.querySelector('#siteHeader .nav-links');
      return { abajo: !!t && getComputedStyle(t).display !== 'none',
               arriba: !!ul && getComputedStyle(ul).display !== 'none',
               textos: ul ? Array.from(ul.querySelectorAll('a')).map(a => a.textContent.trim()).join('\u00b7') : '' };
    });
    ok(f.padEnd(10) + ' sin barra abajo', !r.abajo);
    ok(f.padEnd(10) + ' con las pestañas arriba', r.arriba);
    ok(f.padEnd(10) + ' y con las cuatro', r.textos === CUATRO, r.textos);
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

  /* 2026-12-03 · La puerta a Mi progreso. Vive en el encabezado del bloque de
     swing, porque Mi progreso abre en orden cronológico inverso y lo primero
     que se ve es ese mismo swing. Sin swing el bloque no existe, así que la
     fila del final de Hoy toma su lugar: una puerta siempre, nunca dos. */
  console.log('\n── 6 · la puerta a Mi progreso, en Hoy ──');
  {
    const p = await abrir('dashboard');

    const vacio = await p.evaluate(() => {
      const f = document.querySelector('.verprog');
      return { fila: !!f && !f.hidden, bloque: !!document.querySelector('#bloqueSwing .bhead') };
    });
    ok('sin swing, el bloque no está', !vacio.bloque);
    ok('sin swing, la fila del final sí', vacio.fila);

    const con = await p.evaluate(() => {
      pintarSwing({ linea: { firme: true, mejoro: true, simple: 'Falla de prueba',
        fecha_anterior: '2026-11-20', mediciones: 5, minimo: 3 } });
      const h = document.querySelector('#bloqueSwing .h2');
      const a = document.querySelector('#bloqueSwing .bhead .link');
      const f = document.querySelector('.verprog');
      return { enc: h && h.textContent.trim(), txt: a && a.textContent.trim(),
               href: a && a.getAttribute('href'), fila: !!f && !f.hidden };
    });
    ok('con swing, el bloque dice "Mi swing"', con.enc === 'Mi swing', con.enc);
    ok('y lleva a Mi progreso', con.href === '/es/logbook.html', con.href);
    ok('diciendo "todo", para que se entienda el alcance',
       /todo mi progreso/i.test(con.txt || ''), con.txt);
    ok('y entonces la fila del final se esconde: nunca dos puertas', !con.fila);

    await p.close();
  }

  /* 2026-12-03 · El recuadro de Hoy ofrece lo que un jugador pudo haber
     hecho. Antes entraba por "Ya entrené" y recién adentro elegía el tipo
     entre cinco opciones.

     2026-12-04 · "Combine" salió de acá. Un Lab Test no se anota de pasada
     como una sesión que ya pasó: es una medición, con su propia pantalla, y
     tiene su línea bajo la SSC. */
  console.log('\n── 7 · las dos cosas que pudiste haber hecho ──');
  {
    const p = await abrir('dashboard');
    const bs = await p.$$eval('.yaentrene button', ns => ns.map(b => b.textContent.trim()));
    ok('ofrece las tres', bs.join(' | ') === 'Ya entren\u00e9 | Ya jugu\u00e9 | Lab Test',
       bs.join(' | '));
    ok('con el nombre nuevo, no "Combine"', !(await p.$('#btnCombine')));

    /* 2026-12-05 · El botón abre la CAPTURA, no la pantalla de lectura: se
       ve igual que los de al lado, así que hace lo mismo que ellos. */
    await p.click('#btnLabTest');
    await p.waitForTimeout(500);
    ok('el botón abre la captura', (await p.textContent('.mgs h3')).trim() === 'Lab Test');
    ok('con las 8 distancias', (await p.$$eval('.mlb-tr', ns => ns.length)) === 8);
    ok('dos números por distancia, no 48 casillas',
       (await p.$$eval('.mlb-n', ns => ns.length)) === 16);
    ok('y un total en vivo', (await p.textContent('#mlbTotal')) === '0');

    /* 3 en zona A y 2 en B son 3x3 + 2x1 = 11 */
    await p.fill('.mlb-n[data-z="a"][data-i="0"]', '3');
    await p.fill('.mlb-n[data-z="b"][data-i="0"]', '2');
    await p.waitForTimeout(200);
    ok('el bloque vale 3 por zona A y 1 por zona B',
       (await p.textContent('.mlb-p[data-p="0"]')) === '11',
       await p.textContent('.mlb-p[data-p="0"]'));
    ok('y el total lo suma', (await p.textContent('#mlbTotal')) === '11');

    await p.fill('.mlb-n[data-z="a"][data-i="0"]', '5');
    await p.waitForTimeout(200);
    ok('avisa si se pasa de las 6 bolas del bloque',
       await p.$eval('.mlb-n[data-z="a"][data-i="0"]', n => n.classList.contains('mal')));

    /* el test se completa o no cuenta */
    await p.fill('.mlb-n[data-z="a"][data-i="0"]', '3');
    await p.click('#mlbOk');
    await p.waitForTimeout(350);
    ok('no deja guardarlo a medias',
       /falta anotar 7/i.test(await p.textContent('.mgs-mal')),
       await p.textContent('.mgs-mal'));

    await p.keyboard.press('Escape');
    await p.waitForTimeout(250);

    /* la puerta al Lab Test vive bajo la SSC */
    const lt = await p.$('.labtest');
    ok('hay una l\u00ednea del Lab Test', !!lt);
    ok('y lleva a su pantalla',
       (await p.getAttribute('.labtest', 'href')) === '/es/metrica.html?m=labtest',
       await p.getAttribute('.labtest', 'href'));
    ok('sin ning\u00fan test dice qu\u00e9 es, no un cero',
       /mide tu juego largo/i.test(await p.textContent('.labtest')),
       await p.textContent('.labtest'));

    for (const [id, titulo] of [['btnYaEntrene', 'Ya entren\u00e9'],
                                ['btnYaJugue', 'Ya jugu\u00e9']]) {
      await p.click('#' + id);
      await p.waitForTimeout(350);
      const t = (await p.textContent('.mgs h3').catch(() => '')).trim();
      ok(id.padEnd(14) + ' abre "' + titulo + '"', t === titulo, t);
      /* sólo la vuelta pide score y putts */
      const nums = await p.$$eval('.mgs-num-campo input', ns => ns.length);
      ok(id.padEnd(14) + (id === 'btnYaJugue' ? ' pide los números' : ' no pide números'),
         id === 'btnYaJugue' ? nums === 3 : nums === 0, String(nums));
      await p.keyboard.press('Escape');
      await p.waitForTimeout(250);
    }
    await p.close();
  }

  /* Las áreas se eligen al EMPEZAR, y son las mismas que se preguntan al
     terminar. Antes la sesión no guardaba ninguna, así que al cerrarla te
     pedía la sensación del putt aunque no hubieras tocado un putter. */
  console.log('\n── 8 · las áreas que elegiste son las que te preguntan ──');
  {
    const p = await abrir('dashboard');
    await p.evaluate(() => window.MGL_SESION_UI.inicio({}));
    await p.waitForTimeout(350);
    const hay = await p.$$eval('#mgsAreasIni .mgs-chip', ns => ns.length);
    ok('al empezar se eligen las áreas', hay === 4, String(hay));

    await p.click('#mgsAreasIni .mgs-chip[data-v="driving"]');
    await p.click('#mgsAreasIni .mgs-chip[data-v="corto"]');
    const on = await p.$$eval('#mgsAreasIni .mgs-chip.on', ns => ns.map(c => c.getAttribute('data-v')));
    ok('y se pueden marcar varias', on.join(',') === 'driving,corto', on.join(','));

    await p.keyboard.press('Escape');
    await p.waitForTimeout(250);

    /* al terminar, sólo esas dos */
    await p.evaluate(() => {
      window.MGL_SESIONES.actual = () => ({ id: 's1', tipo: 'entrenamiento',
        areas: ['driving', 'corto'], inicio: new Date().toISOString() });
      window.MGL_SESION_UI.cierre();
    });
    await p.waitForTimeout(400);
    const pide = await p.$$eval('.mgs-ssc', ns => ns.map(n => n.getAttribute('data-area')));
    ok('al terminar pregunta sólo esas dos', pide.join(',') === 'driving,corto', pide.join(','));
    await p.close();
  }

  /* 2026-12-03 · El buscador de drills del cierre. Trae sólo los de las
     áreas entrenadas: si no tocaste un putter, buscar entre los 270 sería
     hacerte descartar a mano los de putting. */
  console.log('\n── 9 · el buscador de drills al terminar ──');
  {
    const p = await abrir('dashboard');
    await p.evaluate(() => {
      const M = window.MGL_SESIONES;
      M.actual = () => ({ id: 's1', tipo: 'entrenamiento',
        areas: ['driving', 'corto'], inicio: new Date().toISOString() });
      M.drillsDeAreas = async () => ([
        { id: 't1', nombre: 'Ventana de salida', categoria: 'Tee', tipologia: 'Dispersión' },
        { id: 'c1', nombre: 'Técnica de chip bajo', categoria: 'Short Game',
          tipologia: 'Adaptabilidad', puntuacion: 'numerica' },
        { id: 'l1', nombre: 'Racha de cinco', categoria: 'Putting',
          tipologia: 'Presión', puntuacion: 'logrado' }
      ]);
      window.MGL_SESION_UI.cierre();
    });
    await p.waitForTimeout(500);
    ok('hay un buscador', !!(await p.$('#mgsBuscaDrill')));
    ok('y va ANTES de la sensación de control', await p.evaluate(() => {
      const t = document.body.innerHTML;
      return t.indexOf('mgsBuscaDrill') < t.indexOf('mgs-tit');
    }));

    /* escribir sin acentos tiene que encontrar lo acentuado */
    await p.fill('#mgsBuscaDrill', 'tecnica');
    await p.waitForTimeout(250);
    const r1 = await p.$$eval('.mgs-op', ns => ns.map(n => n.firstChild.textContent));
    ok('"tecnica" encuentra "Técnica"', r1.join('') === 'Técnica de chip bajo', r1.join('|'));

    await p.click('.mgs-op');
    await p.waitForTimeout(250);
    const el = await p.$$eval('.mgs-elegidos .mgs-fila', ns => ns.length);
    ok('al tocarlo queda una fila', el === 1, String(el));

    /* 2026-12-04 · Cada fila trae su campo de resultado, con la forma que
       corresponde al drill. El de chip es numérico. */
    ok('la fila trae dónde anotar el resultado', !!(await p.$('.mgs-elegidos .mgs-num')));
    await p.fill('.mgs-elegidos .mgs-num', '8');
    await p.waitForTimeout(120);
    ok('y el resultado queda escrito', await p.evaluate(() =>
      document.querySelector('.mgs-elegidos .mgs-num').value === '8'));

    /* Un drill de "logrado" no pide un número: pide sí o no. */
    await p.fill('#mgsBuscaDrill', 'racha');
    await p.waitForTimeout(250);
    await p.click('.mgs-op');
    await p.waitForTimeout(250);
    ok('el de logrado ofrece sí/no', (await p.$$eval('.mgs-sn', ns => ns.length)) === 2);
    ok('y no un campo numérico propio',
       (await p.$$eval('.mgs-elegidos .mgs-num', ns => ns.length)) === 1);
    await p.click('.mgs-sn[data-v="1"]');
    await p.waitForTimeout(150);
    ok('al marcarlo queda marcado', !!(await p.$('.mgs-sn.on')));
    ok('y el número del primero no se perdió', await p.evaluate(() =>
      document.querySelector('.mgs-elegidos .mgs-num').value === '8'));

    /* y no se puede elegir dos veces el mismo */
    await p.fill('#mgsBuscaDrill', 'tecnica');
    await p.waitForTimeout(250);
    ok('ya no aparece en la lista', (await p.$$eval('.mgs-op', ns => ns.length)) === 0);
    await p.close();
  }

  /* 2026-12-03 · Los cambios del brief de esta noche. */
  console.log('\n── 10 · empezar a entrenar: sólo las áreas ──');
  {
    const p = await abrir('dashboard');
    await p.evaluate(() => { window.MGL_SESION_UI.inicio(); });
    await p.waitForTimeout(400);
    ok('pregunta qué vas a entrenar', !!(await p.$('#mgsAreasIni')));
    ok('y ya no pregunta dónde', !(await p.$('#mgsLugar')));
    ok('el párrafo largo se acortó', await p.evaluate(() => {
      var d = document.querySelector('.mgs .sub');
      return !!d && d.textContent.length < 60;
    }));
    await p.close();
  }

  console.log('\n── 11 · bajo el umbral: gris, no rojo ──');
  {
    const p = await abrir('dashboard');
    await p.evaluate(() => {
      var M = window.MGL_SESIONES;
      M.actual = () => ({ id: 's1', tipo: 'entrenamiento', areas: ['driving'],
        inicio: new Date(Date.now() - 3600000).toISOString() });
      M.drillsDeAreas = async () => ([]);
      window.MGL_SESION_UI.cierre();
    });
    await p.waitForTimeout(400);

    /* un 5: bajo el umbral */
    await p.$eval('.mgs-ssc[data-area="driving"] .mgs-rango', n => {
      n.value = 5; n.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p.waitForTimeout(120);
    const bajo = await p.evaluate(() => {
      var r = document.querySelector('.mgs-ssc[data-area="driving"] .mgs-rango');
      var v = document.querySelector('.mgs-val[data-v="driving"]');
      return { punto: r.classList.contains('bajo'), numero: v.classList.contains('bajo') };
    });
    ok('el punto se marca bajo el umbral', bajo.punto);
    ok('y el número lo sigue', bajo.numero);
    ok('el gris no es el rojo de los errores', await p.evaluate(() => {
      var css = Array.from(document.querySelectorAll('style'))
        .map(s => s.textContent).join('');
      return css.indexOf('.mgs-rango.tocado.bajo::-webkit-slider-thumb{background:#8a8a8a}') > -1
          && css.indexOf('.mgs-rango.tocado.bajo::-webkit-slider-thumb{background:#C85A4A}') === -1;
    }));

    /* un 8: sobre el umbral, vuelve el teal */
    await p.$eval('.mgs-ssc[data-area="driving"] .mgs-rango', n => {
      n.value = 8; n.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p.waitForTimeout(120);
    ok('sobre el umbral se le quita la marca', await p.evaluate(() =>
      !document.querySelector('.mgs-ssc[data-area="driving"] .mgs-rango').classList.contains('bajo')));

    /* lo que escribes, en blanco */
    ok('la nota no hereda el gris de los avisos', await p.evaluate(() => {
      var t = document.querySelector('#mgsNota');
      if (!t) return false;
      var c = getComputedStyle(t);
      return c.color === 'rgb(255, 255, 255)' && parseFloat(c.fontSize) > 13;
    }));

    /* las horas, con el inicio real */
    ok('el cierre pregunta las dos horas', !!(await p.$('#mgsIni')) && !!(await p.$('#mgsFin')));
    await p.fill('#mgsIni', '09:00');
    await p.fill('#mgsFin', '11:30');
    await p.waitForTimeout(150);
    ok('y calcula la duración', (await p.textContent('#mgsDur2')) === '2 h 30 min',
       await p.textContent('#mgsDur2'));
    await p.fill('#mgsFin', '08:00');
    await p.waitForTimeout(150);
    ok('avisa si el término va antes del inicio',
       (await p.textContent('#mgsDur2')) === 'revisa las horas');
    await p.close();
  }

  console.log('\n════════════════════════════════════════');
  console.log(ok_ + ' pasaron · ' + mal + ' fallaron');
  await b.close();
  process.exit(mal ? 1 : 0);
})();
