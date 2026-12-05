/* Prueba la capa de datos del dashboard sin base de datos. */
const fs = require('fs');
const vm = require('vm');

const sandbox = { console: { log(){}, warn(){}, error(){} }, window: {}, navigator: { userAgent: 'node' } };
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync('./js/taxonomy.js', 'utf8'), sandbox);
vm.runInContext(fs.readFileSync('./js/mgl-swing-motor.js', 'utf8'), sandbox);
vm.runInContext(fs.readFileSync('./js/mgl-dash-datos.js', 'utf8'), sandbox);
/* mgl-metrica.js lee el promedio de la SSC desde MGL_DASH, así que va
   después y en el mismo sandbox. */
vm.runInContext(fs.readFileSync('./js/mgl-metrica.js', 'utf8'), sandbox);
/* mgl-labtest.js lee las distancias desde MGL_METRICA, así que va después. */
vm.runInContext(fs.readFileSync('./js/mgl-labtest.js', 'utf8'), sandbox);

const D = sandbox.window.MGL_DASH;
const U = sandbox.window.MGL_MOTOR.umbrales;
const MET = sandbox.window.MGL_METRICA;
const LAB = sandbox.window.MGL_LABTEST;

let pasaron = 0, fallaron = 0;
function ok(n, c, d) { if (c) { pasaron++; console.log('  ✅ ' + n); } else { fallaron++; console.log('  ❌ ' + n + (d ? '  → ' + d : '')); } }

const DIA = 86400000;
function haceDias(n) { return new Date(Date.now() - n * DIA).toISOString(); }
function sesion(dias) { return { estado: 'terminada', fin: haceDias(dias), creado: haceDias(dias) }; }
function reg(area, valor, dias) { return { area, valor, fecha: haceDias(dias), contexto: 'entrenamiento' }; }
function met(id, nivel, valor, lado) { return { id, nivel, valor, lado: lado || null }; }
function an(dias, metricas, fallas) {
  return { id: 'a' + dias, created_at: haceDias(dias), metricas,
           swing_findings: (fallas || []).map((f, i) => ({ falla: f, severidad: 'media', titulo: f, orden: i })) };
}

console.log('\n── 1 · la racha de semanas ──');
{
  ok('sin sesiones, racha 0', D._rachaSemanas([]) === 0);
  ok('una sesión esta semana, racha 1', D._rachaSemanas([sesion(1)]) === 1,
     String(D._rachaSemanas([sesion(1)])));
  /* tres semanas seguidas: hoy, hace 8 y hace 15 días */
  const tres = D._rachaSemanas([sesion(1), sesion(8), sesion(15)]);
  ok('tres semanas seguidas dan 3 o más', tres >= 3, String(tres));
  /* un hueco de dos semanas corta la racha */
  const corte = D._rachaSemanas([sesion(1), sesion(22)]);
  ok('un hueco corta la racha', corte === 1, String(corte));
  /* esta semana sin sesión no rompe lo anterior */
  const sinHoy = D._rachaSemanas([sesion(9), sesion(16)]);
  ok('la semana en curso vacía no castiga', sinHoy >= 2, String(sinHoy));
  ok('dos sesiones la misma semana cuentan como una', D._rachaSemanas([sesion(1), sesion(2)]) === 1);
}

/* 2026-12-04 · Acá se probaba el promedio PONDERADO de 6 semanas. Se fue:
   había tres promedios distintos del mismo dato en pantalla y no coincidían.
   Ahora es el promedio simple de los últimos 30 días, la misma ventana que
   abre por defecto la pantalla del área, para que tocar el número de Hoy
   lleve a una pantalla que dice ese mismo número. */
console.log('\n── 2 · la SSC, promedio simple de 30 días ──');
{
  ok('sin registros devuelve null', D._sscDeArea([], 'driving') === null);

  const r = D._sscDeArea([reg('driving', 9, 0), reg('driving', 5, 20)], 'driving');
  ok('promedia sin ponderar: 9 y 5 dan 7', r.valor === 7, JSON.stringify(r));

  /* fuera de los 30 días no entra */
  const fuera = D._sscDeArea([reg('driving', 9, 0), reg('driving', 1, 40)], 'driving');
  ok('lo de hace 40 días queda fuera', fuera.registros === 1, JSON.stringify(fuera));
  ok('y por eso no arrastra el promedio', fuera.valor === 9, String(fuera.valor));

  /* un registro de hace 10 días vale igual que uno de hoy */
  const igual = D._sscDeArea([reg('putt', 10, 0), reg('putt', 0, 10)], 'putt');
  ok('un registro de hace 10 días vale lo mismo que uno de hoy',
     igual.valor === 5, String(igual.valor));

  ok('no mezcla áreas', D._sscDeArea([reg('putt', 9, 0)], 'driving') === null);
}

