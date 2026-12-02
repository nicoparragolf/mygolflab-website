-- ───────────────────────────────────────────────────────────────────────────
-- Una vuelta registrada guarda su score y sus putts
-- Aplicado el 2026-12-02 en el proyecto yulpqupmftdjbepqiscs
--
-- POR QUÉ
-- Sin estos cuatro datos no existen:
--   · el récord "Mejor vuelta" del perfil
--   · el logro "<30" (una vuelta con 30 putts o menos)
--   · el logro "Vuelta limpia" (una vuelta sin penalidades)
--   · el escalonado "En cancha", que cuenta rondas
--
-- Y son los números que el jugador tiene en la mano al terminar de jugar:
-- nunca van a estar más frescos que en el momento de cerrar la vuelta.
--
-- POR QUÉ EN `sesiones` Y NO EN UNA TABLA APARTE
-- Una vuelta YA es una sesión: tiene su fecha, su duración y su SSC. Partirla
-- en dos tablas obligaría a mantener las dos en orden, por nada.
-- (round_stats existe en la base, pero es de CoachYard — lleva coach_id y
-- player_id — y es para que un coach cargue las vueltas de su alumno.)
--
-- POR QUÉ `hoyos` NO ES OPCIONAL DE VERDAD
-- Un 41 de nueve hoyos no es mejor que un 79 de dieciocho. Sin ese dato el
-- récord mezcla peras con manzanas, así que una vuelta sin hoyos anotados no
-- entra en el récord. La hoja de cierre lo deja en 18 por defecto.
--
-- NULL NO ES CERO
-- Un campo que el jugador dejó en blanco queda en null, no en cero: "cero
-- penalidades" y "no me acuerdo" no son lo mismo, y de esa diferencia depende
-- el logro "Vuelta limpia".
-- ───────────────────────────────────────────────────────────────────────────

alter table public.sesiones
  add column if not exists hoyos        smallint,
  add column if not exists score        smallint,
  add column if not exists putts        smallint,
  add column if not exists penalidades  smallint;

-- Rangos de cordura. No validan el golf, solo atajan el dedo gordo:
-- un 7 o un 700 en el score es un error de tipeo, no una vuelta.
alter table public.sesiones
  drop constraint if exists sesiones_hoyos_ok,
  drop constraint if exists sesiones_score_ok,
  drop constraint if exists sesiones_putts_ok,
  drop constraint if exists sesiones_penalidades_ok;

alter table public.sesiones
  add constraint sesiones_hoyos_ok       check (hoyos is null or hoyos in (9, 18)),
  add constraint sesiones_score_ok       check (score is null or (score between 40 and 200)),
  add constraint sesiones_putts_ok       check (putts is null or (putts between 0 and 90)),
  add constraint sesiones_penalidades_ok check (penalidades is null or (penalidades between 0 and 50));

comment on column public.sesiones.hoyos       is '9 o 18. Sin esto el score no se puede comparar.';
comment on column public.sesiones.score       is 'Golpes totales de la vuelta.';
comment on column public.sesiones.putts       is 'Putts totales. Habilita el logro "<30".';
comment on column public.sesiones.penalidades is 'Penalidades de la vuelta. Habilita "Vuelta limpia".';
