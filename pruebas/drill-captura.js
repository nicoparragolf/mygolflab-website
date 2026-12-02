/* Comprueba que el resultado de un drill se guarde y cuelgue de la sesión.
   Necesita el sitio servido en el puerto 8099.
   Corre con: node pruebas/drill-captura.js

   El catálogo de drills se pide por REST a Supabase, así que esa ruta se
   intercepta con un catálogo chico: así la prueba no depende de la red ni de
   que la base tenga 270 drills. */
const { chromium } = require('playwright');

/* El máximo sugerido sale del texto de puntuación de la VARIANTE, así que el
   catálogo de prueba tiene que traer variaciones como las de verdad. */
const variante = (min, pelotas, maximo) => ({
  nivel: 'beginner', duracion: min + ' min', num_pelotas: pelotas,
  elementos: ['conos'], descripcion: 'Descripción de prueba.',
  puntuacion: { sistema: '1 punto por acierto, máximo ' + maximo + '.' }
});

const CATALOGO = [
  /* drills.id es TEXTO en la base, y openModal compara con ===, así que acá
     también tiene que ser texto: con números el modal no abre. */
  { id: '101', name: 'Escalera de putts', category: 'Putting', tipologia: 'Precisión',
    objetivo: 'Calibrar distancia', tipo_puntuacion: 'puntos',
    nota: 'Suma 1 punto por cada putt dentro del círculo.',
    variaciones: { beginner: variante(20, 10, 10) } },
  { id: '102', name: 'Chip al aro', category: 'Short Game', tipologia: 'Precisión',
    objetivo: 'Control de carrera', tipo_puntuacion: 'puntos',
    nota: '1 punto por bola en el aro.',
    variaciones: { beginner: variante(15, 12, 12) } }
];

/* `abierta` decide si ya hay una sesión en curso cuando se guarda el drill.
   `conFoco` decide si hay un foco vigente, que es la falla que se etiqueta. */
