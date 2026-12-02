const { chromium } = require('playwright');
const B = 'http://localhost:8099/pruebas/acceso';
const casos = [
  ['sin sesión → va a entrar',                 'req-plan.html?sesion=no',               'login.html'],
  ['sesión y nivel login → entra',             'req-login.html?sesion=si&plan=base',    'ENTRA'],
  ['nivel login sin fila en profiles → entra', 'req-login.html?sesion=si',              'ENTRA'],
  ['el ancla del plan queda bien formada',     'req-pro.html?plan=base',                'profile.html'],
  ['sin fila en profiles → va al plan',        'req-plan.html?sesion=si',               'profile.html'],
  ['plan base y nivel plan → entra',           'req-plan.html?plan=base',               'ENTRA'],
  ['plan pro y nivel plan → entra',            'req-plan.html?plan=pro',                'ENTRA'],
  ['plan base y nivel pro → va al plan',       'req-pro.html?plan=base',                'profile.html'],
  ['plan pro y nivel pro → entra',             'req-pro.html?plan=pro',                 'ENTRA'],
  ['plan pro vencido → va al plan',            'req-plan.html?plan=pro&vence=pasado',   'profile.html'],
  ['plan pro vigente → entra',                 'req-plan.html?plan=pro&vence=futuro',   'ENTRA'],
  ['plan viejo "elite" → va al plan',          'req-plan.html?plan=elite',              'profile.html'],
  ['plan viejo "basico" → va al plan',         'req-plan.html?plan=basico',             'profile.html'],
  ['plan con mayúsculas "Pro" → entra',        'req-plan.html?plan=Pro',                'ENTRA'],
  ['plan "free" → va al plan',                 'req-plan.html?plan=free',               'profile.html'],
];
(async () => {
  const b = await chromium.launch();
  let ok = 0, mal = 0;
  for (const [nombre, url, espera] of casos) {
    const p = await b.newPage();
    await p.goto(B + '/' + url, { waitUntil: 'domcontentloaded' }).catch(()=>{});
    await p.waitForTimeout(1200);
    const final = p.url();
    /* Mirar la RUTA, no la URL entera: el parámetro redirect= contiene el
       nombre de la página de origen y hacía coincidir el matcher por error. */
    const ruta = new URL(final).pathname;
    const entro = ruta.startsWith('/pruebas/acceso/req-') && !(await p.$('#auth-checking'));
    let real;
    if (entro) real = 'ENTRA';
    else if (ruta.endsWith('/login.html')) real = 'login.html';
    else if (ruta.endsWith('/profile.html')) real = 'profile.html';
    else real = 'TAPADO (' + ruta + ')';
    const bien = real === espera;
    console.log((bien ? '  ✅ ' : '  ❌ ') + nombre + (bien ? '' : '  → dio ' + real));
    bien ? ok++ : mal++;
    await p.close();
  }
  console.log('\n' + ok + ' pasaron · ' + mal + ' fallaron');
  await b.close();
  process.exit(mal ? 1 : 0);
})();
