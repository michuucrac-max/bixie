import { BIXIE_COLORS, buildBixieFooterPayload } from "./bixiePresentation.js";
// ─────────────────────────────────────────────────────────────
// MÓDULO · Economía global, tienda, trabajos y actividades.
// ─────────────────────────────────────────────────────────────
import fs from "node:fs";
import path from "node:path";
import { getStoredJson, setStoredJson, isDatabaseReady } from "./database.js";
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, StringSelectMenuBuilder, SlashCommandBuilder, PermissionFlagsBits, ChannelSelectMenuBuilder, ChannelType } from "discord.js";
import { getRaceModifiers, awardRaceEssence } from "./raceFeatures.js";
import { collectDashboardFields } from "./dashboardInput.js";
import { getGuildPrefix } from "./prefixConfig.js";
import { buildEmbedFromTemplate } from "./embedStorage.js";
import { resolveBixieEmojiText, getBixieSystemEmoji } from "./emojiLibrary.js";
import { resolveBixieImageAsset } from "./discordImageAssets.js";

const STATE_PATH=path.resolve("./economy-state.json");
const ITEMS_PATH=path.resolve("./economy-items.json");
const CONFIG_PATH=path.resolve("./economy-config.json");
const sessions=new Map();
const defaults={guilds:{},globalUsers:{},globalMigrationVersion:1};
const defaultConfig={market:{enabled:true,chancePerCheck:0.002,durationMs:300000},cooldowns:{work:2400000,mine:300000,fish:300000,gather:600000,archery:300000,crime:1800000},attempts:3,eventChance:0.18};
const defaultItems={
 rusty_pickaxe:{name:"Worn pickaxe",emoji:"⛏️",price:180,sell:45,rarity:"Common",description:"Required for mining."},
 willow_rod:{name:"Willow fishing rod",emoji:"🎣",price:220,sell:55,rarity:"Common",description:"Required for fishing."},
 canvas_bag:{name:"Explorer's bag",emoji:"🎒",price:140,sell:35,rarity:"Common",description:"Required for gathering."},
 astral_bow:{name:"Runic bow",emoji:"🏹",price:380,sell:95,rarity:"Uncommon",description:"A bow used in target challenges."},
 gold_ore:{name:"Gold ore",emoji:"🟡",price:0,sell:240,rarity:"Rare",description:"A gold vein found in the caverns."},
 crystal_shard:{name:"Crystal shard",emoji:"💎",price:0,sell:195,rarity:"Uncommon",description:"A shard from a luminous vein."},
 ancient_gem:{name:"Ancient gem",emoji:"🔮",price:0,sell:680,rarity:"Epic",description:"An old gem found in the depths."},
 target_medal:{name:"Target medal",emoji:"🎯",price:0,sell:130,rarity:"Uncommon",description:"A medal awarded for runic target challenges."},
 rune_fragment:{name:"Runic fragment",emoji:"🔹",price:0,sell:290,rarity:"Rare",description:"A fragment recovered from enchanted targets."},
 bow_upgrade_kit:{name:"Bow upgrade kit",emoji:"🧰",price:820,sell:160,rarity:"Rare",description:"Materials for improving the runic bow."},
 focus_charm:{name:"Focus charm",emoji:"✨",price:300,sell:65,rarity:"Uncommon",description:"Improves target challenges for a short time."},
 lucky_charm:{name:"Lucky charm",emoji:"🍀",price:650,sell:180,rarity:"Rare",description:"A small charm said to bring good luck."},
 moonstone:{name:"Moonstone",emoji:"🌙",price:0,sell:420,rarity:"Rare",description:"A softly glowing stone."},
 copper_ore:{name:"Copper ore",emoji:"🟠",price:0,sell:65,rarity:"Common",description:"Freshly mined ore."},
 silver_ore:{name:"Silver ore",emoji:"🥈",price:0,sell:155,rarity:"Uncommon",description:"A vein of silver."},
 river_fish:{name:"River fish",emoji:"🐟",price:0,sell:75,rarity:"Common",description:"A fresh catch."},
 golden_koi:{name:"Golden koi",emoji:"🐠",price:0,sell:360,rarity:"Epic",description:"An exceptional catch."},
 forest_herb:{name:"Glowing herb",emoji:"🌿",price:0,sell:90,rarity:"Uncommon",description:"Grows in quiet, secluded places."},
 iron_ingot:{name:"Iron ingot",emoji:"🔩",price:0,sell:125,rarity:"Uncommon",description:"A worked iron ingot."},
 sealed_letter:{name:"Sealed letter",emoji:"✉️",price:0,sell:210,rarity:"Rare",description:"A letter whose contents remain unknown."},
 starlight_relic:{name:"Starlight relic",emoji:"✨",price:0,sell:900,rarity:"Legendary",description:"A unique Bixie reward."},
 cracked_crown:{name:"Cracked crown",emoji:"👑",price:0,sell:1250,rarity:"Legendary",description:"An extraordinary find."},
 mystery_crate:{name:"Market crate",emoji:"📦",price:480,sell:120,rarity:"Special",description:"A crate with an unknown selection of contents."},
 river_trout:{name:"Rainbow trout",emoji:"🐟",price:0,sell:125,rarity:"Uncommon",description:"A quick fish from clear water."},
 silver_salmon:{name:"Silver salmon",emoji:"🐠",price:0,sell:210,rarity:"Rare",description:"A bright fish from cold currents."},
 crystal_carp:{name:"Crystal carp",emoji:"🐡",price:0,sell:275,rarity:"Epic",description:"Its scales look as though they are made of crystal."},
 moon_jelly:{name:"Moon jellyfish",emoji:"🪼",price:0,sell:390,rarity:"Epic",description:"It drifts beneath the moonlight."},
 star_whale:{name:"Star whale",emoji:"🐋",price:0,sell:780,rarity:"Legendary",description:"A majestic presence in the deep water."},
 rod_upgrade_kit:{name:"Rod upgrade kit",emoji:"🧰",price:850,sell:170,rarity:"Rare",description:"Materials for strengthening your fishing rod."},
 pickaxe_upgrade_kit:{name:"Pickaxe upgrade kit",emoji:"🔧",price:780,sell:150,rarity:"Rare",description:"Materials for strengthening your pickaxe."},
 bag_upgrade_kit:{name:"Bag upgrade kit",emoji:"🎒",price:650,sell:130,rarity:"Rare",description:"Materials for expanding your explorer's bag."},
 lucky_bait:{name:"Glowing bait",emoji:"✨",price:260,sell:55,rarity:"Uncommon",description:"Attracts uncommon fish for a short time."},
 glow_bait:{name:"Moonlit bait",emoji:"🌙",price:420,sell:90,rarity:"Rare",description:"Bait that lights up deep water."},
 supply_crate:{name:"Supply crate",emoji:"🎁",price:0,sell:90,rarity:"Special",description:"A crate that may appear during your activities."},
 sakura_hairpin:{name:"Sakura hairpin",emoji:"🌸",price:980,sell:240,rarity:"Rare",category:"cosmetics",description:"A floral accessory from a special edition."},
 starry_background:{name:"Starry background",emoji:"🌌",price:2400,sell:600,rarity:"Epic",category:"cosmetics",description:"A night-sky background for your collection."},
 festival_bento:{name:"Festival bento",emoji:"🍱",price:360,sell:90,rarity:"Uncommon",category:"consumables",description:"Increases Bolts rewards by 20% for 30 minutes."},
 lucky_tea:{name:"Fortune tea",emoji:"🍵",price:520,sell:130,rarity:"Rare",category:"consumables",description:"Temporarily improves the chance of finding blessed items."},
 expedition_pass:{name:"Expedition pass",emoji:"🎟️",price:760,sell:180,rarity:"Rare",category:"consumables",description:"Reduces active cooldowns by five minutes."},
 silk_thread:{name:"Silk thread",emoji:"🧵",price:110,sell:55,rarity:"Common",category:"materials",description:"Fine thread used to make accessories."},
 starlight_shard:{name:"Starlight shard",emoji:"🌠",price:0,sell:175,rarity:"Rare",category:"materials",description:"A glowing fragment that holds celestial energy."},
 moon_dust:{name:"Moon dust",emoji:"🌙",price:140,sell:70,rarity:"Uncommon",category:"materials",description:"Bright dust collected during night expeditions."},
 enchanted_wood:{name:"Enchanted wood",emoji:"🪵",price:130,sell:65,rarity:"Uncommon",category:"materials",description:"Light wood with a faint magical quality."},
 moon_lantern:{name:"Table lantern",emoji:"🏮",price:0,sell:620,rarity:"Epic",category:"collectibles",description:"A handmade lantern for your room."},
 fox_mask:{name:"Decorative mask",emoji:"🎭",price:0,sell:850,rarity:"Epic",category:"collectibles",description:"A decorative mask for your collection."},
 lunar_profile_frame:{name:"Minimalist profile frame",emoji:"🖼️",price:0,sell:1100,rarity:"Legendary",category:"cosmetics",description:"A special-edition profile frame."},
 small_sofa:{name:"Two-seater sofa",emoji:"🛋️",price:1250,sell:260,rarity:"Uncommon",category:"housing",description:"A comfortable sofa for welcoming visitors to your virtual home."},
 moon_lamp:{name:"Floor lamp",emoji:"🏮",price:840,sell:170,rarity:"Uncommon",category:"housing",description:"A soft lamp for a quiet corner of the room."},
 star_window:{name:"Panoramic window",emoji:"🪟",price:1850,sell:370,rarity:"Rare",category:"housing",description:"A decorative window overlooking a night sky."},
 lunar_rug:{name:"Geometric rug",emoji:"🧶",price:980,sell:190,rarity:"Uncommon",category:"housing",description:"A woven rug with small celestial patterns."},
 oak_bookshelf:{name:"Oak bookcase",emoji:"📚",price:1150,sell:230,rarity:"Uncommon",category:"housing",description:"A bookcase for a quiet reading corner."},
 tiny_tea_table:{name:"Tea table",emoji:"🍵",price:760,sell:150,rarity:"Common",category:"housing",description:"A small table for sharing a quiet afternoon."},
 glass_planter:{name:"Indoor planter",emoji:"🪴",price:1420,sell:280,rarity:"Rare",category:"housing",description:"A small indoor planter with bright leaves."},
 aurora_canvas:{name:"Aurora wall art",emoji:"🖼️",price:1600,sell:320,rarity:"Rare",category:"housing",description:"A wall piece in the colours of the aurora."},
 avatar_fox_ears:{name:"Simple headband",emoji:"🎀",price:1250,sell:250,rarity:"Uncommon",category:"avatar",description:"An accessory for your home avatar."},
 avatar_star_crown:{name:"Cap",emoji:"🧢",price:2400,sell:480,rarity:"Epic",category:"avatar",description:"A small crown for your personal avatar."},
 avatar_lunar_cape:{name:"Jacket",emoji:"🧥",price:1950,sell:390,rarity:"Rare",category:"avatar",description:"A virtual cape with silver highlights."},
 small_key:{name:"Small key",emoji:"🔑",price:0,sell:55,rarity:"Common",category:"materials",description:"A simple key for opening locked boxes."},
 security_key:{name:"Reinforced key",emoji:"🗝️",price:0,sell:145,rarity:"Uncommon",category:"materials",description:"A sturdy key for opening security cases."},
 locked_toolbox:{name:"Locked toolbox",emoji:"🧰",price:0,sell:180,rarity:"Special",category:"crates",description:"Requires a small key to open."},
 locked_case:{name:"Security case",emoji:"💼",price:0,sell:350,rarity:"Special",category:"crates",description:"Requires a reinforced key to open."}
};
function readLocal(file,fallback){try{return {...fallback,...JSON.parse(fs.readFileSync(file,"utf8"))};}catch{return structuredClone(fallback);}}
async function loadDocument(key,file,fallback){
 let value=null;
 if(isDatabaseReady()) value=await getStoredJson(key,null);
 if(value===null) value=readLocal(file,fallback);
 return {...structuredClone(fallback),...(value&&typeof value==="object"?value:{})};
}
function writeLocal(file,value){
 const tmp=file+".tmp";
 fs.writeFileSync(tmp,JSON.stringify(value,null,2));
 fs.renameSync(tmp,file);
}
let state=await loadDocument("economy-state.json",STATE_PATH,defaults);
let config=await loadDocument("economy-config.json",CONFIG_PATH,defaultConfig);
let items=await loadDocument("economy-items.json",ITEMS_PATH,defaultItems);
state.guilds ||= {};
state.globalUsers ||= {};
function mergeLegacyWallet(target, source) {
 target.coins=Math.max(Number(target.coins)||0,Number(source.coins)||0);
 target.inventory ||= {};
 for(const [id,stacks] of Object.entries(source.inventory||{})){
  target.inventory[id] ||= [];
  for(const stack of stacks||[]){
   const condition=stack.condition||"normal";
   const existing=target.inventory[id].find(x=>(x.condition||"normal")===condition);
   if(existing) existing.amount=Math.max(Number(existing.amount)||0,Number(stack.amount)||0);
   else target.inventory[id].push({...stack,condition,amount:Number(stack.amount)||0});
  }
 }
 target.cooldowns ||= {};
 for(const [key,value] of Object.entries(source.cooldowns||{}))target.cooldowns[key]=Math.max(Number(target.cooldowns[key])||0,Number(value)||0);
 target.dailyAt=Math.max(Number(target.dailyAt)||0,Number(source.dailyAt)||0);
 target.stats ||= {};
 for(const [key,value] of Object.entries(source.stats||{}))target.stats[key]=Math.max(Number(target.stats[key])||0,Number(value)||0);
}
// Reconcile legacy per-guild wallets on every startup. The merge uses max values,
 // never sums balances or inventory, so old snapshots cannot duplicate rewards.
let legacyWalletsChanged=false;
for(const data of Object.values(state.guilds||{})){
 for(const [uid,wallet] of Object.entries(data.users||{})){
  if(!state.globalUsers[uid]){
   state.globalUsers[uid]={coins:350,inventory:{},cooldowns:{},dailyAt:0,stats:{}};
   legacyWalletsChanged=true;
  }
  const before=JSON.stringify(state.globalUsers[uid]);
  mergeLegacyWallet(state.globalUsers[uid],wallet);
  if(JSON.stringify(state.globalUsers[uid])!==before)legacyWalletsChanged=true;
 }
}
state.globalMigrationVersion=1;
config.market={...defaultConfig.market,...(config.market||{})};
config.cooldowns={...defaultConfig.cooldowns,...(config.cooldowns||{})};for(const key of ["mine","fish","archery"])if(config.cooldowns[key]===600000)config.cooldowns[key]=300000;for(const key of ["mine","fish","archery"])if(config.cooldowns[key]===600000)config.cooldowns[key]=300000;
async function persistDocument(key,file,value){
 if(isDatabaseReady()){
  try { await setStoredJson(key,value); }
  catch(error) { console.error("[BIXIE][ECONOMY] PostgreSQL no respondió; se conserva la copia local:",error.message); }
 }
 writeLocal(file,value);
}
async function save(){await persistDocument("economy-state.json",STATE_PATH,state);}
if(legacyWalletsChanged||!state.globalMigrationSavedAt){state.globalMigrationSavedAt=Date.now();await save();}
let economyCatalogueChanged=false;
for(const [id,definition] of Object.entries(defaultItems)){if(!items[id]){items[id]={...definition};economyCatalogueChanged=true;}}
if(economyCatalogueChanged)await persistDocument("economy-items.json",ITEMS_PATH,items);
const legacyItemLabels={moon_lantern:["Farol de luna","Lámpara de mesa"],fox_mask:["Máscara kitsune","Máscara decorativa"],lunar_profile_frame:["Marco de noche lunar","Marco minimalista"],small_sofa:["Sofá de nube","Sofá de dos plazas"],moon_lamp:["Lámpara lunar","Lámpara de pie"],star_window:["Ventana estelar","Ventana panorámica"],lunar_rug:["Alfombra de constelaciones","Alfombra geométrica"],glass_planter:["Jardín de cristal","Maceta de interior"],aurora_canvas:["Cuadro de aurora","Cuadro decorativo"],avatar_fox_ears:["Orejas de zorro","Diadema sencilla"],avatar_star_crown:["Corona de estrellas","Gorra"],avatar_lunar_cape:["Capa de luna","Chaqueta"]};
let itemLabelsChanged=false;
for(const [id,names] of Object.entries(legacyItemLabels)){if(items[id]?.name===names[0]){items[id].name=names[1];itemLabelsChanged=true;}}
if(itemLabelsChanged)await persistDocument("economy-items.json",ITEMS_PATH,items);
const DEFAULT_NUMERIC_ITEM_IDS=Object.fromEntries(Object.keys(defaultItems).map((id,index)=>[id,1001+index]));
let numericItemIdsChanged=false;
const usedNumericItemIds=new Set();
for(const id of Object.keys(defaultItems)){
 const numericId=DEFAULT_NUMERIC_ITEM_IDS[id];
 if(Number(items[id].numericId)!==numericId){items[id].numericId=numericId;numericItemIdsChanged=true;}
 usedNumericItemIds.add(numericId);
}
let nextCustomNumericId=1001+Object.keys(defaultItems).length;
for(const [id,item] of Object.entries(items)){
 if(Object.prototype.hasOwnProperty.call(DEFAULT_NUMERIC_ITEM_IDS,id))continue;
 let numericId=Number(item.numericId);
 if(!Number.isSafeInteger(numericId)||numericId<1||usedNumericItemIds.has(numericId)){
  while(usedNumericItemIds.has(nextCustomNumericId))nextCustomNumericId++;
  numericId=nextCustomNumericId++;item.numericId=numericId;numericItemIdsChanged=true;
 }
 usedNumericItemIds.add(numericId);
}
if(numericItemIdsChanged)await persistDocument("economy-items.json",ITEMS_PATH,items);
async function saveConfig(){await persistDocument("economy-config.json",CONFIG_PATH,config);}

export async function initializeEconomyStorage() {
 if (!isDatabaseReady()) return false;

 const [storedState, storedConfig, storedItems] = await Promise.all([
  getStoredJson("economy-state.json", null),
  getStoredJson("economy-config.json", null),
  getStoredJson("economy-items.json", null)
 ]);

 let stateChanged = false;
 let configChanged = false;
 let itemsChanged = false;

 if (storedState && typeof storedState === "object" && !Array.isArray(storedState)) {
  state = { ...structuredClone(defaults), ...storedState };
 } else {
  state = structuredClone(defaults);
  stateChanged = true;
 }
 if (storedConfig && typeof storedConfig === "object" && !Array.isArray(storedConfig)) {
  config = { ...structuredClone(defaultConfig), ...storedConfig };
 } else {
  config = structuredClone(defaultConfig);
  configChanged = true;
 }
 if (storedItems && typeof storedItems === "object" && !Array.isArray(storedItems)) {
  items = { ...structuredClone(defaultItems), ...storedItems };
 } else {
  items = structuredClone(defaultItems);
  itemsChanged = true;
 }

 state.guilds ||= {};
 state.globalUsers ||= {};
 for (const guildData of Object.values(state.guilds)) {
  for (const [userId, wallet] of Object.entries(guildData.users || {})) {
   if (!state.globalUsers[userId]) {
    state.globalUsers[userId] = { coins: 350, inventory: {}, cooldowns: {}, dailyAt: 0, stats: {} };
    stateChanged = true;
   }
   const before = JSON.stringify(state.globalUsers[userId]);
   mergeLegacyWallet(state.globalUsers[userId], wallet);
   if (JSON.stringify(state.globalUsers[userId]) !== before) stateChanged = true;
  }
 }
 if (state.globalMigrationVersion !== 1) {
  state.globalMigrationVersion = 1;
  stateChanged = true;
 }
 if (!state.globalMigrationSavedAt) {
  state.globalMigrationSavedAt = Date.now();
  stateChanged = true;
 }

 const previousMarket = JSON.stringify(config.market || {});
 config.market = { ...defaultConfig.market, ...(config.market || {}) };
 if (JSON.stringify(config.market) !== previousMarket) configChanged = true;
 const previousCooldowns = JSON.stringify(config.cooldowns || {});
 config.cooldowns = { ...defaultConfig.cooldowns, ...(config.cooldowns || {}) };
 for (const key of ["mine", "fish", "archery"]) {
  if (config.cooldowns[key] === 600000) {
   config.cooldowns[key] = 300000;
   configChanged = true;
  }
 }
 if (JSON.stringify(config.cooldowns) !== previousCooldowns) configChanged = true;

 for (const [id, definition] of Object.entries(defaultItems)) {
  if (!items[id]) {
   items[id] = { ...definition };
   itemsChanged = true;
  }
 }
 for (const [id, names] of Object.entries(legacyItemLabels)) {
  if (items[id]?.name === names[0]) {
   items[id].name = names[1];
   itemsChanged = true;
  }
 }
 const usedIds = new Set();
 let nextId = 1001 + Object.keys(defaultItems).length;
 for (const id of Object.keys(defaultItems)) {
  const numericId = DEFAULT_NUMERIC_ITEM_IDS[id];
  if (Number(items[id]?.numericId) !== numericId) {
   items[id].numericId = numericId;
   itemsChanged = true;
  }
  usedIds.add(numericId);
 }
 for (const [id, item] of Object.entries(items)) {
  if (Object.prototype.hasOwnProperty.call(DEFAULT_NUMERIC_ITEM_IDS, id)) continue;
  let numericId = Number(item.numericId);
  if (!Number.isSafeInteger(numericId) || numericId < 1 || usedIds.has(numericId)) {
   while (usedIds.has(nextId)) nextId++;
   numericId = nextId++;
   item.numericId = numericId;
   itemsChanged = true;
  }
  usedIds.add(numericId);
 }

 if (stateChanged) await save();
 if (configChanged) await saveConfig();
 if (itemsChanged) await persistDocument("economy-items.json", ITEMS_PATH, items);
 console.info("[BIXIE][ECONOMY] Documentos principales cargados desde Discord:", {
  users: Object.keys(state.globalUsers).length,
  guilds: Object.keys(state.guilds).length,
  items: Object.keys(items).length
 });
 return true;
}

