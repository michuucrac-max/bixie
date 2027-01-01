# Bixie Bridge · proceso independiente y subdominio

Bixie inicia Bixie Bridge como un proceso Node.js hijo e independiente, siguiendo el patrón de Matator. El gestor prepara el checkout y sus dependencias, arranca el servidor local y comprueba `/healthz` antes de confirmar el inicio.

## Ciclo de vida y control interno

El proceso de Bridge se administra mediante controles internos reservados a desarrolladores verificados de Bixie. Estos controles no forman parte de los comandos públicos de la comunidad y su sintaxis se omite deliberadamente de esta documentación.

El servicio no se inicia automáticamente cuando arranca el bot. Al iniciarlo, Bixie clona o actualiza el repositorio `michuucrac-max/bixie-bridge` desde `main`, instala sus dependencias y valida que el servidor web esté respondiendo. Las operaciones de reinicio actualizan primero el proceso existente y comprueban la nueva instancia antes de confirmar el resultado.

## Cómo llega la web al subdominio

El proceso hijo escucha únicamente en `127.0.0.1:10002` por defecto. Express de Bixie recibe las solicitudes cuyo Host coincide exactamente con `BIXIE_BRIDGE_PUBLIC_HOST` y las reenvía al puerto local. Las demás solicitudes siguen usando las rutas normales de Bixie y Matator.

**En Altare, añade `bixie-bridge.go.altare.global` como dominio HTTPS de la misma aplicación/servicio que ejecuta Bixie Discord.** No crees una segunda aplicación para este subdominio: el proceso hijo está dentro del contenedor de Bixie y el proxy local vive en el Express principal.

## Variables de entorno

| Variable | Valor por defecto | Descripción |
| --- | --- | --- |
| `BIXIE_BRIDGE_HOME` | `/tmp/bixie-bridge` | Checkout independiente; debe estar fuera de la carpeta de Bixie. |
| `BIXIE_BRIDGE_PORT` | `10002` | Puerto local entre Bixie Express y el proceso Bridge. |
| `BIXIE_BRIDGE_PUBLIC_HOST` | `bixie-bridge.go.altare.global` | Host exacto que activa el proxy. |

El proceso hijo fija `HOST=127.0.0.1` y habilita `TRUST_PROXY=1` para que Bridge use la dirección del cliente reenviada por el proxy de Bixie. No hace falta publicar el puerto interno en Altare. Si el repositorio se vuelve privado, configura `BIXIE_BRIDGE_GIT_TOKEN` con un token fine-grained de solo lectura sobre Contents; el gestor lo usa mediante `GIT_ASKPASS` sin incrustarlo en la URL remota ni escribirlo en los logs. Mientras el repositorio siga público, no hace falta.

## Límites operativos

- Bridge sigue trabajando de forma independiente cuando termina la operación que lo inició; Bixie no espera a que el usuario mantenga abierta una interacción o una terminal.
- El proceso hijo comparte el ciclo de vida del contenedor de Bixie. Un reinicio, redeploy o apagado del contenedor detiene Bridge; después deberá iniciarse de nuevo mediante el control interno de operadores.
- Detener Bridge termina las sesiones temporales que estén en memoria. No lo detengas mientras haya proyectos activos.
- El workspace web conserva proyectos y sesiones en memoria/almacenamiento temporal y las sesiones caducan. No es todavía una cola durable de trabajos: para sobrevivir redeploys y reanudar traducciones a mitad de proceso necesitamos incorporar una cola persistente y almacenamiento duradero.
- El proceso solo ejecuta el servicio web y su API de análisis/preparación. No ejecuta los proyectos ZIP que suban los usuarios.
- La actualización usa `git pull --ff-only`; no sobrescribe cambios locales del checkout ni cambia de rama.

## Comprobaciones

```bash
node --check bridgeProcessManager.js
node --check controllers/bridgeControls.js
node --check controllers/bridgeWebProxy.js
npm run test:bridge-web
```
