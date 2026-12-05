/* mgl-labtest.js · v1.0 · 2026-12-05
   ─────────────────────────────────────────────────────────────────────────
   Guardar un Lab Test. La lectura vive en mgl-metrica.js; acá sólo se
   escribe.

   El test, como quedó definido en el chat:
     · 8 distancias — 50 65 80 100 125 150 175 y Drive
     · 3 bolas cada una por 2 circuitos = 48 bolas
     · Zona A = 3 puntos, Zona B = 1, fuera = 0. Máximo 144
     · Zona A ≈ 9% de la distancia en pasos, Zona B el doble
     · Se completa o no cuenta
   ───────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var VERSION = '1.0';
  var ULTIMO_ERROR = null;

  var SB_URL  = 'https://yulpqupmftdjbepqiscs.supabase.co';
  var SB_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl1bHBxdXBtZnRkamJlcHFpc2NzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQxNDA0NjYsImV4cCI6MjA4OTcxNjQ2Nn0.e-8SEni5uxUoigXCkVM2VYm7UrHYxxVl7hPsUrZvYao';

  var PUNTOS_A = 3, PUNTOS_B = 1;
  var BOLAS_POR_CIRCUITO = 3;

  function cliente() {
    try {
      if (!window.supabase || !window.supabase.createClient) return null;
      return window.supabase.createClient(SB_URL, SB_ANON);
    } catch (e) { return null; }
  }

  /* Las 8 distancias salen de mgl-metrica.js, que es donde se leen. Tenerlas
     en un solo lugar es lo único que garantiza que el test que guardas y el
     que miras después sean el mismo test. */
  function distancias() {
    var M = window.MGL_METRICA;
    return (M && M.LAB_DISTANCIAS) || [];
  }

  function bolasPorBloque(circuitos) {
    return BOLAS_POR_CIRCUITO * (circuitos || 2);
  }

  function maximoDe(circuitos) {
    return distancias().length * bolasPorBloque(circuitos) * PUNTOS_A;
  }

  /* Los puntos de un bloque. `a` y `b` son cuántas bolas cayeron en cada
     zona; las que no están en ninguna valen 0 y no hace falta contarlas. */
  function puntosDeBloque(a, b) {
    return (Number(a) || 0) * PUNTOS_A + (Number(b) || 0) * PUNTOS_B;
  }

  function totalDe(bloques) {
    var t = 0;
    (bloques || []).forEach(function (x) { t += puntosDeBloque(x.a, x.b); });
    return t;
  }

  /* Un bloque no puede tener más bolas en zona que bolas tiradas. Es la
     única validación que importa: lo demás son ceros legítimos. */
  function revisar(bloques, circuitos) {
    var tope = bolasPorBloque(circuitos);
    var malos = [];
    (bloques || []).forEach(function (x) {
      if ((Number(x.a) || 0) + (Number(x.b) || 0) > tope) malos.push(x.d);
    });
    return malos;
  }

  async function guardar(datos) {
    ULTIMO_ERROR = null;
    var c = cliente();
    if (!c) { ULTIMO_ERROR = 'No se pudo conectar.'; return null; }

    var circuitos = datos.circuitos || 2;
    var malos = revisar(datos.bloques, circuitos);
    if (malos.length) {
      ULTIMO_ERROR = 'En ' + malos.join(', ') + ' hay más bolas en zona que bolas tiradas.';
      return null;
    }

    try {
      var ses = await c.auth.getSession();
      var u = ses && ses.data && ses.data.session && ses.data.session.user;
      if (!u) { ULTIMO_ERROR = 'Sin sesión.'; return null; }

      /* Los bloques se guardan con su zona, no sólo con el puntaje. Si mañana
         se corrigen las zonas en terreno, los tests viejos tienen que seguir
         diciendo con qué zona se jugaron: si no, dejarían de ser comparables
         sin que nadie se entere. */
      var zonas = {};
      distancias().forEach(function (d) { zonas[d.d] = d; });

      var bloques = (datos.bloques || []).map(function (x) {
        var z = zonas[x.d] || {};
        return { d: x.d, zona_a: z.zona_a || null, zona_b: z.zona_b || null,
                 a: Number(x.a) || 0, b: Number(x.b) || 0,
                 puntos: puntosDeBloque(x.a, x.b) };
      });

      var fila = {
        user_id: u.id,
        fecha: datos.fecha || new Date().toISOString(),
        circuitos: circuitos,
        total: totalDe(datos.bloques),
        maximo: maximoDe(circuitos),
        bloques: bloques,
        lugar: datos.lugar || null,
        temperatura: datos.temperatura == null ? null : Number(datos.temperatura),
        viento_dir: datos.viento_dir || null,
        viento_kmh: datos.viento_kmh == null ? null : Number(datos.viento_kmh),
        unidad: datos.unidad || 'yardas',
        notas: datos.notas || null
      };

      var r = await c.from('lab_tests').insert(fila).select().limit(1);
      if (r.error) throw r.error;
      return (r.data && r.data[0]) || fila;
    } catch (e) {
      ULTIMO_ERROR = e.message || String(e);
      return null;
    }
  }

  window.MGL_LABTEST = {
    VERSION: VERSION,
    PUNTOS_A: PUNTOS_A,
    PUNTOS_B: PUNTOS_B,
    distancias: distancias,
    bolasPorBloque: bolasPorBloque,
    maximoDe: maximoDe,
    puntosDeBloque: puntosDeBloque,
    totalDe: totalDe,
    revisar: revisar,
    guardar: guardar,
    error: function () { return ULTIMO_ERROR; }
  };
})();
