# Hogar y escuela

Planificador familiar en español para educar en casa y organizar el hogar, con aspecto de cuento ilustrado.

- **Hoy:** lecciones del día por bloques, citas, comidas y limpieza.
- **Estudios:** materias, por dónde vais y por dónde tocaría ir, y lo hecho semana a semana.
- **Casa:** menú semanal, lista de la compra y reparto de tareas.
- **Agenda:** extraescolares, reuniones, citas y vacaciones.

## Usar la app

**https://puesto001fjcastilla.github.io/hogar-y-escuela/**

No hay que instalar nada.

## Guardado de datos

- **Con usuario:** los datos se guardan en Firebase y aparecen al día en todos los dispositivos donde se entre con ese usuario. Los usuarios los crea quien administra el proyecto.
- **Sin usuario:** los datos se quedan en el navegador y se pierden si se borran sus datos.

Con **Copia de datos**, al final de cada sección, se descarga un archivo con todo lo guardado y se puede volver a cargar.

La configuración de Firebase de `nube.js` es pública por diseño. Lo que protege los datos son las reglas de `firestore.rules`: cada usuario solo accede a los suyos.

Publicada como artefacto de Claude con la capacidad `db`, la app guarda en la base de datos de ese artefacto.

## Añadir materias con IA

Cada persona usa su propia IA: conecta su cuenta de [OpenRouter](https://openrouter.ai) o copia y pega con su ChatGPT, Claude u otra. La app no lleva ninguna clave ni genera gastos a quien la publica. La llave de OpenRouter solo está en la memoria de la página y caduca.

## Publicar cambios

Antes de subir una versión, ejecuta `node nueva-version.js "Qué hay de nuevo"`. Quien tenga la app abierta verá, en un minuto más o menos, un aviso con esa frase y un botón para actualizar.

## Poner tu propio plan

Las lecciones incluidas en `curriculo.js` son inventadas y sirven solo de ejemplo. Cada lección es una línea:

```
título | actividad | material y páginas
```

Si usas un currículo comercial, comprueba su licencia antes de publicar tu versión.
