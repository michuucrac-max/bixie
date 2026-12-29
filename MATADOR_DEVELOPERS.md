# Crear bots para Matador: guía de adaptación desde Discord

> Esta guía está escrita desde mi experiencia trasladando Bixie de Discord a Matador. No es un tutorial que asume que las dos plataformas funcionan igual: documenta las diferencias que me hicieron cambiar la arquitectura, los errores que tuve que evitar y los trucos que me permitieron reutilizar lógica sin intentar simular Discord entero.

## Antes de empezar: qué es SDK y qué no

Matador es la plataforma de chat. La integración de un bot se construye alrededor de una API HTTP y un Gateway WebSocket. No hay que confundir eso con las librerías que envuelven esos protocolos.

- **JavaScript / Node.js:** no he verificado un SDK oficial de JavaScript de Matador. En Bixie uso un cliente propio, `MatadorClient`, dentro de `matadorAdapter.js`. Para proyectos independientes, el ejemplo de esta guía usa `fetch` y `ws`, sin depender del código de Discord.
- **Python:** una persona del equipo de soporte de Matador me compartió la referencia del paquete que importa el módulo `matador`. Ahí se documentan `Bot`, `Interaction`, `ApiError` y las capacidades heredadas de `Core`. El ejemplo de este repositorio instala `matador-chat` y después importa `matador`; el nombre de instalación y el nombre de importación no son iguales.
- **JavaScript / Node.js:** esta referencia no muestra un SDK JavaScript equivalente. El ejemplo de Node utiliza `fetch` y `ws` directamente; no lo presento como un SDK oficial.
- **Otros lenguajes:** cualquier lenguaje con HTTPS y WebSocket puede implementar un cliente, pero antes hay que conocer los contratos HTTP y los eventos admitidos. El ejemplo cURL sirve para probar únicamente la autenticación que ya usa Bixie.

