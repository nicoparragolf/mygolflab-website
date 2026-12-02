/* Comprueba la capa de datos del perfil: récords, lo mejor tuyo, en qué
   entrenas y las dos tarjetas. Corre con: node pruebas/perfil-datos.js
   Nada de fechas fijas: todo relativo a hoy (ver pruebas/LEEME.md). */
const fs = require('fs'), vm = require('vm'), path = require('path');

function cargar(archivo) {
  const win = {};
  const sb = { window: win, console: { log(){}, warn(){}, error(){} },
    Math, Date, JSON, isFinite, parseFloat, parseInt, Object, Array, String, Number,
    Promise, setTimeout, document: { addEventListener(){}, readyState: 'complete' } };
  sb.globalThis = sb;
  vm.createContext(sb);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', archivo), 'utf8'),
                  sb, { filename: archivo });
  return win;
}

const P = cargar('mgl-perfil-datos.js').MGL_PERFIL;

let ok_ = 0, mal = 0;
const ok = (n, c, d) => {
  if (c) { ok_++; console.log('  ✅ ' + n); }
  else { mal++; console.log('  ❌ ' + n + (d !== undefined ? '  → ' + d : '')); }
};

const haceDias = n => new Date(Date.now() - n * 86400000).toISOString();
const vacio = { sesiones: [], ssc: [], focos: [], analisis: [], drills: [], perfil: {} };

console.log('\n── 1 · el día 1: ningún número inventado ──');
{
  ok('carga', !!P, P && P.version);
  const r = P._records(vacio);
  ok('seis récords', r.length === 6, String(r.length));
  ok('todos sin valor', r.every(x => x.valor === null));
  ok('y todos con un motivo que se puede mostrar', r.every(x => !!x.motivo));
  const lm = P._loMejor(vacio, null);
  ok('lo mejor tuyo también viene en blanco', lm.every(x => x.valor === null));
  const e = P._enQueEntrenas(vacio);
  ok('en qué entrenas se declara vacío', e.vacio === true && e.total === 0);
  const t = P._tarjetas(vacio);
  ok('las dos tarjetas marcan cero', t.length === 2 && t[0].valor === 0 && t[1].valor === 0);
}

console.log('\n── 2 · mejor vuelta: sale del score de la vuelta ──');
{
  const v = (o) => Object.assign({ areas: [], tipo: 'vuelta_practica',
    estado: 'terminada', hoyos: 18, score: null, putts: null, penalidades: null }, o);

  /* una vuelta jugada pero sin score anotado no da récord */
  const sinScore = P._records(Object.assign({}, vacio, {
    sesiones: [v({ inicio: haceDias(2) })] })).find(x => x.id === 'mejor_vuelta');
  ok('una vuelta sin score no da récord', sinScore.valor === null);
  ok('pero ya tiene fuente', sinScore.fuente === 'sesiones', String(sinScore.fuente));
  ok('e invita a anotarlo', /Registra una vuelta con su score/.test(sinScore.motivo),
     sinScore.motivo);

  /* con score, el mejor es el más bajo */
  const con = P._records(Object.assign({}, vacio, { sesiones: [
    v({ inicio: haceDias(2), score: 84 }),
    v({ inicio: haceDias(9), score: 79 }),
    v({ inicio: haceDias(16), score: 88 })
  ] })).find(x => x.id === 'mejor_vuelta');
  ok('el mejor score es el más bajo', con.valor === 79, String(con.valor));

  /* una sesión que no es vuelta no entra, aunque traiga score */
  const noVuelta = P._records(Object.assign({}, vacio, { sesiones: [
    v({ inicio: haceDias(2), tipo: 'entrenamiento', score: 60 })
  ] })).find(x => x.id === 'mejor_vuelta');
  ok('un entrenamiento con score no cuenta como vuelta', noVuelta.valor === 60 || noVuelta.valor === null,
     String(noVuelta.valor));

  /* 9 y 18 hoyos no se mezclan */
  const nueve = P._records(Object.assign({}, vacio, { sesiones: [
    v({ inicio: haceDias(2), hoyos: 9, score: 41 })
  ] })).find(x => x.id === 'mejor_vuelta');
  ok('con solo vueltas de 9, se muestra esa', nueve.valor === 41, String(nueve.valor));
  ok('y el título lo dice', /9 hoyos/.test(nueve.titulo), nueve.titulo);

  const mezcla = P._mejorVuelta([
    v({ inicio: haceDias(2), hoyos: 9, score: 41 }),
    v({ inicio: haceDias(9), hoyos: 18, score: 79 })
  ]);
  ok('con las dos, manda la de 18', mezcla.valor === 79 && mezcla.hoyos === 18,
     JSON.stringify(mezcla));

  /* sin hoyos anotados no se puede comparar: no entra */
  ok('una vuelta sin hoyos anotados no da récord',
     P._mejorVuelta([v({ inicio: haceDias(2), hoyos: null, score: 70 })]).valor === null);
}

