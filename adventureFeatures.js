import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  MessageFlags,
  SlashCommandBuilder,
  StringSelectMenuBuilder
} from "discord.js";
import { getStoredJson, setStoredJson, isDatabaseReady } from "./database.js";

const STORAGE_KEY = "bixie-adventure-state.json";
const VERSION = 1;
const COLOR = 0x8872D8;
const MAX_HEARTS = 3;
const MAX_PETALS = 3;
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

const AREAS = Object.freeze([
  { id: "bosque", name: "Bosque de las Campanas", emoji: "🌲", description: "Senderos de musgo, faroles y campanas que suenan sin viento.", unlockSkill: null, exploresForBoss: 2 },
  { id: "ruinas", name: "Ruinas del Campanario", emoji: "🔔", description: "Puentes suspendidos y relojes que recuerdan la hora del amanecer.", unlockSkill: "double_jump", exploresForBoss: 3 },
  { id: "cantera", name: "Cantera de Cristal", emoji: "💎", description: "Galerías luminosas donde los cristales repiten sonidos lejanos.", unlockSkill: "dash", exploresForBoss: 3 },
  { id: "lago", name: "Lago de los Reflejos", emoji: "🌊", description: "Islas tranquilas, corrientes de aire y reflejos que muestran caminos ocultos.", unlockSkill: "glide", exploresForBoss: 3 },
  { id: "jardin", name: "Jardín Suspendido", emoji: "🌸", description: "Terrazas flotantes cubiertas de flores nocturnas y puentes de enredadera.", unlockSkill: "light", exploresForBoss: 3 },
  { id: "torre", name: "Torre del Viento", emoji: "🌬️", description: "Una torre abierta al cielo, llena de corrientes que cambian de dirección.", unlockSkill: "climb", exploresForBoss: 3 },
  { id: "palacio", name: "Palacio del Alba", emoji: "🏰", description: "El último recinto guarda el origen de la niebla y la memoria del valle.", unlockSkill: "wind_step", exploresForBoss: 4 }
]);

const SKILLS = Object.freeze({
  jump: { name: "Salto ligero", emoji: "🪽", description: "Tu movimiento inicial. Supera huecos pequeños." },
  listen: { name: "Oído atento", emoji: "🎐", description: "Reconoce ecos y pistas escondidas." },
  inspect: { name: "Mirada curiosa", emoji: "🔎", description: "Observa símbolos, mecanismos y detalles." },
  double_jump: { name: "Doble salto", emoji: "✨", description: "Alcanza plataformas más altas y rutas elevadas." },
  dash: { name: "Impulso", emoji: "💨", description: "Cruza pasillos breves antes de que cambien." },
  glide: { name: "Planeo", emoji: "🪶", description: "Atraviesa corrientes de aire y distancias largas." },
  light: { name: "Luz de luciérnaga", emoji: "💡", description: "Revela runas, pasajes y señales invisibles." },
  climb: { name: "Escalada serena", emoji: "🧗", description: "Recorre muros y superficies especiales." },
  wind_step: { name: "Paso del viento", emoji: "🌪️", description: "Abre el camino final hacia el salón del alba." }
});

const BOSS_TRIALS = Object.freeze({
  bosque: {
    id: "vigia", name: "El Vigía de Musgo", emoji: "🪵", reward: "double_jump",
    intro: "Una figura de madera aparece entre los faroles. No parece hostil: está esperando que comprendas su antiguo acertijo.",
    phases: [
      { clue: "El suelo dibuja dos plataformas separadas por una grieta. La señal parece pedir altura.", answer: "jump", hint: "Piensa en el movimiento básico para cruzar un hueco." },
      { clue: "Tres campanillas vibran sin que nadie las toque. La respuesta está en el sonido.", answer: "listen", hint: "Presta atención antes de avanzar." },
      { clue: "Una runa aparece bajo una capa de musgo. Hay que fijarse en sus pequeños detalles.", answer: "inspect", hint: "Observa el símbolo de cerca." }
    ]
  },
  ruinas: {
    id: "relojero", name: "El Relojero de Piedra", emoji: "⏳", reward: "dash",
    intro: "Un enorme reloj despierta y proyecta tres sombras. Para calmarlo, tendrás que seguir el ritmo de sus mecanismos.",
    phases: [
      { clue: "Dos anillos flotan uno sobre otro, demasiado altos para alcanzarlos de un solo salto.", answer: "double_jump", hint: "Usa la habilidad que acabas de aprender." },
      { clue: "Un péndulo deja un rastro de aire a su paso.", answer: "listen", hint: "El sonido marca el momento correcto." },
      { clue: "Una esfera tiene grabada una secuencia casi invisible.", answer: "inspect", hint: "Busca los detalles de la esfera." }
    ]
  },
  cantera: {
    id: "eco", name: "El Eco de Cristal", emoji: "🔷", reward: "glide",
    intro: "Los cristales forman un laberinto de reflejos. Una luz recorre sus paredes como si dibujara una ruta.",
    phases: [
      { clue: "Una corriente atraviesa el corredor y desaparece en un instante. Hay que pasar sin detenerse.", answer: "dash", hint: "Necesitas un movimiento rápido y breve." },
      { clue: "Un arco de cristales deja un espacio elevado entre dos plataformas.", answer: "double_jump", hint: "Busca una forma de ganar altura." },
      { clue: "Un cristal repite una nota que no pertenece a esta sala.", answer: "listen", hint: "Distingue el eco diferente." }
    ]
  },
  lago: {
    id: "marea", name: "La Marea de Espejo", emoji: "🫧", reward: "light",
    intro: "El agua se eleva formando un espejo inmenso. El guardián te invita a encontrar el ritmo de las corrientes.",
    phases: [
      { clue: "Una corriente de aire se extiende sobre el agua y sostiene pequeñas hojas.", answer: "glide", hint: "Déjate llevar por la corriente." },
      { clue: "Un símbolo aparece bajo la superficie y solo se ve desde cierto ángulo.", answer: "inspect", hint: "Observa con atención el reflejo." },
      { clue: "El agua repite tres notas con una pausa al final.", answer: "listen", hint: "Escucha el patrón completo." }
    ]
  },
  jardin: {
    id: "polen", name: "El Jardín de los Susurros", emoji: "🌺", reward: "climb",
    intro: "Un jardín entero despierta a tu alrededor. Las flores iluminan rutas que solo aparecen por unos instantes.",
    phases: [
      { clue: "Un arco de runas apagadas bloquea el sendero. Algo debe iluminarlo.", answer: "light", hint: "Usa la luz de luciérnaga." },
      { clue: "Una ráfaga cruza el puente antes de que sus pétalos caigan.", answer: "dash", hint: "Cruza con un impulso rápido." },
      { clue: "Una flor flota sobre un abismo y deja una corriente debajo.", answer: "glide", hint: "Aprovecha el aire para avanzar." }
    ]
  },
  torre: {
    id: "torbellino", name: "El Torbellino Dormido", emoji: "🌪️", reward: "wind_step",
    intro: "La torre cambia de orientación. Sus paredes se vuelven caminos y el viento señala el siguiente paso.",
    phases: [
      { clue: "Una pared cubierta de marcas ofrece pequeñas presas para subir.", answer: "climb", hint: "Usa la habilidad de escalada." },
      { clue: "Una señal escondida aparece en el centro de una corriente oscura.", answer: "light", hint: "Revela lo que permanece oculto." },
      { clue: "Un arco muy alto exige encadenar dos impulsos verticales.", answer: "double_jump", hint: "Combina dos saltos." }
    ]
  },
  palacio: {
    id: "aurora", name: "La Última Aurora", emoji: "🌅", reward: null,
    intro: "En el salón del alba, la niebla toma la forma de un gran espejo. No hay enemigo que vencer: solo una historia que debe recordarse.",
    phases: [
      { clue: "Una corriente circular rodea el salón y forma un puente de aire.", answer: "wind_step", hint: "Confía en el paso del viento." },
      { clue: "Una última runa aparece sobre el espejo.", answer: "light", hint: "Ilumina el símbolo." },
      { clue: "Una melodía reúne todas las campanas del valle.", answer: "listen", hint: "Escucha el conjunto, no una sola nota." }
    ]
  }
});

