/* Comprueba que el logbook sea la línea de tiempo completa: análisis, sesiones,
   focos y conversaciones, en orden de fecha. Necesita el sitio en el 8099.
   Corre con: node pruebas/logbook-linea.js */
const { chromium } = require('playwright');

function stub() {
  return `(function(){
    var hoy = Date.now();
    var d = function(n){ return new Date(hoy - n*86400000).toISOString(); };

    var perfil = { id:'u1', plan:'pro' };

    var analisis = [
      { id:'a1', user_id:'u1', created_at:d(5), camera_angle:'face', nivel:'medio',
        resumen:'Caderas hacia la pelota', frame_paths:null, prompt_version:'3',
        input_problema:'pego gordo', input_objetivo:'consistencia', score:null }
    ];
    var findings = [
      { id:'h1', user_id:'u1', analysis_id:'a1', orden:0, componente:'lowpoint',
        pilar:'BT', error_tag:'early_extension', severidad:'alta',
        titulo:'Early extension', que_pasa:'se levanta', como_corregirlo:'drill' }
    ];
    var sesiones = [
      { id:'s1', user_id:'u1', estado:'terminada', tipo:'entrenamiento', lugar:'Cancha de práctica',
        inicio:d(2), fin:d(2), duracion_min:60, areas:['corto','putt'], origen:'abierta', notas:null },
      { id:'s2', user_id:'u1', estado:'terminada', tipo:'vuelta_campeonato', lugar:'Club',
        inicio:d(12), fin:d(12), duracion_min:240, areas:['driving'], origen:'registrada', notas:null }
    ];
    var focos = [
      { id:'f1', user_id:'u1', falla:'early_extension', pilar:'BT', estado:'cerrado',
        fecha_inicio:d(40), fecha_cierre:d(9), valor_inicial:11, valor_actual:4,
        elegido_por:'sistema' },
      { id:'f2', user_id:'u1', falla:'casting', pilar:'KS', estado:'en_curso',
        fecha_inicio:d(8), fecha_cierre:null, valor_inicial:9, valor_actual:8,
        elegido_por:'usuario' }
    ];
    var chat = [
      { id:'m1', user_id:'u1', created_at:d(3), rol:'user', contenido:'¿qué hago con las caderas?', sesion_id:'c1' },
      { id:'m2', user_id:'u1', created_at:d(3), rol:'assistant', contenido:'empecemos por el drill', sesion_id:'c1' }
    ];

    function tabla(n){
      if(n==='swing_analyses') return analisis;
      if(n==='swing_findings') return findings;
      if(n==='sesiones') return sesiones;
      if(n==='swing_focos') return focos;
      if(n==='coach_messages') return chat;
      return [];
    }

    window.supabase = { createClient: function(){
      return {
        auth: { getSession: function(){
          return Promise.resolve({ data:{ session:{ user:{ id:'u1',
            email:'g@mygolflab.golf', user_metadata:{ full_name:'Gabriel Morgan' } } } } });
        } },
        from: function(n){
          var filtros = [];
          function filas(){ return tabla(n).filter(function(r){
            return filtros.every(function(f){ return f(r); }); }); }
          function correr(){ return Promise.resolve({ data:filas(), error:null }); }
          var api = {
            select: function(){ return api; },
            eq: function(k,v){ filtros.push(function(r){ return r[k]===v; }); return api; },
            in: function(k,vs){ filtros.push(function(r){ return vs.indexOf(r[k])>-1; }); return api; },
            order: function(){ return api; },
            limit: function(){ return correr(); },
            insert: function(){ return api; },
            update: function(){ return api; },
            maybeSingle: function(){
              if(n==='profiles') return Promise.resolve({ data:perfil, error:null });
              var f = filas(); return Promise.resolve({ data:f[0]||null, error:null });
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

  async function pagina() {
    const p = await b.newPage({ viewport: { width: 390, height: 1400 } });
    await p.route('**/*', r =>
      r.request().url().startsWith('http://localhost:8099') ? r.continue() : r.abort());
    await p.addInitScript(stub());
    await p.goto('http://localhost:8099/es/logbook.html',
                 { waitUntil: 'domcontentloaded' }).catch(() => {});
    await p.waitForTimeout(2200);
    return p;
  }

  console.log('\n── 1 · ya no es solo el Coach IA ──');
  {
    const p = await pagina();
    const t = (await p.textContent('.page-title').catch(() => '') || '').trim();
    /* 2026-12-03 · "historial" sonaba a ficha médica y no decía para qué
       sirve. Además el dashboard ya la llamaba "progreso". */
    ok('el título habla de progreso', /progreso/i.test(t), t);
    ok('y ya no de historial', !/historial/i.test(t), t);
    ok('ya no dice Logbook en el título', !/logbook/i.test(t), t);
    const sub = (await p.textContent('.page-sub').catch(() => '') || '');
    ok('el subtítulo nombra las cuatro fuentes',
       /swing/i.test(sub) && /sesi/i.test(sub) && /foco/i.test(sub) && /convers/i.test(sub));
    await p.close();
  }

  console.log('\n── 2 · las entradas nuevas aparecen ──');
  {
    const p = await pagina();
    ok('dos sesiones', (await p.$$eval('.entrada.sesion', ns => ns.length)) === 2,
       String(await p.$$eval('.entrada.sesion', ns => ns.length)));
    /* un foco cerrado da DOS momentos: cuando se abrió y cuando se cerró */
    ok('tres momentos de foco (dos aperturas y un cierre)',
       (await p.$$eval('.entrada.foco', ns => ns.length)) === 3,
       String(await p.$$eval('.entrada.foco', ns => ns.length)));
    ok('uno de ellos es un cierre',
       (await p.$$eval('.entrada.foco.cerrado', ns => ns.length)) === 1);
    ok('el análisis sigue ahí', (await p.$$eval('.entrada:not(.sesion):not(.foco)', ns => ns.length)) >= 1);
    await p.close();
  }

  console.log('\n── 3 · lo que dice cada tarjeta ──');
  {
    const p = await pagina();
    const ses = await p.$$eval('.entrada.sesion', ns =>
      ns.map(n => n.textContent.replace(/\s+/g, ' ').trim()));
    ok('la sesión dice su tipo', /Entrenamiento/.test(ses.join(' ')), ses[0].slice(0, 70));
    ok('dice dónde fue', /Cancha de práctica/.test(ses.join(' ')));
    ok('dice cuánto duró', /60 min/.test(ses.join(' ')));
    ok('dice qué áreas trabajó', /Juego corto · Putt/.test(ses.join(' ')), ses[0]);
    ok('la vuelta de campeonato se nombra como tal', /Vuelta de campeonato/.test(ses.join(' ')));
    ok('y avisa cuando fue anotada después', /Anotada después de entrenar/.test(ses.join(' ')));

    const foc = await p.$$eval('.entrada.foco', ns =>
      ns.map(n => n.textContent.replace(/\s+/g, ' ').trim()));
    ok('un foco nuevo dice quién lo eligió',
       /Lo elegiste tú|Lo propuso el sistema/.test(foc.join(' ')));
    ok('el cierre dice en cuántas semanas', /Cerrado en \d+ semanas?/.test(foc.join(' ')),
       foc.find(x => /Cerrado/.test(x)));
    await p.close();
  }

  console.log('\n── 4 · el orden es por fecha, mezclando los tipos ──');
  {
    const p = await pagina();
    const tipos = await p.$$eval('.entrada', ns => ns.map(n => {
      if (n.classList.contains('sesion')) return 'sesion';
      if (n.classList.contains('foco')) return 'foco';
      return 'otro';
    }));
    ok('hay de los tres tipos mezclados',
       new Set(tipos).size >= 3, tipos.join(','));
    /* la más reciente es la sesión de hace 2 días */
    ok('arriba va lo más reciente', tipos[0] === 'sesion', tipos.slice(0, 4).join(','));
    await p.close();
  }

  console.log('\n── 5 · los filtros nuevos ──');
  {
    const p = await pagina();
    const chips = await p.$$eval('.filtros .chip', ns => ns.map(n => n.textContent.trim()));
    ok('cinco chips', chips.length === 5, chips.join(' | '));
    ok('están Sesiones y Focos',
       chips.includes('Sesiones') && chips.includes('Focos'), chips.join(' | '));

    await p.click('.filtros .chip[data-t="sesion"]');
    await p.waitForTimeout(350);
    ok('al filtrar por Sesiones solo quedan sesiones',
       (await p.$$eval('.entrada', ns => ns.length)) ===
       (await p.$$eval('.entrada.sesion', ns => ns.length)),
       String(await p.$$eval('.entrada', ns => ns.length)));

    await p.click('.filtros .chip[data-t="foco"]');
    await p.waitForTimeout(350);
    ok('y por Focos solo focos',
       (await p.$$eval('.entrada', ns => ns.length)) ===
       (await p.$$eval('.entrada.foco', ns => ns.length)));

    await p.click('.filtros .chip[data-t="todo"]');
    await p.waitForTimeout(350);
    ok('"Todo" los trae de vuelta',
       (await p.$$eval('.entrada', ns => ns.length)) >= 6,
       String(await p.$$eval('.entrada', ns => ns.length)));
    await p.close();
  }

  console.log('\n── 6 · la búsqueda alcanza a lo nuevo ──');
  {
    const p = await pagina();
    await p.fill('#fTexto', 'Club');
    await p.waitForTimeout(600);
    const n = await p.$$eval('.entrada.sesion', ns => ns.length);
    ok('buscar un lugar encuentra su sesión', n === 1, String(n));
    await p.close();
  }

  console.log('\n── 7 · dos planes, no tres ──');
  {
    const p = await pagina();
    ok('no dice "Elite" en pantalla',
       !/elite/i.test(await p.evaluate(() => document.body.innerText)));
    await p.close();
  }

  console.log('\n════════════════════════════════════════');
  console.log(ok_ + ' pasaron · ' + mal + ' fallaron');
  await b.close();
  process.exit(mal ? 1 : 0);
})();