La referencia ampliada del SDK Python, con ejemplos de comandos, interacciones, formularios, sugerencias, errores y ciclo de vida, está en [MATADOR_SDK_REFERENCE.md](MATADOR_SDK_REFERENCE.md). La documentación de instalación del paquete se encuentra en [PyPI](https://pypi.org/project/matador-chat/).

## 1. Crear la aplicación y preparar las credenciales

1. Entra al portal de desarrolladores de Matador y crea una aplicación.
2. Abre la sección **Bot** y genera o restablece el token.
3. Guarda el token como secreto del entorno. No lo escribas directamente en el código, no lo subas a Git y no lo publiques en capturas.
4. Copia también el **Application ID**. No asumas que el ID del bot y el ID de la aplicación son intercambiables.
5. Añade el bot a los servidores donde deba trabajar y concede solo los permisos que realmente necesite.

Para Bixie uso variables separadas de las de Discord:

~~~env
MATADOR_TOKEN=PEGA_AQUI_EL_TOKEN_DEL_BOT
MATADOR_URL=https://matador.chat
MATADOR_APP_ID=ID_DE_LA_APLICACION
MATADOR_TEST_SERVER_ID=ID_DE_UN_SERVIDOR_DE_PRUEBAS
~~~

El token de Discord y el token de Matador son credenciales distintas. Nunca reutilices `TOKEN` de Discord como `MATADOR_TOKEN`.

**Regla de seguridad:** usa una aplicación de bot creada en el portal de desarrolladores. No conviertas una cuenta personal en un bot automatizado ni compartas credenciales de usuario para evitar crear la aplicación correctamente.

## 2. El modelo mental: Discord no es Matador

Cuando empecé a trasladar Bixie, el error más tentador era pensar: «si en Discord.js existe un método, Matador debe tener el equivalente». Esa suposición rompe bots.

Discord.js ofrece objetos, clases, colecciones y métodos de alto nivel. En Matador tengo que pensar primero en el evento o la solicitud HTTP que realiza la acción y después, si conviene, construir una pequeña fachada para reutilizar el controlador.

| En Discord / discord.js | En Matador | Qué cambia |
|---|---|---|
| `messageCreate` | Evento `MESSAGE_CREATE` del Gateway | El evento llega como un paquete con `t` y `d`. |
| `channel.send(...)` | `POST /channels/{channelId}/messages` | Se envía un payload propio de Matador. |
| `interaction.reply(...)` | `POST /interactions/{id}/{token}` | La respuesta depende del ID y token de la interacción recibida. |
| `interaction.editReply(...)` | `PATCH /interactions/{id}/{token}` | Edita la respuesta de esa interacción. |
| `EmbedBuilder` | `cards` | Una tarjeta no es un embed de Discord con otro nombre. |
| Botones de ActionRow | `buttons` | Se definen como elementos de Matador con su propio ID. |
| Select menus | `menus` | Los valores seleccionados llegan por el evento de componente. |
| Modales | Formularios (`form`) | Hay que adaptar la apertura y la recepción de sus campos. |
| `PermissionFlagsBits` | Bitfields propios de Matador | **No copies los números de permisos de Discord.** |
| `guild.channels.cache` | Snapshot `READY` más eventos de recursos | La caché debe actualizarse por servidor; no inventes datos que no llegaron. |
| Subcomandos y grupos nativos | Comandos y rutas adaptadas | Hay que diseñar un catálogo que encaje con las capacidades reales de Matador. |

La lógica del producto sí se puede compartir: cálculos, economía, reglas, validaciones, plantillas, acceso a la base de datos y reglas de negocio. Lo que no conviene compartir directamente son los objetos propios de discord.js, sus colecciones, sus payloads y sus permisos.

### Mantener actualizados roles y canales

El snapshot `READY` es una carga inicial, no una caché inmutable. Después de conectar:

- Aplica los cambios que llegan desde el Gateway al servidor indicado por el propio evento.
- Tras una escritura HTTP exitosa de Bixie, incorpora la respuesta al snapshot local.
- Las ediciones deben combinar los campos devueltos con los ya conocidos; no reemplaces un objeto completo con una respuesta parcial.
- Las eliminaciones deben retirar el recurso de las colecciones planas y de las categorías anidadas.
- Si el evento no incluye un servidor identificable o un ID de recurso, no lo apliques a otro servidor por aproximación.
- Al recibir un nuevo `READY` después de reconectar, sustituye el snapshot con la nueva fotografía del Gateway.

El adaptador de Bixie reconoce eventos de creación, actualización y eliminación cuyo nombre identifica un recurso `ROLE` o `CHANNEL`; también valida el contenido antes de modificar `readyData`. La documentación de Matador no enumera de forma exhaustiva los nombres y esquemas de esos eventos, así que los tipos que no coincidan con ese patrón o que lleguen incompletos se registran como avisos y no se fuerzan dentro de la caché.

Las escrituras exitosas de Bixie se actualizan incluso si Matador no envía un evento posterior. Esto cubre las acciones realizadas desde los comandos y paneles del propio bot, mientras que los cambios realizados fuera de Bixie dependen de que el Gateway entregue el evento correspondiente.

## 3. Primer contacto con la API: cURL

La API que usa esta integración tiene como base `https://matador.chat/api/v1/`. La autenticación del bot utiliza el esquema `Bot`.

~~~bash
curl https://matador.chat/api/v1/bot -H "Authorization: Bot $MATADOR_TOKEN" -H "Accept: application/json"
~~~

Esta consulta es una comprobación básica: permite saber si el token autentica correctamente. Si falla, revisa primero el token, la URL base y la respuesta HTTP antes de cambiar el código del Gateway.

Las rutas se construyen debajo de `/api/v1/`. En los ejemplos siguientes, los IDs se tratan como texto y se codifican al insertarlos en una URL.

## 4. JavaScript / Node.js sin un SDK oficial

Para un proyecto independiente, este ejemplo pequeño utiliza Node.js, `fetch` y el paquete `ws`:

~~~bash
npm install ws dotenv
~~~

Guarda las variables anteriores en un archivo `.env` local y crea `bot.mjs`. No subas el archivo `.env` al repositorio.

El ejemplo completo está en [examples/matador/node-bot.mjs](examples/matador/node-bot.mjs). Incluye:

- autenticación HTTP con el token del bot;
- lectura de la identidad del bot;
- conexión al Gateway WebSocket;
- respuesta a mensajes que contienen `ping`;
- respuesta a una interacción de comando `/ping`;
- reintentos limitados ante `429 slow_down`;
- reconexión del Gateway con espera progresiva.

La idea esencial de la conexión es:

~~~js
import WebSocket from "ws";

const gatewayUrl = new URL("/api/v1/gateway", "https://matador.chat");
gatewayUrl.protocol = "wss:";

const socket = new WebSocket(gatewayUrl, {
  headers: { Authorization: "Bot " + process.env.MATADOR_TOKEN }
});

socket.on("message", raw => {
  const packet = JSON.parse(raw.toString());

  if (packet.t === "READY") {
    console.log("Bot conectado");
  }

  if (packet.t === "MESSAGE_CREATE") {
    console.log("Mensaje recibido:", packet.d);
  }
});
~~~

No tomes este fragmento aislado como un bot completo: es solamente el núcleo del Gateway. Usa el archivo de ejemplo para ver cómo se añaden las respuestas y el cierre del proceso.

### Cliente propio de Bixie

Dentro de este repositorio, la clase `MatadorClient` está exportada desde `matadorAdapter.js`. Sus métodos principales son:

- `start()`: consulta el bot y abre el Gateway;
- `request(path, options)`: solicita una ruta de la API;
- `getBot()`: obtiene la identidad del bot;
- `registerCommands(commands, options)`: reemplaza el catálogo de comandos;
- `replyInteraction(id, token, payload)`: responde a una interacción;
- `editInteraction(id, token, payload)`: edita la respuesta;
- `retractInteraction(id, token)`: retira la respuesta;
- `uploadMedia(bytes, contentType)`: carga medios.

Este cliente pertenece a Bixie. No es un paquete independiente ni un SDK oficial. Depende de las librerías y adaptadores del proyecto; para copiarlo a otro bot hay que revisar también sus importaciones y dependencias.

## 5. Python usando el SDK de la referencia compartida por soporte

La librería que encontré se instala así:

~~~bash
python -m pip install "matador-chat[examples]"
~~~

Necesita Python 3.11 o superior. El extra `examples` instala también `python-dotenv`, utilizado por el ejemplo.

El archivo [examples/matador/python-bot.py](examples/matador/python-bot.py) muestra comandos, eventos, tarjetas, botones, menús, formularios, sugerencias y respuestas diferidas. Usa `Bot(token, ...)` para leer explícitamente `MATADOR_TOKEN` o `BOT_TOKEN`; la referencia de `Bot.from_env()` indica `BOT_TOKEN` como variable de entorno.

Un comando básico se parece a esto:

~~~python
import os
from matador import Bot

token = os.environ["MATADOR_TOKEN"]
bot = Bot(token, test_server="ID_DEL_SERVIDOR_DE_PRUEBAS")

@bot.command("ping", "Comprueba que el bot responde")
async def ping(ctx):
    await ctx.reply("Pong desde Matador", private=True)

bot.run()
~~~

**Importante:** el argumento `test_server` es deliberado. Al iniciar un bot que registra comandos, la librería reemplaza la lista completa de comandos de la aplicación. No pruebes con una lista parcial sobre el catálogo global de una aplicación que ya tiene comandos en producción.

La referencia compartida por soporte muestra que `Bot` hereda de `matador.core.Core`. Entre sus recursos aparecen `messages`, `channels`, `threads`, `dms`, `voice`, `files`, `servers`, `members`, `roles`, `events`, `invites` y `hooks`. La página enumera esos grupos, pero no expone ahí las firmas de todas sus operaciones. Consulta [la referencia ampliada](MATADOR_SDK_REFERENCE.md) antes de llamar un método concreto; no inventes parámetros por analogía con discord.py o discord.js.

### Tipo de comando: una diferencia importante del SDK

La referencia del SDK Python reserva `kind="person"` y `kind="message"` para colocar comandos en los menús contextuales de personas o mensajes. Para los comandos normales no hace falta enviar `kind="chat"`: deja el campo fuera y conserva las opciones compatibles (`text`, `number`, `flag`, `person`, `channel` y `role`). El adaptador de Bixie sigue esta convención al generar el catálogo.

En Bixie las interacciones lentas también reciben una respuesta inicial automática de espera antes del límite de cinco segundos; al terminar, el controlador edita esa respuesta. Esto evita que las funciones de moderación, consultas o paneles pierdan la interacción por tardar más en ejecutarse.

## 6. Copiar comandos de Discord sin romper la aplicación

Este fue uno de los problemas más importantes al adaptar Bixie.

### El registro puede reemplazar la lista entera

En la integración que he estado usando, el catálogo se publica con:

~~~http
PUT /api/v1/apps/{appId}/commands
~~~

El cuerpo contiene la lista completa. No es una operación de «añadir solo un comando»: un registro incompleto puede reemplazar los comandos que ya existían.

Por eso recomiendo:

1. construir el catálogo completo antes de registrarlo;
2. desarrollar y probar con un servidor de pruebas mediante el parámetro `?server={serverId}`;
3. comprobar el catálogo que quedó publicado;
4. hacer el registro global solo cuando la lista esté completa;
5. no ejecutar una sincronización de pruebas desde el proceso de producción.

Matador admite hasta 100 comandos nativos por aplicación según la integración actual. Publica primero las rutas importantes como comandos individuales y conserva los tipos de opción nativos: una opción Discord de persona se convierte en selector Matador de persona, una opción de canal en selector de canal y una opción de rol en selector de rol. Eso permite que las acciones administrativas reciban referencias reales en lugar de nombres escritos a mano.

### Comandos individuales y ruta de desbordamiento

En Bixie, el catálogo conserva cada ruta a su controlador original y registra sus nombres nativos siempre que haya espacio. Si hay más rutas que el máximo de 100, Bixie publica hasta 99 comandos individuales y utiliza la última plaza para `/bixie-more`. Este comando ofrece autocompletado para buscar una ruta restante y un campo `arguments` JSON para sus parámetros. Las rutas más importantes (como `/embed`, moderación, roles y tickets) reciben prioridad para permanecer como comandos individuales.

Antes del registro se consolidan nombres duplicados del origen. El adaptador rechaza cualquier catálogo duplicado en lugar de omitir entradas silenciosamente, porque Matador sustituye la lista completa en cada `PUT`.

Esto evita saturar el catálogo y no obliga a duplicar toda la lógica de cada módulo. El patrón general de despacho sigue siendo:

~~~js
const handlers = {
  ping: async interaction => reply(interaction, { content: "Pong" }),
  help: async interaction => reply(interaction, { content: "Comandos disponibles" }),
  balance: async interaction => reply(interaction, { content: "Consulta de saldo" })
};

async function dispatch(action, interaction) {
  const handler = handlers[action];

  if (!handler) {
    return reply(interaction, { content: "Acción desconocida." });
  }

  return handler(interaction);
}
~~~

La función `reply` de este fragmento representa tu adaptador de interacciones; no es un método nativo global de JavaScript.

### Mantén separados los catálogos de cada plataforma

No uses un único registro mutable para Discord y Matador. Mantén:

- un catálogo y registro de Discord;
- un catálogo y registro de Matador;
- un adaptador por plataforma;
- controladores de negocio compartidos cuando tenga sentido.

Así, actualizar comandos en Matador no borra ni modifica los de Discord. En Bixie, `matadorCommandBridge.js` se encarga de traducir las definiciones y `matadorCommandDispatcher.js` de dirigir las interacciones.

## 7. Mensajes, tarjetas, botones, menús y formularios

### Enviar y editar mensajes

La ruta usada para enviar mensajes es:

~~~http
POST /api/v1/channels/{channelId}/messages
Content-Type: application/json
Authorization: Bot <token>
~~~

Ejemplo de cuerpo:

~~~json
{
  "content": "Hola desde mi bot"
}
~~~

Para editar se usa `PATCH /channels/{channelId}/messages/{messageId}`; para borrar, `DELETE` sobre esa misma ruta.

### Tarjetas en lugar de asumir que existe EmbedBuilder

Un mensaje puede incluir tarjetas mediante `cards`. El SDK comunitario documenta hasta 10 tarjetas en un mensaje y campos para título, texto, color, imagen y otros metadatos.

~~~json
{
  "content": "Estado del servicio",
  "cards": [
    {
      "title": "Todo funciona",
      "text": "El bot está conectado.",
      "color": "#9b7be8",
      "fields": [
        { "name": "Gateway", "value": "Conectado" }
      ]
    }
  ]
}
~~~

No intentes enviar directamente el JSON producido por `EmbedBuilder` y dar por hecho que será idéntico. Crea una función que transforme tu embed de Discord en una tarjeta Matador y elimina los campos que no tengan una equivalencia verificada.

### Botones

Los botones viajan como parte del mensaje. Un botón de acción usa un ID propio; uno de URL abre un enlace.

~~~json
{
  "content": "¿Quieres continuar?",
  "buttons": [
    { "id": "confirm:yes", "label": "Confirmar", "main": true },
    { "id": "confirm:no", "label": "Cancelar" }
  ]
}
~~~

En el Gateway, el evento del botón llega como una interacción. Mantén el ID como una ruta estable y no dependas del texto visible del botón para identificar la acción.

### Menús

Los menús envían opciones con un valor y una etiqueta:

~~~json
{
  "content": "Selecciona una sección",
  "menus": [
    {
      "id": "section-picker",
      "hint": "Elige una opción",
      "choices": [
        { "value": "community", "label": "Comunidad" },
        { "value": "security", "label": "Seguridad" }
      ]
    }
  ]
}
~~~

La selección llega en los valores de la interacción. Comprueba esos valores en el servidor: nunca confíes en que la interfaz impida enviar una opción inesperada.

### Formularios

Los formularios tienen un identificador y campos. Un patrón típico es enviar el formulario desde una interacción y después recibir otra interacción con los valores introducidos. Comprueba campos obligatorios, longitud y permisos antes de guardar.

El ejemplo Python incluido enseña la forma de abrir un formulario y recibirlo con un manejador `@bot.form(...)`.

### Respuestas privadas y tareas largas

La librería Python documenta `private=True` para respuestas visibles solo para la persona que inició la interacción. En Bixie traduzco el concepto de respuesta efímera a la propiedad que acepta la API de Matador, en lugar de copiar sin cambios los flags de Discord.

Las interacciones deben recibir una primera respuesta dentro de cinco segundos según la referencia del SDK Python compartida por soporte. Para trabajo largo, usa la respuesta de espera (`wait`) y después edita la respuesta. La librería describe una ventana de hasta quince minutos para enviar el resultado tras esa espera. Verifica estos tiempos en la referencia vigente antes de diseñar tareas críticas.

## 8. Eventos y Gateway

La conexión WebSocket usa:

~~~text
wss://matador.chat/api/v1/gateway
~~~

La autenticación del Gateway usa el mismo esquema `Authorization: Bot <token>`.

Los paquetes observados siguen la forma:

~~~json
{
  "t": "MESSAGE_CREATE",
  "d": {
    "id": "ID_DEL_MENSAJE",
    "channel_id": "ID_DEL_CANAL",
    "content": "Hola"
  }
}
~~~

El campo `t` identifica el evento y `d` contiene los datos. En Bixie manejo especialmente `READY`, `MESSAGE_CREATE`, `INTERACTION` y la variante `INTERACTION_CREATE`. La librería Python enumera además eventos de actualización y eliminación de mensajes, reacciones, miembros, canales, servidores, escritura y voz; comprueba qué eventos entrega realmente tu aplicación.

### No tomes READY como una base de datos completa

Este fue otro error importante. El snapshot inicial sirve para iniciar una caché local, pero no equivale a una consulta completa de todos los miembros, canales, roles o permisos de todos los servidores.

- Guarda los datos que realmente vienen en `READY`.
- Actualiza la caché con eventos posteriores.
- Si no hay un dato, represéntalo como desconocido.
- No inventes métodos GET ni campos de respuesta.
- Si una operación necesita información que no está disponible, falla con un mensaje claro.

Para una aplicación multiservidor, cada evento debe conservar el ID del servidor y del canal al que pertenece. No uses el ID del servidor oficial como si fuera el servidor de todos los usuarios.

### Reconexión

Una desconexión del Gateway no debe cerrar necesariamente el proceso completo. Usa reconexión con espera progresiva y un máximo razonable. Bixie vuelve a intentar la conexión con un backoff limitado y reinicia el contador cuando vuelve a recibir `READY`.

No crees conexiones repetidas sin cerrar o descartar la anterior. Tampoco interpretes una caída del nodo de alojamiento como un fallo de autenticación o como un error del código del bot.

## 9. Multiservidor: configura cada comunidad por separado

En Bixie, el catálogo global de comandos está ligado a la aplicación y puede usarse en los servidores donde esté instalada. Eso no significa que deba copiarse la estructura de un servidor a todos los demás.

Mi regla para la arquitectura multiservidor es:

- el ID del servidor oficial solo identifica el servidor oficial;
- cualquier servidor Matador autorizado puede usar el bot;
- la configuración de cada comunidad se guarda con su propio `server_id`;
- los administradores de otros servidores crean y organizan sus propios canales y roles mediante los comandos disponibles;
- la sincronización automática de estructura desde Discord se limita al servidor oficial de Bixie.

No hagas un `if (serverId !== OFFICIAL_SERVER_ID) return` que bloquee las funciones del bot para otras comunidades. Usa el servidor oficial únicamente para el proceso que realmente necesita esa referencia.

## 10. Canales, categorías y permisos privados

No asumas que las categorías de Matador tienen el mismo comportamiento que las categorías de Discord. En el modelo que utiliza Bixie, la categoría funciona como contenedor y la privacidad se resuelve mediante permisos del canal.

Para crear un canal privado:

1. crea el canal;
2. niega la visibilidad al rol predeterminado;
3. añade los permisos de los roles que sí deben verlo;
4. comprueba que Matador aceptó cada escritura;
5. si falla la configuración de permisos, elimina el canal recién creado en vez de dejarlo abierto.

Los permisos se envían como bitfields propios de Matador, en campos como `allow` y `deny`. **Nunca copies los valores numéricos de `PermissionFlagsBits` de Discord.** Necesitas una tabla de equivalencias verificada y tests por permiso.

Si no conoces una equivalencia, no concedas acceso por aproximación. Fallar de forma segura es mejor que publicar accidentalmente un canal privado.

La integración de Bixie omite la réplica de un canal privado cuando no puede verificar las equivalencias o los roles necesarios. Los overwrites de miembros individuales tampoco deben darse por sincronizados si no existe una implementación que lo confirme.

## 11. Medios, archivos y GIF

No asumas que un archivo local puede insertarse en cualquier campo JSON como si fuera una URL.

El flujo que usa Bixie para imágenes y GIF es:

1. leer los bytes del archivo;
2. enviarlos a la ruta de medios con el tipo MIME correcto;
3. leer la URL que devuelve Matador;
4. sustituir las referencias locales por esa URL;
5. publicar el mensaje o tarjeta.

El cliente de Bixie contiene `uploadMedia(bytes, contentType)` y prepara referencias `attachment://nombre` antes de serializar el mensaje. No inventes una URL de CDN si la subida no devuelve una.

## 12. Límites, errores y trucos de diagnóstico

Las cifras que aparecen en las notas actuales de integración de Bixie son 1000 solicitudes por 20 segundos y 10 mensajes por canal cada 8 segundos. Son límites observados/documentados para esta integración y pueden cambiar; la respuesta de la API siempre tiene prioridad.

| Síntoma | Qué revisar |
|---|---|
| HTTP 401 | Token equivocado, vencido o mal guardado. |
| HTTP 403 | Permisos de la aplicación o del bot insuficientes. |
| HTTP 404 | ID o ruta incorrectos; comprueba qué endpoint está realmente disponible. |
| HTTP 429 / `slow_down` | Reduce frecuencia y respeta la espera indicada; no repitas en bucle. |
| Gateway cierra la conexión | Registra el código, reconecta con backoff y comprueba el estado del servicio. |
| La interacción expira | Envía la primera respuesta dentro del límite y usa una respuesta de espera para trabajos largos. |
| Faltan miembros o canales | Comprueba el snapshot y los eventos; no presupongas una consulta GET no documentada. |
| Se borran comandos que ya existían | Has publicado una lista parcial con un endpoint que reemplaza el catálogo completo. |
| Un canal privado aparece abierto | Se aplicaron permisos tarde, con valores incorrectos o sin verificar el resultado. |

Un truco que me ahorró tiempo fue separar el diagnóstico en tres capas: **HTTP**, **Gateway** y **adaptador de comandos**. Si HTTP autentica pero no llega `READY`, no sigas cambiando el catálogo. Si los eventos llegan pero los botones no responden, inspecciona el payload de interacción y el despacho. Si solo falla una acción administrativa, comprueba los datos y permisos de ese servidor.

### Auditoría del adaptador de Bixie (28 de diciembre de 2026)

Esta sección recoge tanto la inspección del código de `main` como los errores observados en los registros de producción del 28 de diciembre de 2026. Separa los fallos demostrados de las hipótesis que todavía necesitan una captura real del Gateway o una respuesta HTTP saneada.

#### 1. Error exacto de `/community test`

El registro muestra:

~~~text
No se pudo enviar la prueba: Cannot read properties of undefined (reading 'fetch')
~~~

La causa está localizada: `handleDashboardInteraction` llama a `sendCommunityEventTest(interaction.client, ...)`, y esa función intenta empezar con:

~~~js
const guild = await client.guilds.fetch(String(guildId));
~~~

La fachada de `interaction.client` que construye Matador no expone `guilds`; ofrece el usuario del bot, los canales del servidor actual y el cliente nativo. Por eso `client.guilds` es `undefined` y el acceso a `.fetch` falla antes de ejecutar la prueba.

La fachada de `interaction.client` que construye Matador no expone `guilds`; ofrece el usuario del bot, los canales del servidor actual y el cliente nativo. Por eso `client.guilds` era `undefined` y el acceso a `.fetch` fallaba antes de enviar la vista previa.

**Corrección publicada en `main`:** `sendCommunityEventTest` ahora acepta el contexto nativo `{ guild: interaction.guild, member: interaction.member }` cuando se ejecuta desde Matador. El flujo de Discord conserva su cliente y su búsqueda originales. La rama Matador ya no intenta recuperar el servidor con `client.guilds.fetch`, ni depende del cliente Discord global.

El envío de DMs también tiene dos superficies distintas:

- La fachada de miembro ya implementaba `member.user.send(payload)` mediante `POST /dms` y después `POST /channels/{dmChannelId}/messages`.
- El registro nuevo mostró que CAPTCHA usa `interaction.user.createDM()`, pero la fachada de usuario de la interacción no tenía ese método. `userFrom(value, client)` ahora expone `createDM()` y `send()` sobre el mismo flujo nativo de Matador. Se agregó una prueba local para ambos caminos.

La prueba manual sigue necesitando que el canal configurado aparezca en el snapshot `READY` del servidor actual y que Matador permita publicar allí. Si se elige una vista previa privada, también depende de que la API acepte la creación del DM y el envío del mensaje. Estos cambios están publicados, pero todavía requieren confirmación con una prueba real en Altare.

#### 1A. Por qué no se envían bienvenidas, despedidas y boosts automáticos

La prueba manual `/community test` y los avisos automáticos son rutas diferentes.

En Discord, `platforms/discord/index.js` conecta los eventos del cliente con estos controladores:

- `GuildMemberAdd` llama a `handleGuildMemberAdd`, que ejecuta la bienvenida pública/privada y otras acciones de entrada.
- `GuildMemberRemove` llama a `handleGuildMemberRemove`, que publica la despedida.
- `GuildMemberUpdate` llama a `handleGuildMemberUpdate`, que compara el estado anterior y posterior del miembro para detectar un nuevo boost y procesar su anuncio/rol.

En la implementación Matador inspeccionada, `platforms/matador/runtime.js` solo registra manejadores para `INTERACTION`, `INTERACTION_CREATE` y `MESSAGE_CREATE`. No conecta eventos de alta, baja ni actualización de miembros a esos controladores compartidos. Por eso, aunque los canales y mensajes estén configurados, la bienvenida, la despedida y el anuncio de boost automáticos no se ejecutan en Matador.

No es suficiente registrar los mismos nombres de eventos de Discord: la referencia Python compartida por soporte enumera `Bot.on`, pero no desarrolla allí los nombres ni el esquema de los eventos de ciclo de vida de miembros para Matador. Hay que confirmar esos nombres y sus payloads reales antes de conectarlos. El boost además requiere conocer el estado anterior y posterior del miembro, o un evento nativo específico que confirme el impulso.

**Diagnóstico añadido al runtime:** el listener genérico ahora registra eventos cuyo nombre contenga `MEMBER`, `BOOST` o `PREMIUM`. Solo imprime el tipo, el ID de servidor y los nombres de las claves del payload; no imprime usuarios ni el contenido del evento. Esta traza sirve para descubrir el contrato real, pero todavía no envía anuncios ni llama a los manejadores de Discord.

Hasta conectar esos eventos nativos, `/community test` solo prueba manualmente el envío de una vista previa. No demuestra que Matador vaya a detectar una futura entrada, salida o activación de boost.

#### 2. Interacciones que se quedan cargando

El puente crea una respuesta automática de espera aproximadamente a los 3,5 segundos —ajustable mediante `interactionAckTimeoutMs`, con un máximo interno de 4,5 segundos— para intentar respetar el plazo de respuesta inicial de Matador.

Sin embargo, hay una ruta de error que puede dejar la respuesta diferida sin terminar:

- En `dispatchMatadorSlashInteraction`, si un controlador falla después de que la interacción ya está diferida, el bucle retorna al detectar `interaction.deferred`.
- En `dispatchMatadorComponentInteraction`, la captura de errores también retorna cuando encuentra `interaction.deferred`.
- Esos retornos no garantizan que se ejecute `editReply()` con un resultado final. Si la respuesta inicial ya mostró «Bixie está procesando tu solicitud…», puede quedarse así aunque el controlador haya fallado.
- Además, el watchdog invoca la espera con un rechazo capturado sin registrarlo. Si Matador rechaza también esa respuesta inicial, el fallo puede quedar oculto.

Esto identifica una causa concreta posible de la carga infinita, no significa que todas las interacciones fallen por el mismo motivo. La corrección del despachador debe asegurar que todo error posterior a un `wait()` edite la respuesta pendiente con un mensaje final y que cualquier error al confirmar la interacción quede registrado. Un handler no debe interpretar `deferred === true` como prueba de que el trabajo terminó.

Al diagnosticar una interacción real, registrar de forma segura: tipo de evento, nombre de comando, estado de respuesta (`replied`/`deferred`), resultado HTTP de la confirmación y etiqueta del controlador. Nunca registrar el token de interacción ni la URL completa del endpoint.

#### 3. Menús, formularios y respuestas de texto

Hay que distinguir dos interacciones:

- Un **menú de selección** devuelve opciones en `values`.
- Un **formulario** permite escribir texto y devuelve campos del formulario.

Para las acciones de Bixie que piden texto, `collectMatadorDashboardText` genera un identificador de formulario, un título y un campo obligatorio llamado `value`. Al recibir el envío, `handleMatadorDashboardTextForm` comprueba el identificador, el usuario y el servidor, y lee ese campo desde `options` o `fields`.

El registro real contiene este rechazo de Matador:

~~~text
[BIXIE][MATADOR][FORMS] No se pudo abrir el formulario: Forms need an id, a title and 1 to 10 fields
~~~

El código local sí construye un ID, un título y un campo para el formulario de texto. Por tanto, el mensaje demuestra que **el cuerpo que Matador recibió no fue aceptado como un formulario válido**, pero por sí solo no revela si el problema está en el sobre `form`, en la serialización de los campos o en el esquema que espera el servidor. Los tests actuales simulan el envío y la recepción; no prueban el contrato real del endpoint ni el evento real de envío.

Consecuencias:

- Las acciones de panel que necesitan texto pueden no abrir el formulario.
- Si el formulario no se abre, la persona no puede enviar el texto y el controlador no puede continuar normalmente.
- Aunque el formulario se abra, la recepción debe devolver el ID esperado y el campo `value`; de lo contrario, Bixie debe responder que no recibió el campo y no guardar cambios.
- No se debe tratar un selector normal como si fuese una entrada de texto ni inventar el valor escrito a partir de la etiqueta del menú.

La siguiente comprobación debe comparar el cuerpo JSON realmente enviado a Matador —con valores personales y tokens retirados— y el sobre real del evento de formulario recibido, con el esquema que acepta el servidor. Hasta completar esa prueba, no se debe anunciar que la entrada libre de texto funciona en producción.

El último registro reveló además un error diferente al de los formularios:

~~~text
Failed to deserialize the JSON body into the target type:
choices[0]: invalid type: map, expected a string
~~~

Ese error corresponde al autocompletado de comandos. El runtime y la fachada estaban enviando objetos `{ name, value }`, pero Matador validó cada elemento de `choices` como una cadena. **Corrección publicada en `main`:** los dos caminos de sugerencias ahora serializan los valores como cadenas. Se actualizaron las pruebas para rechazar el formato anterior. Falta comprobar el autocompletado en una interacción real de Matador.

#### 4. GIF e imágenes: URL pública de medios

El registro de `/happy` muestra:

~~~text
Matador recibió «molly-interaction.gif», pero no devolvió una URL pública para mostrarlo.
~~~

El adaptador lee los bytes del archivo, llama a la ruta de medios `POST /media` y busca una URL HTTPS en campos conocidos como `url`, `media_url`, `cdn_url` o equivalentes anidados. Si la respuesta no contiene una URL reconocible, lanza el error en lugar de publicar una referencia rota.

Esto confirma que la subida utilizada por ese comando no produjo una URL pública en el formato que Bixie reconoce. No demuestra por sí solo si Matador no creó el medio o si devolvió el enlace bajo otro contrato. Para resolverlo hay que inspeccionar la respuesta JSON saneada de `POST /media` y adaptar `mediaUrlOf` al campo documentado. No se debe fabricar una URL a partir de un ID ni asumir un dominio CDN.

La renovación de URL firmadas de adjuntos que ya viven en Discord es un flujo distinto: depende del cliente Discord asociado y puede no estar disponible en `npm run start:matador`. No mezclar ese límite con el error de subida local de `/happy`.

#### 5. Error de `b;profile` al mostrar el avatar

El registro de producción muestra un error de validación de `EmbedBuilder.setThumbnail()` durante `profilePageEmbed`.

La fachada de usuario Matador define `displayAvatarURL()` como `avatar_url || avatar || null`. En cambio, el perfil siempre ejecuta:

~~~js
.setThumbnail(social.avatarUrl || user.displayAvatarURL({ size: 512 }))
~~~

Si no hay avatar utilizable ni una imagen guardada en el perfil social, se entrega un valor nulo al constructor del embed y este rechaza el campo. La construcción debe comprobar que el valor es una URL válida antes de llamar a `setThumbnail`; si no hay imagen, debe omitir la miniatura o usar un recurso de fallback válido.

Este error sí explica el fallo de `b;profile` que aparece en el log. No demuestra que los datos de economía estén corruptos: el perfil falla al construir el embed antes de poder mostrar sus secciones.

#### 6. Economía y perfil: un solo estado compartido entre Discord y Matador

La economía de Bixie es **global entre las dos plataformas**. Los comandos de Discord y Matador reutilizan el mismo módulo de negocio y la misma estructura `state.globalUsers[userId]`. La función `user(guildId, userId)` usa el ID de usuario como clave de cartera; el servidor no forma parte de esa clave.

Por ello, deben compartirse entre Discord y Matador:

- Bolts de la billetera y el banco.
- Inventario, objetos y mejoras.
- Empleo actual, turnos, propinas, trabajos completados y progreso.
- Estadísticas, misiones, recompensas y enfriamientos personales.

No se deben crear carteras separadas por plataforma ni mover el saldo o el empleo a `guilds[guildId]`. El adaptador de cada plataforma debe conservar el mismo identificador canónico de Bixie para una misma cuenta.

Lo que sí es propio de cada servidor se guarda por separado en `state.guilds[guildId]`, por ejemplo el mercado temporal, las subastas y su configuración. Las sesiones activas de minijuegos y turnos se identifican por `guildId:userId`: el turno en curso pertenece al servidor donde se inició, pero la cartera y el empleo de la persona siguen siendo globales.

El registro de arranque indica que los documentos principales de economía se cargaron desde el almacenamiento de Discord (`users: 5`, `guilds: 19`, `items: 64`). Eso confirma que el estado fue leído, no que una operación real de saldo o empleo haya terminado correctamente. En los registros compartidos no aparece una ejecución completa de `/balance`, `/work` o un comando económico equivalente; por ello, el fallo general reportado de economía todavía necesita una prueba de operación y su resultado.

#### 7. Error 10062 de tickets: pertenece a Discord, no a Matador

El registro incluye `DiscordAPIError[10062]: Unknown interaction` en `handleTicketsInteraction`, al intentar ejecutar `ButtonInteraction.update()` desde `platforms/discord/index.js`.

Ese error fue devuelto por la API de Discord. Debe investigarse en el flujo Discord de tickets —por ejemplo, cuándo se confirma la interacción y si se intenta responder más de una vez o fuera de su ventana válida—, pero no es evidencia de un fallo del Gateway Matador. Mantener separados los registros y las correcciones de cada plataforma evita arreglar una capa mientras se rompe la otra.

#### 8. Qué demuestra el arranque y qué no demuestran los tests

En el registro compartido se observa:

- Autenticación HTTP de Matador correcta.
- Conexión WebSocket y recepción de `READY`.
- Catálogo global publicado: `100/100` comandos, con 99 comandos nativos directos para 170 rutas y rutas restantes mediante `/bixie-more`.
- `npm run test:matador`: 87 tests aprobados, 0 fallidos.

Esto demuestra que el proceso arranca, se autentica, recibe `READY`, publica el catálogo y supera las pruebas locales del adaptador. No demuestra que todos los controladores de negocio, respuestas diferidas, formularios reales, imágenes, botones o menús funcionen al interactuar con la aplicación de Matador.

El cierre que muestra `SIGINT`, guardado de datos y apagado controlado aparece como parte del reinicio solicitado por Altare; no es por sí mismo una caída inesperada del bot.

#### 9. Registro seguro para continuar el diagnóstico

Para cada fallo, conservar el nombre de la ruta, el tipo de interacción, el código HTTP, el código de error de Matador y las claves del cuerpo de respuesta. En formularios y medios, inspeccionar la forma del JSON sin valores privados ni bytes.

No compartir tokens de bot, encabezados `Authorization`, tokens de interacción ni URLs completas de `/interactions/{id}/{token}`. En el registro de Discord compartido aparece una URL de callback que contiene un token de interacción; hay que tratar esa parte como credencial temporal y redactarla antes de volver a compartir logs.

## 13. Qué reutilizar y qué reescribir al copiar un bot de Discord

| Parte del bot original | Recomendación |
|---|---|
| Reglas de negocio y cálculos | Reutilizar. |
| Base de datos y modelos propios | Reutilizar, añadiendo el contexto de plataforma y servidor si hace falta. |
| Controladores que dependen directamente de discord.js | Extraer la lógica y dejar las llamadas de plataforma en un adaptador. |
| Catálogo Slash de Discord | Transformar a un catálogo Matador independiente. |
| Embeds y componentes | Convertir a cards, buttons, menus y forms. |
| Permisos y overwrites | Reescribir el mapeo; no copiar bitfields. |
| Caché de guild, roles, canales y miembros | Reconstruir con snapshots y eventos disponibles. |
| Registro y sincronización de comandos | Implementar por plataforma, sin compartir el registro mutable. |
| Logs y telemetría | Compartir el formato, pero incluir plataforma, servidor, evento y ruta. |

Mi truco principal fue dejar de intentar que Matador pareciera Discord. Es más estable tener una capa pequeña que convierte los datos de Matador a las formas internas que el código necesita, y mantener explícitas las funciones que no tienen equivalencia.

## 14. Pruebas antes de producción

1. Usa una aplicación y un servidor de pruebas.
2. Prueba primero `GET /bot`.
3. Conecta el Gateway y espera `READY`.
4. Comprueba la recepción de `MESSAGE_CREATE`.
5. Prueba un comando que responda rápido.
6. Prueba una respuesta privada.
7. Prueba un botón, un menú y un formulario.
8. Prueba una tarjeta con imagen y un GIF.
9. Prueba una acción administrativa en un servidor de laboratorio.
10. Verifica los permisos privados con una cuenta que no tenga acceso.
11. Simula una respuesta 429 y una desconexión del Gateway.
12. Comprueba que publicar el catálogo de pruebas no modifica el catálogo global.

En Bixie ejecuto:

~~~bash
npm run test:matador
~~~

Estas pruebas automatizan el contrato local y los escenarios simulados. No reemplazan una comprobación real con un token Matador ni garantizan que una ruta no documentada siga disponible.

El registro de producción compartido ejecutó 87 pruebas en la revisión anterior a las correcciones posteriores de DMs, sugerencias y contexto de `/community test`. Los tests nuevos para esos cambios están ya en `main`, pero no se deben contar como aprobados hasta que Altare ejecute de nuevo `npm run test:matador`.

## Referencias de este repositorio

- `matadorAdapter.js`: cliente HTTP, Gateway, reintentos, medios y respuestas de interacciones.
- `matadorCommandBridge.js`: transformación de comandos, mensajes, tarjetas, botones, menús y la fachada de plataforma.
- `matadorCommandDispatcher.js`: despacho hacia los controladores existentes.
- `matadorRuntime.js`: inicio, eventos, reconexión, registro de comandos y aislamiento multiservidor.
- `matadorServerSync.js`: sincronización estructural limitada al servidor oficial.
- `MATADOR_SETUP.md`: configuración de Bixie en Altare y límites conocidos.
- `examples/matador/node-bot.mjs`: ejemplo autónomo para Node.js.
- `examples/matador/python-bot.py`: ejemplo Python con el SDK Python documentado en la referencia compartida por soporte.

Esta guía combina tres niveles que deben mantenerse diferenciados: (1) la interfaz Python que aparece en la referencia compartida por soporte; (2) las rutas HTTP y los eventos que usa actualmente el adaptador propio de Bixie; y (3) las decisiones de arquitectura de Bixie. La referencia Python no es una especificación OpenAPI y no enumera por sí sola todas las rutas HTTP. Cuando una ruta, permiso, campo o firma no está documentada, la recomendación es inspeccionarla o confirmarla y probarla en un servidor de laboratorio, nunca habilitarla en producción por intuición.