const STORY_PAGES = Object.freeze({
  bosque: "Hace mucho tiempo, el Valle de las Campanas compartía una luz que viajaba de farol en farol. Una noche, la luz se apagó y los caminos comenzaron a olvidarse entre sí.",
  ruinas: "El antiguo campanario no medía las horas: mantenía conectadas las rutas del valle. Cuando dejó de sonar, cada región quedó aislada.",
  cantera: "Los cristales guardan recuerdos de quienes pasaron junto a ellos. Sus ecos muestran que la niebla no nació para hacer daño, sino para proteger algo que nadie quiso recordar.",
  lago: "El lago refleja lugares que ya no existen. En uno de sus reflejos aparece una silueta que espera desde hace mucho tiempo.",
  jardin: "Las flores del jardín crecían siguiendo las campanas. Cada pétalo conserva una nota de la canción que mantenía unido al valle.",
  torre: "Desde la torre se ve que la niebla rodea el palacio, pero también que deja una pequeña puerta abierta. El viento ha estado guiando a los viajeros hacia ella.",
  palacio: "La guardiana del alba no robó la luz: la escondió para que el valle no olvidara a quienes se habían marchado. Al reunir las campanas, sus recuerdos pueden volver a casa."
});

const COMPANIONS = Object.freeze({
  bosque: { name: "Muna, la cartógrafa", text: "Te ayuda a registrar rutas que todavía no puedes recorrer." },
  ruinas: { name: "Pipo, el reparador", text: "Repara un viejo ascensor del campanario." },
  cantera: { name: "Nara, la cuidadora", text: "Te entrega una semilla que vibra cerca de los secretos." },
  lago: { name: "Oru, el barquero", text: "Conoce las corrientes que conectan los islotes." },
  jardin: { name: "Lila, la archivista", text: "Ordena las páginas recuperadas de la historia." },
  torre: { name: "Taro, el afinador", text: "Enseña a reconocer el ritmo de las corrientes." },
  palacio: { name: "La guardiana del alba", text: "Te cuenta el recuerdo que faltaba en la historia." }
});

const ACTION_LABELS = Object.freeze({
  jump: "Saltar", listen: "Escuchar", inspect: "Observar",
  double_jump: "Doble salto", dash: "Impulso", glide: "Planear",
  light: "Iluminar", climb: "Escalar", wind_step: "Paso del viento"
});
const ACTION_STYLES = Object.freeze({
  jump: ButtonStyle.Secondary, listen: ButtonStyle.Secondary, inspect: ButtonStyle.Secondary,
  double_jump: ButtonStyle.Primary, dash: ButtonStyle.Primary, glide: ButtonStyle.Primary,
  light: ButtonStyle.Primary, climb: ButtonStyle.Primary, wind_step: ButtonStyle.Success
});

let store = { schemaVersion: VERSION, players: {} };
const inFlight = new Set();

export function createAdventureProfile(userId) {
  return {
    userId: String(userId), started: false, startedAt: 0, updatedAt: Date.now(),
    currentArea: "bosque", hearts: MAX_HEARTS, petals: 1,
    skills: ["jump", "listen", "inspect"], explores: {}, lorePages: [],
    companions: [], discoveries: [], bossesDefeated: [], bossTrial: null,
    completed: false,
    stats: { explorations: 0, trialsWon: 0, wrongChoices: 0 }
  };
}

