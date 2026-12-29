# Bixie en Matador

Bixie puede conectarse a Discord y Matador desde el mismo proceso Node.js. Discord conserva su comportamiento actual; Matador usa una conexión paralela con su propio token.

Para desarrollar un bot Matador desde cero o portar uno de Discord, consulta [MATADOR_DEVELOPERS.md](MATADOR_DEVELOPERS.md). Incluye los modelos de eventos e interacciones, límites de la API, arquitectura multiservidor y ejemplos en [JavaScript](examples/matador/node-bot.mjs) y [Python](examples/matador/python-bot.py).

## Arquitectura separada de Discord y Matador

El proceso combinado de Altare conserva `npm start`, pero las plataformas ya tienen entradas y adaptadores distintos. Consulta [PLATFORM_ARCHITECTURE.md](PLATFORM_ARCHITECTURE.md) para el mapa de módulos, comandos de arranque y la migración pendiente del catálogo.

Para probar solo una plataforma:

- `npm run start:discord`: inicia Discord sin iniciar el Gateway de Matador.
- `npm run start:matador`: inicia el Gateway y el despachador Matador sin crear un cliente Discord.
- `npm start`: inicia ambas plataformas en el proceso combinado de Altare y es el modo que conserva el registro del catálogo completo de comandos.

El modo aislado `start:matador` todavía no sincroniza ni reconstruye el catálogo: las definiciones actuales se importan temporalmente desde Discord durante el arranque combinado. Úsalo para depurar el Gateway y las rutas ya disponibles; no lo uses como reemplazo de producción hasta que el manifiesto nativo de Matador esté completo.

Los controladores compartidos no deben importar directamente clientes, adaptadores o despachadores de la otra plataforma. Usa la capa de adaptación correspondiente. Los archivos Matador que siguen en la raíz son reexportaciones de compatibilidad; el código nuevo debe usar `platforms/matador/`.

**Catálogo de comandos:** las rutas de despacho y las escrituras del catálogo son independientes, pero la fuente de compatibilidad aún importa temporalmente definiciones de Discord para conservar las 100 entradas publicadas. No reemplaces el catálogo completo con una lista parcial; la migración a un manifiesto Matador nativo sigue pendiente.

**Entrada de texto:** los editores compartidos usan formularios nativos Matador. No requieren que Matador imite los recolectores de mensajes de Discord.

**Permisos:** Bixie conserva las comprobaciones de permisos del usuario. Para el propio bot, Matador valida la operación mediante su endpoint nativo cuando su snapshot no es completo; no se usa una lectura parcial como denegación definitiva ni se inventan permisos.

## Variables de Altare

En Altare → Bixie → Inicio / Variables configura:

- `MATADOR_TOKEN`: token del bot de Matador.
- `MATADOR_URL`: `https://matador.chat`.
- `MATADOR_APP_ID`: ID de la aplicación Matador.
- `BIXIE_HOME_GUILD_ID`: `1578155596480249927`, servidor principal de Discord que aporta el catálogo de comandos administrativos. Su estructura no se copia a Matador.
- `MATADOR_SYNC_COMMANDS`: `true` para sincronizar el catálogo de comandos de la aplicación.
- `MATADOR_TEST_SERVER_ID`: vacío en producción; solo restringe el registro durante pruebas.
- `MATADOR_SERVER_ID`: ID del servidor oficial que se muestra en el estado de Matador; no activa modificaciones de roles ni canales.
- `MATADOR_PERMISSION_MAP`: opcional. Permite sobrescribir los bits nativos cuando una instalación necesite una equivalencia específica. Bixie ya incluye los bits conocidos de Matador para las comprobaciones normales.

No reutilices `TOKEN` de Discord como token Matador. No guardes tokens en Git, archivos del repositorio, capturas ni mensajes.

`MATADOR_REGISTER_PING` está obsoleto. Ya no debe usarse: antes registraba únicamente `/ping` y reemplazaba cualquier otro comando de Matador. La integración nueva sincroniza el catálogo completo.

## Inicio en la instancia actual

Conserva el proceso principal con:

```bash
git pull --ff-only origin main && npm start
```

No dejes verificaciones del juego retirado en el comando de inicio, como `npm run test:adventure-web`, `node --check web/adventureRoutes.js` o `node --check web/public/adventure.js`: esos archivos fueron eliminados.

Al iniciar `npm start`:

