# Bixie — arquitectura operativa y despliegue

## Servicios y dominios

| Servicio | Repositorio | Dominio público | Responsabilidad |
| --- | --- | --- | --- |
| Bixie Discord | bixie | https://bixie.go.altare.global | Bot Discord, Gateway, controladores, OAuth, APIs y almacenamiento principal. |
| Bixie Web | bixie-web | Se sirve desde el dominio Bixie | HTML, CSS, JavaScript, imágenes y páginas públicas. No es un proceso de bot separado. |
| Bixie Hub | bixiehub | https://bixiehub.go.altare.global | Portal estático de entrada y documentación central. No inicia sesión. |
| Bixie Matator | bixie-matator | https://bixiematator.go.altare.global | Bot y dashboard Matator, con su propio OAuth, estado y comandos. |
| Bixie Bridge | bixie-bridge | https://bixie-bridge.go.altare.global | Herramienta independiente de análisis, preparación y transferencia entre plataformas. |
| Bixie Commands | bixie-cmds | Repositorio | Catálogo versionado de comandos Discord consumido por un worker de Bixie. |

## Límites de ejecución

- El proceso principal Bixie mantiene una única conexión Gateway de Discord.
- Bixie Web no ejecuta un segundo bot: sus archivos estáticos se sirven desde el listener de Bixie y sus APIs permanecen en los controladores de Discord.
- Bixie Hub se sirve por selección de Host desde el mismo runtime HTTP. Es estático y no solicita sesión.
- Matator se ejecuta como proceso Python independiente. Su dashboard escucha en 127.0.0.1:10001 y se expone mediante su dominio propio.
- Bridge se ejecuta como proceso Node.js independiente. Su web workspace escucha por defecto en 127.0.0.1:10002 y el proxy de Host lo publica en el dominio Bridge.
- Los puertos privados de Matator y Bridge no deben publicarse directamente ni abrirse a Internet.

## Directorios independientes

| Variable | Propósito |
| --- | --- |
| BIXIE_WEB_HOME | Checkout del repositorio Bixie Web, fuera del repositorio del bot. |
| BIXIE_HUB_HOME | Checkout del repositorio Hub, fuera del repositorio del bot. |
| MATATOR_HOME | Directorio que recibe el proceso Matator para su estado persistente. |
| BIXIE_MATATOR_STATE_HOME | Directorio de datos separado del checkout del código Matator. |
| BIXIE_BRIDGE_HOME | Checkout independiente de Bixie Bridge. |
| BIXIE_BRIDGE_PORT | Puerto privado de Bridge; por defecto 10002. |
| MATATOR_DASHBOARD_PORT | Puerto privado del dashboard Matator; por defecto 10001. |

Las rutas temporales de código no deben confundirse con el directorio persistente de datos. En particular, Matator guarda su estado fuera del checkout para que una actualización de código no elimine configuraciones.

## Almacenamiento

### Bixie Discord

Discord es el almacenamiento primario de datos JSON de Bixie. La capa discordJsonStorage.js gestiona las operaciones, los lotes y la recuperación; las rutinas de seguridad de almacenamiento verifican los datos guardados. PostgreSQL es opcional y secundario: una conexión PostgreSQL no cambia el origen de verdad a PostgreSQL.

No borres mensajes de almacenamiento ajenos a Bixie ni cambies los nombres internos de claves, canales o variables sin una migración explícita.

### Bixie Hub y Bixie Web

Hub es estático. No almacena sesiones, preferencias ni datos del usuario. Bixie Web tampoco contiene almacenamiento del bot; las APIs escriben a través de los controladores del proceso Bixie.

### Matator

El código se actualiza por fast-forward desde main; el estado persistente y las sesiones OAuth se guardan en el directorio separado definido por el proceso Bixie. Matator mantiene sus propios IDs, roles, canales, configuraciones y registro de comandos.

### Bridge

El workspace web de Bridge mantiene las sesiones de análisis temporalmente en memoria y archivos temporales. La documentación de Bridge especifica los límites de tamaño y caducidad. No debe presentarse como un almacenamiento persistente de proyectos.

## Variables de entorno sensibles

Las variables de credenciales se configuran en el entorno protegido del servicio Altare. Nunca deben escribirse en Markdown, capturas públicas, archivos HTML, JSON de catálogo ni logs.

- Bixie Discord: TOKEN, DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET, DISCORD_REDIRECT_URL y WEB_SESSION_SECRET.
- Matator: MATADOR_TOKEN y las variables OAuth del dashboard Matator.
- Bridge: las credenciales del bot o destino permanecen en el entorno de la aplicación cliente. BIXIE_BRIDGE_GIT_TOKEN, cuando se utiliza para preparar el checkout privado, se elimina del entorno del proceso Bridge.

## Actualizaciones seguras

1. Mantén main como rama de publicación.
2. Actualiza repositorios independientes con git pull --ff-only origin main.
3. Comprueba sintaxis y pruebas del repositorio que cambiaste.
4. No combines los catálogos de comandos Discord y Matator.
5. No cambies IDs o almacenamiento de una plataforma al actualizar otra.
6. Tras el despliegue, verifica las rutas públicas y el estado real del servicio. Un CI correcto no equivale a una prueba visual en Altare.

## Diagnóstico rápido

- Si Hub muestra una página de Bixie, comprueba el Host bixiehub.go.altare.global y el proxy de Hub.
- Si Matator no abre el dashboard, comprueba su proceso, el dashboard local 127.0.0.1:10001, el flujo OAuth y el dominio independiente.
- Si Bridge no responde, comprueba el proceso y su ruta /healthz privada antes de revisar la publicación por Host.
- Si la web funciona pero el bot no, revisa por separado el Gateway, el token y el backend de almacenamiento.
