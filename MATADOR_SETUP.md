# Bixie en Matador

Bixie puede conectarse a Discord y Matador desde el mismo proceso Node.js. Discord conserva su comportamiento actual; Matador usa una conexión paralela con su propio token.

## Variables de Altare

En Altare → Bixie → Inicio / Variables configura:

- `MATADOR_TOKEN`: token del bot de Matador.
- `MATADOR_URL`: `https://matador.chat`.
- `MATADOR_APP_ID`: ID de la aplicación Matador.
- `MATADOR_SERVER_ID`: `130868429702823936`, servidor Matador de destino.
- `BIXIE_HOME_GUILD_ID`: `1578155596480249927`, servidor oficial de Discord que aporta los comandos globales y administrativos.
- `MATADOR_SYNC_COMMANDS`: `true` para sincronizar el catálogo desde Discord (predeterminado).
- `MATADOR_CLEAN_GLOBAL_COMMANDS`: `true` para retirar definiciones globales antiguas de la app Bixie después de registrar el catálogo limitado al servidor de destino.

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
4. Después de que Discord complete su inicio y publique el catálogo de comandos, Bixie obtiene los comandos globales y el catálogo administrativo específicamente de `BIXIE_HOME_GUILD_ID`; si ese servidor no está disponible, la sincronización falla en lugar de copiar accidentalmente otro servidor.
5. Convierte las opciones y subcomandos de Discord al formato plano de Matador y prioriza los comandos principales.
6. Si el catálogo cabe, publica todas las rutas individualmente. Si supera el límite de 100, publica hasta 99 comandos directos y añade `/bixie-more` para el resto: su campo `command` ofrece autocompletado y `arguments` recibe un objeto JSON con las opciones de la ruta elegida. Todas las rutas permanecen disponibles en el despachador.
7. Reemplaza la lista de comandos del servidor Matador de destino con `PUT /api/v1/apps/{app}/commands?server={serverId}` y conserva un mapa interno para despachar comandos directos y los de `/bixie-more`.
8. Si `MATADOR_CLEAN_GLOBAL_COMMANDS=true`, consulta las definiciones de la app y elimina solo las que no tienen `server_id`; no elimina los comandos asociados a otros servidores Matador.

Si `MATADOR_TOKEN` no existe, Bixie funciona como antes, solo en Discord. Un error de conexión o sincronización de Matador se registra sin cancelar el inicio de Discord.

## Importante: el registro reemplaza la lista completa

Matador admite como máximo 100 comandos nativos por app. Bixie usa el `PUT` con `?server={serverId}` para limitar la actualización al servidor elegido. Si hay más de 100 rutas, publica 99 comandos individuales y reserva una plaza para `/bixie-more`; sus sugerencias permiten buscar rutas adicionales y `arguments` recibe las opciones en JSON. El contador de estado distingue comandos nativos, rutas cubiertas y rutas del router.

Si necesitas detener temporalmente la sincronización, configura `MATADOR_SYNC_COMMANDS=false`. Bixie seguirá conectándose al Gateway, pero no actualizará las definiciones de comandos.

## Qué está conectado

- Catálogo global de Discord más el catálogo administrativo del servidor oficial configurado.
- Subcomandos convertidos a comandos planos, por ejemplo `/mod warn` a `/mod-warn`.
- Cobertura del catálogo completo mediante comandos directos y `/bixie-more`, con sugerencias y argumentos JSON para las rutas que exceden el límite.
- Traducción de opciones string, integer/number, boolean, user, channel y role.
- Fachada con el snapshot de roles, canales y miembros disponible en el Gateway de Matador.
- Operaciones básicas compatibles: enviar mensajes, editar canales y roles, asignar/quitar roles, expulsar y banear miembros.
- Conversión de respuestas a texto, tarjetas, botones, menús y formularios.

La fachada no inventa APIs de Discord que Matador no expone. Las operaciones que requieren consultar miembros fuera del snapshot, timeouts, hilos, acciones contextuales o permisos no disponibles pueden indicar incompatibilidad. No se debe considerar cada módulo migrado hasta probar sus operaciones concretas en Matador.

## Estructura del servidor y publicaciones

