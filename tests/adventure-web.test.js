import test from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { sanitizeAdventureSave, mergeAdventureSaves, ADVENTURE_SAVE_RULES } from "../web/adventureRoutes.js";

const userId = "123456789012345678";

test("a new player begins in the first region with only the starter route available", () => {
  const save = sanitizeAdventureSave({}, userId);
  assert.equal(save.userId, userId);
  assert.equal(save.currentArea, "bosque");
  assert.equal(save.currentRoom, "bosque-room-1");
  assert.deepEqual(save.visitedRooms, ["bosque-room-1"]);
  assert.equal(save.checkpoint.area, "bosque");
  assert.equal(save.checkpoint.room, "bosque-room-1");
  assert.deepEqual(save.bossesDefeated, []);
  assert.deepEqual(save.abilities, ["jump"]);
  assert.deepEqual(save.visitedAreas, ["bosque"]);
  assert.equal(save.started, false);
});

test("bosses unlock sequentially and require enough exploration in their region", () => {
  const save = sanitizeAdventureSave({
    started: true,
    currentArea: "lago",
    visitedAreas: ["bosque", "ruinas", "cantera", "lago"],
    explored: { bosque: 2, ruinas: 2, cantera: 3, lago: 3 },
    bossesDefeated: ["vigia", "relojero", "eco", "marea"]
  }, userId);
  assert.deepEqual(save.bossesDefeated, ["vigia"]);
  assert.equal(save.currentArea, "ruinas");
  assert.deepEqual(save.abilities, ["jump", "doubleJump"]);
  assert.deepEqual(save.visitedAreas, ["bosque", "ruinas"]);
});

test("an incomplete earlier guardian prevents skipping to later regions", () => {
  const save = sanitizeAdventureSave({
    started: true,
    currentArea: "palacio",
    explored: { bosque: 2, ruinas: 3, cantera: 3, lago: 3, jardin: 3, torre: 3, palacio: 4 },
    bossesDefeated: ["relojero", "eco", "marea", "polen", "torbellino", "aurora"]
  }, userId);
  assert.deepEqual(save.bossesDefeated, []);
  assert.equal(save.currentArea, "bosque");
  assert.deepEqual(save.abilities, ["jump"]);
});

test("save data is bounded and companion identifiers are allow-listed", () => {
  const save = sanitizeAdventureSave({
    started: true,
    currentArea: "bosque",
    hearts: 0,
    shards: 999999,
    alliesMet: ["muna", "unknown-user-value", "oru"],
    collected: ["bosque-echo-0", "<script>", "cristal"]
  }, userId);
  assert.equal(save.hearts, 1);
  assert.equal(save.shards, ADVENTURE_SAVE_RULES.maxShards);
  assert.deepEqual(save.alliesMet, ["muna", "oru"]);
  assert.deepEqual(save.collected, ["bosque-echo-0"]);
});

test("a later device cannot erase unlocked bosses, companions, collected items or shards", () => {
  const previous = sanitizeAdventureSave({
    started: true,
    currentArea: "ruinas",
    visitedAreas: ["bosque", "ruinas"],
    explored: { bosque: 2, ruinas: 2 },
    bossesDefeated: ["vigia"],
    alliesMet: ["muna"],
    collected: ["bosque-echo-0"],
    shards: 8,
    hearts: 3
  }, userId);
  const incoming = sanitizeAdventureSave({
    started: true,
    currentArea: "bosque",
    visitedAreas: ["bosque"],
    explored: { bosque: 0 },
    bossesDefeated: [],
    alliesMet: [],
    collected: [],
    shards: 1,
    hearts: 1
  }, userId);
  const merged = mergeAdventureSaves(previous, incoming, userId);
  assert.deepEqual(merged.bossesDefeated, ["vigia"]);
  assert.ok(merged.visitedAreas.includes("ruinas"));
  assert.deepEqual(merged.alliesMet, ["muna"]);
  assert.deepEqual(merged.collected, ["bosque-echo-0"]);
  assert.equal(merged.shards, 8);
  assert.equal(merged.hearts, 1);
  assert.equal(merged.explored.bosque, 2);
});