console.log('\n── 3 · la SSC armada para la pantalla ──');
{
  const vacia = D._construirSSC([]);
  ok('sin datos: hay_datos false', vacia.hay_datos === false);
  ok('las 4 áreas existen igual', Object.keys(vacia.areas).length === 4);
  ok('cada una con valor null', vacia.areas.driving.valor === null);
  ok('sin flecha cuando no hay con qué comparar', vacia.areas.driving.tendencia === null);
  ok('el umbral es 7', vacia.umbral === 7);

  const llena = D._construirSSC([reg('driving', 8, 1), reg('driving', 8, 3), reg('corto', 5, 2)]);
  ok('con datos: hay_datos true', llena.hay_datos === true);
  ok('driving sobre el umbral', llena.areas.driving.estado === 'sobre_umbral',
     JSON.stringify(llena.areas.driving));
  ok('corto bajo el umbral', llena.areas.corto.estado === 'bajo_umbral');
  ok('putt sigue sin datos', llena.areas.putt.estado === 'sin_datos');
}

console.log('\n── 4 · la línea del swing ──');
{
  ok('sin foco no hay línea', D._lineaDelSwing(null, []) === null);
  ok('foco sin medición no da línea',
     D._lineaDelSwing({ falla: 'x', medicion: null }, [an(1, [], [])]) === null);

  const foco = { falla: 'early_extension', tecnico: 'Early extension',
                 simple: 'Tus caderas se acercan a la pelota', medicion: 'early_extension' };
  const spec = U['early_extension'];

  /* de muy fuera de rango a casi dentro = mejoró */
  const mejor = D._lineaDelSwing(foco, [
    an(1,  [met('early_extension', 'fuera', spec.ok[1] + 1, 'alto')], []),
    an(30, [met('early_extension', 'fuera', spec.ok[1] + 8, 'alto')], [])
  ]);
  ok('detecta que mejoró', mejor && mejor.mejoro === true, JSON.stringify(mejor && mejor.mejoro));
  ok('trae el valor de antes y el de ahora',
     mejor.valor_anterior === spec.ok[1] + 8 && mejor.valor_actual === spec.ok[1] + 1);

  /* al revés = empeoró */
  const peor = D._lineaDelSwing(foco, [
    an(1,  [met('early_extension', 'fuera', spec.ok[1] + 8, 'alto')], []),
    an(30, [met('early_extension', 'fuera', spec.ok[1] + 1, 'alto')], [])
  ]);
  ok('detecta que empeoró', peor.mejoro === false);

  /* un solo análisis: no se puede comparar */
  const solo = D._lineaDelSwing(foco, [an(1, [met('early_extension', 'fuera', 9, 'alto')], [])]);
  ok('con un solo análisis no afirma nada', solo.mejoro === null, String(solo.mejoro));

  /* los no evaluables se saltan */
  const salta = D._lineaDelSwing(foco, [
    an(1, [met('early_extension', 'no_evaluable', null)], []),
    an(5, [met('early_extension', 'fuera', 9, 'alto')], [])
  ]);
  ok('salta el análisis no evaluable', salta.mediciones === 1, String(salta.mediciones));

  /* sin rango definido no se dibuja pista ni se afirma mejora */
  const focoSinRango = { falla: 'casting', tecnico: 'Casting', simple: '', medicion: 'radio_temprano' };
  const sr = D._lineaDelSwing(focoSinRango, [
    an(1,  [met('radio_temprano', 'sin_rango', 0.2)], []),
    an(20, [met('radio_temprano', 'sin_rango', 0.4)], [])
  ]);
  ok('sin rango: la línea existe pero sin pista', sr && sr.pista === null, JSON.stringify(sr && sr.pista));
  ok('y no afirma si mejoró', sr.mejoro === null, String(sr.mejoro));
}