function guild(g){state.guilds[g]||={users:{},marketChannelId:null,market:null,lastMarketCheck:0};return state.guilds[g];}
function user(g,u){state.globalUsers ||= {};state.globalUsers[u]||={coins:350,inventory:{},cooldowns:{},dailyAt:0,stats:{jobs:0,mined:0,fished:0,gathered:0,crimes:0,sold:0,dailyClaims:0}};const x=state.globalUsers[u];x.userId=String(u);x.jobReapplyAt=Number(x.jobReapplyAt)||0;x.discordIdentity||=null;x.coins=Number.isFinite(Number(x.coins))?Number(x.coins):350;x.inventory||={};x.cooldowns||={};x.dailyAt=Number(x.dailyAt)||0;x.stats||={};x.stats.jobs??=0;x.stats.mined??=0;x.stats.fished??=0;x.stats.gathered??=0;x.stats.archery??=0;x.stats.crimes??=0;x.stats.sold??=0;x.stats.dailyClaims??=0;x.job??=null;if(x.job?.id){const legacyJobIds={observatory:"electrician",anomaly_mapper:"construction_worker",relic_restorer:"mechanic",storm_listener:"security_guard"};if(legacyJobIds[x.job.id])x.job.id=legacyJobIds[x.job.id];}x.jobExpired??=false;x.upgrades||={};x.upgrades.rodLevel??=0;x.upgrades.bowLevel??=0;x.boosts||={};x.bank=Math.max(0,Math.min(BANK_LIMIT,Number(x.bank)||0));x.bankHistory=Array.isArray(x.bankHistory)?x.bankHistory:[];x.missions||={};x.collections||={claimed:[]};x.collections.claimed||=[];x.stats.crafted??=0;x.stats.missionClaims??=0;refreshMissionPeriods(x);return x;}
const fmt=n=>Number(n).toLocaleString("es-CO");

const BANK_LIMIT=1000000000;
const CRAFTING_RECIPES={
 moon_lantern:{output:"moon_lantern",materials:{copper_ore:2,iron_ingot:1,crystal_shard:1},cost:350},
 fox_mask:{output:"fox_mask",materials:{silk_thread:2,blue_flower:1,moonstone:1},cost:700},
 lunar_profile_frame:{output:"lunar_profile_frame",materials:{starlight_shard:3,ancient_gem:1,silver_ore:2},cost:1600},
 small_key:{output:"small_key",materials:{iron_ingot:1,copper_ore:2},cost:100},
 security_key:{output:"security_key",materials:{iron_ingot:3,silver_ore:1},cost:250}
};
const ITEM_CATEGORY_LABELS={all:"All",tools:"Tools",consumables:"Consumables",cosmetics:"Cosmetics",materials:"Materials",collectibles:"Collectables",crates:"Crates"};
const RETIRED_HOUSING_ITEM_IDS = new Set([
  "small_sofa","moon_lamp","star_window","lunar_rug","oak_bookshelf","tiny_tea_table",
  "glass_planter","aurora_canvas","avatar_fox_ears","avatar_star_crown","avatar_lunar_cape"
]);
const ITEM_CATEGORY_MAP={
 tools:["rusty_pickaxe","willow_rod","canvas_bag","astral_bow","rod_upgrade_kit","pickaxe_upgrade_kit","bag_upgrade_kit","bow_upgrade_kit"],
 consumables:["lucky_bait","glow_bait","focus_charm","festival_bento","lucky_tea","expedition_pass"],
 cosmetics:["sakura_hairpin","starry_background","lunar_profile_frame"],
 materials:["copper_ore","silver_ore","gold_ore","crystal_shard","iron_ingot","forest_herb","silk_thread","starlight_shard","moon_dust","enchanted_wood","rune_fragment","small_key","security_key"],
 collectibles:["lucky_charm","ancient_gem","target_medal","moonstone","river_fish","river_trout","golden_koi","silver_salmon","crystal_carp","moon_jelly","star_whale","sealed_letter","starlight_relic","cracked_crown","blue_flower","honey_bread","parcel","moon_lantern","fox_mask"],
 crates:["mystery_crate","supply_crate","locked_toolbox","locked_case"]
};
function normalizeItemQuery(value){
 return String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
}
const ITEM_SEARCH_ALIASES={
 rusty_pickaxe:["pico","picota","pickaxe","pikaxe","pick axe","pico gastado","pico de minar","mining pickaxe"],
 willow_rod:["cana","caña","caña de pescar","rod","fishing rod","vara de pescar"],
 canvas_bag:["bolsa","mochila","bag","explorer bag"],
 astral_bow:["arco","bow","arco runico"],
 mystery_crate:["caja","caja del bazar","caja misteriosa","crate"],
 supply_crate:["caja de suministros","supply crate"],
 festival_bento:["bento","comida","bento del festival"],
 lucky_tea:["te","té","te de la fortuna"],
 expedition_pass:["pase","pase de expedicion"],
 small_key:["llave","llave pequeña","small key"],
 security_key:["llave reforzada","llave de seguridad","security key"],
 locked_toolbox:["caja cerrada","caja de herramientas cerrada","toolbox"],
 locked_case:["maletin","maletín","maletin de seguridad","maletín de seguridad"]
};
function resolveEconomyItemId(query){
 const raw=String(query??"").trim();
 if(!raw)return null;
 if(Object.prototype.hasOwnProperty.call(items,raw))return raw;
 if(/^\d+$/.test(raw)){const numericId=Number(raw);return Object.keys(items).find(id=>Number(items[id]?.numericId)===numericId)||null;}
 const normalized=normalizeItemQuery(raw);if(!normalized)return null;
 for(const [id,item] of Object.entries(items)){
  if(normalizeItemQuery(id)===normalized||normalizeItemQuery(item.name)===normalized)return id;
  if((ITEM_SEARCH_ALIASES[id]||[]).some(alias=>normalizeItemQuery(alias)===normalized))return id;
 }
 const partial=Object.keys(items).filter(id=>[id,items[id].name,...(ITEM_SEARCH_ALIASES[id]||[])].map(normalizeItemQuery).some(candidate=>candidate.length>=4&&(candidate.startsWith(normalized)||normalized.startsWith(candidate))));
 return partial.length===1?partial[0]:null;
}
function itemDisplayId(id){return String(items[id]?.numericId??id);}
function economyItemCategory(id){
 const item=items[id];
 if(item?.category&&ITEM_CATEGORY_LABELS[item.category])return item.category;
 for(const [category,ids] of Object.entries(ITEM_CATEGORY_MAP))if(ids.includes(id))return category;
 return item?.price>0?"tools":"materials";
}
function economyLocalDate(){
 const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Bogota",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
 const v=Object.fromEntries(parts.map(x=>[x.type,x.value]));
 return v.year+"-"+v.month+"-"+v.day;
}
function economyLocalWeek(){
 const [y,m,d]=economyLocalDate().split("-").map(Number);
 const date=new Date(Date.UTC(y,m-1,d));
 date.setUTCDate(date.getUTCDate()-((date.getUTCDay()+6)%7));
 return date.toISOString().slice(0,10);
}
function createMissionSet(period,weekly=false){
 const tasks=weekly?[
  {id:"activity",label:"Completa 10 actividades",target:10,progress:0},
  {id:"craft",label:"Fabrica 2 objetos",target:2,progress:0},
  {id:"sell",label:"Vende 4 objetos",target:4,progress:0},
  {id:"work",label:"Complete 3 work shifts",target:3,progress:0}
 ]:[
  {id:"activity",label:"Completa 2 actividades",target:2,progress:0},
  {id:"sell",label:"Vende 1 objeto",target:1,progress:0},
  {id:"work",label:"Complete 1 work shift",target:1,progress:0}
 ];
 return {period,claimed:false,tasks};
}
function refreshMissionPeriods(u){
 u.missions||={};
 const day=economyLocalDate(),week=economyLocalWeek();
 if(u.missions.daily?.period!==day)u.missions.daily=createMissionSet(day,false);
 if(u.missions.weekly?.period!==week)u.missions.weekly=createMissionSet(week,true);
}
function recordMissionProgress(u,type,amount=1){
 refreshMissionPeriods(u);
 for(const period of [u.missions.daily,u.missions.weekly]){
  const task=period.tasks.find(x=>x.id===type);
  if(task)task.progress=Math.min(task.target,(Number(task.progress)||0)+amount);
 }
}
function missionSetText(label,period){
 const rows=period.tasks.map(t=>(t.progress>=t.target?"✅":"▫️")+" "+t.label+" — **"+Math.min(t.progress,t.target)+"/"+t.target+"**").join("\n");
 const complete=period.tasks.every(t=>t.progress>=t.target);
 return "**"+label+"**\n"+rows+"\nRecompensa: **"+fmt(label==="Daily"?420:2200)+" Bolts**"+(complete&&!period.claimed?" · Ready to claim":"");
}
function claimMissionReward(u,kind){
 refreshMissionPeriods(u);
 if(!["daily","weekly"].includes(kind))return "Select a daily or weekly mission.";
 const period=u.missions[kind];
 if(period.claimed)return "You have already claimed this period’s reward.";
 if(!period.tasks.every(t=>t.progress>=t.target))return "You have not completed all the objectives yet.";
 period.claimed=true;
 const amount=kind==="daily"?420:2200,id=kind==="daily"?"moon_dust":"starlight_shard";
 u.coins+=amount;add(u,id);u.stats.missionClaims=(Number(u.stats.missionClaims)||0)+1;
 return "🎉 "+(kind==="daily"?"Daily":"Weekly")+" reward claimed: **"+fmt(amount)+" Bolts** and "+items[id].emoji+" **"+items[id].name+"**.";
}
function blackMarketPrice(id){
 const fixed={mystery_crate:850,moonstone:720,lucky_charm:900,starlight_relic:2500,cracked_crown:3600,moon_lantern:1650,fox_mask:2100,lunar_profile_frame:3200,starry_background:2900,sakura_hairpin:1350};
 return fixed[id]??Math.max(300,Math.round((Number(items[id]?.sell)||250)*1.65));
}
function economyRewardMultiplier(u){return Number(u?.boosts?.rewardUntil||0)>Date.now()?1.2:1;}
function useEconomyItem(u,id){
 id=resolveEconomyItemId(id)||id;
 const lockedContainers={
  locked_toolbox:{key:"small_key",pool:["iron_ingot","copper_ore","silver_ore","rod_upgrade_kit","pickaxe_upgrade_kit","bag_upgrade_kit"]},
  locked_case:{key:"security_key",pool:["silver_ore","gold_ore","ancient_gem","bow_upgrade_kit","lunar_profile_frame","starry_background"]}
 };
 if(lockedContainers[id]){
  const container=lockedContainers[id];
  if(normalCount(u,id)<1)return "You do not have that container in your inventory.";
  if(normalCount(u,container.key)<1)return "You need **"+items[container.key].name+"** to open "+items[id].name+". You can craft the key with b;craft recipes.";
  take(u,id,"normal");take(u,container.key,"normal");
  const found=container.pool[Math.floor(Math.random()*container.pool.length)];
  return "You opened "+items[id].emoji+" **"+items[id].name+"** using "+items[container.key].emoji+" **"+items[container.key].name+"** and found "+reward(u,found)+".";
 }
 if(["mystery_crate","supply_crate"].includes(id)){
  if(!take(u,id,"normal"))return "You do not have that crate in your inventory.";
  const pool=["lucky_charm","moonstone","silver_ore","golden_koi","forest_herb","iron_ingot","sealed_letter","starlight_relic","cracked_crown"];
  const found=Math.random()<.04?(Math.random()<.5?"small_key":"security_key"):pool[Math.floor(Math.random()*pool.length)];
  return "🎁 You opened "+items[id].emoji+" **"+items[id].name+"** and found "+reward(u,found)+".";
 }
 if(!["festival_bento","lucky_tea","expedition_pass"].includes(id)||!take(u,id,"normal"))return "That usable item is not available in your inventory.";
 u.boosts||={};
 if(id==="festival_bento"){u.boosts.rewardUntil=Math.max(Date.now(),Number(u.boosts.rewardUntil)||0)+30*60*1000;return "🍱 Bento activated: +20% Bolts for 30 minutes.";}
 if(id==="lucky_tea"){u.boosts.luckUntil=Math.max(Date.now(),Number(u.boosts.luckUntil)||0)+30*60*1000;return "🍵 Lucky tea activated: an improved chance of finding blessed items for 30 minutes.";}
 for(const key of ["work","mine","fish","gather","archery","crime"])if(u.cooldowns[key])u.cooldowns[key]=Math.max(0,Number(u.cooldowns[key])-5*60*1000);
 return "🎟️ Expedition pass used: active cooldowns have been reduced by five minutes.";
}
function collectionReport(u){
 const sets=[
  {id:"minerals",name:"Mining collection",items:["copper_ore","silver_ore","gold_ore","ancient_gem"],reward:650},
  {id:"waters",name:"Water dwellers",items:["river_fish","river_trout","silver_salmon","golden_koi"],reward:700},
  {id:"forest",name:"Enchanted garden",items:["forest_herb","blue_flower","moonstone"],reward:550}
 ];
 u.collections||={claimed:[]};u.collections.claimed||=[];
 const lines=[];let gained=0;
 for(const set of sets){
  const owned=set.items.filter(id=>count(u,id)>0).length,complete=owned===set.items.length;
  lines.push((complete?"🌟":"▫️")+" **"+set.name+"** — "+owned+"/"+set.items.length);
  if(complete&&!u.collections.claimed.includes(set.id)){u.collections.claimed.push(set.id);u.coins+=set.reward;gained+=set.reward;}
 }
 if(gained)lines.push("\n🏆 New collections: bonus of **"+fmt(gained)+" Bolts**.");
 lines.push("\nEach collection is rewarded only once, and you keep your items.");
 return lines.join("\n");
}

const conditionName=c=>c==="blessed"?" ✨ Blessed":c==="cursed"?" ☠️ Cursed":"";
const price=(n,c)=>Math.round(n*(c==="blessed"?1.35:c==="cursed"?0.65:1));
function count(u,id){return (u.inventory[id]||[]).reduce((a,s)=>a+s.amount,0);}
function merchantComment(id,condition){if(condition==="blessed")return "“What a lovely item! It has a special shine. I’ll keep it.”";const lines={river_fish:"“Fresh catch! Just what I needed for the stall.”",golden_koi:"“A golden koi! You do not see these every day.”",copper_ore:"“Good ore. I can work with this.”",silver_ore:"“The silver is fairly clean. Deal.”",forest_herb:"“These herbs are hard to find. I’m interested.”",iron_ingot:"“A well-made ingot. I’ll take it.”",sealed_letter:"“I won’t ask questions about this letter… deal.”",honey_bread:"“Smells lovely. I’ll take one.”",blue_flower:"“What a lovely colour. Straight to the display.”",parcel:"“The parcel arrived intact. Good work.”"};return lines[id]||"“Not bad. I think we can agree on a price.”";}
function add(u,id,c="normal"){u.inventory[id]||=[];const s=u.inventory[id].find(x=>x.condition===c);if(s)s.amount++;else u.inventory[id].push({amount:1,condition:c});}
function take(u,id,c){const a=u.inventory[id]||[],s=a.find(x=>x.condition===c&&x.amount>0);if(!s)return false;s.amount--;u.inventory[id]=a.filter(x=>x.amount>0);if(!u.inventory[id].length)delete u.inventory[id];return true;}
function stacks(u){return Object.entries(u.inventory).flatMap(([id,a])=>a.map(s=>({id,...s})).filter(s=>s.amount>0));}
function rollCondition(u){const lucky=Number(u?.boosts?.luckUntil||0)>Date.now();const r=Math.random();return r<(lucky ? 0.22 : 0.08)?"blessed":r<0.16?"cursed":"normal";}
let economyVisualAssets = { shop: null, work: null };

export async function initializeEconomyVisualAssets(client) {
 const [shop, work] = await Promise.all([
  resolveBixieImageAsset(client, "shopBanner").catch(error => {
   console.warn("[BIXIE][ECONOMY] No se pudo cargar el banner de la tienda:", error.message);
   return null;
  }),
  resolveBixieImageAsset(client, "workBanner").catch(error => {
   console.warn("[BIXIE][ECONOMY] No se pudo cargar el banner de trabajos:", error.message);
   return null;
  })
 ]);
 economyVisualAssets = { shop, work };
 return { shop: Boolean(shop), work: Boolean(work) };
}

function embed(title,description,extra={}){
 const brandHex = BIXIE_COLORS.brand.toString(16).padStart(6, "0").toUpperCase();
 const result = buildEmbedFromTemplate({
  title,
  description,
  color: brandHex,
  footer:"Bixie · Economy",
  timestamp:new Date().toISOString(),
  ...extra
 },resolveBixieEmojiText);
 const data = result.toJSON();
 const resolvedTitle = resolveBixieEmojiText(String(data.title || ""));
 if (resolvedTitle) {
  const startsWithEmoji = /^(?:<a?:[a-z0-9_]{2,32}:\d{17,20}>|\p{Extended_Pictographic})/u.test(resolvedTitle);
  result.setTitle(startsWithEmoji ? resolvedTitle : getBixieSystemEmoji("economy", "🪙") + " " + resolvedTitle);
 }
 result.setFooter(buildBixieFooterPayload(String(data.footer?.text || "Bixie · Economy"), "economy"));
 return result;
}

function workEmbed(title, description, extra = {}) {
 const result = embed(title, description, extra);
 if (economyVisualAssets.work) result.setImage(economyVisualAssets.work);
 return result;
}
function row(uid,action,opts){return new ActionRowBuilder().addComponents(opts.map(([v,label])=>new ButtonBuilder().setCustomId("econ:"+uid+":"+action+":"+v).setLabel(label).setStyle(ButtonStyle.Primary)));}
function inventoryText(u){const a=stacks(u);return a.length?a.map(s=>items[s.id].emoji+" **"+items[s.id].name+"** ×"+s.amount+conditionName(s.condition)+" · "+fmt(price(items[s.id].sell,s.condition))+" Bolts\nID: `"+itemDisplayId(s.id)+"`").join("\n").slice(0,3900):"Your inventory is empty.";}

