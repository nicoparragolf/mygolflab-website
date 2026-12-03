-- Mi ficha · ¿juegas torneos?
-- Aplicado el 2026-12-03. Acá queda la copia de lo que se corrió.
--
-- Entra al onboarding porque de este dato depende "la semana de torneo"
-- que el Plan Pro ya promete. Sin saber si compite y con qué frecuencia,
-- esa función no se puede armar.
--
-- NO entran el nivel de juego, la edad ni el sexo: su único consumidor
-- serían los benchmarks, y las estadísticas todavía no tienen fuente.
-- Un dato que no se puede usar es costo de conversión sin beneficio.

alter table public.profiles
  add column if not exists juega_torneos text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_juega_torneos_check'
  ) then
    alter table public.profiles
      add constraint profiles_juega_torneos_check
      check (juega_torneos is null or
             juega_torneos in ('no','alguno','varios','circuito'));
  end if;
end $$;

comment on column public.profiles.juega_torneos is
  'no | alguno (1-3 al ano) | varios (4-10) | circuito (mas de 10). '
  'De esto depende la semana de torneo del Plan Pro.';
