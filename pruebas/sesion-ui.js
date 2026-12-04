/* Comprueba las hojas de sesión en el dashboard y en el Training Lab, con la
   base simulada. Necesita el sitio servido en el puerto 8099. */
const { chromium } = require('playwright');

/* Una base falsa completa, en el navegador. `abierta` decide si ya hay una
   sesión en curso. */
function stub(abierta, conFoco, tipo) {
  const t = tipo || 'entrenamiento';
  return `(function(){
    var sesiones = ${abierta ? "[{ id:'s1', user_id:'u1', estado:'en_curso', tipo:'" + t + "', lugar:'Club', inicio:new Date(Date.now()-40*60000).toISOString(), areas:['corto'] }]" : "[]"};
    var ssc = [];
    var analisis = ${conFoco ? `[{ id:'a1', created_at:new Date(Date.now()-3*86400000).toISOString(), user_id:'u1',
         metricas:[{ id:'early_extension', nivel:'fuera', valor:9, lado:'alto', distancia:0.4 }],
         swing_findings:[{ falla:'early_extension', severidad:'alta', titulo:'Early extension', orden:0 }] }]` : '[]'};
    var focos = ${conFoco ? `[{ id:'f1', user_id:'u1', falla:'early_extension', pilar:'BT', estado:'en_curso',
         medicion_id:'early_extension', valor_inicial:9, valor_actual:9, analisis_contados:0,
         elegido_por:'sistema', fecha_inicio:new Date(Date.now()-5*86400000).toISOString() }]` : '[]'};
    window.__t = { sesiones: sesiones, ssc: ssc };
    function tabla(n){
      if(n==='sesiones') return sesiones;
      if(n==='ssc_registros') return ssc;
      if(n==='swing_analyses') return analisis;
      if(n==='swing_focos') return focos;
      return [];
    }
    window.supabase = { createClient: function(){
      return {
        auth: { getSession: function(){
          return Promise.resolve({ data:{ session:{ user:{ id:'u1' } } } });
        } },
        from: function(n){
          var filtros = [], op='select', payload=null;
          var api = {
            select: function(){ return api; },
            eq: function(k,v){ filtros.push(function(r){ return r[k]===v; }); return api; },
            neq: function(k,v){ filtros.push(function(r){ return r[k]!==v; }); return api; },
            order: function(){ return api; },
            maybeSingle: function(){ return Promise.resolve({ data:{ plan:'pro', perfil_completo:true }, error:null }); },
            insert: function(p){ op='insert'; payload=p; return api; },
            update: function(p){ op='update'; payload=p; return api; },
            limit: function(){ return correr(); },
            then: function(r,j){ return correr().then(r,j); }
          };
          function filas(){ return tabla(n).filter(function(r){ return filtros.every(function(f){ return f(r); }); }); }
          function correr(){
            if(op==='insert'){
              var lista = Array.isArray(payload) ? payload : [payload];
              var hechas = lista.map(function(p,i){
                var f = Object.assign({ id: n[0]+(tabla(n).length+i+1) }, p);
                tabla(n).push(f); return f;
              });
              return Promise.resolve({ data: hechas, error: null });
            }
            if(op==='update'){
              var f = filas(); f.forEach(function(r){ Object.assign(r, payload); });
              return Promise.resolve({ data: f, error: null });
            }
            return Promise.resolve({ data: filas(), error: null });
          }
          return api;
        }
      };
    } };
  })();`;
}

let ok_ = 0, mal = 0;
const ok = (n, c, d) => { if (c) { ok_++; console.log('  ✅ ' + n); } else { mal++; console.log('  ❌ ' + n + (d ? '  → ' + d : '')); } };