function shopEmbedFor(category="all"){
 const selected=Object.prototype.hasOwnProperty.call(ITEM_CATEGORY_LABELS,category)?category:"all";
 const listed=Object.entries(items).filter(([id,item])=>!RETIRED_HOUSING_ITEM_IDS.has(id)&&Number(item.price)>0&&(selected==="all"||economyItemCategory(id)===selected));
 const categoryIcons={
  all:["shop","🛍️"],tools:["tools","🧰"],consumables:["consumables","🧪"],
  cosmetics:["cosmetics","🎀"],materials:["materials","🧵"],collectibles:["collectibles","🏆"],
  crates:["crates","🎁"]
 };
 const [emojiKey,fallback]=categoryIcons[selected]||["shop","🛍️"];
 const categoryEmoji=selected==="all"?getBixieSystemEmoji("shop","🛍️"):getBixieSystemEmoji(emojiKey,fallback);
 const lines=listed.map(([id,item])=>item.emoji+" **"+item.name+"** — **"+fmt(item.price)+" Bolts** · "+item.rarity+"\nID: `"+itemDisplayId(id)+"` · "+String(item.description||"").slice(0,180));
 const intro=selected==="all"
  ?"Welcome to Bixie’s shop! Browse adventure items, tools and cosmetics. Choose a category from the menu, then select what you would like to buy."
  :"Browse "+ITEM_CATEGORY_LABELS[selected].toLowerCase()+" and their prices, then choose an item from the menu below.";
 let description=intro+"\n\n**Items available:** "+listed.length+"\n\n"+(lines.join("\n\n")||"There are no items in this category at the moment. Try another section.");
 if(listed.length>25)description+="\n\nThis list is long; the menu shows up to 25 items in this category.";
 const shopEmbed = embed(categoryEmoji+" Bixie’s shop · "+ITEM_CATEGORY_LABELS[selected],description.slice(0,3900),{footer:"Bixie · Spend your Bolts and enjoy your collection"});
 if (economyVisualAssets.shop) shopEmbed.setImage(economyVisualAssets.shop);
 return {embed:shopEmbed,listed,category:selected};
}
function economyCloseRow(userId){
 return new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId("econ:"+userId+":close:x").setLabel("Salir").setStyle(ButtonStyle.Secondary));
}
function shopComponentsFor(userId,category="all"){
 const listing=shopEmbedFor(category);
 const categories=Object.entries(ITEM_CATEGORY_LABELS).map(([value,label])=>({label,value,default:value===listing.category}));
 const rows=[new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId("econ:"+userId+":shopcategory:select").setPlaceholder("Select a category").addOptions(categories))];
 const options=listing.listed.slice(0,25).map(([id,item])=>({label:String(item.name).slice(0,100),value:id,description:("ID: "+itemDisplayId(id)+" · "+fmt(item.price)+" Bolts · "+item.rarity).slice(0,100)}));
 if(options.length)rows.push(new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId("econ:"+userId+":buy:select").setPlaceholder("Select an item to buy").addOptions(options)));
 rows.push(economyCloseRow(userId));
 return rows;
}
function sellComponentsFor(userId,u,filterId=null){
 const available=stacks(u).filter(stack=>items[stack.id]?.sell>0&&(!filterId||stack.id===filterId));
 const options=available.slice(0,25).map(stack=>({label:(items[stack.id].name+" ×"+stack.amount).slice(0,100),value:stack.id+":"+stack.condition,description:("ID: "+itemDisplayId(stack.id)+" · "+conditionName(stack.condition)+" · "+fmt(price(items[stack.id].sell,stack.condition))+" Bolts").slice(0,100)}));
 const rows=options.length?[new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId("econ:"+userId+":sell:select").setPlaceholder("Select the item you want to sell").addOptions(options))]:[];
 rows.push(economyCloseRow(userId));return rows;
}
const JOB_CATEGORIES={
 home:{label:"Home and outdoors",description:"Jobs in gardens, homes and maintenance.",emoji:"🌿",jobs:["maid","gardener","plumber"]},
 crafts:{label:"Trades and crafts",description:"Workshop roles, practical repairs and skilled work.",emoji:"🛠️",jobs:["blacksmith","tailor","electrician","mechanic"]},
 service:{label:"Service and culture",description:"Work in cafés, libraries and community services.",emoji:"☕",jobs:["baker","barista","librarian","nurse_assistant"]},
 logistics:{label:"Trade and delivery",description:"Delivery routes, flower orders and local errands.",emoji:"📦",jobs:["courier","florist"]},
 public:{label:"Public services",description:"Team-based work, public projects and safety duties.",emoji:"🚒",jobs:["firefighter","security_guard","construction_worker"]}
 };
const JOB_CATALOG={
 maid:{name:"Mansion maid",emoji:"🧹",category:"home",description:"Keep rooms in order, look after the house and finish the daily cleaning list.",pay:140,risk:"Calm"},
 gardener:{name:"Gardener",emoji:"🌱",category:"home",description:"Care for plants, maintain garden paths and collect seasonal produce.",pay:150,risk:"Calm"},
 plumber:{name:"Plumber",emoji:"🔧",category:"home",description:"Repair taps, pipes and household fittings.",pay:205,risk:"Busy"},
 blacksmith:{name:"Blacksmith",emoji:"🔨",category:"crafts",description:"Make and repair tools, fittings and custom metalwork.",pay:215,risk:"Busy"},
 tailor:{name:"Tailor",emoji:"🧵",category:"crafts",description:"Mend garments, prepare orders and make clothing to measure.",pay:185,risk:"Calm"},
 electrician:{name:"Electrician",emoji:"⚡",category:"crafts",description:"Inspect wiring, repair lights and keep equipment working.",pay:255,risk:"Busy"},
 mechanic:{name:"Motor mechanic",emoji:"🚗",category:"crafts",description:"Inspect engines, repair vehicles and carry out routine maintenance.",pay:235,risk:"Busy"},
 baker:{name:"Baker",emoji:"🥐",category:"service",description:"Prepare baked goods, manage the oven and serve daily orders.",pay:165,risk:"Busy"},
 barista:{name:"Barista",emoji:"☕",category:"service",description:"Prepare drinks and manage the café during busy periods.",pay:170,risk:"Busy"},
 librarian:{name:"Librarian",emoji:"📚",category:"service",description:"Sort books, help visitors find titles and keep the shelves in order.",pay:155,risk:"Calm"},
 nurse_assistant:{name:"Nursing assistant",emoji:"🩺",category:"service",description:"Support the care team and keep supplies organised.",pay:245,risk:"Busy"},
 courier:{name:"Courier",emoji:"📮",category:"logistics",description:"Deliver parcels and follow assigned routes.",pay:195,risk:"Busy"},
 florist:{name:"Florist",emoji:"💐",category:"logistics",description:"Prepare flower arrangements and fulfil customer orders.",pay:175,risk:"Calm"},
 firefighter:{name:"Fire drill assistant",emoji:"🚒",category:"public",description:"Take part in team drills and follow safety procedures.",pay:310,risk:"Busy"},
 security_guard:{name:"Security guard",emoji:"🛡️",category:"public",description:"Monitor entrances, check incidents and support site safety.",pay:205,risk:"Calm"},
 construction_worker:{name:"Construction assistant",emoji:"👷",category:"public",description:"Help assemble projects and follow construction plans.",pay:265,risk:"Busy"},
 // Legacy IDs remain available so saved jobs continue to work.
 observatory:{name:"Observatory assistant",emoji:"🔭",category:"crafts",description:"Track constellations and maintain observation charts.",pay:185,risk:"Calm"},
 anomaly_mapper:{name:"Anomaly mapper",emoji:"🧭",category:"public",description:"Map unusual routes, record anomalies and verify field reports.",pay:285,risk:"Busy"},
 relic_restorer:{name:"Relic restorer",emoji:"🪑",category:"crafts",description:"Restore old objects and catalogue the details found inside them.",pay:225,risk:"Busy"},
 storm_listener:{name:"Storm monitor",emoji:"📞",category:"public",description:"Review weather reports and record changes in local conditions.",pay:315,risk:"Busy"}
 };
const JOB_CATEGORY_ALIASES={hogar:"home",naturaleza:"home",oficios:"crafts",artesania:"crafts","artesanía":"crafts",servicios:"service",cultura:"service",comercio:"logistics",entregas:"logistics",logistica:"logistics","logística":"logistics",exploracion:"public","exploración":"public",astral:"public"};
function normalizeJobCategory(value){const key=String(value||"").trim().toLowerCase();return JOB_CATEGORY_ALIASES[key]||key;}
function workCategoryMenu(userId,category=null){
 const selected=normalizeJobCategory(category),categories=Object.entries(JOB_CATEGORIES);
 if(!JOB_CATEGORIES[selected]){
  const description=categories.map(([id,x])=>x.emoji+" **"+x.label+"** — "+x.description+" ("+x.jobs.length+" positions)").join("\n");
  return {embeds:[workEmbed("🧰 Bolsa de empleo · Categorías","Elige una categoría para consultar sus puestos.\n\n"+description+"\n\nCada categoría muestra únicamente los trabajos que pertenecen a ella.")],
   components:[new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId("econ:"+userId+":workcategory:select").setPlaceholder("Select a job category").addOptions(categories.map(([id,x])=>({label:x.label,value:id,description:x.description.slice(0,100)})))),economyCloseRow(userId)]};
 }
 const group=JOB_CATEGORIES[selected];
 const jobOptions=group.jobs.map(id=>{const job=JOB_CATALOG[id];return {label:(job.emoji+" "+job.name).slice(0,100),value:id,description:(job.description+" · "+fmt(job.pay)+" Bolts · ambiente "+job.risk).slice(0,100)};});
 const list=group.jobs.map(id=>{const job=JOB_CATALOG[id];return job.emoji+" **"+job.name+"** — "+job.description+"\nPago por turno: **"+fmt(job.pay)+" Bolts** · Ambiente: **"+job.risk+"**";}).join("\n\n");
 return {embeds:[workEmbed(group.emoji+" "+group.label,list+"\n\nSelecciona un puesto para probarlo. Solo puedes mantener un empleo activo.")],
  components:[
   new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId("econ:"+userId+":workapply:select").setPlaceholder("Select a position to apply for").addOptions(jobOptions)),
   new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId("econ:"+userId+":workcategory:select").setPlaceholder("Change category").addOptions(categories.map(([id,x])=>({label:x.label,value:id,default:id===selected})))),
   economyCloseRow(userId)
  ]};
}
function applyForJob(u,id){
 const job=JOB_CATALOG[id];
 if(!job)return {ok:false,title:"Position unavailable",message:"Choose a job from one of the employment categories."};
 const now=Date.now();
 if(u.job&&now-Number(u.job.lastShiftAt||u.job.hiredAt||now)>=72*60*60*1000){u.job=null;u.jobExpired=true;}
 if(u.job)return {ok:false,title:"You already have a job",message:"You currently work as **"+(JOB_CATALOG[u.job.id]?.name||u.job.id)+"**. Resign before applying for another one."};
 if(now<(Number(u.jobReapplyAt)||0))return {ok:false,title:"Waiting period",message:"You can apply for another job <t:"+Math.ceil(u.jobReapplyAt/1000)+":R>."};
 u.job={id,hiredAt:now,lastShiftAt:now,shifts:0,combo:0,tipsEarned:0};u.jobExpired=false;
 return {ok:true,title:"You got the job!",message:"You are now working as "+job.emoji+" **"+job.name+"**. It may not be your dream job, but you will earn **"+fmt(job.pay)+" Bolts** per shift.\nShift conditions: **"+job.risk+"**. You will face three quick situations from behind the counter; one may earn you an extra tip.\nUse b;work shift or /work shift when you are ready to begin."};
}

function cooldown(u,k){const base=k==="work"?2400000:(config.cooldowns[k]||600000),mods=getRaceModifiers(u.userId);const reduction=k==="work"?mods.cooldownReductionMs:(mods.cooldownReductionByActivity?.[k]||0);const ms=Math.max(60000,base-reduction);return Math.max(0,ms-(Date.now()-(u.cooldowns[k]||0)));}
function setCooldown(u,k){u.cooldowns[k]=Date.now();}
function start(g,uid,type,title,description,pool,challenge=null){const notes=ACTIVITY_OPENERS[type];if(notes?.length)description+="\n\n"+notes[Math.floor(Math.random()*notes.length)];const prepared=challenge?challenge.map(q=>{const choices=q.options.map((value,index)=>({value,correct:index===q.correct})).sort(()=>Math.random()-.5);return {...q,options:choices.map(x=>x.value),correct:choices.findIndex(x=>x.correct)};}):null;const s={guildId:g,userId:uid,type,title,description,pool,challenge:prepared,step:0,score:0,lives:Math.max(1,Math.min(5,Number(config.guilds?.[g]?.attempts??config.attempts)||3)),sequence:Array.from({length:3},()=>Math.random()<.5?"a":"b"),createdAt:Date.now()};sessions.set(g+":"+uid,s);return s;}
function sessionEmbed(s){
 const makeEmbed = s.type === "work" ? workEmbed : embed;
 if(s.mode==="word"){
  const blanks=Array.from(s.word||"").map((letter,index)=>index<(s.letterProgress||0)?letter:"＿").join(" ");
  return makeEmbed(s.title,s.description+"\n\n🔤 **Form the word:** "+blanks+"\nPress the letters in the correct order.\n**Progress:** "+(s.letterProgress||0)+"/"+s.word.length+" · **Attempts:** "+s.lives+(s.notice?"\n\n"+s.notice:""));
 }
 if(s.mode==="sequence"){
  const preview=s.phase==="memorize"
   ? "\n\n👀 **Memorise this sequence:**\n"+s.sequence.map(x=>x.label).join(" → ")+"\nPress “I’ve memorised it” when you are ready."
   : "\n\n🧠 **Repeat the sequence without looking.**\n**Step:** "+(s.step+1)+"/"+s.sequence.length+" · **Attempts:** "+s.lives+(s.notice?"\n"+s.notice:"");
  return makeEmbed(s.title,s.description+preview);
 }
 if(s.challenge){
  const q=s.challenge[s.step];
  return makeEmbed(s.title,s.description+"\n\n**"+q.question+"**\n"+q.options.map((v,k)=>String.fromCharCode(65+k)+") "+v).join("\n")+"\n\n**Question "+(s.step+1)+"/"+s.challenge.length+"** · Correct answers: "+s.score+" · Attempts: "+s.lives);
 }
 return makeEmbed(s.title,s.description+"\n\n**Memorise the sequence:** "+s.sequence.map(x=>String(x).toUpperCase()).join(" → ")+"\n**Step "+(s.step+1)+"/3** · Correct answers: "+s.score+" · Attempts: "+s.lives+"\nRepeat the sequence using the buttons.");
}
function challengeRows(uid,s){let controls;if(s.mode==="word")controls=row(uid,"letter",s.letterOptions.map((letter,index)=>[String(index),"🔤 "+letter]));else if(s.mode==="sequence"&&s.phase==="memorize")controls=new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId("econ:"+uid+":sequence:start").setLabel("👀 I’ve memorised it").setStyle(ButtonStyle.Success));else if(s.mode==="sequence")controls=row(uid,"sequence",s.sequenceOptions.map(option=>[option.value,option.label]));else{const q=s.challenge?.[s.step];controls=q?row(uid,"step",q.options.map((v,k)=>[String.fromCharCode(97+k),"🔹 "+v.slice(0,76)])):row(uid,"step",[["a","🔵 Blue"],["b","🟣 Violet"]]);}return s.type==="work"?[controls,economyCloseRow(uid)]:[controls];}
const jobChallenges={
 maid:[
  {question:"The boss asks me to clean a table that is already shining. What do I think?",options:["One more round… for the Bolts.","The table cleans itself.","I declare a holiday for the mop."],correct:0},
  {question:"The cat sits on the folded laundry. What do I do?",options:["I prepare another blanket for it.","I appoint it as supervisor.","I charge it rent."],correct:0},
  {question:"I want an extra tip from the boss. What should I do?",options:["I bow politely and say thank you.","I put on a tragic expression.","I chase the boss with the mop."],correct:0,tip:true}
 ],
 gardener:[
  {question:"A flower refuses to bloom today. What do I do?",options:["I play it some gentle music.","I give it a quiet telling-off.","I give it a new name."],correct:0},
  {question:"A snail has taken my label. What do I do?",options:["I follow it and retrieve the label.","I give it the tools.","I pretend I did not see anything."],correct:0},
  {question:"I want a tip from the customer. What should I do?",options:["I explain how to look after their plant.","I sell them the snail.","I ask them to water me instead."],correct:0,tip:true}
 ],
 plumber:[
  {question:"The tap drips in time with a song. What do I do?",options:["I report it and check the job details.","I give it a stage name.","I join the concert."],correct:0},
  {question:"The customer says the pipe is making strange noises.",options:["I log the report and check with the team.","I answer with another noise.","I pretend I did not hear it."],correct:0},
  {question:"I want the customer to reward my shift with a tip.",options:["I leave everything tidy and explain the work.","I take the spanner with me.","I demand compulsory applause."],correct:0,tip:true}
 ],
 blacksmith:[
  {question:"A gnome asks for a sword made to measure. What do I do?",options:["I adapt the order to their size.","I offer them a spoon.","I tell them to grow taller."],correct:0},
  {question:"The customer changes the design for the third time.",options:["I take a breath and confirm the new order.","I change everything behind their back.","I hide behind the anvil."],correct:0},
  {question:"I want a tip for my piece. What should I do?",options:["I deliver it polished and say thank you.","I tell them about my charcoal troubles.","I charge them for looking at it."],correct:0,tip:true}
 ],
 tailor:[
  {question:"The mannequin appears with a new scarf. What do I do?",options:["I check whether it is part of the order.","I ask where it bought it.","I hire it as a model."],correct:0},
  {question:"The customer changes the colour at the last minute.",options:["I confirm the change before carrying on.","I use the colour I like.","I close the workshop."],correct:0},
  {question:"I want a tip for the alteration. What should I do?",options:["I show the detail and say thank you.","I say the needle was difficult to work with.","I take the buttons."],correct:0,tip:true}
 ],
 electrician:[
  {question:"A light flickers in time with the music. What do I do?",options:["I report it and wait for an authorised inspection.","I organise a dance.","I declare it an artist."],correct:0},
  {question:"I am asked to improvise a task without authorisation.",options:["I ask the responsible staff member to review it.","I say yes to everything.","I pretend I did not hear."],correct:0},
  {question:"I want a tip for my service. What should I do?",options:["I explain the result politely.","I promise free coloured lights.","I keep the switch."],correct:0,tip:true}
 ],
 mechanic:[
  {question:"A car honks every time you look at it.",options:["I make a note of it and check the order.","I wave back.","I give it an imaginary parking ticket."],correct:0},
  {question:"The customer cannot remember which noise they heard.",options:["I ask them to describe it carefully.","I guess from their expression.","I replace a random part."],correct:0},
  {question:"I want a tip for my shift. What should I do?",options:["I hand everything back neatly and explain the inspection.","I tell them a very long joke.","I charge it for the horn."],correct:0,tip:true}
 ],
 baker:[
  {question:"The dough looks like a cloud. What do I do?",options:["I turn it into the special bread of the day.","I accuse it of trying to escape.","I put it in a drawer."],correct:0},
  {question:"An order comes with a note covered in stars.",options:["I confirm the design before decorating it.","I put stars everywhere.","I ignore the note."],correct:0},
  {question:"I want a tip for the order. What should I do?",options:["I take care with the presentation and say thank you.","I keep the cherry for myself.","I ask them to rate my hairstyle."],correct:0,tip:true}
 ],
 barista:[
  {question:"Someone orders a coffee with star-shaped foam.",options:["I try to draw a star.","I serve them a cloud without warning.","I hand them a spoon."],correct:0},
  {question:"The queue is growing and someone changes their order.",options:["I take a breath and confirm the order.","I guess what they wanted.","I hide behind the coffee machine."],correct:0},
  {question:"I want an extra tip. What should I do?",options:["I make a pretty design and say thank you.","I fill it with foam right up to the lid.","I charge them for smiling."],correct:0,tip:true}
 ],
 librarian:[
  {question:"A book is returned with a mysterious note.",options:["I hand it in at the desk.","I use it as a bookmark.","I hide it in another book."],correct:0},
  {question:"Someone is looking for a book they describe as blue and magical.",options:["I look for clues in the catalogue.","I point to a random shelf.","I tell them to imagine it."],correct:0},
  {question:"I want a tip for helping a reader.",options:["I recommend something that suits their tastes.","I hide their favourite book.","I charge them for every page."],correct:0,tip:true}
 ],
 nurse_assistant:[
  {question:"The equipment trolley squeaks at every turn.",options:["I report it and organise it with the team.","I put a bell on it.","I leave it in the middle of the corridor."],correct:0},
  {question:"Someone asks for medical advice.",options:["I accompany them and notify the qualified professional.","I make up a clinical answer.","I change the subject."],correct:0},
  {question:"A family thanks you for your help and offers money.",options:["I say thank you and follow the facility rules.","I accept without checking.","I hide it in the trolley."],correct:0,tip:false}
 ],
 courier:[
  {question:"The GPS sends you to a fountain in the middle of the park.",options:["I check the parcel address.","I leave the parcel with a duck.","I follow the first cyclist."],correct:0},
  {question:"A friendly dog wants to inspect the parcel.",options:["I complete the delivery carefully.","I ask it to sign.","I appoint it as a courier."],correct:0},
  {question:"I want a tip for my delivery. What should I do?",options:["I let them know I have arrived and hand it over politely.","I leave the parcel at any door.","I ask for a tip in advance."],correct:0,tip:true}
 ],
 florist:[
  {question:"A flower falls out just as I finish the bouquet.",options:["I arrange it and check the whole bouquet.","I declare it an independent flower.","I hide it under the ribbon."],correct:0},
  {question:"The customer changes the colour of the bouquet.",options:["I confirm the new design.","I keep the bouquet.","I choose at random."],correct:0},
  {question:"I want a tip for the bouquet. What should I do?",options:["I add a carefully written card and say thank you.","I tell them the flowers get offended.","I take the vase."],correct:0,tip:true}
 ],
 firefighter:[
  {question:"During the drill, the alarm sounds like a song.",options:["I confirm the signal with the team.","I start dancing.","I switch it off because it is annoying."],correct:0},
  {question:"The exercise plan changes halfway through the shift.",options:["I listen to the new instructions.","I follow my own script.","I go and get a coffee."],correct:0},
  {question:"The team receives a thank-you message.",options:["I share it with the whole team.","I take all the credit.","I ask for money for every round of applause."],correct:0,tip:false}
 ],
 security_guard:[
  {question:"A mannequin appears sitting at the entrance.",options:["I check the situation before reporting it.","I ask for its identification.","I invite it to the café."],correct:0},
  {question:"The vending machine is making a suspicious noise.",options:["I report it and continue my patrol.","I interrogate it.","I give it my card."],correct:0},
  {question:"Someone offers money to skip the check-in process.",options:["I decline the offer and follow the rules.","I accept and look the other way.","I ask them to come back tomorrow."],correct:0,tip:false}
 ],
 construction_worker:[
  {question:"The blueprint looks like a maze. What do you do?",options:["I ask the team to check the key.","I turn the blueprint at random.","I use it as a tablecloth."],correct:0},
  {question:"One of the project parts seems to be a different colour.",options:["I check the material before using it.","I paint it without checking.","I put it in my pocket."],correct:0},
  {question:"I want a tip for my help. What should I do?",options:["I leave the area tidy and say thank you.","I write my name on every brick.","I ask to be paid for looking at the blueprint."],correct:0,tip:true}
 ],
 observatory:[
  {question:"Two stars seem to have swapped places.",options:["I check the star chart.","I send them a complaint.","I rename them both."],correct:0},
  {question:"The telescope shows a cloud shaped like a rabbit.",options:["I record the discovery and share it.","I declare it a planet.","I close the observatory."],correct:0},
  {question:"I want recognition for my discovery.",options:["I share the discovery and thank the team.","I make up three more stars.","I keep the telescope."],correct:0,tip:true}
 ],
 anomaly_mapper:[
  {question:"A portal drops confetti onto the map.",options:["I mark the area and notify the team.","I start dancing.","I draw a fake exit."],correct:0},
  {question:"The arrows on the map change direction.",options:["I compare the clues before choosing.","I follow the brightest one without checking.","I turn the map upside down."],correct:0},
  {question:"I want an extra reward for the map.",options:["I submit a clear report and say thank you.","I hide a route.","I charge the portal."],correct:0,tip:true}
 ],
 relic_restorer:[
  {question:"Una estatua antigua parece tener cosquillas.",options:["Documento el detalle y aviso al equipo.","Le hago cosquillas también.","La tapo con una sábana."],correct:0},
  {question:"Encuentras una etiqueta con una fecha imposible.",options:["La comparo con el catálogo.","La cambio por la fecha de hoy.","La tiro."],correct:0},
  {question:"Quiero una propina por mi restauración.",options:["Muestro el resultado y agradezco.","Le cuento que la brocha es famosa.","Me llevo la placa."],correct:0,tip:true}
 ],
 storm_listener:[
  {question:"El reporte anuncia lluvia de estrellas… y palomitas.",options:["Confirmo el dato antes de registrarlo.","Pido mantequilla.","Abro un paraguas de palomitas."],correct:0},
  {question:"Tres señales llegan al mismo tiempo.",options:["Las ordeno y aviso al equipo.","Elijo una al azar.","Apago el panel."],correct:0},
  {question:"Quiero reconocimiento por mi turno.",options:["Entrego el reporte claro y doy las gracias.","Añado truenos inventados.","Me quedo con el radar."],correct:0,tip:true}
 ]
};

