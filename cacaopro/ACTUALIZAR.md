# Cómo subir esta actualización a la app de Sebastián

El código nuevo está público en GitHub. Estas son las cinco direcciones, fijas
al commit `999186f`:

- https://raw.githubusercontent.com/ebajanap-wq/ebajana/999186fe91bb4e92880ddb9b7a2b226285a6db98/cacaopro/C%C3%B3digo.gs
- https://raw.githubusercontent.com/ebajanap-wq/ebajana/999186fe91bb4e92880ddb9b7a2b226285a6db98/cacaopro/Index.html
- https://raw.githubusercontent.com/ebajanap-wq/ebajana/999186fe91bb4e92880ddb9b7a2b226285a6db98/cacaopro/css.html
- https://raw.githubusercontent.com/ebajanap-wq/ebajana/999186fe91bb4e92880ddb9b7a2b226285a6db98/cacaopro/js.html
- https://raw.githubusercontent.com/ebajanap-wq/ebajana/999186fe91bb4e92880ddb9b7a2b226285a6db98/cacaopro/js2.html

El proyecto es `1eZVjdXPmlTWZ9lGvDF6wKneCLrboyyu6Dh8VqcAShSJokGfQB8oZUSM_`
y se abre en https://script.google.com/d/1eZVjdXPmlTWZ9lGvDF6wKneCLrboyyu6Dh8VqcAShSJokGfQB8oZUSM_/edit

## Opción 1 · desde la app de escritorio de Claude (la que ya usabas)

Abre una conversación normal de Claude —la app de escritorio o claude.ai, no
Claude Code— y pégale esto:

---

Actualiza mi proyecto de Apps Script "CacaoPro" usando el navegador interno.

Abre https://script.google.com/d/1eZVjdXPmlTWZ9lGvDF6wKneCLrboyyu6Dh8VqcAShSJokGfQB8oZUSM_/edit

Hay que reemplazar el contenido de cinco archivos. El código nuevo está en las
direcciones de arriba: abre cada una, copia todo, y pégalo en el archivo que
corresponde, reemplazando lo que haya (selecciona todo y pega encima).

| Dirección | Archivo en Apps Script |
|---|---|
| `Código.gs` | `Código.gs` (el que ya existe, con tilde) |
| `css.html` | `css.html` |
| `js.html` | `js.html` |
| `js2.html` | `js2.html` |
| `Index.html` | `Index.html` |

**No crees archivos nuevos**: el de código tiene que seguir siendo el
`Código.gs` que ya está. Si quedan dos archivos de código, las funciones se
repiten y la app se rompe.

Guarda cada uno. Después:

Implementar → Administrar implementaciones → el lápiz de la implementación que
ya existe → Versión: Nueva → Implementar. **No** el botón de *Nueva
implementación*: ese cambia la URL y Sebastián pierde el acceso directo.

Al final abre la URL `/exec` y dime qué ves. Debe decir "MÁXIMO A PAGAR HOY ·
CACAO EN BABA" con el precio por balde. Y en el editor ejecuta la función
`api_clima` y pásame lo que salga en el registro.

---

Si el archivo de código le resulta muy largo para pegarlo de una (son unos
50 KB), que te lo diga en vez de pegarlo a medias: ahí conviene la opción 2.

## Opción 2 · a mano, 10 minutos

Baja los cinco archivos, y en cada uno: Ctrl+A, pegar encima, guardar. Luego la
misma publicación de versión descrita arriba. Es lo más corto y lo más seguro.

## Opción 3 · clasp

Para una computadora con Node. Ver `PEGAR-EN-CLAUDE-DE-TU-PC.md`.

## En todos los casos

No hay que ejecutar `instalar()`. La primera vez que se abra la app, la hoja se
pone al día sola: cinco columnas nuevas en *Compras*, los ajustes nuevos en
*Config* sin pisar los que ya estaban, y las plantillas pasan de
`{precio_baba}` a `{precio_balde}`. Las compras viejas se siguen leyendo bien.

Mientras no publiques la versión nueva, Sebastián sigue viendo la app vieja
funcionando. Pegar los archivos no cambia nada para él.
