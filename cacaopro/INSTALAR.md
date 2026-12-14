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

## Después de pegar, tres pasos

1. **Ejecuta `instalar()` una vez** (menú de funciones arriba → `instalar` →
   Ejecutar). Esto:
   - agrega los ajustes nuevos a la pestaña *Config* sin tocar los valores
     que Sebastián ya tenía;
   - agrega cinco columnas a la pestaña *Compras* (`unidades`, `unidad`,
     `precio_unidad`, `quintales_brutos`, `libras_descontadas`);
   - cambia `{precio_baba}` por `{precio_balde}` en las plantillas guardadas.
   Las compras viejas siguen leyéndose bien: la app las completa sola.

2. **Revisa Ajustes en la app** y pon los valores reales de Sebastián:
   - `ganancia_exportador_usd_t` → 300
   - `quintales_por_tonelada` → 22
   - `ganancia_qq_baba` → 35 · `baldes_baba_qq` → 7
   - `ganancia_qq_seco` → 15 · `baldes_seco_qq` → 4
   - `lugar_tendal` → el sector real del tendal (de ahí se lee el clima)

3. **Implementar → Administrar implementaciones → editar → Versión: Nueva**.
   Si no haces esto, Sebastián sigue viendo la versión vieja.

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
