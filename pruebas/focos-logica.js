/* Prueba la lógica pura de mgl-focos.js sin base de datos. */
const fs = require('fs');
const vm = require('vm');

const sandbox = { console, window: {} };
sandbox.window.console = console;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync('./js/taxonomy.js', 'utf8'), sandbox);
vm.runInContext(fs.readFileSync('./js/mgl-focos.js', 'utf8'), sandbox);

const F = sandbox.window.MGL_FOCOS;
const T = sandbox.window.MGL_TAX;

let pasaron = 0, fallaron = 0;
function ok(nombre, cond, detalle) {
  if (cond) { pasaron++; console.log('  ✅ ' + nombre); }
  else { fallaron++; console.log('  ❌ ' + nombre + (detalle ? '  → ' + detalle : '')); }
}

/* Construye una medición como la devuelve el motor */
function m(id, nivel, valor, distancia, lado) {
  return { id, nivel, valor, distancia, lado: lado === undefined ? null : lado };
}
function analisis(fecha, metricas, fallas) {
  return {
    id: 'a-' + fecha,
    created_at: fecha,
    metricas,
    swing_findings: (fallas || []).map((f, i) =>
      typeof f === 'string' ? { falla: f, severidad: 'media', titulo: f, orden: i } : f)
  };
}

console.log('\n── 1 · veredicto(): el lado distingue fallas opuestas ──');
{
  /* pelvis_impacto alto = slide (BT) · bajo = hanging_back (GF) */
  const met = [m('pelvis_impacto', 'fuera', 12, 1.4, 'alto')];
  ok('pelvis_impacto alto delata slide',
     F._veredicto(met, 'slide').veredicto === 'presente');
  ok('ese mismo valor NO delata hanging_back',
     F._veredicto(met, 'hanging_back').veredicto === 'en_rango',
     JSON.stringify(F._veredicto(met, 'hanging_back')));

  const met2 = [m('muneca_top', 'fuera', 200, 0.9, 'bajo')];
  ok('muneca_top bajo delata bowing_excesivo',
     F._veredicto(met2, 'bowing_excesivo').veredicto === 'presente');
  ok('ese mismo valor NO delata cupping',
     F._veredicto(met2, 'cupping').veredicto === 'en_rango');
}

console.log('\n── 2 · veredicto(): estados sin opinión ──');
{
  ok('sin_rango no opina',
     F._veredicto([m('radio_temprano', 'sin_rango', 0.3, null)], 'casting').veredicto === null);
  ok('no_evaluable no opina',
     F._veredicto([m('early_extension', 'no_evaluable', null, null)], 'early_extension').veredicto === null);
  ok('medición ausente no opina',
     F._veredicto([m('sway_top', 'ok', 2, 0)], 'early_extension').veredicto === null);
  ok('ok = en rango',
     F._veredicto([m('early_extension', 'ok', 2, 0)], 'early_extension').veredicto === 'en_rango');
}

console.log('\n── 3 · veredicto(): análisis viejos sin lado (motor < 1.7) ──');
{
  const v = F._veredicto([m('muneca_top', 'fuera', 200, 0.9)], 'cupping');
  ok('sin lado se acepta la falla', v.veredicto === 'presente');
  ok('y queda marcado que no se pudo distinguir', v.sinLado === true);
}

console.log('\n── 4 · ordenar(): pilar manda sobre distancia ──');
{
  const r = F._ordenar([
    { falla: 'casting',         distancia: 3.0, persistencia: 1, severidad: 'alta' },  // KS
    { falla: 'early_extension', distancia: 0.2, persistencia: 1, severidad: 'baja' }   // BT
  ]);
  ok('BT va antes que KS aunque esté mucho más cerca del rango',
     r[0].falla === 'early_extension', r.map(x => x.falla).join(' → '));
}

console.log('\n── 5 · ordenar(): dentro del pilar manda la distancia ──');
{
  const r = F._ordenar([
    { falla: 'sway',            distancia: 0.5, persistencia: 5, severidad: 'alta' },
    { falla: 'early_extension', distancia: 2.0, persistencia: 1, severidad: 'baja' }
  ]);
  ok('la más lejos del rango va primero, aunque aparezca menos veces',
     r[0].falla === 'early_extension', r.map(x => x.falla).join(' → '));
}

