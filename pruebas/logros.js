/* Comprueba el motor de logros: niveles, rachas, vitrina y que nada se
   otorgue sin fuente de datos. Corre con: node pruebas/logros.js */
const fs = require('fs'), vm = require('vm'), path = require('path');

function cargar() {
  const win = {};
  const sb = { window: win, console: { log(){}, warn(){}, error(){} },
    Math, Date, JSON, isFinite, parseFloat, parseInt, Object, Array, String, Number,
    Promise, setTimeout };
  sb.globalThis = sb;
  vm.createContext(sb);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'mgl-logros.js'), 'utf8'),
                  sb, { filename: 'mgl-logros.js' });
  return win.MGL_LOGROS;
}

const L = cargar();
let ok_ = 0, mal = 0;
const ok = (n, c, d) => {
  if (c) { ok_++; console.log('  ✅ ' + n); }
  else { mal++; console.log('  ❌ ' + n + (d !== undefined ? '  → ' + d : '')); }
};

/* Fechas siempre relativas a hoy: nada de fechas fijas (ver pruebas/LEEME.md) */
const haceDias = n => new Date(Date.now() - n * 86400000).toISOString();

console.log('\n── 1 · el catálogo ──');
{
  ok('carga', !!L, L && L.version);
  ok('seis familias', L.catalogo.length === 6, String(L.catalogo.length));
  const sinFuente = L.catalogo.filter(f => !f.fuente).map(f => f.id);
  ok('combine y bibliotecario declaran que no tienen fuente',
     sinFuente.join(',') === 'combine,bibliotecario', sinFuente.join(','));
  ok('ninguna familia es exclusiva de un plan',
     L.catalogo.every(f => !('plan' in f) && !('min_tier' in f)));
  const todas = L._evaluar({}, {});
  ok('34 casillas en total', todas.length === 34, String(todas.length));
}

console.log('\n── 2 · los niveles ──');
{
  const u = [10, 25, 50, 100, 250];
  ok('con 0 va en nivel 0', L._nivelDe(0, u).nivel === 0);
  ok('con 9 todavía no', L._nivelDe(9, u).nivel === 0);
  ok('con 10 justo entra', L._nivelDe(10, u).nivel === 1);
  ok('con 99 va en 3', L._nivelDe(99, u).nivel === 3, String(L._nivelDe(99, u).nivel));
  ok('con 250 llega al último', L._nivelDe(250, u).nivel === 5);
  ok('con 900 no se pasa del último', L._nivelDe(900, u).nivel === 5);
  ok('el siguiente umbral se informa', L._nivelDe(12, u).siguiente === 25);
  ok('y cuánto falta', L._nivelDe(12, u).faltan === 13, String(L._nivelDe(12, u).faltan));
  ok('en el último no falta nada', L._nivelDe(250, u).siguiente === null);
  const a = L._nivelDe(17, u).avance;   // entre 10 y 25 → 7/15
  ok('el avance es del tramo, no del total', Math.abs(a - 7/15) < 1e-9, String(a));
}

console.log('\n── 3 · la racha de semanas ──');
{
  ok('sin fechas, cero', L._rachaSemanas([]) === 0);
  ok('una sesión es una semana', L._rachaSemanas([haceDias(1)]) === 1);
  /* tres sesiones el mismo día no son constancia */
  ok('tres veces el mismo día sigue siendo una semana',
     L._rachaSemanas([haceDias(2), haceDias(2), haceDias(2)]) === 1);
  /* tres semanas seguidas */
  ok('tres semanas seguidas son tres',
     L._rachaSemanas([haceDias(2), haceDias(9), haceDias(16)]) === 3,
     String(L._rachaSemanas([haceDias(2), haceDias(9), haceDias(16)])));
  /* un hueco corta la racha, pero se guarda la mejor */
  const conHueco = L._rachaSemanas([haceDias(2), haceDias(9), haceDias(16), haceDias(44), haceDias(51)]);
  ok('un hueco corta, y queda la mejor racha', conHueco === 3, String(conHueco));
  ok('la clave de semana agrupa por lunes',
     L._claveSemana('2026-11-30') === L._claveSemana('2026-12-06'),
     L._claveSemana('2026-11-30') + ' vs ' + L._claveSemana('2026-12-06'));
  ok('y el lunes siguiente es otra semana',
     L._claveSemana('2026-12-06') !== L._claveSemana('2026-12-07'));
}

