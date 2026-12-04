/* Comprueba el motor de logros contra el catálogo cerrado en el chat
   (turno 159, revisado en el 161, cerrado en el 163).
   Corre con: node pruebas/logros.js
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

const L = cargar('mgl-logros.js').MGL_LOGROS;

let ok_ = 0, mal = 0;
const ok = (n, c, d) => {
  if (c) { ok_++; console.log('  ✅ ' + n); }
  else { mal++; console.log('  ❌ ' + n + (d !== undefined ? '  → ' + d : '')); }
};

const haceDias = n => new Date(Date.now() - n * 86400000).toISOString();
/* una fecha de hace n días, a una hora local concreta */
const aLaHora = (n, h) => {
  const d = new Date(Date.now() - n * 86400000);
  d.setHours(h, 30, 0, 0);
  return d.toISOString();
};
const ses = (o) => Object.assign({ tipo: 'entrenamiento', estado: 'terminada',
  origen: 'abierta', score: null, putts: null, penalidades: null, hoyos: null }, o);

const vacio = { sesiones: [], ssc: [], analisis: [], drills: [] };
const ev = (datos, ganados) => L._evaluar(L._senales(datos || vacio), ganados);

console.log('\n── 1 · el catálogo, contra la tabla del chat ──');
{
  ok('carga', !!L, L && L.version);
  ok('seis familias escalonadas', L.catalogo.length === 6, String(L.catalogo.length));
  ok('veinticinco de una sola vez', L.unicos.length === 25, String(L.unicos.length));

  /* los umbrales del turno 163, uno por uno */
  const esperados = {
    analista:      '10,25,50,100,250',
    trabajador:    '10,25,50,100,250',
    perseverante:  '4,12,26,52,104',
    en_cancha:     '10,25,50,100,250',
    lab_test:      '1,5,10,20,50,100,150',
    bibliotecario: '5,10,25,50,75,100,150'
  };
  Object.keys(esperados).forEach(id => {
    const f = L.catalogo.find(x => x.id === id);
    ok('los umbrales de ' + id, f && f.umbrales.join(',') === esperados[id],
       f ? f.umbrales.join(',') : 'no existe');
  });

  /* las dos correcciones de la v2.0 */
  ok('Trabajador cuenta SESIONES, no drills',
     L.catalogo.find(x => x.id === 'trabajador').senal === 'sesiones',
     L.catalogo.find(x => x.id === 'trabajador').senal);
  ok('En cancha cuenta RONDAS, no sesiones',
     L.catalogo.find(x => x.id === 'en_cancha').senal === 'rondas',
     L.catalogo.find(x => x.id === 'en_cancha').senal);

  /* las cinco familias y sus cantidades */
  const porFamilia = {};
  L.unicos.forEach(u => { porFamilia[u.familia] = (porFamilia[u.familia] || 0) + 1; });
  ok('Constancia tiene 5', porFamilia.constancia === 5, String(porFamilia.constancia));
  ok('Rendimiento tiene 6', porFamilia.rendimiento === 6, String(porFamilia.rendimiento));
  ok('Juego tiene 4', porFamilia.juego === 4, String(porFamilia.juego));
  ok('Secretos tiene 10', porFamilia.secretos === 10, String(porFamilia.secretos));

  /* los nombres exactos, como los revisamos */
  const nombres = L.unicos.map(u => u.nombre);
  ['Primer mes','Un trimestre','Media temporada','Un año entero','De vuelta',
   'Puntaje perfecto','Drill dominado','Mapa completo','Récord propio','Tres al hilo',
   'Sobre el promedio','Primera ronda','Analista de cancha','Vuelta limpia','Bajo presión',
   'Madrugador','Nocturno','Doble jornada','Perfección','Sin excusas','Obsesivo',
   'Viaje al pasado','Semáforo verde','Oxidado','<30'].forEach(n => {
    ok('está "' + n + '"', nombres.indexOf(n) > -1);
  });

  ok('los diez secretos están marcados como secretos',
     L.unicos.filter(u => u.secreto).length === 10,
     String(L.unicos.filter(u => u.secreto).length));
  ok('ninguno es exclusivo de un plan',
     L.catalogo.concat(L.unicos).every(x => !('plan' in x) && !('min_tier' in x)));
  ok('el percentil pide 500 usuarios', L.min_usuarios_percentil === 500);

  /* "Primera falla cerrada", "Tres cerradas" y "Pilar limpio" quedaron
     eliminados en el turno 163: no deben estar */
  ok('los tres eliminados no volvieron',
     !nombres.some(n => /falla cerrada|cerradas|Pilar limpio/i.test(n)));

  ok('en total, 34 escalonados + 25 = 59 casillas', ev().length === 59,
     String(ev().length));
}