console.log('\n── 6 · ordenar(): empatada la distancia, manda la persistencia ──');
{
  const r = F._ordenar([
    { falla: 'sway',            distancia: 1.0, persistencia: 1, severidad: 'alta' },
    { falla: 'early_extension', distancia: 1.0, persistencia: 4, severidad: 'baja' }
  ]);
  ok('la que aparece en más análisis va primero',
     r[0].falla === 'early_extension', r.map(x => x.falla).join(' → '));
}

console.log('\n── 7 · ordenar(): sin rango definido va al final de su pilar ──');
{
  const r = F._ordenar([
    { falla: 'standing_up', distancia: null, persistencia: 6, severidad: 'alta' },
    { falla: 'sway',        distancia: 0.1, persistencia: 1, severidad: 'baja' }
  ]);
  ok('la que tiene número va antes que la que no lo tiene',
     r[0].falla === 'sway', r.map(x => x.falla).join(' → '));
}

console.log('\n── 8 · ordenar() es estable y no depende del orden de entrada ──');
{
  const base = [
    { falla: 'flip',            distancia: 2.0, persistencia: 3, severidad: 'alta' },  // WC
    { falla: 'pivot_stall',     distancia: 1.0, persistencia: 3, severidad: 'alta' },  // KS
    { falla: 'hanging_back',    distancia: 0.5, persistencia: 3, severidad: 'alta' },  // GF
    { falla: 'early_extension', distancia: 0.1, persistencia: 3, severidad: 'alta' }   // BT
  ];
  const a = F._ordenar(base).map(x => x.falla).join(',');
  const b = F._ordenar(base.slice().reverse()).map(x => x.falla).join(',');
  ok('mismo resultado con la entrada al revés', a === b, a + '  vs  ' + b);
  ok('y sale en el orden de pilares BT→GF→KS→WC',
     a === 'early_extension,hanging_back,pivot_stall,flip', a);
}

console.log('\n── 9 · evaluarCierre(): 3 en rango en 3 días cierra ──');
{
  const A = [
    analisis('2026-12-03T10:00:00Z', [m('early_extension', 'ok', 2, 0)]),
    analisis('2026-12-02T10:00:00Z', [m('early_extension', 'ok', 3, 0)]),
    analisis('2026-12-01T10:00:00Z', [m('early_extension', 'ok', 3, 0)])
  ];
  const r = F._evaluarCierre('early_extension', '2026-11-28T00:00:00Z', A);
  ok('cierra', r.cerrar === true, JSON.stringify(r));
  ok('cuenta 3 seguidos', r.seguidos === 3);
}

console.log('\n── 10 · evaluarCierre(): 3 en rango el MISMO día no cierra ──');
{
  const A = [
    analisis('2026-12-03T12:00:00Z', [m('early_extension', 'ok', 2, 0)]),
    analisis('2026-12-03T11:00:00Z', [m('early_extension', 'ok', 3, 0)]),
    analisis('2026-12-03T10:00:00Z', [m('early_extension', 'ok', 3, 0)])
  ];
  const r = F._evaluarCierre('early_extension', '2026-11-28T00:00:00Z', A);
  ok('no cierra con 3 videos de la misma tarde', r.cerrar === false, JSON.stringify(r));
  ok('y reporta 1 solo día', r.dias === 1);
}

console.log('\n── 11 · evaluarCierre(): uno fuera corta la racha ──');
{
  const A = [
    analisis('2026-12-03T10:00:00Z', [m('early_extension', 'ok', 2, 0)]),
    analisis('2026-12-02T10:00:00Z', [m('early_extension', 'fuera', 9, 1.2, 'alto')]),
    analisis('2026-12-01T10:00:00Z', [m('early_extension', 'ok', 3, 0)])
  ];
  const r = F._evaluarCierre('early_extension', '2026-11-28T00:00:00Z', A);
  ok('no cierra', r.cerrar === false);
  ok('la racha vuelve a 1', r.seguidos === 1, JSON.stringify(r));
}