export function normalizeAdventureProfile(profile, userId) {
  const base = createAdventureProfile(userId);
  const value = profile && typeof profile === "object" && !Array.isArray(profile) ? profile : {};
  const normalized = { ...base, ...value, userId: String(userId) };
  normalized.skills = [...new Set(["jump", "listen", "inspect", ...(Array.isArray(value.skills) ? value.skills : [])].filter(id => Boolean(SKILLS[id])))];
  normalized.explores = value.explores && typeof value.explores === "object" ? value.explores : {};
  normalized.lorePages = [...new Set((Array.isArray(value.lorePages) ? value.lorePages : []).filter(id => STORY_PAGES[id]))];
  normalized.companions = [...new Set((Array.isArray(value.companions) ? value.companions : []).filter(id => COMPANIONS[id]))];
  normalized.discoveries = [...new Set((Array.isArray(value.discoveries) ? value.discoveries : []).filter(id => AREAS.some(area => area.id === id)))];
  normalized.bossesDefeated = [...new Set((Array.isArray(value.bossesDefeated) ? value.bossesDefeated : []).filter(id => AREAS.some(area => BOSS_TRIALS[area.id]?.id === id)))];
  normalized.hearts = Math.max(0, Math.min(MAX_HEARTS, Number(value.hearts ?? MAX_HEARTS) || 0));
  normalized.petals = Math.max(0, Math.min(MAX_PETALS, Number(value.petals) || 0));
  normalized.startedAt = Math.max(0, Number(value.startedAt) || 0);
  normalized.stats = {
    explorations: Math.max(0, Number(value.stats?.explorations) || 0),
    trialsWon: Math.max(0, Number(value.stats?.trialsWon) || 0),
    wrongChoices: Math.max(0, Number(value.stats?.wrongChoices) || 0)
  };
  if (!AREAS.some(area => area.id === normalized.currentArea) || !isAdventureAreaUnlocked(normalized, normalized.currentArea)) normalized.currentArea = "bosque";
  normalized.bossTrial = value.bossTrial && BOSS_TRIALS[value.bossTrial.areaId] ? value.bossTrial : null;
  normalized.completed = Boolean(value.completed);
  return normalized;
}

export function isAdventureAreaUnlocked(profile, areaId) {
  const index = AREAS.findIndex(area => area.id === areaId);
  if (index < 0) return false;
  if (index === 0) return true;
  const requirement = AREAS[index].unlockSkill;
  return Boolean(requirement && (profile?.skills || []).includes(requirement));
}

export function getAdventureAreaProgress(profile, areaId = profile?.currentArea || "bosque") {
  const area = AREAS.find(entry => entry.id === areaId);
  if (!area) return null;
  const explored = Math.max(0, Number(profile?.explores?.[areaId]) || 0);
  const trial = BOSS_TRIALS[areaId];
  const completed = Boolean(trial && profile?.bossesDefeated?.includes(trial.id));
  return { area, explored, required: area.exploresForBoss, bossUnlocked: explored >= area.exploresForBoss && !completed, bossCompleted: completed, canEnter: isAdventureAreaUnlocked(profile, areaId) };
}

export function getAdventureMap(profile) {
  return AREAS.map((area, index) => {
    const progress = getAdventureAreaProgress(profile, area.id);
    const prior = AREAS[index - 1];
    return { ...progress, index, lockedBy: progress.canEnter ? null : prior?.name || "la ruta anterior", requirement: area.unlockSkill ? SKILLS[area.unlockSkill]?.name || area.unlockSkill : null };
  });
}

export function createAdventureTrial(profile, areaId = profile.currentArea) {
  const trial = BOSS_TRIALS[areaId];
  const progress = getAdventureAreaProgress(profile, areaId);
  if (!trial || !progress?.canEnter) return { ok: false, reason: "locked" };
  if (profile.bossesDefeated.includes(trial.id)) return { ok: false, reason: "completed" };
  if (progress.explored < progress.required) return { ok: false, reason: "explore", remaining: progress.required - progress.explored };
  if (profile.bossTrial?.areaId === areaId) return { ok: true, trial: profile.bossTrial, resumed: true };
  profile.bossTrial = { areaId, bossId: trial.id, phase: 0, mistakes: 0, startedAt: Date.now() };
  return { ok: true, trial: profile.bossTrial, resumed: false };
}

export function resolveAdventureTrialChoice(profile, action) {
  const battle = profile?.bossTrial;
  if (!battle) return { ok: false, reason: "no_trial" };
  const trial = BOSS_TRIALS[battle.areaId];
  const phase = trial?.phases?.[battle.phase];
  if (!phase) return { ok: false, reason: "invalid_phase" };
  if (!profile.skills.includes(action) || !SKILLS[action]) return { ok: false, reason: "skill_locked" };
  if (phase.answer === action) {
    battle.phase += 1;
    if (battle.phase >= trial.phases.length) {
      profile.bossesDefeated.push(trial.id);
      profile.bossTrial = null;
      profile.stats.trialsWon += 1;
      profile.hearts = Math.min(MAX_HEARTS, profile.hearts + 1);
      profile.petals = Math.min(MAX_PETALS, profile.petals + 1);
      if (trial.reward) profile.skills.push(trial.reward);
      if (!profile.lorePages.includes(battle.areaId)) profile.lorePages.push(battle.areaId);
      if (!profile.companions.includes(battle.areaId)) profile.companions.push(battle.areaId);
      if (battle.areaId === "palacio") profile.completed = true;
      return { ok: true, correct: true, completed: true, trial, reward: trial.reward };
    }
    return { ok: true, correct: true, completed: false, trial, phase: battle.phase };
  }
  battle.mistakes += 1;
  profile.stats.wrongChoices += 1;
  profile.hearts = Math.max(0, profile.hearts - 1);
  if (battle.mistakes >= 3 || profile.hearts <= 0) {
    profile.bossTrial = null;
    profile.hearts = Math.max(1, Math.floor(MAX_HEARTS / 2));
    return { ok: true, correct: false, failed: true, trial };
  }
  return { ok: true, correct: false, failed: false, trial, mistakesLeft: 3 - battle.mistakes };
}