const miningZones={surface:{label:"Surface mine",pool:["copper_ore","crystal_shard","silver_ore"]},cavern:{label:"Silver mine",pool:["silver_ore","gold_ore","crystal_shard"]},core:{label:"Deep cavern",pool:["gold_ore","ancient_gem","moonstone","crystal_shard"]}};
const miningChallenges=[{question:"La galería se divide en vetas señaladas por minerales.",options:["Sigues la marca del mineral del mapa","Eliges una veta sin revisar","Abandonas la galería"],correct:0},{question:"Encuentras fragmentos de distintos colores.",options:["Clasificas cada mineral por su símbolo","Mezclas todos los fragmentos","Los dejas en el suelo"],correct:0},{question:"Una veta antigua revela un sello luminoso.",options:["Resuelves el patrón rúnico","Ignoras las runas","Reclamas al azar"],correct:0}];
const miningBossChallenges=[{question:"El gólem de cristal protege la cámara.",options:["Resuelves el patrón de runas","Eliges símbolos al azar","Abandonas la cámara"],correct:0},{question:"Tres cristales se iluminan en orden.",options:["Repites el orden del mural","Pulsas todos a la vez","Ignoras la secuencia"],correct:0},{question:"El sello del guardián comienza a brillar.",options:["Seleccionas el símbolo de la pista","Cambias todos los símbolos","Te marchas"],correct:0}];
const archeryChallenges=[{question:"Las dianas muestran tres colores. ¿Qué medalla corresponde al sello azul?",options:["La medalla azul","La medalla dorada","La medalla violeta"],correct:0},{question:"El tablero mágico enciende los anillos en una secuencia.",options:["Azul, plata, azul","Dorado, rojo, verde","Violeta, violeta, negro"],correct:0},{question:"La última diana cambia su símbolo.",options:["Eliges el anillo que coincide con la runa","Seleccionas cualquier anillo","Cierras el tablero"],correct:0}];
const archeryBossChallenges=[{question:"El guardián activa un tablero de luz.",options:["Resuelves la combinación de runas","Seleccionas símbolos al azar","Abandonas el desafío"],correct:0},{question:"Aparecen tres anillos encantados.",options:["Identificas el anillo que repite el patrón","Eliges uno sin pistas","Ignoras el tablero"],correct:0},{question:"La diana final muestra una constelación.",options:["Seleccionas la constelación indicada","Cambias todos los símbolos","Te retiras"],correct:0}];
const fishingZones={river:{label:"Willow River",pool:["river_fish","river_trout","silver_salmon","golden_koi"]},lake:{label:"Mirror Lake",pool:["river_trout","crystal_carp","golden_koi","moon_jelly"]},deep:{label:"Deep Waters",pool:["silver_salmon","moon_jelly","star_whale","moonstone"]}};
const fishingChallenges=[
 {question:"La corriente se acelera. ¿Dónde colocas el anzuelo?",options:["Junto a las piedras tranquilas","En medio del remolino","Fuera del agua"],correct:0},
 {question:"Ves una sombra bajo el reflejo de la luna.",options:["Esperas a que se acerque y recoges con calma","Tiras de golpe","Cambias de zona inmediatamente"],correct:0},
 {question:"La caña vibra dos veces y luego queda quieta.",options:["Esperas la tercera señal","Recoges sin esperar","Sueltas la caña"],correct:0}
];
const bossChallenges=[
 {question:"El guardián de las aguas despierta. ¿Qué haces?",options:["Observas su ritmo y esperas la señal","Te precipitas sin mirar","Abandonas la expedición"],correct:0},
 {question:"Una corriente brillante bloquea el paso.",options:["Sigues las marcas luminosas","Ignoras todas las señales","Te quedas inmóvil"],correct:0},
 {question:"El guardián deja caer una perla antigua.",options:["La recoges cuando el agua se calma","La persigues a ciegas","La dejas caer al fondo"],correct:0}
];
const missionChallenges={
 crime:[{question:"El mapa antiguo muestra tres símbolos. ¿Cuál coincide con la marca del pergamino?",options:["La estrella azul","El círculo vacío","La hoja roja"],correct:0},{question:"Una puerta encantada responde a una secuencia de luces.",options:["Azul, dorado, azul","Rojo, rojo, negro","Verde, negro, rojo"],correct:0},{question:"El guardián ofrece un último acertijo.",options:["La respuesta está en las pistas anteriores","Elegir al azar","Ignorar el acertijo"],correct:0}],
 prank:[{question:"El festival está por comenzar. ¿Qué preparas primero?",options:["Una sorpresa de confeti y música","Una broma que asuste a todos","Cancelar la celebración"],correct:0},{question:"La banda está lista, pero falta la señal.",options:["Esperas el compás acordado","Interrumpes la canción","Te marchas"],correct:0},{question:"La sorpresa salió bien. ¿Cómo cierras el evento?",options:["Agradeces y repartes dulces","Dejas todo desordenado","Apagas las luces"],correct:0}],
 vault:[{question:"The vault displays three runes: sun, moon and star.",options:["I follow the order engraved on the wall","I press them all at once","I choose one at random"],correct:0},{question:"The second riddle refers to the light that appears at night.",options:["The moon","The sun","The torch"],correct:0},{question:"The final lock asks for the rune that guides travellers.",options:["The star","The stone","The cloud"],correct:0}],
 museum:[{question:"La vitrina vacía conserva polvo con forma de espiral.",options:["Revisas las pistas de la exposición","Cierras el museo","Acusas al primer visitante"],correct:0},{question:"Una etiqueta menciona una fecha y una constelación.",options:["Buscas la sala de astronomía","Vas a la cafetería","Ignoras la etiqueta"],correct:0},{question:"Encuentras la pieza en una sala de restauración.",options:["Avisas al equipo del museo","Te la guardas","La cambias de sitio"],correct:0}]
};
const JOB_SHIFT_OPENERS = {
 maid:["La escoba está convencida de que hoy le toca ser supervisora. No le discutas: tiene más antigüedad que tú.","El cliente dejó una lista de tareas y un dibujo de un gato con casco. El dibujo parece tener prioridades propias."],
 gardener:["Una margarita ha sido elegida portavoz del jardín y exige que la rieguen primero.","El caracol del invernadero vuelve a llevarse las etiquetas. Ya tiene más expedientes que el encargado."],
 plumber:["El grifo del pasillo silba cada vez que pasas. Recureres Humanos insiste en que no es una señal.","Una tubería hace sonidos de trompeta y el cliente quiere saber si puede pedir canciones."],
 blacksmith:["El yunque amaneció con una nota que dice «hoy no». El carbón, por suerte, sí vino a trabajar.","Un gnomo pidió una pieza diminuta y trajo un plano de tamaño póster. El taller está intentando no reírse."],
 tailor:["El maniquí apareció con una bufanda distinta. Nadie lo vio moverse, pero todos erespechan de él.","Una clienta quiere un botón que combine con su estado de ánimo. El muestrario está preocupado."],
 electrician:["El interruptor de la sala hace un pequeño efecto dramático cada vez que lo encienden.","Una lámpara parpadea como si intentara comunicarse en código morse. El equipo solo entiende café."],
 mechanic:["El coche del día hace un ruido que suena erespechosamente a pato. El cliente asegura que antes no lo hacía.","La caja de herramientas está ordenada por colores… y alguien cambió el arcoíris de sitio."],
 baker:["La masa ha subido tanto que el panadero la trata como a una celebridad invitada.","El horno está de buen humor, pero solo acepta pedidos escritos con buena letra."],
 barista:["Un cliente pidió un café con espuma, canela y «un poquito de universo». La cafetera está pensándolo.","La fila avanza al ritmo de una cucharita golpeando una taza. Nadie sabe quién empezó."],
 librarian:["Un libro se ha cambiado de estante durante la noche y dejó una nota que dice «necesitaba otro ambiente».","En la biblioteca hay un lector que devuelve los libros con reseñas de cinco estrellas y dibujos de patitos."],
 nurse_assistant:["El carrito de material chirría como si quisiera participar en la conversación. El equipo ya le puso nombre.","Una caja de guantes apareció etiquetada como «para manos con prisa». Hoy toca organizarlo todo con calma."],
 courier:["El GPS propone entregar un paquete en «la esquina de siempre». Hay doce esquinas y ninguna se llama así.","Un pato parece seguir la ruta de reparto. No está contratado, pero conoce atajos."],
 florist:["Un ramo pidió salir en la foto del catálogo. La flor más alta está posando desde hace diez minutos.","Una clienta quiere flores que digan «gracias» sin parecer demasiado formales. El ramo está negociando."],
 firefighter:["La alarma del simulacro tiene un tono tan pegadizo que el equipo casi la tararea.","El ejercicio de hoy incluye una nube de humo de utilería con una personalidad bastante teatral."],
 security_guard:["El maniquí de la entrada ha cambiado de postura. Nadie admite haberlo movido.","La máquina expendedora lleva tres rondas haciendo ruidos misterioeres. Se erespecha que quiere un descanso."],
 construction_worker:["El plano parece un mapa del tesoro y alguien dibujó una X sobre la cafetería.","Un ladrillo tiene una etiqueta que dice «frágil: sueños de arquitecto». El equipo no sabe quién la puso."],
 observatory:["Una constelación parece un conejo eresteniendo una taza. El telescopio exige que la registren.","El mapa celeste tiene una estrella nueva llamada provisionalmente «Punto de luz que nadie pidió»."],
 anomaly_mapper:["El portal de hoy devuelve confeti y una nota que dice «vuelva mañana». El mapa no sabe qué hacer con eso.","Una brújula apunta a la cafetería. Puede ser una anomalía o una pista demasiado honesta."],
 relic_restorer:["La reliquia de hoy tiene una pegatina que dice «no tocar, ya me restauré sola».","Una estatua parece haberse girado dos grados. El equipo ha decidido no discutir con ella."],
 storm_listener:["El radar detectó una nube con forma de tostada. La meteorología insiste en que es una observación válida.","Las señales de hoy llegan con un ritmo casi musical. El panel necesita subtítulos."]
};
const ACTIVITY_OPENERS = {
 mine:["La veta parece esconder algo brillante y, con suerte, no una factura de mantenimiento.","El pico está listo. La montaña ha pedido que no le hagan cosquillas."],
 fish:["El agua está tranquila; algo bajo la superficie acaba de hacer una burbuja con mucha actitud.","La caña vibra y el pez parece estar evaluando tu currículum."],
 gather:["El bosque dejó pequeñas pistas entre las hojas. Una ardilla parece estar supervisando la expedición.","La cesta está vacía, pero el bosque tiene otros planes para ti."],
 archery:["La diana encantada se mueve un poquito, solo para comprobar si estás atento.","El tablero de tiro ha encendido sus runas. No le gusta que le silben."],
 crime:["La misión ficticia viene con acertijos, pistas y un plan que parece dibujado en una servilleta.","Today’s mystery has more twists than a mountain road. Follow the game clues."],
 prank:["El festival necesita una sorpresa simpática y un equipo que sepa recoger el confeti después.","La organización del festival te ha dado una caja de serpentinas y demasiada confianza."],
 vault:["La bóveda presenta un acertijo nuevo. La cerradura asegura que esta vez sí es el último.","Tres runas brillan en la puerta. Una parece estar haciéndote ojitos."],
 museum:["The museum received a strange clue and the staff have started looking at the display cases suspiciously.","A label has moved. The museum requests a very patient investigation."]
};
const actionEvents={
 archery:["🏹 ¡La diana tiene opinión propia!","The runes have moved and the board is waiting for you to decipher their pattern. Get it right and you could earn a medal."],
 work:["🧰 ¡Tu turno acaba de desbloquear una escena extra!","An unexpected task has landed on the desk. Solve three quick situations and see whether you earn a tip."],
 mine:["💎 ¡La montaña escondía un secreto!","A curious vein has left clues among the minerals. Study the symbols to claim the find."],
 fish:["🐟 ¡Algo está jugando con el anzuelo!","A curious silhouette is approaching the surface. Read the signs and reel in calmly."],
 gather:["🌿 ¡El bosque dejó una nota!","There is an uncommon resource among the leaves. Follow the clues before the squirrel takes it."],
 crime:["🕵️ Fictional case: the mystery of the empty box!","The puzzle adventure has taken a turn. Sort the clues and solve the game sequence."]
};
jobChallenges.observatory=[{question:"El mapa celeste muestra una constelación desplazada.",options:["Actualizas la carta y registras el cambio","Borras la observación","Cambias la fecha sin comprobar"],correct:0},{question:"Dos estrellas parecen tener el mismo brillo.",options:["Comparas las mediciones del registro","Anotas un dato al azar","Ignoras el instrumento"],correct:0},{question:"La última señal coincide con el catálogo antiguo.",options:["Guardas el hallazgo con su referencia","Reemplazas el catálogo entero","Cierras el observatorio"],correct:0}];
jobChallenges.anomaly_mapper=[{question:"El mapa de la expedición cambia sus símbolos.",options:["Sigues las pistas y reconstruyes el patrón","Eliges una ruta al azar","Ignoras las marcas"],correct:0},{question:"Una puerta astral muestra cuatro luces.",options:["Repites la combinación indicada en el diario","I press them all at once","Te inventas una clave"],correct:0},{question:"La ruta segura queda marcada en el mapa.",options:["Registras las coordenadas ficticias y regresas","Borras el mapa","I leave the mission unfinished"],correct:0}];
jobChallenges.relic_restorer=[{question:"A relic has an unreadable label.",options:["I compare it with the historical inventory","I rename it without checking","I store it without recording it"],correct:0},{question:"Two pieces appear to belong to the same set.",options:["I check their markings before joining them","I glue them together straight away","I swap them"],correct:0},{question:"The conservation record is complete.",options:["I file the work and update the catalogue","I hide the record","I hand it in blank"],correct:0}];
jobChallenges.storm_listener=[{question:"A fictional aurora shows three pulses of light.",options:["I note the order and compare the pattern","I ignore the phenomenon","I change the record"],correct:0},{question:"The sky shows an irregular signal.",options:["I wait for another reading and confirm the result","I raise the alarm without checking","I close the panel"],correct:0},{question:"The map indicates that the phenomenon has ended.",options:["I save the report and claim the mission reward","I delete the report","Dejas el turno abierto"],correct:0}];
function startWorkSession(g,uid,u){
 const jobId=String(u.job?.id||""),job=JOB_CATALOG[jobId];
 if(!job)return null;
 const pools={maid:["sealed_letter","blue_flower","honey_bread"],blacksmith:["iron_ingot","silver_ore"],baker:["honey_bread","sealed_letter"],gardener:["blue_flower","forest_herb"],courier:["sealed_letter","parcel"],barista:["honey_bread","river_fish"],librarian:["sealed_letter","starlight_relic"],tailor:["parcel","blue_flower"],florist:["blue_flower","forest_herb"],plumber:["iron_ingot","copper_ore"],electrician:["iron_ingot","crystal_shard"],mechanic:["iron_ingot","silver_ore"],nurse_assistant:["sealed_letter","honey_bread"],firefighter:["iron_ingot","sealed_letter"],security_guard:["sealed_letter","parcel"],construction_worker:["iron_ingot","copper_ore"],observatory:["moonstone","starlight_shard","sealed_letter"],anomaly_mapper:["ancient_gem","moonstone","rune_fragment"],relic_restorer:["ancient_gem","starlight_relic","crystal_shard"],storm_listener:["starlight_shard","moonstone","star_whale"]};
 const openers = JOB_SHIFT_OPENERS[jobId] || [];
 const sceneOpener = openers.length
   ? openers[Math.floor(Math.random() * openers.length)]
   : "There is a little surprise waiting on the other side of the counter today.";
 const intro = "Another shift… you are not here for the uniform, you are here for the Bolts. Solve three quick situations from your side of the job. Choose A, B or C; one may earn you an extra tip.\n\n" + sceneOpener;
 const s=start(g,uid,"work","Tu turno · "+job.emoji+" "+job.name,intro,pools[jobId]||pools.maid,jobChallenges[jobId]||jobChallenges.maid);
 s.jobId=jobId;
 s.mode="quiz";
 s.tipEarned=false;
 return s;
}
function reward(u,id){const c=rollCondition(u);add(u,id,c);return items[id].emoji+" **"+items[id].name+conditionName(c)+"**";}
function normalCount(u,id){return (u.inventory[id]||[]).filter(s=>s.condition==="normal").reduce((n,s)=>n+(Number(s.amount)||0),0);}
function upgradeTool(u,target){
 const defs={rod:{key:"rodLevel",kit:"rod_upgrade_kit",material:"iron_ingot",amount:2,cost:500,name:"Fishing rod"},pickaxe:{key:"pickaxeLevel",kit:"pickaxe_upgrade_kit",material:"copper_ore",amount:2,cost:500,name:"Pickaxe"},bag:{key:"bagLevel",kit:"bag_upgrade_kit",material:"forest_herb",amount:2,cost:450,name:"Bag"},bow:{key:"bowLevel",kit:"bow_upgrade_kit",material:"rune_fragment",amount:2,cost:550,name:"Runic bow"}};
 const d=defs[target];if(!d)return "Invalid tool. Use rod, pickaxe, bag or bow.";
 u.upgrades||={};u.upgrades[d.key]??=0;
 if(u.upgrades[d.key]>=3)return "✨ "+d.name+" has reached the maximum level.";
 if(normalCount(u,d.kit)<1||normalCount(u,d.material)<d.amount||u.coins<d.cost)return "You need 1 "+items[d.kit].name+", "+d.amount+" "+items[d.material].name+" and "+fmt(d.cost)+" coins.";
 take(u,d.kit,"normal");for(let i=0;i<d.amount;i++)take(u,d.material,"normal");u.coins-=d.cost;u.upgrades[d.key]++;
 return "✨ "+d.name+" upgraded! Level **"+u.upgrades[d.key]+"/3**. Its rewards and finds have improved.";
}
function chooseReward(session,u){
 const r=Math.random();
 if(session.type==="mine"){const level=Math.max(0,Math.min(3,Number(u?.upgrades?.pickaxeLevel)||0));if(r<.05+level*.055)return ["silver_ore","gold_ore","crystal_shard","ancient_gem"][Math.min(3,Math.floor(Math.random()*(1+level)))];}
  if(session.type==="archery"){const level=Math.max(0,Math.min(3,Number(u?.upgrades?.bowLevel)||0));const boosted=Number(u?.boosts?.archeryUntil||0)>Date.now();if(r<.05+level*.05+(boosted?0.12:0))return Math.random()<0.55?"rune_fragment":"target_medal";}
 if(session.type==="gather"&&r<.05+(Number(u?.upgrades?.bagLevel)||0)*.05)return Math.random()<.5?"forest_herb":"moonstone";
 if(session.type==="mine"&&r<.12)return "starlight_shard";
 if(session.type==="gather"&&r<.22)return ["silk_thread","enchanted_wood","moon_dust"][Math.floor(Math.random()*3)];
 if(Number(u?.boosts?.luckUntil||0)>Date.now()&&r<.30)return ["ancient_gem","starlight_relic","cracked_crown","moonstone"][Math.floor(Math.random()*4)];
 if(session.type==="fish"){
  const boosted=Number(u?.boosts?.fishUntil||0)>Date.now();
  const rod=Math.max(0,Math.min(3,Number(u?.upgrades?.rodLevel)||0));
  const rareChance=(.04+rod*.035+(boosted ? 0.16 : 0)+(session.boss ? 0.12 : 0))*(getRaceModifiers(u.userId).activityMultipliers?.fish||1);
  if(r<.006+rod*.003)return "star_whale";
  if(r<rareChance)return ["moon_jelly","crystal_carp","silver_salmon","golden_koi"][Math.floor(Math.random()*4)];
 }
 if(r<.01)return "cracked_crown";
 if(r<.035)return "starlight_relic";
 return session.pool[Math.floor(Math.random()*session.pool.length)];
}


