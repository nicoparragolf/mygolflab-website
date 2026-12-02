/* Prueba sincronizar() y cambiar() de punta a punta contra una base falsa
   en memoria, que imita el constructor de consultas de supabase-js y la
   regla de "un solo foco en curso". */
const fs = require('fs');
const vm = require('vm');

/* ── base falsa ───────────────────────────────────────────────────────── */
function crearBase(analisis) {
  const tablas = { swing_analyses: analisis, swing_focos: [] };
  let seq = 0;

  function consulta(tabla) {
    const q = { _f: [], _orderDesc: true, _limit: 1e9, _op: 'select', _payload: null };
    const api = {
      select() { return api; },
      eq(k, v) { q._f.push(r => r[k] === v); return api; },
      neq(k, v) { q._f.push(r => r[k] !== v); return api; },
      order(k, o) { q._orderKey = k; q._orderDesc = !(o && o.ascending); return api; },
      limit(n) { q._limit = n; return ejecutar(); },
      insert(p) { q._op = 'insert'; q._payload = p; return api; },
      update(p) { q._op = 'update'; q._payload = p; return api; },
      then(res, rej) { return ejecutar().then(res, rej); }
    };

    function filas() {
      let f = tablas[tabla].filter(r => q._f.every(fn => fn(r)));
      if (q._orderKey) f = f.slice().sort((a, b) => {
        const x = String(a[q._orderKey] || ''), y = String(b[q._orderKey] || '');
        return q._orderDesc ? (x < y ? 1 : x > y ? -1 : 0) : (x < y ? -1 : x > y ? 1 : 0);
      });
      return f.slice(0, q._limit);
    }

    async function ejecutar() {
      if (q._op === 'insert') {
        const fila = Object.assign({
          id: 'f' + (++seq), creado: new Date().toISOString(),
          actualizado: new Date().toISOString(),
          fecha_inicio: new Date(Date.now() - 30 * DIA + (seq * 1000)).toISOString(),
          fecha_cierre: null, estado: 'en_curso', analisis_contados: 0
        }, q._payload);
        /* la regla del índice único */
        if (fila.estado === 'en_curso' &&
            tablas[tabla].some(r => r.user_id === fila.user_id && r.estado === 'en_curso'))
          return { error: { message: 'duplicate key value violates unique constraint' }, data: null };
        tablas[tabla].push(fila);
        return { data: [fila], error: null };
      }
      if (q._op === 'update') {
        const f = filas();
        f.forEach(r => Object.assign(r, q._payload, { actualizado: new Date().toISOString() }));
        return { data: f, error: null };
      }
      return { data: filas(), error: null };
    }

    return api;
  }

  return {
    _tablas: tablas,
    from: consulta,
    auth: { getSession: async () => ({ data: { session: { user: { id: 'u1' } } } }) }
  };
}

/* ── fixtures ─────────────────────────────────────────────────────────── */
function m(id, nivel, valor, distancia, lado) {
  return { id, nivel, valor, distancia, lado: lado === undefined ? null : lado };
}
/* Fechas SIEMPRE relativas a hoy. Con fechas fijas la prueba pasa un día y
   falla al siguiente, porque el foco se crea con la fecha de hoy y los
   análisis quedan antes de su inicio. */
const DIA = 86400000;
function haceDias(n, hora) {
  const d = new Date(Date.now() - n * DIA);
  if (hora != null) d.setHours(hora, 0, 0, 0);
  return d.toISOString();
}
let nAn = 0;
function an(dias, metricas, fallas, hora) {
  return {
    id: 'a' + (++nAn), created_at: haceDias(dias, hora), user_id: 'u1', metricas,
    swing_findings: (fallas || []).map((f, i) => ({ falla: f, severidad: 'media', titulo: f, orden: i }))
  };
}

/* ── arranque ─────────────────────────────────────────────────────────── */
let pasaron = 0, fallaron = 0;
function ok(n, c, d) { if (c) { pasaron++; console.log('  ✅ ' + n); } else { fallaron++; console.log('  ❌ ' + n + (d ? '  → ' + d : '')); } }