function stub(abierta, conFoco) {
  return `(function(){
    var sesiones = ${abierta
      ? "[{ id:'s1', user_id:'u1', estado:'en_curso', tipo:'entrenamiento', lugar:'Cancha de práctica', inicio:new Date(Date.now()-30*60000).toISOString(), areas:['putt'] }]"
      : "[]"};
    var drills = [];
    var focos = ${conFoco
      ? "[{ id:'f1', user_id:'u1', falla:'early_extension', pilar:'BT', estado:'en_curso', fecha_inicio:new Date(Date.now()-5*86400000).toISOString() }]"
      : "[]"};
    var perfil = { id:'u1', plan:'pro', pro_expires_at:null };

    window.__t = { sesiones: sesiones, drills: drills };

    function tabla(n){
      if(n==='sesiones') return sesiones;
      if(n==='training_sessions') return drills;
      if(n==='swing_focos') return focos;
      if(n==='ssc_registros') return [];
      if(n==='drill_favoritos') return [];
      return [];
    }

    window.supabase = { createClient: function(){
      return {
        auth: { getSession: function(){
          return Promise.resolve({ data:{ session:{ user:{ id:'u1',
            email:'g@mygolflab.golf' } } } });
        } },
        from: function(n){
          var filtros = [], op='select', payload=null;
          function filas(){ return tabla(n).filter(function(r){
            return filtros.every(function(f){ return f(r); }); }); }
          function correr(){
            if(op==='insert'){
              var lista = Array.isArray(payload)?payload:[payload];
              var hechas = lista.map(function(p,i){
                var f = Object.assign({ id:n[0]+'-'+(tabla(n).length+i+1),
                                        created_at:new Date().toISOString() }, p);
                tabla(n).push(f); return f; });
              return Promise.resolve({ data:hechas, error:null });
            }
            if(op==='update'){
              var f = filas(); f.forEach(function(r){ Object.assign(r, payload); });
              return Promise.resolve({ data:f, error:null });
            }
            return Promise.resolve({ data:filas(), error:null });
          }
          var api = {
            select: function(){ return api; },
            eq: function(k,v){ filtros.push(function(r){ return r[k]===v; }); return api; },
            neq: function(k,v){ filtros.push(function(r){ return r[k]!==v; }); return api; },
            order: function(){ return api; },
            limit: function(){ return correr(); },
            insert: function(p){ op='insert'; payload=p; return api; },
            update: function(p){ op='update'; payload=p; return api; },
            maybeSingle: function(){
              if(n==='profiles') return Promise.resolve({ data:perfil, error:null });
              var f = filas(); return Promise.resolve({ data:f[0]||null, error:null });
            },
            single: function(){ var f = filas(); return Promise.resolve({ data:f[0]||null, error:null }); },
            then: function(r,j){ return correr().then(r,j); }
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

/* Un solo manejador: el catálogo se responde con el de la prueba y todo lo
   demás que no sea el sitio local se corta. Con dos rutas separadas gana la
   que se registró después, y el catch-all se comía el catálogo. */
async function cortar(p) {
  await p.route('**/*', r => {
    const u = r.request().url();
    if (/\/rest\/v1\/drills/.test(u)) {
      return r.fulfill({ status: 200, contentType: 'application/json',
                         body: JSON.stringify(CATALOGO) });
    }
    return u.startsWith('http://localhost:8099') ? r.continue() : r.abort();
  });
}

(async () => {
  const b = await chromium.launch();

  async function pagina(abierta, conFoco) {
    const p = await b.newPage({ viewport: { width: 420, height: 1100 } });
    await cortar(p);
    await p.addInitScript(stub(abierta, conFoco));
    await p.goto('http://localhost:8099/es/training.html',
                 { waitUntil: 'domcontentloaded' }).catch(() => {});
    await p.waitForFunction(() => window.MGL_TRAINING_OK !== undefined, null,
                            { timeout: 12000 }).catch(() => {});
    await p.waitForTimeout(600);
    return p;
  }

  console.log('\n── 1 · el archivo por fin corre ──');
  {
    const p = await pagina(true, true);
    ok('mgl-training.js se instaló',
       (await p.evaluate(() => window.MGL_TRAINING_OK)) === true,
       String(await p.evaluate(() => window.MGL_TRAINING_OK)));
    ok('y expone su estado', !!(await p.evaluate(() => !!window.MGL_TRAINING)));
    ok('leyó el foco vigente',
       (await p.evaluate(() => window.MGL_TRAINING.fallaFoco)) === 'early_extension',
       String(await p.evaluate(() => window.MGL_TRAINING.fallaFoco)));
    await p.close();
  }

  console.log('\n── 2 · las cifras inventadas de la cabecera ──');
  {
    const p = await pagina(true, true);
    const cifras = await p.$$eval('.hero-stat', ns => ns.map(n => ({
      v: n.querySelector('.hero-stat-val').textContent.replace(/\s+/g, ' ').trim(),
      l: n.querySelector('.hero-stat-label').textContent.trim()
    })));
    ok('ya no dice "7 días" de racha', !/^7/.test(cifras[0].v), JSON.stringify(cifras[0]));
    ok('ya no dice "142" drills completados', cifras[2].v !== '142', cifras[2].v);
    ok('ya no dice "4.2/5" de constancia', !/^4\.2/.test(cifras[3].v), cifras[3].v);
    ok('la racha se mide en semanas, no en días',
       /semana/.test(cifras[0].v) || cifras[0].v === '—' || cifras[0].v === '0',
       cifras[0].v);
    ok('"Drills disponibles" sigue saliendo del catálogo', cifras[1].v === '2', cifras[1].v);
    await p.close();
  }

  console.log('\n── 3 · guardar un drill con la sesión abierta ──');
  {
    const p = await pagina(true, true);
    await p.click('.card');
    await p.waitForTimeout(700);

    ok('el panel de registro aparece dentro del drill', !!(await p.$('#mglGuardar')));
    ok('sugiere el puntaje máximo del texto del drill',
       (await p.inputValue('#mglMax')) === '10', await p.inputValue('#mglMax'));

    await p.fill('#mglPts', '8');
    await p.fill('#mglMin', '25');
    await p.click('#mglGuardar');
    await p.waitForTimeout(900);

    const t = await p.evaluate(() => window.__t);
    ok('guardó una fila', t.drills.length === 1, String(t.drills.length));
    const f = t.drills[0] || {};
    ok('cuelga de la sesión abierta', f.sesion_id === 's1', String(f.sesion_id));
    ok('con el puntaje', f.puntaje === 8, String(f.puntaje));
    ok('su máximo', f.puntaje_max === 10, String(f.puntaje_max));
    ok('sus minutos', f.duracion_min === 25, String(f.duracion_min));
    ok('la categoría, que es lo que necesita Mapa completo',
       f.categoria === 'Putting', String(f.categoria));
    ok('y la falla del foco, no el componente viejo',
       f.falla === 'early_extension', String(f.falla));
    ok('ya no escribe `componente`', f.componente === undefined,
       JSON.stringify(f.componente));
    ok('no abrió una sesión de más', t.sesiones.length === 1, String(t.sesiones.length));
    ok('el aviso dice que quedó en la sesión',
       /Queda en tu sesión/.test(await p.textContent('#mglMsg').catch(() => '')),
       await p.textContent('#mglMsg').catch(() => ''));
    await p.close();
  }

  console.log('\n── 4 · sin sesión abierta, se abre una ──');
  {
    const p = await pagina(false, true);
    await p.click('.card');
    await p.waitForTimeout(700);
    await p.fill('#mglPts', '6');
    await p.click('#mglGuardar');
    await p.waitForTimeout(900);

    const t = await p.evaluate(() => window.__t);
    ok('se abrió una sesión', t.sesiones.length === 1, String(t.sesiones.length));
    ok('en curso', t.sesiones[0].estado === 'en_curso', t.sesiones[0].estado);
    ok('de tipo entrenamiento', t.sesiones[0].tipo === 'entrenamiento', t.sesiones[0].tipo);
    ok('y el drill cuelga de ella',
       t.drills[0] && t.drills[0].sesion_id === t.sesiones[0].id,
       t.drills[0] && String(t.drills[0].sesion_id));
    ok('con el área del drill ya marcada',
       JSON.stringify((t.sesiones[0].areas || [])) === JSON.stringify(['putt']),
       JSON.stringify(t.sesiones[0].areas));
    await p.close();
  }

  console.log('\n── 5 · sin foco, se guarda igual ──');
  {
    const p = await pagina(true, false);
    await p.click('.card');
    await p.waitForTimeout(700);
    await p.fill('#mglPts', '4');
    await p.click('#mglGuardar');
    await p.waitForTimeout(900);
    const t = await p.evaluate(() => window.__t);
    ok('el drill se guardó', t.drills.length === 1, String(t.drills.length));
    ok('con la falla en nulo, no inventada',
       t.drills[0].falla === null, JSON.stringify(t.drills[0].falla));
    await p.close();
  }

  console.log('\n── 6 · dos drills seguidos son una sola sesión ──');
  {
    const p = await pagina(false, true);
    for (const i of [0, 1]) {
      await p.$$eval('.card', (ns, k) => ns[k].click(), i);
      await p.waitForTimeout(700);
      await p.fill('#mglPts', '5');
      await p.click('#mglGuardar');
      /* guardar() cierra el modal solo a los 1300 ms; se espera eso y se
         confirma que cerró antes de abrir el siguiente drill. */
      await p.waitForFunction(
        () => !document.getElementById('modalBack').classList.contains('open'),
        null, { timeout: 5000 }).catch(() => {});
      await p.waitForTimeout(400);
    }
    const t = await p.evaluate(() => window.__t);
    ok('dos drills guardados', t.drills.length === 2, String(t.drills.length));
    ok('y una sola sesión', t.sesiones.length === 1, String(t.sesiones.length));
    ok('los dos apuntan a la misma',
       t.drills[0].sesion_id === t.drills[1].sesion_id,
       t.drills.map(d => d.sesion_id).join(' / '));
    await p.close();
  }

  console.log('\n── 7 · la racha coincide con la del resto del producto ──');
  {
    /* cuatro semanas seguidas de sesiones terminadas */
    const p = await b.newPage({ viewport: { width: 420, height: 1100 } });
    await cortar(p);
    await p.addInitScript(`(function(){
      var d = function(n){ return new Date(Date.now()-n*86400000).toISOString(); };
      var sesiones = [2,9,16,23].map(function(n,i){
        return { id:'s'+i, user_id:'u1', estado:'terminada', tipo:'entrenamiento',
                 inicio:d(n), areas:['putt'] }; });
      var drills = [];
      window.__t = { sesiones: sesiones, drills: drills };
      function tabla(n){
        if(n==='sesiones') return sesiones;
        if(n==='training_sessions') return drills;
        return [];
      }
      window.supabase = { createClient: function(){ return {
        auth:{ getSession:function(){ return Promise.resolve({data:{session:{user:{id:'u1'}}}}); } },
        from:function(n){
          var filtros=[], op='select', payload=null;
          function filas(){ return tabla(n).filter(function(r){ return filtros.every(function(f){return f(r);}); }); }
          function correr(){
            if(op==='insert'){ var l=Array.isArray(payload)?payload:[payload];
              var h=l.map(function(p,i){ var f=Object.assign({id:'x'+i,created_at:new Date().toISOString()},p); tabla(n).push(f); return f; });
              return Promise.resolve({data:h,error:null}); }
            return Promise.resolve({data:filas(),error:null}); }
          var api={ select:function(){return api;}, eq:function(k,v){ filtros.push(function(r){return r[k]===v;}); return api; },
            order:function(){return api;}, limit:function(){return correr();},
            insert:function(p){op='insert';payload=p;return api;}, update:function(p){op='update';payload=p;return api;},
            maybeSingle:function(){ return Promise.resolve({ data:(n==='profiles'?{plan:'pro',pro_expires_at:null}:filas()[0]||null), error:null }); },
            then:function(r,j){ return correr().then(r,j); } };
          return api; } }; } };
    })();`);
    await p.goto('http://localhost:8099/es/training.html', { waitUntil: 'domcontentloaded' }).catch(()=>{});
    await p.waitForFunction(() => window.MGL_TRAINING_OK !== undefined, null, { timeout: 12000 }).catch(()=>{});
    await p.waitForTimeout(700);

    const v = await p.textContent('.hero-stat .hero-stat-val').catch(()=>'');
    ok('cuatro semanas seguidas se muestran como 4 semanas',
       /^4\s*semanas/.test((v||'').replace(/\s+/g, ' ').trim()),
       (v||'').replace(/\s+/g,' ').trim());
    await p.close();
  }

  console.log('\n── 8 · si el catálogo no carga, se dice ──');
  {
    /* Antes, con la consulta caída, la página mostraba 36 drills inventados
       llamados "Putting Drill 1" y compañía. */
    const p = await b.newPage({ viewport: { width: 420, height: 1100 } });
    await p.route('**/*', r => {
      const u = r.request().url();
      if (/\/rest\/v1\/drills/.test(u)) return r.abort();   /* la consulta falla */
      return u.startsWith('http://localhost:8099') ? r.continue() : r.abort();
    });
    await p.addInitScript(stub(false, false));
    await p.goto('http://localhost:8099/es/training.html',
                 { waitUntil: 'domcontentloaded' }).catch(() => {});
    await p.waitForTimeout(2500);

    /* innerText y no textContent: el script va dentro del <body>, así que
       textContent devuelve también el código y los comentarios. */
    const txt = await p.evaluate(() => document.body.innerText);
    ok('avisa que no pudo cargar los drills',
       /No pudimos cargar los drills/.test(txt));
    ok('y aclara que no es la cuenta del jugador',
       /no de tu cuenta/.test(txt));
    ok('ofrece reintentar', !!(await p.$('#reintentarCatalogo')));
    ok('NO muestra drills inventados', !/Drill 1|previsualizaci/.test(txt),
       (txt.match(/Drill \d/g) || []).slice(0, 3).join(','));
    ok('y no dibuja ninguna tarjeta', (await p.$$eval('.card', ns => ns.length)) === 0,
       String(await p.$$eval('.card', ns => ns.length)));

    /* el reintento vuelve a pedir, y ahora sí responde */
    await p.unroute('**/*');
    await cortar(p);
    await p.click('#reintentarCatalogo');
    await p.waitForTimeout(2000);
    ok('al reintentar carga el catálogo de verdad',
       (await p.$$eval('.card', ns => ns.length)) === 2,
       String(await p.$$eval('.card', ns => ns.length)));
    await p.close();
  }

  console.log('\n── 9 · sin catálogo, la sesión y el candado siguen funcionando ──');
  {
    /* Al desacoplar el catálogo de lo demás, estas dos tienen que seguir
       vivas aunque los drills no carguen: son lo que el jugador necesita
       justamente cuando algo falló. */
    const p = await b.newPage({ viewport: { width: 420, height: 1100 } });
    await p.route('**/*', r => {
      const u = r.request().url();
      if (/\/rest\/v1\/drills/.test(u)) return r.abort();
      return u.startsWith('http://localhost:8099') ? r.continue() : r.abort();
    });
    await p.addInitScript(stub(true, true));
    await p.goto('http://localhost:8099/es/training.html',
                 { waitUntil: 'domcontentloaded' }).catch(() => {});
    await p.waitForTimeout(2600);

    const barra = (await p.textContent('#mglBarraSesion').catch(() => '') || '');
    ok('la barra de sesión se dibuja igual', /sesión abierta/.test(barra),
       barra.replace(/\s+/g, ' ').trim().slice(0, 70));
    ok('y ofrece cerrarla', !!(await p.$('#bsCerrar')));
    ok('el planificador decidió su puerta',
       !!(await p.$('.plan-lock-overlay, #pfBtn')));
    ok('y el error del catálogo también está',
       /No pudimos cargar los drills/.test(await p.evaluate(() => document.body.innerText)));
    await p.close();
  }

  console.log('\n════════════════════════════════════════');
  console.log(ok_ + ' pasaron · ' + mal + ' fallaron');
  await b.close();
  process.exit(mal ? 1 : 0);
})();