function auctionServer(guildId){
 const data=guild(guildId);data.auctions=Array.isArray(data.auctions)?data.auctions:[];
 const maxId=data.auctions.reduce((max,item)=>Math.max(max,Number(item.id)||0),0);
 data.nextAuctionId=Math.max(maxId+1,Number(data.nextAuctionId)||1);return data;
}
function settleExpiredAuctions(guildId,now=Date.now()){
 const data=auctionServer(guildId);let changed=false;
 for(const auction of data.auctions){
  if(auction.status!=="active"||Number(auction.endsAt)>now)continue;
  const seller=user(guildId,String(auction.sellerId)),quantity=Math.max(1,Math.min(20,Number(auction.quantity)||1));
  if(auction.highestBidderId&&Number(auction.highestBid)>0){
   const buyer=user(guildId,String(auction.highestBidderId));
   for(let n=0;n<quantity;n++)add(buyer,auction.itemId,auction.condition||"normal");
   seller.coins=Math.min(BANK_LIMIT,Number(seller.coins||0)+Number(auction.highestBid));auction.status="sold";
  }else{
   for(let n=0;n<quantity;n++)add(seller,auction.itemId,auction.condition||"normal");auction.status="expired";
  }
  auction.completedAt=now;changed=true;
 }return changed;
}
function runAuctionCommand(guildId,userId,request={}){
 const data=auctionServer(guildId);settleExpiredAuctions(guildId);
 const wallet=user(guildId,String(userId)),sub=String(request.sub||"list").toLowerCase();
 if(sub==="list"||sub==="lista"){
  const rows=data.auctions.filter(item=>item.status==="active").sort((a,b)=>Number(a.endsAt)-Number(b.endsAt)).slice(0,15);
  if(!rows.length)return "There are no active auctions in this server. You can list an item with /auction create.";
  return rows.map(item=>{
   const current=Number(item.highestBid)>0?Number(item.highestBid):Number(item.startingPrice),minimum=Number(item.highestBid)>0?Number(item.highestBid)+1:Number(item.startingPrice);
   return "**#"+item.id+" · "+(Number(item.quantity)||1)+" × "+(items[item.itemId]?.name||item.itemId)+"**\nCurrent bid: **"+fmt(current)+" Bolts** · Next minimum: **"+fmt(minimum)+" Bolts**\nSeller: <@"+item.sellerId+"> · Ends <t:"+Math.ceil(Number(item.endsAt)/1000)+":R>";
  }).join("\n\n");
 }
 if(sub==="create"||sub==="crear"){
  if(!guildId||guildId==="dm")return "Auctions are only available inside a server.";
  const itemId=resolveEconomyItemId(request.item),item=itemId?items[itemId]:null,quantity=Math.max(1,Math.min(20,Math.floor(Number(request.quantity)||1))),startingPrice=Math.floor(Number(request.startingPrice)),durationMinutes=Math.max(5,Math.min(1440,Math.floor(Number(request.durationMinutes)||60)));
  if(!itemId||!item)return "I do not recognise that item. Use its numeric ID or check your inventory.";
  if(itemId==="bolts"||item.category==="currency")return "That item cannot be auctioned.";
  if(!Number.isSafeInteger(startingPrice)||startingPrice<1||startingPrice>1000000)return "The starting price must be between 1 and 1,000,000 Bolts.";
  if(normalCount(wallet,itemId)<quantity)return "You do not have enough normal-condition **"+item.name+"** items to list this auction.";
  for(let n=0;n<quantity;n++)take(wallet,itemId,"normal");
  const auction={id:data.nextAuctionId++,guildId:String(guildId),sellerId:String(userId),itemId,quantity,condition:"normal",startingPrice,highestBid:0,highestBidderId:null,createdAt:Date.now(),endsAt:Date.now()+durationMinutes*60000,status:"active"};
  data.auctions.push(auction);
  return "Auction **#"+auction.id+"** created: **"+quantity+" × "+item.name+"**.\nStarting price: **"+fmt(startingPrice)+" Bolts** · Duration: **"+durationMinutes+" minutes**.\nThe items are reserved until the auction ends.";
 }
 if(sub==="bid"||sub==="pujar"){
  const auction=data.auctions.find(item=>Number(item.id)===Number(request.auctionId)&&item.status==="active");
  if(!auction)return "There is no active auction with that number.";
  if(Number(auction.endsAt)<=Date.now()){settleExpiredAuctions(guildId);return "The auction has ended. Check the active auctions.";}
  if(String(auction.sellerId)===String(userId))return "You cannot bid on an item you listed yourself.";
  const amount=Math.floor(Number(request.amount)),previousBid=Number(auction.highestBid)||0,minimum=previousBid>0?previousBid+1:Number(auction.startingPrice);
  if(!Number.isSafeInteger(amount)||amount<minimum||amount>1000000)return "Your bid must be at least **"+fmt(minimum)+" Bolts** and must not exceed 1,000,000.";
  const sameBidder=String(auction.highestBidderId||"")===String(userId),required=sameBidder?amount-previousBid:amount;
  if(wallet.coins<required)return "You do not have enough Bolts to place that bid.";
  wallet.coins-=required;
  if(auction.highestBidderId&&!sameBidder){const oldWallet=user(guildId,String(auction.highestBidderId));oldWallet.coins=Math.min(BANK_LIMIT,Number(oldWallet.coins||0)+previousBid);}
  auction.highestBid=amount;auction.highestBidderId=String(userId);auction.updatedAt=Date.now();
  return "Bid placed on auction **#"+auction.id+"** for **"+fmt(amount)+" Bolts**. If someone outbids you, your reserved balance will be returned.";
 }
 if(sub==="cancel"||sub==="cancelar"){
  const auction=data.auctions.find(item=>Number(item.id)===Number(request.auctionId)&&item.status==="active");
  if(!auction)return "There is no active auction with that number.";
  if(String(auction.sellerId)!==String(userId))return "Only the person who listed the auction can cancel it.";
  if(auction.highestBidderId)return "You cannot cancel an auction that has already received bids.";
  for(let n=0;n<Math.min(20,Number(auction.quantity)||1);n++)add(wallet,auction.itemId,auction.condition||"normal");
  auction.status="cancelled";auction.completedAt=Date.now();return "Auction **#"+auction.id+"** cancelled. The items have been returned to your inventory.";
 }
 return "Use /auction list, /auction create, /auction bid or /auction cancel.";
}
export const economySlashCommands=[
 new SlashCommandBuilder().setName("balance").setDescription("View your global Bolts balance."),
 new SlashCommandBuilder().setName("inventory").setDescription("View the items in your global inventory."),
 new SlashCommandBuilder().setName("wordgame").setDescription("Solve a word challenge."),
 new SlashCommandBuilder().setName("mine").setDescription("Explore a mining area and collect ore.").addStringOption(o=>o.setName("area").setDescription("Choose a mining area.").setRequired(false).addChoices({name:"Surface mine",value:"surface"},{name:"Silver mine",value:"cavern"},{name:"Deep gallery",value:"core"})),
 new SlashCommandBuilder().setName("archery").setDescription("Complete archery target challenges."),
 new SlashCommandBuilder().setName("fish").setDescription("🎣 Explore waters and discover rare fish.").addStringOption(o=>o.setName("area").setDescription("Choose a fishing area.").setRequired(false).addChoices({name:"Willow River",value:"river"},{name:"Mirror Lake",value:"lake"},{name:"Deep waters",value:"deep"})),
 new SlashCommandBuilder().setName("gather").setDescription("Gather resources and finds from the forest."),
 new SlashCommandBuilder().setName("shop").setDescription("Browse items, tools and accessories.").addStringOption(o=>o.setName("category").setDescription("Filter items by category.").setRequired(false).addChoices({name:"All",value:"all"},{name:"Tools",value:"tools"},{name:"Consumables",value:"consumables"},{name:"Cosmetics",value:"cosmetics"},{name:"Materials",value:"materials"},{name:"Collectables",value:"collectibles"},{name:"Crates",value:"crates"})),
 new SlashCommandBuilder().setName("buy").setDescription("Buy an item using Bolts.").addStringOption(o=>o.setName("item").setDescription("Numeric ID or name of the item.").setRequired(true)),
 new SlashCommandBuilder().setName("sell").setDescription("Sell items from your inventory."),
 new SlashCommandBuilder().setName("daily").setDescription("Claim your daily reward."),
 new SlashCommandBuilder().setName("coin-leaderboard").setDescription("View the economy leaderboard."),
 new SlashCommandBuilder().setName("market").setDescription("Configure the night market channel.")
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addSubcommand(s=>s.setName("channel").setDescription("Configure the announcement channel.").addChannelOption(o=>o.setName("channel").setDescription("Channel where announcements will be posted.").setRequired(true))),
 new SlashCommandBuilder().setName("bank").setDescription("View and manage your global bank.")
  .addSubcommand(s=>s.setName("balance").setDescription("View your wallet and bank."))
  .addSubcommand(s=>s.setName("deposit").setDescription("Deposit Bolts.").addIntegerOption(o=>o.setName("amount").setDescription("Amount of Bolts to deposit.").setMinValue(1).setMaxValue(BANK_LIMIT).setRequired(true)))
  .addSubcommand(s=>s.setName("withdraw").setDescription("Withdraw Bolts.").addIntegerOption(o=>o.setName("amount").setDescription("Amount of Bolts to withdraw.").setMinValue(1).setMaxValue(BANK_LIMIT).setRequired(true))),
 new SlashCommandBuilder().setName("craft").setDescription("🧵 Craft special items using materials.")
  .addSubcommand(s=>s.setName("recipes").setDescription("View available recipes."))
  .addSubcommand(s=>s.setName("make").setDescription("Craft the selected item.").addStringOption(o=>o.setName("recipe").setDescription("Choose a recipe.").setRequired(true).addChoices({name:"Table lamp",value:"moon_lantern"},{name:"Decorative mask",value:"fox_mask"},{name:"Minimalist frame",value:"lunar_profile_frame"},{name:"Small key",value:"small_key"},{name:"Reinforced key",value:"security_key"}))),
 new SlashCommandBuilder().setName("missions").setDescription("View your daily and weekly missions.")
  .addSubcommand(s=>s.setName("view").setDescription("Check your mission progress."))
  .addSubcommand(s=>s.setName("claim").setDescription("Claim a completed mission.").addStringOption(o=>o.setName("period").setDescription("Choose the mission period.").setRequired(true).addChoices({name:"Daily",value:"daily"},{name:"Weekly",value:"weekly"}))),
 new SlashCommandBuilder().setName("collection").setDescription("View your collections."),
 new SlashCommandBuilder().setName("use").setDescription("🎁 Use consumables and items, and open crates.")
  .addStringOption(o=>o.setName("item").setDescription("Select an item using its numeric ID.").setRequired(true).addChoices(
   ...["mystery_crate","supply_crate","locked_toolbox","locked_case","festival_bento","lucky_tea","expedition_pass"].map(id=>({name:("ID "+itemDisplayId(id)+" · "+items[id].name).slice(0,100),value:itemDisplayId(id)}))
  )),
 new SlashCommandBuilder().setName("upgrade").setDescription("🧰 Upgrade your tools.")
  .addSubcommand(s=>s.setName("rod").setDescription("Upgrade your fishing rod."))
  .addSubcommand(s=>s.setName("pickaxe").setDescription("Upgrade your mining pickaxe."))
  .addSubcommand(s=>s.setName("bag").setDescription("Upgrade your gathering bag."))
  .addSubcommand(s=>s.setName("bow").setDescription("Upgrade your runic bow.")),
 new SlashCommandBuilder().setName("boost").setDescription("Activate a temporary boost.")
  .addSubcommand(s=>s.setName("luck").setDescription("Increase the chance of finding blessed items."))
  .addSubcommand(s=>s.setName("fishing").setDescription("Attract rare fish for 30 minutes."))
  .addSubcommand(s=>s.setName("archery").setDescription("Improve archery target challenges for 30 minutes.")),
 new SlashCommandBuilder().setName("work").setDescription("View and manage your job.")
  .addSubcommand(s=>s.setName("list").setDescription("Explore jobs and their conditions."))
  .addSubcommand(s=>s.setName("apply").setDescription("Apply for the selected position.").addStringOption(o=>o.setName("job").setDescription("Choose the job you want to apply for.").setRequired(true).addChoices({name:"Cleaner",value:"maid"},{name:"Blacksmith",value:"blacksmith"},{name:"Baker",value:"baker"},{name:"Gardener",value:"gardener"},{name:"Courier",value:"courier"},{name:"Barista",value:"barista"},{name:"Librarian",value:"librarian"},{name:"Tailor",value:"tailor"},{name:"Florist",value:"florist"},{name:"Plumber",value:"plumber"},{name:"Electrician",value:"electrician"},{name:"Mechanic",value:"mechanic"},{name:"Nursing assistant",value:"nurse_assistant"},{name:"Firefighter",value:"firefighter"},{name:"Security guard",value:"security_guard"},{name:"Construction worker",value:"construction_worker"})))
  .addSubcommand(s=>s.setName("shift").setDescription("Start an interactive shift."))
  .addSubcommand(s=>s.setName("status").setDescription("View your job, pay and next shift."))
  .addSubcommand(s=>s.setName("resign").setDescription("Resign from your current job.")),
 new SlashCommandBuilder().setName("auction").setDescription("Auction items to other members using in-game Bolts.")
  .addSubcommand(s=>s.setName("list").setDescription("View this server's active auctions."))
  .addSubcommand(s=>s.setName("create").setDescription("List items from your inventory in an auction.")
   .addStringOption(o=>o.setName("item").setDescription("Numeric ID or name of the item.").setRequired(true))
   .addIntegerOption(o=>o.setName("starting_price").setDescription("Starting price in Bolts.").setMinValue(1).setMaxValue(1000000).setRequired(true))
   .addIntegerOption(o=>o.setName("quantity").setDescription("Number of items (1–20).").setMinValue(1).setMaxValue(20))
   .addIntegerOption(o=>o.setName("duration_minutes").setDescription("Duration in minutes (5–1,440).").setMinValue(5).setMaxValue(1440)))
  .addSubcommand(s=>s.setName("bid").setDescription("Place or increase your bid on an auction.")
   .addIntegerOption(o=>o.setName("auction_id").setDescription("Auction number.").setMinValue(1).setRequired(true))
   .addIntegerOption(o=>o.setName("amount").setDescription("Your total bid in Bolts.").setMinValue(1).setMaxValue(1000000).setRequired(true)))
  .addSubcommand(s=>s.setName("cancel").setDescription("Cancel one of your auctions if it has no bids.")
   .addIntegerOption(o=>o.setName("auction_id").setDescription("Auction number.").setMinValue(1).setRequired(true))),
 ...["crime","prank","courier","vault","museum"].map(name=>new SlashCommandBuilder().setName(name).setDescription(({crime:"Take part in an adventure activity.",prank:"Take part in an entertainment activity.",courier:"Complete a delivery.",vault:"Solve a logic challenge.",museum:"View museum activity."})[name]))
].map(x=>x.toJSON());

