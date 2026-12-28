import os

from dotenv import load_dotenv
from matador import ApiError, Bot

load_dotenv()

# Usa un bot creado en el portal de desarrolladores.
token = (os.getenv("MATADOR_TOKEN") or os.getenv("BOT_TOKEN") or "").strip()
if not token:
    raise SystemExit("Define MATADOR_TOKEN o BOT_TOKEN en tu archivo .env.")

# Nunca pruebes con un catálogo parcial sobre la aplicación de producción:
# al iniciar, los comandos de esta instancia reemplazan la lista de la app.
test_server = os.getenv("MATADOR_TEST_SERVER_ID", "").strip()
if not test_server:
    raise SystemExit("Define MATADOR_TEST_SERVER_ID con un servidor de pruebas.")

app_id = os.getenv("MATADOR_APP_ID", "").strip() or None
bot = Bot(token, app=app_id, test_server=test_server, retries=3)


@bot.on("READY")
async def on_ready(data):
    # No asumas que READY contiene todos los canales o miembros del servidor.
    print("Matador envió READY.")
    print("Campos recibidos:", ", ".join(sorted(data.keys())))


@bot.on("MESSAGE_CREATE")
async def on_message(message):
    # Este ejemplo solo observa el evento. Para enviar mensajes normales,
    # consulta la firma de la operación disponible en bot.messages.
    print(
        "Mensaje:",
        message.get("id"),
        "| canal:",
        message.get("channel_id")
    )


@bot.command("ping", "Comprueba que el bot responde")
async def ping(interaction):
    await interaction.reply("Pong desde Python.", private=True)


@bot.command(
    "report",
    "Crea un reporte con opciones",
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
            "about": "Publicar sin mostrar el nombre",
            "kind": "flag"
        }
    ]
)
async def report(interaction, title, priority=None, anonymous=None):
    # Matador entrega None cuando una opción opcional no fue completada.
    priority = 2 if priority is None else priority
    anonymous = False if anonymous is None else anonymous

    await interaction.reply(
        f"Reporte: {title}. Prioridad: {priority}. Anónimo: {anonymous}.",
        private=True
    )


@bot.command(
    "poll",
    "Publica una pregunta con botones",
    options=[
        {
            "name": "question",
            "about": "Pregunta que se mostrará",
            "kind": "text",
            "required": True
        }
    ]
)
async def poll(interaction, question):
    await interaction.reply(
        cards=[{"title": question}],
        buttons=[
            {"id": "vote:yes", "label": "Sí", "main": True},
            {"id": "vote:no", "label": "No"}
        ]
    )


@bot.button("vote")
async def on_vote(interaction):
    # El manejador "vote" también recibe IDs como "vote:yes".
    # El texto después de los dos puntos se expone como argument.
    choice = interaction.argument

    if choice not in {"yes", "no"}:
        await interaction.reply("Voto no válido.", private=True)
        return

    await interaction.reply(
        "Tu voto fue: " + choice,
        private=True
    )


@bot.command("choose", "Muestra un menú de selección")
async def choose(interaction):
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
async def on_section_selected(interaction):
    allowed = {"community", "security", "tools"}
    selected = [
        value for value in interaction.values
        if value in allowed
    ]

    if not selected:
        await interaction.reply(
            "No seleccionaste una opción válida.",
            private=True
        )
        return

    await interaction.reply(
        "Seleccionaste: " + ", ".join(selected),
        private=True
    )


@bot.command("feedback", "Abre un formulario")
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
async def on_feedback(interaction):
    comment = str(interaction.options.get("comment") or "").strip()

    if not comment:
        await interaction.reply("El comentario está vacío.", private=True)
        return

    if len(comment) > 2000:
        await interaction.reply("El comentario es demasiado largo.", private=True)
        return

    # Guarda el contenido en el almacenamiento de tu aplicación antes
    # de confirmar que quedó registrado.
    await interaction.reply("Gracias por enviar tu opinión.", private=True)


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
    await interaction.reply(
        f"Buscando la sección: {query}",
        private=True
    )


@bot.suggest("lookup")
async def lookup_suggestions(interaction):
    await interaction.suggest([
        "community",
        "security",
        "tickets",
        "tools"
    ])


@bot.command("status", "Ejemplo de una tarea que puede tardar")
async def status(interaction):
    # La respuesta inicial debe enviarse dentro de cinco segundos.
    await interaction.wait(content="Estoy consultando el estado…")

    # Sustituye este resultado de ejemplo por una consulta real.
    result = "El servicio está disponible."

    # La respuesta final se envía editando el mensaje de espera.
    await interaction.edit(content=result)


if __name__ == "__main__":
    try:
        bot.run()
    except ApiError as error:
        print("Matador rechazó una operación.")
        print("HTTP:", error.status)
        print("Código:", error.code)
        print("Mensaje:", error.message)
        raise
