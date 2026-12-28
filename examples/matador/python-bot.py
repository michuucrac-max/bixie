import os

from dotenv import load_dotenv
from matador import Bot

load_dotenv()

# Este ejemplo exige un servidor de pruebas para evitar reemplazar
# accidentalmente el catálogo global de una aplicación en producción.
test_server = os.getenv("MATADOR_TEST_SERVER_ID", "").strip()
if not test_server:
    raise SystemExit("Define MATADOR_TEST_SERVER_ID en tu archivo .env.")

bot = Bot.from_env(test_server=test_server)


@bot.on("READY")
async def on_ready(data):
    me = data.get("me") or data.get("bot") or {}
    print("Conectado a Matador:", me.get("username") or me.get("name") or "bot")


@bot.command("ping", "Comprueba que el bot responde")
async def ping(ctx):
    await ctx.reply("Pong desde Python.", private=True)


@bot.on("MESSAGE_CREATE")
async def on_message(message):
    content = str(message.get("content") or "").strip().lower()
    channel_id = message.get("channel_id")

    if content == "ping" and channel_id:
        await bot.messages.send(channel_id, "Pong desde Python.")


QUESTION = {
    "name": "question",
    "about": "Pregunta que se mostrará en la tarjeta",
    "kind": "text",
    "required": True
}


@bot.command("poll", "Publica una pregunta con botones", options=[QUESTION])
async def poll(ctx, question):
    await ctx.reply(
        cards=[{"title": question}],
        buttons=[
            {"id": "vote:yes", "label": "Sí", "main": True},
            {"id": "vote:no", "label": "No"}
        ]
    )


@bot.button("vote")
async def on_vote(ctx):
    # Para los IDs vote:yes y vote:no, argument contiene yes o no.
    await ctx.reply("Tu voto fue: " + ctx.argument, private=True)


@bot.command("choose", "Muestra un menú de selección")
async def choose(ctx):
    await ctx.reply(
        "Selecciona una sección:",
        menus=[
            {
                "id": "section-picker",
                "hint": "Elige una sección",
                "choices": [
                    {"value": "community", "label": "Comunidad"},
                    {"value": "security", "label": "Seguridad"}
                ]
            }
        ]
    )


@bot.menu("section-picker")
async def on_section_selected(ctx):
    selected = ", ".join(ctx.values) if ctx.values else "ninguna opción"
    await ctx.reply("Seleccionaste: " + selected, private=True)


@bot.command("feedback", "Abre un formulario")
async def feedback(ctx):
    await ctx.show_form(
        "feedback-form",
        "Enviar opinión",
        [
            {
                "id": "comment",
                "label": "¿Qué te gustaría comentar?",
                "long": True,
                "required": True,
                "placeholder": "Escribe tu opinión"
            }
        ]
    )


@bot.form("feedback-form")
async def on_feedback(ctx):
    comment = str(ctx.options.get("comment") or "").strip()
    if not comment:
        await ctx.reply("El comentario está vacío.", private=True)
        return

    # Valida y guarda el contenido antes de realizar cualquier acción.
    await ctx.reply("Gracias por enviar tu opinión.", private=True)


if __name__ == "__main__":
    bot.run()