console.log('\n── 5 · la escala de la pista ──');
{
  const p = D._escalaDePista({ ok: [0, 5] }, [12, 3]);
  ok('todo cae dentro de 0 a 100',
     [p.ok_desde, p.ok_hasta, p.anterior, p.actual].every(v => v >= 0 && v <= 100), JSON.stringify(p));
  ok('la zona buena empieza antes de terminar', p.ok_desde < p.ok_hasta);
  ok('el valor de antes (12) queda a la derecha del de ahora (3)', p.anterior > p.actual);
  ok('el valor dentro del rango cae dentro de la zona buena',
     p.actual >= p.ok_desde && p.actual <= p.ok_hasta, JSON.stringify(p));

  const unSolo = D._escalaDePista({ ok: [0, 5] }, [null, 9]);
  ok('con un solo valor no inventa el otro marcador', unSolo.anterior === null);
}

console.log('\n── 6 · tu primera semana ──');
{
  /* perfil_completo vive en datos.usuario, no en el nivel de arriba: estas
     pruebas lo pasaban plano y por eso no delataron que el bloque nunca se
     completaba. */
  const cero = D._primeraSemana({ usuario: { perfil_completo: false }, n_analisis: 0, foco: null, n_sesiones: 0, n_ssc: 0 });
  ok('día 1: 0 de 5', cero.hechos === 0 && cero.total === 5);
  ok('cinco pasos, en orden', cero.pasos.length === 5 && /perfil/i.test(cero.pasos[0].t));

  const medio = D._primeraSemana({ usuario: { perfil_completo: true }, n_analisis: 1, foco: { falla: 'x' }, n_sesiones: 0, n_ssc: 0 });
  ok('con perfil, swing y foco: 3 de 5', medio.hechos === 3, String(medio.hechos));

  const todo = D._primeraSemana({ usuario: { perfil_completo: true }, n_analisis: 2, foco: { falla: 'x' }, n_sesiones: 1, n_ssc: 3 });
  ok('completada: el bloque desaparece', todo === null);
}

console.log('\n── 7 · la pila de tarjetas ──');
{
  const sinNada = D._construirTarjetas({ foco: null, linea: null, sesiones_desde_analisis: 0, sesiones_para_chequeo: 6 });
  ok('sin datos no hay tarjetas', sinNada.length === 0);

  /* dorada: la medición mejoró */
  const dorada = D._construirTarjetas({
    foco: { falla: 'early_extension' },
    linea: { mejoro: true, mediciones: 3, falla: 'early_extension', tecnico: 'Early extension',
             simple: 'Tus caderas', fecha_actual: haceDias(1), fecha_anterior: haceDias(20) },
    sesiones_desde_analisis: 0, sesiones_para_chequeo: 6
  });
  ok('aparece la informativa dorada', dorada.length === 1 && dorada[0].color === 'dorado');
  ok('es informativa, no accionable', dorada[0].tipo === 'informativa');
  ok('trae una acción para ver la comparación', dorada[0].acciones.length === 1);

  /* teal: el chequeo dispara por sesiones */
  const base = { foco: { falla: 'early_extension' }, linea: null, sesiones_para_chequeo: 6,
                 fecha_ultimo_analisis: haceDias(30) };
  ok('con 5 sesiones todavía no dispara',
     D._construirTarjetas(Object.assign({}, base, { sesiones_desde_analisis: 5 })).length === 0);
  const teal = D._construirTarjetas(Object.assign({}, base, { sesiones_desde_analisis: 6 }));
  ok('con 6 sesiones aparece el chequeo', teal.length === 1 && teal[0].color === 'teal');
  ok('el texto habla de sesiones, no de semanas',
     /sesiones/.test(teal[0].titulo) && !/semanas/.test(teal[0].titulo), teal[0].titulo);
  ok('ofrece grabar swing y otro drill', teal[0].acciones.length === 2);

  /* las dos juntas: la dorada va primero y solo hay una accionable */
  const dos = D._construirTarjetas({
    foco: { falla: 'early_extension' },
    linea: { mejoro: true, mediciones: 3, falla: 'early_extension', tecnico: 'Early extension',
             simple: 'x', fecha_actual: haceDias(1), fecha_anterior: haceDias(20) },
    sesiones_desde_analisis: 9, sesiones_para_chequeo: 6, fecha_ultimo_analisis: haceDias(30)
  });
  ok('las dos entran a la pila', dos.length === 2, String(dos.length));
  ok('la accionable va primero, como en el mockup (3→2→1)',
     dos[0].tipo === 'accionable' && dos[1].tipo === 'informativa',
     dos.map(t => t.tipo).join(' → '));
  ok('una sola accionable viva',
     dos.filter(t => t.tipo === 'accionable').length === 1);
  ok('cada tarjeta trae una clave estable para recordar que se cerró',
     dos.every(t => typeof t.clave === 'string' && t.clave.length > 5));
}