export async function handleEconomySlash(i){
 if(!i.isChatInputCommand())return false;
 const ephemeral=i.context!==1;
 const g=i.guildId||"dm";user(g,i.user.id);await recordGlobalEconomyIdentity(i.user);
 if(i.commandName==="auction"){
  if(!i.guildId){await i.reply({content:"Auctions are only available inside a server.",ephemeral:true});return true;}
  const sub=i.options.getSubcommand(),result=runAuctionCommand(i.guildId,i.user.id,{sub,item:i.options.getString("item"),quantity:i.options.getInteger("quantity")||1,startingPrice:i.options.getInteger("starting_price"),durationMinutes:i.options.getInteger("duration_minutes")||60,auctionId:i.options.getInteger("auction_id"),amount:i.options.getInteger("amount")});
  await save();await i.reply({embeds:[embed("Server auctions",result)],ephemeral});return true;
 }
 if(i.commandName==="upgrade"||i.commandName==="boost"){
  const u=user(g,i.user.id);
  if(i.commandName==="upgrade"){
   const result=upgradeTool(u,i.options.getSubcommand());await save();await i.reply({embeds:[embed("🧰 Tool upgrade",result)]});
  }else{
   u.boosts||={};const sub=i.options.getSubcommand(),id=sub==="luck"?"lucky_bait":sub==="archery"?"focus_charm":"glow_bait";
   if(!take(u,id,"normal"))await i.reply({content:"You are missing **"+items[id].name+"**. You can find it in /shop.",ephemeral});
   else{if(sub==="luck")u.boosts.luckUntil=Date.now()+30*60*1000;else if(sub==="archery")u.boosts.archeryUntil=Date.now()+30*60*1000;else u.boosts.fishUntil=Date.now()+30*60*1000;await save();await i.reply({embeds:[embed("✨ Booster activated","**"+items[id].name+"** will be active for 30 minutes.")]});}
  }
  return true;
 }
 if(i.commandName==="work"){
  const u=user(g,i.user.id),sub=i.options.getSubcommand(),now=Date.now();
  if(u.job&&now-Number(u.job.lastShiftAt||u.job.hiredAt||now)>=72*60*60*1000){u.job=null;u.jobExpired=true;}
  if(sub==="list")await i.reply({...workCategoryMenu(i.user.id),ephemeral});
  else if(sub==="apply"){const result=applyForJob(u,i.options.getString("job"));if(result.ok)await save();await i.reply({embeds:[embed(result.title,result.message)],ephemeral});}
  else if(sub==="status"){if(!u.job)await i.reply({content:"💼 You do not have an active job. Use /work list to browse positions.",ephemeral});else if(!JOB_CATALOG[u.job.id])await i.reply({content:"Your saved position is no longer available. Use /work resign to leave it and /work list to choose another.",ephemeral});else{const job=JOB_CATALOG[u.job.id];const wait=cooldown(u,"work");await i.reply({embeds:[embed("💼 Your current job",job.emoji+" **"+job.name+"**\n"+job.description+"\n\n💰 Pago por turno: **"+fmt(job.pay)+" Bolts**\n🎭 Ambiente: **"+job.risk+"**\n📊 Turnos: **"+(Number(u.job.shifts)||0)+"** · Combo: **"+(Number(u.job.combo)||0)+"**\n💌 Propinas acumuladas: **"+fmt(Number(u.job.tipsEarned)||0)+" Bolts**\n"+(wait?"⏳ Next shift <t:"+Math.ceil((now+wait)/1000)+":R>.":"✅ You can start your shift now."))],ephemeral});}}
  else if(sub==="resign"){if(!u.job)await i.reply({content:"💼 You do not have an active job.",ephemeral});else{const oldJob=JOB_CATALOG[u.job.id]?.name||u.job.id;u.job=null;u.jobExpired=false;u.jobReapplyAt=now+12*60*60*1000;await save();await i.reply({embeds:[embed("📨 Resignation recorded","You have resigned from **"+oldJob+"**. You can apply for another job <t:"+Math.ceil(u.jobReapplyAt/1000)+":R>.")]});}}
  else if(sub==="shift"){if(!u.job)await i.reply({content:u.jobExpired?"💼 Your previous job ended due to inactivity. You can apply for another one with /work apply.":"💼 You do not have a job yet. Check /work list and apply using /work apply.",ephemeral});else if(!JOB_CATALOG[u.job.id])await i.reply({content:"Your saved position is no longer available. Use /work resign to leave it and /work list to choose another.",ephemeral});else if(cooldown(u,"work"))await i.reply({content:"⏳ Your next shift will be available <t:"+Math.ceil((now+cooldown(u,"work"))/1000)+":R>.",ephemeral});else{const ss=startWorkSession(g,i.user.id,u);if(!ss)await i.reply({content:"I could not start the shift because your job is no longer available.",ephemeral});else await i.reply({embeds:[sessionEmbed(ss)],components:challengeRows(i.user.id,ss)});}}
  await save();return true;
 }
 if(["crime","prank","courier","vault","museum"].includes(i.commandName)){
  const uid=i.user.id,u=user(g,uid);
  if(cooldown(u,"crime"))await i.reply({content:"⏳ You can start another mission <t:"+Math.ceil((Date.now()+cooldown(u,"crime"))/1000)+":R>.",ephemeral});
  else{const names={crime:"🗝️ Secret assignment",prank:"🎭 The great prank",courier:"📦 The missing parcel",vault:"🧩 Vault puzzle",museum:"🏛️ Museum mystery"},descs={crime:"A new opportunity has arrived. Follow the clues and discover what awaits you.",prank:"The festival is about to begin. Prepare a surprise and complete the challenges.",courier:"A sealed parcel must reach its destination. Follow the sender’s clues.",vault:"The old vault holds a riddle. Solve its clues to claim the prize.",museum:"An exhibit has gone missing. Investigate the clues and uncover the mystery."};const boss=Math.random()<0.12;const s=start(g,uid,"crime",boss?"🐉 The threshold guardian":names[i.commandName],boss?"A guardian appears and blocks the way. Complete its challenges to claim the reward.":descs[i.commandName],["sealed_letter","moonstone","starlight_relic"],boss?bossChallenges:(missionChallenges[i.commandName]||missionChallenges.crime));if(boss)s.boss=true;await i.reply({embeds:[sessionEmbed(s)],components:challengeRows(uid,s)});}
  return true;
 }
 const groupedRoots=new Set(["bank","craft","missions","market"]);
 const supportedRoots=new Set(["balance","inventory","wordgame","mine","archery","fish","gather","shop","buy","sell","daily","coin-leaderboard","market","bank","craft","missions","collection","use"]);
 if(!supportedRoots.has(i.commandName))return false;
 const group=groupedRoots.has(i.commandName)?i.commandName:null;
 const sub=i.options.getSubcommand(false)||i.commandName;
 const uid=i.user.id,u=user(g,uid);
 if(group==="bank"){
  if(sub==="balance")await i.reply({embeds:[embed("🏦 Bixie bank","**Wallet:** "+fmt(u.coins)+" Bolts\n**Bank:** "+fmt(u.bank)+" Bolts\n**Net worth:** "+fmt(u.coins+u.bank)+" Bolts.")],ephemeral});
  else{
   const amount=i.options.getInteger("amount");
   if(!Number.isSafeInteger(amount)||amount<1)await i.reply({content:"Enter a valid whole number.",ephemeral});
   else if(sub==="deposit"){
    if(amount>u.coins||amount>BANK_LIMIT-u.bank)await i.reply({content:"That amount exceeds your wallet balance or the bank limit.",ephemeral});
    else{u.coins-=amount;u.bank+=amount;u.bankHistory.unshift({type:"deposit",amount,at:Date.now()});u.bankHistory=u.bankHistory.slice(0,20);await i.reply({embeds:[embed("🏦 Deposit complete","You deposited **"+fmt(amount)+" Bolts**. Your bank balance is **"+fmt(u.bank)+" Bolts**.")],ephemeral});}
   }else if(amount>u.bank)await i.reply({content:"You do not have that many Bolts in the bank.",ephemeral});
   else{u.bank-=amount;u.coins+=amount;u.bankHistory.unshift({type:"withdraw",amount,at:Date.now()});u.bankHistory=u.bankHistory.slice(0,20);await i.reply({embeds:[embed("🏦 Withdrawal complete","You withdrew **"+fmt(amount)+" Bolts**. Your wallet balance is **"+fmt(u.coins)+" Bolts**.")],ephemeral});}
  }
  await save();return true;
 }
 if(group==="craft"){
  if(sub==="recipes"){
   const lines=Object.values(CRAFTING_RECIPES).map(r=>"**"+items[r.output].emoji+" "+items[r.output].name+"**\n"+Object.entries(r.materials).map(([id,n])=>n+" × "+items[id].name).join(" · ")+" · "+fmt(r.cost)+" Bolts");
   await i.reply({embeds:[embed("🧵 Recetario de Bixie",lines.join("\n\n"))],components:[economyCloseRow(uid)],ephemeral});
  }else{
   const recipe=CRAFTING_RECIPES[i.options.getString("recipe")];
   const missing=recipe?Object.entries(recipe.materials).filter(([id,n])=>(u.inventory[id]||[]).filter(s=>(s.condition||"normal")==="normal").reduce((sum,s)=>sum+(Number(s.amount)||0),0)<n):[];
   if(!recipe)await i.reply({content:"That recipe does not exist.",ephemeral});
   else if(missing.length||u.coins<recipe.cost){
    const lacking=missing.map(([id,n])=>{const have=(u.inventory[id]||[]).filter(s=>(s.condition||"normal")==="normal").reduce((sum,s)=>sum+(Number(s.amount)||0),0);return (n-have)+" × "+items[id].name;}).join(", ");
    await i.reply({content:"You are missing materials"+(lacking?": "+lacking:"")+(u.coins<recipe.cost?". You also need "+fmt(recipe.cost-u.coins)+" Bolts.":""),ephemeral});
   }else{
    for(const [id,n] of Object.entries(recipe.materials))for(let k=0;k<n;k++)take(u,id,"normal");
    u.coins-=recipe.cost;add(u,recipe.output);u.stats.crafted=(Number(u.stats.crafted)||0)+1;recordMissionProgress(u,"craft",1);
    await i.reply({embeds:[embed("✨ Crafting complete","You crafted "+items[recipe.output].emoji+" **"+items[recipe.output].name+"** for "+fmt(recipe.cost)+" Bolts.")]});
   }
  }
  await save();return true;
 }
 if(group==="missions"){
  refreshMissionPeriods(u);
  if(sub==="view")await i.reply({embeds:[embed("📜 Economy missions",missionSetText("Daily",u.missions.daily)+"\n\n"+missionSetText("Weekly",u.missions.weekly))],components:[economyCloseRow(uid)],ephemeral});
  else await i.reply({embeds:[embed("🎁 Mission reward",claimMissionReward(u,i.options.getString("period")))],ephemeral});
  await save();return true;
 }
 const n=group==="market"?"market":({info:"economy",daily:"coin-daily",leaderboard:"coin-leaderboard"}[sub]||sub);
 if(n==="economy")await i.reply({embeds:[embed("📖 Bixie economy","**Commands:** /balance · /inventory · /work list · /work apply · /work shift · /mine · /fish · /gather · /shop · /buy · /sell · /crime · /prank · /courier · /vault · /museum · /daily · /coin-leaderboard · /wordgame\n\n**Trabajos:** Maid, herrero, panadero, jardinero, mensajero, barista, bibliotecario, sastre y florista. Cada puesto tiene tareas propias; solo puedes tener uno activo.\n**Actividades:** minería por galerías, pesca por zonas, tiro con arco rúnico y recolección.\n**Herramientas:** pico, caña, bolsa y arco rúnico; todas admiten mejoras.\n**Eventos:** pueden aparecer sorpresas durante cada actividad. Configura intentos y frecuencia desde el dashboard.\n**Condiciones:** objetos normales, benditos y malditos.")],components:[economyCloseRow(uid)],ephemeral});
 else if(n==="balance")await i.reply({embeds:[embed("🪙 Your balance","Wallet: **"+fmt(u.coins)+" Bolts** · Bank: **"+fmt(u.bank)+" Bolts** · Net worth: **"+fmt(u.coins+u.bank)+" Bolts**.")]});
 else if(n==="inventory")await i.reply({embeds:[embed("🎒 Your inventory",inventoryText(u))],components:[economyCloseRow(uid)]});
 else if(n==="wordgame"){const q=[{question:"Which word can be made from L O M A?",options:["MALO","LOMA","AMOR"],correct:1},{question:"Which word is an anagram of ROMA?",options:["AMOR","MESA","LUNA"],correct:0}][Math.floor(Math.random()*2)];const ss=start(g,uid,"wordgame","🔤 Word game","Choose the correct answer.",[],[q]);await i.reply({embeds:[sessionEmbed(ss)],components:challengeRows(uid,ss)});}
 else if(n==="shop"){
  const listing=shopEmbedFor(i.options.getString("category")||"all");
  await i.reply({embeds:[listing.embed],components:shopComponentsFor(uid,listing.category),ephemeral});
 }
 else if(n==="buy"){const id=resolveEconomyItemId(i.options.getString("item")),it=id?items[id]:null;if(!it||RETIRED_HOUSING_ITEM_IDS.has(id)||!it.price||u.coins<it.price)await i.reply({content:"You cannot buy this item or you do not have enough coins.",ephemeral});else{u.coins-=it.price;add(u,id);await i.reply({embeds:[embed("🛍️ Purchase complete","You bought **"+it.name+"** for "+fmt(it.price)+" coins.")]});}}
 else if(n==="work"||n==="mine"||n==="fish"||n==="gather"||n==="archery"){
  const tool=n==="mine"?"rusty_pickaxe":n==="fish"?"willow_rod":n==="gather"?"canvas_bag":n==="archery"?"astral_bow":null;
  if(tool&&!count(u,tool))await i.reply({content:"You need "+items[tool].emoji+" **"+items[tool].name+"**. Find it in /shop.",ephemeral});
  else if(cooldown(u,n))await i.reply({content:"⏳ You can try again <t:"+Math.ceil((Date.now()+cooldown(u,n))/1000)+":R>.",ephemeral});
  else{
   const zone=i.options.getString("area")||(n==="mine"?"surface":"river");
    const title=n==="mine"?"⛏️ "+(miningZones[zone]||miningZones.surface).label:n==="fish"?"🎣 "+(fishingZones[zone]||fishingZones.river).label:n==="archery"?"🏹 Target range":"🌿 Whispering woods";
   const desc=n==="mine"?"Explore tunnels, identify mineral veins and collect ores of different rarities.":n==="fish"?"Elige el momento adecuado y descubre qué especies habitan esta zona.":n==="archery"?"Solve target patterns and earn medals and enchanted fragments.":"Find resources in the forest.";
   const pool=n==="mine"?(miningZones[zone]||miningZones.surface).pool:n==="fish"?(fishingZones[zone]||fishingZones.river).pool:n==="archery"?["target_medal","rune_fragment","moonstone"]:["forest_herb","sealed_letter","moonstone"];
   const raceMods=getRaceModifiers(uid);const event=actionEvents[n]&&Math.random()<Math.min(.75,(Number(config.guilds?.[g]?.eventChance??config.eventChance)||0.18)+(raceMods.eventChanceBonus||0));const boss=["fish","mine","archery"].includes(n)&&event;const ss=start(g,uid,n,boss?(n==="fish"?"🐋 Guardian of the depths":n==="mine"?"🪨 Crystal golem":"✨ Guardian of the targets"):event?actionEvents[n][0]:title,boss?"An ancient guardian appears. Complete its challenges to earn an extraordinary reward.":event?actionEvents[n][1]:desc,pool,boss?(n==="fish"?bossChallenges:n==="mine"?miningBossChallenges:archeryBossChallenges):(n==="fish"?fishingChallenges:n==="mine"?miningChallenges:n==="archery"?archeryChallenges:null));if(event)ss.event=true;if(boss)ss.boss=true;await i.reply({embeds:[sessionEmbed(ss)],components:challengeRows(uid,ss)});
  }
 }
 else if(n==="collection")await i.reply({embeds:[embed("🏅 Colecciones",collectionReport(u))],components:[economyCloseRow(uid)],ephemeral});
 else if(n==="use")await i.reply({embeds:[embed("🎒 Consumible",useEconomyItem(u,i.options.getString("item")))],ephemeral});
 else if(n==="sell"){
  const available=stacks(u).filter(stack=>items[stack.id]?.sell>0);
  if(!available.length)await i.reply({content:"You have no items to sell.",ephemeral});
  else await i.reply({embeds:[embed("💰 Vendedor ambulante","Select an item from your inventory. The vendor may refuse cursed items.")],components:sellComponentsFor(uid,u),ephemeral});
 }
 else if(n==="coin-daily"){const left=86400000-(Date.now()-u.dailyAt);if(left>0)await i.reply({content:"🎁 You have already claimed your reward. Return <t:"+Math.ceil((Date.now()+left)/1000)+":R>.",ephemeral});else{const coins=250+Math.floor(Math.random()*251);u.coins+=coins;u.dailyAt=Date.now();u.stats.dailyClaims++;let extra="";if(Math.random()<.04){extra="\n✨ "+reward(u,"starlight_relic");}await i.reply({embeds:[embed("🎁 Recompensa diaria","You received **"+fmt(coins)+" Bolts**."+extra)]});}}
 else if(n==="coin-leaderboard"){const a=Object.entries(state.globalUsers||{}).sort((x,y)=>(Number(y[1].coins)||0)+(Number(y[1].bank)||0)-((Number(x[1].coins)||0)+(Number(x[1].bank)||0))).slice(0,10);await i.reply({embeds:[embed("🏆 Economy leaderboard",a.map(([id,v],k)=>"**"+(k+1)+".** <@"+id+"> — "+fmt(v.coins)).join("\n")||"There is no data yet.")],components:[economyCloseRow(i.user.id)],ephemeral});}
 else if(n==="market"){if(group==="market"&&sub==="channel"){if(!i.guild)await i.reply({content:"This setting requires a server.",ephemeral});else if(!i.memberPermissions?.has(PermissionFlagsBits.ManageGuild))await i.reply({content:"You need the Manage Server permission.",ephemeral});else{const ch=i.options.getChannel("channel");guild(g).marketChannelId=ch.id;await i.reply({content:"✅ Market channel configured: "+ch,ephemeral});}}else{if(!i.guild){await i.reply({content:"The night market is only available inside a server.",ephemeral});return true;}const m=guild(g).market;if(!m||m.endsAt<Date.now())await i.reply({content:"🌙 The night market is closed. It may appear overnight.",ephemeral});else{const opts=m.stock.map(id=>({label:items[id].name,value:id,description:fmt(blackMarketPrice(id))+" monedas"}));await i.reply({embeds:[embed("🌑 Black market","The vendor will leave <t:"+Math.ceil(m.endsAt/1000)+":R>.")],components:[new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId("econ:"+uid+":blackmarket:select").setPlaceholder("Buy a rare item").addOptions(opts)),economyCloseRow(uid)],ephemeral});}}}
 await save();return true;
}

