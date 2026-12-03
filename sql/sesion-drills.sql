-- Los drills que el jugador declara haber hecho al terminar un entrenamiento.
-- Aplicada el 2026-12-03.
--
-- Va aparte de training_sessions a proposito. training_sessions guarda el
-- PUNTAJE de los drills hechos en MyLab, con su medicion. Aca solo se anota
-- QUE los hizo, en la cancha de practica, sin puntaje. Mezclarlos regalaria
-- el logro "Mapa completo" (las 6 areas en un mes) y ensuciaria el record
-- "Mas drills en un mes" con drills que nadie midio.
create table if not exists public.sesion_drills (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  sesion_id   uuid not null references public.sesiones(id) on delete cascade,
  drill_id    text not null,
  drill_nombre text,
  categoria   text,
  creado      timestamptz not null default now()
);

-- Un drill no se anota dos veces en la misma sesion.
create unique index if not exists sesion_drills_unico
  on public.sesion_drills (sesion_id, drill_id);

create index if not exists sesion_drills_por_usuario
  on public.sesion_drills (user_id, creado desc);

alter table public.sesion_drills enable row level security;

create policy sesion_drills_select_propio on public.sesion_drills
  for select using (auth.uid() = user_id);
create policy sesion_drills_insert_propio on public.sesion_drills
  for insert with check (auth.uid() = user_id);
create policy sesion_drills_delete_propio on public.sesion_drills
  for delete using (auth.uid() = user_id);