console.log('\n── 12 · evaluarCierre(): un análisis no evaluable se salta ──');
{
  const A = [
    analisis('2026-12-04T10:00:00Z', [m('early_extension', 'ok', 2, 0)]),
    analisis('2026-12-03T10:00:00Z', [m('early_extension', 'no_evaluable', null, null)]),
    analisis('2026-12-02T10:00:00Z', [m('early_extension', 'ok', 3, 0)]),
    analisis('2026-12-01T10:00:00Z', [m('early_extension', 'ok', 3, 0)])
  ];
  const r = F._evaluarCierre('early_extension', '2026-11-28T00:00:00Z', A);
  ok('el ángulo malo no rompe la racha ni suma', r.cerrar === true, JSON.stringify(r));
  ok('solo cuenta los 3 con veredicto', r.conVeredicto === 3);
}

console.log('\n── 13 · evaluarCierre(): lo anterior al foco no cuenta ──');
{
  const A = [
    analisis('2026-12-03T10:00:00Z', [m('early_extension', 'ok', 2, 0)]),
    analisis('2026-11-20T10:00:00Z', [m('early_extension', 'ok', 3, 0)]),
    analisis('2026-11-19T10:00:00Z', [m('early_extension', 'ok', 3, 0)])
  ];
  const r = F._evaluarCierre('early_extension', '2026-12-01T00:00:00Z', A);
  ok('no cierra con análisis previos al foco', r.cerrar === false, JSON.stringify(r));
  ok('solo cuenta 1', r.conVeredicto === 1);
}

console.log('\n── 14 · evaluarCierre(): una falla sin rango nunca cierra ──');
{
  const A = [1, 2, 3, 4, 5].map(d =>
    analisis('2026-12-0' + d + 'T10:00:00Z', [m('radio_temprano', 'sin_rango', 0.3, null)]));
  const r = F._evaluarCierre('casting', '2026-11-28T00:00:00Z', A);
  ok('no cierra ni con 5 análisis', r.cerrar === false);
  ok('y se nota que no hay ningún veredicto', r.conVeredicto === 0, JSON.stringify(r));
}

console.log('\n── 15 · candidatosDe(): de punta a punta ──');
{
  const A = [
    analisis('2026-12-03T10:00:00Z',
      [m('early_extension', 'fuera', 9, 0.4, 'alto'), m('manos_afuera_bajada', 'fuera', 7, 2.5, 'alto')],
      ['early_extension', 'over_the_top']),
    analisis('2026-12-02T10:00:00Z', [], ['over_the_top']),
    analisis('2026-12-01T10:00:00Z', [], ['over_the_top'])
  ];
  const c = F._candidatosDe(A);
  ok('devuelve las 2 fallas del último análisis', c.length === 2, JSON.stringify(c.map(x => x.falla)));
  ok('elige early_extension (BT) aunque over_the_top esté mucho más lejos',
     c[0].falla === 'early_extension', c.map(x => x.falla).join(' → '));
  ok('calcula bien la persistencia de over_the_top (3 de 3)',
     c.find(x => x.falla === 'over_the_top').persistencia === 3);
  ok('arrastra la distancia desde la medición', c[0].distancia === 0.4);
  ok('arrastra el id de la medición', c[0].medicion === 'early_extension');
}

console.log('\n── 16 · candidatosDe(): la medición contradice al Coach ──');
{
  const A = [analisis('2026-12-03T10:00:00Z',
    [m('sway_top', 'ok', 2, 0)], ['sway'])];
  const c = F._candidatosDe(A);
  ok('la falla sigue apareciendo', c.length === 1);
  ok('pero queda marcada como contradicha por el número', c[0].contradicha === true);
}

console.log('\n── 17 · candidatosDe(): ignora fallas que no están en el catálogo ──');
{
  const A = [analisis('2026-12-03T10:00:00Z', [], ['inventada_por_la_ia', 'sway', 'sway'])];
  const c = F._candidatosDe(A);
  ok('descarta la inventada y no repite la válida', c.length === 1 && c[0].falla === 'sway',
     JSON.stringify(c.map(x => x.falla)));
}

console.log('\n════════════════════════════════════════');
console.log(pasaron + ' pasaron · ' + fallaron + ' fallaron');
process.exit(fallaron ? 1 : 0);
