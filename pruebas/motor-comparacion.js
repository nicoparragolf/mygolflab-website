/* Compara el motor v1.7 (copia de trabajo) contra v1.6 (git) sobre los
   mismos swings sintéticos. Ninguna medición debe haber cambiado de valor. */
const fs = require('fs');
const vm = require('vm');
const { execSync } = require('child_process');

function cargar(codigo, etiqueta) {
  const sandbox = {
    console: { log(){}, warn(){}, error(){} },
    window: {},
    navigator: { userAgent: 'node' }
  };
  vm.createContext(sandbox);
  vm.runInContext(codigo, sandbox);
  if (!sandbox.window.MGL_MOTOR) throw new Error('no cargó el motor: ' + etiqueta);
  return sandbox.window.MGL_MOTOR;
}

const nuevo = cargar(fs.readFileSync('./js/mgl-swing-motor.js', 'utf8'), 'v1.7');
const viejo = cargar(execSync('git show HEAD:js/mgl-swing-motor.js', {encoding:'utf8', maxBuffer: 64*1024*1024}), 'v1.6');

console.log('nuevo = v' + nuevo.version + '   ·   anterior = v' + viejo.version);

let fallaron = 0;
function ok(n, c, d) { if (c) console.log('  ✅ ' + n); else { fallaron++; console.log('  ❌ ' + n + (d ? '  → ' + d : '')); } }

console.log('\n── autotest interno del motor ──');
const r = nuevo.test();
ok('autotest v' + nuevo.version + ' sin fallas', r.ok, (r.fallas || []).join(' | '));

console.log('\n── el campo `lado` aparece y dice la verdad ──');
function medirCon(M, vista, opts) {
  const P = M._puro;
  const sw = P.swingSintetico(vista, opts);
  const S = P.construirSerie(sw.muestras), F = P.detectarFases(S);
  return F ? P.medir(S, F, vista) : null;
}
{
  /* Recorre TODAS las mediciones de todos los casos y comprueba que el lado
     concuerda con el rango real que declara el motor. */
  const U = nuevo.umbrales;
  let fueraVistas = 0, malLado = [], ladoDeMas = [], faltaCampo = 0;
  [['face',{}],['dtl',{}],['dtl',{early:true}],['face',{sway:true}],
   ['face',{codo:70}],['face',{muneca:35}],['face',{muneca:-35}],
   ['face',{frena:true}],['face',{rodillas:40}]].forEach(([v,o]) => {
    const M = medirCon(nuevo, v, o) || [];
    M.forEach(x => {
      if (!('lado' in x)) { faltaCampo++; return; }
      if (x.nivel === 'fuera') {
        fueraVistas++;
        const spec = U[x.id];
        const esperado = x.valor < spec.ok[0] ? 'bajo' : 'alto';
        if (x.lado !== esperado)
          malLado.push(v + ' ' + x.id + ': valor ' + x.valor + ' rango [' + spec.ok + ']' +
                       ' esperaba ' + esperado + ' y dio ' + x.lado);
      } else if (x.lado !== null) {
        ladoDeMas.push(v + ' ' + x.id + ' nivel ' + x.nivel + ' lado ' + x.lado);
      }
    });
  });
  ok('todas las mediciones traen el campo `lado`', faltaCampo === 0, faltaCampo + ' sin campo');
  ok(fueraVistas + ' mediciones fuera de rango, todas con el lado correcto',
     fueraVistas > 0 && malLado.length === 0, malLado.join(' | '));
  ok('las que no están fuera de rango no inventan lado', ladoDeMas.length === 0, ladoDeMas.join(' | '));

  /* muneca_top todavía no tiene rango: cupping y bowing no pueden dar veredicto */
  const mt = (medirCon(nuevo, 'face', { muneca: 35 }) || []).find(x => x.id === 'muneca_top');
  ok('muneca_top mide el ángulo (' + (mt && mt.valor) + '°) pero sin rango no opina',
     mt && mt.nivel === 'sin_rango' && mt.valor > 20, mt && (mt.nivel + ' ' + mt.valor));
}

console.log('\n── ninguna medición cambió de valor respecto de v' + viejo.version + ' ──');
const casos = [
  ['face', {}], ['dtl', {}],
  ['dtl', { early: true }], ['face', { sway: true }],
  ['face', { codo: 70 }], ['face', { muneca: 35 }], ['face', { muneca: -35 }],
  ['face', { frena: true }], ['face', { talon: 0.30 }], ['face', { talon: -0.20 }],
  ['face', { rodillas: 40 }]
];
let comparadas = 0, distintas = [];
casos.forEach(([vista, opts]) => {
  const A = medirCon(nuevo, vista, opts), B = medirCon(viejo, vista, opts);
  if (!A || !B) { distintas.push(vista + ' ' + JSON.stringify(opts) + ': una versión no midió'); return; }
  const mapB = {}; B.forEach(x => mapB[x.id] = x);
  A.forEach(a => {
    const b = mapB[a.id];
    if (!b) { distintas.push(a.id + ' no existía antes'); return; }
    comparadas++;
    ['valor', 'nivel', 'distancia', 'texto', 'referencia', 'confianza'].forEach(k => {
      if (JSON.stringify(a[k]) !== JSON.stringify(b[k]))
        distintas.push(vista + ' ' + JSON.stringify(opts) + ' · ' + a.id + '.' + k +
                       ': ' + JSON.stringify(b[k]) + ' → ' + JSON.stringify(a[k]));
    });
  });
});
ok(comparadas + ' comparaciones, ninguna cambió', distintas.length === 0, distintas.slice(0, 8).join('\n       '));

console.log('\n════════════════════════════════════════');
console.log(fallaron === 0 ? 'TODO OK' : fallaron + ' fallaron');
process.exit(fallaron ? 1 : 0);
