# Pruebas

No hacen falta para que el sitio funcione: son para comprobar que un cambio
no rompió nada antes de publicarlo. Se corren desde la raíz del repositorio,
con Node instalado:

    node pruebas/focos-logica.js        # las reglas del foco, sin base de datos
    node pruebas/focos-ciclo.js         # abrir, actualizar, cerrar y cambiar de foco
    node pruebas/motor-comparacion.js   # el motor no cambió ninguna medición

Cada una imprime una línea por comprobación y termina con el total.
`motor-comparacion.js` compara la copia de trabajo contra la versión que está
en git (HEAD), así que hay que correrla **antes** de hacer commit.

    node pruebas/dash-datos.js          # la capa de datos del dashboard

## Una regla para escribirlas

**Nada de fechas fijas.** Las fechas de los ejemplos se arman siempre con
`haceDias(n)`, relativas a hoy. Una prueba con fechas escritas a mano pasa hoy
y falla mañana sin que nadie haya tocado el código, y eso es peor que no
tenerla: hace desconfiar de las que sí sirven.

    node pruebas/acceso.js              # el control de acceso, en un navegador

`acceso.js` necesita el sitio servido en el puerto 8099. Desde la raíz:

    python3 -m http.server 8099 &
    node pruebas/acceso.js

Las páginas de `pruebas/acceso/` simulan la base de datos con parámetros en la
dirección, así se puede comprobar a quién deja entrar sin tocar datos reales.

    node pruebas/navegacion.js          # "Planes" solo en las páginas públicas
    node pruebas/planificador.js        # la puerta del planificador de Training Lab

Las dos últimas también necesitan el sitio servido en el puerto 8099.

    node pruebas/drill-captura.js       # el resultado de un drill y su sesión

También necesita el sitio servido en el puerto 8099.
