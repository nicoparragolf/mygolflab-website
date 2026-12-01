-- ═══════════════════════════════════════════════════════════════════════════
-- MyGolfLab · Sesiones y SSC
-- Archivo: sql/sesiones-y-ssc.sql
--
-- POR QUÉ UNA SESIÓN TIENE QUE SER SU PROPIA FILA
--   Hoy la tabla training_sessions guarda UN DRILL por fila. Cinco drills de
--   una misma tarde son cinco filas sueltas y nada dice que fueron juntos.
--   Eso rompe tres cosas:
--     · No se pueden contar sesiones. "3 esta semana" habría que adivinarlo
--       agrupando fechas, y dos sesiones el mismo día se verían como una.
--     · Hay datos que no son de ningún drill: cuánto duró, dónde fue, cómo
--       te sentiste al terminar, si estaba planificada.
--     · Una sesión PLANIFICADA existe antes de que se haga ningún drill. Sin
--       una fila propia, no hay nada que guardar hasta el primer ejercicio.
--
-- QUÉ HACE ESTE ARCHIVO
--   1. Crea `sesiones`: la sesión como tal, planificada o ya hecha.
--   2. Le agrega `sesion_id` a training_sessions, para que cada drill cuelgue
--      de su sesión. Nada se borra ni se mueve: los drills que ya existen
--      quedan con sesion_id vacío.
--   3. Crea `ssc_registros`: la sensación subjetiva de control, que se pide
--      al cerrar cada sesión.
--   4. Corrige los estados de swing_focos: saca `abandonado`, porque la regla
--      es que un foco nunca se abandona (se pausa o se corrige).
--
-- CÓMO SE CORRE
--   Supabase → SQL Editor → pegar todo → Run. Se puede repetir sin problema.
--
-- NOTA SOBRE EL NOMBRE training_sessions: guarda drills, no sesiones. El
-- nombre quedó de antes y no se cambia para no romper lo que ya lee de ahí.
-- ═══════════════════════════════════════════════════════════════════════════

begin;

-- ───────────────────────────────────────────────────────────────────────────
-- 1 · sesiones
-- ───────────────────────────────────────────────────────────────────────────
create table if not exists public.sesiones (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,

  estado        text not null default 'en_curso',
  -- planificada · todavía no ocurre; ya tiene drills asignados
  -- en_curso    · el jugador la abrió y está entrenando
  -- terminada   · se cerró, con o sin drills
  -- cancelada   · estaba planificada y no se hizo

  tipo          text not null default 'entrenamiento',
  -- entrenamiento · vuelta_practica · vuelta_campeonato · combine · mini_combine

  -- La sesión puede trabajar el foco técnico del momento
  foco_id       uuid references public.swing_focos(id) on delete set null,

  planificada_para date,        -- solo si viene de una planificación
  inicio        timestamptz,
  fin           timestamptz,
  duracion_min  integer,        -- lo que declara el jugador; manda sobre fin-inicio
  lugar         text,           -- cancha de práctica · campo · casa · gimnasio
  areas         text[],         -- driving · approach · corto · putt

  origen        text not null default 'app',
  -- app        · se abrió desde "Entrenar ahora"
  -- registrada · el jugador entrenó por su cuenta y la anotó después

  cuenta_racha  boolean not null default true,
  notas         text,

  creado        timestamptz not null default now(),
  actualizado   timestamptz not null default now(),

  constraint sesiones_estado_valido
    check (estado in ('planificada', 'en_curso', 'terminada', 'cancelada')),
  constraint sesiones_tipo_valido
    check (tipo in ('entrenamiento', 'vuelta_practica', 'vuelta_campeonato',
                    'combine', 'mini_combine')),
  constraint sesiones_origen_valido
    check (origen in ('app', 'registrada')),
  constraint sesiones_duracion_sensata
    check (duracion_min is null or (duracion_min > 0 and duracion_min <= 600))
);

-- Una sola sesión abierta por jugador: si no, los drills no saben a cuál ir
create unique index if not exists sesiones_una_en_curso
  on public.sesiones (user_id) where estado = 'en_curso';

create index if not exists sesiones_user_idx   on public.sesiones (user_id, inicio desc);
create index if not exists sesiones_estado_idx on public.sesiones (user_id, estado);
create index if not exists sesiones_foco_idx   on public.sesiones (foco_id);