test("combat saves clamp health and energy and allow only known enemy defeats",()=>{
  const save=sanitizeAdventureSave({started:true,hearts:99,energy:-300,defeatedEnemies:["bosque-enemy-0","bosque-enemy-7","unknown-enemy"],inventory:{heartPotion:100,bellCharge:-3,admin:99}},userId);
  assert.equal(save.hearts,ADVENTURE_SAVE_RULES.maxHealth);assert.equal(save.energy,0);
  assert.deepEqual(save.defeatedEnemies,["bosque-enemy-0","bosque-enemy-7"]);
  assert.deepEqual(save.inventory,{heartPotion:20,bellCharge:0});
});
test("new region collectibles include chests and destructible supply crates",()=>{
  const save=sanitizeAdventureSave({started:true,collected:["bosque-echo-5","bosque-chest-0","bosque-crate-2","fake-drop"]},userId);
  assert.deepEqual(save.collected,["bosque-echo-5","bosque-chest-0","bosque-crate-2"]);
});
test("inventory consumption and energy are saved as current values rather than merged upward",()=>{
  const previous=sanitizeAdventureSave({started:true,currentArea:"bosque",hearts:5,energy:100,inventory:{heartPotion:5,bellCharge:4}},userId);
  const incoming=sanitizeAdventureSave({started:true,currentArea:"bosque",hearts:3,energy:22,inventory:{heartPotion:1,bellCharge:0}},userId);
  const merged=mergeAdventureSaves(previous,incoming,userId);
  assert.equal(merged.hearts,3);assert.equal(merged.energy,22);assert.deepEqual(merged.inventory,{heartPotion:1,bellCharge:0});
});


test("room progress is sequentially validated and the first cabin is a safe default",()=>{
  const locked=sanitizeAdventureSave({
    started:true,currentArea:"ruinas",visitedAreas:["bosque","ruinas"],
    currentRoom:"ruinas-room-3",visitedRooms:["bosque-room-1","ruinas-room-3"],
    checkpoint:{area:"ruinas",room:"ruinas-room-3",x:1900,savedAt:200}
  },userId);
  assert.equal(locked.currentArea,"bosque");
  assert.equal(locked.currentRoom,"bosque-room-1");
  assert.deepEqual(locked.visitedRooms,["bosque-room-1"]);
  assert.deepEqual(locked.checkpoint,{area:"bosque",room:"bosque-room-1",x:170,savedAt:0});
});

test("unlocked areas retain their visited room, cabin checkpoint and player position",()=>{
  const save=sanitizeAdventureSave({
    started:true,currentArea:"ruinas",visitedAreas:["bosque","ruinas"],
    explored:{bosque:2},bossesDefeated:["vigia"],
    currentRoom:"ruinas-room-2",visitedRooms:["bosque-room-1","ruinas-room-2"],
    checkpoint:{area:"ruinas",room:"ruinas-room-2",x:1120,savedAt:1700000000000},
    playerX:1170,tutorialsSeen:["doubleJump","unknown"]
  },userId);
  assert.equal(save.currentArea,"ruinas");
  assert.equal(save.currentRoom,"ruinas-room-2");
  assert.ok(save.visitedRooms.includes("ruinas-room-2"));
  assert.deepEqual(save.checkpoint,{area:"ruinas",room:"ruinas-room-2",x:1120,savedAt:1700000000000});
  assert.equal(save.playerX,1170);
  assert.deepEqual(save.tutorialsSeen,["doubleJump"]);
});

