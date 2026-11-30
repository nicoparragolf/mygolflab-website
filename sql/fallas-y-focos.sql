-- ═══════════════════════════════════════════════════════════════════════════
-- MyGolfLab · Paso 4 de la migración a fallas
-- Archivo: sql/fallas-y-focos.sql
--
-- QUÉ HACE
--   1. Deja que swing_analyses.score pueda quedar vacío. El puntaje de 1 a 100
--      se elimina del producto, pero la columna no se borra todavía: así los
--      análisis viejos no pierden su dato y nada se rompe si algo aún la lee.
--   2. Agrega la columna `falla` a swing_findings y deja `componente` opcional.
--      Las dos conviven mientras dure la migración.
--   3. Crea la tabla `swing_focos`: la falla que el jugador está trabajando,
--      desde cuándo, hasta cuándo y en qué estado. Hoy el foco no existe como
--      dato: se deduce del último análisis, así que puede cambiar solo.
--
-- CÓMO SE CORRE
--   Supabase → SQL Editor → pegar todo → Run.
--   Se puede correr más de una vez sin problema: todo está protegido con
--   IF NOT EXISTS. No borra nada ni toca ninguna fila existente.
--
-- IMPORTANTE: correr esto ANTES de publicar el cambio de código del paso 3.
-- ═══════════════════════════════════════════════════════════════════════════

begin;

-- ───────────────────────────────────────────────────────────────────────────
-- 1 · El puntaje deja de ser obligatorio
-- ───────────────────────────────────────────────────────────────────────────
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'swing_analyses' and column_name = 'score'
  ) then
    alter table public.swing_analyses alter column score drop not null;
  end if;
end $$;

-- ───────────────────────────────────────────────────────────────────────────
-- 2 · swing_findings: la falla con nombre propio
--     `falla` es texto libre a propósito. La lista válida vive en
--     /js/taxonomy.js y la valida el navegador. Si fuera un enum, cada vez
--     que Nico agregue o saque una falla habría que migrar la base.
-- ───────────────────────────────────────────────────────────────────────────
alter table public.swing_findings add column if not exists falla text;

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'swing_findings'
      and column_name = 'componente' and is_nullable = 'NO'
  ) then
    alter table public.swing_findings alter column componente drop not null;
  end if;
end $$;

create index if not exists swing_findings_falla_idx on public.swing_findings (falla);

-- ───────────────────────────────────────────────────────────────────────────
-- 3 · swing_focos · la falla que el jugador está trabajando
-- ───────────────────────────────────────────────────────────────────────────
create table if not exists public.swing_focos (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade,

  falla           text not null,          -- id de /js/taxonomy.js
  pilar           text,                   -- GF · KS · WC · BT

  estado          text not null default 'en_curso',
  -- en_curso  · es el foco de hoy
  -- pausado   · se cambió a otro foco, se puede retomar
  -- corregido · la medición quedó en rango en 3 análisis, en días distintos
  -- abandonado· el jugador lo descartó

  fecha_inicio    timestamptz not null default now(),
  fecha_cierre    timestamptz,

  analisis_inicio uuid references public.swing_analyses(id) on delete set null,
  analisis_cierre uuid references public.swing_analyses(id) on delete set null,

  -- Para la regla de cierre y para la pantalla "Una falla por dentro"
  valor_inicial   numeric,                -- la medición cuando empezó
  valor_actual    numeric,                -- la última medición
  medicion_id     text,                   -- qué métrica del motor la comprueba
  analisis_contados integer not null default 0,

  elegido_por     text not null default 'sistema',  -- sistema · usuario
  creado          timestamptz not null default now(),
  actualizado     timestamptz not null default now(),

  constraint swing_focos_estado_valido
    check (estado in ('en_curso', 'pausado', 'corregido', 'abandonado'))
);

-- Un solo foco en curso por jugador
create unique index if not exists swing_focos_uno_en_curso
  on public.swing_focos (user_id) where estado = 'en_curso';

create index if not exists swing_focos_user_idx   on public.swing_focos (user_id, fecha_inicio desc);
create index if not exists swing_focos_estado_idx on public.swing_focos (user_id, estado);

-- ───────────────────────────────────────────────────────────────────────────
-- 4 · Seguridad: cada jugador ve y escribe solo lo suyo
-- ───────────────────────────────────────────────────────────────────────────
alter table public.swing_focos enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies
                 where schemaname='public' and tablename='swing_focos' and policyname='focos_select_propio') then
    create policy focos_select_propio on public.swing_focos
      for select using (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies
                 where schemaname='public' and tablename='swing_focos' and policyname='focos_insert_propio') then
    create policy focos_insert_propio on public.swing_focos
      for insert with check (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies
                 where schemaname='public' and tablename='swing_focos' and policyname='focos_update_propio') then
    create policy focos_update_propio on public.swing_focos
      for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies
                 where schemaname='public' and tablename='swing_focos' and policyname='focos_delete_propio') then
    create policy focos_delete_propio on public.swing_focos
      for delete using (auth.uid() = user_id);
  end if;
end $$;

-- `actualizado` se mantiene solo
create or replace function public.swing_focos_touch()
returns trigger language plpgsql as $$
begin
  new.actualizado = now();
  return new;
end $$;

drop trigger if exists swing_focos_touch_trg on public.swing_focos;
create trigger swing_focos_touch_trg
  before update on public.swing_focos
  for each row execute function public.swing_focos_touch();

commit;

-- ───────────────────────────────────────────────────────────────────────────
-- COMPROBACIÓN · correr aparte para ver que quedó todo
-- ───────────────────────────────────────────────────────────────────────────
-- select
--   (select count(*) from information_schema.columns
--     where table_name='swing_findings' and column_name='falla')            as columna_falla,
--   (select is_nullable from information_schema.columns
--     where table_name='swing_analyses' and column_name='score')            as score_opcional,
--   (select count(*) from information_schema.tables
--     where table_name='swing_focos')                                       as tabla_focos,
--   (select count(*) from pg_policies where tablename='swing_focos')        as politicas;
-- Esperado: columna_falla=1 · score_opcional=YES · tabla_focos=1 · politicas=4
