import { getStoredJson, setStoredJson, isDatabaseReady } from "../database.js";

const STORE_KEY = "bixie-web-adventure-v2.json";
const LEGACY_STORE_KEY = "bixie-web-adventure-v1.json";
const REGION_ORDER = ["bosque", "ruinas", "cantera", "lago", "jardin", "torre", "palacio"];
const BOSS_IDS = ["vigia", "relojero", "eco", "marea", "polen", "torbellino", "aurora"];
const EXPLORE_REQUIREMENTS = [2, 3, 3, 3, 3, 3, 4];
const SKILL_REWARDS = ["doubleJump", "dash", "glide", "light", "climb", "windStep", null];
const MAX_SHARDS = 9999;
const MAX_HEALTH=5;
const MAX_ENERGY=100;
const WORLD_WIDTH=3200;
const ROOM_BOUNDS=[0,1066,2133,WORLD_WIDTH];
const ROOM_IDS=new Set(REGION_ORDER.flatMap(id=>[1,2,3].map(index=>id+"-room-"+index)));
const TUTORIAL_IDS=new Set(["doubleJump","dash","glide","light","climb","windStep"]);
const ENEMY_IDS=new Set(REGION_ORDER.flatMap(id=>Array.from({length:8},(_,index)=>id+"-enemy-"+index)));
const COLLECTIBLE_IDS=new Set(REGION_ORDER.flatMap(id=>[
  ...Array.from({length:6},(_,index)=>id+"-echo-"+index),
  id+"-chest-0",id+"-chest-1",id+"-crate-0",id+"-crate-1",id+"-crate-2"
]));
let store = null;
let storeLoadPromise = null;
let writeQueue = Promise.resolve();

