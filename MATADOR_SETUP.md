# Bixie en Matador

Bixie puede conectarse a Discord y Matador desde el mismo proceso Node.js. Discord conserva su comportamiento actual; Matador usa una conexión paralela con su propio token.

Para desarrollar un bot Matador desde cero o portar uno de Discord, consulta [MATADOR_DEVELOPERS.md](MATADOR_DEVELOPERS.md). Incluye los modelos de eventos e interacciones, límites de la API, arquitectura multiservidor y ejemplos en [JavaScript](examples/matador/node-bot.mjs) y [Python](examples/matador/python-bot.py).

## Variables de Altare

En Altare → Bixie → Inicio / Variables configura:

- `MATADOR_TOKEN`: token del bot de Matador.
- `MATADOR_URL`: `https://matador.chat`.
- `MATADOR_APP_ID`: ID de la aplicación Matador.
- `BIXIE_HOME_GUILD_ID`: `1578155596480249927`, servidor principal de Discord que aporta el catálogo base y la estructura que se sincroniza.
- `MATADOR_SYNC_COMMANDS`: `true` para sincronizar el catálogo de la aplicación.
- `MATADOR_TEST_SERVER_ID`: vacío en producción; solo restringe el registro durante pruebas.
- `MATADOR_DEDUPLICATE`: limpia duplicados que coinciden exactamente con roles/canales de la estructura oficial de Bixie en Matador. Solo se aplica a ese servidor.
- `MATADOR_SERVER_ID`: servidor oficial de Bixie en Matador; es el único destino de sincronización automática de estructura.
- `MATADOR_PERMISSION_MAP`: equivalencias de permisos Discord a bits propios de Matador para los overwrites por canal.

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
8. Sincroniza automáticamente roles, categorías, canales y permisos compatibles solo en el servidor oficial de Bixie en Matador (`MATADOR_SERVER_ID`, por defecto `130869014535602177`), tomando la estructura viva del servidor oficial de Discord (`BIXIE_HOME_GUILD_ID`).

Si `MATADOR_TOKEN` no existe, Bixie funciona como antes, solo en Discord. Un error de conexión o sincronización de Matador se registra sin cancelar el inicio de Discord.

### Selectores y paneles administrativos

En los comandos Matador publicados directamente, las opciones de persona, canal y rol se conservan como selectores nativos. En los paneles enviados como mensaje, Bixie convierte los selectores de entidad de Discord (canal, rol, persona y mención) a los menús de opciones que documenta Matador. Las opciones se generan desde los recursos del servidor al que pertenece la interacción, no desde el servidor oficial de Discord; cada menú admite hasta 25 opciones. La selección vuelve al controlador de Bixie como ID del recurso y mantiene el tipo original del selector durante la vida del panel. Si el servidor no entrega canales, roles o miembros en su snapshot, el menú no puede inventar opciones que no conoce.

## Importante: el registro reemplaza la lista completa

Matador admite como máximo 100 comandos nativos por aplicación. Bixie publica las rutas más importantes como comandos individuales, con opciones tipadas que generan selectores de personas, canales y roles. Si hay más de 100 rutas, publica 99 entradas individuales y reserva la última para `/bixie-more`, cuyo campo `command` ofrece autocompletado y cuyo campo `arguments` admite un objeto JSON para las opciones del excedente. Los nombres duplicados se consolidan antes del registro; el adaptador rechaza una lista duplicada en lugar de descartar comandos silenciosamente. El catálogo global reemplaza la lista completa de la aplicación con un único `PUT /apps/{app}/commands`; `?server={serverId}` se reserva para `MATADOR_TEST_SERVER_ID` durante pruebas.

Si necesitas detener temporalmente la sincronización, configura `MATADOR_SYNC_COMMANDS=false`. Bixie seguirá conectándose al Gateway, pero no actualizará las definiciones de comandos.


### Instalación y destino del servidor

El registro global publica los comandos para todos los servidores donde la aplicación Matador esté instalada. `MATADOR_SERVER_ID` no instala el bot ni limita el catálogo: solo identifica el servidor oficial al que se aplica la sincronización automática de estructura. La instalación debe completarse desde el flujo de instalación/invitación de Matador y con una cuenta que tenga permiso para añadir la aplicación. Un enlace de invitación no sustituye el ID del servidor.

Después de conectar el Gateway, Bixie compara `MATADOR_SERVER_ID` con los servidores que Matador incluye en `READY`. Si no coincide, la consola muestra el ID configurado y los IDs que sí llegaron en `READY`; revisa que la app esté instalada en el servidor de destino y que hayas copiado el ID del servidor, no el código del enlace. Bixie no inventa rutas HTTP de instalación ni crea invitaciones mediante endpoints no documentados.

## Qué está conectado

- Catálogo global de la aplicación para todos los servidores Matador donde se instale Bixie.
- Comandos nativos individuales hasta el límite de Matador; las rutas restantes se encuentran con `/bixie-more` y autocompletado. Los catálogos de Discord y Matador permanecen independientes.
- Fachada por interacción: servidor, canal, miembro y roles se resuelven desde el contexto Matador.
- Operaciones nativas cuando existe endpoint: mensajes, edición de canales y roles, asignación/quita de roles, expulsión, baneo/desbaneo y overwrites por canal.
- Componentes `button`, `menu`, `form` y `suggest`: se normalizan eventos Matador con sobre plano o `data` anidado y se adaptan a la fachada de interacciones de Bixie. Las respuestas que tardan reciben un `wait` automático antes de cinco segundos y después se editan.
- Los mensajes Matador con `buttons`, `menus` y `cards` se reconstruyen como componentes y embeds compatibles para que los controladores existentes puedan identificar sus IDs y valores.
- La referencia Python compartida por soporte confirma que Matador admite comandos contextuales con `kind="person"` y `kind="message"`, pero no detalla el esquema del objetivo que llega en el evento; Bixie no los registra hasta validar ese payload real y disponer de un controlador compatible.
- Las tarjetas conservan imágenes y GIF. Bixie renueva URL firmadas de adjuntos de Discord desde el historial del canal cuando el mensaje original sigue disponible; los archivos locales se suben a medios de Matador y las referencias `attachment://` se sustituyen por la URL devuelta.
- Los eventos `MESSAGE_CREATE` de Matador se adaptan a la fachada de mensajes de Bixie y pasan por los manejadores de prefijo `b;`, `b!`, `bix` y `bixie`.
- Sincronización de estructura únicamente en el servidor oficial de Bixie en Matador; los demás servidores administran sus propios canales y roles con los comandos globales de Bixie.

