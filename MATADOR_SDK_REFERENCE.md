# Referencia ampliada del SDK Python de Matador

> Esta guía amplía la referencia compartida por una persona del equipo de soporte de Matador: [matador.html](https://matador.bjarnos.dev/matador.html). Está escrita desde la experiencia de adaptar Bixie desde Discord. El objetivo es explicar qué hace cada pieza, cómo conectarla y, sobre todo, qué no debemos asumir.

## 1. Cómo leer esta documentación

La referencia enlazada documenta el paquete Python que importa el módulo `matador`. La página identifica estas piezas principales:

- `ApiError`: excepción para errores devueltos por Matador.
- `Bot`: cliente para una aplicación de bot creada en el portal de desarrolladores.
- `Interaction`: contexto de una interacción de comando, botón, menú, formulario o sugerencia.
- `SelfBot`: cliente que inicia sesión como una cuenta de usuario normal.

La página también enumera recursos heredados de `matador.core.Core`, como `messages`, `channels`, `servers` y `files`.

**No confundas la referencia del SDK con una especificación completa de endpoints HTTP.** La página muestra clases, propiedades y métodos del SDK. En los recursos heredados enumera los nombres de los grupos, pero no todas las firmas, rutas HTTP, parámetros ni esquemas de respuesta. No es correcto inventar esas piezas por similitud con Discord.

En esta documentación utilizo estas etiquetas:

- **Documentado en la referencia:** firma, propiedad o comportamiento que aparece expresamente en la referencia compartida por soporte.
- **Ejemplo de adaptación:** código que muestra cómo estructuraría un bot, pero que debe probarse con una aplicación de laboratorio.
- **Implementación de Bixie:** comportamiento que existe en el adaptador propio del repositorio; no significa que sea un SDK oficial de JavaScript ni que todas las aplicaciones deban implementarlo igual.

## 2. Instalación y credenciales

El proyecto de ejemplo usa el paquete de Python publicado como `matador-chat`, cuyo módulo de importación es `matador`:

~~~bash
python -m pip install "matador-chat[examples]"
~~~

El extra `examples` instala las dependencias que utiliza el ejemplo, como `python-dotenv`. El ejemplo requiere Python 3.11 o posterior, tal como se indica en la documentación del paquete que se había consultado para Bixie.

Crea un archivo `.env` local:

~~~env
MATADOR_TOKEN=tu_token_de_bot
MATADOR_TEST_SERVER_ID=id_de_un_servidor_de_pruebas
~~~

No subas ese archivo al repositorio ni pegues el token en capturas, registros o mensajes. Usa un token generado para una aplicación de bot en el portal de desarrolladores.

El método `Bot.from_env()` busca la variable `BOT_TOKEN`. Si tu proyecto ya utiliza `MATADOR_TOKEN`, puedes pasarla de forma explícita al constructor `Bot(token, ...)`, como hace el ejemplo de esta guía. No asumas que `from_env()` leerá cualquier nombre de variable.

## 3. La clase Bot

La firma documentada es:

~~~python
Bot(token, *, app=None, test_server=None, **options)
~~~

Parámetros:

| Parámetro | Para qué sirve |
|---|---|
| `token` | Token del bot creado en el portal de desarrolladores. |
| `app` | ID de la aplicación. La clase puede buscarla si se omite. |
| `test_server` | Limita el registro de comandos al servidor indicado. Úsalo al desarrollar. |
| `shard` | Opción documentada para bots grandes; el ejemplo de la referencia usa una pareja como `(0, 4)`. |
| `retries` | Cantidad de intentos cuando Matador pide que se reduzca la velocidad. |
| `**options` | Opciones adicionales del cliente. Revisa la versión instalada antes de depender de opciones no descritas. |

La instancia expone:

- `bot.commands`: acceso al sistema de comandos.
- `bot.interactions`: acceso al sistema de interacciones.
- `bot.app`: aplicación asociada.
- `bot.test_server`: servidor de pruebas configurado.

También dispone de:

~~~python
await bot.me()
~~~

Este método obtiene la aplicación y el usuario del bot. Es útil para comprobar con qué identidad se conectó la aplicación, pero no reemplaza una comprobación del Gateway.

### Importante: los comandos se reemplazan como conjunto

La documentación de `Bot.command` advierte que, cuando el bot inicia, sus comandos reemplazan la lista completa de comandos de la aplicación. No interpretes cada decorador como un registro independiente que solo agrega una entrada.

Por eso:

1. declara todos los comandos que quieres publicar;
2. prueba con `test_server="ID_DEL_SERVIDOR_DE_PRUEBAS"`;
3. revisa la lista completa antes de habilitar el registro global;
4. evita iniciar una versión de prueba con un catálogo parcial en la aplicación de producción.

Este comportamiento es especialmente importante al copiar un bot grande de Discord. Un ejemplo que solo registra `/ping` puede reemplazar comandos que ya existían.

## 4. Crear comandos y definir opciones

La firma documentada es:

~~~python
@bot.command(name, about=None, *, options=(), **fields)
~~~

El decorador conecta un nombre de comando con una función. Las opciones que completa la persona se convierten en argumentos de la función que atiende el comando.

Cada opción es un diccionario. La referencia documenta estos campos:

| Campo | Uso |
|---|---|
| `name` | Nombre de la opción. |
| `about` | Descripción breve. |
| `kind` | Tipo: `text`, `number`, `flag`, `person`, `channel` o `role`. |
| `required` | `True` cuando la persona debe completar la opción. |
| `choices` | Lista de valores seleccionables. |
| `suggest` | `True` para pedir sugerencias al manejador `Bot.suggest` mientras se escribe. |

Una opción omitida llega como `None`, salvo que el argumento de la función tenga un valor predeterminado.

### Ejemplo: comando con opciones opcionales y obligatorias

~~~python
@bot.command(
    "report",
    "Crea un reporte para el equipo",
    options=[
        {
            "name": "title",
            "about": "Título del reporte",
            "kind": "text",
            "required": True
        },
        {
            "name": "priority",
            "about": "Prioridad del reporte",
            "kind": "number",
            "choices": [1, 2, 3]
        },
        {
            "name": "anonymous",
            "about": "Ocultar el nombre al publicar",
            "kind": "flag"
        }
    ]
)
async def report(interaction, title, priority=None, anonymous=None):
    priority = 2 if priority is None else priority
    anonymous = False if anonymous is None else anonymous

    await interaction.reply(
        f"Reporte recibido: {title}. Prioridad: {priority}. "
        f"Anónimo: {anonymous}.",
        private=True
    )
~~~

El ejemplo demuestra la conversión de opciones en argumentos. Antes de usar los valores para cambiar permisos, publicar contenido o ejecutar una acción administrativa, valida el contenido en el servidor. Que una opción aparezca en un selector no significa que el dato recibido deba considerarse confiable.

### Comandos de menú contextual

La referencia también indica que puedes pasar `kind="message"` o `kind="person"` para ubicar el comando en el menú contextual de un mensaje o de una persona.

~~~python
@bot.command(
    "inspect-message",
    "Revisa un mensaje desde su menú contextual",
    kind="message"
)
async def inspect_message(interaction):
    # La forma exacta del objetivo debe comprobarse con un evento real.
    await interaction.reply("Solicitud recibida.", private=True)
~~~

La referencia compartida por soporte confirma el tipo de contexto, pero no especifica en ese apartado el esquema completo del mensaje o persona objetivo. Inspecciona el objeto recibido antes de implementar una función que dependa de esos datos.

Para comandos normales (Slash/chat), omite `kind`: el SDK usa ese campo cuando necesitas el contexto especial de persona o mensaje. En particular, no copies `kind="chat"` por analogía con discord.js u otra API.

## 5. La clase Interaction

Los manejadores de comandos, botones, menús y formularios reciben una instancia de `Interaction` como primer argumento.

La referencia documenta estas propiedades:

| Propiedad | Significado |
|---|---|
| `bot` | Instancia del bot. |
| `data` | Datos enviados por Matador para la interacción. |
| `id` | ID de la interacción. |
| `token` | Token de respuesta de la interacción. |
| `kind` | Tipo de interacción. |
| `name` | Nombre del comando o ID del componente. |
| `options` | Valores introducidos en un comando o formulario. |
| `values` | Valores elegidos en un menú. |
| `argument` | Parte del ID que sigue a los dos puntos. |
| `channel_id` | Canal donde ocurrió la interacción. |

La referencia define `kind` como `button`, `menu`, `form` o `suggest`; cualquier otro valor corresponde a un comando. Esta regla importa al escribir un despachador: no supongas que todos los comandos llevan obligatoriamente `kind="chat"`.

### Responder una interacción

La clase ofrece:

- `answer(**fields)`: respuesta de bajo nivel. Acepta exactamente los campos de `matador.api.Messages.send`.
- `reply(content=None, **fields)`: responde con un mensaje.
- `wait(**fields)`: indica que la operación está en curso.
- `update(content=None, **fields)`: modifica el mensaje sobre el que se pulsó el botón, en vez de crear otro.
- `show_form(id, title, fields)`: abre un formulario.
- `suggest(choices)`: ofrece opciones mientras se escribe.
- `edit(content=None, **fields)`: edita la respuesta del bot.
- `delete()`: retira la respuesta del bot.

Las respuestas aceptan `private=True` para mostrarse únicamente a la persona que inició la interacción.

### El límite de cinco segundos

La referencia establece que hay que responder dentro de cinco segundos o llamar primero a `wait()`. Después de usar `wait()`, la respuesta real debe enviarse dentro de los siguientes quince minutos.

Ejemplo:

~~~python
@bot.command("status", "Consulta el estado del servicio")
async def status(interaction):
    await interaction.wait(content="Estoy consultando el estado…")

    # Sustituye esta línea por una consulta real y acotada.
    result = "El servicio está disponible."

    await interaction.edit(content=result)
~~~

Para operaciones que pueden tardar, responde primero con `wait()` y edita la respuesta después. No mantengas una interacción abierta mientras realizas tareas que podrían exceder la ventana documentada.

### Diferencia entre reply, update y edit

- Usa `reply()` para enviar una respuesta nueva.
- Usa `update()` cuando una interacción de componente deba modificar el mensaje original donde estaba el botón.
- Usa `edit()` para cambiar una respuesta que tu bot ya envió.

No son nombres intercambiables. Si el usuario pulsa un botón de «Cerrar», normalmente necesitas modificar el mensaje que contiene ese botón, no crear otro mensaje que diga «Cerrado».

## 6. Botones

La firma documentada es:

~~~python
@bot.button(id)
~~~

Un manejador registrado para `"vote"` también recibe IDs como `"vote:yes"`. La parte después de los dos puntos aparece en `interaction.argument`.

Ejemplo:

~~~python
@bot.button("vote")
async def vote(interaction):
    choice = interaction.argument

    if choice not in {"yes", "no"}:
        await interaction.reply("Opción no válida.", private=True)
        return

    await interaction.reply(f"Tu respuesta fue: {choice}.", private=True)
~~~

El identificador es el contrato entre el mensaje y el manejador. Mantenlo estable y valida el argumento recibido; no utilices el texto visible del botón como si fuera una clave interna.

Para modificar el mensaje original del botón:

~~~python
@bot.button("close")
async def close_panel(interaction):
    await interaction.update("Panel cerrado.")
~~~

## 7. Menús de selección

La firma documentada es:

~~~python
@bot.menu(id)
~~~

Los valores elegidos llegan en `interaction.values`.

Ejemplo de envío de un menú desde un comando:

~~~python
@bot.command("sections", "Muestra las secciones disponibles")
async def sections(interaction):
    await interaction.reply(
        "Selecciona una sección:",
        menus=[
            {
                "id": "section-picker",
                "hint": "Elige una sección",
                "choices": [
                    {"value": "community", "label": "Comunidad"},
                    {"value": "security", "label": "Seguridad"},
                    {"value": "tools", "label": "Herramientas"}
                ]
            }
        ]
    )


@bot.menu("section-picker")
async def section_selected(interaction):
    allowed = {"community", "security", "tools"}
    selected = [
        value for value in interaction.values
        if value in allowed
    ]

    if not selected:
        await interaction.reply("No seleccionaste una sección válida.", private=True)
        return

    await interaction.reply(
        "Seleccionaste: " + ", ".join(selected),
        private=True
    )
~~~

El ejemplo valida los valores contra una lista permitida. Haz esa comprobación en el backend incluso si la interfaz solo presenta opciones válidas.

## 8. Formularios

La referencia define:

~~~python
@bot.form(id)
~~~

Para abrir uno, usa:

~~~python
await interaction.show_form(id, title, fields)
~~~

La página muestra los campos con una estructura como:

~~~python
[
    {
        "id": "comment",
        "label": "¿Qué ocurrió?",
        "long": True
    }
]
~~~

Los datos enviados llegan después en `interaction.options`.

Ejemplo:

~~~python
@bot.command("feedback", "Envía una opinión al equipo")
async def feedback(interaction):
    await interaction.show_form(
        "feedback-form",
        "Enviar opinión",
        [
            {
                "id": "comment",
                "label": "¿Qué te gustaría comentar?",
                "long": True
            }
        ]
    )


@bot.form("feedback-form")
async def receive_feedback(interaction):
    comment = str(interaction.options.get("comment") or "").strip()

    if not comment:
        await interaction.reply("El comentario está vacío.", private=True)
        return

    if len(comment) > 2000:
        await interaction.reply("El comentario es demasiado largo.", private=True)
        return

    # Guarda el comentario usando el almacenamiento de tu aplicación.
    await interaction.reply("Gracias por enviar tu opinión.", private=True)
~~~

Los nombres `id`, `label` y `long` aparecen en la referencia. Si necesitas otros campos visuales, comprueba la versión instalada del SDK y la respuesta que Matador admite antes de depender de ellos.

## 9. Sugerencias mientras se escribe

La clase `Bot` documenta un manejador `suggest(command)`; la interacción dispone de `suggest(choices)`.

En la opción del comando se activa con `"suggest": True`:

~~~python
@bot.command(
    "lookup",
    "Busca una sección",
    options=[
        {
            "name": "query",
            "about": "Nombre o parte del nombre",
            "kind": "text",
            "suggest": True
        }
    ]
)
async def lookup(interaction, query):
    await interaction.reply(f"Buscando: {query}", private=True)


@bot.suggest("lookup")
async def lookup_suggestions(interaction):
    await interaction.suggest([
        "community",
        "security",
        "tickets",
        "tools"
    ])
~~~

Las sugerencias son una ayuda de interfaz, no una regla de autorización. Repite las comprobaciones de permisos y de valores al ejecutar el comando real.

## 10. Eventos, dispatch y ciclo de vida

La referencia enumera estos métodos en `Bot`:

- `dispatch(event)`: pasa un evento a sus manejadores.
- `prepare()`: se ejecuta antes de conectar.
- `me()`: obtiene la aplicación y el usuario del bot.

Y estos métodos heredados de `Core`:

- `on`
- `listen`
- `start`
- `cancel_handlers`
- `run`
- `close`

El fragmento de ejemplo del repositorio usa `@bot.on("READY")` y `@bot.on("MESSAGE_CREATE")` para registrar manejadores. La referencia enumera `on`, pero no desarrolla ahí todas las firmas de cada tipo de evento.

### Ejemplo básico de eventos

~~~python
@bot.on("READY")
async def ready(data):
    print("El Gateway notificó READY.")


@bot.on("MESSAGE_CREATE")
async def message_created(data):
    print(
        "Mensaje recibido:",
        data.get("id"),
        "en el canal:",
        data.get("channel_id")
    )
~~~

Adapta el acceso a los campos después de inspeccionar un evento real. No supongas que un evento de mensaje tiene exactamente las mismas propiedades que un objeto de discord.py.

### El método prepare puede ejecutarse más de una vez

La referencia indica que `prepare()` corre antes de conectarse y vuelve a ejecutarse si Matador no puede alcanzarse o presenta un problema.

Si sobrescribes ese método, diseña sus acciones para que sean idempotentes: ejecutarlo dos veces debe dejar el mismo resultado que ejecutarlo una vez. No coloques ahí una acción que cree duplicados, envíe anuncios repetidos o regenere recursos sin comprobar primero su existencia.

Ejemplo de estructura:

~~~python
class MyBot(Bot):
    async def prepare(self):
        # Carga configuración local y prepara recursos reutilizables.
        # Comprueba el estado antes de crear o modificar algo.
        self.settings = load_settings()
~~~

`load_settings()` representa una función propia del proyecto, no un método de Matador.

### Cierre correcto

Al detener el proceso, utiliza el ciclo de vida del cliente (`close()`) o el mecanismo de cierre que tenga la aplicación que lo aloja. Evita dejar conexiones WebSocket abiertas o tareas que sigan intentando responder después del apagado.

## 11. ApiError: manejar errores de Matador

La referencia documenta:

~~~python
class ApiError(Exception):
    # status, code, message
    ...
~~~

Sus datos visibles principales son:

| Campo | Significado |
|---|---|
| `status` | Estado HTTP, por ejemplo `403`. |
| `code` | Nombre corto para el programa, por ejemplo `forbidden`, o `None`. |
| `message` | Explicación legible para una persona. |

Ejemplo:

~~~python
from matador import ApiError

try:
    await interaction.reply("Operación completada.")
except ApiError as error:
    print("Matador rechazó la operación.")
    print("HTTP:", error.status)
    print("Código:", error.code)
    print("Mensaje:", error.message)
    raise
~~~

No trates cada error como si fuera temporal. Un `403` normalmente requiere revisar permisos; repetirlo indefinidamente no lo arregla. Un error de límite de velocidad requiere reducir la frecuencia y respetar la espera indicada. Evita registrar tokens o encabezados de autorización al diagnosticar.

## 12. Recursos heredados de Core

La clase `Bot` hereda de `matador.core.Core`. La página enumera los siguientes recursos:

| Recurso | Área funcional | Qué se puede afirmar con la referencia |
|---|---|---|
| `messages` | Mensajes | Existe un grupo de operaciones de mensajes. |
| `channels` | Canales | Existe un grupo para canales. |
| `threads` | Hilos | Existe un grupo para hilos. |
| `dms` | Mensajes directos | Existe un grupo para DMs. |
| `voice` | Voz | Existe un grupo relacionado con voz. |
| `files` | Archivos | Existe un grupo para archivos. |
| `servers` | Servidores | Existe un grupo para servidores. |
| `members` | Miembros | Existe un grupo para miembros. |
| `roles` | Roles | Existe un grupo para roles. |
| `events` | Eventos | Existe un grupo para eventos. |
| `invites` | Invitaciones | Existe un grupo para invitaciones. |
| `hooks` | Hooks | Existe un grupo de hooks. |
| `http` | Cliente HTTP | La referencia enumera este recurso. |

La página también enumera `shard`, `request`, `on`, `listen`, `start`, `cancel_handlers`, `run` y `close` como miembros heredados.

**La lista anterior es un inventario de nombres, no una promesa de firmas.** La referencia compartida por soporte no muestra en ese bloque qué argumentos recibe cada método de `channels`, `servers`, `roles` o `files`, ni qué estructura exacta devuelve. No conviertas el nombre `servers` en una llamada inventada como `servers.get_all()` sin comprobar que ese método existe.

### Inspeccionar la versión instalada

Cuando necesites conocer una operación concreta, inspecciona el objeto instalado. Este ejemplo imprime los miembros públicos y, cuando Python puede obtenerla, su firma:

~~~python
import inspect

def show_public_api(resource):
    print("Recurso:", type(resource).__name__)

    for name in sorted(dir(resource)):
        if name.startswith("_"):
            continue

        member = getattr(resource, name)

        if callable(member):
            try:
                signature = inspect.signature(member)
            except (TypeError, ValueError):
                signature = "(firma no disponible)"

            print(f"{name}{signature}")
~~~

Después de crear el bot puedes inspeccionar, por ejemplo:

~~~python
show_public_api(bot.messages)
show_public_api(bot.channels)
show_public_api(bot.servers)
show_public_api(bot.roles)
show_public_api(bot.files)
~~~

Este procedimiento ayuda a explorar el paquete instalado, pero no sustituye la documentación de permisos ni confirma que una operación esté habilitada para tu aplicación. Para cambios administrativos, prueba primero en un servidor donde puedas revertir el resultado.

## 13. SelfBot: por qué no usarlo para un bot normal

La referencia incluye `SelfBot`, que inicia sesión como una cuenta de usuario. También incluye una advertencia: los términos de Matador establecen que las cuentas de bot deben crearse en el portal de desarrolladores y que automatizar una cuenta normal puede terminar en un baneo.

Para Bixie y para cualquier bot nuevo, usa `Bot` con un token de aplicación creado en el portal. No uses `SelfBot` para evitar el proceso de crear una aplicación ni para automatizar una cuenta personal.

La clase `SelfBot` enumera recursos como:

- `messages`, `channels`, `invites`, `servers`, `files`;
- `auth`, `account`, `links`, `people`, `interactions`;
- `posts`, `discover`, `github`, `apps`, `oauth`, `admin`;
- `me()` para obtener el usuario autenticado.

Que estos nombres aparezcan en la referencia no los convierte en una alternativa adecuada para una aplicación de bot.

## 14. Ejemplo completo: bot Python para un servidor de pruebas

El archivo [examples/matador/python-bot.py](examples/matador/python-bot.py) contiene un ejemplo ejecutable con:

- token cargado desde el entorno;
- servidor de pruebas obligatorio;
- comando `ping`;
- comando con opciones;
- botón con argumento;
- menú de selección;
- formulario;
- sugerencias de opciones;
- respuesta privada y manejo de errores.

Para ejecutarlo:

~~~bash
python -m pip install "matador-chat[examples]"
python examples/matador/python-bot.py
~~~

El programa exige `MATADOR_TEST_SERVER_ID` para evitar que un ejemplo incompleto reemplace los comandos globales de producción.

## 15. JavaScript y otros lenguajes: qué cambia

La referencia compartida por soporte que usamos como referencia es la documentación del SDK Python. No documenta una clase JavaScript `Bot` con los mismos decoradores.

Por eso el repositorio mantiene dos ejemplos diferentes:

- [Python](examples/matador/python-bot.py): usa el SDK importado como `matador`.
- [Node.js](examples/matador/node-bot.mjs): usa `fetch` y `ws` para hablar con la API HTTP y el Gateway.

No copies literalmente los decoradores Python a JavaScript. En Node implementa una tabla de manejadores y adapta el paquete recibido a tus funciones:

~~~js
const handlers = {
  ping: async interaction => {
    await answerInteraction(interaction, "Pong desde Node.js.");
  }
};

async function dispatchCommand(interaction) {
  const handler = handlers[interaction?.name];

  if (!handler) {
    await answerInteraction(interaction, "Comando desconocido.");
    return;
  }

  await handler(interaction);
}
~~~

Este es un patrón de organización JavaScript, no un método de Matador. La función `answerInteraction` debe utilizar el ID y el token de la interacción recibida, como hace el cliente de ejemplo.

Para implementar el mismo bot en otro lenguaje, separa tres piezas: cliente HTTP autenticado, cliente WebSocket y despachador de interacciones. No compartas objetos específicos de Discord ni presupongas que las respuestas de una plataforma tienen el mismo formato.

## 16. Cómo adaptar un bot de Discord

| En un bot de Discord | En el SDK de Matador | Trabajo de adaptación |
|---|---|---|
| `SlashCommandBuilder` / slash command | `@bot.command(...)` | Traducir nombre, descripción y opciones. |
| Opción STRING | `kind="text"` | Validar contenido y longitud. |
| Opción INTEGER / NUMBER | `kind="number"` | Comprobar límites y convertir unidades si hace falta. |
| Opción BOOLEAN | `kind="flag"` | Tratar el valor omitido como `None`. |
| Opción USER | `kind="person"` | Revisar qué objeto o ID llega en la interacción real. |
| Opción CHANNEL | `kind="channel"` | Comprobar que el canal pertenece al servidor adecuado. |
| Opción ROLE | `kind="role"` | No asumir que los permisos de Discord son equivalentes. |
| Button handler | `@bot.button(id)` | Usar IDs estables y validar `argument`. |
| Select menu | `@bot.menu(id)` | Validar `values` en el servidor. |
| Modal | `@bot.form(id)` | Leer y validar `options`. |
| Autocomplete | `@bot.suggest(command)` | Devolver opciones mediante `interaction.suggest()`. |
| Respuesta efímera | `private=True` | No copiar flags internos de Discord. |
| Defer / respuesta diferida | `wait()` y luego `edit()` | Responder dentro de los tiempos documentados. |
| Editar mensaje del componente | `update()` | Modificar la publicación original. |

La lógica de negocio se puede compartir: economía, reglas, niveles, validación, cálculos y almacenamiento. Las llamadas de plataforma, los permisos, la caché, los eventos y el registro de comandos deben vivir en adaptadores separados.

En Bixie esto significa conservar un catálogo de Discord y otro de Matador. El registro de comandos de una plataforma nunca debe sobrescribir el de la otra.

## 17. Multiservidor: configuración y aislamiento

El SDK acepta `test_server` en el constructor del bot para limitar el registro de comandos a un servidor durante el desarrollo. Eso es una herramienta de prueba; no debe convertirse en una condición que limite dónde puede funcionar la aplicación en producción.

Para un bot multiservidor:

1. conserva el ID del servidor que originó cada interacción;
2. guarda preferencias y configuración con una clave que incluya ese ID;
3. comprueba permisos dentro del servidor donde se ejecutó el comando;
4. no mezcles canales, roles ni miembros de servidores distintos;
5. trata un dato ausente como desconocido, no como permiso concedido;
6. separa el servidor de pruebas del destino global de publicación.

En Bixie, el servidor oficial solo se utiliza para la sincronización estructural que fue diseñada expresamente para ese servidor. Las demás comunidades conservan sus propios canales y roles y administran su configuración mediante los comandos disponibles.

## 18. Qué confirma y qué no confirma esta página

| Tema | Estado según la página |
|---|---|
| Crear un cliente de bot | Documentado con `Bot(token, app=None, test_server=None, **options)`. |
| Registrar comandos | Documentado con `Bot.command`; reemplaza la lista completa al iniciar. |
| Tipos de opciones | Documentados: text, number, flag, person, channel y role. |
| Botones | Documentados con `Bot.button` y `Interaction.argument`. |
| Menús | Documentados con `Bot.menu` y `Interaction.values`. |
| Formularios | Documentados con `Bot.form`, `show_form` y `Interaction.options`. |
| Sugerencias | Documentadas con `Bot.suggest` e `Interaction.suggest`. |
| Respuesta de interacción | Documentada con ventana inicial de cinco segundos y espera de hasta quince minutos. |
| Excepciones | Documentadas mediante `ApiError` con status, code y message. |
| Recursos de mensajes/canales/servidores | Se enumeran, pero ese bloque no especifica todas las operaciones ni sus argumentos. |
| Rutas REST HTTP | No se enumeran como una tabla completa de endpoints en esta página. |
| Esquemas de respuesta REST | No se incluyen de forma exhaustiva en esta página. |
| Permisos y bitfields | No se proporciona ahí una tabla completa de equivalencias con Discord. |
| SDK JavaScript | No se documenta en esta referencia Python. |

Esta separación evita que la documentación de Bixie convierta suposiciones del adaptador en reglas oficiales de Matador. Si el equipo de soporte proporciona después una especificación OpenAPI, un listado de rutas o ejemplos de payloads HTTP, se debe añadir como otra referencia, sin mezclarla con la documentación del SDK Python.

## 19. Pruebas recomendadas antes de producción

- [ ] Ejecutar el bot con un token de aplicación de pruebas.
- [ ] Configurar `test_server` y comprobar que el catálogo de prueba aparece en el servidor correcto.
- [ ] Confirmar que el catálogo completo no elimina comandos de producción.
- [ ] Ejecutar un comando sin opciones.
- [ ] Ejecutar un comando con cada tipo de opción usado por el proyecto.
- [ ] Comprobar que las opciones opcionales llegan como `None`.
- [ ] Probar botones válidos y argumentos inesperados.
- [ ] Probar menús con valores válidos e inválidos.
- [ ] Abrir un formulario y validar su contenido.
- [ ] Probar sugerencias y después ejecutar el comando real.
- [ ] Probar respuesta privada.
- [ ] Probar una tarea que necesite `wait()` y `edit()`.
- [ ] Simular un error y registrar `status`, `code` y `message` sin exponer el token.
- [ ] Desconectar y reconectar el Gateway.
- [ ] Confirmar que `prepare()` no crea recursos duplicados.
- [ ] Verificar las operaciones de canales, roles y servidores en un entorno aislado.

Las pruebas de sintaxis solo comprueban que el código puede analizarse. No demuestran que el token funcione, que el servidor permita una operación ni que todos los endpoints estén disponibles para tu aplicación.

## Referencias del proyecto

- [Referencia Python compartida por soporte](https://matador.bjarnos.dev/matador.html)
- [Guía de desarrollo y adaptación desde Discord](MATADOR_DEVELOPERS.md)
- [Configuración de Bixie en Matador](MATADOR_SETUP.md)
- [Ejemplo Python](examples/matador/python-bot.py)
- [Ejemplo Node.js](examples/matador/node-bot.mjs)
- [Paquete Python](https://pypi.org/project/matador-chat/)