console.log('\n── 8 · el texto de "hace cuánto" ──');
{
  ok('hoy', D._haceCuanto(haceDias(0)) === 'hoy', D._haceCuanto(haceDias(0)));
  ok('ayer', D._haceCuanto(haceDias(1)) === 'ayer');
  ok('hace 4 días', D._haceCuanto(haceDias(4)) === 'hace 4 días');
  ok('hace 1 semana', D._haceCuanto(haceDias(8)) === 'hace 1 semana');
  ok('hace 3 semanas', D._haceCuanto(haceDias(22)) === 'hace 3 semanas');
  ok('sin fecha devuelve null', D._haceCuanto(null) === null);
}

console.log('\n── 9 · estados de madurez ──');
{
  /* Por ÁREA, no por bloque: cada una acumula a su ritmo */
  const mix = D._construirSSC([
    reg('driving', 8, 1), reg('driving', 7, 3), reg('driving', 8, 5),
    reg('putt', 6, 2)
  ]);
  ok('driving con 3 registros queda firme', mix.areas.driving.firme === true);
  ok('putt con 1 queda en pausa', mix.areas.putt.firme === false);
  ok('y dice cuántos le faltan', mix.areas.putt.faltan === 2, String(mix.areas.putt.faltan));
  ok('putt muestra su número igual, no lo esconde', mix.areas.putt.valor === 6,
     String(mix.areas.putt.valor));
  ok('la lista de áreas en pausa trae solo putt',
     mix.en_pausa.join(',') === 'putt', mix.en_pausa.join(','));
  ok('no están todas firmes', mix.todas_firmes === false);
  ok('el bloque publica el mínimo', mix.minimo === 3);

  const todas = D._construirSSC(['driving','approach','corto','putt']
    .flatMap(a => [reg(a, 7, 1), reg(a, 7, 3), reg(a, 7, 5)]));
  ok('con 3 en cada área, ninguna en pausa', todas.en_pausa.length === 0);
  ok('y todas_firmes queda en true', todas.todas_firmes === true);

  const vacia2 = D._construirSSC([]);
  ok('sin datos no hay nada en pausa (no hay número que pausar)',
     vacia2.en_pausa.length === 0 && vacia2.todas_firmes === false);

  /* La línea del swing */
  const foco = { falla: 'early_extension', tecnico: 'Early extension',
                 simple: 'x', medicion: 'early_extension' };
  const spec = U['early_extension'];
  const dos = D._lineaDelSwing(foco, [
    an(1,  [met('early_extension', 'fuera', spec.ok[1] + 1, 'alto')], []),
    an(20, [met('early_extension', 'fuera', spec.ok[1] + 8, 'alto')], [])
  ]);
  ok('con 2 mediciones la línea NO está firme', dos.firme === false);
  ok('pero el cambio igual se calcula', dos.mejoro === true);
  ok('y dice cuántas faltan', dos.faltan === 1, String(dos.faltan));

  const tres = D._lineaDelSwing(foco, [
    an(1,  [met('early_extension', 'fuera', spec.ok[1] + 1, 'alto')], []),
    an(10, [met('early_extension', 'fuera', spec.ok[1] + 4, 'alto')], []),
    an(20, [met('early_extension', 'fuera', spec.ok[1] + 8, 'alto')], [])
  ]);
  ok('con 3 mediciones queda firme', tres.firme === true);
  ok('y no falta ninguna', tres.faltan === 0);
}

/* ── la forma del dato, atada a la realidad ──
   Si alguien mueve perfil_completo de sitio, esto falla acá en vez de fallar
   en silencio en la pantalla, que es lo que pasó. */
{
  console.log('\n── primeraSemana lee el dato donde de verdad vive ──');
  const plano = D._primeraSemana({ perfil_completo: true, n_analisis: 2, foco: { falla: 'x' }, n_sesiones: 1, n_ssc: 3 });
  ok('con el dato plano NO se completa: ese nivel no existe en cargar()',
     plano !== null && plano.hechos === 4, plano ? String(plano.hechos) : 'null');
  const anidado = D._primeraSemana({ usuario: { perfil_completo: true }, n_analisis: 2, foco: { falla: 'x' }, n_sesiones: 1, n_ssc: 3 });
  ok('con el dato en usuario sí se completa y desaparece', anidado === null);

  const fuente = require('fs').readFileSync(require('path').join(__dirname,'..','js','mgl-dash-datos.js'),'utf8');
  ok('y cargar() lo sigue poniendo en usuario',
     /usuario:\s*\{[^}]*perfil_completo/.test(fuente.replace(/\n/g,' ')));
}

