const DELETE_MARKER = "DELETE";

function templateLines(content) {
  return String(content || "").split(/\r?\n/).map(line => line.trim())
    .filter(line => line && !/^\x60{3}/.test(line));
}

function validateName(value, label) {
  const name = String(value || "").trim();
  if (!name || name.length > 100 || /[\u0000-\u001f\u007f]/.test(name)) {
    throw new Error(label + " debe tener entre 1 y 100 caracteres válidos.");
  }
  return name;
}

export function buildChannelTemplateRows(categories = [], channels = []) {
  const rows = [];
  const remaining = new Map(channels.map(channel => [String(channel.id), channel]));
  for (const category of categories) {
    rows.push("CATEGORY|" + category.id + "|" + category.name);
    const children = [...remaining.values()]
      .filter(channel => String(channel.parentId || "") === String(category.id))
      .sort((a, b) => Number(a.rawPosition || 0) - Number(b.rawPosition || 0) || String(a.id).localeCompare(String(b.id)));
    for (const channel of children) {
      rows.push("CHANNEL|" + channel.id + "|" + channel.name);
      remaining.delete(String(channel.id));
    }
  }
  const ungrouped = [...remaining.values()]
    .sort((a, b) => Number(a.rawPosition || 0) - Number(b.rawPosition || 0) || String(a.id).localeCompare(String(b.id)));
  for (const channel of ungrouped) rows.push("CHANNEL|" + channel.id + "|" + channel.name);
  return rows;
}

export function parseChannelTemplate(content, session) {
  const expectedCategories = new Map((session.categories || []).map(item => [String(item.id), item]));
  const expectedChannels = new Map((session.channels || []).map(item => [String(item.id), item]));
  const categories = new Map();
  const channels = new Map();

  for (const line of templateLines(content)) {
    const match = line.match(/^(CATEGORY|CHANNEL)\|([0-9]{17,20})\|(.+)$/);
    if (!match) throw new Error("La plantilla contiene una línea no válida. Conserva las etiquetas CATEGORY y CHANNEL y sus IDs.");
    const [, kind, id, rawValue] = match;
    const value = rawValue.trim();
    if (kind === "CATEGORY") {
      if (!expectedCategories.has(id) || categories.has(id) || value.toUpperCase() === DELETE_MARKER) {
        throw new Error("La plantilla contiene una categoría desconocida o repetida. Las categorías solo se pueden renombrar.");
      }
      categories.set(id, validateName(value, "El nombre de la categoría"));
    } else {
      if (!expectedChannels.has(id) || channels.has(id)) throw new Error("La plantilla contiene un canal desconocido o repetido.");
      channels.set(id, value.toUpperCase() === DELETE_MARKER ? DELETE_MARKER : validateName(value, "El nombre del canal"));
    }
  }

  if (categories.size !== expectedCategories.size ||
      [...expectedCategories.keys()].some(id => !categories.has(id)) ||
      channels.size !== expectedChannels.size ||
      [...expectedChannels.keys()].some(id => !channels.has(id))) {
    throw new Error("La plantilla no coincide con la original. Conserva todas las líneas, etiquetas e IDs; cambia los nombres o escribe DELETE en los canales que quieras eliminar.");
  }

  const categoryChanges = [...expectedCategories.values()]
    .map(saved => ({ id: String(saved.id), oldName: saved.name, newName: categories.get(String(saved.id)) }))
    .filter(item => item.oldName !== item.newName);

  const channelChanges = [...expectedChannels.values()]
    .map(saved => {
      const newName = channels.get(String(saved.id));
      return {
        id: String(saved.id), oldName: saved.name, newName, type: saved.type,
        parentId: saved.parentId || null,
        action: newName.toUpperCase() === DELETE_MARKER ? "delete" : (saved.name === newName ? "keep" : "rename")
      };
    })
    .filter(item => item.action !== "keep");

  return { categoryChanges, channelChanges };
}

export function buildRoleTemplateRows(roles = []) {
  return roles.map(role => "ROLE|" + role.index + "|" + role.name);
}

export function parseRoleTemplate(content, session) {
  const expected = new Map((session.roles || []).map(item => [Number(item.index), item]));
  const parsed = new Map();
  for (const line of templateLines(content)) {
    const match = line.match(/^ROLE\|(\d{1,3})\|(.+)$/);
    if (!match) throw new Error("La plantilla contiene una línea de rol no válida. Conserva las etiquetas ROLE y sus números.");
    const index = Number(match[1]), rawValue = match[2].trim();
    if (!expected.has(index) || parsed.has(index)) throw new Error("La plantilla contiene un rol desconocido o repetido.");
    parsed.set(index, rawValue.toUpperCase() === DELETE_MARKER ? DELETE_MARKER : validateName(rawValue, "El nombre del rol"));
  }
  if (parsed.size !== expected.size || [...expected.keys()].some(index => !parsed.has(index))) {
    throw new Error("La plantilla no coincide con la original. Conserva todas las líneas y números; cambia los nombres o escribe DELETE en los roles que quieras eliminar.");
  }
  return [...expected.values()].map(saved => {
    const newName = parsed.get(Number(saved.index));
    return {
      index: Number(saved.index), id: String(saved.id), oldName: saved.name, newName,
      action: newName.toUpperCase() === DELETE_MARKER ? "delete" : (saved.name === newName ? "keep" : "rename")
    };
  }).filter(item => item.action !== "keep");
}

export function countTemplateDeletionMarkers(content) {
  return templateLines(content).filter(line => /^(CHANNEL|ROLE)\|[^|]+\|DELETE$/i.test(line)).length;
}

export function isTemplateDeletionConfirmation(value) {
  const normalised = String(value || "").normalize("NFD")
    .replace(/\p{Diacritic}/gu, "").toLowerCase().trim().replace(/\s+/g, " ");
  return new Set([
    "confirmar eliminaciones", "confirmar eliminacion", "confirmar borrado",
    "confirmar borrados", "confirmar eliminacion de canales y roles"
  ]).has(normalised);
}
