const { chromium } = require('playwright');
const privadas = ['dashboard','coach-ai','training','library','logbook','profile'];
const publicas = ['index','about','pricing'];
(async () => {
  const b = await chromium.launch();
  let mal = 0;
  for (const [grupo, lista, debeTener] of [['con sesión', privadas, false], ['públicas', publicas, true]]) {
    console.log('── ' + grupo);
    for (const n of lista) {
      const p = await b.newPage();
      await p.route('**/*', r => r.request().url().startsWith('http://localhost:8099') ? r.continue() : r.abort());
      await p.goto('http://localhost:8099/es/' + n + '.html', { waitUntil: 'domcontentloaded' }).catch(()=>{});
      await p.waitForTimeout(400);
      const links = await p.$$eval('#siteHeader a, header a', as => as.map(a => (a.textContent||'').trim()).filter(Boolean)).catch(()=>[]);
      const tiene = links.some(t => /^Planes$/i.test(t));
      const bien = tiene === debeTener;
      if (!bien) mal++;
      console.log('  ' + (bien ? '✅' : '❌') + ' ' + n.padEnd(11) +
                  (tiene ? 'tiene Planes' : 'sin Planes') + '   · menú: ' + links.slice(0,7).join(' · '));
      await p.close();
    }
  }
  console.log('\n' + (mal ? mal + ' mal' : 'todo como se esperaba'));
  await b.close();
})();