/* 2026-12-04 · La flecha compara REGISTROS, no días. El caso que lo motivó:
   18 registros en cuatro días y ninguna flecha, porque hace 30 días no había
   nada contra qué comparar. Nada de fechas fijas: todo relativo a hoy. */
{
  console.log('\n── la flecha, con historial corto ──');

  const reg = (area, valor, diasAtras) => ({
    area, valor,
    fecha: new Date(Date.now() - diasAtras * 86400000).toISOString()
  });

  /* Seis registros de driving en cuatro días, subiendo. */
  const corto = [
    reg('driving', 5, 4), reg('driving', 5, 4), reg('driving', 6, 3),
    reg('driving', 7, 2), reg('driving', 8, 1), reg('driving', 8, 0)
  ];
  const s1 = D._construirSSC(corto);
  ok('con 6 registros en 4 días ya hay flecha',
     s1.areas.driving.tendencia === 'sube', String(s1.areas.driving.tendencia));
  /* 2026-12-04 (tarde) · La flecha compara los últimos 3 contra el PROMEDIO
     DEL MES, que es el número grande de al lado. Así se puede verificar de un
     vistazo: número + flecha = tus últimos 3. Antes comparaba contra los 3
     previos, que es un cuarto número que el jugador no ve en ninguna parte. */
  ok('compara contra el promedio del mes, que es el número grande',
     s1.areas.driving.anterior === s1.areas.driving.valor,
     s1.areas.driving.anterior + ' vs ' + s1.areas.driving.valor);
  ok('y la flecha se verifica sumando',
     Math.abs((s1.areas.driving.valor + s1.areas.driving.delta) -
              s1.areas.driving.ultimos) < 0.06,
     s1.areas.driving.valor + ' + ' + s1.areas.driving.delta +
     ' = ' + s1.areas.driving.ultimos);

  /* Con cinco no alcanza: hacen falta 3 a cada lado. */
  const s2 = D._construirSSC(corto.slice(0, 5));
  ok('con 5 todavía no hay flecha', s2.areas.driving.tendencia === null,
     String(s2.areas.driving.tendencia));
  ok('y no dice que esté plano: dice nada', s2.areas.driving.delta === null);

  /* Bajar también se ve. */
  const baja = [
    reg('putt', 9, 5), reg('putt', 9, 4), reg('putt', 8, 3),
    reg('putt', 6, 2), reg('putt', 5, 1), reg('putt', 5, 0)
  ];
  ok('si baja, la flecha baja',
     D._construirSSC(baja).areas.putt.tendencia === 'baja');

  /* Cada área a su ritmo: el putt con pocos no apaga al driving. */
  const mixto = corto.concat([reg('putt', 7, 1)]);
  const s3 = D._construirSSC(mixto);
  ok('un área sin flecha no le quita la flecha a otra',
     s3.areas.driving.tendencia === 'sube' && s3.areas.putt.tendencia === null);

  /* El número grande no cambia: sigue siendo el ponderado de siempre. */
  ok('el número grande sigue siendo el promedio ponderado',
     s1.areas.driving.valor === D._sscDeArea(corto, 'driving', Date.now()).valor);

  ok('los últimos son los 3 más recientes del área',
     D._ultimosDeArea(corto, 'driving') === 7.7,
     String(D._ultimosDeArea(corto, 'driving')));
}