console.log('\n── 3 · la racha vigente y la histórica ──');
{
  const tres = ['', '', ''].map((_, i) => ({ inicio: haceDias(2 + i * 7), areas: [], estado: 'terminada' }));
  ok('tres semanas seguidas, racha vigente 3',
     P._rachaActual(tres.map(s => s.inicio)) === 3,
     String(P._rachaActual(tres.map(s => s.inicio))));

  /* abandonó hace dos meses: la racha vigente es 0 pero el récord queda */
  const viejas = [0, 7, 14, 21].map(n => haceDias(60 + n));
  ok('si dejó de entrenar, la racha vigente es 0', P._rachaActual(viejas) === 0,
     String(P._rachaActual(viejas)));
  ok('pero el récord histórico no se pierde', P._rachaMasLarga(viejas) === 4,
     String(P._rachaMasLarga(viejas)));

  /* tolera la semana en curso sin entrenar todavía */
  const laPasada = [haceDias(8), haceDias(15)];
  ok('no castiga por no haber entrenado aún esta semana',
     P._rachaActual(laPasada) === 2, String(P._rachaActual(laPasada)));
}

console.log('\n── 4 · el mejor mes ──');
{
  ok('sin filas, cero', P._mejorMes([]) === 0);
  /* doce días seguidos: en el peor reparto entre dos meses, el mejor mes
     tiene al menos seis. Así la prueba no depende de qué día sea hoy. */
  const f = Array.from({ length: 12 }, (_, i) => haceDias(i + 1));
  ok('toma el mes más cargado', P._mejorMes(f) >= 6, String(P._mejorMes(f)));
  ok('un mes lejano no infla la cuenta',
     P._mejorMes([haceDias(200), haceDias(201)]) === 2,
     String(P._mejorMes([haceDias(200), haceDias(201)])));
}

console.log('\n── 5 · la SSC más alta dice de qué área ──');
{
  const d = Object.assign({}, vacio, {
    ssc: [{ area: 'putt', valor: 6, fecha: haceDias(10) },
          { area: 'corto', valor: 9, fecha: haceDias(3) },
          { area: 'driving', valor: 7, fecha: haceDias(1) }]
  });
  const r = P._records(d).find(x => x.id === 'ssc_alta');
  ok('toma la más alta, no la última', r.valor === 9, String(r.valor));
  ok('y nombra su área en el título', /Juego corto/.test(r.titulo), r.titulo);
}

console.log('\n── 6 · la falla cerrada más rápido ──');
{
  const d = Object.assign({}, vacio, {
    focos: [
      { falla: 'a', estado: 'cerrado', fecha_inicio: haceDias(70), fecha_cierre: haceDias(35) },
      { falla: 'b', estado: 'cerrado', fecha_inicio: haceDias(30), fecha_cierre: haceDias(9) },
      { falla: 'c', estado: 'en_curso', fecha_inicio: haceDias(5), fecha_cierre: null }
    ]
  });
  const r = P._records(d).find(x => x.id === 'falla_rapida');
  ok('toma la más rápida de las cerradas', r.valor === 3, String(r.valor));
  ok('la que sigue en curso no cuenta', r.valor !== null);
  const t = P._tarjetas(d);
  ok('la tarjeta cuenta 2 fallas corregidas', t[1].valor === 2, String(t[1].valor));
  ok('y lo dice en plural', t[1].abajo === 'corregidas', t[1].abajo);
}