export function exploreAdventureArea(profile, areaId = profile.currentArea) {
  const area = AREAS.find(entry => entry.id === areaId);
  if (!profile.started) return { ok: false, reason: "not_started" };
  if (!area || !isAdventureAreaUnlocked(profile, areaId)) return { ok: false, reason: "locked" };
  profile.currentArea = areaId;
  const firstVisit = !profile.discoveries.includes(areaId);
  if (firstVisit) {
    profile.discoveries.push(areaId);
    if (!profile.lorePages.includes(areaId)) profile.lorePages.push(areaId);
    if (!profile.companions.includes(areaId)) profile.companions.push(areaId);
    profile.petals = Math.min(MAX_PETALS, profile.petals + 1);
  }
  profile.explores[areaId] = Math.min(area.exploresForBoss + 2, (Number(profile.explores[areaId]) || 0) + 1);
  profile.stats.explorations += 1;
  const progress = getAdventureAreaProgress(profile, areaId);
  const reward = firstVisit ? "Primera visita: encontraste una página de historia, conociste a " + COMPANIONS[areaId].name + " y recibiste un pétalo." : "Hallaste una pequeña esquirla luminosa y anotaste otro detalle del mapa.";
  return { ok: true, firstVisit, area, progress, reward, companion: firstVisit ? COMPANIONS[areaId] : null };
}

export function getAdventureObjective(profile) {
  if (!profile.started) return "Comienza tu viaje para descubrir el Valle de las Campanas.";
  if (profile.completed) return "La historia principal está completa. Aún puedes explorar y encontrar secretos.";
  for (const area of AREAS) {
    if (!isAdventureAreaUnlocked(profile, area.id)) continue;
    const progress = getAdventureAreaProgress(profile, area.id);
    if (!progress.bossCompleted) {
      if (progress.bossUnlocked) return "Supera el desafío de " + BOSS_TRIALS[area.id].name + " en " + area.name + ".";
      return "Explora " + area.name + " (" + progress.explored + "/" + progress.required + ") para revelar a su guardián.";
    }
  }
  return "Explora el valle y reúne los recuerdos restantes.";
}