/* 2026-12-04 · El gráfico de la pantalla de métrica.
   Un punto por registro: cada SSC que el jugador anotó al terminar una
   sesión. Nada de promedio móvil muestreado, que aplanaba la línea y
   contradecía a la flecha. Nada de fechas fijas. */
{
  console.log('\n── el gráfico de la métrica ──');
  const M = MET;

  /* Los minutos se RESTAN, no se suman: sumarlos ponía los registros de hoy
     unos minutos en el futuro y crudos() los dejaba fuera, con razón. */
  const reg = (v, diasAtras, min) => ({ area: 'corto', valor: v,
    fecha: new Date(Date.now() - diasAtras * 86400000 - (min || 0) * 60000).toISOString() });

  /* como los datos reales: todo en cuatro días, bajando de 9 a 5 */
  const ssc = [];
  [9,9,8,8,9].forEach((v,i) => ssc.push(reg(v, 3, i*10)));
  [8,7,7,6,6].forEach((v,i) => ssc.push(reg(v, 2, i*10)));
  [6,5,5,6,5].forEach((v,i) => ssc.push(reg(v, 1, i*10)));
  [5,5,6].forEach((v,i) => ssc.push(reg(v, 0, i*10)));

  const d = { ssc, sesiones: [] };
  const m = M.metricaPorId('ssc_corto');
  const pts = M.serie(d, m, 'mes');

  ok('hay un punto por DÍA, no por registro', pts.length === 4, String(pts.length));
  ok('en orden de fecha', pts[0].fecha <= pts[pts.length-1].fecha);
  ok('y cada punto dice cuántos registros juntó', pts[0].cuantos === 5,
     String(pts[0].cuantos));
  ok('el valor del día es el promedio de sus registros',
     pts[0].valor === 8.6, String(pts[0].valor));
  ok('la línea muestra la caída de verdad',
     pts[0].valor > pts[pts.length-1].valor,
     pts[0].valor + ' → ' + pts[pts.length-1].valor);
  ok('la banda gris se puede calcular', M.banda(d, m, 'mes') !== null);

  /* los tres períodos, y sólo esos tres */
  ok('los períodos son semana, mes y año',
     M.PERIODOS.map(p => p.id).join(',') === 'semana,mes,ano',
     M.PERIODOS.map(p => p.id).join(','));

  /* la semana trae menos que el mes, porque filtra de verdad */
  const viejo = ssc.concat([reg(7, 20), reg(7, 25)]);
  const dv = { ssc: viejo, sesiones: [] };
  ok('la semana deja fuera lo de hace 20 días',
     M.serie(dv, m, 'semana').length === 4, String(M.serie(dv, m, 'semana').length));
  ok('el mes sí los incluye',
     M.serie(dv, m, 'mes').length === 6, String(M.serie(dv, m, 'mes').length));

  /* sin registros, nada: ni línea ni mensaje engañoso */
  ok('sin registros la serie viene vacía',
     M.serie({ ssc: [], sesiones: [] }, m, 'mes').length === 0);
}

/* 2026-12-04 · Hoy y la pantalla del área tienen que decir LO MISMO.
   El jugador abre una desde la otra: si no coinciden, no hay forma de saber
   cuál creer. Esta prueba existe porque llegaron a mostrar tres promedios
   distintos del mismo dato — 7.3, 8.0 y 7.8 — y una flecha hacia arriba al
   lado de un número menor que el que tenía al lado. */
{
  console.log('\n── Hoy y la pantalla del área dicen lo mismo ──');

  const r2 = (v, dias, min) => ({ area: 'approach', valor: v,
    fecha: new Date(Date.now() - dias * 86400000 - (min || 0) * 60000).toISOString() });

  /* como los datos reales: últimos 3 = 9,8,8 y previos 3 = 6,8,10 */
  const vals = [6,6,10,6,8, 8,8,9,7,7, 8,6,6,7,7, 8,6,8];
  const ssc = vals.map((v, i) => r2(v, 3 - Math.floor(i / 5), (18 - i) * 10));

  const hoy = D._construirSSC(ssc).areas.approach;
  const area = MET.resumen({ ssc, sesiones: [] },
                           MET.metricaPorId('ssc_approach'), 'mes');

  ok('el número grande es el mismo en las dos', hoy.valor === area.valor,
     hoy.valor + ' vs ' + area.valor);
  ok('y la diferencia también', hoy.delta === area.delta,
     hoy.delta + ' vs ' + area.delta);
  ok('la flecha apunta hacia donde dice la diferencia',
     (hoy.tendencia === 'sube') === (hoy.delta > 0),
     hoy.tendencia + ' con delta ' + hoy.delta);

  /* Y lo que se muestra al lado de la flecha es la DIFERENCIA, no el valor
     anterior: "7.3 ▲ 8.0" se leía como que había bajado de 8 a 7.3. */
  ok('la diferencia es chica comparada con el valor', Math.abs(hoy.delta) < hoy.valor,
     String(hoy.delta));
  ok('el valor anterior sigue disponible, pero no es lo que se pinta',
     hoy.anterior != null && hoy.anterior !== hoy.delta);

  /* El promedio del período es del PERÍODO, no de media hoja. */
  const todos = vals.reduce((a, b) => a + b, 0) / vals.length;
  ok('el promedio del período es el de todos sus registros',
     Math.abs(area.valor - todos) < 0.06, area.valor + ' vs ' + todos.toFixed(2));
}

