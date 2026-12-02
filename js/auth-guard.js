/* ═══════════════════════════════════════════════════════════════════════════
   MyGolfLab · Guardia de sesión
   Archivo: /js/auth-guard.js
   Versión: 1.2 · 2026-12-02

   QUÉ CAMBIÓ EN LA 1.2
   1. Dos planes: Plan Base (`base`) y Plan Pro (`pro`). Se dejan de aceptar
      `basico` y `elite`, que ya no existen.
   2. Tres niveles en vez de dos, con data-require:
        login  · basta con tener sesión iniciada
        plan   · cualquiera de los dos planes, con la fecha vigente
        pro    · solo el Plan Pro, con la fecha vigente
   3. Ya no manda a /es/upgrade.html, que NO EXISTE: quien no tiene plan
      vigente terminaba en una página de error. Ahora va al bloque del plan
      dentro del perfil, que es donde se resuelve.
   ═══════════════════════════════════════════════════════════════════════════
   Versión anterior: 1.1 · 2026-07-30

   QUÉ CAMBIÓ RESPECTO A LA VERSIÓN ANTERIOR
   1. El plan Elite ahora pasa el control. Antes se comparaba contra 'pro'
      exacto, así que un usuario Elite —el plan más caro— rebotaba a la
      página de upgrade y no podía entrar ni a Coach IA ni a Training Lab.
   2. El plan se compara sin distinguir mayúsculas ni espacios sobrantes.
      Si en la base quedó guardado "Pro" o " pro ", igual funciona.
   3. Si el usuario no tiene fila en la tabla profiles, ya no se cae: avisa
      en la consola y lo trata como plan básico.
   4. Al redirigir a upgrade se conserva la página de origen, para poder
      devolver al jugador donde estaba después de pagar.
   ═══════════════════════════════════════════════════════════════════════════ */
(async () => {
  const SUPABASE_URL = 'https://yulpqupmftdjbepqiscs.supabase.co';
  const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl1bHBxdXBtZnRkamJlcHFpc2NzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQxNDA0NjYsImV4cCI6MjA4OTcxNjQ2Nn0.e-8SEni5uxUoigXCkVM2VYm7UrHYxxVl7hPsUrZvYao';

  const script = document.currentScript;
  const required = script?.getAttribute('data-require') || 'auth';
  const LOGIN_URL = '/es/login.html';
  /* El bloque del plan vive dentro del perfil. Antes esto apuntaba a
     /es/upgrade.html, una página que nunca se creó. El ancla va DESPUÉS de la
     consulta: al revés, "?redirect=" quedaba dentro del fragmento. */
  const PLAN_URL = '/es/profile.html';
  const PLAN_ANCLA = '#plan';
  const CURRENT = window.location.pathname;

  function irAlPlan() {
    window.location.href = PLAN_URL + '?redirect=' + encodeURIComponent(CURRENT) + PLAN_ANCLA;
  }

  /* Los dos planes que existen */
  const PLANES = ['base', 'pro'];

  /* Qué planes satisfacen cada nivel de data-require */
  const NIVELES = {
    plan: PLANES,      // cualquiera de los dos
    pro:  ['pro']      // solo el de arriba
  };

  function normalizarPlan(valor) {
    return String(valor || '')
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  // Esperar al DOM antes de insertar overlay
  const init = async () => {
    const overlay = document.createElement('div');
    overlay.id = 'auth-checking';
    overlay.style.cssText = `
      position:fixed;inset:0;background:var(--c0a0a0a,#0a0a0a);
      display:flex;align-items:center;justify-content:center;
      z-index:99999;
    `;
    overlay.innerHTML = `
      <div style="text-align:center;color:#fff;font-family:'Barlow Condensed',sans-serif;">
        <div style="font-size:1.2rem;letter-spacing:0.1em;opacity:0.6;">VERIFICANDO ACCESO...</div>
      </div>
    `;
    document.body.appendChild(overlay);

    const { createClient } = window.supabase;
    const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

    try {
      const { data: { session } } = await client.auth.getSession();

      if (!session) {
        window.location.href = `${LOGIN_URL}?redirect=${encodeURIComponent(CURRENT)}`;
        return;
      }

      /* v1.2 · "login" significa lo mismo que "auth": basta con tener sesión.
         Antes solo se reconocía "auth", así que training.html, que usa
         data-require="login", caía en el control de plan y exigía pro o elite
         sin que nadie lo hubiera decidido. */
      if (required === 'auth' || required === 'login') {
        overlay.remove();
        return;
      }

      /* maybeSingle en vez de single: si el usuario todavía no tiene fila en
         profiles, devuelve null en vez de lanzar un error. */
      const { data: profile, error } = await client
        .from('profiles')
        .select('plan, pro_expires_at')
        .eq('id', session.user.id)
        .maybeSingle();

      if (error) {
        console.error('Auth guard · no se pudo leer el perfil:', error.message);
        irAlPlan();
        return;
      }

      if (!profile) {
        console.warn('Auth guard · el usuario ' + session.user.id +
                     ' no tiene fila en la tabla profiles. Se trata como plan básico.');
        irAlPlan();
        return;
      }

      const plan = normalizarPlan(profile.plan);
      /* Un nivel desconocido en data-require se trata como el más exigente,
         para que una errata de escritura no abra una página por accidente. */
      const aceptados = NIVELES[required] || NIVELES.pro;
      const planConAcceso = aceptados.includes(plan);
      const vigente = !profile.pro_expires_at ||
                      new Date(profile.pro_expires_at) > new Date();

      if (!planConAcceso || !vigente) {
        irAlPlan();
        return;
      }

      overlay.remove();

    } catch (err) {
      console.error('Auth guard error:', err);
      window.location.href = LOGIN_URL;
    }
  };

  // Esperar al body
  if (document.body) {
    init();
  } else {
    document.addEventListener('DOMContentLoaded', init);
  }
})();