La API de bots de Matador no documenta consultas GET de miembros, roles o canales individuales ni un timeout de miembro. La fachada usa el snapshot `READY` y los eventos; si falta información de jerarquía o permisos, no debe fingir que la conoce. Las operaciones no soportadas tienen que fallar explícitamente en lugar de ejecutar llamadas de Discord.

## Estructura del servidor y publicaciones

La sincronización obtiene la estructura viva del servidor oficial de Discord indicado por `BIXIE_HOME_GUILD_ID` y la aplica exclusivamente al servidor oficial de Bixie en Matador (`130869014535602177`). Ningún otro servidor Matador recibe una copia de roles ni canales. El catálogo de comandos sí es global y funciona en todos los servidores donde esté instalada la app de Bixie. Los administradores de las demás comunidades organizan su propio servidor con los comandos y paneles de administración de Bixie.

En el servidor oficial de Bixie en Matador se reconcilian:
- Roles por nombre, con color, posición, hoist y mentionable.
- Categorías como contenedores normales cuando Matador las acepta y canales de texto, anuncios, voz, escenario y foro.
- Topic, posición y padre mediante PATCH cuando Matador acepta esos campos.
- Permisos individuales por canal. Las reglas heredadas de una categoría Discord se combinan con las del canal y se aplican al canal Matador hijo.

La reconciliación usa nombre, tipo y padre para reutilizar los recursos existentes. En el servidor oficial, la limpieza elimina únicamente los duplicados sobrantes que coinciden con una entrada de la estructura canónica de Discord (mismo nombre, tipo y canal padre). Los recursos personalizados que no coinciden con esa estructura se conservan. Los demás servidores Matador nunca pasan por esta limpieza.

### Permisos privados y roles elegidos

Matador recibe `allow` y `deny` como bitfields propios. La privacidad se gestiona por canal individual, no suponiendo que existan categorías privadas. Bixie combina los overwrites heredados de la categoría Discord con los del canal, aplica primero la denegación de visibilidad al rol predeterminado y luego las reglas de los roles autorizados. Si falta una equivalencia, el rol o la confirmación de Matador, ese canal privado se omite en vez de publicarse abierto.

`MATADOR_PERMISSION_MAP` traduce permisos de Discord a los bitfields propios de Matador. Acepta nombres de permisos reconocidos, incluso etiquetas de Matador como `View channels`, `Read history`, `Create invites`, `Use app commands` y `Share screen and camera`, pero sus valores deben ser los bitfields numéricos reales de Matador. No copies números de Discord ni inventes valores. Si no hay mapa, los canales privados quedan pendientes y no se crean como públicos. Si hay un mapa parcial, Bixie aplica solo los permisos con equivalencia y registra los que Matador no ofrece. Los overwrites individuales de miembros aún no se replican.

Bixie adapta estas etiquetas a sus equivalentes internos: `Manage server` → administrar servidor; `Create invites` → crear invitaciones; `Read history` → leer historial; `Use app commands` → usar comandos de aplicaciones; `Time out members` → moderar miembros; `Share screen and camera` → transmisión de vídeo. Matador no ofrece permisos separados para administrar/crear emojis: en Matador, Bixie usa `Manage server` como autorización para las operaciones de la sección Emoji. Esto no añade ese permiso al servidor ni concede permisos adicionales en Matador; es la comprobación local de Bixie.

La lista proporcionada tampoco incluye permisos específicos de hilos (`ManageThreads`, `CreatePublicThreads`, `CreatePrivateThreads` o `SendMessagesInThreads`). Bixie no los convierte silenciosamente en `Manage channels` o `Send messages`; las operaciones que dependan de hilos deben considerarse no disponibles en Matador hasta que la plataforma las soporte.

Los roles nuevos se crean con permisos globales en cero cuando no hay mapa de bits. Si ya existe un rol, Bixie conserva sus permisos actuales cuando no hay mapa. Con un mapa parcial, aplica solo los bits compatibles y deja fuera los que Matador no ofrece. El color, la posición, hoist y mentionable se envían como campos de estilo; los iconos personalizados de rol aún no tienen un contrato de Matador verificado.

El espejo de mensajes solo envía publicaciones creadas por la propia cuenta de Bixie en el servidor oficial de Discord y en los canales públicos provisionados. No copia mensajes de miembros, conversaciones de equipo, tickets ni registros privados. La conversión elimina emojis Unicode, emojis personalizados de Discord y etiquetas tipo `:nombre:` de todos los cuerpos que Bixie envía a Matador.

Estas rutas de estructura y mensajes están basadas en referencias comunitarias no oficiales de la API. Las pruebas automáticas validan el contrato local simulado, no sustituyen una comprobación real con tu token Matador. Revisa la consola de Altare después del reinicio antes de dar la estructura por terminada.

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