/* 2026-12-04 · El Lab Test. Lo acordado en el chat: 8 distancias, 3 bolas
   cada una, 2 circuitos, 48 bolas, zona A 3 puntos y zona B 1, máximo 144. */
{
  console.log('\n── el Lab Test ──');
  const M = MET;

  const DIST = M.LAB_DISTANCIAS;
  ok('son 8 distancias', DIST.length === 8, String(DIST.length));
  ok('y son las acordadas',
     DIST.map(d => d.d).join(' ') === '50 65 80 100 125 150 175 Drive',
     DIST.map(d => d.d).join(' '));
  ok('la zona B es el doble de la A en todas',
     DIST.every(d => d.zona_b === d.zona_a * 2));
  ok('la zona A ronda el 9% de la distancia',
     DIST.slice(0, 7).every(d => Math.abs(d.zona_a / Number(d.d) - 0.09) < 0.015));
  ok('el Drive mide sólo lateral', DIST[7].solo_lateral === true);

  /* las bandas de hándicap */
  ok('scratch es hcp menor o igual a 2', M.bandaDe(2).id === 'scratch');
  ok('un 14 cae en la banda 10-18', M.bandaDe(14).id === 'medio');
  ok('sin hándicap no hay banda', M.bandaDe(null) === null);

  /* Los bloques suman el total, como en un test de verdad: 8 bloques que
     reparten los puntos. Si no sumaran, la prueba de que las barras cuadran
     con el número no probaría nada. */
  const test = (total, dias) => {
    const base = Math.floor(total / 8), resto = total - base * 8;
    return {
      fecha: new Date(Date.now() - dias * 86400000).toISOString(),
      total, maximo: 144, circuitos: 2,
      bloques: DIST.map((d, i) => ({ d: d.d, zona_a: d.zona_a, zona_b: d.zona_b,
                                     puntos: base + (i < resto ? 1 : 0) }))
    };
  };
  const datos = { ssc: [], sesiones: [],
                  labtests: [test(81, 60), test(94, 40), test(87, 10)], handicap: 14 };
  const m = M.metricaPorId('labtest');

  /* 2026-12-05 · El Lab Test se mira como la SSC: el número grande es el
     PROMEDIO del conjunto, y la variación es tu último contra ese promedio.
     Antes el número era el último test y las barras promediaban: al sumar las
     barras no daba el número de arriba. */
  const r = M.resumen(datos, m, 'u3');
  ok('el número es el PROMEDIO del conjunto',
     Math.abs(r.valor - (81 + 94 + 87) / 3) < 0.06, String(r.valor));
  ok('guarda tu último aparte', r.ultimo === 87, String(r.ultimo));
  ok('la variación es tu último contra el promedio',
     Math.abs(r.delta - (87 - r.valor)) < 0.06, String(r.delta));
  /* 81, 94 y 87: el último (87) queda bajo el promedio (87.3), así que la
     flecha baja. Parece raro con un 87 al lado de un 81, y es justo lo que
     la flecha tiene que decir: vienes por debajo de tu propio nivel. */
  ok('estar bajo el promedio no es mejorar', r.mejora === false);

  /* y al revés: un último claramente alto sí sube */
  const subiendo = { ssc: [], sesiones: [],
    labtests: [test(70, 60), test(75, 40), test(100, 10)] };
  const rs = M.resumen(subiendo, m, 'u3');
  ok('un último sobre el promedio sí sube', rs.mejora === true);
  ok('y la diferencia es la que se ve', rs.delta > 0 && rs.ultimo === 100);
  ok('se marca como promedio de tests', r.es_promedio_tests === true);

  /* el personal best sale de TODOS los tests, no sólo del conjunto */
  ok('el personal best es el mejor de todos', r.mejor === 94, String(r.mejor));
  ok('y sabe de cuándo fue', !!r.mejor_fecha);

  /* los períodos del Lab Test cuentan tests, no días */
  ok('el filtro del Lab Test cuenta tests',
     M.periodosDe(m).map(x => x.nombre).join(',') === 'Últimos 3,Últimos 6,Todos',
     M.periodosDe(m).map(x => x.nombre).join(','));
  ok('y la SSC sigue contando días',
     M.periodosDe(M.metricaPorId('ssc_corto')).map(x => x.nombre).join(',')
       === 'Semana,Mes,Año');

  /* "últimos 3" con cuatro tests deja fuera el más viejo */
  const cuatro = { ssc: [], sesiones: [], labtests: datos.labtests.concat([test(70, 90)]) };
  ok('"últimos 3" toma sólo tres', M.resumen(cuatro, m, 'u3').n === 3);
  ok('y "todos" los toma todos', M.resumen(cuatro, m, 'todos').n === 4);

  ok('un punto por test', M.serie(datos, m, 'u3').length === 3);
  ok('cada punto trae sus tests, para el desglose',
     (M.serie(datos, m, 'u3')[0].tests || []).length === 1);

  /* las barras promedian el mismo conjunto que el número */
  const bl = M.bloquesPromedio(r.tests);
  ok('las barras son 8, una por distancia', bl.length === 8);
  const suma = bl.reduce((a, x) => a + x.puntos, 0);
  ok('y suman lo mismo que el número de arriba', Math.abs(suma - r.valor) < 0.5,
     suma.toFixed(1) + ' vs ' + r.valor);

  /* dos tests el mismo día son UN punto, con su promedio */
  {
    const hoy = new Date();
    const dosHoy = { ssc: [], sesiones: [], labtests: [
      Object.assign(test(60, 0), { fecha: new Date(hoy.getTime() - 7200000).toISOString() }),
      Object.assign(test(90, 0), { fecha: new Date(hoy.getTime() - 3600000).toISOString() })
    ] };
    const pts = M.serie(dosHoy, m, 'todos');
    ok('dos tests el mismo día son un solo punto', pts.length === 1, String(pts.length));
    ok('y el punto es el promedio de los dos', pts[0].valor === 75, String(pts[0].valor));
    ok('el punto guarda los dos, para poder abrirlos', pts[0].tests.length === 2);
  }

  /* el mini lab test es un circuito y no entra en la misma línea */
  const mini = { fecha: new Date().toISOString(), total: 40, maximo: 72,
                 circuitos: 1, bloques: [] };
  const conMini = { ssc: [], sesiones: [], labtests: datos.labtests.concat([mini]) };
  ok('el mini lab test no se mezcla con el completo',
     M.serie(conMini, m, 'ano').length === 3,
     String(M.serie(conMini, m, 'ano').length));
}

