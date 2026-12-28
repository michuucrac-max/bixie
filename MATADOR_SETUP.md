# Bixie en Matador

Bixie puede conectarse a Discord y Matador desde el mismo proceso Node.js. Discord conserva su comportamiento actual; Matador usa una conexión paralela con su propio token.

## Variables de Altare

En Altare → Bixie → Inicio / Variables configura:

- `MATADOR_TOKEN`: token del bot de Matador.
- `MATADOR_URL`: `https://matador.chat`.
- `MATADOR_APP_ID`: ID de la aplicación Matador.
- `MATADOR_SERVER_ID`: `130868429702823936`, servidor Matador de destino.
- `BIXIE_HOME_GUILD_ID`: `1578155596480249927`, servidor oficial de Discord que aporta los comandos globales y administrativos.
- `MATADOR_SYNC_COMMANDS`: `true` para sincronizar el catálogo completo desde Discord (predeterminado).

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
5. Convierte las opciones y subcomandos de Discord al formato plano de Matador, prioriza las funciones principales y aplica el máximo de 100 comandos que permite una aplicación.
6. Reemplaza la lista de comandos de la aplicación con un único `PUT /api/v1/apps/{app}/commands` y conserva un mapa interno de rutas para despachar los comandos seleccionados a los controladores de Bixie.

Si `MATADOR_TOKEN` no existe, Bixie funciona como antes, solo en Discord. Un error de conexión o sincronización de Matador se registra sin cancelar el inicio de Discord.

## Importante: el registro reemplaza la lista completa

Matador documenta que `PUT /api/v1/apps/{app}/commands` reemplaza toda la lista y que una aplicación admite como máximo 100 comandos. Utiliza una aplicación dedicada a Bixie. Cuando `MATADOR_SYNC_COMMANDS=true`, las definiciones registradas manualmente en el portal se sustituyen por hasta 100 comandos seleccionados del catálogo de Discord. Se priorizan ayuda, ping, perfiles, economía y herramientas principales; los comandos secundarios que superen el límite se omiten y se indica la cantidad en una única línea de consola.

Si necesitas detener temporalmente la sincronización, configura `MATADOR_SYNC_COMMANDS=false`. Bixie seguirá conectándose al Gateway, pero no actualizará las definiciones de comandos.

## Qué está conectado

- Catálogo de comandos Slash de Discord convertido a comandos Matador, con un máximo de 100 por aplicación.
- Subcomandos convertidos a comandos planos (por ejemplo, `/mod warn` pasa a `/mod-warn`).
- Selección determinista y priorizada cuando el catálogo de Bixie supera el límite de Matador.
- Traducción de opciones string, integer/number, boolean, user, channel y role.
- Despacho hacia los controladores slash existentes de Bixie cuando son compatibles con la fachada de interacción.
- Conversión de respuestas de Discord a texto, tarjetas, botones, menús y formularios de Matador.
- Respuestas diferidas mediante `wait` y edición mediante `PATCH`.
- Rutas iniciales para eventos de botones, menús y formularios; los controladores de componentes aún requieren adaptación específica por módulo.

## Límites de la API documentada

La documentación proporcionada describe autenticación del bot, Gateway, registro de comandos, respuestas de interacción, tarjetas, botones, menús, formularios, webhooks y OAuth. Todavía no incluye los endpoints necesarios para consultar o modificar servidores, canales, miembros, roles y permisos.

Por esa razón, el puente no simula esas operaciones ni concede permisos administrativos. Los comandos que dependan de objetos o acciones específicas de Discord pueden mostrar que necesitan adaptación. No se deben considerar migrados todos los módulos hasta implementar y probar las operaciones equivalentes que Matador realmente exponga.

OAuth es independiente del token del bot. El fallo de `/authorize` no debería bloquear la conexión directa del bot, pero sí las funciones que dependan de identificar o autorizar cuentas humanas.

## Archivos

- `matadorAdapter.js`: API HTTP, respuestas de interacción y Gateway WebSocket.
- `matadorCommandBridge.js`: conversión del catálogo, opciones y payloads.
- `matadorCommandDispatcher.js`: despacho a los controladores existentes y compatibilidad limitada.
- `matadorRuntime.js`: conexión, reconexión y sincronización del catálogo.
- `matador.js`: punto de entrada alternativo para una instancia Matador independiente.
- `index.js`: proceso principal de Discord y Matador.

## Pruebas

Ejecuta:

```bash
npm run test:matador
```

Las pruebas cubren autenticación, Gateway, reconexión y límites, sincronización del catálogo, el máximo de 100 comandos, conversión de subcomandos, respuestas, tarjetas, botones, menús y reducción de logs de rate limit.

Respeta los límites de Matador: 1000 solicitudes por 20 segundos y 10 mensajes por canal cada 8 segundos. Las interacciones deben recibir una primera respuesta dentro de cinco segundos; para tareas largas se usa `wait` y luego `PATCH`.

## Permisos del personal en Matador

Bixie convierte los nombres de permiso de Matador a los equivalentes que esperan sus controladores. Por ejemplo, `manage_server` se interpreta como `ManageGuild`, `manage_messages` como `ManageMessages`, `moderate_members` o `timeout_members` como `ModerateMembers`, y `kick_users` / `ban_users` como sus permisos equivalentes. También acepta bitfields numéricos cuando Matador los devuelve. Esto no convierte al personal en administrador: cada acción conserva su comprobación específica. En el panel de moderación, el equipo puede abrir la vista de acciones con permisos reales de moderación; la configuración de seguridad y los registros continúan reservados a quienes pueden gestionar el servidor.

La sincronización actual traslada el catálogo de comandos. No es todavía una migración completa de categorías, canales, roles, permisos, usuarios ni mensajes: no he encontrado una API pública de estructura de servidores de Matador documentada en la integración existente, así que no inventaré endpoints ni copiaré conversaciones o datos privados.