1. Bixie inicia Discord con la variable existente `TOKEN`.
2. Si existe `MATADOR_TOKEN`, consulta `GET /api/v1/bot` con `Authorization: Bot <token>`.
3. Abre el Gateway `/api/v1/gateway` por WebSocket.
4. Obtiene el catálogo global de Discord y combina el catálogo administrativo del `BIXIE_HOME_GUILD_ID` configurado.
5. Lee el catálogo global y los comandos administrativos del servidor oficial de Discord (`BIXIE_HOME_GUILD_ID`) y aplana cada comando/subcomando a una entrada Matador individual, conservando el nombre de la ruta original para despacharla al controlador de Bixie.
6. Las opciones tipadas se mantienen como selectores nativos: personas, canales, roles, números, booleanos y texto. El comando `/embed` vuelve a publicarse como entrada independiente. Si hay más rutas que plazas, Bixie reserva hasta 99 comandos nativos y usa `/bixie-more` con autocompletado para las rutas restantes.
7. En producción reemplaza el catálogo global de la aplicación con un único `PUT /api/v1/apps/{app}/commands`. Ese catálogo sirve a todos los servidores donde esté instalada la app. También vacía los catálogos antiguos limitados por servidor que encuentre en el snapshot `READY`, para evitar que se sumen al catálogo global. Solo `MATADOR_TEST_SERVER_ID` añade `?server=` para pruebas aisladas y evita esa limpieza.
8. No copia ni reconcilia roles, categorías, canales, permisos o duplicados en Matador. La estructura de cada comunidad Matador permanece intacta; el arranque solo actualiza el catálogo de comandos.

Si `MATADOR_TOKEN` no existe, Bixie funciona como antes, solo en Discord. Un error de conexión o sincronización de Matador se registra sin cancelar el inicio de Discord.

### Selectores y paneles administrativos

En los comandos Matador publicados directamente, las opciones de persona, canal y rol se conservan como selectores nativos. En los paneles enviados como mensaje, Bixie convierte los selectores de entidad de Discord (canal, rol, persona y mención) a los menús de opciones que documenta Matador. Las opciones se generan desde los recursos del servidor al que pertenece la interacción, no desde el servidor oficial de Discord; cada menú admite hasta 25 opciones. La selección vuelve al controlador de Bixie como ID del recurso y mantiene el tipo original del selector durante la vida del panel. Si el servidor no entrega canales, roles o miembros en su snapshot, el menú no puede inventar opciones que no conoce.

## Importante: el registro reemplaza la lista completa

Matador admite como máximo 100 comandos nativos por aplicación. Bixie publica las rutas más importantes como comandos individuales, con opciones tipadas que generan selectores de personas, canales y roles. Si hay más de 100 rutas, publica 99 entradas individuales y reserva la última para `/bixie-more`, cuyo campo `command` ofrece autocompletado y cuyo campo `arguments` admite un objeto JSON para las opciones del excedente. Los nombres duplicados se consolidan antes del registro; el adaptador rechaza una lista duplicada en lugar de descartar comandos silenciosamente. El catálogo global reemplaza la lista completa de la aplicación con un único `PUT /apps/{app}/commands`; `?server={serverId}` se reserva para `MATADOR_TEST_SERVER_ID` durante pruebas.

Si necesitas detener temporalmente la sincronización, configura `MATADOR_SYNC_COMMANDS=false`. Bixie seguirá conectándose al Gateway, pero no actualizará las definiciones de comandos.


### Instalación y destino del servidor

El registro global publica los comandos para todos los servidores donde la aplicación Matador esté instalada. `MATADOR_SERVER_ID` no instala el bot ni limita el catálogo: identifica el servidor oficial que se muestra en el panel de estado. No se usa para modificar su estructura. La instalación debe completarse desde el flujo de instalación/invitación de Matador y con una cuenta que tenga permiso para añadir la aplicación. Un enlace de invitación no sustituye el ID del servidor.

Después de conectar el Gateway, Bixie compara `MATADOR_SERVER_ID` con los servidores que Matador incluye en `READY`. Si no coincide, la consola muestra el ID configurado y los IDs que sí llegaron en `READY`; revisa que la app esté instalada en el servidor de destino y que hayas copiado el ID del servidor, no el código del enlace. Bixie no inventa rutas HTTP de instalación ni crea invitaciones mediante endpoints no documentados.

## Qué está conectado