test("a stale device cannot replace a newer cabin checkpoint",()=>{
  const previous=sanitizeAdventureSave({
    started:true,currentArea:"ruinas",visitedAreas:["bosque","ruinas"],explored:{bosque:2},
    bossesDefeated:["vigia"],currentRoom:"ruinas-room-1",
    visitedRooms:["bosque-room-1","ruinas-room-1"],
    checkpoint:{area:"bosque",room:"bosque-room-1",x:170,savedAt:300},
    playerX:1160
  },userId);
  const incoming=sanitizeAdventureSave({
    started:true,currentArea:"ruinas",visitedAreas:["bosque","ruinas"],explored:{bosque:2},
    bossesDefeated:["vigia"],currentRoom:"ruinas-room-1",
    visitedRooms:["bosque-room-1","ruinas-room-1"],
    checkpoint:{area:"ruinas",room:"ruinas-room-1",x:1150,savedAt:100},
    playerX:1200
  },userId);
  const merged=mergeAdventureSaves(previous,incoming,userId);
  assert.equal(merged.checkpoint.area,"bosque");
  assert.equal(merged.checkpoint.savedAt,300);
  assert.equal(merged.currentRoom,"ruinas-room-1");
});



test("the new room schema keeps checkpoints and player coordinates inside a 1280px scene",()=>{
  const save=sanitizeAdventureSave({
    started:true,currentArea:"ruinas",visitedAreas:["bosque","ruinas"],
    explored:{bosque:2},bossesDefeated:["vigia"],
    currentRoom:"ruinas-room-2",visitedRooms:["bosque-room-1","ruinas-room-2"],
    checkpoint:{area:"ruinas",room:"ruinas-room-2",x:5000,savedAt:99},
    playerX:5000
  },userId);
  assert.equal(ADVENTURE_SAVE_RULES.roomWidth,1280);
  assert.equal(save.schemaVersion,3);
  assert.equal(save.checkpoint.x,1190);
  assert.equal(save.playerX,1180);
});