console.log('\n── 4 · nada se otorga sin datos ──');
{
  const lista = L._evaluar({}, {});
  ok('con cero datos no hay ningún logro ganado',
     lista.filter(b => b.ganado).length === 0);
  const combine = lista.filter(b => b.familia_id === 'combine');
  ok('combine aparece en el catálogo', combine.length === 7, String(combine.length));
  ok('pero ninguno se puede ganar', combine.every(b => !b.ganado && b.sin_fuente));
  ok('y muestra su condición en palabras',
     /1 combines completados/.test(combine[0].condicion), combine[0].condicion);
  /* un conteo inventado para una familia sin fuente no la desbloquea */
  const forzado = L._evaluar({ combine: 999 }, {});
  ok('un conteo para una familia sin fuente no la desbloquea',
     forzado.filter(b => b.familia_id === 'combine' && b.ganado).length === 0);
}

console.log('\n── 5 · con datos de verdad ──');
{
  const lista = L._evaluar({ analista: 27, en_cancha: 11, perseverante: 5, trabajador: 0 }, {});
  const an = lista.filter(b => b.familia_id === 'analista');
  ok('27 análisis ganan los dos primeros de Analista',
     an.filter(b => b.ganado).map(b => b.umbral).join(',') === '10,25',
     an.filter(b => b.ganado).map(b => b.umbral).join(','));
  ok('el tercero queda en curso', an.find(b => b.umbral === 50).en_curso);
  ok('y dice cuántos faltan', an.find(b => b.umbral === 50).faltan === 23,
     String(an.find(b => b.umbral === 50).faltan));
  ok('11 sesiones ganan el primero de En cancha',
     lista.filter(b => b.familia_id === 'en_cancha' && b.ganado).length === 1);
  ok('5 semanas ganan el primero de Perseverante',
     lista.filter(b => b.familia_id === 'perseverante' && b.ganado).length === 1);
  ok('con 0 drills, Trabajador queda entero bloqueado',
     lista.filter(b => b.familia_id === 'trabajador' && b.ganado).length === 0);
  ok('el conteo viaja en cada casilla', an[0].conteo === 27);

  const r = L._resumen(lista);
  ok('el resumen cuenta 4 de 34', r.ganados === 4 && r.total === 34,
     r.ganados + ' de ' + r.total);
}

console.log('\n── 6 · los rótulos ──');
{
  const lista = L._evaluar({ analista: 300 }, {});
  const an = lista.filter(b => b.familia_id === 'analista');
  ok('cinco escalones llevan metal',
     an.map(b => b.rotulo).join(',') === 'Bronce,Plata,Oro,Platino,Élite',
     an.map(b => b.rotulo).join(','));
  const bi = lista.filter(b => b.familia_id === 'bibliotecario');
  ok('siete escalones se rotulan por número', bi[0].rotulo === 'Nivel 1', bi[0].rotulo);
  ok('el id lleva el nivel dentro', L._badgeId({ id: 'analista' }, 3) === 'analista_3');
}

console.log('\n── 7 · la celebración ──');
{
  const ganados = {
    analista_1: { badge_id: 'analista_1', earned_at: haceDias(30), seen_at: haceDias(30) },
    analista_2: { badge_id: 'analista_2', earned_at: haceDias(1), seen_at: null },
    en_cancha_1: { badge_id: 'en_cancha_1', earned_at: haceDias(1), seen_at: null }
  };
  const lista = L._evaluar({ analista: 27, en_cancha: 11 }, ganados);
  const cel = L._paraCelebrar(lista);
  ok('solo se celebra lo no visto', cel.length === 2, String(cel.length));
  ok('y se nombra primero el de umbral más alto', cel[0].umbral === 25,
     cel.map(b => b.nombre + ' ' + b.umbral).join(' · '));
  ok('lo ya visto no se vuelve a celebrar',
     !cel.some(b => b.id === 'analista_1'));
  /* ninguno se puede perder: bajar el conteo no quita la fecha */
  const bajo = L._evaluar({ analista: 0 }, ganados);
  ok('la fecha de un logro sobrevive aunque el conteo baje',
     bajo.find(b => b.id === 'analista_1').fecha === ganados.analista_1.earned_at);
}

