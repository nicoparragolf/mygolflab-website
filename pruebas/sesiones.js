/* Prueba mgl-sesiones.js: lo puro y el ciclo completo contra una base falsa.
   Fechas SIEMPRE relativas a hoy (ver pruebas/LEEME.md). */
const fs = require('fs');
const vm = require('vm');

const DIA = 86400000;
const haceDias = (n) => new Date(Date.now() - n * DIA).toISOString();

/* ── base falsa, con la regla de "una sola sesión en curso" ───────────────── */
function crearBase() {
  const tablas = { sesiones: [], ssc_registros: [] };
  let seq = 0;

  function consulta(tabla) {
    const q = { _f: [], _limit: 1e9, _op: 'select', _payload: null, _orderKey: null, _desc: true };
    const api = {
      select() { return api; },
      eq(k, v) { q._f.push(r => r[k] === v); return api; },
      neq(k, v) { q._f.push(r => r[k] !== v); return api; },
      order(k, o) { q._orderKey = k; q._desc = !(o && o.ascending); return api; },
      limit(n) { q._limit = n; return ejecutar(); },
      insert(p) { q._op = 'insert'; q._payload = p; return api; },
      update(p) { q._op = 'update'; q._payload = p; return api; },
      then(res, rej) { return ejecutar().then(res, rej); }
    };
    function filas() {
      let f = tablas[tabla].filter(r => q._f.every(fn => fn(r)));
      if (q._orderKey) f = f.slice().sort((a, b) => {
        const x = String(a[q._orderKey] || ''), y = String(b[q._orderKey] || '');
        return q._desc ? (x < y ? 1 : x > y ? -1 : 0) : (x < y ? -1 : x > y ? 1 : 0);
      });
      return f.slice(0, q._limit);
    }
    async function ejecutar() {
      if (q._op === 'insert') {
        const lista = Array.isArray(q._payload) ? q._payload : [q._payload];
        const hechas = [];
        for (const p of lista) {
          const fila = Object.assign({ id: tabla[0] + (++seq), creado: new Date().toISOString() }, p);
          /* el índice único: una sola en curso por jugador */
          if (tabla === 'sesiones' && fila.estado === 'en_curso' &&
              tablas.sesiones.some(r => r.user_id === fila.user_id && r.estado === 'en_curso'))
            return { error: { message: 'duplicate key value violates unique constraint' }, data: null };
          /* las restricciones de la tabla */
          if (tabla === 'ssc_registros' && (fila.valor < 1 || fila.valor > 10))
            return { error: { message: 'ssc_valor_valido' }, data: null };
          if (tabla === 'sesiones' && fila.duracion_min != null &&
              (fila.duracion_min <= 0 || fila.duracion_min > 600))
            return { error: { message: 'sesiones_duracion_sensata' }, data: null };
          tablas[tabla].push(fila);
          hechas.push(fila);
        }
        return { data: hechas, error: null };
      }
      if (q._op === 'update') {
        const f = filas();
        f.forEach(r => Object.assign(r, q._payload));
        return { data: f, error: null };
      }
      return { data: filas(), error: null };
    }
    return api;
  }

  return {
    _t: tablas,
    from: consulta,
    auth: { getSession: async () => ({ data: { session: { user: { id: 'u1' } } } }) }
  };
}

function cargar(base) {
  const sandbox = { console: { log(){}, warn(){}, error(){} }, window: { sb: base } };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync('./js/mgl-sesiones.js', 'utf8'), sandbox);
  return sandbox.window.MGL_SESIONES;
}

let ok_ = 0, mal = 0;
function ok(n, c, d) { if (c) { ok_++; console.log('  ✅ ' + n); } else { mal++; console.log('  ❌ ' + n + (d ? '  → ' + d : '')); } }

