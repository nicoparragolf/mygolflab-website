-- "Combine" pasa a llamarse "Lab Test". Aplicada el 2026-12-04.
--
-- El motivo: Trackman Combine es un producto con dueno. Llamarlo igual nos
-- pone a competir en su terreno y a parecer una imitacion, cuando el nuestro
-- es otro test. "Lab Test" se apoya en la marca propia.
--
-- Se renombra ANTES de construir la captura, no despues: con la captura
-- hecha habria filas nuevas con el nombre viejo todos los dias.
--
-- Habia filas existentes (1 sesion y 4 registros de SSC con mini_combine), asi
-- que primero se afloja la restriccion, despues se renombran los datos, y
-- recien al final se aprieta con los nombres nuevos. Al reves falla.
--
-- Los nombres reales de las restricciones son sesiones_tipo_valido y
-- ssc_contexto_valido, no los que Postgres habria generado solo.

alter table public.sesiones drop constraint if exists sesiones_tipo_valido;

update public.sesiones set tipo = 'lab_test'      where tipo = 'combine';
update public.sesiones set tipo = 'mini_lab_test' where tipo = 'mini_combine';

alter table public.sesiones add constraint sesiones_tipo_valido
  check (tipo in ('entrenamiento', 'vuelta_practica', 'vuelta_campeonato',
                  'lab_test', 'mini_lab_test'));

alter table public.ssc_registros drop constraint if exists ssc_contexto_valido;

update public.ssc_registros set contexto = 'lab_test'      where contexto = 'combine';
update public.ssc_registros set contexto = 'mini_lab_test' where contexto = 'mini_combine';

alter table public.ssc_registros add constraint ssc_contexto_valido
  check (contexto in ('entrenamiento', 'lab_test', 'mini_lab_test',
                      'vuelta_practica', 'vuelta_campeonato'));
