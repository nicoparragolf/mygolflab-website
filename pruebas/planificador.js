/* Comprueba la puerta del planificador en Training Lab y que el interruptor
   de pruebas no se vea en producción. Necesita el sitio en el puerto 8099. */
const { chromium } = require('playwright');

function stub(plan, vence) {
  const sesion = plan === null ? 'null' : "{ user: { id: 'u1' } }";
  const fila = plan === null
    ? 'null'
    : "{ plan: '" + plan + "', pro_expires_at: " + (vence || 'null') + " }";
  return [
    'window.supabase = {',
    '  createClient: function () {',
    '    var consulta = {',
    '      select: function () { return consulta; },',
    '      eq: function () { return consulta; },',
    '      order: function () { return consulta; },',
    '      limit: function () { return Promise.resolve({ data: [], error: null }); },',
    '      maybeSingle: function () { return Promise.resolve({ data: ' + fila + ', error: null }); },',
    '      then: function (r) { return Promise.resolve({ data: [], error: null }).then(r); }',
    '    };',
    '    return {',
    '      auth: { getSession: function () {',
    '        return Promise.resolve({ data: { session: ' + sesion + ' } });',
    '      } },',
    '      from: function () { return consulta; }',
    '    };',
    '  }',
    '};'
  ].join('\n');
}

async function cortarExterno(p) {
  await p.route('**/*', r => {
    const u = r.request().url();
    return u.startsWith('http://localhost:8099') ? r.continue() : r.abort();
  });
}

const casos = [
  ['sin sesión → ni siquiera entra',    null,    null,                                              'fuera'],
  ['plan base → planificador abierto',  'base',  null,                                              'abierto'],
  ['plan pro → planificador abierto',   'pro',   null,                                              'abierto'],
  ['plan vencido → candado',            'pro',   "new Date(Date.now()-86400000).toISOString()",      'candado'],
  ['plan vigente → abierto',            'base',  "new Date(Date.now()+86400000).toISOString()",      'abierto'],
  ['valor viejo "Starter" → candado',   'Starter', null,                                            'candado'],
  ['valor viejo "elite" → candado',     'elite', null,                                              'candado'],
];

(async () => {
  const b = await chromium.launch();
  let ok = 0, mal = 0;

  for (const [nombre, plan, vence, espera] of casos) {
    const p = await b.newPage();
    await cortarExterno(p);
    await p.addInitScript(stub(plan, vence));
    await p.goto('http://localhost:8099/es/training.html', { waitUntil: 'domcontentloaded' }).catch(()=>{});
    await p.waitForFunction(() => typeof access !== 'undefined', null, { timeout: 8000 }).catch(()=>{});
    await p.waitForTimeout(600);
    const enTraining = new URL(p.url()).pathname.endsWith('/training.html');
    const hayCandado = await p.$('.plan-lock-overlay');
    const real = !enTraining ? 'fuera' : (hayCandado ? 'candado' : 'abierto');
    const bien = real === espera;
    console.log((bien ? '  ✅ ' : '  ❌ ') + nombre + (bien ? '' : '  → dio ' + real));
    bien ? ok++ : mal++;
    await p.close();
  }

  /* El interruptor de pruebas */
  for (const [url, debeVerse] of [['', false], ['?prueba=1', true]]) {
    const p = await b.newPage();
    await cortarExterno(p);
    await p.addInitScript(stub('pro', null));
    await p.goto('http://localhost:8099/es/training.html' + url, { waitUntil: 'domcontentloaded' }).catch(()=>{});
    await p.waitForFunction(() => typeof access !== 'undefined', null, { timeout: 8000 }).catch(()=>{});
    await p.waitForTimeout(400);
    const visible = await p.evaluate(() => {
      const d = document.getElementById('devAccess');
      return !!d && !d.hidden && d.offsetParent !== null;
    });
    const bien = visible === debeVerse;
    const etq = debeVerse ? 'con ?prueba=1 el interruptor se ve' : 'sin el parámetro el interruptor NO se ve';
    console.log((bien ? '  ✅ ' : '  ❌ ') + etq + (bien ? '' : '  → visible=' + visible));
    bien ? ok++ : mal++;
    await p.close();
  }

  console.log('\n' + ok + ' pasaron · ' + mal + ' fallaron');
  await b.close();
  process.exit(mal ? 1 : 0);
})();
