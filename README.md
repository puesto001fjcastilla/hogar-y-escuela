# Hogar y escuela

Planificador familiar en español para educar en casa y organizar el hogar, con aspecto de cuento ilustrado.

- **Hoy:** lecciones del día por bloques, citas, comidas y limpieza.
- **Estudios:** materias, progreso y diario de lo narrado.
- **Casa:** menú semanal, lista de la compra y reparto de tareas.
- **Agenda:** extraescolares, reuniones, citas y vacaciones.

## Cómo verlo

Descarga el proyecto y abre `index.html` en el navegador. No hay que instalar ni compilar nada.

## Guardado de datos

La app guarda los datos con la base de datos de los artefactos de Claude (`claude.use('db')`). Fuera de Claude se puede consultar, pero **no guarda los cambios**: muestra el aviso «Sin conexión con el servidor».

Para que guarde, publícala como artefacto en tu cuenta de Claude y declara la capacidad `db`.

## Poner tu propio plan

Las lecciones incluidas en `curriculo.js` son inventadas y sirven solo de ejemplo. Cada lección es una línea:

```
título | actividad | material y páginas
```

Si usas un currículo comercial, comprueba su licencia antes de publicar tu versión.
