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
