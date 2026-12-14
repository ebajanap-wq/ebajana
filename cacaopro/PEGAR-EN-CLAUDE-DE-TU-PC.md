# Para que Claude lo haga desde tu computadora

Abre Claude Code en tu computadora (la app de escritorio, o `claude` en una
terminal, en cualquier carpeta vacía) y pégale esto tal cual:

---

Actualiza la web app de Apps Script "CacaoPro" con el código que ya está listo
en GitHub. Hazlo tú con clasp, no me hagas pegar archivos.

1. Clona `https://github.com/ebajanap-wq/ebajana`, rama
   `claude/happy-keller-s677rv`. El proyecto de Apps Script está en la carpeta
   `cacaopro/`, con su `.clasp.json` ya puesto (scriptId
   `1eZVjdXPmlTWZ9lGvDF6wKneCLrboyyu6Dh8VqcAShSJokGfQB8oZUSM_`).

2. Instala clasp si hace falta (`npm install -g @google/clasp`) y ejecuta
   `clasp login`. Se abre el navegador: autorizo yo. Si clasp se queja de que
   la API de Apps Script está apagada, dime y la activo en
   https://script.google.com/home/usersettings.

3. Antes de subir nada, haz `clasp pull` a una carpeta aparte y guárdame esa
   copia del proyecto actual como respaldo. Dime dónde quedó.

4. Fíjate cómo se llama el archivo de código en el proyecto real: es
   `Código.gs`, con tilde, y en el repo se llama `Codigo.gs`. Haz que después
   del push quede **un solo** archivo de código. Si quedan los dos, las
   funciones están repetidas y la app se rompe: borra el viejo.

5. `clasp push -f` desde `cacaopro/`. Confirma que subieron los cinco
   archivos: el código, `Index.html`, `css.html`, `js.html` y `js2.html`.

6. `clasp deployments` y muéstrame la lista. La implementación que usa
   Sebastián es la que tiene una URL `/exec`. Publica una versión nueva **en
   esa misma implementación**, no una nueva:
   `clasp deploy -i <ese-id> -d "dos precios, clima y precio manual"`.
   Si creas una implementación nueva, cambia la URL y Sebastián pierde el
   acceso directo que tiene guardado.

7. Abre la URL `/exec` y dime qué ves. Tiene que decir "MÁXIMO A PAGAR HOY ·
   CACAO EN BABA" con el precio por balde, y abajo las dos líneas de baba y
   seco. Si sale un error, pásame el texto completo.

8. En el editor, ejecuta la función `api_clima` y pásame lo que salga en el
   registro. Debe traer `ok: true` con `ahora`, `horas` y `dias`. Eso es lo
   único que no se pudo probar antes de subir.

La primera vez que se abra la app, `migrar_()` pone la hoja al día sola:
agrega cinco columnas a Compras, agrega los ajustes nuevos a Config sin pisar
los que ya estaban, y cambia `{precio_baba}` por `{precio_balde}` en las
plantillas. No hay que ejecutar `instalar()`.

---

## Si algo sale mal

El respaldo del paso 3 es el proyecto tal como está hoy. Para volver atrás:
`clasp push -f` desde esa carpeta de respaldo y publicar otra versión en la
misma implementación.