export async function handleEconomyPrefix(message,command,args=[]){
 const aliases=["balance","bal","inventory","inv","bag","wordgame","word","work","upgrade","boost","mine","minar","fish","pescar","archery","tiroarco","gather","recolectar","shop","tienda","buy","comprar","sell","vender","crime","crimen","prank","courier","vault","museum","econ-daily","coin-daily","economy","economia","market","mercado","economy-top","topmoney","coin-leaderboard","bank","banco","craft","fabricar","missions","misiones","collection","coleccion","use","usar","auction","subasta","subastas"];
 if(!aliases.includes(command))return false;
 const rawReply=message.reply.bind(message);
 const send=payload=>{
  let outgoing=typeof payload==="string"
   ? {embeds:[embed("🪙 Bixie • Economía",payload.slice(0,3900))]}
   : payload&&typeof payload==="object"&&typeof payload.content==="string"&&!payload.embeds
    ? (()=>{const {content,...rest}=payload;return {...rest,embeds:[embed("🪙 Bixie • Economía",String(content).slice(0,3900))]};})()
    : payload;
  const closeableCommands=new Set(["economy","economia","craft","fabricar","missions","misiones","collection","coleccion","inventory","inv","bag","shop","tienda","sell","vender","market","mercado","economy-top","topmoney","coin-leaderboard","work"]);
  if(closeableCommands.has(command)&&outgoing&&typeof outgoing==="object"){
   const components=[...(outgoing.components||[])];
   const hasClose=components.some(row=>(row.components||[]).some(component=>
    component.customId==="econ:"+uid+":close:x"||component.data?.custom_id==="econ:"+uid+":close:x"));
   if(!hasClose)components.push(economyCloseRow(uid));
   outgoing={...outgoing,components};
  }
  return rawReply(outgoing);
 };
  const activePrefix=message.guild?.id?getGuildPrefix(message.guild.id):"b;";
 const g=message.guild?.id||"dm",uid=message.author.id,u=user(g,uid);u.discordIdentity={username:String(message.author.username||""),globalName:String(message.author.globalName||message.author.username||""),avatarUrl:message.author.displayAvatarURL({size:128,extension:"png"})};
 if(["auction","subasta","subastas"].includes(command)){
  if(!message.guild?.id){await send("Auctions are only available inside a server.");return true;}
  const sub=(args[0]||"list").toLowerCase(),result=runAuctionCommand(g,uid,{sub,item:args[1],quantity:args[2]||1,startingPrice:args[3],durationMinutes:args[4]||60,auctionId:args[1],amount:args[2]});
  await save();await send({embeds:[embed("Server auctions",result)]});return true;
 }
 if(["economy","economia"].includes(command))await send([
  "📖 **Economía de Bixie**",
  "**Saldo e inventario:** "+activePrefix+"saldo · "+activePrefix+"inventario.",
  "**Banco global:** "+activePrefix+"banco saldo · "+activePrefix+"banco depositar CANTIDAD · "+activePrefix+"banco retirar CANTIDAD.",
  "**Empleos:** "+activePrefix+"trabajo listar · "+activePrefix+"trabajo solicitar PUESTO · "+activePrefix+"trabajo turno · "+activePrefix+"trabajo renunciar.",
  "**Actividades:** "+activePrefix+"minar · "+activePrefix+"pescar · "+activePrefix+"tiro-arco · "+activePrefix+"recolectar.",
  "**Tienda:** "+activePrefix+"tienda · "+activePrefix+"buy ID o nombre · "+activePrefix+"sell ID o nombre · "+activePrefix+"use ID.",
  "**Herramientas y ventajas:** "+activePrefix+"mejorar · "+activePrefix+"potenciadores.",
  "**Fabricación y misiones:** "+activePrefix+"fabricar recetas · "+activePrefix+"fabricar crear ID · "+activePrefix+"misiones · "+activePrefix+"misiones reclamar diaria/semanal.",
  "**Colecciones y aventuras:** "+activePrefix+"coleccion · "+activePrefix+"mision · "+activePrefix+"travesura · "+activePrefix+"encargo · "+activePrefix+"boveda · "+activePrefix+"museo."
 ].join("\n"))
 else if(["balance","bal"].includes(command))await send({embeds:[embed("🪙 Your balance","Wallet: **"+fmt(u.coins)+" Bolts** · Bank: **"+fmt(u.bank)+" Bolts** · Net worth: **"+fmt(u.coins+u.bank)+" Bolts**.")]});
 else if(["bank","banco"].includes(command)){
  const sub=(args[0]||"saldo").toLowerCase(),amount=Math.floor(Number(args[1]));
  if(["balance","saldo"].includes(sub))await send({embeds:[embed("🏦 Banco de Bixie","Billetera: **"+fmt(u.coins)+" Bolts**\nBanco: **"+fmt(u.bank)+" Bolts**\nPatrimonio: **"+fmt(u.coins+u.bank)+" Bolts**.")]});
  else if(["deposit","depositar"].includes(sub)){
   if(!Number.isSafeInteger(amount)||amount<1||amount>u.coins||amount>BANK_LIMIT-u.bank)await send("Indica una cantidad válida que no supere tu billetera ni el límite del banco.");
   else{u.coins-=amount;u.bank+=amount;u.bankHistory.unshift({type:"deposit",amount,at:Date.now()});u.bankHistory=u.bankHistory.slice(0,20);await send("🏦 Guardaste **"+fmt(amount)+" Bolts**.");}
  }else if(["withdraw","retirar"].includes(sub)){
   if(!Number.isSafeInteger(amount)||amount<1||amount>u.bank)await send("Indica una cantidad válida que no supere tu saldo bancario.");
   else{u.bank-=amount;u.coins+=amount;u.bankHistory.unshift({type:"withdraw",amount,at:Date.now()});u.bankHistory=u.bankHistory.slice(0,20);await send("🏦 Retiraste **"+fmt(amount)+" Bolts**.");}
  }else await send("Use b;bank balance, b;bank deposit AMOUNT or b;bank withdraw AMOUNT.");
 }
 else if(["craft","fabricar"].includes(command)){
  const sub=(args[0]||"").toLowerCase(),recipe=CRAFTING_RECIPES[args[1]];
  if(["list","recipes","recetas","listar"].includes(sub))await send("🧵 **Recipes**\n"+Object.entries(CRAFTING_RECIPES).map(([id,r])=>items[r.output].name+" — "+Object.entries(r.materials).map(([m,n])=>n+" × "+items[m].name).join(", ")+" + "+fmt(r.cost)+" Bolts").join("\n"));
  else if(["make","crear","fabricar"].includes(sub)){
   if(!recipe)await send("Enter a valid recipe. Use b;craft recipes.");
   else{
    const missing=Object.entries(recipe.materials).filter(([id,n])=>(u.inventory[id]||[]).filter(s=>(s.condition||"normal")==="normal").reduce((sum,s)=>sum+(Number(s.amount)||0),0)<n);
    if(missing.length||u.coins<recipe.cost)await send("You are missing materials or Bolts to craft "+items[recipe.output].name+".");
    else{for(const [id,n] of Object.entries(recipe.materials))for(let k=0;k<n;k++)take(u,id,"normal");u.coins-=recipe.cost;add(u,recipe.output);u.stats.crafted=(Number(u.stats.crafted)||0)+1;recordMissionProgress(u,"craft",1);await send("✨ Fabricaste **"+items[recipe.output].name+"**.");}
   }
  }else await send("Usa b;fabricar recetas o b;fabricar crear ID_RECETA.");
 }
 else if(["missions","misiones"].includes(command)){
  refreshMissionPeriods(u);
  if(["claim","reclamar"].includes((args[0]||"view").toLowerCase())){const period=(args[1]||"daily").toLowerCase();await send(claimMissionReward(u,["weekly","semanal","semanales"].includes(period)?"weekly":"daily"));}
  else await send({embeds:[embed("📜 Economy missions",missionSetText("Daily",u.missions.daily)+"\n\n"+missionSetText("Weekly",u.missions.weekly))]});
 }
 else if(["collection","coleccion"].includes(command))await send({embeds:[embed("🏅 Colecciones",collectionReport(u))]});
 else if(["use","usar"].includes(command))await send({embeds:[embed("🎒 Consumible",useEconomyItem(u,args.join(" ").toLowerCase()))]});
 else if(["inventory","inv","bag"].includes(command))await send({embeds:[embed("🎒 Your inventory",inventoryText(u))],components:[economyCloseRow(uid)]});
 else if(command==="upgrade"){await send(upgradeTool(u,(args[0]||"").toLowerCase()));}
  else if(command==="boost"){const target=(args[0]||"").toLowerCase();u.boosts||={};const id=target==="luck"?"lucky_bait":target==="fishing"?"glow_bait":target==="archery"?"focus_charm":null;if(!id)await send("Use b;boost luck, b;boost fishing or b;boost archery.");else if(!take(u,id,"normal"))await send("You are missing "+items[id].name+". You can find it in b;shop.");else{if(target==="luck")u.boosts.luckUntil=Date.now()+30*60*1000;else if(target==="archery")u.boosts.archeryUntil=Date.now()+30*60*1000;else u.boosts.fishUntil=Date.now()+30*60*1000;await send("✨ **"+items[id].name+"** activated for 30 minutes.");}}
  else if(command==="work"){
   const sub=(args[0]||"").toLowerCase(),id=(args[1]||"").toLowerCase(),now=Date.now();
   if(u.job&&now-Number(u.job.lastShiftAt||u.job.hiredAt||now)>=72*60*60*1000){u.job=null;u.jobExpired=true;}
   if(["","status","estado"].includes(sub)){
    if(!u.job)await send({embeds:[embed("💼 Employment status",u.jobExpired?"Your previous job ended due to inactivity. Use "+activePrefix+"work list to find another.":"You do not have a job yet. Use "+activePrefix+"work list to browse available positions.")],components:[economyCloseRow(uid)]});
    else if(!JOB_CATALOG[u.job.id])await send({embeds:[embed("💼 Position unavailable","Your saved position is no longer in the current catalogue. Use "+activePrefix+"work resign to leave it and "+activePrefix+"work list to choose another.")],components:[economyCloseRow(uid)]});
    else{const job=JOB_CATALOG[u.job.id],wait=cooldown(u,"work");await send({embeds:[embed("💼 Your current job",job.emoji+" **"+job.name+"**\n"+job.description+"\n\n💰 Pago por turno: **"+fmt(job.pay)+" Bolts**\n🎭 Ambiente: **"+job.risk+"**\n📊 Turnos: **"+(Number(u.job.shifts)||0)+"** · Combo: **"+(Number(u.job.combo)||0)+"**\n💌 Propinas acumuladas: **"+fmt(Number(u.job.tipsEarned)||0)+" Bolts**\n"+(wait?"⏳ Next shift in "+Math.ceil(wait/60000)+" min.":"✅ Puedes iniciar tu turno con "+activePrefix+"work shift."))],components:[economyCloseRow(uid)]});}
   }else if(["list","listar"].includes(sub)){const view=workCategoryMenu(uid,args[1]);await send(view);}
   else if(["apply","solicitar"].includes(sub)){const result=applyForJob(u,id);if(result.ok)await save();await send({embeds:[embed(result.title,result.message)],components:[economyCloseRow(uid)]});}
   else if(["resign","renunciar"].includes(sub)){if(!u.job)await send("💼 You do not have an active job.");else{const old=JOB_CATALOG[u.job.id]?.name||u.job.id;u.job=null;u.jobExpired=false;u.jobReapplyAt=now+12*60*60*1000;await send("📨 You resigned from **"+old+"**. You can choose another job <t:"+Math.ceil(u.jobReapplyAt/1000)+":R>.");}}
   else if(["shift","turno"].includes(sub)){if(!u.job)await send(u.jobExpired?"💼 Tu empleo anterior terminó por inactividad. Puedes solicitar otro con "+activePrefix+"work apply PUESTO.":"💼 You do not have a job. Use "+activePrefix+"work list to browse positions.");else if(!JOB_CATALOG[u.job.id])await send("Your saved position is no longer available. Use "+activePrefix+"work resign and apply for another one.");else if(cooldown(u,"work"))await send("⏳ Your next shift will be available <t:"+Math.ceil((now+cooldown(u,"work"))/1000)+":R>.");else{const ss=startWorkSession(g,uid,u);if(!ss)await send("I could not start the shift because your job is no longer available.");else await send({embeds:[sessionEmbed(ss)],components:challengeRows(uid,ss)});}}
   else await send("🧰 Use "+activePrefix+"work to view your job; "+activePrefix+"work list to browse positions; "+activePrefix+"work apply JOB to apply; "+activePrefix+"work shift to work; "+activePrefix+"work resign to resign.");
  }
 else if(["wordgame","word"].includes(command)){const q={question:"Which word is an anagram of ROMA?",options:["AMOR","MESA","LUNA"],correct:0};const ss=start(g,uid,"wordgame","🔤 Word game","Choose the correct answer. You have "+(config.guilds?.[g]?.attempts||3)+" attempts.",[],[q]);await send({embeds:[sessionEmbed(ss)],components:challengeRows(uid,ss)});}
 else if(["shop","tienda"].includes(command)){const categoryMap={todos:"all",herramientas:"tools",consumibles:"consumables",personalizacion:"cosmetics",personalización:"cosmetics",materiales:"materials",coleccionables:"collectibles",cajas:"crates"};const requested=(args[0]||"all").toLowerCase(),category=categoryMap[requested]||requested;const listing=shopEmbedFor(category);await send({embeds:[listing.embed],components:shopComponentsFor(uid,listing.category)});}
 else if(["buy","comprar"].includes(command)){const id=resolveEconomyItemId(args.join(" ")),it=id?items[id]:null;if(!id){const listing=shopEmbedFor("all");await send({embeds:[listing.embed],components:shopComponentsFor(uid,"all")});}else if(!it||RETIRED_HOUSING_ITEM_IDS.has(id)||!it.price)await send("That item is no longer available in the shop. Use b;shop to view the current catalogue.");else if(u.coins<it.price)await send("You do not have enough Bolts to buy **"+it.name+"**.");else{u.coins-=it.price;add(u,id);await send({embeds:[embed("🛍️ Purchase complete","You bought "+it.emoji+" **"+it.name+"** for **"+fmt(it.price)+" Bolts**. Your current balance is **"+fmt(u.coins)+" Bolts**.")]});}}
 else if(["sell","vender"].includes(command)){const query=args.join(" "),id=query?resolveEconomyItemId(query):null,available=stacks(u).filter(stack=>items[stack.id]?.sell>0&&(!query||stack.id===id));if(!available.length)await send(query&&!id?"I did not recognise that item. Use its numeric ID or name.":id?"You do not have that item available to sell.":"Your inventory does not contain any items the trader can buy.");else await send({embeds:[embed("💰 Vendedor ambulante",id?"Select the condition of the item you want to sell.":"Select an item from your inventory. The vendor may refuse cursed items.")],components:sellComponentsFor(uid,u,id)});}
 else if(["daily","econ-daily","coin-daily"].includes(command)){const left=86400000-(Date.now()-u.dailyAt);if(left>0)await send("🎁 Ya reclamaste tu recompensa diaria.");else{const coins=250+Math.floor(Math.random()*251);u.coins+=coins;u.dailyAt=Date.now();u.stats.dailyClaims++;await send("🎁 You received **"+fmt(coins)+" Bolts**.");}}
 else if(["market","mercado"].includes(command)){const m=guild(g).market;if(!m||m.endsAt<Date.now())await send("🌙 The temporary market is closed.");else{const opts=m.stock.map(id=>({label:items[id].name,value:id,description:fmt(blackMarketPrice(id))+" Bolts"}));await send({embeds:[embed("🌑 Black market","The vendor will leave <t:"+Math.ceil(m.endsAt/1000)+":R>. Elige un objeto.")],components:[new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId("econ:"+uid+":blackmarket:select").setPlaceholder("Buy a special item").addOptions(opts))]});}}
 else if(["economy-top","topmoney","coin-leaderboard"].includes(command)){const a=Object.entries(state.globalUsers||{}).sort((x,y)=>(Number(y[1].coins)||0)+(Number(y[1].bank)||0)-((Number(x[1].coins)||0)+(Number(x[1].bank)||0))).slice(0,10);await send({content:a.map(([id,v],k)=>(k+1)+". <@"+id+"> — "+fmt((Number(v.coins)||0)+(Number(v.bank)||0))+" Bolts").join("\n")||"There is no data yet.",components:[economyCloseRow(uid)]});}
 else {
  const type=["minar"].includes(command)?"mine":["pescar"].includes(command)?"fish":["tiroarco"].includes(command)?"archery":["recolectar"].includes(command)?"gather":["crime","crimen","prank","courier","vault","museum"].includes(command)?"crime":command;
  const tool=type==="mine"?"rusty_pickaxe":type==="fish"?"willow_rod":type==="gather"?"canvas_bag":type==="archery"?"astral_bow":null;
  if(tool&&!count(u,tool))await send("You need "+items[tool].emoji+" "+items[tool].name+". Find it in b;shop.");
  else if(cooldown(u,type))await send("⏳ This activity is still on cooldown.");
  else{
   const crime=command==="crimen"?"crime":command,names={crime:"🗝️ Secret assignment",prank:"🎭 The great prank",courier:"📦 The missing parcel",vault:"🧩 Vault puzzle",museum:"🏛️ Museum mystery"};
    const zone=args[0]||(type==="mine"?"surface":"river");const title=type==="mine"?"⛏️ "+(miningZones[zone]||miningZones.surface).label:type==="fish"?"🎣 "+(fishingZones[zone]||fishingZones.river).label:type==="archery"?"🏹 Target range":type==="gather"?"🌿 Whispering woods":names[crime]||names.crime;
   const job=args[0]||"maid",jobNames={maid:"Cleaner",blacksmith:"Blacksmith",baker:"Baker",gardener:"Gardener",courier:"Courier"},jobPools={maid:["sealed_letter","blue_flower","honey_bread"],blacksmith:["iron_ingot","silver_ore"],baker:["honey_bread","sealed_letter"],gardener:["blue_flower","forest_herb"],courier:["sealed_letter","parcel"]};
 const pool=type==="mine"?(miningZones[zone]||miningZones.surface).pool:type==="fish"?(fishingZones[zone]||fishingZones.river).pool:type==="archery"?["target_medal","rune_fragment","moonstone"]:type==="gather"?["forest_herb","sealed_letter","moonstone"]:["sealed_letter","moonstone","starlight_relic"];
const raceMods=getRaceModifiers(uid);const event=actionEvents[type]&&Math.random()<Math.min(.75,(Number(config.guilds?.[g]?.eventChance??config.eventChance)||0.18)+(raceMods.eventChanceBonus||0));
 const boss=(type==="crime"&&Math.random()<0.12)||(["fish","mine","archery"].includes(type)&&event);const ss=start(g,uid,type,boss?(type==="fish"?"🐋 Guardian of the depths":type==="mine"?"🪨 Crystal golem":type==="archery"?"✨ Guardian of the targets":"🐉 The threshold guardian"):event?actionEvents[type][0]:title,boss?"A guardian appears and blocks the way. Complete its challenges to claim the reward.":event?actionEvents[type][1]:"Complete the activity and earn rewards.",pool,boss?(type==="fish"?bossChallenges:type==="mine"?miningBossChallenges:archeryBossChallenges):(type==="crime"?(missionChallenges[crime]||missionChallenges.crime):type==="fish"?fishingChallenges:type==="mine"?miningChallenges:type==="archery"?archeryChallenges:null));
 if(event)ss.event=true;if(boss)ss.boss=true;
await send({embeds:[sessionEmbed(ss)],components:challengeRows(uid,ss)});
  }
 }
 await save();return true;
}