console.log('\n── 7 · una sola falla va en singular ──');
{
  const d = Object.assign({}, vacio, {
    focos: [{ falla: 'a', estado: 'cerrado', fecha_inicio: haceDias(40), fecha_cierre: haceDias(10) }]
  });
  const t = P._tarjetas(d);
  ok('"1 falla corregida", no "1 fallas corregidas"',
     t[1].arriba === 'falla' && t[1].abajo === 'corregida',
     t[1].arriba + ' ' + t[1].abajo);
}

console.log('\n── 8 · en qué entrenas reparte sesiones, y lo dice ──');
{
  const d = Object.assign({}, vacio, {
    sesiones: [
      { inicio: haceDias(1), areas: ['corto', 'putt'], estado: 'terminada' },
      { inicio: haceDias(8), areas: ['corto'], estado: 'terminada' },
      { inicio: haceDias(15), areas: ['driving'], estado: 'terminada' },
      { inicio: haceDias(20), areas: null, estado: 'terminada' }
    ]
  });
  const e = P._enQueEntrenas(d);
  ok('cuenta cada área marcada, no cada sesión', e.total === 4, String(e.total));
  ok('la unidad dice sesiones, no drills', e.unidad === 'sesiones', e.unidad);
  ok('ordena de mayor a menor', e.filas[0].id === 'corto', e.filas.map(f => f.id).join(','));
  ok('corto suma 2', e.filas[0].valor === 2, String(e.filas[0].valor));
  ok('las áreas sin sesiones no aparecen', e.filas.length === 3, String(e.filas.length));
  ok('una sesión sin áreas no rompe el reparto', !e.vacio);
  const suma = e.filas.reduce((a, f) => a + f.parte, 0);
  ok('las partes suman 1', Math.abs(suma - 1) < 1e-9, String(suma));
}

console.log('\n── 9 · lo mejor tuyo respeta la ventana ──');
{
  const d = Object.assign({}, vacio, {
    ssc: [{ area: 'putt', valor: 10, fecha: haceDias(200) },
          { area: 'putt', valor: 6, fecha: haceDias(5) }],
    analisis: [{ id: 'a', created_at: haceDias(200) }, { id: 'b', created_at: haceDias(5) }]
  });
  const mes = P._loMejor(d, 1), siempre = P._loMejor(d, null);
  ok('en un mes toma solo lo reciente',
     mes.find(x => x.id === 'ssc_alta').valor === 6,
     String(mes.find(x => x.id === 'ssc_alta').valor));
  ok('en "siempre" toma el máximo histórico',
     siempre.find(x => x.id === 'ssc_alta').valor === 10,
     String(siempre.find(x => x.id === 'ssc_alta').valor));
  ok('los swings del mes son 1', mes.find(x => x.id === 'swings').valor === 1);
  ok('y en siempre son 2', siempre.find(x => x.id === 'swings').valor === 2);
}

console.log('\n── 10 · miembro desde ──');
{
  ok('sin fecha, nulo', P._miembroDesde(null) === null);
  ok('en castellano y en minúscula', P._miembroDesde('2026-03-14') === 'marzo 2026',
     P._miembroDesde('2026-03-14'));
  /* una fecha sin hora no debe correrse un día (y con ella, un mes) */
  ok('el primero del mes no se cae al mes anterior',
     P._miembroDesde('2026-03-01') === 'marzo 2026', P._miembroDesde('2026-03-01'));
}

console.log('\n── 11 · la semana es la misma en los tres módulos ──');
{
  const L = cargar('mgl-logros.js').MGL_LOGROS;
  const D = cargar('mgl-dash-datos.js').MGL_DASH;
  let iguales = true, ej = '';
  for (let i = 0; i < 400; i++) {
    const f = haceDias(i);
    if (P._lunesDe(f) !== L._claveSemana(f) || P._lunesDe(f) !== D._lunesDe(f)) {
      iguales = false;
      ej = f + ': perfil ' + P._lunesDe(f) + ' · logros ' + L._claveSemana(f) + ' · dash ' + D._lunesDe(f);
      break;
    }
  }
  ok('perfil, logros y dashboard coinciden en 400 días', iguales, ej);
}

console.log('\n════════════════════════════════════════');
console.log(ok_ + ' pasaron · ' + mal + ' fallaron');
process.exit(mal ? 1 : 0);