La sincronización lee el servidor oficial actual directamente de Discord usando `BIXIE_HOME_GUILD_ID`. No usa el antiguo `BIXIE_SERVER_SETUP_PLAN`. En cada inicio consulta roles y canales en vivo y actualiza o crea:
- Roles no administrados, incluyendo nombre limpio, color, posición, hoist y mentionable.
- Categorías y canales de texto, anuncios, voz, escenario y foro que Matador pueda representar.
- Descripciones/topic y relación con categoría cuando la API acepta esos campos.
- Reglas de acceso por rol cuando existe una traducción de bits válida.

La sincronización es idempotente y no borra roles, canales ni mensajes existentes. Los elementos se relacionan por nombre normalizado, pero las publicaciones se mapean por ID de canal actual de Discord.

### Permisos privados y roles elegidos

Matador recibe `allow` y `deny` como bitfields propios. La referencia comunitaria de API consultada no publica una equivalencia oficial con los bits de `PermissionFlagsBits` de Discord. Para no exponer tickets, equipo o seguridad, Bixie **no crea una categoría privada hasta que todas sus reglas por rol se puedan traducir**; tampoco crea sus canales hijos si la categoría no quedó asegurada. Los canales privados independientes se omiten porque la API consultada no documenta creación atómica con sus permisos.

Cuando Altare confirme los valores de Matador, configura `MATADOR_PERMISSION_MAP` con un objeto JSON cuyas claves sean nombres de permisos de Discord y cuyos valores sean los bits correspondientes de Matador. Por ejemplo, la forma sería `{"ViewChannel":"<bit_matador>","SendMessages":"<bit_matador>"}`; los marcadores no son valores válidos. No copies números de Discord a ciegas. Las reglas se aplican al rol equivalente por ID sincronizado, incluyendo `@everyone`; los overwrites individuales de miembros no se copian.

Los roles se crean con permisos globales en cero cuando falta una traducción completa. Así se conserva su decoración sin conceder privilegios por accidente. El color, la posición, hoist y mentionable se envían como campos de estilo; los iconos personalizados de rol aún no tienen un contrato de Matador verificado.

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

La sincronización no copia listas completas de miembros, asignaciones históricas de roles, contenido histórico de canales, reacciones, hilos ni mensajes de personas. El Gateway puede entregar solo una parte de los miembros; los comandos que requieran recuperar a alguien fuera del snapshot no se pueden garantizar. Las categorías privadas quedan pendientes hasta que `MATADOR_PERMISSION_MAP` incluya todos los bits usados por sus reglas.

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

Las pruebas cubren autenticación, Gateway, reconexión, cobertura del catálogo completo mediante `/bixie-more`, autocompletado, sincronización desde el servidor vivo, decoración de roles, idempotencia y protección de categorías privadas.

Respeta los límites de Matador: 1000 solicitudes por 20 segundos y 10 mensajes por canal cada 8 segundos. Las interacciones deben recibir una primera respuesta dentro de cinco segundos; para tareas largas se usa `wait` y luego `PATCH`.

## Permisos del personal en Matador

Bixie convierte los nombres de permiso de Matador a los equivalentes que esperan sus controladores. Por ejemplo, `manage_server` se interpreta como `ManageGuild`, `manage_messages` como `ManageMessages`, `moderate_members` o `timeout_members` como `ModerateMembers`, y `kick_users` / `ban_users` como sus permisos equivalentes. También acepta bitfields numéricos cuando Matador los devuelve. Esto no convierte al personal en administrador: cada acción conserva su comprobación específica. En el panel de moderación, el equipo puede abrir la vista de acciones con permisos reales de moderación; la configuración de seguridad y los registros continúan reservados a quienes pueden gestionar el servidor.

La sincronización actual sí replica la estructura pública del servidor vivo de Discord y las decoraciones de los roles compatibles. Los canales privados solo se añaden cuando ya existe una categoría de Matador con el bloqueo del rol predeterminado confirmado y `MATADOR_PERMISSION_MAP` traduce todas las reglas; la API consultada no permite confirmar una creación privada atómica, así que Bixie no crea una categoría privada nueva como pública para luego cerrarla. No se copian miembros completos, mensajes históricos ni conversaciones privadas.
