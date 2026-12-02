/* ═══════════════════════════════════════════════════════════════════════════
   CoachYard · Compras dentro de la app (Apple) vía RevenueCat
   Archivo: /js/cy-iap.js
   Versión: 1.1 · 2026-12-02 (llave puesta + solo desde el build 26 de la app)

   Solo funciona dentro de la app de iPhone/iPad a partir del build MIN_BUILD
   (versión 1.3). El build 25 (versión 1.2) ya trae el plugin de RevenueCat,
   pero se envió a Apple sin compras: por eso se mira el número de build y no
   solo si el plugin existe. En la web o en una versión antigua de la app,
   CY_IAP.disponible() = false y no se muestra nada de compras.

   El número de build se pide al plugin App de Capacitor apenas carga la página
   y se guarda en sessionStorage. Las páginas que necesitan la respuesta antes
   de pintar usan CY_IAP.preparar() (Promise) o escuchan el evento
   'cy-iap-listo' en document.

   Para activarlo hay que pegar la llave PÚBLICA de iOS de RevenueCat abajo
   (RevenueCat → Project → API keys → "App specific keys" → appl_...).
   Es pública: está hecha para ir dentro de la app.

   Ofertas en RevenueCat:
     default  → cy_starter_mensual, cy_pro_mensual, cy_proplus_mensual
     fundador → cy_starter_fundador, cy_pro_fundador, cy_proplus_fundador

   API:
     CY_IAP.preparar()                → Promise<true/false> (espera el número de build)
     CY_IAP.disponible()              → true/false
     CY_IAP.iniciar(userId)           → Promise (configura RevenueCat con el id de Supabase)
     CY_IAP.planes(esFundador)        → Promise<[{ id, plan, nombre, precio, periodo, paquete }]>
     CY_IAP.comprar(paquete)          → Promise<{ ok, cancelado, error }>
     CY_IAP.restaurar()               → Promise<{ ok, activo }>
     CY_IAP.canjearCodigo()           → abre la hoja de Apple para códigos de oferta

   Sin template literals.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  if (window.CY_IAP) return;

  var RC_IOS_KEY = 'appl_GpLlrTFRgeOFYIiYlWCjRJRGqAU';   // llave pública de iOS de RevenueCat (proyecto CoachYard)
  var ENTITLEMENT = 'coachyard';
  var MIN_BUILD = 26;   // primer build con compras de Apple (versión 1.3). El 25 es la 1.2.
  var BUILD_KEY = 'cy-app-build';

  var NOMBRES = { starter: 'Starter', pro: 'Pro', pro_plus: 'Pro+' };
  var ORDEN = { starter: 1, pro: 2, pro_plus: 3 };
  var listo = null;

  function plugin() {
    var cap = window.Capacitor;
    if (!cap && window.top !== window) { try { cap = window.top.Capacitor; } catch (e) {} }
    return (cap && cap.Plugins && cap.Plugins.Purchases) || null;
  }
  function esIOS() {
    try {
      var cap = capacitor();
      if (cap && cap.getPlatform) return cap.getPlatform() === 'ios';
      if (window.CY_PLAN && CY_PLAN.enIOSApp) return CY_PLAN.enIOSApp();
      return document.documentElement.classList.contains('en-ios');
    } catch (e) { return false; }
  }

  function capacitor() {
    var cap = window.Capacitor;
    if (!cap && window.top !== window) { try { cap = window.top.Capacitor; } catch (e) {} }
    return cap || null;
  }

  // ── Número de build de la app (CFBundleVersion) ──
  var build = null;
  try { var g = sessionStorage.getItem(BUILD_KEY); if (g) build = Number(g) || null; } catch (e) {}

  function buildOk() { return !!(build && build >= MIN_BUILD); }

  var preparando = null;
  function preparar() {
    if (preparando) return preparando;
    preparando = new Promise(function (ok) {
      if (build || !esIOS()) { ok(disponible()); return; }
      var cap = capacitor();
      var App = cap && cap.Plugins && cap.Plugins.App;
      if (!App || !App.getInfo) { ok(false); return; }
      var listo = false;
      var t = setTimeout(function () { if (!listo) { listo = true; ok(false); } }, 3000);
      App.getInfo().then(function (info) {
        build = Number(info && info.build) || null;
        try { if (build) sessionStorage.setItem(BUILD_KEY, String(build)); } catch (e) {}
      }).catch(function () {}).then(function () {
        if (listo) return;
        listo = true; clearTimeout(t);
        var d = disponible();
        try { document.dispatchEvent(new CustomEvent('cy-iap-listo', { detail: { disponible: d } })); } catch (e) {}
        ok(d);
      });
    });
    return preparando;
  }

  function disponible() { return !!(RC_IOS_KEY && esIOS() && plugin() && buildOk()); }

  function planDe(id) {
    id = String(id || '').toLowerCase();
    if (id.indexOf('proplus') >= 0) return 'pro_plus';
    if (id.indexOf('starter') >= 0) return 'starter';
    if (id.indexOf('pro') >= 0) return 'pro';
    return null;
  }

  function iniciar(userId) {
    if (!disponible()) return Promise.reject(new Error('Compras no disponibles'));
    if (listo) return listo;
    var P = plugin();
    listo = P.configure({ apiKey: RC_IOS_KEY, appUserID: userId })
      .catch(function () { return P.logIn({ appUserID: userId }); })
      .then(function () { return true; });
    return listo;
  }

  // "2 semanas", "1 mes", "15 días"
  function duracion(n, unidad) {
    n = Number(n) || 1;
    var u = String(unidad || '').toUpperCase();
    var t = { DAY: ['día', 'días'], WEEK: ['semana', 'semanas'], MONTH: ['mes', 'meses'], YEAR: ['año', 'años'] }[u] || ['', ''];
    return n + ' ' + (n === 1 ? t[0] : t[1]);
  }

  function planes(esFundador) {
    var P = plugin();
    return P.getOfferings().then(function (o) {
      var oferta = (esFundador && o && o.all && o.all.fundador) || (o && o.current);
      var lista = ((oferta && oferta.availablePackages) || []).map(function (p) {
        var prod = p.product || {};
        var plan = planDe(prod.identifier);
        return {
          id: prod.identifier,
          plan: plan,
          nombre: NOMBRES[plan] || prod.title,
          precio: prod.priceString,
          periodo: /ANNUAL/i.test(p.packageType) ? 'año' : 'mes',
          prueba: prod.introPrice && Number(prod.introPrice.price) === 0
            ? duracion(prod.introPrice.periodNumberOfUnits, prod.introPrice.periodUnit)
            : null,
          paquete: p
        };
      }).filter(function (x) { return !!x.plan; });
      lista.sort(function (a, b) { return (ORDEN[a.plan] || 9) - (ORDEN[b.plan] || 9); });
      return lista;
    });
  }

  function comprar(paquete) {
    var P = plugin();
    return P.purchasePackage({ aPackage: paquete }).then(function () {
      return { ok: true };
    }).catch(function (e) {
      var cancelado = !!(e && (e.userCancelled || e.code === '1' || /cancel/i.test(String(e.message || ''))));
      return { ok: false, cancelado: cancelado, error: e && e.message };
    });
  }

  function restaurar() {
    var P = plugin();
    return P.restorePurchases().then(function (r) {
      var info = (r && r.customerInfo) || r || {};
      var act = info.entitlements && info.entitlements.active && info.entitlements.active[ENTITLEMENT];
      return { ok: true, activo: !!act };
    }).catch(function (e) { return { ok: false, error: e && e.message }; });
  }

  function canjearCodigo() {
    var P = plugin();
    if (P && P.presentCodeRedemptionSheet) return P.presentCodeRedemptionSheet();
    return Promise.resolve();
  }

  window.CY_IAP = {
    preparar: preparar,
    disponible: disponible,
    iniciar: iniciar,
    planes: planes,
    comprar: comprar,
    restaurar: restaurar,
    canjearCodigo: canjearCodigo
  };

  // Pide el número de build apenas carga (en la web no hace nada)
  if (esIOS()) preparar();
})();