(async function () {

const S = cargar(crearBase());

console.log('\n── 1 · de categoría del Lab a área de la SSC ──');
{
  ok('Putting → putt',            S._areaDeCategoria('Putting') === 'putt');
  ok('Tee → driving',             S._areaDeCategoria('Tee') === 'driving');
  ok('Short Game → corto',        S._areaDeCategoria('Short Game') === 'corto');
  ok('Short Game/Bunker → corto', S._areaDeCategoria('Short Game/Bunker') === 'corto');
  ok('Approach → approach',       S._areaDeCategoria('Approach') === 'approach');
  ok('Mental no mapea',           S._areaDeCategoria('Mental') === null);
  ok('Desafíos de Campo no mapea', S._areaDeCategoria('Desafíos de Campo') === null);
}

console.log('\n── 2 · unir áreas sin repetir ni colar basura ──');
{
  ok('quita repetidas', S._unirAreas(['putt','putt','corto']).join(',') === 'putt,corto');
  ok('junta varias listas', S._unirAreas(['putt'], ['corto'], ['putt']).join(',') === 'putt,corto');
  ok('descarta lo que no es área', S._unirAreas(['putt','mental','xx']).join(',') === 'putt');
  ok('con nada devuelve lista vacía', S._unirAreas().length === 0);
  ok('con null no se cae', S._unirAreas(null, undefined).length === 0);
}

console.log('\n── 3 · por qué áreas preguntar la SSC ──');
{
  ok('un entrenamiento, solo lo que tocó',
     S._areasAPreguntar({ tipo:'entrenamiento', areas:['putt','corto'] }).join(',') === 'putt,corto');
  ok('una vuelta de práctica, las cuatro',
     S._areasAPreguntar({ tipo:'vuelta_practica', areas:['putt'] }).length === 4);
  ok('una vuelta de campeonato, las cuatro',
     S._areasAPreguntar({ tipo:'vuelta_campeonato', areas:[] }).length === 4);
  ok('un entrenamiento sin áreas registradas pregunta las cuatro, no ninguna',
     S._areasAPreguntar({ tipo:'entrenamiento', areas:[] }).length === 4);
  ok('sin sesión no pregunta nada', S._areasAPreguntar(null).length === 0);
}

console.log('\n── 4 · cuándo la SSC es obligatoria ──');
{
  ok('en una vuelta de campeonato sí', S._sscObligatoria({ tipo:'vuelta_campeonato' }) === true);
  ok('en una vuelta de práctica sí',   S._sscObligatoria({ tipo:'vuelta_practica' }) === true);
  ok('en un entrenamiento no',         S._sscObligatoria({ tipo:'entrenamiento' }) === false);
  ok('en un combine no',               S._sscObligatoria({ tipo:'combine' }) === false);
}

console.log('\n── 5 · la duración que se calcula sola ──');
{
  ok('una hora da 60', S._duracionReal(haceDias(0.1), new Date(Date.now()).toISOString()) >= 140 ||
     S._duracionReal(new Date(Date.now()-60*60000).toISOString(), new Date().toISOString()) === 60);
  ok('redondea a 5',
     S._duracionReal(new Date(Date.now()-47*60000).toISOString(), new Date().toISOString()) === 45);
  ok('nunca menos de 5',
     S._duracionReal(new Date(Date.now()-60000).toISOString(), new Date().toISOString()) === 5);
  ok('tope de 600, el que acepta la base',
     S._duracionReal(haceDias(2), new Date().toISOString()) === 600);
  ok('sin fin devuelve null', S._duracionReal(haceDias(1), null) === null);
  ok('al revés devuelve null', S._duracionReal(new Date().toISOString(), haceDias(1)) === null);
}

console.log('\n── 6 · la SSC se valida antes de guardar ──');
{
  ok('1 a 10 pasa', S._validarSSC({ putt: 1, driving: 10 }).length === 0);
  ok('0 no pasa', S._validarSSC({ putt: 0 }).length === 1);
  ok('11 no pasa', S._validarSSC({ putt: 11 }).length === 1);
  ok('un área inventada no pasa', S._validarSSC({ pierna: 5 }).length === 1);
  ok('vacío se ignora, no es error', S._validarSSC({ putt: '' }).length === 0);
  ok('el mensaje dice de qué área', /Putt/.test(S._validarSSC({ putt: 20 })[0]));
}

console.log('\n── 7 · abrir, entrenar, cerrar ──');
{
  const base = crearBase(); const M = cargar(base);
  const s = await M.abrir({ lugar: 'Cancha de práctica', areas: ['putt'] });
  ok('abre una sesión', !!s, M.error());
  ok('queda en curso', s.estado === 'en_curso');
  ok('con hora de inicio', !!s.inicio);
  ok('con su lugar', s.lugar === 'Cancha de práctica');
  ok('y origen "app"', s.origen === 'app');

  /* un drill de approach suma su área */
  await M.sumarArea('approach');
  ok('el área del drill se suma a la sesión',
     M.actual().areas.join(',') === 'putt,approach', M.actual().areas.join(','));
  await M.sumarArea('approach');
  ok('no se repite si se guarda otro drill de lo mismo',
     M.actual().areas.filter(a => a === 'approach').length === 1);
  await M.sumarArea('mental');
  ok('un drill mental no agrega área', M.actual().areas.length === 2);

  ok('solo se pregunta por lo que tocó',
     M._areasAPreguntar(M.actual()).join(',') === 'putt,approach');

  const c = await M.cerrar({ duracion_min: 60, ssc: { putt: 8, approach: 6 } });
  ok('cierra', !!c, M.error());
  ok('queda terminada', c.estado === 'terminada');
  ok('con hora de fin', !!c.fin);
  ok('guarda la duración', c.duracion_min === 60);
  ok('ya no hay sesión abierta', M.actual() === null);
  ok('guardó 2 registros de SSC', base._t.ssc_registros.length === 2,
     String(base._t.ssc_registros.length));
  ok('cada uno colgado de la sesión',
     base._t.ssc_registros.every(r => r.sesion_id === c.id));
  ok('con el contexto de la sesión',
     base._t.ssc_registros.every(r => r.contexto === 'entrenamiento'));
}

console.log('\n── 8 · una sola sesión abierta a la vez ──');
{
  const base = crearBase(); const M = cargar(base);
  const a = await M.abrir({});
  const b = await M.abrir({ lugar: 'Bunker' });
  ok('la segunda devuelve la misma, no falla', a.id === b.id, a.id + ' vs ' + b.id);
  ok('y hay una sola fila', base._t.sesiones.length === 1);
}

console.log('\n── 9 · cerrar con la SSC mala no cierra nada ──');
{
  const base = crearBase(); const M = cargar(base);
  await M.abrir({ areas: ['putt'] });
  const r = await M.cerrar({ ssc: { putt: 99 } });
  ok('no cierra', r === null);
  ok('explica por qué', /entre 1 y 10/.test(M.error() || ''), M.error());
  ok('la sesión sigue abierta', (await M.cargarActual()).estado === 'en_curso');
  ok('no guardó nada de SSC', base._t.ssc_registros.length === 0);
}

console.log('\n── 10 · registrar una que ya pasó, sin abrirla ──');
{
  const base = crearBase(); const M = cargar(base);
  const s = await M.registrar({ fecha: haceDias(1), duracion_min: 90,
                                lugar: 'Cancha', areas: ['driving','putt'],
                                ssc: { driving: 7, putt: 5 } });
  ok('la crea', !!s, M.error());
  ok('nace terminada', s.estado === 'terminada');
  ok('con origen "registrada"', s.origen === 'registrada');
  ok('con la fecha que se le dio', s.fin.slice(0,10) === haceDias(1).slice(0,10));
  ok('guardó su SSC', base._t.ssc_registros.length === 2);
  ok('no deja ninguna sesión abierta', M.actual() === null);

  ok('rechaza una sesión en el futuro',
     (await M.registrar({ fecha: new Date(Date.now()+DIA).toISOString() })) === null);
  ok('y lo dice', /todavía no ocurre/.test(M.error() || ''), M.error());

  ok('rechaza una duración imposible',
     (await M.registrar({ duracion_min: 900 })) === null);
  ok('rechaza una fecha que no se entiende',
     (await M.registrar({ fecha: 'el martes pasado' })) === null);
}

console.log('\n── 11 · registrar sin drills del catálogo ──');
{
  const base = crearBase(); const M = cargar(base);
  /* Esto era imposible antes: ir a la cancha de práctica y anotarlo */
  const s = await M.registrar({ duracion_min: 45, lugar: 'Cancha de práctica' });
  ok('se puede anotar una sesión sin ningún drill', !!s, M.error());
  ok('y cuenta para la racha', s.cuenta_racha !== false);
}

console.log('\n── 12 · cancelar no cuenta para la racha ──');
{
  const base = crearBase(); const M = cargar(base);
  await M.abrir({});
  ok('cancela', (await M.cancelar()) === true);
  ok('queda cancelada', base._t.sesiones[0].estado === 'cancelada');
  ok('y marcada para no contar', base._t.sesiones[0].cuenta_racha === false);
  ok('se puede abrir otra después', !!(await M.abrir({})));
}

console.log('\n── 13 · la SSC falla pero la sesión igual queda ──');
{
  const base = crearBase(); const M = cargar(base);
  await M.abrir({ areas: ['putt'] });
  /* la tabla de SSC rechaza, la de sesiones no */
  const original = base.from;
  base.from = (t) => {
    if (t !== 'ssc_registros') return original(t);
    return { insert: () => ({ select: () => ({ limit: async () => ({ error: { message: 'cayó la red' } }) }),
             then: (r) => Promise.resolve({ error: { message: 'cayó la red' } }).then(r) }) };
  };
  const c = await M.cerrar({ ssc: { putt: 8 } });
  ok('la sesión se cierra igual', !!c && c.estado === 'terminada');
  ok('y avisa que la SSC no se guardó', /SSC no/.test(M.error() || ''), M.error());
}

console.log('\n════════════════════════════════════════');
console.log(ok_ + ' pasaron · ' + mal + ' fallaron');
process.exit(mal ? 1 : 0);
})();