(async () => {
  const b = await chromium.launch();

  async function pagina(url, abierta, conFoco, tipo) {
    const p = await b.newPage({ viewport: { width: 390, height: 900 } });
    await p.route('**/*', r => r.request().url().startsWith('http://localhost:8099') ? r.continue() : r.abort());
    await p.addInitScript(stub(abierta, conFoco, tipo));
    await p.goto('http://localhost:8099' + url, { waitUntil: 'domcontentloaded' }).catch(()=>{});
    await p.waitForTimeout(2200);
    return p;
  }

  console.log('\n── 1 · el Training Lab sin sesión abierta ──');
  {
    const p = await pagina('/es/training.html', false);
    const t = await p.textContent('#mglBarraSesion').catch(()=>'');
    ok('invita a empezar', /Vas a entrenar/.test(t || ''), (t||'').trim().slice(0,70));
    ok('ofrece "Ya entrené"', !!(await p.$('#bsYa')));
    await p.close();
  }

  console.log('\n── 2 · el Training Lab con sesión abierta ──');
  {
    const p = await pagina('/es/training.html', true);
    const t = await p.textContent('#mglBarraSesion').catch(()=>'');
    ok('avisa que hay una abierta', /sesión abierta/.test(t || ''), (t||'').trim().slice(0,70));
    ok('dice el lugar', /Club/.test(t || ''), (t||'').trim().slice(0,70));
    ok('dice hace cuánto empezó', /hace \d+ min/.test(t || ''), (t||'').trim().slice(0,90));
    ok('ofrece cerrarla', !!(await p.$('#bsCerrar')));
    await p.close();
  }

  console.log('\n── 3 · la hoja de cerrar pregunta solo por lo que tocó ──');
  {
    const p = await pagina('/es/training.html', true);
    await p.click('#bsCerrar');
    await p.waitForTimeout(400);
    const areas = await p.$$eval('.mgs-ssc', ns => ns.map(n => n.getAttribute('data-area')));
    ok('una sola área, la que trabajó', areas.join(',') === 'corto', areas.join(','));
    /* 2026-12-03 · De diez botones a una barra que se arrastra: el valor es
       continuo en la cabeza del jugador, y una barra se mueve con el pulgar
       sin apuntar a un cuadradito. El 7 queda marcado encima. */
    const r = await p.$('.mgs-ssc[data-area="corto"] .mgs-rango');
    ok('tiene su barra', !!r);
    const rango = await p.$eval('.mgs-ssc[data-area="corto"] .mgs-rango',
      n => n.min + '-' + n.max);
    ok('del 1 al 10', rango === '1-10', rango);
    ok('con la marca del umbral', !!(await p.$('.mgs-ssc[data-area="corto"] .mgs-umb')));
    ok('ya no hay botones', (await p.$$eval('.mgs-num', ns => ns.length)) === 0);
    ok('sin tocar no da un valor por respondido', !(await p.$('.mgs-val.puesto')));

    /* El título dice qué se mide, y la i abre la definición compartida. */
    ok('dice "sensación subjetiva de control"',
       /sensación subjetiva de control/i.test(
         await p.$eval('.mgs-tit', n => n.textContent)));
    ok('ya no hace la pregunta larga',
       !/cuánto control sentiste/i.test(await p.evaluate(() => document.body.innerText)));
    await p.click('#mgsQueEs');
    await p.waitForTimeout(200);
    ok('la i abre la definición', !!(await p.$('.mgs-queEs.on')));
    ok('y es la del módulo, la misma que en Hoy',
       await p.evaluate(() => {
         var c = document.querySelector('.mgs-queEs');
         return !!c && c.innerHTML === window.MGL_SESIONES.SSC_QUE_ES;
       }));
    /* 2026-12-03 · Se fueron los chips de duración también acá. En el cierre
       la hora de inicio YA se sabe — la sesión se abrió a una hora — así que
       se muestra esa, y el término en ahora. */
    ok('ya no sugiere una duración de una lista', !(await p.$('#mgsDur')));
    ok('muestra las dos horas', !!(await p.$('#mgsIni')) && !!(await p.$('#mgsFin')));
    ok('con el inicio real de la sesión', await p.evaluate(() => {
      var s = window.MGL_SESIONES.actual();
      var d = new Date(s.inicio);
      var hh = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
      return document.querySelector('#mgsIni').value === hh;
    }));
    ok('un entrenamiento no pregunta score ni putts', !(await p.$('.mgs-vuelta')));

    /* cerrar de verdad */
    await p.$eval('.mgs-ssc[data-area="corto"] .mgs-rango', n => {
      n.value = 8;
      n.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p.click('#mgsIr');
    await p.waitForTimeout(600);
    const t = await p.evaluate(() => window.__t);
    ok('la sesión quedó terminada', t.sesiones[0].estado === 'terminada', t.sesiones[0].estado);
    ok('con su duración', t.sesiones[0].duracion_min > 0, String(t.sesiones[0].duracion_min));
    ok('guardó un registro de SSC', t.ssc.length === 1, String(t.ssc.length));
    ok('con el valor que se marcó', t.ssc[0] && t.ssc[0].valor === 8, JSON.stringify(t.ssc[0]));
    ok('colgado de la sesión', t.ssc[0] && t.ssc[0].sesion_id === 's1');
    ok('la barra vuelve a invitar a empezar',
       /Vas a entrenar/.test(await p.textContent('#mglBarraSesion').catch(()=>'')));
    await p.close();
  }

  console.log('\n── 4 · anotar una que ya pasó, en pocos toques ──');
  {
    const p = await pagina('/es/training.html', false);
    await p.click('#bsYa');
    await p.waitForTimeout(400);
    /* 2026-12-03 · Se fue "¿Cuánto duró?" y se fue "¿Qué tipo?". El tipo
       llega desde el botón que abrió la hoja, y la duración se calcula de las
       dos horas: el jugador se acuerda mejor de las horas que de los minutos,
       y con la hora la sesión cae en su lugar en Mi progreso. */
    /* La fecha se compara en hora LOCAL, no en UTC. El campo se llena con
       fecha(new Date()), que es local; toISOString() es UTC, y en Santiago
       (UTC-3) después de las 21:00 ya es el día siguiente en UTC. Con
       toISOString() esta prueba pasaba de día y fallaba de noche. */
    ok('hay un calendario, con hoy puesto', await p.evaluate(() => {
      var c = document.querySelector('#mgsFecha');
      var d = new Date();
      var local = d.getFullYear() + '-' +
        String(d.getMonth() + 1).padStart(2, '0') + '-' +
        String(d.getDate()).padStart(2, '0');
      return !!c && c.value === local;
    }));
    /* 2026-12-03 · Acá se comprobaban los atajos "Hoy / Ayer / <día>". Se
       fueron: el calendario nativo ya abre en hoy y muestra la semana. */
    ok('y sin atajos de fecha que compitan con él', !(await p.$('#mgsRapido')));
    ok('pregunta hora de inicio y de término',
       !!(await p.$('#mgsIni')) && !!(await p.$('#mgsFin')));
    ok('ya no pregunta cuánto duró', !(await p.$('#mgsDur')));
    ok('ni el tipo: lo trae el botón', !(await p.$('#mgsTipo')));

    /* la duración se calcula, y avisa si las horas están al revés */
    await p.fill('#mgsIni', '16:15');
    await p.fill('#mgsFin', '18:30');
    await p.waitForTimeout(150);
    ok('calcula la duración', (await p.textContent('#mgsDur2')) === '2 h 15 min',
       await p.textContent('#mgsDur2'));
    await p.fill('#mgsFin', '15:00');
    await p.waitForTimeout(150);
    ok('y avisa si el término va antes del inicio',
       /revisa las horas/.test(await p.textContent('#mgsDur2')));
    /* Nada de horas fijas: "10:00 de hoy" todavía no ha ocurrido si la
       prueba corre a las 8 de la mañana, y registrar() rechaza con razón
       una sesión del futuro. Se usan dos horas que ya pasaron. */
    const dosDig = n => ('0' + n).slice(-2);
    const hhmmDe = ms => { const d = new Date(ms);
      return dosDig(d.getHours()) + ':' + dosDig(d.getMinutes()); };
    await p.fill('#mgsIni', hhmmDe(Date.now() - 2 * 3600000));
    await p.fill('#mgsFin', hhmmDe(Date.now() - 3600000));
    await p.waitForTimeout(150);
    /* con un solo toque más queda guardada */
    await p.click('#mgsIr');
    await p.waitForTimeout(600);
    const t = await p.evaluate(() => window.__t);
    ok('se guardó con un toque', t.sesiones.length === 1, String(t.sesiones.length));
    ok('nace terminada', t.sesiones[0].estado === 'terminada');
    ok('con origen "registrada"', t.sesiones[0].origen === 'registrada');
    ok('no pide SSC si no marcó áreas', !(await p.$('.mgs-ssc')));
    await p.close();
  }

  console.log('\n── 5 · el dashboard ──');
  {
    /* Sin análisis todavía: el dashboard muestra el estado de día 1 */
    const d1 = await pagina('/es/dashboard.html', false, false);
    ok('el día 1 invita a grabar el primer swing',
       /primer swing/i.test(await d1.textContent('.hoy').catch(()=>'')));
    ok('y ya se puede anotar que entrenó', !!(await d1.$('#btnYaEntrene')));
    await d1.close();

    /* Con foco: el bloque normal */
    const p = await pagina('/es/dashboard.html', false, true);
    ok('ofrece entrenar ahora', !!(await p.$('#btnEntrenar')), 
       (await p.textContent('.hoy').catch(()=>'')).trim().slice(0,60));
    ok('y anotar una que ya pasó', !!(await p.$('#btnYaEntrene')));
    await p.close();

    const q = await pagina('/es/dashboard.html', true, true);
    ok('con sesión abierta, lo primero es cerrarla', !!(await q.$('#btnCerrarSesion')));
    ok('y el secundario es seguir entrenando',
       /Seguir entrenando/.test(await q.textContent('.btn2').catch(()=>'')));
    await q.close();
  }

  console.log('\n── 6 · al cerrar una vuelta se anotan score y putts ──');
  {
    const p = await pagina('/es/training.html', true, false, 'vuelta_campeonato');
    await p.click('#bsCerrar');
    await p.waitForTimeout(400);

    /* 2026-12-03 · "Cerrar" se confunde con salir de la cuenta. */
    ok('la hoja se llama "Terminar la vuelta"',
       /Terminar la vuelta/.test(await p.textContent('.mgs h3').catch(()=>'')),
       await p.textContent('.mgs h3').catch(()=>''));
    ok('pregunta los tres números', (await p.$$eval('.mgs-num-campo input', ns => ns.length)) === 3,
       String(await p.$$eval('.mgs-num-campo input', ns => ns.length).catch(()=>-1)));
    ok('y los hoyos', !!(await p.$('#mgsHoyos')));
    ok('18 hoyos viene elegido',
       (await p.textContent('#mgsHoyos .mgs-chip.on').catch(()=>'')) === '18 hoyos',
       await p.textContent('#mgsHoyos .mgs-chip.on').catch(()=>''));
    /* en una vuelta se preguntan las cuatro áreas */
    ok('y las cuatro áreas de SSC',
       (await p.$$eval('.mgs-ssc', ns => ns.length)) === 4,
       String(await p.$$eval('.mgs-ssc', ns => ns.length)));

    /* un score imposible se rechaza antes de guardar */
    await p.fill('#mgsScore', '7');
    await p.click('#mgsIr');
    await p.waitForTimeout(300);
    ok('un score de 7 se rechaza',
       /no parece una vuelta/.test(await p.textContent('.mgs-mal').catch(()=>'')),
       await p.textContent('.mgs-mal').catch(()=>''));
    ok('y no guardó nada', (await p.evaluate(() => window.__t.sesiones[0].estado)) === 'en_curso');

    /* ahora bien */
    await p.fill('#mgsScore', '74');
    await p.fill('#mgsPutts', '28');
    await p.fill('#mgsPen', '0');
    for (const a of ['driving','approach','corto','putt']) {
      await p.$eval('.mgs-ssc[data-area="' + a + '"] .mgs-rango', n => {
        n.value = 8;
        n.dispatchEvent(new Event('input', { bubbles: true }));
      });
    }
    await p.click('#mgsIr');
    await p.waitForTimeout(700);

    const t = await p.evaluate(() => window.__t);
    const v = t.sesiones[0];
    ok('la vuelta quedó cerrada', v.estado === 'terminada', v.estado);
    ok('con su score', v.score === 74, String(v.score));
    ok('sus putts', v.putts === 28, String(v.putts));
    ok('sus penalidades en cero, no en nulo', v.penalidades === 0, JSON.stringify(v.penalidades));
    ok('y sus hoyos', v.hoyos === 18, String(v.hoyos));
    ok('guardó las cuatro SSC', t.ssc.length === 4, String(t.ssc.length));
    await p.close();
  }

  console.log('\n── 7 · lo que se deja en blanco queda en nulo ──');
  {
    const p = await pagina('/es/training.html', true, false, 'vuelta_practica');
    await p.click('#bsCerrar');
    await p.waitForTimeout(400);
    await p.fill('#mgsScore', '82');
    for (const a of ['driving','approach','corto','putt']) {
      await p.$eval('.mgs-ssc[data-area="' + a + '"] .mgs-rango', n => {
        n.value = 6;
        n.dispatchEvent(new Event('input', { bubbles: true }));
      });
    }
    await p.click('#mgsIr');
    await p.waitForTimeout(700);
    const v = await p.evaluate(() => window.__t.sesiones[0]);
    ok('guardó el score que sí puso', v.score === 82, String(v.score));
    ok('y los putts quedaron sin dato, no en cero',
       v.putts === null || v.putts === undefined, JSON.stringify(v.putts));
    await p.close();
  }

  console.log('\n════════════════════════════════════════');
  console.log(ok_ + ' pasaron · ' + mal + ' fallaron');
  await b.close();
  process.exit(mal ? 1 : 0);
})();