console.log('\n── 2 · el día 1: nada ganado, nada inventado ──');
{
  const l = ev();
  ok('ningún logro ganado', l.filter(b => b.ganado).length === 0);
  ok('todos traen su condición en palabras', l.every(b => !!b.condicion));
  const r = L._resumen(l);
  ok('el total no delata los secretos', r.total === 49, String(r.total));
  ok('pero el motor sabe cuántos hay ocultos', r.secretos_ocultos === 10,
     String(r.secretos_ocultos));
  ok('la vitrina no muestra secretos sin ganar',
     L._vitrina(l).every(b => !b.secreto), L._vitrina(l).map(b => b.nombre).join(','));
}

console.log('\n── 3 · sin fuente de datos no se otorga nunca ──');
{
  const l = ev();
  const sinF = l.filter(b => b.sin_fuente).map(b => b.familia_id);
  ok('Lab Test y bibliotecario completos, más cinco únicos',
     sinF.filter(x => x === 'lab_test').length === 7 &&
     sinF.filter(x => x === 'bibliotecario').length === 7,
     sinF.join(','));
  ['record_propio','tres_al_hilo','sobre_el_promedio','analista_cancha',
   'perfeccion','sin_excusas','viaje_al_pasado'].forEach(id => {
    const b = l.find(x => x.id === id);
    ok(id + ' declara que no tiene fuente', b && b.sin_fuente === true);
    ok('  …y dice qué falta', b && !!b.falta, b && b.falta);
  });
  ok('ninguno sin fuente aparece ganado', l.filter(b => b.sin_fuente && b.ganado).length === 0);
}

console.log('\n── 4 · escalonados con datos de verdad ──');
{
  /* 27 análisis, 11 sesiones de las cuales 3 son vueltas */
  const datos = {
    sesiones: [
      ses({ inicio: haceDias(2),  tipo: 'vuelta_practica' }),
      ses({ inicio: haceDias(9),  tipo: 'vuelta_campeonato' }),
      ses({ inicio: haceDias(16), tipo: 'vuelta_practica' })
    ].concat(Array.from({ length: 8 }, (_, i) => ses({ inicio: haceDias(23 + i * 7) }))),
    ssc: [], drills: [],
    analisis: Array.from({ length: 27 }, (_, i) => ({ id: 'a' + i, created_at: haceDias(i), video_hash: 'h' + i }))
  };
  const l = ev(datos);

  const an = l.filter(b => b.familia_id === 'analista' && b.ganado).map(b => b.umbral);
  ok('27 análisis ganan 10 y 25', an.join(',') === '10,25', an.join(','));

  const tr = l.filter(b => b.familia_id === 'trabajador' && b.ganado).map(b => b.umbral);
  ok('11 sesiones ganan el primer Trabajador', tr.join(',') === '10', tr.join(','));

  const ec = l.filter(b => b.familia_id === 'en_cancha' && b.ganado);
  ok('3 rondas NO alcanzan el primer En cancha (pide 10)', ec.length === 0,
     String(ec.length));
  ok('y dice que faltan 7',
     l.find(b => b.familia_id === 'en_cancha' && b.en_curso).faltan === 7,
     String(l.find(b => b.familia_id === 'en_cancha' && b.en_curso).faltan));
}

