# Bixie Bridge · proceso independiente y subdominio

Bixie inicia Bixie Bridge como un proceso Node.js hijo e independiente, siguiendo el patrón de Matator. El comando de Discord no ejecuta el analizador dentro del handler del mensaje: prepara el checkout y sus dependencias, arranca el servidor local y comprueba `/healthz` antes de confirmar el inicio.

## Comandos de desarrollador

- `b;iniciar bridge`: clona o actualiza `michuucrac-max/bixie-bridge` desde `main`, instala dependencias y arranca el servidor.
- `b;estado bridge`: muestra el estado, PID, puerto y dominio configurado.
- `b;apagar bridge`: detiene únicamente el proceso web de Bridge; Discord, Matator y la web principal siguen funcionando.

Los controles están reservados a desarrolladores verificados de Bixie. Bridge no se inicia automáticamente al arrancar el bot.

## Cómo llega la web al subdominio

El proceso hijo escucha únicamente en `127.0.0.1:10002` por defecto. Express de Bixie recibe las solicitudes cuyo Host coincide exactamente con `BIXIE_BRIDGE_PUBLIC_HOST` y las reenvía al puerto local. Las demás solicitudes siguen usando las rutas normales de Bixie y Matator.

**En Altare, añade `bixie-bridge.go.altare.global` como dominio HTTPS de la misma aplicación/servicio que ejecuta Bixie Discord.** No crees una segunda aplicación para ese subdominio si vas a controlarlo con `b;iniciar bridge`: el proceso hijo está dentro del contenedor de Bixie y el proxy local vive en el Express principal.

## Variables de entorno

| Variable | Valor por defecto | Descripción |
| --- | --- | --- |
| `BIXIE_BRIDGE_HOME` | `/tmp/bixie-bridge` | Checkout independiente; debe estar fuera de la carpeta de Bixie. |
| `BIXIE_BRIDGE_PORT` | `10002` | Puerto local entre Bixie Express y el proceso Bridge. |
| `BIXIE_BRIDGE_PUBLIC_HOST` | `bixie-bridge.go.altare.global` | Host exacto que activa el proxy. |

El proceso hijo fija `HOST=127.0.0.1` y habilita `TRUST_PROXY=1` para que Bridge use la dirección del cliente reenviada por el proxy de Bixie. No hace falta publicar el puerto interno en Altare. Si el repositorio se vuelve privado, configura `BIXIE_BRIDGE_GIT_TOKEN` con un token fine-grained de solo lectura sobre Contents; el gestor lo usa mediante `GIT_ASKPASS` sin incrustarlo en la URL remota ni escribirlo en los logs. Mientras el repositorio siga público, no hace falta.

## Límites operativos

- Bridge sigue trabajando de forma independiente cuando el comando de Discord termina; Bixie no espera a que el usuario mantenga abierta una interacción o una terminal.
- El proceso hijo comparte el ciclo de vida del contenedor de Bixie. Un reinicio, redeploy o apagado del contenedor detiene Bridge; después habrá que ejecutar `b;iniciar bridge` otra vez.
- `b;apagar bridge` termina las sesiones temporales que estén en memoria. No lo uses mientras haya proyectos activos.
- El workspace web conserva proyectos y sesiones en memoria/almacenamiento temporal y las sesiones caducan. No es todavía una cola durable de trabajos: para sobrevivir redeploys y reanudar traducciones a mitad de proceso necesitamos incorporar una cola persistente y almacenamiento duradero.
- El comando solo arranca el servicio web y su API de análisis/preparación. No ejecuta los proyectos ZIP que suban los usuarios.
- La actualización usa `git pull --ff-only`; no sobrescribe cambios locales del checkout ni cambia de rama.

## Comprobaciones

```bash
node --check bridgeProcessManager.js
node --check controllers/bridgeControls.js
node --check controllers/bridgeWebProxy.js
npm run test:bridge-web
```