function economyDashboardCategoryRow(){return new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId("molly_dash_category").setPlaceholder("1 · Change dashboard section").addOptions([{label:"General",value:"general"},{label:"XP and ranks",value:"xp"},{label:"Community",value:"community"},{label:"Security and moderation",value:"security"},{label:"Tools",value:"tools"},{label:"Tickets",value:"tickets"},{label:"Economy",value:"economy",default:true},{label:"Slash commands · 1",value:"commands"},{label:"Slash commands · 2",value:"commands2"}]));}
function economyDashboardReturnRow(){return new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId("molly_dashboard_return:economy:welcome").setLabel("Back to dashboard").setStyle(ButtonStyle.Secondary));}
export async function handleEconomyDashboardInteraction(i){
 if(!i.customId?.startsWith("econ_dash_"))return false;
 if(!i.guild||!i.memberPermissions?.has(PermissionFlagsBits.ManageGuild)){
  await i.reply({content:"You need Manage Server to configure the economy.",ephemeral:true});return true;
 }
 const d=guild(i.guild.id);
 if(i.isStringSelectMenu()&&i.customId==="econ_dash_target"){
  const target=i.values[0];
  const embed= new EmbedBuilder().setColor(BIXIE_COLORS.brand).setTitle(getBixieSystemEmoji("economy", "🪙")+" Bixie · Your server economy")
   .setDescription("Choose whether the night market appears in your server and where its items are announced.\n\n**Market:** "+(config.market?.enabled?"Enabled":"Disabled")+"\n**Announcement channel:** "+(d.marketChannelId?"<#"+d.marketChannelId+">":"Not configured")+"\n**Schedule:** it may appear between 20:00 and 05:00 (Colombia time).").setFooter({text:"Bixie · Market settings"});
  const rows=[economyDashboardCategoryRow()];
  rows.push(new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId("econ_dash_game_settings").setLabel("Configure attempts and events").setStyle(ButtonStyle.Primary)));
  if(target==="market_channel")rows.push(new ActionRowBuilder().addComponents(new ChannelSelectMenuBuilder().setCustomId("econ_dash_channel").setPlaceholder("Select the announcement channel").setChannelTypes(ChannelType.GuildText)));
  rows.push(new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId("econ_dash_toggle_market").setLabel(config.market?.enabled?"Disable market":"Enable market").setStyle(config.market?.enabled?ButtonStyle.Danger:ButtonStyle.Success)));
  rows.push(economyDashboardReturnRow());
  await i.update({embeds:[embed],components:rows});return true;
 }
 if(i.isChannelSelectMenu()&&i.customId==="econ_dash_channel"){
  const ch=await i.guild.channels.fetch(i.values[0]).catch(()=>null);
  if(!ch?.isTextBased()||ch.type!==ChannelType.GuildText){await i.reply({content:"Select a valid text channel.",ephemeral:true});return true;}
  d.marketChannelId=ch.id;await save();
  await i.update({embeds:[new EmbedBuilder().setColor(BIXIE_COLORS.brand).setTitle(getBixieSystemEmoji("economy", "🪙")+" Bixie · Your server economy").setDescription("Night market channel: "+ch+"\nMarket: "+(config.market?.enabled?"Enabled":"Disabled"))],components:[economyDashboardCategoryRow(),new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId("econ_dash_toggle_market").setLabel(config.market?.enabled?"Disable market":"Enable market").setStyle(config.market?.enabled?ButtonStyle.Danger:ButtonStyle.Success)),economyDashboardReturnRow()]});return true;
 }
 if(i.isButton()&&i.customId==="econ_dash_game_settings"){
  const current=config.guilds?.[i.guild.id]||{attempts:3,eventChance:0.18};
  const values=await collectDashboardFields(i,[
   {key:"attempts",label:"attempts",maxLength:1,prompt:"Enter the number of attempts per activity (1 to 5). Current: "+(current.attempts||3)},
   {key:"eventChance",label:"probability",maxLength:2,prompt:"Enter the chance of random events as a percentage (5 to 50). Current: "+Math.round((current.eventChance??0.18)*100)}
  ]);
  if(!values)return true;
  const attempts=Number(values.attempts),chance=Number(values.eventChance);
  if(!Number.isInteger(attempts)||attempts<1||attempts>5||!Number.isFinite(chance)||chance<5||chance>50){await i.followUp({content:"Use between 1 and 5 attempts and an event probability between 5 and 50.",ephemeral:true}).catch(()=>{});return true;}
  config.guilds||={};config.guilds[i.guild.id]={attempts,eventChance:chance/100};await saveConfig();
  await i.followUp({content:"Saved: "+attempts+" attempts and a "+chance+"% chance of random events.",ephemeral:true}).catch(()=>{});return true;
 }
 if(i.isButton()&&i.customId==="econ_dash_toggle_market"){
  config.market ||= {...defaultConfig.market};config.market.enabled=!config.market.enabled;await saveConfig();
  await i.update({embeds:[new EmbedBuilder().setColor(BIXIE_COLORS.brand).setTitle(getBixieSystemEmoji("economy", "🪙")+" Bixie · Your server economy").setDescription("Night market: **"+(config.market.enabled?"Enabled":"Disabled")+"**\nChannel: "+(d.marketChannelId?"<#"+d.marketChannelId+">":"Not configured"))],components:[economyDashboardCategoryRow(),new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId("econ_dash_toggle_market").setLabel(config.market.enabled?"Disable market":"Enable market").setStyle(config.market.enabled?ButtonStyle.Danger:ButtonStyle.Success)),economyDashboardReturnRow()]});return true;
 }
 return false;
}

export async function handleEconomyComponent(i){
 if(!i.customId?.startsWith("econ:"))return false;
 const ephemeral=i.context!==1;
 const [,uid,action,value]=i.customId.split(":");
 if(i.user.id!==uid){await i.reply({content:"This menu belongs to someone else.",ephemeral});return true;}
 const g=i.guildId||"dm",u=user(g,uid),serverState=i.guild?guild(g):null;
 if(i.isStringSelectMenu()){
  const val=i.values[0];
  if(action==="shopcategory"){
   const listing=shopEmbedFor(val);
   await i.update({embeds:[listing.embed],components:shopComponentsFor(uid,listing.category)});
   return true;
  }
  if(action==="workcategory"){
   const view=workCategoryMenu(uid,val);
   await i.update({embeds:view.embeds,components:view.components});
   return true;
  }
  if(action==="workapply"){
   const result=applyForJob(u,val);
   if(result.ok)await save();
   await i.update({embeds:[embed(result.title,result.message)],components:[economyCloseRow(uid)]});
   return true;
  }
  if(action==="buy"){const it=items[val];if(!it||RETIRED_HOUSING_ITEM_IDS.has(val)||!it.price||u.coins<it.price){await i.reply({content:"You cannot buy this item or you do not have enough coins.",ephemeral});return true;}u.coins-=it.price;add(u,val);await i.update({embeds:[embed("🛍️ Purchase complete","You bought **"+it.name+"**.")],components:[]});}
  else if(action==="sell"){const [id,c]=val.split(":");if(c==="cursed"&&Math.random()<.45){await i.update({embeds:[embed("🧤 Offer declined","“No, thank you. That item brings bad luck.”")],components:[]});return true;}if(!take(u,id,c)){await i.reply({content:"That item is no longer available.",ephemeral});return true;}const v=price(items[id].sell,c);u.coins+=v;u.stats.sold++;recordMissionProgress(u,"sell",1);await i.update({embeds:[embed("🤝 Deal complete",merchantComment(id,c)+"\nYou sold "+items[id].name+conditionName(c)+" for **"+fmt(v)+" coins**.")] ,components:[]});}
  else if(action==="blackmarket"){const m=serverState?.market,it=items[val],v=blackMarketPrice(val);if(!m||m.endsAt<Date.now()||!m.stock.includes(val)){await i.reply({content:"The seller has left or that item has sold out.",ephemeral});return true;}if(u.coins<v){await i.reply({content:"You do not have enough coins.",ephemeral});return true;}u.coins-=v;add(u,val);m.stock=m.stock.filter(x=>x!==val);await i.update({embeds:[embed("🌑 Special purchase","You got **"+it.name+"** for "+fmt(v)+" coins.")] ,components:[]});}
  await save();return true;
 }
 if(i.isButton()&&(action==="close"||action==="bagexit")){if(action==="close"){const sessionKey=(i.guildId||"dm")+":"+uid;if(sessions.get(sessionKey)?.type==="work")sessions.delete(sessionKey);}await i.deferUpdate();await i.message.delete().catch(()=>i.editReply({content:action==="bagexit"?"🎒 Inventory closed.":"Menu closed.",embeds:[],components:[]}).catch(()=>{}));return true;}
 if(i.isButton()&&(action==="step"||action==="letter"||action==="sequence")){
  const sessionKey=(i.guildId||"dm")+":"+uid,s=sessions.get(sessionKey);
  if(!s||Date.now()-s.createdAt>180000){sessions.delete(sessionKey);await i.reply({content:"⏱️ The activity has expired. Start another whenever you like.",ephemeral});return true;}
  if(s.type==="work"&&(!u.job||u.job.id!==s.jobId||!JOB_CATALOG[s.jobId])){sessions.delete(sessionKey);await i.update({embeds:[embed("Shift cancelled","The job linked to this activity no longer matches your current position. Start a new shift using /work or b;work shift.")],components:[]});return true;}
  if(action==="letter"){
   const index=Number(value),letter=s.letterOptions?.[index];
   if(typeof letter!=="string"){await i.reply({content:"🔤 That letter is no longer available.",ephemeral});return true;}
   if(letter===s.word[s.letterProgress]){s.letterProgress++;s.score++;s.notice="✅ Good choice. Keep building the word.";}
   else{s.lives--;s.notice="↩️ That letter does not continue the word. Try again.";}
   if(s.lives<=0){sessions.delete(sessionKey);if(u.job)u.job.combo=0;setCooldown(u,"work");await save();await i.update({embeds:[embed("🔤 Turno incompleto","You ran out of attempts. You did not lose any Bolts; you can try again after your break.")],components:[]});return true;}
   if(s.letterProgress<s.word.length){await i.update({embeds:[sessionEmbed(s)],components:challengeRows(uid,s)});return true;}
   sessions.delete(sessionKey);s.score=3;
  }else if(action==="sequence"){
   if(value==="start"){s.phase="input";s.step=0;s.score=0;s.notice="";await i.update({embeds:[sessionEmbed(s)],components:challengeRows(uid,s)});return true;}
   if(s.phase!=="input"){await i.reply({content:"👀 Primero memoriza la secuencia.",ephemeral});return true;}
   const expected=s.sequence?.[s.step]?.value;
   if(value!==expected){s.lives--;s.step=0;s.score=0;s.notice="↩️ La secuencia no coincide. Empieza de nuevo; te quedan "+s.lives+" intentos.";}
   else{s.step++;s.score++;s.notice="";}
   if(s.lives<=0){sessions.delete(sessionKey);if(u.job)u.job.combo=0;setCooldown(u,"work");await save();await i.update({embeds:[embed("🧠 Secuencia incompleta","You ran out of attempts. You did not lose any Bolts; you can try again after your break.")],components:[]});return true;}
   if(s.step<s.sequence.length){await i.update({embeds:[sessionEmbed(s)],components:challengeRows(uid,s)});return true;}
   sessions.delete(sessionKey);s.score=3;
  }else if(s.challenge){
   const q=s.challenge[s.step];if(value===String.fromCharCode(97+q.correct)){s.score++;if(q.tip===true)s.tipEarned=true;}else s.lives--;s.step++;
   if(s.lives<=0){sessions.delete(sessionKey);if(s.type==="work"&&u.job)u.job.combo=0;if(s.type!=="wordgame"){setCooldown(u,s.type);await save();}await i.update({embeds:[embed("💤 Se terminaron los intentos","You did not complete the challenge. You can try again!")],components:[]});return true;}
   if(s.step<s.challenge.length){await i.update({embeds:[sessionEmbed(s)],components:challengeRows(uid,s)});return true;}
   sessions.delete(sessionKey);
   if(s.score<(s.type==="wordgame"?1:2)){if(s.type==="work"&&u.job)u.job.combo=0;if(s.type!=="wordgame"){setCooldown(u,s.type);await save();}await i.update({embeds:[embed("🔤 Almost","You did not get the right answer. Better luck next time!")],components:[]});return true;}
   if(s.type==="wordgame"){await i.update({embeds:[embed("🎉 Correct!","Well done! You solved the word game.")],components:[]});return true;}
  }else{
   if(value===s.sequence[s.step])s.score++;else s.lives--;s.step++;
   if(s.lives<=0){sessions.delete(sessionKey);if(s.type==="work"&&u.job)u.job.combo=0;setCooldown(u,s.type);await save();await i.update({embeds:[embed("🌧️ Event failed","The event ended without a reward. Better luck next time!")],components:[]});return true;}
   if(s.step<3){await i.update({embeds:[sessionEmbed(s)],components:challengeRows(uid,s)});return true;}
   sessions.delete(sessionKey);
   if(s.score<2){if(s.type==="work"&&u.job)u.job.combo=0;setCooldown(u,s.type);await save();await i.update({embeds:[embed("🌧️ Activity complete","You did not find an item this time. You can try again when the cooldown ends.")],components:[]});return true;}
  }
  const id=chooseReward(s,u);let desc="Conseguiste "+reward(u,id)+".";if(s.type!=="wordgame")recordMissionProgress(u,s.type==="work"?"work":"activity",1);let essenceFound=0;if(["work","mine","fish","gather","archery","crime"].includes(s.type)&&Math.random()<0.08){essenceFound=1+Math.floor(Math.random()*3);await awardRaceEssence(u.userId,essenceFound);desc+="\n✨ ¡Hallazgo poco común! Encontraste **"+essenceFound+" de esencia** durante la actividad.";}const raceMods=getRaceModifiers(u.userId),activityMultiplier=raceMods.activityMultipliers?.[s.type]||1,eventMultiplier=s.event?(raceMods.eventRewardMultiplier||1):1;if(s.boss){const bossCoins=Math.round(300*eventMultiplier*activityMultiplier*economyRewardMultiplier(u));u.coins+=bossCoins;desc+="\n🏆 Derrotaste al minijefe y recibiste **"+fmt(bossCoins)+" Bolts extra**.";}if(Math.random()<0.10){const box=Math.random()<0.5?"supply_crate":"mystery_crate";add(u,box);desc+="\n📦 Además encontraste una caja: **"+items[box].name+"**. Usa b;usar mystery_crate para abrirla.";}if(s.type==="work"){if(u.job&&u.job.id===s.jobId){const job=JOB_CATALOG[s.jobId],fixedPay=Number(job?.pay)||120;u.job.combo=s.score===3?(Number(u.job.combo)||0)+1:0;const comboBonus=Math.min(25,u.job.combo*5),raceBonus=getRaceModifiers(u.userId).payMultiplier,regularPay=Math.round(fixedPay*(1+comboBonus/100)*raceBonus*economyRewardMultiplier(u)),tipPay=s.tipEarned?Math.round(fixedPay*0.18):0,pay=regularPay+tipPay;u.coins+=pay;u.stats.jobs++;u.job.lastShiftAt=Date.now();u.job.shifts=(Number(u.job.shifts)||0)+1;u.jobExpired=false;u.job.tipsEarned=(Number(u.job.tipsEarned)||0)+tipPay;desc+="\n💼 Pago del turno: **"+fmt(regularPay)+" Bolts** · combo: **"+u.job.combo+"** (+"+comboBonus+"%)."+(tipPay?"\n💌 ¡Conseguiste una propina de **"+fmt(tipPay)+" Bolts**!":"\n💌 Esta vez no cayó propina; quizá la próxima.")+"\n🪙 Total recibido: **"+fmt(pay)+" Bolts**.";}setCooldown(u,"work");}if(["mine","fish","gather","archery","crime"].includes(s.type)){const basePay={mine:45,fish:52,gather:35,archery:45,crime:70}[s.type],activityPay=Math.round(basePay*activityMultiplier*eventMultiplier*economyRewardMultiplier(u));u.coins+=activityPay;desc+="\n🪙 Recompensa de actividad: **"+fmt(activityPay)+" Bolts** (incluye tu bonificación racial).";}if(s.type==="mine"){u.stats.mined++;setCooldown(u,"mine");}if(s.type==="fish"){u.stats.fished++;setCooldown(u,"fish");}if(s.type==="gather"){u.stats.gathered++;setCooldown(u,"gather");}if(s.type==="archery"){u.stats.archery=(Number(u.stats.archery)||0)+1;setCooldown(u,"archery");}if(s.type==="crime"){u.stats.crimes++;setCooldown(u,"crime");}
  await save();await i.update({embeds:[embed("🎉 Actividad completada",desc)],components:[]});return true;
 }
 return true;
}

export function getGlobalEconomyProfile(userId) {
 const u=state.globalUsers?.[String(userId)];
 if(!u)return null;
 return {coins:Number(u.coins)||0,bank:Number(u.bank)||0,totalCoins:(Number(u.coins)||0)+(Number(u.bank)||0),items:stacks(u).reduce((sum,item)=>sum+item.amount,0),jobs:Number(u.stats?.jobs)||0,mined:Number(u.stats?.mined)||0,fished:Number(u.stats?.fished)||0,gathered:Number(u.stats?.gathered)||0,adventures:Number(u.stats?.crimes)||0,archery:Number(u.stats?.archery)||0,job:u.job?{id:u.job.id,name:JOB_CATALOG[u.job.id]?.name||u.job.id,emoji:JOB_CATALOG[u.job.id]?.emoji||"💼",risk:JOB_CATALOG[u.job.id]?.risk||"Tranquilo",pay:Number(JOB_CATALOG[u.job.id]?.pay)||0,tipsEarned:Number(u.job.tipsEarned)||0,shifts:Number(u.job.shifts)||0,combo:Number(u.job.combo)||0,lastShiftAt:Number(u.job.lastShiftAt)||0}:null,dailyClaims:Number(u.stats?.dailyClaims)||0,sold:Number(u.stats?.sold)||0};
}
export function getGlobalEconomyRank(userId) {
 const wallets=Object.values(state.globalUsers||{});
 const target=state.globalUsers?.[String(userId)];
 if(!target)return null;
 const total=wallet=>(Number(wallet?.coins)||0)+(Number(wallet?.bank)||0);
 const targetTotal=total(target);
 return {rank:1+wallets.filter(wallet=>total(wallet)>targetTotal).length,total:wallets.length};
}
export function getGlobalEconomyLeaderboard(limit=10) {
 return Object.entries(state.globalUsers||{}).map(([userId,wallet])=>({userId,coins:(Number(wallet.coins)||0)+(Number(wallet.bank)||0),availableCoins:Number(wallet.coins)||0,bank:Number(wallet.bank)||0,name:wallet.discordIdentity?.globalName||wallet.discordIdentity?.username||"",username:wallet.discordIdentity?.username||"",avatarUrl:wallet.discordIdentity?.avatarUrl||""})).sort((a,b)=>b.coins-a.coins).slice(0,Math.max(1,Math.min(50,Number(limit)||10)));
}
export async function recordGlobalEconomyIdentity(discordUser) {
 if(!discordUser?.id)return false;
 const wallet=state.globalUsers?.[String(discordUser.id)];
 if(!wallet)return false;
 let avatarUrl="";try{avatarUrl=discordUser.displayAvatarURL({size:128,extension:"png"});}catch{}
 const identity={username:String(discordUser.username||""),globalName:String(discordUser.globalName||discordUser.username||""),avatarUrl};
 if(JSON.stringify(wallet.discordIdentity||{})===JSON.stringify(identity))return false;
 wallet.discordIdentity=identity;await save();return true;
}
export function getEconomyProfileSummary(guildId, userId) {
 const u=user(guildId,userId);
 return {
  coins:u.coins,
  bank:u.bank,
  totalCoins:u.coins+u.bank,
  items:stacks(u).reduce((sum,item)=>sum+item.amount,0),
  jobs:Number(u.stats.jobs)||0,
  mined:Number(u.stats.mined)||0,
  fished:Number(u.stats.fished)||0,
  gathered:Number(u.stats.gathered)||0,
   archery:Number(u.stats.archery)||0,
   job:u.job?{id:u.job.id,shifts:Number(u.job.shifts)||0,lastShiftAt:Number(u.job.lastShiftAt)||0}:null,
  adventures:Number(u.stats.crimes)||0,
  dailyClaims:Number(u.stats.dailyClaims)||0,
  sold:Number(u.stats.sold)||0
 };
}

export function stopEconomyEvents(){if(globalThis.__mollyEconomyTimer){clearInterval(globalThis.__mollyEconomyTimer);globalThis.__mollyEconomyTimer=null;}}

export function startEconomyEvents(client){
 if(globalThis.__mollyEconomyTimer)clearInterval(globalThis.__mollyEconomyTimer);
 globalThis.__mollyEconomyTimer=setInterval(async()=>{
  const hour=Number(new Intl.DateTimeFormat("en-US",{timeZone:"America/Bogota",hour:"2-digit",hourCycle:"h23"}).format(new Date()));
  let expired=false;
  for(const wallet of Object.values(state.globalUsers||{})){if(wallet.job&&Date.now()-Number(wallet.job.lastShiftAt||wallet.job.hiredAt||Date.now())>=72*60*60*1000){wallet.job=null;wallet.jobExpired=true;expired=true;}}
  if(expired)await save();
  let auctionsSettled=false;
  for(const server of client.guilds.cache.values())if(settleExpiredAuctions(server.id))auctionsSettled=true;
  if(auctionsSettled)await save();
  if(hour<20&&hour>=5)return;
  for(const g of client.guilds.cache.values()){
   const d=guild(g.id);if(d.market&&d.market.endsAt<=Date.now()){d.market=null;await save();}
   if(!config.market?.enabled||!d.marketChannelId||d.market||Date.now()-d.lastMarketCheck<600000)continue;
   d.lastMarketCheck=Date.now();if(Math.random()>(config.market?.chancePerCheck??.002))continue;
   const ch=await g.channels.fetch(d.marketChannelId).catch(()=>null);if(!ch?.isTextBased())continue;
   const stock=["mystery_crate","moonstone","lucky_charm","starlight_relic","cracked_crown","moon_lantern","fox_mask","lunar_profile_frame","starry_background","sakura_hairpin"].sort(()=>Math.random()-.5).slice(0,4);
   d.market={endsAt:Date.now()+300000,stock};await save();
   await ch.send({embeds:[embed("🌑 The temporary market has arrived!","A mysterious seller has arrived. You have **5 minutes** before they disappear. Use /market view.")] }).catch(()=>{});
   setTimeout(async()=>{const current=guild(g.id);if(current.market&&current.market.endsAt<=Date.now()){current.market=null;await save();}},300000);
  }
 },60000);
}