- Catálogo global de la aplicación para todos los servidores Matador donde se instale Bixie.
- Comandos nativos individuales hasta el límite de Matador; las rutas restantes se encuentran con `/bixie-more` y autocompletado. Los catálogos de Discord y Matador permanecen independientes.
- Fachada por interacción: servidor, canal, miembro y roles se resuelven desde el contexto Matador.
- Caché dinámica por servidor para roles y canales: las escrituras HTTP exitosas de Bixie actualizan el snapshot y los eventos de recursos reconocidos del Gateway aplican creaciones, ediciones y eliminaciones. Las categorías anidadas también se mantienen al día.
- Operaciones nativas cuando existe endpoint: mensajes, edición de canales y roles, asignación/quita de roles, expulsión, baneo/desbaneo y overwrites por canal.
- Componentes `button`, `menu`, `form` y `suggest`: se normalizan eventos Matador con sobre plano o `data` anidado y se adaptan a la fachada de interacciones de Bixie. Las respuestas que tardan reciben un `wait` automático antes de cinco segundos y después se editan.
- Los mensajes Matador con `buttons`, `menus` y `cards` se reconstruyen como componentes y embeds compatibles para que los controladores existentes puedan identificar sus IDs y valores.
- La referencia Python compartida por soporte confirma que Matador admite comandos contextuales con `kind="person"` y `kind="message"`, pero no detalla el esquema del objetivo que llega en el evento; Bixie no los registra hasta validar ese payload real y disponer de un controlador compatible.
- Las tarjetas conservan imágenes y GIF. Bixie renueva URL firmadas de adjuntos de Discord desde el historial del canal cuando el mensaje original sigue disponible; los archivos locales se suben a medios de Matador y las referencias `attachment://` se sustituyen por la URL devuelta.
- Los eventos `MESSAGE_CREATE` de Matador se adaptan a la fachada de mensajes de Bixie y pasan por los manejadores de prefijo `b;`, `b!`, `bix` y `bixie`.
- Sincronización automática de estructura desactivada: Bixie no crea, edita, mueve ni elimina roles, categorías, canales u overwrites al iniciar. Cada servidor Matador conserva su propia organización.

La API de bots de Matador no documenta consultas GET de miembros, roles o canales individuales ni un timeout de miembro. La fachada usa el snapshot `READY`, lo mantiene actualizado después de las escrituras exitosas de Bixie y aplica eventos de roles/canales del Gateway cuando incluyen servidor y recurso identificables. La documentación de Matador no enumera exhaustivamente esos eventos; los tipos o payloads desconocidos se registran y no se aplican a una comunidad por conjetura. Si falta información de jerarquía o permisos, no debe fingir que la conoce. Las operaciones no soportadas tienen que fallar explícitamente en lugar de ejecutar llamadas de Discord.

## Diagnósticos del adaptador y estado de las correcciones

Los registros de producción del **28 de diciembre de 2026** confirman que Matador autentica, conecta el Gateway, recibe `READY` y publica los 100 comandos. En esa revisión pasaron 87 tests, pero el registro es anterior a los arreglos de código descritos abajo. No demuestra que las últimas correcciones ya se hayan probado en Altare.

### Cambios de código publicados en `main`

- **`/community test`:** el controlador ya usa el servidor y miembro de la interacción Matador, en vez de llamar a `interaction.client.guilds.fetch()`.
- **DM de verificación:** la fachada de usuario ahora implementa `createDM()` y `send()` mediante el flujo nativo `POST /dms` y el envío al canal devuelto.
- **Autocompletado:** Matador rechazó los objetos `{name, value}` en `choices` con `invalid type: map, expected a string`; el runtime y la fachada ahora envían cadenas.

### Member events and community automation

Matador's documented Gateway events `MEMBER_JOIN`, `MEMBER_LEAVE` and `MEMBER_UPDATE` are now connected to Bixie's shared community handlers.

- `MEMBER_JOIN` updates the member snapshot and calls `handleGuildMemberAdd`, which runs the configured welcome flow and entry actions.
- `MEMBER_LEAVE` retains the previous member snapshot long enough to call `handleGuildMemberRemove` and send the configured farewell.
- `MEMBER_UPDATE` supplies the previous and current member snapshots to `handleGuildMemberUpdate`, which processes supported member changes.

Every event is scoped to its own `server_id`. Events without a known server or member ID are ignored and logged; a member from one server is never inserted into another server's cache.

A separate boost announcement is only reliable when Matador's member update payload contains the before-and-after boost state. The event bridge is connected, but this payload detail still needs a live Matador test before boost-role automation can be described as verified.

### Verification DMs and private fallback

Bixie opens a private conversation through Matador's documented `POST /dms` operation with a `users` array, then sends the challenge to the returned channel. The public API audit we inspected marks bot DM creation as not yet validated in its test, so live delivery still needs confirmation in the deployed Matador instance.

Verification does not expose the challenge in the public channel when that DM request fails. Bixie instead attempts to show the challenge in the original interaction with Matador's `private: true` response field. If Matador rejects both routes, the user receives a short private error and the challenge is not posted publicly.

