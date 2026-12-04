-- El resultado de cada drill anotado al terminar un entrenamiento.
-- Aplicada el 2026-12-04.
--
-- Dos columnas y no una porque los drills no se puntuan todos igual: en la
-- base hay 237 de tipo numerica, 21 de logrado y 12 de distancia. Meter un
-- si/no en la misma columna que un conteo obligaria a leer la columna
-- `puntuacion` antes de entender cualquier numero, y a la primera consulta
-- que lo olvide se promediarian unos con otros.
--
-- Las dos quedan en null cuando el jugador hizo el drill sin contar. Eso no
-- es un cero: un cero dice que le fue pesimo.
alter table public.sesion_drills
  add column if not exists puntuacion text,
  add column if not exists resultado  numeric,
  add column if not exists logrado    boolean;

-- Un drill de logrado no lleva numero, y uno numerico no lleva si/no.
alter table public.sesion_drills
  drop constraint if exists sesion_drills_resultado_coherente;
alter table public.sesion_drills
  add constraint sesion_drills_resultado_coherente check (
    (puntuacion = 'logrado' and resultado is null)
    or (puntuacion is distinct from 'logrado' and logrado is null)
  );
