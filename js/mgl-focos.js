/* ═══════════════════════════════════════════════════════════════════════════
   MyGolfLab · mgl-focos.js · v1.0
   EL FOCO · la única falla que el jugador está trabajando ahora.

   POR QUÉ EXISTE
     Hasta hoy el "foco" no era un dato: se deducía del último análisis. Eso
     significa que cambiaba solo. Grabas con otra luz, el Coach ordena las
     fallas distinto, y el jugador que venía trabajando la cadera de pronto
     tiene que trabajar la muñeca. Un foco que cambia solo no es un foco.

     Desde acá el foco se ELIGE una vez, se GUARDA, y solo cambia por dos
     motivos: porque se corrigió, o porque el jugador decidió cambiarlo.

   CÓMO SE ELIGE  (orden acordado)
     1 · Pilar. BT → GF → KS → WC. Lo de abajo sostiene lo de arriba.
     2 · Qué tan lejos del rango está la medición que la comprueba.
     3 · En cuántos de los últimos análisis apareció.
     4 · Severidad que le puso el Coach, para desempatar.

   CÓMO SE CIERRA
     La medición que comprueba la falla tiene que quedar EN RANGO en los
     3 análisis con veredicto más recientes, y en 3 días distintos.
     Los análisis donde la cámara no alcanzó a ver la medición no cuentan
     ni a favor ni en contra: se saltan.

   LO QUE ESTE MÓDULO TODAVÍA NO PUEDE HACER
     De las 18 fallas del catálogo, solo las que tienen rango definido se
     pueden cerrar solas. Las demás el motor las mide pero todavía no sabe
     qué valor es bueno, así que nunca van a dar "en rango" y el foco se
     queda abierto hasta que el jugador lo cambie. Eso se arregla cuando
     Nico (u otra fuente) defina los rangos: no hay que regrabar nada,
     porque el número ya está guardado.

   NO TOCA NADA DE LO QUE YA FUNCIONA. Lee análisis y escribe en swing_focos.
   ═══════════════════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  var VERSION  = '1.0';
  var VENTANA  = 6;   // cuántos análisis mira hacia atrás para la persistencia
  var CIERRE_N = 3;   // cuántos análisis con veredicto en rango cierran un foco

  var SB_URL  = 'https://yulpqupmftdjbepqiscs.supabase.co';
  var SB_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl1bHBxdXBtZnRkamJlcHFpc2NzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQxNDA0NjYsImV4cCI6MjA4OTcxNjQ2Nn0.e-8SEni5uxUoigXCkVM2VYm7UrHYxxVl7hPsUrZvYao';

  var SEVERIDAD = { alta: 0, media: 1, baja: 2 };

  var FOCO = null;        // copia en memoria del foco en curso
  var ULTIMO_ERROR = null;


  /* ═══ CONEXIÓN ═══
     Reutiliza el cliente que ya exista. Crear uno nuevo abre otro
     GoTrueClient sobre la misma sesión y Supabase avisa que eso puede dar
     comportamiento indefinido. */
  function cliente() {
    var cand = [window.sb, window.supabaseClient, window._sb, window.MGL_SB, window.client];
    for (var i = 0; i < cand.length; i++) {
      if (cand[i] && typeof cand[i].from === 'function' && cand[i].auth) return cand[i];
    }
    if (window.supabase && typeof window.supabase.createClient === 'function') {
      window.sb = window.supabase.createClient(SB_URL, SB_ANON);
      return window.sb;
    }
    return null;
  }

  async function usuario() {
    var c = cliente();
    if (!c) return null;
    try {
      var r = await c.auth.getSession();
      return (r.data && r.data.session) ? r.data.session.user : null;
    } catch (e) { return null; }
  }

  function T() { return window.MGL_TAX || null; }


  /* ═══ LECTURA DE MEDICIONES ═══ */

  /* metricas viene del motor como lista de objetos. Busca una por su id. */
  function medicionDe(metricas, id) {
    if (!metricas || !id) return null;
    var lista = Array.isArray(metricas) ? metricas : (metricas.metricas || []);
    for (var i = 0; i < lista.length; i++) {
      if (lista[i] && lista[i].id === id) return lista[i];
    }
    return null;
  }

  /* Qué dice un análisis sobre una falla concreta.
       veredicto · 'presente'  la medición la delata
                 · 'en_rango'  la medición dice que está bien
                 · null        no se puede opinar (sin rango, no evaluable,
                               falla sin medición, o no se midió) */
  function veredicto(metricas, falla) {
    var t = T();
    if (!t || !t.fallaInfo || !t.fallaInfo[falla]) return null;
    var med = t.fallaInfo[falla].medicion;
    if (!med) return { veredicto: null, valor: null, distancia: null, medicion: null };

    var m = medicionDe(metricas, med.id);
    if (!m) return { veredicto: null, valor: null, distancia: null, medicion: med.id };

    var v = null;
    if (m.nivel === 'ok') {
      v = 'en_rango';
    } else if (m.nivel === 'fuera') {
      /* Una misma medición puede delatar dos fallas opuestas. El lado dice
         cuál de las dos. Los análisis guardados antes del motor v1.7 no
         traen lado: ahí se acepta, y se anota que no se pudo distinguir. */
      v = (m.lado == null || m.lado === med.lado) ? 'presente' : 'en_rango';
    }
    return {
      veredicto: v,
      valor: (m.valor == null ? null : Number(m.valor)),
      distancia: (m.distancia == null ? null : Number(m.distancia)),
      medicion: med.id,
      sinLado: (m.nivel === 'fuera' && m.lado == null)
    };
  }


  /* ═══ ORDEN DE PRIORIDAD ═══
     Función pura, para poder probarla sin base de datos.
     Cada candidato: { falla, distancia, persistencia, severidad } */
  function ordenar(candidatos) {
    var t = T();
    var orden = (t && t.pilarOrden) || { BT: 1, GF: 2, KS: 3, WC: 4 };
    return candidatos.slice().sort(function (a, b) {
      var pa = orden[t ? t.fallaPilar(a.falla) : null] || 99;
      var pb = orden[t ? t.fallaPilar(b.falla) : null] || 99;
      if (pa !== pb) return pa - pb;

      /* Más lejos del rango, primero. Sin número definido va al final. */
      var da = (a.distancia == null) ? -1 : a.distancia;
      var db = (b.distancia == null) ? -1 : b.distancia;
      if (da !== db) return db - da;

      var ka = a.persistencia || 0, kb = b.persistencia || 0;
      if (ka !== kb) return kb - ka;

      var sa = SEVERIDAD[a.severidad], sb = SEVERIDAD[b.severidad];
      sa = (sa == null) ? 1 : sa; sb = (sb == null) ? 1 : sb;
      if (sa !== sb) return sa - sb;

      return String(a.falla).localeCompare(String(b.falla));
    });
  }


  /* ═══ CANDIDATOS ═══
     Las fallas que el Coach reportó en el análisis más reciente, con el
     número que las comprueba y en cuántos de los últimos análisis salieron. */
  function candidatosDe(analisis) {
    var t = T();
    if (!t || !analisis || !analisis.length) return [];
    var ultimo = analisis[0];

    var vistos = {}, out = [];
    (ultimo.swing_findings || []).forEach(function (f) {
      if (!f || !f.falla || !t.esFalla(f.falla) || vistos[f.falla]) return;
      vistos[f.falla] = true;

      var ver = veredicto(ultimo.metricas, f.falla) || {};

      /* En cuántos de los últimos análisis apareció esta misma falla */
      var persistencia = 0;
      analisis.forEach(function (a) {
        var hay = (a.swing_findings || []).some(function (g) { return g && g.falla === f.falla; });
        if (hay) persistencia++;
      });

      out.push({
        falla: f.falla,
        pilar: t.fallaPilar(f.falla),
        severidad: f.severidad,
        titulo: f.titulo,
        distancia: ver.distancia,
        valor: ver.valor,
        medicion: ver.medicion,
        /* La medición contradice al Coach: dice que está en rango */
        contradicha: ver.veredicto === 'en_rango',
        persistencia: persistencia
      });
    });

    return ordenar(out);
  }


  /* ═══ LA REGLA DE CIERRE ═══
     Devuelve { cerrar, seguidos, necesarios, dias } */
  function evaluarCierre(falla, desde, analisis) {
    var conVeredicto = [];
    analisis.forEach(function (a) {
      if (desde && new Date(a.created_at) <= new Date(desde)) return;
      var v = veredicto(a.metricas, falla);
      if (!v || !v.veredicto) return;   /* sin rango o no evaluable: se salta */
      conVeredicto.push({ fecha: a.created_at, v: v.veredicto, valor: v.valor });
    });

    var ultimos = conVeredicto.slice(0, CIERRE_N);
    var todosOk = ultimos.length === CIERRE_N &&
                  ultimos.every(function (x) { return x.v === 'en_rango'; });

    var dias = {};
    ultimos.forEach(function (x) { dias[String(x.fecha).slice(0, 10)] = true; });
    var nDias = Object.keys(dias).length;

    var seguidos = 0;
    for (var i = 0; i < conVeredicto.length; i++) {
      if (conVeredicto[i].v === 'en_rango') seguidos++; else break;
    }

    return {
      cerrar: todosOk && nDias >= CIERRE_N,
      seguidos: seguidos,
      necesarios: CIERRE_N,
      dias: nDias,
      conVeredicto: conVeredicto.length,
      ultimoValor: conVeredicto.length ? conVeredicto[0].valor : null
    };
  }


  /* ═══ BASE DE DATOS ═══ */

  async function leerAnalisis(c, u, n) {
    var r = await c.from('swing_analyses')
      .select('id, created_at, metricas, swing_findings(falla, severidad, titulo, orden)')
      .eq('user_id', u.id)
      .order('created_at', { ascending: false })
      .limit(n || VENTANA);
    if (r.error) { ULTIMO_ERROR = r.error.message; return []; }
    return r.data || [];
  }

  async function leerFocoEnCurso(c, u) {
    var r = await c.from('swing_focos').select('*')
      .eq('user_id', u.id).eq('estado', 'en_curso').limit(1);
    if (r.error) { ULTIMO_ERROR = r.error.message; return null; }
    return (r.data && r.data[0]) || null;
  }

  async function abrirFoco(c, u, cand, analisisId, porQuien) {
    var t = T();
    var fila = {
      user_id: u.id,
      falla: cand.falla,
      pilar: t ? t.fallaPilar(cand.falla) : null,
      estado: 'en_curso',
      analisis_inicio: analisisId || null,
      valor_inicial: (cand.valor == null ? null : cand.valor),
      valor_actual: (cand.valor == null ? null : cand.valor),
      medicion_id: cand.medicion || null,
      analisis_contados: 0,
      elegido_por: porQuien || 'sistema'
    };
    var r = await c.from('swing_focos').insert(fila).select('*').limit(1);
    if (r.error) { ULTIMO_ERROR = r.error.message; return null; }
    return (r.data && r.data[0]) || null;
  }


  /* ═══ SINCRONIZAR ═══
     Lo único que hay que llamar. Lee los análisis, actualiza el foco que
     esté en curso, lo cierra si corresponde, y abre uno nuevo si no hay.
     Devuelve el foco actual listo para mostrar, o null. */
  async function sincronizar(opts) {
    opts = opts || {};
    ULTIMO_ERROR = null;
    var t = T();
    if (!t) { ULTIMO_ERROR = 'MGL_TAX no está cargada'; return null; }

    var c = cliente();
    if (!c) { ULTIMO_ERROR = 'no hay conexión con el servidor'; return null; }
    var u = await usuario();
    if (!u) { ULTIMO_ERROR = 'no hay una sesión iniciada'; return null; }

    var analisis = await leerAnalisis(c, u, opts.ventana || VENTANA);
    var foco = await leerFocoEnCurso(c, u);

    /* ── 1 · Hay foco: actualizarlo y ver si ya se corrigió ── */
    if (foco) {
      var cierre = evaluarCierre(foco.falla, foco.fecha_inicio, analisis);
      var cambios = {
        analisis_contados: cierre.conVeredicto,
        valor_actual: (cierre.ultimoValor == null ? foco.valor_actual : cierre.ultimoValor)
      };

      if (cierre.cerrar) {
        cambios.estado = 'corregido';
        cambios.fecha_cierre = new Date().toISOString();
        cambios.analisis_cierre = analisis.length ? analisis[0].id : null;
      }

      var up = await c.from('swing_focos').update(cambios).eq('id', foco.id).select('*').limit(1);
      if (up.error) { ULTIMO_ERROR = up.error.message; }
      else if (up.data && up.data[0]) { foco = up.data[0]; }

      if (!cierre.cerrar) {
        FOCO = enriquecer(foco, cierre, analisis);
        return FOCO;
      }
      /* Se corrigió: sigue de largo y abre el siguiente */
      foco = null;
    }

    /* ── 2 · No hay foco: elegir uno ── */
    var cands = candidatosDe(analisis);
    if (!cands.length) { FOCO = null; return null; }

    var nuevo = await abrirFoco(c, u, cands[0], analisis[0] && analisis[0].id, 'sistema');
    if (!nuevo) { FOCO = null; return null; }

    FOCO = enriquecer(nuevo, evaluarCierre(nuevo.falla, nuevo.fecha_inicio, analisis), analisis);
    return FOCO;
  }


  /* Le agrega al foco guardado todo lo que la pantalla necesita para
     mostrarlo sin tener que volver a consultar nada. */
  function enriquecer(foco, cierre, analisis) {
    if (!foco) return null;
    var t = T();
    var info = (t && t.fallaInfo[foco.falla]) || {};
    var sinRango = cierre && cierre.conVeredicto === 0;

    return {
      id: foco.id,
      falla: foco.falla,
      tecnico: info.tecnico || foco.falla,
      simple: info.simple || '',
      pilar: foco.pilar || (t ? t.fallaPilar(foco.falla) : null),
      vista: info.vista || null,
      estado: foco.estado,
      desde: foco.fecha_inicio,
      medicion: foco.medicion_id,
      valor_inicial: foco.valor_inicial,
      valor_actual: foco.valor_actual,
      analisis_contados: foco.analisis_contados || 0,
      elegido_por: foco.elegido_por,

      /* Para la tarjeta del dashboard */
      progreso: cierre ? { seguidos: cierre.seguidos, necesarios: cierre.necesarios,
                           dias: cierre.dias } : null,
      /* true cuando la falla todavía no tiene rango definido: el número se
         guarda, pero el foco no se puede cerrar solo. */
      sin_rango: !!sinRango,
      analisis_mirados: (analisis || []).length
    };
  }


  /* ═══ EL JUGADOR CAMBIA DE FOCO ═══
     Pausa el actual y abre el que pidió. Si ya había trabajado esa falla
     antes, retoma ese registro en vez de empezar de cero. */
  async function cambiar(falla) {
    ULTIMO_ERROR = null;
    var t = T();
    if (!t || !t.esFalla(falla)) { ULTIMO_ERROR = 'Esa falla no está en el catálogo'; return null; }

    var c = cliente();
    if (!c) { ULTIMO_ERROR = 'no hay conexión con el servidor'; return null; }
    var u = await usuario();
    if (!u) { ULTIMO_ERROR = 'no hay una sesión iniciada'; return null; }

    var actualFoco = await leerFocoEnCurso(c, u);
    if (actualFoco && actualFoco.falla === falla) return FOCO || enriquecer(actualFoco, null, []);

    /* Pausar el que estaba. Primero esto: solo puede haber uno en curso. */
    if (actualFoco) {
      var p = await c.from('swing_focos')
        .update({ estado: 'pausado', fecha_cierre: new Date().toISOString() })
        .eq('id', actualFoco.id);
      if (p.error) { ULTIMO_ERROR = p.error.message; return null; }
    }

    var analisis = await leerAnalisis(c, u, VENTANA);
    var ver = veredicto(analisis[0] && analisis[0].metricas, falla) || {};

    /* ¿Ya existía pausado? Se retoma. */
    var prev = await c.from('swing_focos').select('*')
      .eq('user_id', u.id).eq('falla', falla).eq('estado', 'pausado')
      .order('fecha_inicio', { ascending: false }).limit(1);

    var foco = null;
    if (!prev.error && prev.data && prev.data[0]) {
      var r = await c.from('swing_focos')
        .update({ estado: 'en_curso', fecha_cierre: null, elegido_por: 'usuario',
                  valor_actual: (ver.valor == null ? prev.data[0].valor_actual : ver.valor) })
        .eq('id', prev.data[0].id).select('*').limit(1);
      if (r.error) { ULTIMO_ERROR = r.error.message; return null; }
      foco = r.data && r.data[0];
    } else {
      foco = await abrirFoco(c, u, {
        falla: falla, valor: ver.valor, medicion: ver.medicion
      }, analisis[0] && analisis[0].id, 'usuario');
    }

    if (!foco) return null;
    FOCO = enriquecer(foco, evaluarCierre(foco.falla, foco.fecha_inicio, analisis), analisis);
    return FOCO;
  }


  /* ═══ LECTURA ═══ */

  function actual() { return FOCO; }

  async function historial(n) {
    var c = cliente(); if (!c) return [];
    var u = await usuario(); if (!u) return [];
    var r = await c.from('swing_focos').select('*')
      .eq('user_id', u.id).neq('estado', 'en_curso')
      .order('fecha_inicio', { ascending: false }).limit(n || 20);
    if (r.error) { ULTIMO_ERROR = r.error.message; return []; }
    var t = T();
    return (r.data || []).map(function (f) {
      var info = (t && t.fallaInfo[f.falla]) || {};
      return {
        id: f.id, falla: f.falla, tecnico: info.tecnico || f.falla,
        simple: info.simple || '', pilar: f.pilar, estado: f.estado,
        desde: f.fecha_inicio, hasta: f.fecha_cierre,
        valor_inicial: f.valor_inicial, valor_actual: f.valor_actual
      };
    });
  }

  /* Las otras fallas que el jugador podría elegir, ya ordenadas. */
  async function candidatos() {
    var c = cliente(); if (!c) return [];
    var u = await usuario(); if (!u) return [];
    return candidatosDe(await leerAnalisis(c, u, VENTANA));
  }


  window.MGL_FOCOS = {
    VERSION: VERSION,
    sincronizar: sincronizar,
    actual: actual,
    candidatos: candidatos,
    cambiar: cambiar,
    historial: historial,
    error: function () { return ULTIMO_ERROR; },
    /* Puras, expuestas para poder probarlas sin base de datos */
    _ordenar: ordenar,
    _veredicto: veredicto,
    _evaluarCierre: evaluarCierre,
    _candidatosDe: candidatosDe
  };

  /* ═══ CUANDO SE GUARDA UN ANÁLISIS NUEVO, REVISAR EL FOCO ═══
     mgl-fase-a.js avisa con este evento al terminar de guardar. Si el aviso
     no llega (página vieja, guardado local), no pasa nada: el dashboard
     igual llama a sincronizar() al abrirse. */
  if (typeof window.addEventListener === 'function') {
    window.addEventListener('mgl:analisis-guardado', function () {
      sincronizar().then(function (f) {
        if (f) {
          console.log('%c  ◆ Foco: ' + f.tecnico + ' · ' + f.pilar +
                      (f.progreso ? ' · ' + f.progreso.seguidos + ' de ' +
                                    f.progreso.necesarios + ' análisis en rango' : ''),
                      'color:#D4C5A9;font-weight:bold');
        } else if (ULTIMO_ERROR) {
          console.warn('[MGL focos] No se pudo actualizar el foco: ' + ULTIMO_ERROR);
        }
      });
    });
  }

  console.log('%c  ◆ MGL FOCOS v' + VERSION + ' — listo · un foco a la vez · ' +
              'se cierra con ' + CIERRE_N + ' análisis en rango, en ' + CIERRE_N + ' días distintos',
              'color:#D4C5A9');
})();