test("the practice arena is isolated from campaign save and unlock progress",()=>{
  const client=readFileSync(new URL("../web/public/adventure.js",import.meta.url),"utf8");
  assert.match(client,/const TRAINING_ROOM=Object\.freeze/);
  assert.match(client,/function enterTrainingMap\(\)/);
  assert.match(client,/function leaveTrainingMap\(\)/);
  assert.match(client,/if\(trainingMode\)return;/);
  assert.ok(client.includes('if(trainingMode){setSaveStatus("Campo de pruebas · guardado pausado");return;}'));
  assert.match(client,/trainingReturn=\{/);
  assert.match(client,/state\.inventory=\{\.\.\.saved\.inventory\}/);
});

test("upward and horizontal attacks use a visible cooldown and dedicated effect",()=>{
  const client=readFileSync(new URL("../web/public/adventure.js",import.meta.url),"utf8");
  assert.match(client,/function performMelee\(direction="side"\)/);
  assert.match(client,/direction==="up"/);
  assert.match(client,/function refreshCombatHud\(\)/);
  assert.match(client,/player\.attackCooldown=amuletEquipped\("tempo-thread"\)\?\.32:\.43/);
  assert.match(client,/function drawAttackEffect\(\)/);
  assert.match(client,/function spawnImpact\(/);
});

 
test("practice arena starts without campaign saves and exposes the new test panels",()=>{
  const client=readFileSync(new URL("../web/public/adventure.js",import.meta.url),"utf8");
  const page=readFileSync(new URL("../web/public/adventure.html",import.meta.url),"utf8");
  assert.match(client,/let trainingMode=true/);
  assert.match(client,/function runTestInteraction\(\)/);
  assert.match(client,/function resetPracticeDummies\(\)/);
  assert.match(client,/function renderPracticeMap\(\)/);
  assert.match(client,/speakerRevealTimer=setInterval/);
  for(const id of ["start-card","pause-menu-overlay","panel-map","panel-inventory","panel-charms","panel-spells","panel-interact","practice-map-svg","amulet-list","spell-list","test-dialogue"])assert.ok(page.includes('id="'+id+'"'));
});

test("W/S look alone and combine with J for vertical attacks and pogo",()=>{
  const client=readFileSync(new URL("../web/public/adventure.js",import.meta.url),"utf8");
  const page=readFileSync(new URL("../web/public/adventure.html",import.meta.url),"utf8");
  assert.match(client,/performMelee\(upAttack\?"up":downAttack\?"down":"side"\)/);
  assert.match(client,/lookUp:"KeyW",lookDown:"KeyS"/);
  assert.match(client,/const upAttack=inputKeys\.has\("KeyW"\)/);
  assert.match(client,/const downAttack=inputKeys\.has\("KeyS"\)/);
  assert.match(client,/const attackHeld=inputKeys\.has\("KeyJ"\)/);
  assert.match(client,/player.lookDirection=attackHeld\?0:up\?-1:down\?1:0/);
  assert.match(client,/interact:"KeyE",equip:"KeyR"/);
  assert.doesNotMatch(client,/upAttack:"KeyQ"|downAttack:"KeyC"/);
  assert.match(client,/direction==="up"/);
  assert.match(client,/direction==="down"/);
  assert.doesNotMatch(client,/inputKeys\.has\("KeyI"\)/);
  assert.ok(page.includes('id="action-up-attack"'));
  assert.ok(page.includes('id="action-down-attack"'));
  assert.match(page,/W \+ J/);
  assert.match(page,/S \+ J/);
});

test("pause options save graphics, volume, mobile HUD and configurable keybindings",()=>{
  const client=readFileSync(new URL("../web/public/adventure.js",import.meta.url),"utf8");
  const page=readFileSync(new URL("../web/public/adventure.html",import.meta.url),"utf8");
  assert.match(client,/function openPauseMenu\(/);
  assert.match(client,/function renderKeybinds\(/);
  assert.match(client,/function handleRebind\(/);
  for(const id of ["graphics-quality","master-volume","mobile-hud-enabled","mobile-hud-scale","mobile-hud-opacity","mobile-hud-position","keybind-list","keybind-reset"])assert.ok(page.includes('id="'+id+'"'));
  assert.ok(client.includes('map:"KeyM"'));
  assert.ok(client.includes('inventory:"KeyI"'));
});


test("central overlays provide the reference-style map, amulet gallery and notch budget",()=>{
  const client=readFileSync(new URL("../web/public/adventure.js",import.meta.url),"utf8");
  const page=readFileSync(new URL("../web/public/adventure.html",import.meta.url),"utf8");
  const css=readFileSync(new URL("../web/public/adventure.css",import.meta.url),"utf8");
  assert.match(client,/const MAX_AMULET_NOTCHES = 10/);
  assert.match(client,/function amuletCost\(/);
  assert.match(client,/function renderPracticeMap\(/);
  assert.match(page,/id="amulet-notches"/);
  assert.match(page,/id="amulet-detail-description"/);
  assert.match(page,/id="amulet-equip-button"/);
  assert.match(css,/\.adventure-sidebar\{position:absolute;inset:0/);
  assert.match(css,/\.amulet-card-icon/);
});

test("practice includes a real guide NPC, pogo bounce, wall grip and temporary double-jump wings",()=>{
  const client=readFileSync(new URL("../web/public/adventure.js",import.meta.url),"utf8");
  const page=readFileSync(new URL("../web/public/adventure.html",import.meta.url),"utf8");
  assert.match(client,/function drawPracticeNpc\(/);
  assert.match(client,/type:"practiceNpc"/);
  assert.match(client,/player\.pogoTimer=\.24/);
  assert.match(client,/player\.wallCling=true/);
  assert.match(client,/player\.wingTimer=amuletEquipped\("winged-brooch"\)/);
  assert.ok(page.includes("Nara"));
});

test("practice spikes respawn at nearby safe surfaces, not the cabin",()=>{
  const client=readFileSync(new URL("../web/public/adventure.js",import.meta.url),"utf8");
  assert.match(client,/spikes:\[\{x:452,w:68\},\{x:710,w:72\}\]/);
  assert.match(client,/function respawnAtNearbySurface\(/);
  assert.match(client,/function checkSpikeCollision\(/);
  assert.match(client,/if\(trainingMode\)respawnAtNearbySurface/);
  assert.match(client,/function updateSafeSurface\(/);
});

test("the Vigia challenge opens its own room and can return to practice",()=>{
  const client=readFileSync(new URL("../web/public/adventure.js",import.meta.url),"utf8");
  const page=readFileSync(new URL("../web/public/adventure.html",import.meta.url),"utf8");
  assert.match(client,/const BOSS_ROOM=Object\.freeze\(/);
  assert.match(client,/if\(bossArenaActive\)return BOSS_ROOM/);
  assert.match(client,/function startBossChallenge\(/);
  assert.match(client,/function returnToPracticeRoom\(/);
  assert.match(client,/function updateBossFight\(/);
  assert.match(client,/function drawBossTelegraphs\(/);
  assert.match(client,/challengeMode:"plate"/);
  assert.match(client,/function updateBossChallengePlate\(/);
  assert.match(client,/const challengePose=cat\.challengeTimer>0/);
  assert.match(client,/blink-strike/);
  assert.match(client,/thorn-ring/);
  assert.match(client,/seed-rain/);
  for(const id of ["challenge-boss","boss-return","story-continue"])assert.ok(page.includes('id="'+id+'"'));
});

test("enemy, object, boss and projectile hitboxes use compact rectangles",()=>{
  const client=readFileSync(new URL("../web/public/adventure.js",import.meta.url),"utf8");
  for(const signature of ["function rectsOverlap(","function getPlayerHitbox(","function getEnemyHitbox(","function getObjectHitbox(","function projectileHitbox("])assert.ok(client.includes(signature));
  assert.match(client,/rectsOverlap\(attackBox,getEnemyHitbox\(enemy\)\)/);
  assert.match(client,/rectsOverlap\(getPlayerHitbox\(\),projectileBox\)/);
});

test("practice inventory is compact and translucent and rendering adapts to quality",()=>{
  const css=readFileSync(new URL("../web/public/adventure.css",import.meta.url),"utf8");
  const client=readFileSync(new URL("../web/public/adventure.js",import.meta.url),"utf8");
  assert.match(css,/#panel-inventory\{[\s\S]*?background:rgba\(13,21,19,.56\)/);
  assert.match(client,/const qualityScale=gameSettings\.graphics==="low"\?\.78/);
  assert.match(client,/const particleCap=gameSettings\.graphics==="low"\?28/);
});


test("spellbook has three castable spells and four new functional charm modifiers",()=>{
  const client=readFileSync(new URL("../web/public/adventure.js",import.meta.url),"utf8");
  const page=readFileSync(new URL("../web/public/adventure.html",import.meta.url),"utf8");
  for(const id of ["echo-bell","spore-fan","root-wave"])assert.ok(client.includes('id:"'+id+'"'));
  for(const fn of ["function castSporeFan(","function castRootWave(","function renderSpells("])assert.ok(client.includes(fn));
  for(const id of ["reed-heart","storm-seed","root-braid","dawn-shell"])assert.ok(client.includes('id:"'+id+'"'));
  for(const id of ["action-spore-fan","action-root-wave","panel-spells","spell-list"])assert.ok(page.includes('id="'+id+'"'));
});

test("combat presentation uses movement and readable attacks instead of global bloom flashes",()=>{
  const client=readFileSync(new URL("../web/public/adventure.js",import.meta.url),"utf8");
  assert.doesNotMatch(client,/flashTimer/);
  const particles=client.slice(client.indexOf("function drawVisualEffects()"),client.indexOf("function drawAttackEffect()"));
  assert.doesNotMatch(particles,/shadowBlur/);
  assert.match(client,/function drawGuardian\(area,time\)/);
});

test("the illustrated atlas uses original place names and a separate sanctum layout",()=>{
  const client=readFileSync(new URL("../web/public/adventure.js",import.meta.url),"utf8");
  for(const label of ["ATLAS DEL BREÑAL","LINDE DE LINO","PASO DE LAS SEMILLAS","POZO DE SAVIA","BORDE DE JUNCO","RECINTO DE LAS RAÍCES"])assert.ok(client.includes(label));
  assert.match(client,/if\(bossArenaActive\)\{/);
});
