/* ═══════════════════════════════════════════════════════════════════════════
   MyGolfLab · FASE A — Taxonomía de diagnósticos
   Archivo: /js/mgl-fase-a.js
   Versión: 4.0  ·  2026-11-23  (Fase A + Fase B + Motor de swing)

   ── v4.0: ANÁLISIS DEL SWING COMPLETO ─────────────────────────────────────
   Trabaja junto a /js/mgl-swing-motor.js (debe cargarse ANTES que este).
   1. Las imágenes ya no son 6 tomas a intervalos iguales: son las 9
      posiciones detectadas (P1…P10) y se le entregan a Claude en orden
      cronológico, cada una con su código de fase.
   2. Se agregan al prompt las MEDICIONES del motor (sway, early extension,
      tempo, etc.) como evidencia. El estado de cada componente medido parte
      del nivel medido.
   3. El análisis anterior ya no "ancla" el resultado: se compara contra la
      evidencia actual y, si existen, contra las mediciones anteriores.
   4. Mismo video → mismo análisis: si el archivo ya se analizó (misma
      huella), se muestra el resultado guardado sin volver a llamar a la IA.
   5. Se guardan en Supabase las mediciones, las fases y la huella
      (columnas nuevas: correr sql/swing_motor.sql). Si las columnas aún no
      existen, el guardado sigue funcionando como antes.
   6. frame_referencia ahora llega como código de fase ("P7") y se traduce
      al índice de la imagen.
   7. Mensajes claros si la sesión expiró (401) o falta plan Pro (403).
   Si el motor no está o no pudo detectar el swing, todo funciona igual
   que en la v3.2 con las 6 imágenes básicas.

   ── v3.2: VIÑETAS Y MANO DOMINANTE ────────────────────────────────────────
   Dos cambios, los dos para el jugador:

   1. La IA ahora escribe además 2 o 3 VIÑETAS cortas por diagnóstico, en el
      campo "puntos". El dashboard las muestra en vez del párrafo largo, que
      era difícil de leer de un vistazo. El párrafo sigue estando para quien
      quiera el detalle.

   2. Se le entrega a la IA la MANO DOMINANTE del jugador, que se lee de la
      tabla profiles. Hasta ahora el análisis se hacía sin ese dato, y en un
      video de frente eso puede invertir por completo el diagnóstico de
      dirección: lo que para un diestro es un slice, para un zurdo es un hook.
      Si el jugador todavía no la completó, el prompt se lo dice al modelo
      para que no afirme direcciones que no puede saber.

   ── v3.1: EL PILAR SALE DE UNA TABLA FIJA ─────────────────────────────────
   Antes, cuando la IA devolvía un pilar inválido, se deducía tomando el
   PRIMER pilar del primer drill recomendado. Eso daba resultados incorrectos,
   porque los drills declaran varios pilares y el primero no siempre es el que
   corresponde al componente:
     drill-path-07      ["WC","KS"] → guardaba WC para un hallazgo de path (KS)
     drill-lowpoint-04  ["GF","BT"] → guardaba GF para lowpoint (BT)
     drill-distancia-01 ["KS","BT"] → guardaba KS para distancia (WC)
   Ahora el pilar se toma siempre de MGL_TAX.pilarDe, que es la misma tabla
   que quedó escrita en el system prompt de /api/coach.js. Si la IA responde
   un pilar distinto, se corrige y se avisa en la consola.

   QUÉ HACE
   Este archivo aplica, por sí solo, los pasos 1 a 7 de la Fase A:
     · Define la taxonomía oficial (componentes, pilares, errores)
     · Inyecta el CSS de los chips de componente
     · Agrega normalizeFinding(): valida y rescata los diagnósticos de la IA
     · Reemplaza analyzeSwing(): nuevo prompt con taxonomía + contexto previo
     · Reemplaza renderResults(): muestra los chips y entiende el formato viejo
     · Corre un autotest al cargar y escribe el resultado en la consola

   CÓMO SE INSTALA
   1. Copiar este archivo en la carpeta /js/ del sitio
   2. En coach-ai.html, justo antes del cierre de BODY, agregar una etiqueta
      script que apunte a  /js/mgl-fase-a.js

   CÓMO SE DESINSTALA
   Borrar esa línea. El sitio vuelve exactamente a como estaba.

   IMPORTANTE
   Este archivo NO modifica coach-ai.html. Redefine funciones desde afuera.
   Por eso debe cargarse DESPUÉS del bloque de script principal, es decir,
   al final del <body>. Si se pone en el <head> no funciona.
   ═══════════════════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  var VERSION = '4.0';

  /* ¿Este análisis viene del motor de swing? */
  function swingMotor() {
    var s = window.MGL_SWING;
    return (s && s.modo === 'motor' && window.MGL_MOTOR) ? s : null;
  }

  /* ═════════════════════════════════════════════════════════════════════════
     BLOQUE 1 · TAXONOMÍA
     Fuente única de verdad. Cuando construyamos el dashboard, este bloque
     se moverá a su propio archivo para compartirlo entre páginas.
     ═════════════════════════════════════════════════════════════════════════ */

  var MGL_TAX = {

    /* Listas cerradas: la IA solo puede usar estos valores */
    componentes: ['cara', 'path', 'lowpoint', 'secuencia',
                  'postura', 'ground', 'conexion', 'distancia'],

    pilares: ['GF', 'KS', 'WC', 'BT'],

    errores: ['slice', 'hook', 'top', 'gordo', 'shank',
              'push', 'pull', 'potencia', 'distancia', 'spin'],

    severidades: ['alta', 'media', 'baja'],

    /* A qué pilar pertenece cada componente.
       Tabla fija de la metodología: NO se decide caso a caso.
       Debe coincidir con la tabla del system prompt en /api/coach.js. */
    pilarDe: {
      cara:      'WC',
      path:      'KS',
      lowpoint:  'BT',
      secuencia: 'KS',
      postura:   'BT',
      ground:    'GF',
      conexion:  'KS',
      distancia: 'WC'
    },

    /* Nombres para mostrar en pantalla */
    componenteLabel: {
      cara:      'Cara del palo',
      path:      'Path / Trayectoria',
      lowpoint:  'Low point y contacto',
      secuencia: 'Secuencia y rotación',
      postura:   'Postura y ángulos',
      ground:    'Ground forces y presión',
      conexion:  'Conexión y ancho de arco',
      distancia: 'Control de distancia y spin'
    },

    pilarLabel: {
      GF: 'Ground Forces',
      KS: 'Kinematic Sequence',
      WC: 'Wrist Conditions',
      BT: 'Body Tilts'
    },

    errorLabel: {
      slice:     'Slice',
      hook:      'Hook',
      top:       'Top',
      gordo:     'Gordo',
      shank:     'Shank',
      push:      'Push',
      pull:      'Pull',
      potencia:  'Pérdida de potencia',
      distancia: 'Control de distancia',
      spin:      'Spin en wedges'
    },

    /* Colores. Ninguno choca con el rojo de severidad alta (#ef4444) */
    componenteColor: {
      cara:      '#2dd4bf',
      path:      '#3b82f6',
      lowpoint:  '#f59e0b',
      secuencia: '#ec4899',
      postura:   '#8b5cf6',
      ground:    '#06b6d4',
      conexion:  '#10b981',
      distancia: '#fb923c'
    },

    /* Validadores */
    esComponente: function (v) { return this.componentes.indexOf(v) >= 0; },
    esPilar:      function (v) { return this.pilares.indexOf(v)     >= 0; },
    esError:      function (v) { return this.errores.indexOf(v)     >= 0; },
    esSeveridad:  function (v) { return this.severidades.indexOf(v) >= 0; }
  };

  /* v4 · taxonomy.js es la fuente única. Si ya se cargó, lo que trae manda;
     este bloque solo rellena lo que falte. Antes este archivo REEMPLAZABA
     window.MGL_TAX, así que el catálogo de fallas de taxonomy.js nunca
     llegaba a la página aunque estuviera cargado. */
  (function () {
    var previo = window.MGL_TAX || null;
    if (!previo) { window.MGL_TAX = MGL_TAX; return; }
    var unido = {};
    Object.keys(MGL_TAX).forEach(function (k) { unido[k] = MGL_TAX[k]; });
    Object.keys(previo).forEach(function (k) { unido[k] = previo[k]; });
    window.MGL_TAX = unido;
    console.log('[MGL] MGL_TAX unificada · ' +
      ((unido.fallas && unido.fallas.length) || 0) + ' fallas · ' +
      ((unido.componentes && unido.componentes.length) || 0) + ' componentes');
  })();


  /* ═════════════════════════════════════════════════════════════════════════
     BLOQUE 2 · CSS DE LOS CHIPS
     Se inyecta desde acá para no tener que tocar el <style> de la página.
     ═════════════════════════════════════════════════════════════════════════ */

  function injectCSS() {
    if (typeof document === 'undefined') return;
    if (document.getElementById('mgl-fase-a-css')) return;

    var css =
      '.diagnosis-chips{display:flex;gap:6px;flex-wrap:wrap;padding:0 24px 16px;margin-top:-4px}' +
      '.diagnosis-chip{display:inline-flex;align-items:center;gap:6px;' +
        'font-family:var(--font-heading),sans-serif;font-size:.75rem;font-weight:600;' +
        'text-transform:uppercase;letter-spacing:1px;padding:3px 10px;border-radius:100px;' +
        'border:1px solid currentColor;background:rgba(var(--r255_255_255,255,255,255),.03)}' +
      '.diagnosis-chip.muted{color:var(--text-muted);border-color:var(--border-light)}' +
      '.eval-summary{font-family:var(--font-heading),sans-serif;font-size:.82rem;' +
        'letter-spacing:.06em;text-transform:uppercase;color:var(--text-muted);' +
        'text-align:center;margin:0 0 10px;line-height:1.6}' +
      '@media(max-width:640px){.diagnosis-chips{padding:0 16px 14px}' +
        '.eval-summary{font-size:.75rem;padding:0 16px}}';

    var el = document.createElement('style');
    el.id = 'mgl-fase-a-css';
    el.textContent = css;
    (document.head || document.documentElement).appendChild(el);
  }


  /* ═════════════════════════════════════════════════════════════════════════
     BLOQUE 3 · normalizeFinding()
     Recibe un diagnóstico crudo de la IA y devuelve uno limpio y validado.
     Si la IA se equivoca en la taxonomía, deduce los valores desde los drills
     recomendados (que ya vienen clasificados en el catálogo).
     Devuelve null solo si el diagnóstico es irrecuperable.
     ═════════════════════════════════════════════════════════════════════════ */

  /* Valida las viñetas: máximo 3, cortas, sin viñetas vacías ni repetidas.
     Si la IA no las mandó (o es un análisis viejo), devuelve lista vacía y
     el dashboard cae al párrafo, como antes. */
  function limpiarPuntos(raw) {
    if (!Array.isArray(raw)) return [];
    var vistos = {}, out = [];
    raw.forEach(function (x) {
      var t = String(x == null ? '' : x).trim();
      if (t.length < 8 || t.length > 160) return;
      var k = t.toLowerCase();
      if (vistos[k]) return;
      vistos[k] = true;
      out.push(t);
    });
    return out.slice(0, 3);
  }

  function normalizeFinding(diag) {
    if (!diag || typeof diag !== 'object') return null;

    var T = window.MGL_TAX;
    if (!T) { console.error('[MGL] MGL_TAX no disponible'); return null; }

    var out = {
      titulo:          String(diag.titulo || 'Diagnóstico').slice(0, 120),
      puntos:          limpiarPuntos(diag.puntos),
      que_pasa:        String(diag.que_pasa || ''),
      como_corregirlo: String(diag.como_corregirlo || ''),
      severidad:       T.esSeveridad(diag.severidad) ? diag.severidad : 'media',
      frame_ref:       null,
      falla:           null,   /* v4 · lo que el jugador tiene que corregir */
      componente:      null,   /* se mantiene mientras dure la migración */
      pilar:           null,
      error_tag:       null,
      drills:          []
    };

    /* Frame de referencia (acepta el nombre nuevo y el viejo) */
    /* Puede venir como código de fase ("P7") o como número */
    var rawFr = diag.frame_ref != null ? diag.frame_ref : diag.frame_referencia;
    var fr = null;
    if (typeof rawFr === 'string' && /^\s*p\d+\s*$/i.test(rawFr) && window.MGL_MOTOR) {
      fr = window.MGL_MOTOR.indiceDeFase(rawFr);
    } else {
      fr = parseInt(rawFr, 10);
    }
    var maxFr = (window.extractedFrames && window.extractedFrames.length) || 6;
    if (fr >= 1 && fr <= Math.max(6, maxFr)) out.frame_ref = fr;

    /* Resolver drills primero: son la fuente más confiable para el rescate */
    var seen = {};
    var recs = Array.isArray(diag.drills_recomendados) ? diag.drills_recomendados
             : Array.isArray(diag.drills)              ? diag.drills
             : [];
    recs.forEach(function (raw) {
      var dr = (typeof resolveDrill === 'function')
        ? resolveDrill(raw && raw.id ? raw.id : raw)
        : null;
      if (dr && !seen[dr.id]) { seen[dr.id] = true; out.drills.push(dr); }
    });
    var d0 = out.drills[0] || null;

    /* ── v4 · LA FALLA ────────────────────────────────────────────────────
       Es lo que ahora manda. Se acepta el identificador exacto del catálogo;
       si el modelo escribió el nombre técnico ("Early extension") en vez del
       id, se rescata buscándolo. */
    if (T.esFalla && T.esFalla(diag.falla)) {
      out.falla = diag.falla;
    } else if (diag.falla && T.fallas) {
      var buscado = String(diag.falla).trim().toLowerCase().replace(/[\s-]+/g, '_');
      if (T.esFalla(buscado)) {
        out.falla = buscado;
      } else {
        T.fallas.forEach(function (f) {
          if (out.falla) return;
          var i = T.fallaInfo[f];
          if (i.tecnico.toLowerCase() === String(diag.falla).trim().toLowerCase()) out.falla = f;
        });
      }
      if (out.falla) console.warn('[MGL] falla rescatada: "' + diag.falla + '" → ' + out.falla);
    }

    /* Componente: se sigue completando mientras dure la migración. */
    if (T.esComponente(diag.componente)) {
      out.componente = diag.componente;
    } else if (d0) {
      out.componente = d0.c;
    }

    /* Sin falla Y sin componente no sirve para nada */
    if (!out.falla && !out.componente) {
      console.error('[MGL] Diagnóstico DESCARTADO (sin falla ni componente ni drills válidos):', diag);
      return null;
    }

    /* Pilar — SIEMPRE del catálogo, nunca del drill.
       Los drills declaran varios pilares y el primero no siempre corresponde:
       drill-path-07 empieza por WC aunque path sea KS.
       v4 · si hay falla, su pilar manda sobre el del componente. */
    var pilarFijo = (out.falla && T.fallaPilar ? T.fallaPilar(out.falla) : null) ||
                    (T.pilarDe ? T.pilarDe[out.componente] : null) || null;
    if (pilarFijo) {
      out.pilar = pilarFijo;
      if (diag.pilar && diag.pilar !== pilarFijo) {
        console.warn('[MGL] pilar "' + diag.pilar + '" corregido a "' + pilarFijo +
                     '" según la tabla fija (componente "' + out.componente + '")');
      }
    } else if (T.esPilar(diag.pilar)) {
      out.pilar = diag.pilar;
    }

    /* Error técnico */
    if (T.esError(diag.error_tag)) {
      out.error_tag = diag.error_tag;
    } else if (d0 && d0.e && d0.e.length) {
      out.error_tag = d0.e[0];
      console.warn('[MGL] error_tag inválido ("' + diag.error_tag + '") → deducido = "' + out.error_tag + '"');
    }

    return out;
  }

  window.normalizeFinding = normalizeFinding;


  /* ═════════════════════════════════════════════════════════════════════════
     BLOQUE 3b · normalizeEvaluacion()
     Valida la evaluación de los 8 componentes. Garantiza que SIEMPRE queden
     los 8, aunque el modelo omita alguno (los faltantes → 'no_evaluable').
     Este objeto no se muestra completo al usuario: es la base del dashboard.
     ═════════════════════════════════════════════════════════════════════════ */

  var ESTADOS = ['ok', 'leve', 'moderado', 'severo', 'no_evaluable'];

  var ESTADO_A_SEVERIDAD = { severo: 'alta', moderado: 'media', leve: 'baja' };

  function normalizeEvaluacion(evalCruda) {
    var T = window.MGL_TAX;
    var out = {};
    var faltantes = [];

    T.componentes.forEach(function (comp) {
      var v = evalCruda && evalCruda[comp];

      /* Acepta tanto "severo" como {"estado":"severo"} */
      if (v && typeof v === 'object') v = v.estado;
      if (typeof v === 'string') v = v.trim().toLowerCase().replace(/[\s-]/g, '_');

      if (ESTADOS.indexOf(v) >= 0) {
        out[comp] = v;
      } else {
        out[comp] = 'no_evaluable';
        faltantes.push(comp);
      }
    });

    if (faltantes.length) {
      console.warn('[MGL] La evaluación no traía estos componentes, se marcaron ' +
                   'no_evaluable: ' + faltantes.join(', '));
    }
    return out;
  }

  window.normalizeEvaluacion = normalizeEvaluacion;


  /* Cuenta cuántos componentes hay en cada grupo. Se usa en la línea resumen. */
  function contarEvaluacion(ev) {
    var r = { conFalla: 0, ok: 0, noEvaluable: 0 };
    Object.keys(ev || {}).forEach(function (k) {
      if (ev[k] === 'ok') r.ok++;
      else if (ev[k] === 'no_evaluable') r.noEvaluable++;
      else r.conFalla++;
    });
    return r;
  }


  /* ═════════════════════════════════════════════════════════════════════════
     BLOQUE 4 · Helper: resolver la lista de drills de un diagnóstico
     Entiende los tres formatos posibles:
       a) drills: [{id,t,c,...}]       ← formato nuevo (ya resuelto)
       b) drills: ['cara-01', ...]     ← ids sueltos
       c) drills_recomendados: [...]   ← formato viejo del historial
     ═════════════════════════════════════════════════════════════════════════ */

  function resolveDrillList(diag) {
    var lista = [];
    var seen = {};

    function push(raw) {
      if (!raw) return;
      var dr = (raw && typeof raw === 'object' && raw.id && raw.t)
        ? raw
        : (typeof resolveDrill === 'function'
            ? resolveDrill(raw && raw.id ? raw.id : raw)
            : null);
      if (dr && !seen[dr.id]) { seen[dr.id] = true; lista.push(dr); }
    }

    if (Array.isArray(diag.drills) && diag.drills.length) {
      diag.drills.forEach(push);
    } else if (Array.isArray(diag.drills_recomendados)) {
      diag.drills_recomendados.forEach(push);
    }
    return lista;
  }


  /* ═════════════════════════════════════════════════════════════════════════
     BLOQUE 5 · renderResults() — reemplaza la versión original
     Novedades: muestra chips de componente/pilar/error y entiende análisis
     antiguos del historial (que no tienen taxonomía).
     ═════════════════════════════════════════════════════════════════════════ */

  function renderResultsPatched(result) {
    var container = document.getElementById('analysisResults');
    if (!container) return;

    var T   = window.MGL_TAX;
    var esc = (typeof escapeHtml === 'function')
      ? escapeHtml
      : function (t) { var d = document.createElement('div'); d.textContent = t == null ? '' : t; return d.innerHTML; };

    var nivelText = result.nivel === 'principiante' ? 'Nivel Principiante'
                  : result.nivel === 'avanzado'     ? 'Nivel Avanzado'
                  : 'Nivel Intermedio';

    /* v4 · se eliminó el puntaje de 1 a 100: promediaba cosas que no se
       promedian y le ponía nota a un swing que cambia cada semana. */
    var html = '<div class="result-header fade-in-up">' +
      '<div class="result-summary"><h2>DIAGNÓSTICO DE TU SWING</h2>' +
      '<p>' + esc(result.resumen || '') + '</p>' +
      '<span style="font-family:var(--font-heading);font-size:0.8rem;color:var(--text-muted);' +
      'text-transform:uppercase;letter-spacing:1.5px;">' + nivelText + '</span>' +
      '</div></div>';

    /* ── Línea resumen: comunica que el análisis fue completo, sin abrumar ── */
    if (result.evaluacion) {
      var c = contarEvaluacion(result.evaluacion);
      var partes = ['Evaluamos 8 componentes de tu swing'];
      if (c.conFalla)    partes.push(c.conFalla + (c.conFalla === 1 ? ' necesita' : ' necesitan') + ' trabajo');
      if (c.ok)          partes.push(c.ok + ' sin observaciones');
      if (c.noEvaluable) partes.push(c.noEvaluable + ' no evaluable' + (c.noEvaluable === 1 ? '' : 's') + ' desde este ángulo');
      html += '<p class="eval-summary">' + esc(partes.join(' · ')) + '</p>';
    }

    if (result.__repetido) {
      html += '<p class="mgl-aviso">Este mismo video ya lo habías analizado el ' +
              esc(new Date(result.date).toLocaleDateString('es-CL')) + '. Te mostramos ese ' +
              'resultado para que sea consistente. Para un análisis nuevo, graba otro swing.</p>';
    }

    var nImgs = (typeof extractedFrames !== 'undefined' && extractedFrames.length) || 6;
    html += '<p class="score-disclaimer">Este análisis se basa en ' + nImgs +
            ' posiciones de tu swing' + (result.motor ? ' y ' +
            result.motor.metricas.filter(function (m) { return !m.interno; }).length +
            ' mediciones de tu cuerpo' : '') + ', tomadas con una sola cámara. ' +
            'Los rangos de referencia están basados en jugadores profesionales de ' +
            'élite y no son objetivos estrictos.</p>';

    if (result.motor && window.MGL_MOTOR) {
      html += window.MGL_MOTOR.htmlMedidas(result.motor.metricas, 'Lo que medimos en tu swing');
    }

    (result.diagnosticos || []).forEach(function (diag, i) {

      /* ── Severidad ── */
      var sevClass = diag.severidad === 'alta' ? 'severity-high'
                   : diag.severidad === 'baja' ? 'severity-low'
                   : 'severity-medium';
      var sevText  = diag.severidad === 'alta' ? 'Prioridad Alta'
                   : diag.severidad === 'baja' ? 'Prioridad Baja'
                   : 'Prioridad Media';

      /* ── Chips de taxonomía (solo si el análisis los tiene) ── */
      var chipsHtml = '';
      if (T && diag.componente && T.componenteLabel[diag.componente]) {
        var col = T.componenteColor[diag.componente] || 'var(--accent)';
        chipsHtml += '<span class="diagnosis-chip" style="color:' + col + '">' +
                     esc(T.componenteLabel[diag.componente]) + '</span>';
      }
      if (T && diag.pilar && T.pilarLabel[diag.pilar]) {
        chipsHtml += '<span class="diagnosis-chip muted">' + esc(T.pilarLabel[diag.pilar]) + '</span>';
      }
      if (T && diag.error_tag && T.errorLabel[diag.error_tag]) {
        chipsHtml += '<span class="diagnosis-chip muted">' + esc(T.errorLabel[diag.error_tag]) + '</span>';
      }
      if (chipsHtml) chipsHtml = '<div class="diagnosis-chips">' + chipsHtml + '</div>';

      /* ── Frame de referencia ── */
      var frameIdx = parseInt(diag.frame_ref != null ? diag.frame_ref : diag.frame_referencia, 10);
      var frameHtml = '';
      if (frameIdx >= 1 && frameIdx <= 9 &&
          typeof extractedFrames !== 'undefined' && extractedFrames[frameIdx - 1] &&
          typeof FRAME_LABELS !== 'undefined' && FRAME_LABELS[frameIdx - 1]) {
        frameHtml = '<figure class="diagnosis-frame">' +
          '<button type="button" onclick="seekPreview(' + (frameIdx - 1) + ')" ' +
          'aria-label="Ver este momento en el video">' +
          '<img src="' + extractedFrames[frameIdx - 1] + '" alt="Frame del error: ' +
          esc(FRAME_LABELS[frameIdx - 1]) + '"></button>' +
          '<figcaption>▶ ' + esc(FRAME_LABELS[frameIdx - 1].split('/')[0]) + '</figcaption>' +
          '</figure>';
      }

      /* ── Drills ── */
      var drillsHtml = '';
      resolveDrillList(diag).forEach(function (dr) {
        var color = (typeof COMPONENT_COLOR !== 'undefined' && COMPONENT_COLOR[dr.c])
          ? COMPONENT_COLOR[dr.c] : 'var(--accent)';
        var meta = dr.cn + ' · ' + dr.n + ' · ' + dr.d;
        drillsHtml += '<a class="drill-referral" href="' + esc(dr.u) +
          '" target="_blank" rel="noopener">' +
          '<span class="drill-cat-dot" style="background:' + color + '"></span>' +
          '<div class="drill-referral-info">' +
          '<div class="drill-referral-name">' + esc(dr.t) + '</div>' +
          '<div class="drill-referral-desc">' + esc(meta) + '</div></div>' +
          '<span class="drill-referral-arrow" aria-hidden="true">→</span></a>';
      });

      /* ── Cuerpo ── */
      var bodyInner =
        '<div class="diagnosis-block"><div class="diagnosis-label">Qué está pasando</div>' +
        '<div class="diagnosis-text">' + esc(diag.que_pasa || '') + '</div></div>' +
        '<div class="diagnosis-block"><div class="diagnosis-label">Cómo corregirlo</div>' +
        '<div class="diagnosis-text">' + esc(diag.como_corregirlo || '') + '</div></div>' +
        (drillsHtml
          ? '<div class="diagnosis-block"><div class="diagnosis-label">' +
            'Drills recomendados en la Biblioteca</div>' + drillsHtml + '</div>'
          : '');

      var body = frameHtml
        ? '<div class="diagnosis-grid">' + frameHtml + '<div>' + bodyInner + '</div></div>'
        : bodyInner;

      html += '<div class="diagnosis-card fade-in-up delay-' + Math.min(i + 1, 3) + '">' +
        '<div class="diagnosis-card-header">' +
        '<div class="diagnosis-number">' + (i + 1) + '</div>' +
        '<h3>' + esc(diag.titulo || 'Diagnóstico') + '</h3>' +
        '<span class="diagnosis-severity ' + sevClass + '">' + sevText + '</span></div>' +
        chipsHtml +
        '<div class="diagnosis-card-body">' + body + '</div></div>';
    });

    html += '<div class="library-referral fade-in-up delay-3"><h3>PROFUNDIZA EN TU CORRECCIÓN</h3>' +
      '<p>En la Biblioteca encontrarás drills enfocados en corregir cada error diagnosticado. ' +
      'En Training Lab, drills de performance con variantes por nivel.</p>' +
      '<a href="/es/library.html" target="_blank" rel="noopener">Ver Biblioteca ' +
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="2" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg></a></div>';

    /* Puente a CoachYard: del análisis con IA a un coach de verdad */
    html += '<div class="coachhub-referral fade-in-up delay-3"><span class="ch-eyebrow">CoachYard</span>' +
      '<h3>¿QUIERES QUE UN COACH REAL REVISE TU SWING?</h3>' +
      '<p>Elige un coach, mándale este mismo video y recibe un análisis grabado con su voz, ' +
      'drills y seguimiento. En español, desde cualquier país.</p>' +
      '<a href="/es/coaches/">Ver coaches \u203A</a></div>';

    html += '<button type="button" class="new-analysis-btn" onclick="resetAnalysis()">' +
            '↻ ANALIZAR OTRO SWING</button>';

    container.innerHTML = html;
    container.classList.add('visible');
    container.focus();
  }


  /* ═════════════════════════════════════════════════════════════════════════
     BLOQUE 6 · Construcción del prompt con taxonomía
     ═════════════════════════════════════════════════════════════════════════ */

  /* v4 · El catálogo de fallas, tal como se le entrega al modelo.
     Sale de /js/taxonomy.js, que es la fuente única. Si mañana Nico agrega
     o saca una falla, cambia ahí y el prompt se actualiza solo. */
  function catalogoFallas() {
    var T = window.MGL_TAX;
    if (!T || !T.fallas || !T.fallas.length) return '  (catálogo no disponible)\n';
    var porPilar = { BT: [], GF: [], KS: [], WC: [] };
    T.fallas.forEach(function (f) {
      var i = T.fallaInfo[f];
      var linea = '  ' + f + '  ·  ' + i.tecnico + '  ·  "' + i.simple + '"';
      if (i.medicion) linea += '  [lo comprueba la medición ' + i.medicion.id + ']';
      if (porPilar[i.pilar]) porPilar[i.pilar].push(linea);
    });
    var txt = '';
    ['BT', 'GF', 'KS', 'WC'].forEach(function (p) {
      if (!porPilar[p].length) return;
      txt += T.pilarLabel[p] + ' (' + p + '):\n' + porPilar[p].join('\n') + '\n\n';
    });
    return txt;
  }

  function buildPromptText(ctx) {
    var sm = swingMotor();
    var intro = sm
      ? 'Analiza mi swing de golf. Recibiste ' + extractedFrames.length + ' imágenes de las posiciones ' +
        'detectadas (P1 a P10, en orden cronológico) y las mediciones del video completo.'
      : 'Analiza estos ' + ((typeof extractedFrames !== 'undefined' && extractedFrames.length) || 6) +
        ' frames de mi swing de golf.';
    var formatoRef = sm
      ? '"frame_referencia":"<código de la fase donde mejor se ve el problema: P1|P2|P3|P4|P5|P6|P7|P8|P10, o null>",'
      : '"frame_referencia":<1-' + ((typeof extractedFrames !== 'undefined' && extractedFrames.length) || 6) + ' o null>,';
    return intro + ctx +

      '\n\nCATÁLOGO DE DRILLS DISPONIBLES (recomienda SOLO ids de esta lista, 1 a 3 por ' +
      'diagnóstico, eligiendo los que ataquen el error detectado). ' +
      'Formato "id [componente] errores — título":\n' +
      catalogForPrompt() +

      '\n\n════ TAXONOMÍA OBLIGATORIA ════\n' +
      'Cada diagnóstico DEBE incluir estos tres campos, usando EXCLUSIVAMENTE los valores ' +
      'de estas listas. No inventes valores nuevos.\n\n' +

      'componente (exactamente uno):\n' +
      '  cara       — orientación de la cara del palo al impacto\n' +
      '  path       — trayectoria del palo (in-to-out / out-to-in, plano)\n' +
      '  lowpoint   — punto bajo del arco, calidad de contacto, divot\n' +
      '  secuencia  — orden y timing de la cadena cinemática, rotación\n' +
      '  postura    — ángulos del cuerpo, tilts, early extension\n' +
      '  ground     — uso del suelo, transferencia de presión, footwork\n' +
      '  conexion   — relación brazos-cuerpo, ancho de arco\n' +
      '  distancia  — control de distancia, spin, calibración\n\n' +

      'pilar: NO lo elijas tú. Cada componente tiene un pilar fijo:\n' +
      '  cara → WC · path → KS · lowpoint → BT · secuencia → KS\n' +
      '  postura → BT · ground → GF · conexion → KS · distancia → WC\n' +
      '  GF = Ground Forces · KS = Kinematic Sequence\n' +
      '  WC = Wrist Conditions · BT = Body Tilts\n\n' +

      'error_tag (la consecuencia visible en el vuelo de la bola; si no hay una ' +
      'consecuencia clara, elige la más cercana):\n' +
      '  slice | hook | top | gordo | shank | push | pull | potencia | distancia | spin\n\n' +

      'IMPORTANTE: el "componente" que elijas debe coincidir con el componente de los ' +
      'drills que recomiendas para ese mismo diagnóstico.\n\n' +

      '════ PASO 1 · EL CATÁLOGO DE FALLAS ════\n' +
      'Estas son las únicas fallas que puedes reportar. Usa el identificador\n' +
      'exacto de la izquierda; el pilar de cada una ya viene asignado:\n\n' +
      catalogoFallas() + '\n' +

      '════ PASO 2 · CUÁLES ESTÁN PRESENTES ════\n' +
      '- Recorre el catálogo entero y decide, una por una, si está en este video.\n' +
      '- Reporta TODAS las que encuentres, de más a menos importante.\n' +
      '  El sistema le muestra al jugador solo las 3 primeras y guarda el resto.\n' +
      '- Si solo ves una, reporta una. Si no ves ninguna, devuelve la lista vacía.\n' +
      '- NUNCA inventes una falla para llegar a un número.\n' +
      '- Orden: primero el pilar (BT > GF > KS > WC); dentro del mismo pilar,\n' +
      '  la que esté más lejos de su rango según las mediciones; si hay empate,\n' +
      '  la que ya venía del análisis anterior.\n' +
      '- Si una medición dice FUERA DE RANGO, esa falla está presente: es un\n' +
      '  número, no una impresión, y no lo contradigas. Si dice EN RANGO, no la\n' +
      '  reportes. Si dice SIN RANGO DEFINIDO, el motor la midió pero todavía no\n' +
      '  se definió qué valor es bueno: juzga esa falla mirando las imágenes, como\n' +
      '  harías sin medición, y usa el número como contexto. No afirmes que el\n' +
      '  número está bien o mal. Si dice NO EVALUABLE, dilo y no inventes.\n' +
      '- Prioriza causa raíz sobre síntoma. Si dos hallazgos son la misma falla,\n' +
      '  fusiónalos.\n\n' +

      '════ VIÑETAS ════\n' +
      'Además del párrafo "que_pasa", escribe 2 o 3 viñetas cortas en el campo "puntos".\n' +
      'Cada viñeta: una sola idea, máximo 15 palabras, en lenguaje de sensación, no de manual.\n' +
      'La primera dice QUÉ está pasando, la segunda POR QUÉ importa, la tercera (opcional)\n' +
      'la señal concreta que el jugador puede notar en su propio golpe.\n' +
      'Ejemplo para un path hacia adentro:\n' +
      '  ["El palo entra por dentro del plano en la bajada",\n' +
      '   "Tus manos corrigen en el impacto y abren la cara",\n' +
      '   "Lo notas cuando la bola sale a la derecha con curva"]\n' +
      'No repitas el título en la primera viñeta. No uses punto final.\n\n' +

      '════ FORMATO ════\n' +
      'Responde SOLO en JSON válido, sin backticks ni texto extra.\n' +
      '{"resumen":"<1-2 oraciones>","nivel":"<principiante|intermedio|avanzado>",' +
      '"diagnosticos":[{' +
        '"titulo":"<nombre técnico estándar del problema>",' +
        '"falla":"<el identificador exacto del catálogo de arriba>",' +
        '"pilar":"<el pilar que el catálogo le asigna a esa falla>",' +
        '"error_tag":"<slice|hook|top|gordo|shank|push|pull|potencia|distancia|spin>",' +
        '"severidad":"<alta|media|baja>",' +
        '"puntos":["<viñeta corta 1>","<viñeta corta 2>"],' +
      '"que_pasa":"<causa raíz, 2-3 oraciones>",' +
        '"como_corregirlo":"<instrucciones concretas>",' +
        formatoRef +
        '"drills_recomendados":["<id exacto del catálogo>"]}]}';
  }


  /* ═════════════════════════════════════════════════════════════════════════
     BLOQUE 7 · analyzeSwing() — reemplaza la versión original
     Cambios respecto al original:
       · Usa el prompt con taxonomía
       · Inyecta el análisis anterior como contexto
       · Normaliza los diagnósticos antes de mostrarlos
       · Deja __crudo y __ultimo en window para poder inspeccionar
     ═════════════════════════════════════════════════════════════════════════ */

  async function analyzeSwingPatched() {
    var $ = function (id) { return document.getElementById(id); };

    if (typeof extractedFrames === 'undefined' || extractedFrames.length === 0) {
      showStatus('consentHint', 'No hay frames para analizar.', 'error'); return;
    }
    if (!$('consentCheck').checked) {
      showStatus('consentHint', 'Marca la casilla de consentimiento para continuar.', 'error'); return;
    }

    var handicap = $('qHandicap').value.trim();
    var problema = $('qProblema').value.trim();
    var objetivo = $('qObjetivo').value.trim();

    $('uploadSection').style.display = 'none';
    $('questionnaireSection').classList.remove('visible');
    $('analysisLoading').classList.add('visible');
    $('analysisResults').classList.remove('visible');
    $('analysisResults').innerHTML = '';
    resetLoadingSteps();
    animateLoadingSteps();

    /* ── Imágenes ──
       Con el motor: en orden cronológico y rotuladas con su código de fase.
       Sin el motor: como antes, en el orden en que se extrajeron. */
    var sm = swingMotor();
    var imageContent = [];
    function pushImg(dataURL) {
      imageContent.push({
        type: 'image',
        source: { type: 'base64', media_type: 'image/jpeg', data: dataURL.replace('data:image/jpeg;base64,', '') }
      });
    }
    if (sm) {
      sm.imagenes.forEach(function (im) {
        imageContent.push({ type: 'text', text: im.fase + ' · ' + im.etiqueta.replace(/^P\d+\s*/, '') +
          ' (segundo ' + im.t.toFixed(2) + ' del video):' });
        pushImg(im.limpio);
      });
    } else {
      extractedFrames.forEach(function (frame, i) {
        pushImg(frame);
        imageContent.push({ type: 'text', text: 'Frame ' + (i + 1) + ': ' + (FRAME_LABELS[i] || 'Posición ' + (i + 1)) });
      });
    }

    /* ── Contexto ── */
    var angleText = cameraAngle === 'face'
      ? 'de frente (face-on)'
      : 'desde la línea de tiro (down-the-line)';

    var ctx = '\n\nÁNGULO DE CÁMARA: ' + angleText + ' (toma esto en cuenta para el análisis).';
    if (sm) {
      ctx += window.MGL_MOTOR.bloquePrompt(sm);
    } else {
      ctx += '\n\nNOTA: estas imágenes están tomadas a intervalos aproximadamente iguales del video ' +
             '(no se pudo detectar el swing automáticamente); identifica tú mismo la fase real de cada una ' +
             'y no hay mediciones disponibles.';
    }

    /* ── MANO DOMINANTE ──
       Es el dato que más cambia el análisis. Sin él, en un video de frente
       el modelo no puede saber qué lado es cuál, y una misma imagen se lee
       como slice para un diestro y como hook para un zurdo. */
    var mano = PERFIL && PERFIL.mano_dominante;
    if (mano === 'diestro' || mano === 'zurdo') {
      ctx += '\n\n════ MANO DOMINANTE: ' + mano.toUpperCase() + ' ════\n';
      if (mano === 'zurdo') {
        ctx += 'El jugador es ZURDO. Todo está espejado respecto al caso habitual:\n' +
               '- Su pie y mano de ADELANTE son los DERECHOS; los de ATRÁS, los IZQUIERDOS.\n' +
               '- Un swing out-to-in produce un slice que se va a la IZQUIERDA, no a la derecha.\n' +
               '- Un swing in-to-out produce un hook que se va a la DERECHA.\n' +
               '- La transferencia de presión va hacia el pie DERECHO en la bajada.\n' +
               'Revisa cada afirmación de dirección antes de escribirla. Un error de lado ' +
               'invierte el diagnóstico completo y manda al jugador a corregir lo contrario.';
      } else {
        ctx += 'El jugador es DIESTRO. Su pie y mano de adelante son los izquierdos; ' +
               'la presión va hacia el pie izquierdo en la bajada.';
      }
    } else {
      ctx += '\n\n════ MANO DOMINANTE: NO DECLARADA ════\n' +
             'El jugador no indicó si es diestro o zurdo, y desde estos frames no siempre ' +
             'se puede deducir con seguridad. NO afirmes direcciones concretas (slice, hook, ' +
             'push, pull) a menos que el video las muestre sin ambigüedad. Describe el defecto ' +
             'en términos del plano y la cara ("el palo entra por dentro del plano") en vez de ' +
             'su consecuencia direccional. Si el dato te hace falta para un diagnóstico, dilo ' +
             'en el campo que_pasa.';
    }

    if (PERFIL && (PERFIL.anos_jugando || PERFIL.frecuencia)) {
      ctx += '\n\nCONTEXTO DEL JUGADOR:';
      if (PERFIL.anos_jugando) ctx += '\n- Años jugando: ' + PERFIL.anos_jugando;
      if (PERFIL.frecuencia)   ctx += '\n- Practica: ' + PERFIL.frecuencia;
      ctx += '\nUsa esto para calibrar el vocabulario y qué tan ambiciosa es la corrección.';
    }

    if (handicap || problema || objetivo) {
      ctx += '\n\nINFORMACIÓN DEL JUGADOR:';
      if (handicap) ctx += '\n- Hándicap/Nivel: ' + handicap;
      if (problema) ctx += '\n- Problema principal: ' + problema;
      if (objetivo) ctx += '\n- Objetivo: ' + objetivo;
      ctx += '\n\nUsa esta información para adaptar tu comunicación.';
    }

    /* ── Análisis anterior: fuerza continuidad entre evaluaciones ── */
    try {
      var prev = (typeof getHistory === 'function') ? getHistory()[0] : null;
      if (prev && Array.isArray(prev.diagnosticos) && prev.diagnosticos.length) {
        var lineas = prev.diagnosticos.map(function (d) {
          var comp = d.componente ? '[' + d.componente + '] ' : '';
          return '- ' + comp + (d.titulo || '') + ' (severidad ' + (d.severidad || 'media') + ')';
        }).join('\n');

        ctx += '\n\n════ ANÁLISIS ANTERIOR ════\n' +
               'Fecha: ' + new Date(prev.date).toLocaleDateString('es-CL') +
               /* v4.1 · el score ya no existe: se eliminó la escala de 1 a 100.
                  Esta línea seguía escribiendo "Score: null" en el prompt que
                  recibe el Coach, o sea le mandaba ruido y le insinuaba que
                  debía haber un puntaje. */
               '\n';

        if (prev.evaluacion) {
          ctx += 'Estado de los 8 componentes entonces:\n' +
                 Object.keys(prev.evaluacion).map(function (k) {
                   return '  ' + k + ': ' + prev.evaluacion[k];
                 }).join('\n') + '\n';
        }

        ctx += 'Fallas narradas entonces:\n' + lineas + '\n';

        var prevMed = await medicionesAnteriores();
        if (prevMed && prevMed.metricas && prevMed.metricas.length) {
          ctx += 'Mediciones de entonces (' + new Date(prevMed.fecha).toLocaleDateString('es-CL') +
                 ', vista ' + (prevMed.vista === 'dtl' ? 'línea de tiro' : 'de frente') + '):\n' +
                 prevMed.metricas.map(function (m) {
                   return '  ' + m.nombre + ': ' + m.texto + ' (' + m.nivel + ')';
                 }).join('\n') + '\n' +
                 'Si la vista es la misma, compara número contra número y dilo en el resumen ' +
                 '(ej.: "tu early extension bajó de 12% a 6% del torso").\n';
        }

        ctx += '\nEl estado de cada componente se decide con la evidencia de ESTE video, no con el ' +
               'análisis anterior. Úsalo solo para comparar: di en el resumen qué falla PERSISTE, ' +
               'MEJORÓ o se RESOLVIÓ. Si una falla persiste, usa el mismo "componente" y el mismo ' +
               'título técnico que antes para que el jugador pueda seguir su progreso.';
      }
    } catch (e) {
      console.warn('[MGL] No se pudo leer el análisis anterior:', e);
    }

    /* ── Mismo video ya analizado → mismo resultado ── */
    try {
      var repetido = await buscarRepetido(window.MGL_SWING && window.MGL_SWING.hash);
      if (repetido) {
        console.log('%c[MGL] Este video ya fue analizado · se muestra el resultado guardado', 'color:#2dd4bf');
        var copia = JSON.parse(JSON.stringify(repetido));
        copia.__repetido = true;
        if (sm) copia.motor = { metricas: sm.metricas, vista: sm.vista };
        $('analysisLoading').classList.remove('visible');
        renderResults(copia);
        return;
      }
    } catch (e) { /* si falla, se analiza normalmente */ }

    var promptText = buildPromptText(ctx);

    /* ── Llamada al backend ── */
    analysisController = new AbortController();
    /* 4 min: con 9 imágenes el análisis puede pasar del minuto
       (el servidor permite hasta 300 s, ver vercel.json) */
    var timeout = setTimeout(function () {
      if (analysisController) analysisController.abort();
    }, 240000);
    var tituloCarga = document.querySelector('#analysisLoading h3');
    var tituloOriginal = tituloCarga ? tituloCarga.textContent : '';
    var avisoLargo = setTimeout(function () {
      if (tituloCarga) tituloCarga.textContent = 'Análisis a fondo en curso… puede tardar hasta 2 minutos';
    }, 40000);
    function restaurarTitulo() { clearTimeout(avisoLargo); if (tituloCarga) tituloCarga.textContent = tituloOriginal; }

    try {
      var response = await fetch('/api/coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: analysisController.signal,
        body: JSON.stringify({
          mode: 'swing',
          messages: [{ role: 'user', content: imageContent.concat([{ type: 'text', text: promptText }]) }]
        })
      });
      clearTimeout(timeout);
      restaurarTitulo();
      if (!response.ok) {
        var errSrv = null, etapa = null;
        try { var cuerpoErr = await response.json(); errSrv = cuerpoErr.error; etapa = cuerpoErr.etapa;
              console.error('[MGL] Respuesta de error del servidor:', cuerpoErr); } catch (e) {}
        var eh = new Error('HTTP ' + response.status);
        eh.status = response.status; eh.mensaje = errSrv; eh.etapa = etapa;
        throw eh;
      }

      var data = await response.json();
      if (data.mgl) console.log('%c[MGL] IA respondió en ' + (data.mgl.ms / 1000).toFixed(1) + ' s · esfuerzo ' +
        data.mgl.effort + ' · razonamiento ' + data.mgl.thinking, 'color:#2dd4bf;font-weight:bold', data.mgl.tokens);
      var raw = (data.content || []).map(function (c) { return c.text || ''; }).join('');
      var result = parseAnalysis(raw);
      if (!result || !Array.isArray(result.diagnosticos)) {
        console.error('[MGL] Respuesta ilegible · stop_reason=' + data.stop_reason + ' · texto:', raw.slice(0, 400));
        var ei = new Error('Respuesta inesperada');
        ei.mensaje = data.stop_reason === 'max_tokens'
          ? 'La respuesta de la IA llegó incompleta. Inténtalo de nuevo.'
          : 'La IA respondió en un formato que no pudimos leer. Inténtalo de nuevo.';
        ei.status = 'formato';
        throw ei;
      }

      /* Copia cruda, para poder inspeccionar en la consola */
      try { window.__crudo = JSON.parse(JSON.stringify(result)); } catch (e) {}

      /* Evaluación de los 8 componentes: siempre quedan los 8 */
      result.evaluacion = normalizeEvaluacion(result.evaluacion);

      /* Normalización de los diagnósticos narrados */
      var totalOriginal = result.diagnosticos.length;
      result.diagnosticos = result.diagnosticos
        .map(normalizeFinding)
        .filter(function (d) { return d !== null; })
        .slice(0, 3);

      if (!result.diagnosticos.length) {
        throw new Error('No se pudieron clasificar los diagnósticos');
      }
      if (result.diagnosticos.length < totalOriginal) {
        console.warn('[MGL] Se descartaron ' + (totalOriginal - result.diagnosticos.length) +
                     ' de ' + totalOriginal + ' diagnósticos');
      }

      /* v4 · el score ya no se pide ni se inventa. Si un modelo viejo lo
         manda igual, se descarta para que no vuelva a entrar por la puerta de atrás. */
      delete result.score;
      if (sm) result.motor = { metricas: sm.metricas, vista: sm.vista };
      window.__ultimo = result;

      console.log('%c[MGL] Evaluación de los 8 componentes', 'color:var(--c2dd4bf,#2dd4bf);font-weight:bold');
      console.table(result.evaluacion);

      console.log('%c[MGL] Diagnósticos narrados', 'color:var(--c2dd4bf,#2dd4bf);font-weight:bold');
      console.table(result.diagnosticos.map(function (d) {
        return {
          titulo:     d.titulo,
          componente: d.componente,
          pilar:      d.pilar,
          error:      d.error_tag,
          severidad:  d.severidad,
          drills:     d.drills.length
        };
      }));

      /* Firma compacta: sirve para comparar corridas de un vistazo */
      var firma = window.MGL_TAX.componentes.map(function (k) {
        return k.slice(0, 4) + ':' + result.evaluacion[k].slice(0, 3);
      }).join(' | ');
      console.log('%c[MGL] Firma → ' + firma, 'color:var(--c8a8a8a,#8a8a8a)');

      $('analysisLoading').classList.remove('visible');
      renderResults(result);
      saveToHistory(result);

    } catch (err) {
      clearTimeout(timeout);
      restaurarTitulo();
      $('analysisLoading').classList.remove('visible');
      $('questionnaireSection').classList.add('visible');
      /* v4.1: siempre se muestra la causa real y el código, para poder diagnosticar */
      var msg;
      if (err && err.name === 'AbortError') {
        msg = 'El análisis tardó demasiado o fue cancelado. Inténtalo de nuevo.';
      } else if (err && err.status === 504) {
        msg = 'El servidor tardó demasiado en responder (código 504). Inténtalo de nuevo.';
      } else if (err && err.mensaje) {
        msg = err.mensaje + (err.status ? ' (código ' + err.status + (err.etapa ? ' · ' + err.etapa : '') + ')' : '');
      } else if (err && err.status) {
        msg = 'Hubo un error al analizar el swing (código ' + err.status + '). Inténtalo de nuevo.';
      } else {
        msg = 'Hubo un error al analizar el swing. Revisa tu conexión e inténtalo de nuevo.' +
              (err && err.message ? ' (' + String(err.message).slice(0, 80) + ')' : '');
      }
      showStatus('consentHint', msg, 'error');
      console.error('[MGL] Error en analyzeSwing:', err);
    } finally {
      analysisController = null;
    }
  }


  /* ═════════════════════════════════════════════════════════════════════════
     BLOQUE 7b · FASE B — PERSISTENCIA EN SUPABASE
     Reemplaza el guardado en el navegador (localStorage) por guardado en la
     nube. Los 6 frames van a una carpeta privada de Storage.

     Cómo convive con el código existente:
       · getHistory()   → devuelve una copia en memoria (sincrónica, como antes)
       · saveToHistory()→ guarda en Supabase, sin bloquear la pantalla
       · loadHistory()  → recupera un análisis y firma las URLs de las imágenes
       · clearHistory() → borra en la nube, con confirmación
     Si no hay sesión iniciada, todo cae automáticamente a localStorage.
     ═════════════════════════════════════════════════════════════════════════ */

  var SB_URL  = 'https://yulpqupmftdjbepqiscs.supabase.co';
  var SB_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl1bHBxdXBtZnRkamJlcHFpc2NzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQxNDA0NjYsImV4cCI6MjA4OTcxNjQ2Nn0.e-8SEni5uxUoigXCkVM2VYm7UrHYxxVl7hPsUrZvYao';
  var BUCKET  = 'swing-frames';

  var _db = null;
  function db() {
    if (!_db && window.supabase && window.supabase.createClient) {
      /* v4.2 · si otro módulo ya creó un cliente, se reutiliza. Cada cliente
         nuevo abre su propio GoTrueClient sobre la misma llave de sesión, y
         Supabase avisa que eso puede dar comportamiento indefinido. */
      _db = window.sb || window.supabaseClient ||
            window.supabase.createClient(SB_URL, SB_ANON);
      if (!window.sb) window.sb = _db;
    }
    return _db;
  }

  /* Copia en memoria del historial. getHistory() lee de acá para no romper
     el código existente, que espera una respuesta inmediata. */
  var CACHE = [];
  var CACHE_LISTA = false;
  var MODO_NUBE = false;          // true si hay sesión y Supabase responde
  var HISTORIAL_ABIERTO = false;  // true mientras se ve un análisis del historial

  /* Perfil del jugador: mano dominante, hándicap, objetivo.
     Se carga una vez al iniciar y se usa en cada análisis. */
  var PERFIL = null;

  async function cargarPerfil() {
    var c = db(), u = await usuario();
    if (!c || !u) return null;
    try {
      var r = await c.from('profiles')
        .select('mano_dominante, handicap, anos_jugando, objetivo, frecuencia')
        .eq('id', u.id).maybeSingle();
      if (!r.error) PERFIL = r.data || {};
    } catch (e) {
      console.warn('[MGL] No se pudo leer el perfil. ¿Corriste mgl-setup.sql?');
    }
    return PERFIL;
  }

  async function usuario() {
    var c = db();
    if (!c) return null;
    try {
      var r = await c.auth.getSession();
      return (r.data && r.data.session) ? r.data.session.user : null;
    } catch (e) { return null; }
  }

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
  }

  function dataURLtoBlob(dataURL) {
    var partes = dataURL.split(',');
    var mime = partes[0].match(/:(.*?);/)[1];
    var bin = atob(partes[1]);
    var arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  }

  /* ── Historial local (respaldo cuando no hay sesión) ── */
  var LS_KEY = 'mgl_coach_history';
  function historialLocal() {
    try { return JSON.parse(localStorage.getItem(LS_KEY)) || []; } catch (e) { return []; }
  }
  function guardarLocal(result) {
    try {
      var h = historialLocal();
      h.unshift({
        date: Date.now(), score: null, resumen: result.resumen,
        nivel: result.nivel, evaluacion: result.evaluacion,
        diagnosticos: result.diagnosticos
      });
      localStorage.setItem(LS_KEY, JSON.stringify(h.slice(0, 10)));
    } catch (e) {}
  }


  /* ═══ GUARDAR UN ANÁLISIS EN LA NUBE ═══ */
  async function guardarEnNube(result, meta) {
    var c = db();
    var u = await usuario();
    if (!c || !u) { guardarLocal(result); return null; }

    var analysisId = uuid();

    /* 1 · Subir los 6 frames (si falla, el análisis se guarda igual) */
    var rutas = [];
    try {
      var subidas = (window.extractedFrames || []).map(function (dataURL, i) {
        var ruta = u.id + '/' + analysisId + '/frame-' + (i + 1) + '.jpg';
        rutas.push(ruta);
        return c.storage.from(BUCKET).upload(ruta, dataURLtoBlob(dataURL),
          { contentType: 'image/jpeg', upsert: true });
      });
      var res = await Promise.all(subidas);
      res.forEach(function (r) { if (r.error) throw r.error; });
    } catch (e) {
      console.warn('[MGL] No se pudieron subir los frames:', e.message || e);
      rutas = [];
    }

    /* 2 · El análisis */
    var sm = swingMotor();
    var fila = {
      id: analysisId,
      user_id: u.id,
      camera_angle: (typeof cameraAngle !== 'undefined' ? cameraAngle : 'face'),
      score: null,   /* v4 · columna conservada, sin dato */
      nivel: result.nivel,
      resumen: result.resumen,
      frame_paths: rutas,
      frame_times: (typeof frameTimes !== 'undefined' ? frameTimes : []),
      prompt_version: sm ? 'v5-motor' : 'v4-basico',
      input_handicap: (meta && meta.handicap) || null,
      input_problema: (meta && meta.problema) || null,
      input_objetivo: (meta && meta.objetivo) || null
    };
    /* Columnas nuevas (sql/swing_motor.sql). Si aún no existen, se reintenta sin ellas. */
    var extra = {
      video_hash: (window.MGL_SWING && window.MGL_SWING.hash) || null,
      motor_version: sm ? sm.version : null,
      metricas: sm ? sm.metricas : null,
      fases: sm ? { vista: sm.vista, vista_detectada: sm.vistaDetectada, fases: sm.fases,
                    tiempos: sm.tiempos, componentes: sm.componentes, calidad: sm.calidad } : null
    };
    var filaCompleta = {};
    Object.keys(fila).forEach(function (k) { filaCompleta[k] = fila[k]; });
    Object.keys(extra).forEach(function (k) { filaCompleta[k] = extra[k]; });

    var ins = await c.from('swing_analyses').insert(filaCompleta);
    if (ins.error && /column|schema cache/i.test(ins.error.message || '')) {
      console.warn('[MGL] Faltan las columnas del motor en swing_analyses (corre sql/swing_motor.sql). ' +
                   'Se guarda sin mediciones.');
      ins = await c.from('swing_analyses').insert(fila);
    }
    if (ins.error) {
      console.error('[MGL] Error al guardar el análisis:', ins.error.message);
      guardarLocal(result);
      return null;
    }

    /* 3 · Los 8 componentes.
       v4.1 · el modelo ya no devuelve la evaluación de los 8: desde v4 pide
       fallas. normalizeEvaluacion la rellenaba con "no_evaluable" y eso se
       estaba guardando como 8 filas basura en CADA análisis. Solo se guardan
       los componentes que traigan un estado real. */
    var estados = Object.keys(result.evaluacion || {}).filter(function (comp) {
      var v = result.evaluacion[comp];
      return v && v !== 'no_evaluable';
    }).map(function (comp) {
      return {
        analysis_id: analysisId, user_id: u.id,
        componente: comp, estado: result.evaluacion[comp]
      };
    });
    if (estados.length) {
      var e1 = await c.from('swing_component_states').insert(estados);
      if (e1.error) console.error('[MGL] Error al guardar componentes:', e1.error.message);
    }

    /* 4 · Las fallas narradas */
    var findings = (result.diagnosticos || []).map(function (d, i) {
      return {
        analysis_id: analysisId, user_id: u.id, orden: i,
        falla: d.falla || null,   /* v4.1 · faltaba: la columna existía vacía */
        componente: d.componente, pilar: d.pilar, error_tag: d.error_tag,
        severidad: d.severidad, titulo: d.titulo,
        puntos: (d.puntos && d.puntos.length) ? d.puntos : null,
        que_pasa: d.que_pasa, como_corregirlo: d.como_corregirlo,
        frame_ref: d.frame_ref
      };
    });
    if (findings.length) {
      var f = await c.from('swing_findings').insert(findings).select('id');
      /* v4.1 · si la base todavía no tiene la columna `falla` (falta correr
         sql/fallas-y-focos.sql), se reintenta sin ella en vez de perder el
         análisis completo. */
      if (f.error && /falla|column|schema cache/i.test(f.error.message || '')) {
        console.warn('[MGL] Falta la columna `falla` en swing_findings. ' +
                     'Corre sql/fallas-y-focos.sql. Se guarda sin ella.');
        f = await c.from('swing_findings')
                   .insert(findings.map(function (x) {
                     var y = {}; Object.keys(x).forEach(function (k) { if (k !== 'falla') y[k] = x[k]; });
                     return y;
                   })).select('id');
      }
      if (f.error) {
        console.error('[MGL] Error al guardar diagnósticos:', f.error.message);
      } else {
        /* 5 · Los drills sugeridos */
        var links = [];
        f.data.forEach(function (row, i) {
          ((result.diagnosticos[i] || {}).drills || []).forEach(function (dr, j) {
            links.push({ finding_id: row.id, drill_id: dr.id, orden: j });
          });
        });
        if (links.length) {
          var l = await c.from('finding_drills').insert(links);
          if (l.error) console.error('[MGL] Error al guardar drills:', l.error.message);
        }
      }
    }

    /* 6 · Refrescar la copia en memoria */
    CACHE.unshift({
      id: analysisId, date: Date.now(), score: null, resumen: result.resumen,
      nivel: result.nivel, evaluacion: result.evaluacion,
      diagnosticos: result.diagnosticos, frame_paths: rutas
    });
    if (typeof renderHistory === 'function') renderHistory();

    console.log('%c[MGL] ☁️ Análisis guardado en la nube · ' + analysisId,
                'color:#10b981;font-weight:bold');

    /* v4.2 · avisa que ya hay un análisis nuevo guardado. Lo escucha
       mgl-focos.js para revisar el foco. Si nadie escucha, no pasa nada. */
    try {
      window.dispatchEvent(new CustomEvent('mgl:analisis-guardado',
                                           { detail: { id: analysisId } }));
    } catch (e) {}

    return analysisId;
  }


  /* ═══ MEDICIONES DEL ÚLTIMO ANÁLISIS (para comparar número contra número) ═══
     Consulta aparte para que, si la columna aún no existe, el historial
     siga cargando normal. */
  async function medicionesAnteriores() {
    var c = db(), u = await usuario();
    if (!c || !u) return null;
    try {
      var r = await c.from('swing_analyses')
        .select('created_at, metricas, fases')
        .eq('user_id', u.id).not('metricas', 'is', null)
        .order('created_at', { ascending: false }).limit(1);
      if (r.error || !r.data || !r.data.length) return null;
      var a = r.data[0];
      return { fecha: a.created_at, metricas: a.metricas, vista: a.fases && a.fases.vista };
    } catch (e) { return null; }
  }

  /* ═══ ¿ESTE MISMO VIDEO YA SE ANALIZÓ? ═══ */
  async function buscarRepetido(hash) {
    if (!hash) return null;
    var c = db(), u = await usuario();
    if (!c || !u) return null;
    try {
      var r = await c.from('swing_analyses').select('id')
        .eq('user_id', u.id).eq('video_hash', hash)
        .order('created_at', { ascending: false }).limit(1);
      if (r.error || !r.data || !r.data.length) return null;
      if (!CACHE_LISTA) await cargarHistorial();
      var id = r.data[0].id;
      for (var i = 0; i < CACHE.length; i++) if (CACHE[i].id === id) return CACHE[i];
      return null;
    } catch (e) { return null; }
  }

  /* ═══ LEER EL HISTORIAL DESDE LA NUBE ═══ */
  async function cargarHistorial(limite) {
    var c = db();
    var u = await usuario();
    if (!c || !u) { MODO_NUBE = false; CACHE = historialLocal(); CACHE_LISTA = true; return CACHE; }

    var r = await c.from('swing_analyses')
      .select('id, created_at, score, nivel, resumen, frame_paths, frame_times, prompt_version, ' +
              'swing_component_states(componente, estado), ' +
              'swing_findings(orden, componente, pilar, error_tag, severidad, titulo, puntos, ' +
              'que_pasa, como_corregirlo, frame_ref, finding_drills(drill_id, orden))')
      .eq('user_id', u.id)
      .order('created_at', { ascending: false })
      .limit(limite || 50);

    if (r.error) {
      console.error('[MGL] No se pudo leer el historial:', r.error.message);
      MODO_NUBE = false; CACHE = historialLocal(); CACHE_LISTA = true; return CACHE;
    }

    MODO_NUBE = true;
    CACHE = (r.data || []).map(function (a) {
      var ev = {};
      (a.swing_component_states || []).forEach(function (s) { ev[s.componente] = s.estado; });

      var diags = (a.swing_findings || [])
        .sort(function (x, y) { return (x.orden || 0) - (y.orden || 0); })
        .map(function (f) {
          return {
            titulo: f.titulo, componente: f.componente, pilar: f.pilar,
            error_tag: f.error_tag, severidad: f.severidad, puntos: f.puntos || [],
            que_pasa: f.que_pasa, como_corregirlo: f.como_corregirlo,
            frame_ref: f.frame_ref,
            drills: (f.finding_drills || [])
              .sort(function (x, y) { return (x.orden || 0) - (y.orden || 0); })
              .map(function (fd) { return resolveDrill(fd.drill_id); })
              .filter(Boolean)
          };
        });

      return {
        id: a.id, date: new Date(a.created_at).getTime(), score: a.score,
        resumen: a.resumen, nivel: a.nivel,
        evaluacion: Object.keys(ev).length ? ev : null,
        diagnosticos: diags, frame_paths: a.frame_paths || [],
        prompt_version: a.prompt_version
      };
    });
    CACHE_LISTA = true;
    return CACHE;
  }


  /* ═══ FIRMAR LAS URLs DE LAS IMÁGENES (el bucket es privado) ═══ */
  async function firmarFrames(rutas) {
    var c = db();
    if (!c || !rutas || !rutas.length) return [];
    try {
      var r = await c.storage.from(BUCKET).createSignedUrls(rutas, 3600);
      if (r.error) { console.warn('[MGL] No se pudieron firmar las imágenes'); return []; }
      return r.data.map(function (x) { return x.signedUrl; });
    } catch (e) { return []; }
  }


  /* ═══ MIGRAR EL HISTORIAL VIEJO DEL NAVEGADOR ═══ */
  async function migrarHistorialLocal() {
    if (localStorage.getItem('mgl_migrado_v3') === '1') return;
    var c = db();
    var u = await usuario();
    if (!c || !u) return;

    var viejos = historialLocal();
    if (!viejos.length) { localStorage.setItem('mgl_migrado_v3', '1'); return; }

    console.log('[MGL] Migrando ' + viejos.length + ' análisis del navegador a la nube…');
    var migrados = 0;

    for (var i = 0; i < viejos.length; i++) {
      var it = viejos[i];
      var aid = uuid();

      var ins = await c.from('swing_analyses').insert({
        id: aid, user_id: u.id,
        created_at: new Date(it.date || Date.now()).toISOString(),
        camera_angle: 'face', score: it.score == null ? null : it.score, nivel: it.nivel || 'intermedio',
        resumen: it.resumen || '', frame_paths: [], frame_times: [],
        prompt_version: it.evaluacion ? 'v2-migrado' : 'v1-migrado'
      });
      if (ins.error) continue;

      if (it.evaluacion) {
        var est = Object.keys(it.evaluacion).map(function (k) {
          return { analysis_id: aid, user_id: u.id, componente: k, estado: it.evaluacion[k] };
        });
        if (est.length) await c.from('swing_component_states').insert(est);
      }

      var ds = (it.diagnosticos || []).map(function (d, j) {
        var dr = (d.drills && d.drills[0]) ||
                 ((d.drills_recomendados || []).map(resolveDrill).filter(Boolean)[0]);
        var comp = d.componente || (dr && dr.c) || 'postura';
        return {
          analysis_id: aid, user_id: u.id, orden: j,
          componente: comp,
          /* También acá el pilar sale de la tabla fija, no del drill */
          pilar: MGL_TAX.pilarDe[comp] || d.pilar || null,
          error_tag: d.error_tag || (dr && dr.e && dr.e[0]) || null,
          severidad: ['alta','media','baja'].indexOf(d.severidad) >= 0 ? d.severidad : 'media',
          titulo: d.titulo || 'Diagnóstico',
          que_pasa: d.que_pasa || null, como_corregirlo: d.como_corregirlo || null,
          frame_ref: null
        };
      });
      if (ds.length) await c.from('swing_findings').insert(ds);
      migrados++;
    }

    localStorage.setItem('mgl_migrado_v3', '1');
    console.log('%c[MGL] ☁️ Migrados ' + migrados + ' análisis. Los antiguos quedan marcados ' +
                'como "migrado" y se excluyen de las tendencias.', 'color:#10b981');
  }


  /* ═══ FUNCIONES QUE REEMPLAZAN A LAS DEL HTML ═══ */

  function getHistoryPatched() {
    return CACHE;
  }

  function saveToHistoryPatched(result) {
    var $ = function (id) { return document.getElementById(id); };
    var meta = {
      handicap: ($('qHandicap') || {}).value || null,
      problema: ($('qProblema') || {}).value || null,
      objetivo: ($('qObjetivo') || {}).value || null
    };
    /* No bloquea la pantalla: si falla, el usuario igual ve su análisis */
    guardarEnNube(result, meta).catch(function (e) {
      console.error('[MGL] Falló el guardado en la nube:', e);
      guardarLocal(result);
    });
  }

  async function loadHistoryPatched(i) {
    var item = CACHE[i];
    if (!item) return;
    var $ = function (id) { return document.getElementById(id); };

    HISTORIAL_ABIERTO = true;

    /* Recupera las imágenes guardadas, si las hay */
    window.extractedFrames = await firmarFrames(item.frame_paths);
    window.frameTimes = [];
    /* Etiquetas según de qué versión es el análisis guardado */
    if (window.extractedFrames.length === 9 && window.MGL_MOTOR) {
      window.FRAME_LABELS = window.MGL_MOTOR.fases.slice()
        .sort(function (a, b) { return a.orden - b.orden; })
        .map(function (f) { return f.etiqueta; });
    } else {
      window.FRAME_LABELS = ['Setup/Address', 'Takeaway', 'Top del backswing',
                             'Transición/Downswing', 'Impacto', 'Follow-through'];
    }

    $('uploadSection').style.display = 'none';
    if ($('recordGuide')) $('recordGuide').style.display = 'none';
    var sel = document.querySelector('.angle-selector');
    if (sel) sel.style.display = 'none';
    $('questionnaireSection').classList.remove('visible');

    renderResults(item);
  }

  async function clearHistoryPatched() {
    if (!confirm('¿Seguro que quieres borrar TODOS tus análisis?\n\n' +
                 'Esto elimina también las imágenes guardadas y no se puede deshacer.')) return;

    var c = db();
    var u = await usuario();

    if (c && u) {
      /* Borra las imágenes */
      try {
        var todas = [];
        CACHE.forEach(function (a) { (a.frame_paths || []).forEach(function (p) { todas.push(p); }); });
        if (todas.length) await c.storage.from(BUCKET).remove(todas);
      } catch (e) { console.warn('[MGL] No se pudieron borrar todas las imágenes'); }

      /* Borra los análisis (el resto se borra en cascada) */
      var r = await c.from('swing_analyses').delete().eq('user_id', u.id);
      if (r.error) { console.error('[MGL] Error al borrar:', r.error.message); alert('No se pudo borrar el historial.'); return; }
    }

    try { localStorage.removeItem(LS_KEY); } catch (e) {}
    CACHE = [];
    if (typeof renderHistory === 'function') renderHistory();
    console.log('[MGL] Historial borrado');
  }

  /* Al ver un análisis del historial no hay video que reposicionar */
  function seekPreviewPatched(idx) {
    if (HISTORIAL_ABIERTO) return;
    if (typeof window.__seekPreviewOriginal === 'function') window.__seekPreviewOriginal(idx);
  }

  /* Al iniciar un análisis nuevo, salimos del modo historial */
  function marcarAnalisisNuevo() { HISTORIAL_ABIERTO = false; }


  /* ═════════════════════════════════════════════════════════════════════════
     BLOQUE 8 · INSTALACIÓN + AUTOTEST
     ═════════════════════════════════════════════════════════════════════════ */

  function instalar() {
    injectCSS();

    var errores = [];
    var avisos  = [];

    /* ── Dependencias que deben existir en coach-ai.html ── */
    if (typeof window.resolveDrill !== 'function')
      errores.push('resolveDrill() no existe — el archivo se está cargando antes del script principal');
    if (typeof window.DRILLS_CATALOG === 'undefined')
      errores.push('DRILLS_CATALOG no existe — ¿estás en coach-ai.html?');
    if (typeof window.renderResults !== 'function')
      errores.push('renderResults() original no encontrada');
    if (typeof window.analyzeSwing !== 'function')
      errores.push('analyzeSwing() original no encontrada');
    if (typeof window.catalogForPrompt !== 'function')
      errores.push('catalogForPrompt() no encontrada');

    /* ── Reemplazo de funciones ── */
    var depsOK = (errores.length === 0);
    if (depsOK) {
      window.renderResults = renderResultsPatched;
      window.analyzeSwing  = analyzeSwingPatched;

      /* ── FASE B · persistencia ── */
      window.__seekPreviewOriginal = window.seekPreview;
      window.getHistory    = getHistoryPatched;
      window.saveToHistory = saveToHistoryPatched;
      window.loadHistory   = loadHistoryPatched;
      window.clearHistory  = clearHistoryPatched;
      window.seekPreview   = seekPreviewPatched;

      /* El botón "Analizar mi swing" sale del modo historial */
      var btn = document.getElementById('qAnalyzeBtn');
      if (btn) btn.addEventListener('click', marcarAnalisisNuevo, true);
      var btn2 = document.getElementById('qSkipBtn');
      if (btn2) btn2.addEventListener('click', marcarAnalisisNuevo, true);
    }

    /* ── Test 1: validación directa ── */
    var t1 = normalizeFinding({
      titulo: 'Cara abierta al impacto',
      componente: 'cara', pilar: 'WC', error_tag: 'slice', severidad: 'alta',
      que_pasa: 'x', como_corregirlo: 'y', frame_referencia: 5,
      drills_recomendados: ['cara-01']
    });
    var ok1 = !!(t1 && t1.componente === 'cara' && t1.pilar === 'WC' &&
                 t1.error_tag === 'slice' && t1.severidad === 'alta' && t1.frame_ref === 5);
    if (!ok1) errores.push('Test 1 (validación directa) falló');

    /* ── Test 2: rescate desde el drill ── */
    var t2 = normalizeFinding({
      titulo: 'Algo raro', componente: 'inventado', pilar: 'XX', error_tag: 'nada',
      drills_recomendados: ['cara-01']
    });
    var ok2 = !!(t2 && t2.componente === 'cara');
    if (!ok2) errores.push('Test 2 (rescate desde drill) falló');

    /* ── Test 3: descarte de basura ── */
    var t3 = normalizeFinding({ titulo: 'Sin nada', componente: 'zzz', drills_recomendados: ['no-existe'] });
    var ok3 = (t3 === null);
    if (!ok3) errores.push('Test 3 (descarte) falló');

    /* ── Test 4: taxonomía completa ── */
    var ok4 = MGL_TAX.componentes.length === 8 && MGL_TAX.pilares.length === 4 &&
              MGL_TAX.errores.length === 10 &&
              Object.keys(MGL_TAX.pilarDe).length === 8;
    if (!ok4) errores.push('Test 4 (taxonomía) falló');

    /* ── Test 5: el prompt incluye la taxonomía ── */
    var ok5 = false;
    try {
      var p = buildPromptText('');
      ok5 = p.indexOf('TAXONOMÍA OBLIGATORIA') > -1 &&
            p.indexOf('"componente"') > -1 &&
            p.indexOf('error_tag') > -1;
    } catch (e) { }
    if (!ok5) avisos.push('No se pudo verificar el prompt (revisa que DRILLS_CATALOG esté cargado)');

    /* ── Test 7: las viñetas se validan y recortan ── */
    var t7 = normalizeFinding({
      titulo: 'Prueba', componente: 'cara',
      puntos: ['La cara llega abierta al impacto', 'x', '', 'La bola sale a la derecha',
               'La cara llega abierta al impacto', 'Cuarta viñeta que sobra porque el máximo es tres'],
      drills_recomendados: ['cara-01']
    });
    var ok7 = !!(t7 && t7.puntos.length === 3 && t7.puntos[0].indexOf('abierta') > -1);
    if (!ok7) errores.push('Test 7 (viñetas) falló · quedaron ' + (t7 ? t7.puntos.length : 0));

    /* ── Test 8: el prompt pide viñetas y contempla la mano dominante ── */
    var ok8 = false;
    try {
      var pp = buildPromptText('');
      ok8 = pp.indexOf('"puntos"') > -1 && pp.indexOf('VIÑETAS') > -1;
    } catch (e) {}
    if (!ok8) avisos.push('No se pudo verificar que el prompt pida viñetas');

    /* ── Test 6: el pilar sale de la tabla fija, no del drill ──
       drill-path-07 declara ["WC","KS"]: antes esto devolvía WC para un
       hallazgo de path. Ahora debe devolver KS. */
    var t6 = normalizeFinding({
      titulo: 'Path hacia adentro', componente: 'path', pilar: 'ZZ',
      drills_recomendados: ['path-07']
    });
    var ok6 = !!(t6 && t6.pilar === 'KS');
    if (!ok6) errores.push('Test 6 (pilar desde la tabla fija) falló');

    /* ── Reporte ── */
    var linea = '════════════════════════════════════════════';
    if (errores.length === 0) {
      console.log('%c' + linea, 'color:var(--c2dd4bf,#2dd4bf)');
      console.log('%c  MyGolfLab · FASE A v' + VERSION + ' — INSTALADA CORRECTAMENTE',
                  'color:var(--c2dd4bf,#2dd4bf);font-weight:bold;font-size:13px');
      console.log('%c' + linea, 'color:var(--c2dd4bf,#2dd4bf)');
      console.log('%c  ✅ Taxonomía cargada (8 componentes · 4 pilares · 10 errores)', 'color:#10b981');
      console.log('%c  ✅ Tabla fija componente → pilar activa',                       'color:#10b981');
      console.log('%c  ✅ normalizeFinding() disponible',                                'color:#10b981');
      console.log('%c  ✅ renderResults() reemplazada',                                  'color:#10b981');
      console.log('%c  ✅ analyzeSwing() reemplazada',                                   'color:#10b981');
      console.log('%c  ✅ Prompt con taxonomía activo',                                  'color:#10b981');
      console.log('%c  ✅ 6 de 6 tests internos pasaron',                                'color:#10b981');
      console.log('%c  ✅ Viñetas cortas activas',                                       'color:#10b981');
      avisos.forEach(function (a) { console.warn('  ⚠️ ' + a); });
      console.log('%c' + linea, 'color:var(--c2dd4bf,#2dd4bf)');
      window.MGL_FASE_A_OK = true;
    } else {
      console.log('%c' + linea, 'color:#ef4444');
      console.log('%c  MyGolfLab · FASE A — NO SE PUDO INSTALAR',
                  'color:#ef4444;font-weight:bold;font-size:13px');
      console.log('%c' + linea, 'color:#ef4444');
      errores.forEach(function (e) { console.error('  ❌ ' + e); });
      console.log('%c' + linea, 'color:#ef4444');
      console.log('%c  Copia TODO este bloque rojo y envíalo para diagnóstico.', 'color:#ef4444');
      window.MGL_FASE_A_OK = false;
    }

    /* ═══ FASE B · conectar con la nube ═══
       Corre siempre que las dependencias estén bien, aunque algún test
       interno haya fallado: el historial no debe quedarse sin guardar. */
    if (!depsOK) return;

    (async function () {
      if (!db()) {
        console.warn('%c  ⚠️ Supabase no disponible — el historial queda en el navegador',
                     'color:#f59e0b');
        CACHE = historialLocal(); CACHE_LISTA = true;
        if (typeof renderHistory === 'function') renderHistory();
        return;
      }

      var u = await usuario();
      if (!u) {
        console.warn('%c  ⚠️ Sin sesión iniciada — el historial queda en el navegador',
                     'color:#f59e0b');
        CACHE = historialLocal(); CACHE_LISTA = true;
        if (typeof renderHistory === 'function') renderHistory();
        return;
      }

      await cargarPerfil();
      if (PERFIL && (PERFIL.mano_dominante === 'diestro' || PERFIL.mano_dominante === 'zurdo')) {
        console.log('%c  ✅ Mano dominante: ' + PERFIL.mano_dominante +
                    ' — el análisis la va a tener en cuenta', 'color:#10b981');
      } else {
        console.warn('%c  ⚠️ Falta la mano dominante. Complétala en el dashboard: sin ese dato ' +
                     'la IA no puede afirmar direcciones con seguridad.', 'color:#f59e0b');
      }

      try { await migrarHistorialLocal(); }
      catch (e) { console.warn('[MGL] Migración omitida:', e); }

      await cargarHistorial(50);
      if (typeof renderHistory === 'function') renderHistory();

      if (MODO_NUBE) {
        console.log('%c  ☁️  FASE B ACTIVA · historial en la nube · ' +
                    CACHE.length + ' análisis guardados',
                    'color:#10b981;font-weight:bold');
        console.log('%c  Ya puedes analizar un swing. Deja esta consola abierta.',
                    'color:var(--c8a8a8a,#8a8a8a)');
        window.MGL_FASE_B_OK = true;
      } else {
        console.warn('%c  ⚠️ No se pudo leer de Supabase. ¿Corriste el SQL de la Fase B?',
                     'color:#f59e0b');
        window.MGL_FASE_B_OK = false;
      }
    })();
  }

  /* Espera a que el documento esté listo (por si el script se carga en el head) */
  if (typeof document !== 'undefined' && document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', instalar);
  } else {
    instalar();
  }

  /* Expuesto por si hace falta reinstalar manualmente desde la consola */
  window.MGL_REINSTALAR = instalar;

})();
