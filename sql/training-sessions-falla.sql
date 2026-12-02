-- ───────────────────────────────────────────────────────────────────────────
-- El resultado de un drill sabe de qué sesión es y contra qué falla se hizo
-- Aplicado el 2026-12-02 en el proyecto yulpqupmftdjbepqiscs
--
-- 1 · DE QUÉ SESIÓN ES
--     La columna sesion_id ya existía. Lo que faltaba es el índice: la
--     pregunta "qué drills hiciste en esta sesión" se va a hacer cada vez que
--     alguien abra una sesión del historial.
--
-- 2 · CONTRA QUÉ FALLA SE HIZO
--     `componente` viene de la taxonomía vieja de 8 componentes, que
--     reemplazamos por las 21 fallas. Un drill hecho hoy se etiqueta con la
--     falla del foco vigente, que es lo que permite responder "cuántas
--     sesiones llevas con este foco".
--     `componente` se queda porque tiene filas históricas; deja de escribirse.
-- ───────────────────────────────────────────────────────────────────────────

alter table public.training_sessions
  add column if not exists falla text;

create index if not exists training_sessions_sesion_idx
  on public.training_sessions (sesion_id)
  where sesion_id is not null;

create index if not exists training_sessions_user_fecha_idx
  on public.training_sessions (user_id, created_at desc);

comment on column public.training_sessions.falla is
  'La falla del foco vigente cuando se hizo el drill. Reemplaza a componente.';
comment on column public.training_sessions.componente is
  'Taxonomía vieja de 8 componentes. Solo filas históricas: ya no se escribe.';
