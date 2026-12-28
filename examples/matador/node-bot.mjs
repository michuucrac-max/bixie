import "dotenv/config";
import WebSocket from "ws";

const token = process.env.MATADOR_TOKEN;
const baseUrl = new URL(process.env.MATADOR_URL || "https://matador.chat");
const apiBase = new URL("/api/v1/", baseUrl);
const gatewayUrl = new URL("/api/v1/gateway", baseUrl);
gatewayUrl.protocol = gatewayUrl.protocol === "https:" ? "wss:" : "ws:";

if (!token) {
  throw new Error("Falta MATADOR_TOKEN en el entorno.");
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function request(path, options = {}) {
  const method = options.method || "GET";
  const url = new URL(String(path).replace(/^\/+/, ""), apiBase);

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const headers = {
      Authorization: "Bot " + token,
      Accept: "application/json"
    };

    const init = { method, headers };
    if (options.body !== undefined) {
      headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(options.body);
    }

    const response = await fetch(url, init);
    const raw = await response.text();
    let data = null;

    if (raw) {
      try {
        data = JSON.parse(raw);
      } catch {
        data = { message: raw.slice(0, 300) };
      }
    }

    if (
      response.status === 429 &&
      data?.code === "slow_down" &&
      attempt < 3
    ) {
      await sleep(1000);
      continue;
    }

    if (!response.ok) {
      const error = new Error(data?.message || ("Matador HTTP " + response.status));
      error.status = response.status;
      error.code = data?.code || "matador_api_error";
      throw error;
    }

    return data;
  }

  throw new Error("Matador no respondió después de los reintentos.");
}

async function sendMessage(channelId, content) {
  return request(
    "channels/" + encodeURIComponent(String(channelId)) + "/messages",
    {
      method: "POST",
      body: { content }
    }
  );
}

async function answerInteraction(interaction, content) {
  if (!interaction?.id || !interaction?.token) {
    throw new Error("La interacción no incluye id y token.");
  }

  return request(
    "interactions/" +
      encodeURIComponent(String(interaction.id)) +
      "/" +
      encodeURIComponent(String(interaction.token)),
    {
      method: "POST",
      body: { content }
    }
  );
}

async function handleMessage(message, botId) {
  const authorId = String(message?.author?.id || message?.author_id || "");
  if (authorId && botId && authorId === String(botId)) return;

  if (String(message?.content || "").trim().toLowerCase() === "ping") {
    if (!message.channel_id) return;
    await sendMessage(message.channel_id, "Pong desde Node.js.");
  }
}

async function handleInteraction(interaction) {
  // La referencia Python de Matador define button, menu, form y suggest
  // como tipos especiales; cualquier otro kind corresponde a un comando.
  const kind = String(interaction?.kind || "").toLowerCase();
  const componentKinds = new Set(["button", "menu", "form", "suggest"]);
  if (componentKinds.has(kind)) return;

  if (interaction?.name !== "ping") return;

  await answerInteraction(interaction, "Pong desde el comando de Matador.");
}

// Evita publicar un catálogo global incompleto por accidente.
// Este ejemplo solo registra comandos si se habilita expresamente
// y exige un servidor de pruebas.
async function registerTestCommand() {
  if (process.env.MATADOR_REGISTER_COMMANDS !== "true") return;

  const appId = String(process.env.MATADOR_APP_ID || "").trim();
  const testServerId = String(process.env.MATADOR_TEST_SERVER_ID || "").trim();

  if (!appId || !testServerId) {
    throw new Error(
      "Para registrar el ejemplo define MATADOR_APP_ID y MATADOR_TEST_SERVER_ID."
    );
  }

  const commands = [
    {
      name: "ping",
      about: "Comprueba que el bot responde",
      kind: "chat",
      options: []
    }
  ];

  await request(
    "apps/" +
      encodeURIComponent(appId) +
      "/commands?server=" +
      encodeURIComponent(testServerId),
    { method: "PUT", body: commands }
  );
}

const botInfo = await request("bot");
console.log("Autenticado como:", botInfo?.name || botInfo?.username || botInfo?.id || "bot");

await registerTestCommand();

let stopping = false;
let reconnectDelay = 1000;
let reconnectTimer = null;
let socket = null;

function connectGateway() {
  if (stopping) return;

  const current = new WebSocket(gatewayUrl, {
    headers: { Authorization: "Bot " + token },
    handshakeTimeout: 15000,
    perMessageDeflate: false
  });

  socket = current;

  current.on("open", () => {
    reconnectDelay = 1000;
    console.log("Gateway conectado.");
  });

  current.on("message", raw => {
    let packet;
    try {
      packet = JSON.parse(raw.toString());
    } catch (error) {
      console.error("Paquete Gateway no válido:", error.message);
      return;
    }

    if (!packet || typeof packet.t !== "string") return;
    const data = packet.d || {};

    if (packet.t === "READY") {
      console.log("READY recibido.");
    }

    if (packet.t === "MESSAGE_CREATE") {
      void handleMessage(data, botInfo?.id).catch(error => {
        console.error("Error atendiendo el mensaje:", error.message);
      });
    }

    if (packet.t === "INTERACTION" || packet.t === "INTERACTION_CREATE") {
      void handleInteraction(data).catch(error => {
        console.error("Error atendiendo la interacción:", error.message);
      });
    }
  });

  current.on("error", error => {
    console.error("Gateway:", error.message);
  });

  current.on("close", (code, reason) => {
    if (socket === current) socket = null;
    console.warn("Gateway desconectado:", code, reason.toString());

    if (!stopping) {
      const wait = reconnectDelay;
      reconnectDelay = Math.min(reconnectDelay * 2, 30000);
      reconnectTimer = setTimeout(connectGateway, wait);
    }
  });
}

function stop() {
  stopping = true;
  if (reconnectTimer) clearTimeout(reconnectTimer);
  if (socket && socket.readyState === WebSocket.OPEN) {
    socket.close(1000, "Bot shutdown");
  }
}

process.once("SIGINT", stop);
process.once("SIGTERM", stop);

connectGateway();