function makeEmbed(title, description) {
  return new EmbedBuilder().setColor(COLOR).setTitle(title).setDescription(description).setFooter({ text: "Bixie · El Valle de las Campanas" });
}
function bar(value, max, filled = "▰", empty = "▱", width = 10) {
  const total = Math.max(1, Number(max) || 1);
  const count = Math.max(0, Math.min(width, Math.round((Number(value) || 0) / total * width)));
  return filled.repeat(count) + empty.repeat(width - count);
}
function playerHomeEmbed(profile) {
  const area = AREAS.find(entry => entry.id === profile.currentArea) || AREAS[0];
  const completed = profile.bossesDefeated.length;
  return makeEmbed(profile.completed ? "🌅 El valle recuerda" : "🧭 Tu aventura continúa",
    "**" + area.emoji + " " + area.name + "**\n" + area.description +
    "\n\n" + bar(completed, AREAS.length) + "  **" + completed + "/" + AREAS.length + " guardianes**" +
    "\n💗 " + bar(profile.hearts, MAX_HEARTS, "♥", "♡", MAX_HEARTS) + "  " + profile.hearts + "/" + MAX_HEARTS + " corazones" +
    "\n🌸 Pétalos: **" + profile.petals + "** · 📖 Páginas: **" + profile.lorePages.length + "/" + AREAS.length + "**" +
    "\n✨ Habilidades: **" + profile.skills.length + "** · 🤝 Aliados: **" + profile.companions.length + "**" +
    "\n\n**Objetivo actual**\n" + getAdventureObjective(profile));
}
function mapEmbed(profile) {
  const lines = getAdventureMap(profile).map(entry => {
    const mark = entry.bossCompleted ? "✅" : entry.canEnter ? (entry.bossUnlocked ? "🟡" : "🟢") : "🔒";
    const progress = entry.canEnter ? " · exploración " + entry.explored + "/" + entry.required : " · requiere " + entry.requirement;
    return mark + " **" + entry.area.emoji + " " + entry.area.name + "**" + progress;
  });
  return makeEmbed("🗺️ Mapa del Valle", lines.join("\n") + "\n\n🟢 Disponible · 🟡 Desafío revelado · ✅ Completado · 🔒 Ruta cerrada");
}
function journalEmbed(profile) {
  const pages = profile.lorePages.map(id => {
    const area = AREAS.find(entry => entry.id === id);
    return "**" + area.emoji + " " + area.name + "**\n" + STORY_PAGES[id];
  });
  const friends = profile.companions.map(id => "• " + COMPANIONS[id].name + " — " + COMPANIONS[id].text);
  return makeEmbed("📖 Diario de viaje", (pages.length ? pages.join("\n\n") : "Aún no has encontrado páginas. Explora tu primera región para empezar a reconstruir la historia.") +
    "\n\n**Aliados conocidos**\n" + (friends.length ? friends.join("\n") : "Todavía no has conocido a nadie."));
}
function skillsEmbed(profile) {
  const lines = Object.entries(SKILLS).map(([id, skill]) => {
    const unlocked = profile.skills.includes(id);
    return (unlocked ? "✅ " : "🔒 ") + skill.emoji + " **" + skill.name + "** — " + (unlocked ? skill.description : "Se descubre al superar un guardián.");
  });
  return makeEmbed("✨ Habilidades descubiertas", lines.join("\n"));
}
function homeRows(userId) {
  return [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId("adv:" + userId + ":map").setLabel("Mapa").setEmoji("🗺️").setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId("adv:" + userId + ":explore").setLabel("Explorar").setEmoji("🌿").setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId("adv:" + userId + ":boss").setLabel("Guardián").setEmoji("🔔").setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId("adv:" + userId + ":journal").setLabel("Diario").setEmoji("📖").setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId("adv:" + userId + ":skills").setLabel("Habilidades").setEmoji("✨").setStyle(ButtonStyle.Secondary)
    ),
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId("adv:" + userId + ":camp").setLabel("Descansar").setEmoji("🏕️").setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId("adv:" + userId + ":home").setLabel("Inicio").setEmoji("🏡").setStyle(ButtonStyle.Secondary)
    )
  ];
}
function mapRows(userId, profile) {
  const available = getAdventureMap(profile).filter(entry => entry.canEnter);
  const rows = [new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder().setCustomId("adv:" + userId + ":travel").setPlaceholder("Viajar a una región descubierta")
      .addOptions(available.slice(0, 25).map(entry => ({
        label: entry.area.name.slice(0, 100), value: entry.area.id,
        description: (entry.bossCompleted ? "Desafío completado" : entry.explored + "/" + entry.required + " exploraciones").slice(0, 100),
        emoji: entry.area.emoji
      })))
  )];
  rows.push(new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId("adv:" + userId + ":home").setLabel("Volver").setStyle(ButtonStyle.Secondary)));
  return rows;
}
function trialEmbed(profile) {
  const battle = profile.bossTrial;
  const trial = BOSS_TRIALS[battle.areaId];
  const phase = trial.phases[battle.phase];
  return makeEmbed(trial.emoji + " " + trial.name,
    trial.intro + "\n\n**Señal " + (battle.phase + 1) + "/" + trial.phases.length + "**\n" + phase.clue +
    "\n\n💗 " + bar(profile.hearts, MAX_HEARTS, "♥", "♡", MAX_HEARTS) + "  " + profile.hearts + "/" + MAX_HEARTS +
    "\n✅ Respuestas correctas: **" + battle.phase + "** · ↩️ Errores: **" + battle.mistakes + "/3**" +
    "\n\n*Observa la pista y elige una habilidad que ya hayas aprendido.*");
}
function trialRows(userId, profile) {
  const unlocked = Object.keys(SKILLS).filter(id => profile.skills.includes(id));
  const rows = [];
  for (let offset = 0; offset < unlocked.length && rows.length < 2; offset += 5) {
    rows.push(new ActionRowBuilder().addComponents(unlocked.slice(offset, offset + 5).map(id =>
      new ButtonBuilder().setCustomId("adv:" + userId + ":choice:" + id).setLabel(ACTION_LABELS[id]).setEmoji(SKILLS[id].emoji).setStyle(ACTION_STYLES[id] || ButtonStyle.Secondary)
    )));
  }
  rows.push(new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("adv:" + userId + ":hint").setLabel("Pista").setEmoji("💡").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId("adv:" + userId + ":retreat").setLabel("Volver al mapa").setEmoji("↩️").setStyle(ButtonStyle.Secondary)
  ));
  return rows;
}
function panelFor(userId, profile, mode = "home") {
  if (!profile.started) return {
    embeds: [makeEmbed("🌙 El Valle de las Campanas", "Una niebla suave cubrió los caminos y apagó los faroles del valle. Las campanas dejaron de responderse entre sí.\n\n**Tu misión:** recorrer las regiones, conocer a sus habitantes, recuperar las páginas de la historia y aprender habilidades para abrir rutas nuevas.\n\nCada región guarda un guardián con un desafío de varias señales. No hay prisa ni pierdes tu progreso por equivocarte.")],
    components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId("adv:" + userId + ":start").setLabel("Comenzar aventura").setEmoji("🌟").setStyle(ButtonStyle.Success))]
  };
  if (profile.bossTrial) return { embeds: [trialEmbed(profile)], components: trialRows(userId, profile) };
  if (mode === "map") return { embeds: [mapEmbed(profile)], components: mapRows(userId, profile) };
  if (mode === "journal") return { embeds: [journalEmbed(profile)], components: homeRows(userId) };
  if (mode === "skills") return { embeds: [skillsEmbed(profile)], components: homeRows(userId) };
  return { embeds: [playerHomeEmbed(profile)], components: homeRows(userId) };
}
function areaFor(profile, requested) {
  const wanted = AREAS.find(area => area.id === requested);
  return wanted && isAdventureAreaUnlocked(profile, wanted.id) ? wanted : null;
}
async function saveStore() {
  store.schemaVersion = VERSION;
  await setStoredJson(STORAGE_KEY, store);
}
function getPlayer(userId) {
  const key = String(userId);
  store.players[key] = normalizeAdventureProfile(store.players[key], key);
  return store.players[key];
}

export async function initializeAdventureStorage() {
  if (!isDatabaseReady()) {
    console.warn("[BIXIE][ADVENTURE] El almacenamiento principal todavía no está listo; se inicializará al estar disponible.");
    return false;
  }
  const saved = await getStoredJson(STORAGE_KEY, null);
  if (saved && typeof saved === "object" && !Array.isArray(saved)) {
    store = { schemaVersion: VERSION, players: saved.players && typeof saved.players === "object" ? saved.players : {} };
  } else {
    store = { schemaVersion: VERSION, players: {} };
    await saveStore();
  }
  for (const [userId, value] of Object.entries(store.players)) store.players[userId] = normalizeAdventureProfile(value, userId);
  console.info("[BIXIE][ADVENTURE] Progreso cargado:", { players: Object.keys(store.players).length });
  return true;
}