console.log('\n── 5 · Constancia ──');
{
  const semanas = n => ({ sesiones: Array.from({ length: n },
    (_, i) => ses({ inicio: haceDias(2 + i * 7) })), ssc: [], analisis: [], drills: [] });

  const g = (datos, id) => ev(datos).find(b => b.id === id).ganado;

  ok('3 semanas no ganan Primer mes', !g(semanas(3), 'primer_mes'));
  ok('4 semanas sí', g(semanas(4), 'primer_mes'));
  ok('12 semanas no ganan Un trimestre', !g(semanas(12), 'un_trimestre'));
  ok('13 semanas sí', g(semanas(13), 'un_trimestre'));
  ok('26 semanas ganan Media temporada', g(semanas(26), 'media_temporada'));
  ok('52 semanas ganan Un año entero', g(semanas(52), 'un_ano'));
  ok('Un año entero está marcado como aspiracional',
     L.unicos.find(u => u.id === 'un_ano').aspiracional === true);

  /* De vuelta: tuvo racha, la perdió, volvió */
  ok('una racha seguida no gana De vuelta', !g(semanas(6), 'de_vuelta'));
  const cortada = { sesiones: [
    ses({ inicio: haceDias(2) }), ses({ inicio: haceDias(9) }),   // volvió, 2 semanas
    ses({ inicio: haceDias(60) }), ses({ inicio: haceDias(67) }),
    ses({ inicio: haceDias(74) })                                  // racha vieja de 3
  ], ssc: [], analisis: [], drills: [] };
  ok('tener racha, perderla y volver sí gana De vuelta',
     ev(cortada).find(b => b.id === 'de_vuelta').ganado);
}

console.log('\n── 6 · Juego, con el score y los putts de la vuelta ──');
{
  const l = ev({ sesiones: [
    ses({ inicio: haceDias(3), tipo: 'vuelta_practica', hoyos: 18,
          score: 79, putts: 28, penalidades: 2 })
  ], ssc: [], analisis: [], drills: [] });

  ok('registrar una vuelta gana Primera ronda',
     l.find(b => b.id === 'primera_ronda').ganado);
  ok('28 putts ganan <30', l.find(b => b.id === 'menos_de_30').ganado);
  ok('con 2 penalidades NO gana Vuelta limpia',
     !l.find(b => b.id === 'vuelta_limpia').ganado);
  ok('una vuelta de práctica no gana Bajo presión',
     !l.find(b => b.id === 'bajo_presion').ganado);

  const limpia = ev({ sesiones: [
    ses({ inicio: haceDias(3), tipo: 'vuelta_campeonato', hoyos: 18,
          score: 74, putts: 31, penalidades: 0 })
  ], ssc: [], analisis: [], drills: [] });
  ok('sin penalidades gana Vuelta limpia',
     limpia.find(b => b.id === 'vuelta_limpia').ganado);
  ok('31 putts no ganan <30', !limpia.find(b => b.id === 'menos_de_30').ganado);
  ok('una vuelta de campeonato gana Bajo presión',
     limpia.find(b => b.id === 'bajo_presion').ganado);

  /* sin el dato, no se gana: penalidades en null no es "cero penalidades" */
  const sinDato = ev({ sesiones: [
    ses({ inicio: haceDias(3), tipo: 'vuelta_practica' })
  ], ssc: [], analisis: [], drills: [] });
  ok('una vuelta sin penalidades anotadas no gana Vuelta limpia',
     !sinDato.find(b => b.id === 'vuelta_limpia').ganado);
  ok('ni <30 sin putts anotados', !sinDato.find(b => b.id === 'menos_de_30').ganado);

  const s = L._senales({ sesiones: [
    ses({ inicio: haceDias(3), tipo: 'vuelta_practica', score: 79 }),
    ses({ inicio: haceDias(9), tipo: 'vuelta_practica', score: 84 })
  ], ssc: [], analisis: [], drills: [] });
  ok('el mejor score es el más bajo', s.mejor_score === 79, String(s.mejor_score));
}

