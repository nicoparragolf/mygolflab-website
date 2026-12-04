-- El Lab Test: el test de juego largo que antes llamabamos combine.
-- Aplicada el 2026-12-04.
--
-- Lo acordado en el chat (turnos 105 y 112):
--   8 distancias: 50 65 80 100 125 150 175 y Drive, en yardas.
--   3 bolas cada una x 2 circuitos = 48 bolas.
--   Zona A = 3 puntos, Zona B = 1, fuera = 0. Maximo 144.
--   Zona A ~ 9% de la distancia en pasos, Zona B el doble.
--   Se completa o no cuenta. Puntaje crudo, sin normalizar a 0-100.
--
-- El mini lab test es UN circuito: 24 bolas, maximo 72. Va en la misma tabla
-- con circuitos = 1, porque es el mismo test mas corto y no otra cosa. Se
-- distingue al leer, no al guardar.
create table if not exists public.lab_tests (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  fecha      timestamptz not null default now(),
  circuitos  smallint not null default 2 check (circuitos in (1, 2)),
  total      smallint not null check (total >= 0),
  maximo     smallint not null check (maximo > 0),
  bloques    jsonb not null,
  lugar       text,
  temperatura smallint,
  viento_dir  text check (viento_dir is null or
                viento_dir in ('N','NE','E','SE','S','SO','O','NO')),
  viento_kmh  smallint,
  unidad      text not null default 'yardas' check (unidad in ('yardas','metros')),
  notas      text,
  creado     timestamptz not null default now()
);

create index if not exists lab_tests_por_usuario
  on public.lab_tests (user_id, fecha desc);

alter table public.lab_tests enable row level security;

create policy lab_tests_select_propio on public.lab_tests
  for select using (auth.uid() = user_id);
create policy lab_tests_insert_propio on public.lab_tests
  for insert with check (auth.uid() = user_id);
create policy lab_tests_update_propio on public.lab_tests
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy lab_tests_delete_propio on public.lab_tests
  for delete using (auth.uid() = user_id);