function isRecord(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function uniqueKnown(values, allowed) {
  if (!Array.isArray(values)) return [];
  return [...new Set(values.map(value => String(value || "")).filter(value => allowed.has(value)))];
}

export function sanitizeAdventureSave(input, userId) {
  const source = isRecord(input) ? input : {};
  const exploredInput = isRecord(source.explored) ? source.explored : {};
  const explored = {};
  for (let index = 0; index < REGION_ORDER.length; index++) {
    const id = REGION_ORDER[index];
    explored[id] = Math.max(0, Math.min(EXPLORE_REQUIREMENTS[index] + 2, Math.floor(Number(exploredInput[id]) || 0)));
  }

  const submittedBosses = new Set(uniqueKnown(source.bossesDefeated, new Set(BOSS_IDS)));
  const bossesDefeated = [];
  for (let index = 0; index < BOSS_IDS.length; index++) {
    if (!submittedBosses.has(BOSS_IDS[index])) break;
    if (explored[REGION_ORDER[index]] < EXPLORE_REQUIREMENTS[index]) break;
    bossesDefeated.push(BOSS_IDS[index]);
  }

  const unlockedCount = Math.min(REGION_ORDER.length, bossesDefeated.length + 1);
  const visitedInput = uniqueKnown(source.visitedAreas, new Set(REGION_ORDER));
  const visitedAreas = REGION_ORDER.slice(0, unlockedCount).filter(id => visitedInput.includes(id));
  if (!visitedAreas.includes("bosque")) visitedAreas.unshift("bosque");
  const maxRegion = Math.max(0, unlockedCount - 1);
  const requestedRegion = REGION_ORDER.indexOf(String(source.currentArea || "bosque"));
  const currentArea = REGION_ORDER[Math.max(0, Math.min(maxRegion, requestedRegion < 0 ? 0 : requestedRegion))];
  if (!visitedAreas.includes(currentArea)) visitedAreas.push(currentArea);

  const unlockedRoomIds=new Set(REGION_ORDER.slice(0,unlockedCount).flatMap(id=>[1,2,3].map(index=>id+"-room-"+index)));
  const visitedRoomInput=uniqueKnown(source.visitedRooms,unlockedRoomIds);
  const requestedRoom=String(source.currentRoom||"");
  const currentRoom=ROOM_IDS.has(requestedRoom)&&requestedRoom.startsWith(currentArea+"-")&&visitedRoomInput.includes(requestedRoom)
    ?requestedRoom:currentArea+"-room-1";
  const visitedRooms=[...new Set([...visitedRoomInput,currentRoom])];
  const checkpointSource=isRecord(source.checkpoint)?source.checkpoint:{};
  const checkpointAreaCandidate=String(checkpointSource.area||"");
  const validCheckpointArea=REGION_ORDER.slice(0,unlockedCount).includes(checkpointAreaCandidate)&&visitedAreas.includes(checkpointAreaCandidate);
  const checkpointArea=validCheckpointArea?checkpointAreaCandidate:"bosque";
  const checkpointRoomCandidate=String(checkpointSource.room||"");
  const validCheckpointRoom=validCheckpointArea&&ROOM_IDS.has(checkpointRoomCandidate)&&checkpointRoomCandidate.startsWith(checkpointArea+"-")&&visitedRooms.includes(checkpointRoomCandidate);
  const checkpointRoom=validCheckpointRoom?checkpointRoomCandidate:checkpointArea+"-room-1";
  const roomIndex=Number(checkpointRoom.slice(-1))-1;
  const checkpointXRaw=Number(checkpointSource.x);
  const checkpointX=validCheckpointRoom&&Number.isFinite(checkpointXRaw)
    ?Math.max(ROOM_BOUNDS[roomIndex]+45,Math.min(ROOM_BOUNDS[roomIndex+1]-90,checkpointXRaw))
    :ROOM_BOUNDS[roomIndex]+170;
  const checkpointSavedAt=Number(checkpointSource.savedAt);
  const checkpoint={area:checkpointArea,room:checkpointRoom,x:checkpointX,savedAt:validCheckpointRoom&&Number.isFinite(checkpointSavedAt)?checkpointSavedAt:0};
  const tutorialsSeen=uniqueKnown(source.tutorialsSeen,TUTORIAL_IDS);
  const playerXRaw=Number(source.playerX);
  const playerX=Number.isFinite(playerXRaw)?Math.max(50,Math.min(WORLD_WIDTH-100,playerXRaw)):170;

  const collectedInput=uniqueKnown(source.collected,COLLECTIBLE_IDS);
  const defeatedEnemies=uniqueKnown(source.defeatedEnemies,ENEMY_IDS);
  const inventorySource=isRecord(source.inventory)?source.inventory:{heartPotion:2,bellCharge:1};
  const inventory={heartPotion:Math.max(0,Math.min(20,Math.floor(Number(inventorySource.heartPotion)||0))),bellCharge:Math.max(0,Math.min(20,Math.floor(Number(inventorySource.bellCharge)||0)))};
  const pagesFound = REGION_ORDER.filter((id, index) => index < unlockedCount && visitedAreas.includes(id));
  const allyIds = new Set(["muna","pipo","nara","oru","lila","taro","alba"]);
  const alliesMet = uniqueKnown(source.alliesMet, allyIds);
  const shards = Math.max(0, Math.min(MAX_SHARDS, Math.floor(Number(source.shards) || 0)));
  const rawHearts = Number(source.hearts);
  const hearts=Number.isFinite(rawHearts)?Math.max(1,Math.min(MAX_HEALTH,Math.floor(rawHearts))):MAX_HEALTH;
  const rawEnergy=Number(source.energy);
  const energy=Number.isFinite(rawEnergy)?Math.max(0,Math.min(MAX_ENERGY,Math.floor(rawEnergy))):MAX_ENERGY;
  const started=source.started===true;

  const abilities = ["jump"];
  if (bossesDefeated.length >= 1) abilities.push("doubleJump");
  if (bossesDefeated.length >= 2) abilities.push("dash");
  if (bossesDefeated.length >= 3) abilities.push("glide");
  if (bossesDefeated.length >= 4) abilities.push("light");
  if (bossesDefeated.length >= 5) abilities.push("climb");
  if (bossesDefeated.length >= 6) abilities.push("windStep");

  return {
    schemaVersion:2,
    userId:String(userId),
    started,
    currentArea,
    currentRoom,
    visitedAreas,
    visitedRooms,
    tutorialsSeen,
    checkpoint,
    playerX,
    explored,
    bossesDefeated,
    abilities,
    pagesFound,
    alliesMet:alliesMet,
    collected:collectedInput,
    defeatedEnemies,
    inventory,
    shards,
    hearts,
    energy,
    completed: bossesDefeated.includes("aurora"),
    updatedAt: Date.now()
  };
}

export function mergeAdventureSaves(previousInput,incomingInput,userId){
  const previous=sanitizeAdventureSave(previousInput,userId);
  const incoming=sanitizeAdventureSave(incomingInput,userId);
  const explored={};
  for(const id of REGION_ORDER)explored[id]=Math.max(previous.explored[id]||0,incoming.explored[id]||0);
  const bossesDefeated=[...previous.bossesDefeated];
  for(const boss of incoming.bossesDefeated){
    const index=BOSS_IDS.indexOf(boss);
    if(index===bossesDefeated.length&&explored[REGION_ORDER[index]]>=EXPLORE_REQUIREMENTS[index])bossesDefeated.push(boss);
  }
  const unlockedCount=Math.min(REGION_ORDER.length,bossesDefeated.length+1);
  const visitedAreas=REGION_ORDER.slice(0,unlockedCount).filter(id=>previous.visitedAreas.includes(id)||incoming.visitedAreas.includes(id));
  const allowedRoomIds=new Set(REGION_ORDER.slice(0,unlockedCount).flatMap(id=>[1,2,3].map(index=>id+"-room-"+index)));
  const visitedRooms=[...new Set([...previous.visitedRooms,...incoming.visitedRooms])].filter(id=>allowedRoomIds.has(id));
  const requestedIndex=REGION_ORDER.indexOf(incoming.currentArea);
  const previousIndex=REGION_ORDER.indexOf(previous.currentArea);
  const currentArea=requestedIndex>=0&&requestedIndex<unlockedCount?incoming.currentArea:REGION_ORDER[Math.max(0,Math.min(unlockedCount-1,previousIndex))];
  const currentRoom=incoming.currentArea===currentArea&&visitedRooms.includes(incoming.currentRoom)
    ?incoming.currentRoom:(previous.currentArea===currentArea&&visitedRooms.includes(previous.currentRoom)?previous.currentRoom:currentArea+"-room-1");
  const checkpoint=incoming.checkpoint.savedAt>=previous.checkpoint.savedAt?incoming.checkpoint:previous.checkpoint;
  return sanitizeAdventureSave({
    ...incoming,
    started:previous.started||incoming.started,
    currentArea,currentRoom,visitedAreas,visitedRooms,
    tutorialsSeen:[...new Set([...previous.tutorialsSeen,...incoming.tutorialsSeen])],
    checkpoint,
    playerX:incoming.currentArea===currentArea?incoming.playerX:previous.playerX,
    explored,bossesDefeated,
    alliesMet:[...new Set([...previous.alliesMet,...incoming.alliesMet])],
    collected:[...new Set([...previous.collected,...incoming.collected])],
    defeatedEnemies:[...new Set([...previous.defeatedEnemies,...incoming.defeatedEnemies])],
    shards:Math.max(previous.shards,incoming.shards),
    hearts:incoming.hearts,energy:incoming.energy,inventory:incoming.inventory
  },userId);
}

async function loadStore(){
  if(store)return store;
  if(storeLoadPromise)return storeLoadPromise;
  storeLoadPromise=(async()=>{
    if(isDatabaseReady()){
      try{
        const legacy=await getStoredJson(LEGACY_STORE_KEY,null);
        if(isRecord(legacy)&&isRecord(legacy.players)&&Object.keys(legacy.players).length){
          await setStoredJson(LEGACY_STORE_KEY,{schemaVersion:1,players:{},resetAt:Date.now()});
          console.info("[BIXIE][ADVENTURE] Progreso anterior de todos los jugadores reiniciado.");
        }
      }catch(error){console.warn("[BIXIE][ADVENTURE] No se pudo limpiar el almacén anterior:",error.message);}
    }
    const stored=isDatabaseReady()?await getStoredJson(STORE_KEY,null):null;
    store=isRecord(stored)&&isRecord(stored.players)?stored:{schemaVersion:2,players:{}};
    return store;
  })();
  try{return await storeLoadPromise;}finally{storeLoadPromise=null;}
}

async function saveStore() {
  if (!isDatabaseReady()) throw new Error("El almacenamiento principal no está disponible.");
  const snapshot = structuredClone(store || { schemaVersion: 2, players: {} });
  writeQueue = writeQueue.catch(() => {}).then(() => setStoredJson(STORE_KEY, snapshot));
  await writeQueue;
}

export function mountAdventureRoutes(app, { getSession, requireSession, requireCsrf }) {
  app.get("/adventure", (_req, res) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
    res.sendFile("adventure.html", { root: new URL("./public/", import.meta.url).pathname });
  });

  app.get("/api/adventure/me", async (req, res) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
    try {
      const session = await getSession(req);
      if (!session?.user?.id) return res.json({ authenticated: false, save: null, loginUrl: "/auth/discord" });
      const user = { id: String(session.user.id), name: String(session.user.globalName || session.user.username || "Jugador"), avatarUrl: session.user.avatarUrl || "" };
      if (!isDatabaseReady()) return res.status(503).json({ authenticated: true, storageAvailable: false, user, csrfToken: session.csrfToken, error: "El guardado en servidor no está disponible. Puedes seguir jugando y conservar la partida en este dispositivo." });
      const data = await loadStore();
      return res.json({
        authenticated: true,
        storageAvailable: true,
        user,
        csrfToken: session.csrfToken,
        save: data.players[String(session.user.id)] || null
      });
    } catch (error) {
      console.error("[BIXIE][ADVENTURE][LOAD]", error.message);
      return res.status(503).json({ error: "No se pudo recuperar la partida." });
    }
  });

  app.post("/api/adventure/save", requireSession, async (req, res) => {
    if (!requireCsrf(req, res, req.mollySession)) return;
    if (!isDatabaseReady()) return res.status(503).json({ error: "El guardado de Bixie no está disponible temporalmente." });
    try {
      const userId = String(req.mollySession.user.id);
      const data = await loadStore();
      const existing = data.players[userId];
      const incoming = existing
        ? mergeAdventureSaves(existing, req.body?.save, userId)
        : sanitizeAdventureSave(req.body?.save, userId);
      data.players[userId] = incoming;
      await saveStore();
      return res.json({ ok: true, save: incoming });
    } catch (error) {
      console.error("[BIXIE][ADVENTURE][SAVE]", error.message);
      return res.status(503).json({ error: "No se pudo guardar la partida. Tu copia local sigue disponible." });
    }
  });
}

export const ADVENTURE_SAVE_RULES = Object.freeze({
  regions: REGION_ORDER,
  bosses: BOSS_IDS,
  requirements: EXPLORE_REQUIREMENTS,
  maxShards:MAX_SHARDS,maxHealth:MAX_HEALTH,maxEnergy:MAX_ENERGY,
  enemyCountPerRegion:8,roomsPerRegion:3,schemaVersion:2
});