console.log('\n── 7 · Secretos ──');
{
  const con = (datos, id) => ev(datos).find(b => b.id === id).ganado;

  /* Madrugador y Nocturno por la hora local */
  ok('una sesión a las 6:30 gana Madrugador',
     con({ sesiones: [ses({ inicio: aLaHora(2, 6) })], ssc: [], analisis: [], drills: [] },
         'madrugador'));
  ok('una a las 10:30 no', !con({ sesiones: [ses({ inicio: aLaHora(2, 10) })], ssc: [], analisis: [], drills: [] },
         'madrugador'));
  ok('una a las 21:30 gana Nocturno',
     con({ sesiones: [ses({ inicio: aLaHora(2, 21) })], ssc: [], analisis: [], drills: [] },
         'nocturno'));

  /* una sesión anotada después no tiene hora real: no dispara estos dos */
  ok('una sesión anotada después NO gana Madrugador',
     !con({ sesiones: [ses({ inicio: aLaHora(2, 6), origen: 'registrada' })],
            ssc: [], analisis: [], drills: [] }, 'madrugador'));

  ok('dos sesiones el mismo día ganan Doble jornada',
     con({ sesiones: [ses({ inicio: aLaHora(2, 9) }), ses({ inicio: aLaHora(2, 18) })],
           ssc: [], analisis: [], drills: [] }, 'doble_jornada'));
  ok('dos en días distintos no',
     !con({ sesiones: [ses({ inicio: aLaHora(2, 9) }), ses({ inicio: aLaHora(3, 18) })],
            ssc: [], analisis: [], drills: [] }, 'doble_jornada'));

  /* Semáforo verde: las cuatro sobre 7 en la misma semana */
  const cuatro = (v) => ['driving','approach','corto','putt']
    .map(a => ({ area: a, valor: v, fecha: haceDias(2) }));
  ok('las cuatro áreas sobre 7 ganan Semáforo verde',
     con({ sesiones: [], ssc: cuatro(8), analisis: [], drills: [] }, 'semaforo_verde'));
  ok('exactamente 7 no alcanza (pide sobre 7)',
     !con({ sesiones: [], ssc: cuatro(7), analisis: [], drills: [] }, 'semaforo_verde'));
  ok('tres áreas sobre 7 no alcanzan',
     !con({ sesiones: [], ssc: cuatro(8).slice(0, 3), analisis: [], drills: [] }, 'semaforo_verde'));
  ok('las cuatro pero en semanas distintas tampoco',
     !con({ sesiones: [], analisis: [], drills: [], ssc: [
       { area: 'driving', valor: 9, fecha: haceDias(2) },
       { area: 'approach', valor: 9, fecha: haceDias(2) },
       { area: 'corto', valor: 9, fecha: haceDias(20) },
       { area: 'putt', valor: 9, fecha: haceDias(20) }
     ] }, 'semaforo_verde'));

  /* Obsesivo: tres análisis del mismo video el mismo día */
  const mismo = (n, hash, dia) => Array.from({ length: n },
    (_, i) => ({ id: 'a' + i + hash, created_at: aLaHora(dia, 10 + i), video_hash: hash }));
  ok('tres análisis del mismo swing el mismo día ganan Obsesivo',
     con({ sesiones: [], ssc: [], drills: [], analisis: mismo(3, 'abc', 2) }, 'obsesivo'));
  ok('dos no alcanzan',
     !con({ sesiones: [], ssc: [], drills: [], analisis: mismo(2, 'abc', 2) }, 'obsesivo'));
  ok('tres de videos distintos no',
     !con({ sesiones: [], ssc: [], drills: [],
            analisis: mismo(1,'a',2).concat(mismo(1,'b',2), mismo(1,'c',2)) }, 'obsesivo'));

  /* Oxidado: hueco de 60 días */
  ok('un hueco de 70 días gana Oxidado',
     con({ sesiones: [ses({ inicio: haceDias(2) }), ses({ inicio: haceDias(72) })],
           ssc: [], analisis: [], drills: [] }, 'oxidado'));
  ok('un hueco de 30 días no',
     !con({ sesiones: [ses({ inicio: haceDias(2) }), ses({ inicio: haceDias(32) })],
            ssc: [], analisis: [], drills: [] }, 'oxidado'));
}