export const adventureSlashCommands = [
  new SlashCommandBuilder().setName("adventure").setDescription("Explora el Valle de las Campanas y descubre una historia interactiva.")
    .addSubcommand(sub => sub.setName("start").setDescription("Comienza tu aventura o vuelve a tu partida."))
    .addSubcommand(sub => sub.setName("continue").setDescription("Abre tu partida guardada."))
    .addSubcommand(sub => sub.setName("map").setDescription("Consulta las regiones y las rutas desbloqueadas."))
    .addSubcommand(sub => sub.setName("explore").setDescription("Explora tu región actual."))
    .addSubcommand(sub => sub.setName("travel").setDescription("Viaja a una región que ya hayas desbloqueado.")
      .addStringOption(option => option.setName("area").setDescription("Región a la que quieres viajar.").setRequired(true)
        .addChoices(...AREAS.map(area => ({ name: area.name, value: area.id }))))
    .addSubcommand(sub => sub.setName("boss").setDescription("Inicia o continúa el desafío del guardián de esta región."))
    .addSubcommand(sub => sub.setName("journal").setDescription("Lee las páginas y conoce a tus aliados."))
    .addSubcommand(sub => sub.setName("skills").setDescription("Consulta las habilidades que has descubierto."))
    .addSubcommand(sub => sub.setName("camp").setDescription("Descansa y recupera corazones y pétalos."))
].map(command => command.toJSON());

export async function handleAdventureSlash(interaction) {
  if (!interaction.isChatInputCommand() || interaction.commandName !== "adventure") return false;
  const userId = interaction.user.id;
  const key = String(userId);
  if (inFlight.has(key)) {
    await interaction.reply({ content: "Tu aventura está guardando otro movimiento. Inténtalo de nuevo en un instante.", flags: MessageFlags.Ephemeral });
    return true;
  }
  inFlight.add(key);
  try {
    const profile = getPlayer(userId);
    const sub = interaction.options.getSubcommand(false) || "continue";
    let mode = "home";
    let animateIntro = false;
    if (sub === "start") {
      if (!profile.started) {
        profile.started = true;
        profile.startedAt = Date.now();
        profile.currentArea = "bosque";
        profile.hearts = MAX_HEARTS;
        profile.petals = 1;
        animateIntro = true;
      }
    } else if (!profile.started) {
      await interaction.reply({ ...panelFor(userId, profile), flags: MessageFlags.Ephemeral });
      return true;
    } else if (sub === "travel") {
      const area = areaFor(profile, interaction.options.getString("area"));
      if (!area) {
        await interaction.reply({ content: "Esa región todavía está cerrada. Consulta el mapa para ver qué habilidad necesitas.", flags: MessageFlags.Ephemeral });
        return true;
      }
      profile.currentArea = area.id;
      mode = "map";
    } else if (sub === "map") mode = "map";
    else if (sub === "journal") mode = "journal";
    else if (sub === "skills") mode = "skills";
    else if (sub === "explore") {
      const result = exploreAdventureArea(profile);
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      await interaction.editReply({ embeds: [makeEmbed("🌿 El sendero se ilumina", "Caminas entre faroles. Las hojas se apartan y una nueva ruta comienza a tomar forma…")] });
      await delay(420);
      await saveStore();
      await interaction.editReply({
        embeds: [makeEmbed(result.firstVisit ? "✨ Un rincón por descubrir" : "🍃 Exploración completada",
          "**" + result.area.name + "**\n" + result.reward +
          (result.companion ? "\n\n🤝 **" + result.companion.name + "**\n" + result.companion.text : "") +
          "\n\nProgreso hacia el guardián: **" + result.progress.explored + "/" + result.progress.required + "**" +
          (result.progress.bossUnlocked ? "\n\n🔔 Una presencia antigua ha despertado. Ya puedes iniciar el desafío del guardián." : "")),
        components: homeRows(userId)
      });
      return true;
    } else if (sub === "boss") {
      if (!profile.bossTrial) {
        const result = createAdventureTrial(profile);
        if (!result.ok) {
          const note = result.reason === "locked" ? "Esta región todavía está cerrada." :
            result.reason === "completed" ? "Ya superaste este desafío. Viaja a la siguiente región para continuar." :
            "Necesitas " + result.remaining + " exploración(es) más antes de revelar al guardián.";
          await interaction.reply({ content: "🔔 " + note, flags: MessageFlags.Ephemeral });
          return true;
        }
      }
    } else if (sub === "camp") {
      profile.hearts = MAX_HEARTS;
      profile.petals = Math.min(MAX_PETALS, profile.petals + 1);
      await saveStore();
      await interaction.reply({ embeds: [makeEmbed("🏕️ Campamento tranquilo", "Has descansado junto a los faroles. Recuperaste todos tus corazones y recibiste un pétalo.\n\nCuando quieras, puedes continuar la ruta.")], components: homeRows(userId), flags: MessageFlags.Ephemeral });
      return true;
    }
    await saveStore();
    if (animateIntro) {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      await interaction.editReply({ embeds: [makeEmbed("🌙 Una luz en la niebla", "El valle está en silencio. A lo lejos, una campana responde con un destello…")] });
      await delay(360);
      await interaction.editReply({ embeds: [makeEmbed("✨ Los faroles despiertan", "Una pequeña ruta aparece entre los árboles. Tu viaje comienza en el Bosque de las Campanas.")] });
      await delay(360);
    } else {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    }
    await interaction.editReply(panelFor(userId, profile, mode));
    return true;
  } catch (error) {
    console.error("[BIXIE][ADVENTURE] Error procesando comando:", error);
    if (!interaction.replied && !interaction.deferred) await interaction.reply({ content: "No pude abrir tu aventura. Tu progreso anterior permanece guardado.", flags: MessageFlags.Ephemeral }).catch(() => {});
    else await interaction.editReply({ content: "No pude completar ese paso. Tu progreso anterior permanece guardado.", embeds: [], components: [] }).catch(() => {});
    return true;
  } finally {
    inFlight.delete(key);
  }
}

export async function handleAdventurePrefix(message, command, args = []) {
  if (!["adventure", "aventura", "valle"].includes(String(command || "").toLowerCase())) return false;
  const userId = message.author.id;
  const key = String(userId);
  if (inFlight.has(key)) {
    await message.reply("Tu aventura está guardando otro movimiento. Inténtalo de nuevo en un instante.");
    return true;
  }
  inFlight.add(key);
  try {
    const profile = getPlayer(userId);
    const sub = String(args[0] || "continuar").toLowerCase();
    let mode = "home";
    if (["iniciar", "start"].includes(sub)) {
      if (!profile.started) {
        profile.started = true;
        profile.startedAt = Date.now();
      }
    } else if (["mapa", "map"].includes(sub)) mode = "map";
    else if (["diario", "historia", "journal"].includes(sub)) mode = "journal";
    else if (["habilidades", "skills"].includes(sub)) mode = "skills";
    else if (["explorar", "explore"].includes(sub)) {
      if (!profile.started) {
        await message.reply("Primero inicia tu aventura con b;aventura iniciar.");
        return true;
      }
      const result = exploreAdventureArea(profile);
      await saveStore();
      await message.reply({
        embeds: [makeEmbed(result.firstVisit ? "✨ Un rincón por descubrir" : "🍃 Exploración completada",
          "**" + result.area.name + "**\n" + result.reward +
          (result.companion ? "\n\n🤝 **" + result.companion.name + "**\n" + result.companion.text : "") +
          "\n\nProgreso hacia el guardián: **" + result.progress.explored + "/" + result.progress.required + "**" +
          (result.progress.bossUnlocked ? "\n\n🔔 Ya puedes iniciar el desafío del guardián." : ""))],
        components: homeRows(userId)
      });
      return true;
    } else if (["jefe", "boss", "guardian"].includes(sub)) {
      if (!profile.started) {
        await message.reply("Primero inicia tu aventura con b;aventura iniciar.");
        return true;
      }
      if (!profile.bossTrial) {
        const result = createAdventureTrial(profile);
        if (!result.ok) {
          const note = result.reason === "completed" ? "Ya superaste este desafío." :
            result.reason === "locked" ? "La ruta aún está cerrada." :
            "Necesitas " + result.remaining + " exploración(es) más antes de revelar al guardián.";
          await message.reply(note);
          return true;
        }
      }
    } else if (["campamento", "descansar", "camp"].includes(sub)) {
      if (!profile.started) {
        await message.reply("Primero inicia tu aventura con b;aventura iniciar.");
        return true;
      }
      profile.hearts = MAX_HEARTS;
      profile.petals = Math.min(MAX_PETALS, profile.petals + 1);
      await saveStore();
      await message.reply({ embeds: [makeEmbed("🏕️ Campamento tranquilo", "Has descansado junto a los faroles. Recuperaste todos tus corazones y recibiste un pétalo.")], components: homeRows(userId) });
      return true;
    } else if (!profile.started) {
      const panel = panelFor(userId, profile);
      await message.reply(panel);
      return true;
    }
    await saveStore();
    await message.reply(panelFor(userId, profile, mode));
    return true;
  } catch (error) {
    console.error("[BIXIE][ADVENTURE] Error en comando con prefijo:", error);
    await message.reply("No pude completar ese paso de tu aventura. Tu progreso anterior permanece guardado.").catch(() => {});
    return true;
  } finally {
    inFlight.delete(key);
  }
}

export async function handleAdventureComponent(interaction) {
  if (!interaction.isButton() && !interaction.isStringSelectMenu()) return false;
  if (!String(interaction.customId || "").startsWith("adv:")) return false;
  const [, ownerId, action, value] = String(interaction.customId).split(":");
  if (interaction.user.id !== ownerId) {
    await interaction.reply({ content: "Este panel de aventura pertenece a otra persona. Abre /adventure continue para iniciar tu propia partida.", flags: MessageFlags.Ephemeral });
    return true;
  }
  const key = String(ownerId);
  if (inFlight.has(key)) {
    await interaction.reply({ content: "Tu aventura está guardando otro movimiento. Inténtalo de nuevo en un instante.", flags: MessageFlags.Ephemeral });
    return true;
  }
  inFlight.add(key);
  try {
    const profile = getPlayer(ownerId);
    if (action === "start") {
      profile.started = true;
      profile.startedAt ||= Date.now();
      await saveStore();
      await interaction.update({ embeds: [makeEmbed("🌙 Una luz en la niebla", "El valle está en silencio. Una campana responde con un pequeño destello…")], components: [] });
      await delay(350);
      await interaction.message.edit({ embeds: [makeEmbed("✨ Los faroles despiertan", "Una ruta aparece entre los árboles. Tu viaje comienza en el Bosque de las Campanas.")], components: [] });
      await delay(350);
      await interaction.message.edit(panelFor(ownerId, profile));
      return true;
    }
    if (!profile.started) {
      await interaction.update(panelFor(ownerId, profile));
      return true;
    }
    if (action === "home") await interaction.update(panelFor(ownerId, profile));
    else if (action === "map") await interaction.update(panelFor(ownerId, profile, "map"));
    else if (action === "journal") await interaction.update(panelFor(ownerId, profile, "journal"));
    else if (action === "skills") await interaction.update(panelFor(ownerId, profile, "skills"));
    else if (action === "travel" && interaction.isStringSelectMenu()) {
      const area = areaFor(profile, interaction.values[0]);
      if (!area) {
        await interaction.reply({ content: "Esa región todavía está cerrada.", flags: MessageFlags.Ephemeral });
        return true;
      }
      profile.currentArea = area.id;
      await saveStore();
      await interaction.update({ embeds: [makeEmbed("🧭 Has llegado a " + area.name, area.description + "\n\n" + getAdventureObjective(profile))], components: homeRows(ownerId) });
    } else if (action === "explore") {
      const result = exploreAdventureArea(profile);
      await saveStore();
      await interaction.update({ embeds: [makeEmbed("🌿 El sendero se ilumina", "Caminas entre los faroles. Las hojas se apartan y una nueva ruta comienza a tomar forma…")], components: [] });
      await delay(350);
      await interaction.message.edit({
        embeds: [makeEmbed(result.firstVisit ? "✨ Un rincón por descubrir" : "🍃 Exploración completada",
          "**" + result.area.name + "**\n" + result.reward +
          (result.companion ? "\n\n🤝 **" + result.companion.name + "**\n" + result.companion.text : "") +
          "\n\nProgreso hacia el guardián: **" + result.progress.explored + "/" + result.progress.required + "**" +
          (result.progress.bossUnlocked ? "\n\n🔔 Una presencia antigua ha despertado. Ya puedes iniciar el desafío." : "")),
        components: homeRows(ownerId)
      });
    } else if (action === "boss") {
      if (!profile.bossTrial) {
        const result = createAdventureTrial(profile);
        if (!result.ok) {
          const note = result.reason === "completed" ? "Ya superaste este desafío. Viaja a la siguiente región." :
            result.reason === "locked" ? "Esta región todavía está cerrada." :
            "Necesitas " + result.remaining + " exploración(es) más antes de revelar al guardián.";
          await interaction.reply({ content: note, flags: MessageFlags.Ephemeral });
          return true;
        }
        await saveStore();
        const trial = BOSS_TRIALS[profile.bossTrial.areaId];
        await interaction.update({ embeds: [makeEmbed(trial.emoji + " Una presencia despierta", trial.intro)], components: [] });
        await delay(420);
      }
      await saveStore();
      await interaction.message.edit(panelFor(ownerId, profile));
    } else if (action === "choice") {
      const result = resolveAdventureTrialChoice(profile, value);
      if (!result.ok) {
        await interaction.reply({ content: "Esa habilidad todavía no está disponible.", flags: MessageFlags.Ephemeral });
        return true;
      }
      await saveStore();
      if (result.completed) {
        const reward = result.reward ? "\n\n✨ Nueva habilidad: **" + SKILLS[result.reward].name + "**\n" + SKILLS[result.reward].description : "\n\n🌅 Has completado la historia principal del Valle de las Campanas.";
        await interaction.update({
          embeds: [makeEmbed("🌟 Desafío superado: " + result.trial.name,
            "Las señales se alinean y el guardián se convierte en una lluvia de pequeñas luces. No has tenido que derrotarlo: solo comprender lo que intentaba mostrarte." +
            reward + "\n\nLa siguiente ruta está disponible en el mapa.")],
          components: homeRows(ownerId)
        });
      } else if (result.failed) {
        await interaction.update({
          embeds: [makeEmbed("🏕️ Regreso al campamento", "El patrón se volvió demasiado rápido y el guardián cerró el sendero. No perdiste páginas, aliados ni regiones descubiertas. Descansa y vuelve a intentarlo cuando estés listo.")],
          components: homeRows(ownerId)
        });
      } else if (result.correct) {
        const next = BOSS_TRIALS[profile.bossTrial.areaId].phases[profile.bossTrial.phase];
        await interaction.update({
          embeds: [makeEmbed("✨ Señal comprendida", "La respuesta encaja con el patrón. Una nueva señal aparece…\n\n**Siguiente pista**\n" + next.clue)],
          components: trialRows(ownerId, profile)
        });
      } else {
        const phase = BOSS_TRIALS[profile.bossTrial.areaId].phases[profile.bossTrial.phase];
        await interaction.update({
          embeds: [makeEmbed("↩️ Vuelve a observar", "La señal no coincidía con esa habilidad. Te quedan **" + result.mistakesLeft + " oportunidades**.\n\n**Pista**\n" + phase.hint + "\n\n💗 " + bar(profile.hearts, MAX_HEARTS, "♥", "♡", MAX_HEARTS))],
          components: trialRows(ownerId, profile)
        });
      }
    } else if (action === "hint") {
      const battle = profile.bossTrial;
      if (!battle) {
        await interaction.reply({ content: "No hay un desafío activo.", flags: MessageFlags.Ephemeral });
        return true;
      }
      const phase = BOSS_TRIALS[battle.areaId].phases[battle.phase];
      await interaction.reply({ content: "💡 " + phase.hint, flags: MessageFlags.Ephemeral });
    } else if (action === "retreat") {
      profile.bossTrial = null;
      await saveStore();
      await interaction.update(panelFor(ownerId, profile));
    } else if (action === "camp") {
      profile.hearts = MAX_HEARTS;
      profile.petals = Math.min(MAX_PETALS, profile.petals + 1);
      await saveStore();
      await interaction.update({ embeds: [makeEmbed("🏕️ Campamento tranquilo", "Has descansado junto a los faroles. Recuperaste todos tus corazones y recibiste un pétalo.")], components: homeRows(ownerId) });
    } else {
      await interaction.reply({ content: "Esta acción de aventura ya no está disponible.", flags: MessageFlags.Ephemeral });
    }
    return true;
  } catch (error) {
    console.error("[BIXIE][ADVENTURE] Error procesando panel:", error);
    if (!interaction.replied && !interaction.deferred) await interaction.reply({ content: "No pude completar ese movimiento. Tu progreso anterior permanece guardado.", flags: MessageFlags.Ephemeral }).catch(() => {});
    return true;
  } finally {
    inFlight.delete(key);
  }
}

export const ADVENTURE_CATALOG = Object.freeze({ areas: AREAS, skills: SKILLS, bosses: BOSS_TRIALS, maxHearts: MAX_HEARTS });