function cargar(base) {
  const sandbox = { console: { log(){}, warn(){}, error(){} }, window: { sb: base } };
  sandbox.window.addEventListener = () => {};
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync('./js/taxonomy.js', 'utf8'), sandbox);
  vm.runInContext(fs.readFileSync('./js/mgl-focos.js', 'utf8'), sandbox);
  return sandbox.window.MGL_FOCOS;
}

(async function () {

console.log('\n── 1 · primer análisis: se elige y se guarda un foco ──');
{
  const base = crearBase([
    an(10,
       [m('early_extension', 'fuera', 9, 0.4, 'alto'), m('manos_afuera_bajada', 'fuera', 7, 2.5, 'alto')],
       ['over_the_top', 'early_extension'])
  ]);
  const F = cargar(base);
  const f = await F.sincronizar();
  ok('devuelve un foco', !!f, F.error());
  ok('eligió early_extension (BT antes que KS)', f && f.falla === 'early_extension', f && f.falla);
  ok('lo guardó en la base', base._tablas.swing_focos.length === 1);
  ok('quedó en curso', base._tablas.swing_focos[0].estado === 'en_curso');
  ok('guardó el valor de partida', base._tablas.swing_focos[0].valor_inicial === 9);
  ok('guardó qué medición lo comprueba', base._tablas.swing_focos[0].medicion_id === 'early_extension');
  ok('lo eligió el sistema', base._tablas.swing_focos[0].elegido_por === 'sistema');
  ok('trae el nombre técnico para la pantalla', f.tecnico === 'Early extension', f.tecnico);
  ok('trae la explicación simple', !!f.simple && f.simple.length > 10);
}

console.log('\n── 2 · el foco NO cambia aunque el Coach cambie de opinión ──');
{
  const base = crearBase([
    an(10, [m('early_extension', 'fuera', 9, 0.4, 'alto')], ['early_extension'])
  ]);
  const F = cargar(base);
  await F.sincronizar();
  /* llega un análisis nuevo donde el Coach ve otra cosa, mucho peor */
  base._tablas.swing_analyses.unshift(
    an(6,
       [m('early_extension', 'fuera', 8, 0.3, 'alto'), m('sway_top', 'fuera', 20, 3.0, 'alto')],
       ['sway', 'early_extension']));
  const f2 = await F.sincronizar();
  ok('sigue siendo el mismo foco', f2 && f2.falla === 'early_extension', f2 && f2.falla);
  ok('no abrió un segundo foco', base._tablas.swing_focos.length === 1);
  ok('actualizó el valor actual', base._tablas.swing_focos[0].valor_actual === 8,
     String(base._tablas.swing_focos[0].valor_actual));
}

console.log('\n── 3 · tres análisis en rango en días distintos: se cierra y pasa al siguiente ──');
{
  const base = crearBase([
    an(10,
       [m('early_extension', 'fuera', 9, 0.4, 'alto'), m('manos_afuera_bajada', 'fuera', 7, 2.5, 'alto')],
       ['early_extension', 'over_the_top'])
  ]);
  const F = cargar(base);
  await F.sincronizar();

  [6, 4, 2].forEach(d => {
    base._tablas.swing_analyses.unshift(
      an(d, [m('early_extension', 'ok', 2, 0), m('manos_afuera_bajada', 'fuera', 7, 2.5, 'alto')],
         ['over_the_top']));
  });

  const f3 = await F.sincronizar();
  const focos = base._tablas.swing_focos;
  ok('el primero quedó corregido', focos[0].estado === 'corregido', focos[0].estado);
  ok('le puso fecha de cierre', !!focos[0].fecha_cierre);
  ok('abrió un foco nuevo', focos.length === 2, String(focos.length));
  ok('el nuevo es over_the_top', f3 && f3.falla === 'over_the_top', f3 && f3.falla);
  ok('y está en curso', focos[1].estado === 'en_curso');
  ok('nunca hubo dos en curso a la vez',
     focos.filter(x => x.estado === 'en_curso').length === 1);
}

console.log('\n── 4 · tres en rango el mismo día NO cierran ──');
{
  const base = crearBase([
    an(10, [m('early_extension', 'fuera', 9, 0.4, 'alto')], ['early_extension'])
  ]);
  const F = cargar(base);
  await F.sincronizar();
  /* tres videos del MISMO día, a horas distintas */
  [9, 12, 15].forEach(h => {
    base._tablas.swing_analyses.unshift(
      an(2, [m('early_extension', 'ok', 2, 0)], [], h));
  });
  const f = await F.sincronizar();
  ok('sigue en curso', base._tablas.swing_focos[0].estado === 'en_curso');
  ok('pero muestra el avance 3 de 3', f && f.progreso.seguidos === 3, JSON.stringify(f && f.progreso));
  ok('y avisa que falta repartirlo en días', f && f.progreso.dias === 1);
}

console.log('\n── 5 · una falla sin rango se queda abierta y lo dice ──');
{
  const base = crearBase([
    an(10, [m('radio_temprano', 'sin_rango', 0.3, null)], ['casting'])
  ]);
  const F = cargar(base);
  const f = await F.sincronizar();
  ok('igual abre el foco', f && f.falla === 'casting', f && f.falla);
  ok('marcado como sin rango', f && f.sin_rango === true);
  ok('no se cierra ni con 5 análisis más', await (async () => {
    for (let d = 8; d >= 1; d--)
      base._tablas.swing_analyses.unshift(
        an(d, [m('radio_temprano', 'sin_rango', 0.1, null)], []));
    await F.sincronizar();
    return base._tablas.swing_focos[0].estado === 'en_curso';
  })());
}

console.log('\n── 6 · el jugador cambia de foco a mano ──');
{
  const base = crearBase([
    an(10,
       [m('early_extension', 'fuera', 9, 0.4, 'alto'), m('manos_afuera_bajada', 'fuera', 7, 2.5, 'alto')],
       ['early_extension', 'over_the_top'])
  ]);
  const F = cargar(base);
  await F.sincronizar();
  const f = await F.cambiar('over_the_top');
  const focos = base._tablas.swing_focos;
  ok('el nuevo foco es el que pidió', f && f.falla === 'over_the_top', f && f.falla);
  ok('el anterior quedó pausado, no corregido',
     focos.find(x => x.falla === 'early_extension').estado === 'pausado');
  ok('queda registrado que lo eligió el usuario',
     focos.find(x => x.falla === 'over_the_top').elegido_por === 'usuario');
  ok('sigue habiendo uno solo en curso',
     focos.filter(x => x.estado === 'en_curso').length === 1);

  /* y vuelve al anterior: debe retomar la misma fila, no crear otra */
  await F.cambiar('early_extension');
  ok('al volver retoma el registro viejo, no crea otro', focos.length === 2, String(focos.length));
  ok('y conserva el valor con el que empezó',
     focos.find(x => x.falla === 'early_extension').valor_inicial === 9);
}

console.log('\n── 7 · casos de borde ──');
{
  const F1 = cargar(crearBase([]));
  ok('sin análisis no abre nada', (await F1.sincronizar()) === null);

  const F2 = cargar(crearBase([an(10, [], [])]));
  ok('análisis sin fallas no abre nada', (await F2.sincronizar()) === null);

  const F3 = cargar(crearBase([an(10, [], ['early_extension'])]));
  ok('rechaza cambiar a una falla inventada', (await F3.cambiar('no_existe')) === null);
  ok('y explica por qué', /catálogo/.test(F3.error() || ''), F3.error());
}

console.log('\n════════════════════════════════════════');
console.log(pasaron + ' pasaron · ' + fallaron + ' fallaron');
process.exit(fallaron ? 1 : 0);
})();