/* 2026-12-05 · El puntaje del Lab Test. */
{
  console.log('\n── el puntaje del Lab Test ──');

  ok('zona A vale 3 y zona B vale 1', LAB.PUNTOS_A === 3 && LAB.PUNTOS_B === 1);
  ok('6 bolas por bloque en el completo', LAB.bolasPorBloque(2) === 6);
  ok('3 en el mini', LAB.bolasPorBloque(1) === 3);
  ok('el máximo del completo es 144', LAB.maximoDe(2) === 144, String(LAB.maximoDe(2)));
  ok('y el del mini es 72', LAB.maximoDe(1) === 72, String(LAB.maximoDe(1)));

  ok('3 en A y 2 en B son 11', LAB.puntosDeBloque(3, 2) === 11);
  ok('todo fuera es 0', LAB.puntosDeBloque(0, 0) === 0);
  ok('las 6 en zona A son 18, el tope del bloque', LAB.puntosDeBloque(6, 0) === 18);

  const perfecto = LAB.distancias().map(d => ({ d: d.d, a: 6, b: 0 }));
  ok('las 48 en zona A dan el máximo', LAB.totalDe(perfecto) === 144,
     String(LAB.totalDe(perfecto)));

  /* no puede haber más bolas en zona que bolas tiradas */
  ok('no avisa cuando cuadra', LAB.revisar([{ d: '50', a: 4, b: 2 }], 2).length === 0);
  ok('avisa cuando se pasa', LAB.revisar([{ d: '50', a: 5, b: 2 }], 2).join() === '50');
  ok('y en el mini el tope es la mitad',
     LAB.revisar([{ d: '50', a: 2, b: 2 }], 1).join() === '50');
}

console.log('\n════════════════════════════════════════');
console.log(pasaron + ' pasaron · ' + fallaron + ' fallaron');
process.exit(fallaron ? 1 : 0);