-- ───────────────────────────────────────────────────────────────────────────
-- 2 · cada drill cuelga de su sesión
-- ───────────────────────────────────────────────────────────────────────────
alter table public.training_sessions
  add column if not exists sesion_id uuid references public.sesiones(id) on delete set null;

create index if not exists training_sessions_sesion_idx
  on public.training_sessions (sesion_id);

-- ───────────────────────────────────────────────────────────────────────────
-- 3 · ssc_registros · se pide al cerrar cada sesión
-- ───────────────────────────────────────────────────────────────────────────
create table if not exists public.ssc_registros (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  sesion_id   uuid references public.sesiones(id) on delete cascade,

  area        text not null,   -- driving · approach · corto · putt
  valor       numeric not null,

  -- Se guarda de dónde viene aunque todos pesen igual en el promedio:
  -- más adelante permite preguntas que hoy no podemos responder.
  contexto    text not null default 'entrenamiento',

  fecha       timestamptz not null default now(),
  creado      timestamptz not null default now(),

  constraint ssc_area_valida
    check (area in ('driving', 'approach', 'corto', 'putt')),
  constraint ssc_valor_valido
    check (valor >= 1 and valor <= 10),
  constraint ssc_contexto_valido
    check (contexto in ('entrenamiento', 'combine', 'mini_combine',
                        'vuelta_practica', 'vuelta_campeonato'))
);

create index if not exists ssc_user_area_idx on public.ssc_registros (user_id, area, fecha desc);
create index if not exists ssc_sesion_idx    on public.ssc_registros (sesion_id);

-- ───────────────────────────────────────────────────────────────────────────
-- 4 · los focos no se abandonan: se pausan o se corrigen
-- ───────────────────────────────────────────────────────────────────────────
do $$
begin
  if exists (select 1 from pg_constraint where conname = 'swing_focos_estado_valido') then
    alter table public.swing_focos drop constraint swing_focos_estado_valido;
  end if;
  update public.swing_focos set estado = 'pausado' where estado = 'abandonado';
  alter table public.swing_focos add constraint swing_focos_estado_valido
    check (estado in ('en_curso', 'pausado', 'corregido'));
end $$;

-- ───────────────────────────────────────────────────────────────────────────
-- 5 · Seguridad: cada jugador ve y escribe solo lo suyo
-- ───────────────────────────────────────────────────────────────────────────
alter table public.sesiones      enable row level security;
alter table public.ssc_registros enable row level security;

do $$
declare t text; a text;
begin
  foreach t in array array['sesiones', 'ssc_registros'] loop
    foreach a in array array['select', 'insert', 'update', 'delete'] loop
      if not exists (select 1 from pg_policies
                     where schemaname = 'public' and tablename = t
                       and policyname = t || '_' || a || '_propio') then
        if a = 'insert' then
          execute format('create policy %I on public.%I for insert with check (auth.uid() = user_id)',
                         t || '_insert_propio', t);
        elsif a = 'update' then
          execute format('create policy %I on public.%I for update using (auth.uid() = user_id) with check (auth.uid() = user_id)',
                         t || '_update_propio', t);
        else
          execute format('create policy %I on public.%I for %s using (auth.uid() = user_id)',
                         t || '_' || a || '_propio', t, a);
        end if;
      end if;
    end loop;
  end loop;
end $$;

-- `actualizado` se mantiene solo
drop trigger if exists sesiones_touch_trg on public.sesiones;
create trigger sesiones_touch_trg
  before update on public.sesiones
  for each row execute function public.swing_focos_touch();

commit;

-- ───────────────────────────────────────────────────────────────────────────
-- COMPROBACIÓN · correr aparte
-- ───────────────────────────────────────────────────────────────────────────
-- select
--   (select count(*) from information_schema.tables where table_name='sesiones')        as tabla_sesiones,
--   (select count(*) from information_schema.tables where table_name='ssc_registros')   as tabla_ssc,
--   (select count(*) from information_schema.columns
--     where table_name='training_sessions' and column_name='sesion_id')                 as drills_enlazados,
--   (select count(*) from pg_policies where tablename in ('sesiones','ssc_registros'))  as politicas;
-- Esperado: 1 · 1 · 1 · 8
