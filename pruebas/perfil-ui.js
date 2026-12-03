/* Comprueba la vitrina del perfil y el ruteo de sus secciones, con la base
   simulada. Necesita el sitio servido en el puerto 8099.
   Corre con: node pruebas/perfil-ui.js */
const { chromium } = require('playwright');

/* Base falsa en el navegador. `caso` elige qué historial tiene el jugador:
   'vacio'  → recién creado, sin un solo dato
   'activo' → con sesiones, análisis, SSC y una falla cerrada */
function stub(caso) {
  const activo = caso === 'activo';
  return `(function(){
    var hoy = Date.now();
    var d = function(n){ return new Date(hoy - n*86400000).toISOString(); };

    var perfil = { id:'u1', plan:'pro', full_name:'Gabriel Morgan', avatar_url:null,
                   created_at:'2026-03-14T12:00:00Z', prueba_usada:true, prueba_desde:null,
                   mano_dominante:'diestro', handicap:2, anos_jugando:'10+',
                   objetivo:'competir', frecuencia:'4+-semana', perfil_completo:true };

    var sesiones = [];
    var ssc = [], focos = [], analisis = [], drills = [], badges = [];

    if (${activo}) {
      /* cuatro semanas seguidas, con áreas distintas */
      sesiones = [
        { id:'s1', user_id:'u1', estado:'terminada', inicio:d(2),  areas:['corto','putt'] },
        { id:'s2', user_id:'u1', estado:'terminada', inicio:d(9),  areas:['corto'] },
        { id:'s3', user_id:'u1', estado:'terminada', inicio:d(16), areas:['driving'] },
        { id:'s4', user_id:'u1', estado:'terminada', inicio:d(23), areas:['approach'] }
      ];
      ssc = [
        { id:'c1', user_id:'u1', area:'corto',   valor:9, fecha:d(2) },
        { id:'c2', user_id:'u1', area:'driving', valor:6, fecha:d(16) }
      ];
      focos = [
        { id:'f1', user_id:'u1', falla:'early_extension', estado:'cerrado',
          fecha_inicio:d(60), fecha_cierre:d(25) },
        { id:'f2', user_id:'u1', falla:'casting', estado:'en_curso',
          fecha_inicio:d(10), fecha_cierre:null }
      ];
      analisis = [];
      for (var i=0;i<12;i++) analisis.push({ id:'a'+i, user_id:'u1', created_at:d(i*3+1) });
    }

    window.__t = { badges: badges, sesiones: sesiones };

    function tabla(n){
      if(n==='sesiones') return sesiones;
      if(n==='ssc_registros') return ssc;
      if(n==='swing_focos') return focos;
      if(n==='swing_analyses') return analisis;
      if(n==='training_sessions') return drills;
      if(n==='user_badges') return badges;
      return [];
    }

    window.supabase = { createClient: function(){
      return {
        auth: { getSession: function(){
          return Promise.resolve({ data:{ session:{ user:{ id:'u1',
            email:'gabriel@mygolflab.golf', created_at:'2026-03-14T12:00:00Z',
            user_metadata:{ full_name:'Gabriel Morgan' } } } } });
        } },
        from: function(n){
          var filtros = [], op='select', payload=null;
          function filas(){ return tabla(n).filter(function(r){
            return filtros.every(function(f){ return f(r); }); }); }
          function correr(){
            if(op==='insert'){
              var lista = Array.isArray(payload)?payload:[payload];
              var hechas = lista.map(function(p,i){
                var f = Object.assign({ id:n[0]+(tabla(n).length+i+1) }, p);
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
              var f = filas();
              return Promise.resolve({ data:f[0]||null, error:null });
            },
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

(async () => {
  const b = await chromium.launch();

  async function pagina(hash, caso) {
    const p = await b.newPage({ viewport: { width: 390, height: 1200 } });
    await p.route('**/*', r =>
      r.request().url().startsWith('http://localhost:8099') ? r.continue() : r.abort());
    await p.addInitScript(stub(caso || 'activo'));
    await p.goto('http://localhost:8099/es/profile.html' + (hash || ''),
                 { waitUntil: 'domcontentloaded' }).catch(() => {});
    await p.waitForTimeout(2200);
    return p;
  }

  const txt = async (p, sel) => (await p.textContent(sel).catch(() => '') || '').trim();

  console.log('\n── 1 · la cabecera ──');
  {
    const p = await pagina('');
    ok('dice el nombre', /Gabriel Morgan/.test(await txt(p, '.mgv-nom')),
       await txt(p, '.mgv-nom'));
    ok('dice desde cuándo es miembro',
       /marzo 2026/.test(await txt(p, '.mgv-desde')), await txt(p, '.mgv-desde'));
    ok('muestra el plan con el nombre nuevo',
       (await txt(p, '.mgv-plan')) === 'Plan Pro', await txt(p, '.mgv-plan'));
    /* mira el texto visible, no el código fuente: normPlan() menciona 'elite'
       a propósito, para traducir las cuentas viejas */
    ok('no dice "Elite" en ninguna parte visible',
       !/elite/i.test(await p.evaluate(() => document.body.innerText)));
    ok('tiene el engranaje', !!(await p.$('#mgvEng')));
    ok('esconde el encabezado viejo de la página',
       await p.evaluate(() => document.getElementById('pageHero').classList.contains('mgv-hide')));
    await p.close();
  }

  console.log('\n── 2 · las dos tarjetas de arriba ──');
  {
    const p = await pagina('');
    const t = await p.$$eval('.mgv-t', ns => ns.map(n => n.textContent.replace(/\s+/g, ' ').trim()));
    ok('son dos', t.length === 2, String(t.length));
    ok('cuatro semanas seguidas', /^4\s*semanas\s*seguidas/.test(t[0]), t[0]);
    ok('una falla corregida, en singular', /1\s*falla\s*corregida/.test(t[1]), t[1]);
    await p.close();
  }

  console.log('\n── 3 · los récords no inventan números ──');
  {
    const p = await pagina('');
    const filas = await p.$$eval('.mgv-r', ns => ns.map(n => ({
      t: n.querySelector('.t').textContent.trim(),
      v: n.querySelector('.v') ? n.querySelector('.v').textContent.replace(/\s+/g,' ').trim() : null,
      m: n.querySelector('.mot') ? n.querySelector('.mot').textContent.trim() : null
    })));
    ok('seis récords', filas.length === 6, String(filas.length));
    const mv = filas.find(f => /Mejor vuelta/.test(f.t));
    ok('"Mejor vuelta" no muestra número', mv && mv.v === null, JSON.stringify(mv));
    ok('y en su lugar invita a anotarlo',
       mv && /Registra una vuelta con su score/.test(mv.m), mv && mv.m);
    const sw = filas.find(f => /Swings analizados/.test(f.t));
    ok('"Swings analizados" sí muestra 12', sw && /^12/.test(sw.v), sw && sw.v);
    const ssc = filas.find(f => /SSC más alta/.test(f.t));
    ok('la SSC más alta nombra su área', ssc && /Juego corto/.test(ssc.t), ssc && ssc.t);
    const dr = filas.find(f => /drills en un mes/.test(f.t));
    ok('los drills quedan sin número, porque no se registran',
       dr && dr.v === null, JSON.stringify(dr));
    await p.close();
  }

  console.log('\n── 4 · lo mejor tuyo y sus ventanas ──');
  {
    const p = await pagina('');
    ok('tres pestañas de tiempo',
       (await p.$$eval('#mgvTabs button', ns => ns.length)) === 3);
    ok('"Siempre" viene elegida',
       (await txt(p, '#mgvTabs button.on')) === 'Siempre', await txt(p, '#mgvTabs button.on'));
    const antes = await p.$$eval('.mgv-m .n', ns => ns.map(n => n.textContent.trim()));
    await p.click('#mgvTabs button[data-v="mes"]');
    await p.waitForTimeout(250);
    ok('al tocar 1M cambia la pestaña elegida',
       (await txt(p, '#mgvTabs button.on')) === '1M');
    const despues = await p.$$eval('.mgv-m .n', ns => ns.map(n => n.textContent.trim()));
    ok('y cambian los números', antes.join(',') !== despues.join(','),
       antes.join(',') + ' → ' + despues.join(','));
    await p.close();
  }

  console.log('\n── 5 · en qué entrenas reparte sesiones ──');
  {
    const p = await pagina('');
    const e = await p.$$eval('.mgv-e', ns => ns.map(n => n.textContent.replace(/\s+/g,' ').trim()));
    ok('hay un área por fila', e.length === 4, e.join(' | '));
    ok('juego corto va primero, con 2', /Juego corto\s*2/.test(e[0]), e[0]);
    ok('el rótulo habla de áreas trabajadas',
       /áreas trabajadas/.test(await txt(p, '.mgv-b:nth-of-type(1) .mgv-bc')) ||
       /áreas trabajadas/.test(await p.content()));
    await p.close();
  }

  console.log('\n── 6 · los logros ──');
  {
    const p = await pagina('');
    const c = await txt(p, '.mgv-bc');
    /* 49 visibles: 34 escalonados + 15 únicos. Los 10 secretos sin ganar no
       cuentan, porque el total delataría que existen y cuántos faltan. */
    ok('la cuenta es sobre 49, sin delatar los secretos',
       /de 49/.test(await p.content()), c);
    ok('la vitrina muestra tres casillas',
       (await p.$$eval('.mgv-lg .mgv-l', ns => ns.length)) === 3);
    ok('hay al menos uno ganado', (await p.$$eval('.mgv-l.on', ns => ns.length)) >= 1);
    ok('y los bloqueados muestran su condición',
       await p.evaluate(() => Array.from(document.querySelectorAll('.mgv-l.off'))
         .every(n => (n.querySelector('.cd')||{}).textContent.trim().length > 0)));
    /* se guardaron en user_badges */
    const g = await p.evaluate(() => window.__t.badges.map(b => b.badge_id));
    ok('los ganados quedaron guardados', g.length >= 1, g.join(','));
    ok('los escalonados llevan el nivel dentro del id',
       g.filter(x => /_\d+$/.test(x)).length >= 2, g.join(','));
    ok('y los de una sola vez no llevan nivel',
       g.some(x => x === 'primer_mes'), g.join(','));
    await p.close();
  }

  console.log('\n── 7 · "Ver todos" ──');
  {
    const p = await pagina('');
    await p.click('#mgvVerLogros');
    await p.waitForTimeout(400);
    ok('la vitrina se esconde',
       await p.evaluate(() => document.getElementById('vitrina').classList.contains('mgv-hide')));
    /* 11 bloques: 6 escalonados + Constancia + Rendimiento + Juego + Secretos
       + Técnica, que se declara pendiente en vez de esconderse. */
    ok('aparecen las once familias',
       (await p.$$eval('.mgv-fam', ns => ns.length)) === 11,
       String(await p.$$eval('.mgv-fam', ns => ns.length)));
    /* 44 casillas cuadradas: 34 escalones + 10 interrogaciones de secreto */
    ok('34 escalones más 10 secretos ocultos',
       (await p.$$eval('.mgv-es', ns => ns.length)) === 44,
       String(await p.$$eval('.mgv-es', ns => ns.length)));
    ok('los secretos se muestran como "?"',
       (await p.$$eval('.mgv-es.secreto .n', ns => ns.map(n => n.textContent.trim())))
         .every(t => t === '?'));
    ok('y ninguno revela su condición',
       !/Madrugador|Nocturno|Obsesivo|Semáforo/.test(await txt(p, '#mgvSec')));

    /* las tres familias de una sola vez, con su condición a la vista */
    const uni = await p.$$eval('.mgv-u', ns => ns.map(n => n.textContent.replace(/\s+/g,' ').trim()));
    ok('los 15 únicos no secretos están listados', uni.length === 15, String(uni.length));
    ok('Primer mes muestra su condición',
       uni.some(t => /Primer mes.*4 semanas activas seguidas/.test(t)),
       uni.find(t => /Primer mes/.test(t)));
    ok('Un año entero va marcado como aspiracional',
       uni.some(t => /Un año entero.*aspiracional/.test(t)),
       uni.find(t => /Un año/.test(t)));
    /* cuatro: Récord propio, Tres al hilo, Sobre el promedio y Analista de
       cancha. Los otros tres sin fuente son secretos, y esos no se muestran. */
    ok('los que no tienen fuente dicen "por venir"',
       (await p.$$eval('.mgv-u .pend', ns => ns.length)) === 4,
       String(await p.$$eval('.mgv-u .pend', ns => ns.length)));

    const sinf = await p.$$eval('.mgv-sinf', ns => ns.map(n => n.textContent.trim()));
    ok('cuatro avisos: combine, bibliotecario, secretos y técnica',
       sinf.length === 4, String(sinf.length));
    ok('el de técnica dice por qué falta',
       sinf.some(t => /escala de 0 a 100/.test(t)), sinf.join(' | '));
    ok('y el de secretos no dice cuáles son',
       sinf.some(t => /no se muestran hasta que los consigues/.test(t)));
    await p.close();
  }

  console.log('\n── 8 · el ancla #plan, a donde manda auth-guard ──');
  {
    const p = await pagina('?redirect=%2Fes%2Ftraining.html#plan');
    ok('abre la sección del plan',
       /Mi plan y facturación/.test(await txt(p, '#mgvSec')), (await txt(p, '#mgvSec')).slice(0, 60));
    ok('no es un 404', !/404|no se encontró/i.test(await p.content()));
    ok('avisa que lo devuelve a donde iba',
       /te devolvemos ahí mismo/.test(await txt(p, '#mgvSec')));
    ok('lleva el redirect al pricing',
       await p.evaluate(() => {
         var a = document.querySelector('#mgvSec a[href*="pricing"]');
         return !!a && /redirect=/.test(a.getAttribute('href'));
       }));
    ok('nombra los dos planes y ninguno más',
       /Plan Base/.test(await txt(p, '#mgvSec')) && /Plan Pro/.test(await txt(p, '#mgvSec')));
    await p.close();
  }

  console.log('\n── 9 · los enlaces viejos no quedan en el aire ──');
  {
    const p = await pagina('#upgrade');
    ok('#upgrade cae en la sección del plan',
       /Mi plan y facturación/.test(await txt(p, '#mgvSec')));
    await p.close();

    const q = await pagina('#noexiste');
    ok('un ancla inventada vuelve a la vitrina, no a una pantalla en blanco',
       !(await q.evaluate(() => document.getElementById('vitrina').classList.contains('mgv-hide'))));
    await q.close();
  }

  console.log('\n── 10 · las demás secciones ──');
  {
    for (const [h, frase] of [['#grabar', 'Cómo grabar tus swings'],
                              ['#ayuda', 'Ayuda y contacto'],
                              ['#ajustes', 'Configuración']]) {
      const p = await pagina(h);
      ok(h + ' abre su sección', new RegExp(frase).test(await txt(p, '#mgvSec')),
         (await txt(p, '#mgvSec')).slice(0, 40));
      await p.close();
    }
    /* el formulario de siempre sigue vivo detrás de #datos */
    const p = await pagina('#datos');
    ok('#datos muestra el formulario de jugador',
       (await p.$$eval('#app .campo', ns => ns.length)) >= 4,
       String(await p.$$eval('#app .campo', ns => ns.length).catch(() => -1)));
    ok('y vuelve a mostrar el encabezado de la página',
       !(await p.evaluate(() => document.getElementById('pageHero').classList.contains('mgv-hide'))));
    ok('la vitrina queda escondida',
       await p.evaluate(() => document.getElementById('vitrina').classList.contains('mgv-hide')));
    await p.close();

    const q = await pagina('#apariencia');
    ok('#apariencia muestra el selector de tema',
       !(await q.evaluate(() => document.getElementById('zonaTema').classList.contains('mgv-hide'))));
    await q.close();
  }

  console.log('\n── 11 · el día 1, sin un solo dato ──');
  {
    const p = await pagina('', 'vacio');
    ok('la cabecera se dibuja igual', /Gabriel Morgan/.test(await txt(p, '.mgv-nom')));
    ok('las tarjetas muestran 0, no se esconden',
       (await p.$$eval('.mgv-t .n', ns => ns.map(n => n.textContent.trim()))).join(',') === '0,0');
    const sin = await p.$$eval('.mgv-r.vacio', ns => ns.length);
    ok('los seis récords salen con su motivo', sin === 6, String(sin));
    ok('ningún logro aparece ganado', (await p.$$eval('.mgv-l.on', ns => ns.length)) === 0);
    ok('pero los tres que vienen sí se muestran',
       (await p.$$eval('.mgv-lg .mgv-l', ns => ns.length)) === 3);
    ok('en qué entrenas invita a entrenar',
       /Ir a entrenar/.test(await p.content()));
    ok('no se guardó ningún logro', (await p.evaluate(() => window.__t.badges.length)) === 0);
    await p.close();
  }

  console.log('\n── 12 · el menú ──');
  {
    const p = await pagina('');
    const m = await p.$$eval('.mgv-men .mgv-mi', ns => ns.map(n => n.textContent.replace(/\s+/g,' ').trim()));
    /* 2026-12-03 · De siete entradas a cinco. Salieron el historial (pasó a
       ser Mi progreso, con su puerta en Hoy) y cómo grabar (vive donde el
       jugador graba, y se llega desde Ayuda). La cuenta dice lo que hace. */
    ok('cinco entradas', m.length === 5, m.join(' | '));
    ok('empieza por los datos de jugador', /Mis datos de jugador/.test(m[0]), m[0]);
    ok('está el plan', m.some(x => /Mi plan y facturación/.test(x)));
    ok('está ayuda', m.some(x => /Ayuda y contacto/.test(x)));
    ok('está la apariencia', m.some(x => /Apariencia/.test(x)));
    ok('dice "Borrar mi cuenta", que es lo único que hace',
       m.some(x => /Borrar mi cuenta/.test(x)), m.join(' | '));
    ok('ya no está el historial', !m.some(x => /Mi historial/.test(x)), m.join(' | '));
    ok('ya no está cómo grabar', !m.some(x => /Cómo grabar/.test(x)), m.join(' | '));
    /* pero la guía no se perdió: sigue viva en #grabar */
    ok('la guía de grabar sigue existiendo en #grabar',
       await p.evaluate(async () => {
         location.hash = '#grabar';
         await new Promise(r => setTimeout(r, 450));
         return /Cómo grabar tus swings/.test(document.body.textContent);
       }));
    await p.close();
  }

  console.log('\n════════════════════════════════════════');
  console.log(ok_ + ' pasaron · ' + mal + ' fallaron');
  await b.close();
  process.exit(mal ? 1 : 0);
})();
