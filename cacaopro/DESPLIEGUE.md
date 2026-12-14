# Dejar la app actualizable: una sola vez frente a la computadora

Después de esto, actualizar CacaoPro es un commit. No hay que pegar archivos
ni abrir el editor de Apps Script nunca más.

El flujo está en `.github/workflows/desplegar.yml`. Hace esto:

- Cualquier cambio en `cacaopro/` se publica **solo en la implementación de
  prueba**. Sebastián no se entera.
- Para que lo vea Sebastián hay que lanzarlo a mano desde la pestaña *Actions*
  de GitHub, eligiendo destino `sebastian`. Nada llega a su teléfono sin que
  alguien lo decida.

## Lo que hay que hacer una vez

### 1. Activar la API de Apps Script

En https://script.google.com/home/usersettings, enciende *API de Google Apps
Script*. Sin esto `clasp` no puede escribir.

### 2. Sacar el token

En cualquier computadora con Node:

```
npm install -g @google/clasp@2.4.2
clasp login
```

Se abre el navegador y autorizas con la cuenta dueña del proyecto
(`ebajanap@gmail.com`). El token queda en:

- Linux y Mac: `~/.clasprc.json`
- Windows: `%USERPROFILE%\.clasprc.json`

### 3. Averiguar los dos ids de implementación

En la misma computadora, dentro de una copia de `cacaopro/`:

```
clasp deployments
```

Salen con el formato `- AKfycb... @N - descripción`. La de Sebastián es la que
tiene la URL `/exec` que él usa. **Anota ese id.**

Si todavía no hay una implementación de prueba, créala:

```
clasp deploy -d "prueba"
```

y vuelve a correr `clasp deployments` para ver el id nuevo.

### 4. Guardar los tres secretos en GitHub

En `https://github.com/ebajanap-wq/ebajana/settings/secrets/actions`, botón
*New repository secret*, uno por uno:

| Nombre | Qué va adentro |
|---|---|
| `CLASPRC_JSON` | el contenido completo del archivo `.clasprc.json` del paso 2 |
| `DEPLOYMENT_SEBASTIAN` | el id de la implementación que usa Sebastián |
| `DEPLOYMENT_PRUEBA` | el id de la implementación de prueba |

**Los tres van como secretos, ninguno como variable.** El repositorio es
público, y el id de implementación *es* la dirección de la app: quien lo tenga
puede abrirla.

### 5. Respaldo, antes de la primera subida

```
mkdir respaldo && cd respaldo
cp ../cacaopro/.clasp.json .
clasp pull
```

Guarda esa carpeta. Es el proyecto tal como está hoy. Para volver atrás:
`clasp push -f` desde ahí y publicar versión.

## Cómo se actualiza de ahí en adelante

1. Se cambia el código en `cacaopro/` y se sube al repositorio.
2. GitHub publica solo en prueba. Abres la URL de prueba y revisas.
3. Si está bien: *Actions* → *Desplegar CacaoPro* → *Run workflow* → destino
   `sebastian`.
4. Sebastián lo ve al recargar.

## Sobre el riesgo del token, dicho con precisión

Antes dije que se podía reducir a dos permisos con un cliente de OAuth propio.
**Eso estaba mal.** `clasp` pide un conjunto fijo de permisos y no se puede
recortar con una bandera: incluye administrar proyectos de Apps Script,
publicar implementaciones, acceso a archivos de Drive que la herramienta crea
o abre, y lectura de registros. Un cliente propio sirve para poder revocar ese
acceso por separado del de clasp, no para pedir menos.

Entonces el riesgo real es: quien entre a tu cuenta de GitHub con permiso de
ver secretos tiene esa puerta hacia tus proyectos de Apps Script. Si eso te
pesa más que la comodidad, el camino honesto es no automatizar y correr clasp
desde tu computadora, donde el token no sale de tu casa.

Para revocarlo cuando quieras: https://myaccount.google.com/permissions, busca
`clasp` y quítale el acceso. El flujo deja de funcionar al instante y el token
guardado en GitHub queda inservible.

## Otra cosa que conviene revisar

`appsscript.json` tiene `"access": "ANYONE"`. Eso significa que cualquiera que
tenga la dirección `/exec` abre la app de Sebastián y ve sus compras, sus
contactos y sus precios, sin necesidad de cuenta. La dirección es larga y
difícil de adivinar, pero funciona como una llave: quien la reenvía, reenvía el
acceso completo. Cambiarlo a `ANYONE_ANONYMOUS` no ayuda; lo que sí cierra la
puerta es pedir cuenta de Google, con el costo de que Sebastián tenga que
iniciar sesión una vez en el teléfono. Es tu decisión, no la toco sin que me
digas.
