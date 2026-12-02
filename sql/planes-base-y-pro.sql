-- ═══════════════════════════════════════════════════════════════════════════
-- MyGolfLab · Dos planes: Plan Base y Plan Pro
-- Archivo: sql/planes-base-y-pro.sql
-- Aplicado el 2026-12-02.
--
-- QUÉ HACE
--   1. Los 10 usuarios que estaban en el nivel de entrada (`free`) pasan a
--      `base`. Los 16 de arriba (`pro`) se quedan en `pro`. Nadie pierde
--      acceso: los de base ganan el Coach IA, que el plan ahora incluye.
--   2. Guarda el valor viejo en `plan_anterior` para poder volver atrás.
--   3. Agrega `prueba_usada` y `prueba_desde`: los 7 días de prueba se pueden
--      gastar UNA sola vez por cuenta.
--
-- EL VALOR 'free' NO SE ELIMINA. Queda como "todavía no eligió plan", que es
-- lo que tiene una cuenta recién creada hasta que pase por el flujo de alta.
-- Un usuario en ese estado no entra a las páginas con data-require="plan":
-- lo manda al bloque del plan dentro del perfil.
--
-- PARA VOLVER ATRÁS
--   update public.profiles set plan = plan_anterior where plan_anterior is not null;
-- ═══════════════════════════════════════════════════════════════════════════

alter table public.profiles add column if not exists plan_anterior text;
alter table public.profiles add column if not exists prueba_usada boolean not null default false;
alter table public.profiles add column if not exists prueba_desde timestamptz;

update public.profiles
   set plan_anterior = plan
 where plan_anterior is null;

update public.profiles
   set plan = 'base'
 where plan = 'free';

-- COMPROBACIÓN
-- select plan, plan_anterior, count(*) from public.profiles group by 1,2 order by 3 desc;
-- Esperado: pro/pro = 16 · base/free = 10