console.log('\n── 8 · Rendimiento, con los drills ──');
{
  const con = (drills, id) => ev({ sesiones: [], ssc: [], analisis: [], drills })
    .find(b => b.id === id).ganado;

  ok('puntaje máximo en un drill gana Puntaje perfecto',
     con([{ created_at: haceDias(1), drill_id: 'd1', puntaje: 10, puntaje_max: 10 }],
         'puntaje_perfecto'));
  /* el filtro del máximo > 1: hay 21 drills que puntúan 1 de 1 */
  ok('un drill que puntúa 1 de 1 NO lo gana',
     !con([{ created_at: haceDias(1), drill_id: 'd1', puntaje: 1, puntaje_max: 1 }],
          'puntaje_perfecto'));

  const v = (n) => Array.from({ length: n }, (_, i) => ({
    created_at: haceDias(i + 1), drill_id: 'd1', variante: 'v' + i }));
  ok('las 4 variantes de un drill ganan Drill dominado', con(v(4), 'drill_dominado'));
  ok('3 variantes no', !con(v(3), 'drill_dominado'));

  const areas = (n, dia) => Array.from({ length: n }, (_, i) => ({
    created_at: haceDias(dia), drill_id: 'd' + i, categoria: 'c' + i }));
  ok('las 6 áreas en un mes ganan Mapa completo', con(areas(6, 2), 'mapa_completo'));
  ok('5 áreas no', !con(areas(5, 2), 'mapa_completo'));
  ok('6 áreas repartidas en dos meses no',
     !con(areas(3, 2).concat(areas(3, 200).map((x, i) => ({ ...x, categoria: 'z' + i }))),
          'mapa_completo'));
}

console.log('\n── 9 · ninguno se pierde, y se celebra una vez ──');
{
  const ganados = {
    analista_1:  { badge_id: 'analista_1',  earned_at: haceDias(30), seen_at: haceDias(30) },
    madrugador:  { badge_id: 'madrugador',  earned_at: haceDias(1),  seen_at: null },
    analista_2:  { badge_id: 'analista_2',  earned_at: haceDias(1),  seen_at: null }
  };
  const datos = {
    sesiones: [ses({ inicio: aLaHora(1, 6) })], ssc: [], drills: [],
    analisis: Array.from({ length: 27 }, (_, i) => ({ id: 'a'+i, created_at: haceDias(i), video_hash: 'h'+i }))
  };
  const l = ev(datos, ganados);
  const cel = L._paraCelebrar(l);
  ok('solo se celebra lo no visto', cel.length === 2, String(cel.length));
  ok('un secreto se nombra antes que un escalonado', cel[0].secreto === true,
     cel.map(b => b.nombre).join(' · '));
  ok('lo ya visto no se vuelve a celebrar', !cel.some(b => b.id === 'analista_1'));

  /* bajar el conteo no borra la fecha */
  const bajo = ev(vacio, ganados);
  ok('la fecha sobrevive aunque el conteo baje',
     bajo.find(b => b.id === 'analista_1').fecha === ganados.analista_1.earned_at);
  ok('y un secreto ganado se sigue viendo',
     bajo.find(b => b.id === 'madrugador').fecha === ganados.madrugador.earned_at);
}

console.log('\n── 10 · un secreto ganado ya cuenta en el total ──');
{
  const l = ev({ sesiones: [ses({ inicio: aLaHora(2, 6) })], ssc: [], analisis: [], drills: [] },
               { madrugador: { badge_id: 'madrugador', earned_at: haceDias(1), seen_at: haceDias(1) } });
  const r = L._resumen(l);
  ok('el total sube de 49 a 50 al ganar un secreto', r.total === 50, String(r.total));
  ok('y quedan 9 ocultos', r.secretos_ocultos === 9, String(r.secretos_ocultos));
}

console.log('\n── 11 · la semana es la misma en los tres módulos ──');
{
  const D = cargar('mgl-dash-datos.js').MGL_DASH;
  const P = cargar('mgl-perfil-datos.js').MGL_PERFIL;
  let iguales = true, ej = '';
  for (let i = 0; i < 400; i++) {
    const f = haceDias(i);
    if (L._claveSemana(f) !== D._lunesDe(f) || L._claveSemana(f) !== P._lunesDe(f)) {
      iguales = false;
      ej = f + ': logros ' + L._claveSemana(f) + ' · dash ' + D._lunesDe(f) + ' · perfil ' + P._lunesDe(f);
      break;
    }
  }
  ok('logros, dashboard y perfil coinciden en 400 días', iguales, ej);
  ok('la clave es un lunes de verdad',
     L._claveSemana('2026-12-02') === '2026-11-30', L._claveSemana('2026-12-02'));
}

console.log('\n════════════════════════════════════════');
console.log(ok_ + ' pasaron · ' + mal + ' fallaron');
process.exit(mal ? 1 : 0);
