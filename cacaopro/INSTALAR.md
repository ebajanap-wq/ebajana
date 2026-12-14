# CacaoPro · cómo subir esta actualización a la app real

Esta carpeta es el proyecto de Apps Script completo, ya con todo lo que
probamos en la demo. **No es un cambio que se pueda pegar a medias**: el
frontend nuevo le pide al backend cosas que el backend viejo no sabe dar
(`precios.baba`, `precios.seco`, `api_clima`, `api_guardarPrecioManual`).
Si pegas solo el HTML, la app de Sebastián deja de abrir.

## El orden importa

Abre el proyecto en https://script.google.com → **CacaoPro** y pega en este orden:

| # | Archivo de esta carpeta | Archivo en Apps Script |
|---|---|---|
| 1 | `Codigo.gs` | `Código.gs` |
| 2 | `css.html` | `css.html` |
| 3 | `js.html` | `js.html` |
| 4 | `js2.html` | `js2.html` |
| 5 | `Index.html` | `Index.html` |

En cada uno: selecciona todo (Ctrl+A), borra y pega. Guarda (Ctrl+S).

## Después de pegar, un solo paso

**Implementar → Administrar implementaciones → el lápiz de la implementación
que ya existe → Versión: Nueva → Implementar.** Si no haces esto, Sebastián
sigue viendo la versión vieja.

Tiene que ser el lápiz de la que ya existe, **no** el botón *Nueva
implementación*: ese genera otra URL y le mata el acceso directo que tenga
guardado.

Ya no hace falta ejecutar `instalar()`: la app se pone al día sola la primera
vez que alguien la abre después de la actualización. En esa primera carga
`migrar_()` agrega los ajustes nuevos a *Config* sin tocar los valores que
Sebastián ya tenía, agrega cinco columnas a *Compras* (`unidades`, `unidad`,
`precio_unidad`, `quintales_brutos`, `libras_descontadas`) y cambia
`{precio_baba}` por `{precio_balde}` en las plantillas guardadas. Después de
eso no vuelve a hacer nada: queda marcada con el sello `VERSION_DATOS`. Las
compras viejas siguen leyéndose bien.

Revisa igual los Ajustes en la app, por si algún valor real de Sebastián
difiere de los que quedan por defecto:

- `ganancia_exportador_usd_t` → 300
- `quintales_por_tonelada` → 22
- `ganancia_qq_baba` → 35 · `baldes_baba_qq` → 7
- `ganancia_qq_seco` → 15 · `baldes_seco_qq` → 4
- `lugar_tendal` → el sector real del tendal (de ahí se lee el clima)

## Subirlo sin pegar a mano (clasp)

`.clasp.json` ya trae el id del proyecto. En una computadora con Node:

```
npm install -g @google/clasp
clasp login                 # abre el navegador, hay que autorizar
clasp push -f               # sube los cinco archivos
clasp deployments           # lista las implementaciones; copia el id de la que usa Sebastián
clasp deploy -i <id-de-esa-implementación> -d "dos precios y clima"
```

Antes de que `clasp push` funcione hay que activar la API de Apps Script una
vez, en https://script.google.com/home/usersettings.

Después de `clasp push`, revisa en el editor que quede **un solo** archivo de
código: el proyecto real lo tiene como `Código.gs` y acá se llama `Codigo.gs`.
Si quedaran los dos, borra el viejo; tener las funciones repetidas rompe la app.

## Qué cambió por dentro

- **Dos precios, no uno.** `calcularPrecios_` ahora devuelve `baba` y `seco`
  por separado, cada uno con su ganancia y sus baldes. Con la bolsa en 5.151:
  el exportador paga $220,50 el quintal; en baba pagas hasta $185,50 el
  quintal ($26,50 el balde); en seco hasta $205,50 ($51,38 el balde).
  Esto corrige el $78 que Sebastián preguntó el 14/12: venía de la fórmula
  vieja (diferencial 700, merma, logística, margen), que no es como él
  calcula.
- **La humedad se descuenta en peso, no en precio.** 10 quintales al 7%
  son 70 libras menos: pagas 930 lb. Antes se bajaba el precio por punto de
  humedad, que da otro número.
  *Falta confirmar con Sebastián:* si el saco marca 10%, ¿descuenta las 10
  libras o solo las 3 que pasan del 7%? El código descuenta el porcentaje
  completo (está marcado con un comentario en `librasPorHumedad_`).
- **Precio de la bolsa con fecha a la vista.** La app ya traía el cierre de
  Yahoo sola; ahora además muestra de qué día es y avisa en rojo si está
  desactualizado. `api_guardarPrecioManual` guarda un cierre escrito a mano
  en *Config* (`precio_manual_valor` / `precio_manual_fecha`) y manda mientras
  sea igual o más nuevo que el automático. "Volver al automático" lo borra.
- **Clima del tendal.** `api_clima` lee el pronóstico de Open-Meteo (sin
  clave ni cuenta), lo guarda media hora en caché y devuelve la hora actual,
  12 horas hacia adelante y 6 días. La app calcula con eso el índice de
  secado y avisa que recoja si entra lluvia dentro de las horas que diga
  `alerta_lluvia_horas`. La ubicación sale de `lugar_tendal`: la primera vez
  la app la busca y guarda `clima_lat` / `clima_lon` en Config.

## Lo único que no pude probar aquí

El pronóstico. Este entorno no tiene permiso de salir a `api.open-meteo.com`;
Google sí. Para comprobarlo, en el editor de Apps Script elige la función
`api_clima` y Ejecutar: en el registro debe salir un objeto con `ok: true`,
`ahora`, `horas` y `dias`. Todo lo demás (los dos precios, el ajuste manual,
la humedad por peso, las compras viejas) está probado con los números reales
de Sebastián.