console.log('\n── 8 · la vitrina del perfil ──');
{
  const ganados = {
    analista_1: { badge_id: 'analista_1', earned_at: haceDias(20), seen_at: haceDias(20) },
    analista_2: { badge_id: 'analista_2', earned_at: haceDias(2), seen_at: haceDias(2) },
    en_cancha_1: { badge_id: 'en_cancha_1', earned_at: haceDias(9), seen_at: haceDias(9) }
  };
  const lista = L._evaluar({ analista: 27, en_cancha: 11, perseverante: 5 }, ganados);
  const v = L._vitrina(lista);
  ok('muestra tres', v.length === 3, String(v.length));
  ok('los dos primeros son ganados', v[0].ganado && v[1].ganado);
  ok('el más reciente va primero', v[0].id === 'analista_2', v[0].id);
  ok('el tercero es uno por ganar', !v[2].ganado, v[2].id);

  /* día 1: sin nada ganado, igual muestra tres */
  const v0 = L._vitrina(L._evaluar({}, {}));
  ok('el día 1 también muestra tres', v0.length === 3, String(v0.length));
  ok('y son todos por ganar, con su condición',
     v0.every(b => !b.ganado && b.condicion));

  /* la zona horaria no debe correr la semana: Chile es UTC−3 */
  ok('una fecha sin hora cae en su semana local',
     L._claveSemana('2026-11-30') === '2026-11-30', L._claveSemana('2026-11-30'));
}


/* ── 9 · los dos módulos tienen que contar la misma semana ──
   La racha del dashboard (mgl-dash-datos) y el logro Perseverante (mgl-logros)
   miden lo mismo. Si uno cambia su definición de semana, esto falla. */
{
  console.log('\n── 9 · dashboard y logros cuentan la misma semana ──');
  const win2 = {};
  const sb2 = { window: win2, console: { log(){}, warn(){}, error(){} },
    Math, Date, JSON, isFinite, parseFloat, parseInt, Object, Array, String, Number,
    Promise, setTimeout, document: { addEventListener(){}, readyState: 'complete' } };
  sb2.globalThis = sb2;
  vm.createContext(sb2);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'mgl-dash-datos.js'), 'utf8'),
                  sb2, { filename: 'mgl-dash-datos.js' });
  const D = win2.MGL_DASH;
  ok('mgl-dash-datos carga', !!D && !!D._lunesDe);

  let iguales = true, ejemplo = '';
  for (let i = 0; i < 400; i++) {
    const f = new Date(Date.now() - i * 86400000).toISOString();
    if (D._lunesDe(f) !== L._claveSemana(f)) { iguales = false; ejemplo = f + ': ' + D._lunesDe(f) + ' vs ' + L._claveSemana(f); break; }
  }
  ok('coinciden en 400 días seguidos', iguales, ejemplo);

  let igualesSolo = true, ej2 = '';
  for (let i = 0; i < 400; i++) {
    const f = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
    if (D._lunesDe(f) !== L._claveSemana(f)) { igualesSolo = false; ej2 = f + ': ' + D._lunesDe(f) + ' vs ' + L._claveSemana(f); break; }
  }
  ok('y también con fechas sin hora', igualesSolo, ej2);

  ok('la clave es un lunes de verdad',
     D._lunesDe('2026-12-02') === '2026-11-30', D._lunesDe('2026-12-02'));
}

console.log('\n════════════════════════════════════════');
console.log(ok_ + ' pasaron · ' + mal + ' fallaron');
process.exit(mal ? 1 : 0);
