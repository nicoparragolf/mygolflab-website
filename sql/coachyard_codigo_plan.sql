-- CoachYard: un código puede otorgar un plan durante la prueba (ej. AMIGOSNICO → Pro+)
-- Idempotente.

alter table public.discount_codes add column if not exists plan_otorgado text;
alter table public.discount_codes drop constraint if exists discount_codes_plan_otorgado_check;
alter table public.discount_codes add constraint discount_codes_plan_otorgado_check
  check (plan_otorgado is null or plan_otorgado in ('starter','pro','pro_plus','academia'));

create or replace function public.mgl_canjear_codigo(p_code text)
 returns json
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  r record;
  uid uuid := auth.uid();
  s public.coach_subscriptions;
begin
  if uid is null then return json_build_object('ok', false, 'motivo', 'sin_sesion'); end if;
  select * into s from public.coach_subscriptions where coach_id = uid;
  if not found then return json_build_object('ok', false, 'motivo', 'no_es_coach'); end if;
  if exists (select 1 from public.code_redemptions where coach_id = uid) then
    return json_build_object('ok', false, 'motivo', 'ya_uso_codigo');
  end if;

  select * into r from public.mgl_codigo_valido(p_code);
  if r.motivo is not null then return json_build_object('ok', false, 'motivo', r.motivo); end if;

  insert into public.code_redemptions (code_id, coach_id) values ((r.c).id, uid);
  update public.coach_subscriptions
     set discount_code_id = (r.c).id,
         trial_ends_at = case
           when status = 'trialing' then greatest(
                  trial_ends_at + make_interval(days => coalesce((r.c).extra_trial_days, 0)),
                  coalesce((r.c).trial_until, trial_ends_at))
           when (r.c).trial_until is not null and provider is null and (r.c).trial_until > now()
                then (r.c).trial_until            -- prueba vencida sin plan: se reabre hasta la fecha
           else trial_ends_at end,
         status = case
           when status <> 'trialing' and (r.c).trial_until is not null and provider is null and (r.c).trial_until > now()
                then 'trialing' else status end,
         -- Plan que otorga el código mientras el coach no esté pagando (solo sube desde 'prueba')
         plan = case
           when (r.c).plan_otorgado is not null and provider is null and plan = 'prueba'
                then (r.c).plan_otorgado else plan end,
         updated_at = now()
   where coach_id = uid;

  return json_build_object('ok', true, 'code', (r.c).code, 'percent_off', (r.c).percent_off,
    'duration_months', (r.c).duration_months, 'extra_trial_days', (r.c).extra_trial_days,
    'trial_until', (r.c).trial_until, 'plan', (r.c).plan_otorgado);
end $function$;

-- AMIGOSNICO da Pro+ (40 alumnos) hasta el 31-01-2027
update public.discount_codes set plan_otorgado = 'pro_plus' where upper(code) = 'AMIGOSNICO';

-- Coaches que ya lo canjearon y siguen en prueba sin pagar → Pro+
update public.coach_subscriptions s
   set plan = 'pro_plus', updated_at = now()
  from public.discount_codes c
 where s.discount_code_id = c.id and upper(c.code) = 'AMIGOSNICO'
   and s.plan = 'prueba' and s.provider is null;