### Otros fallos que requieren verificación real

- **Carga infinita:** hay rutas donde un error posterior a `wait()` puede dejar una respuesta diferida sin terminar. El despachador debe finalizarla con `editReply()` y registrar errores de confirmación.
- **Formularios:** Matador respondió `Forms need an id, a title and 1 to 10 fields`. El cuerpo y el evento real de envío deben contrastarse con el esquema que espera el servidor.
- **GIF de `/happy`:** la respuesta de `POST /media` no contenía una URL HTTPS reconocida por el adaptador. Hay que confirmar el contrato real de respuesta.
- **`b;profile`:** el perfil puede pasar `null` a `setThumbnail` cuando Matador no aporta un avatar. Debe omitirse la miniatura o utilizarse una URL válida.
- **Tickets de Discord:** `DiscordAPIError[10062]` corresponde al callback de Discord en `handleTicketsInteraction`, no a Matador.

### Economía compartida entre las plataformas

La economía y el perfil económico son **globales entre Discord y Matador**: ambas capas utilizan `economyFeatures.js` y la misma cartera `state.globalUsers[userId]`. Bolts, banco, inventario, empleo, progreso y enfriamientos personales no deben separarse por plataforma ni por servidor. El adaptador debe conservar el identificador canónico de Bixie de la persona.

El estado de mercados y subastas sí pertenece a `guilds[guildId]`; las sesiones activas se aíslan por servidor y usuario. El log de inicio confirma que se cargaron documentos económicos (`users: 5`, `guilds: 19`, `items: 64`), pero no incluye una operación de saldo o empleo terminada. Todavía hace falta probar comandos reales de economía en ambas plataformas.

El análisis completo, incluidos los puntos de código y el procedimiento de diagnóstico, está en [MATADOR_DEVELOPERS.md](MATADOR_DEVELOPERS.md), sección «Auditoría del adaptador de Bixie».

## Estructura del servidor y permisos

Bixie ya no importa ni reconcilia automáticamente la estructura de Discord en Matador. Al iniciar, no crea, edita, reordena ni elimina roles, categorías o canales; tampoco aplica overwrites ni elimina duplicados. Esta separación es intencional: cada comunidad Matador conserva su propia estructura y la administra desde Matador o mediante sus herramientas nativas.

El catálogo global de comandos se sincroniza por separado. Publicar comandos no requiere copiar la estructura del servidor de Discord y no debe provocar cambios en roles o canales.

### Native permissions

Bixie uses Matador's own permission bitfield. Discord permission values are not interchangeable with Matador's. The public `matador-chat` reference lists these bit positions and decimal masks. That library is explicitly unofficial, so the values are isolated in Bixie's adapter and can be overridden by `READY` metadata or `MATADOR_PERMISSION_MAP`.

| Permission | Bit index | Decimal value |
|---|---:|---:|
| Administrator | 0 | 1 |
| Manage server | 1 | 2 |
| Manage roles | 2 | 4 |
| Manage channels | 3 | 8 |
| Create invites | 4 | 16 |
| Kick members | 5 | 32 |
| Ban members | 6 | 64 |
| Time out members | 7 | 128 |
| View audit log | 8 | 256 |
| Manage webhooks | 9 | 512 |
| View channel | 10 | 1,024 |
| Send messages | 11 | 2,048 |
| Manage messages | 13 | 8,192 |
| Embed links | 14 | 16,384 |
| Attach files | 15 | 32,768 |
| Read history | 16 | 65,536 |
| Mention everyone | 17 | 131,072 |
| Add reactions | 18 | 262,144 |
| Use app commands | 19 | 524,288 |
| Connect | 20 | 1,048,576 |
| Speak | 21 | 2,097,152 |
| Share screen and camera | 22 | 4,194,304 |
| Mute members | 23 | 8,388,608 |
| Move members | 24 | 16,777,216 |
| Manage events | 25 | 33,554,432 |
| Manage nicknames | 26 | 67,108,864 |

Bit 12 remains unmapped because the reference gives it no name in the web client. Bixie does not invent separate thread permissions: `ManageThreads`, `CreatePublicThreads`, `CreatePrivateThreads` and `SendMessagesInThreads` remain unsupported unless Matador provides a confirmed mapping. Actions that require an unknown capability are not enabled by mapping them to a broader permission.

Emoji management currently uses **Manage server** as its local authorisation gate because Matador's published permission list has no separate emoji permission. This does not add a permission to Matador or change the server's settings.

The reference table is in [matador-chat/permissions.py](https://github.com/Bjarnos/matador-chat/blob/main/matador/permissions.py). PyPI identifies this library as unofficial and unaffiliated with Matador. If Matador changes its bitfield, verify the values against a current `READY` snapshot or with support before changing them.


## Publicaciones y mensajes

El espejo de mensajes continúa limitado a publicaciones creadas por la propia cuenta de Bixie en los canales públicos mapeados. No copia mensajes de miembros, conversaciones de equipo, tickets ni registros privados. La conversión mantiene las tarjetas, botones, menús, formularios e imágenes que Matador admite; los botones llevan un carácter invisible de protección al inicio de la etiqueta para evitar que el renderizador consuma la primera letra.

Las pruebas automáticas verifican las conversiones y las fachadas locales, no sustituyen una comprobación real en la interfaz de Matador. Después del reinicio conviene comprobar `/embed`, un botón sencillo y un comando que exija permisos de moderación antes de considerar resueltos los fallos de interfaz.

## Portal web y acceso

- La portada `/` conserva el contador original de Discord con la imagen de Bixie y muestra debajo un segundo contador de Matador.
- `/matador`: panel público con estado de conexión y contadores del servidor Matador.
- `/api/matador/status`: estado en vivo, número de miembros, canales, categorías, roles, comandos y mensajes replicados.
- El panel de métricas privado de desarrollo también incluye el estado de Matador.
- El botón de sesión utiliza el inicio de sesión de Bixie existente mediante Discord y vuelve a `/matador`.

El inicio de sesión real de una cuenta Matador todavía no está integrado. Requiere un registro OAuth de Matador y su URL, scopes, intercambio de código y credenciales de cliente confirmadas por Altare. No uses un token de bot como sesión de usuario ni envíes contraseñas de Matador al backend de Bixie.

## Límites

La sincronización no copia listas completas de miembros, asignaciones históricas de roles, contenido histórico de canales, reacciones, hilos ni mensajes de personas. El Gateway puede entregar solo una parte de los miembros y la API de bots no documenta una consulta GET general de miembros. Las acciones que dependan de datos que no vengan en el evento o snapshot deben fallar explícitamente; Matador valida las escrituras. Los canales privados requieren equivalencias completas en `MATADOR_PERMISSION_MAP`.

## Archivos

- `matadorAdapter.js`: API HTTP, respuestas de interacción y Gateway WebSocket.
- `matadorCommandBridge.js`: conversión del catálogo, opciones, payloads y fachada de roles/canales/miembros.
- `matadorServerSync.js`: lectura del servidor vivo de Discord y sincronización idempotente de roles, categorías, canales y permisos por rol.
- `matadorCommandDispatcher.js`: despacho a los controladores existentes y compatibilidad limitada.
- `matadorRuntime.js`: conexión, reconexión, cobertura completa de rutas y sincronización del catálogo.
- `matador.js`: punto de entrada alternativo para una instancia Matador independiente.
- `index.js`: proceso principal de Discord y Matador.

## Pruebas

Ejecuta:

```bash
npm run test:matador
```

Las pruebas cubren autenticación, Gateway, reconexión, comandos de categoría, autocompletado, mensajes con prefijo, carga de adjuntos de medios, estructura viva solo en el servidor oficial, snapshots con categorías separadas, aislamiento de otros servidores, limpieza de duplicados, decoración de roles, idempotencia y permisos por canal.

Respeta los límites de Matador: 1000 solicitudes por 20 segundos y 10 mensajes por canal cada 8 segundos. Las interacciones deben recibir una primera respuesta dentro de cinco segundos; para tareas largas se usa `wait` y luego `PATCH`.

## Permisos del personal en Matador

Bixie convierte los nombres de permiso de Matador a los equivalentes que esperan sus controladores. Por ejemplo, `manage_server` se interpreta como `ManageGuild`, `manage_messages` como `ManageMessages`, `moderate_members` o `timeout_members` como `ModerateMembers`, y `kick_users` / `ban_users` como sus permisos equivalentes. También acepta bitfields numéricos cuando Matador los devuelve. Esto no convierte al personal en administrador: cada acción conserva su comprobación específica. En el panel de moderación, el equipo puede abrir la vista de acciones con permisos reales de moderación; la configuración de seguridad y los registros continúan reservados a quienes pueden gestionar el servidor.

La sincronización estructural automática replica únicamente el servidor oficial de Bixie. Los demás servidores Matador conservan sus propias categorías, canales, roles y permisos; pueden administrarse mediante los comandos globales de Bixie. No se copian miembros completos, mensajes históricos ni conversaciones privadas.
