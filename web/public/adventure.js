(() => {
  "use strict";

  const $ = id => document.getElementById(id);
  const canvas = $("adventure-canvas");
  const gameFrame=canvas?.closest(".game-column");
  const ctx = canvas?.getContext("2d");
  if (!canvas || !ctx) return;

  const WIDTH = canvas.width;
  const HEIGHT = canvas.height;
  const GROUND = 466;
  const ROOM_WIDTH = 1280;
  const WORLD_WIDTH = ROOM_WIDTH;
  const SAVE_KEY = "bixie-adventure-practice-v1";
  const SETTINGS_KEY = "bixie-adventure-practice-settings-v1";
  const MAX_HEARTS = 5;
  const MAX_AMULET_NOTCHES = 10;
  const PRACTICE_NPC_X = 1140;
  const PRACTICE_BOSS_X = 965;
  const PRACTICE_BOSS_ID = "practice-vigia";
  const SKILLS = Object.freeze({
    jump: { name: "Salto ligero", icon: "🪽", description: "Salta sobre obstáculos y plataformas." },
    listen: { name: "Oído atento", icon: "🎐", description: "Reconoce ecos y señales escondidas." },
    inspect: { name: "Mirada curiosa", icon: "🔎", description: "Descubre símbolos y mecanismos." },
    doubleJump: { name: "Doble salto", icon: "✨", description: "Vuelve a saltar en el aire para alcanzar lugares altos." },
    dash: { name: "Impulso", icon: "💨", description: "Cruza senderos breves con una ráfaga rápida." },
    glide: { name: "Planeo", icon: "🪶", description: "Mantén el salto para flotar y cruzar distancias." },
    light: { name: "Luz de luciérnaga", icon: "💡", description: "Ilumina caminos y revela objetos ocultos." },
    climb: { name: "Escalada serena", icon: "🧗", description: "Sube por paredes marcadas y raíces especiales." },
    windStep: { name: "Paso del viento", icon: "🌪️", description: "Cruza corrientes y alcanza plataformas lejanas." }
  });

  const AREAS = Object.freeze([{
    id:"bosque",name:"Campo de pruebas",emoji:"🧪",weather:"Arena de entrenamiento",
    sky:["#172344","#293b59","#526f79"],far:"#334d5c",near:"#233e4b",ground:"#263e48",accent:"#b9e8c7",
    intro:"",memory:"",ally:{id:"",name:"",icon:"",text:""},
    boss:{id:PRACTICE_BOSS_ID,name:"Vigía del Claro",icon:"🌿",intro:"Un antiguo guardián del bosque despierta entre raíces y campanas.",reward:null,phases:[{name:"Semillas de eco"},{name:"Raíces ascendentes"},{name:"Tormenta del claro"}]},
    allyX:null,pageX:null,bossX:null,required:0,orbs:[],platforms:[],particles:"fireflies",mechanic:"none"
  }]);

  const ROOM_BLUEPRINTS=Object.freeze({
    bosque:[
      {style:"forest-clearing",ground:[[0,466,360],[430,466,360],[870,466,410]],platforms:[[205,382,140],[397,325,150],[645,374,145],[930,312,165]],orbs:[[245,338],[708,326]],enemySpots:[315,740],allyX:650,objects:[{type:"cabin",id:"bosque-cabin",x:145},{type:"chest",id:"bosque-chest-0",x:1055,reward:"heartPotion"}]},
      {style:"root-gallery",ground:[[0,466,270],[345,466,360],[790,466,490]],platforms:[[145,390,120],[330,335,155],[555,280,145],[760,360,165],[1005,315,150]],orbs:[[395,293],[855,318]],enemySpots:[390,905,1060],pageX:660,objects:[{type:"crate",id:"bosque-crate-0",x:455},{type:"chest",id:"bosque-chest-1",x:1020,reward:"bellCharge"}]},
      {style:"bell-sanctum",ground:[[0,466,320],[395,466,355],[830,466,450]],platforms:[[175,392,145],[385,345,135],[595,292,155],[825,350,150],[1015,300,145]],orbs:[[365,305],[755,310]],enemySpots:[300,600,845],bossX:1055,objects:[{type:"crate",id:"bosque-crate-1",x:440},{type:"crate",id:"bosque-crate-2",x:890}]}
    ],
    ruinas:[
      {style:"clockwork-courtyard",ground:[[0,466,390],[470,466,330],[870,466,410]],platforms:[[180,375,135],[390,310,155],[635,360,145],[895,295,160]],orbs:[[250,326],[720,305]],enemySpots:[320,760],allyX:665,objects:[{type:"shrine",id:"ruinas-shrine",x:145},{type:"chest",id:"ruinas-chest-0",x:1050,reward:"heartPotion"}]},
      {style:"pendulum-hall",ground:[[0,466,285],[365,466,350],[805,466,475]],platforms:[[110,390,130],[305,333,150],[535,280,150],[755,345,150],[995,300,160]],orbs:[[400,295],[870,278]],enemySpots:[380,880,1070],pageX:655,objects:[{type:"crate",id:"ruinas-crate-0",x:460},{type:"chest",id:"ruinas-chest-1",x:1035,reward:"bellCharge"}]},
      {style:"clockmaker-vault",ground:[[0,466,335],[420,466,340],[840,466,440]],platforms:[[155,385,145],[365,325,150],[590,275,160],[815,340,155],[1020,285,145]],orbs:[[330,288],[760,300]],enemySpots:[300,610,845],bossX:1050,objects:[{type:"crate",id:"ruinas-crate-1",x:430},{type:"crate",id:"ruinas-crate-2",x:900}]}
    ],
    cantera:[
      {style:"crystal-mouth",ground:[[0,466,330],[410,466,360],[850,466,430]],platforms:[[150,385,145],[360,325,155],[590,365,145],[820,305,150],[1020,355,135]],orbs:[[260,335],[725,270]],enemySpots:[270,900],allyX:665,objects:[{type:"shrine",id:"cantera-shrine",x:145},{type:"chest",id:"cantera-chest-0",x:1050,reward:"heartPotion"}]},
      {style:"prism-galleries",ground:[[0,466,275],[355,466,390],[825,466,455]],platforms:[[100,390,135],[300,330,155],[535,275,150],[760,355,160],[1010,300,160]],orbs:[[395,292],[875,268]],enemySpots:[360,860,1080],pageX:650,mechanic:"dashWall",mechanicX:640,objects:[{type:"crate",id:"cantera-crate-0",x:465},{type:"chest",id:"cantera-chest-1",x:1030,reward:"bellCharge"}]},
      {style:"echo-cathedral",ground:[[0,466,340],[425,466,330],[835,466,445]],platforms:[[175,390,135],[380,330,140],[590,275,155],[800,345,145],[1025,285,150]],orbs:[[355,290],[770,295]],enemySpots:[305,620,865],bossX:1050,objects:[{type:"crate",id:"cantera-crate-1",x:425},{type:"crate",id:"cantera-crate-2",x:900}]}
    ],
    lago:[
      {style:"mirror-shore",ground:[[0,466,310],[390,466,385],[860,466,420]],platforms:[[140,380,145],[355,320,150],[585,360,150],[820,300,155],[1040,350,135]],orbs:[[245,325],[715,280]],enemySpots:[250,920],allyX:660,objects:[{type:"shrine",id:"lago-shrine",x:145},{type:"chest",id:"lago-chest-0",x:1050,reward:"heartPotion"}]},
      {style:"floating-isles",ground:[[0,466,260],[365,466,285],[760,466,520]],platforms:[[105,392,130],[300,340,140],[500,285,145],[705,345,145],[930,295,155],[1090,365,120]],orbs:[[420,246],[870,260]],enemySpots:[370,830,1080],pageX:650,mechanic:"glideGap",mechanicX:640,objects:[{type:"crate",id:"lago-crate-0",x:460},{type:"chest",id:"lago-chest-1",x:1035,reward:"bellCharge"}]},
      {style:"tide-dome",ground:[[0,466,330],[415,466,345],[850,466,430]],platforms:[[150,385,150],[365,320,145],[585,270,155],[810,340,150],[1020,285,145]],orbs:[[340,285],[785,285]],enemySpots:[310,630,875],bossX:1050,objects:[{type:"crate",id:"lago-crate-1",x:440},{type:"crate",id:"lago-crate-2",x:910}]}
    ],
    jardin:[
      {style:"petal-terrace",ground:[[0,466,360],[440,466,330],[850,466,430]],platforms:[[170,380,145],[375,320,150],[610,365,145],[835,300,160],[1045,350,130]],orbs:[[255,325],[735,275]],enemySpots:[320,700],allyX:660,objects:[{type:"shrine",id:"jardin-shrine",x:145},{type:"chest",id:"jardin-chest-0",x:1050,reward:"heartPotion"}]},
      {style:"hanging-greenhouse",ground:[[0,466,270],[350,466,370],[800,466,480]],platforms:[[115,385,135],[310,330,150],[535,275,150],[755,340,155],[990,290,160]],orbs:[[405,290],[870,255]],enemySpots:[360,845,1070],pageX:650,mechanic:"darkBridge",mechanicX:760,objects:[{type:"crate",id:"jardin-crate-0",x:460},{type:"chest",id:"jardin-chest-1",x:1030,reward:"bellCharge"}]},
      {style:"pollen-sanctuary",ground:[[0,466,320],[405,466,365],[850,466,430]],platforms:[[155,385,145],[370,325,150],[595,275,155],[825,340,150],[1030,290,145]],orbs:[[355,292],[780,285]],enemySpots:[310,625,875],bossX:1050,objects:[{type:"crate",id:"jardin-crate-1",x:430},{type:"crate",id:"jardin-crate-2",x:910}]}
    ],
    torre:[
      {style:"wind-foundation",ground:[[0,466,340],[420,466,350],[850,466,430]],platforms:[[155,390,140],[365,330,155],[600,370,145],[825,305,150],[1030,350,145]],orbs:[[245,335],[720,280]],enemySpots:[285,700],allyX:660,objects:[{type:"shrine",id:"torre-shrine",x:145},{type:"chest",id:"torre-chest-0",x:1050,reward:"heartPotion"}]},
      {style:"wind-stairwell",ground:[[0,466,270],[350,466,390],[820,466,460]],platforms:[[110,390,140],[315,330,150],[545,270,150],[770,335,155],[1005,285,150]],orbs:[[410,280],[875,250]],enemySpots:[370,850,1080],pageX:650,mechanic:"vine",mechanicX:650,objects:[{type:"crate",id:"torre-crate-0",x:470},{type:"chest",id:"torre-chest-1",x:1030,reward:"bellCharge"}]},
      {style:"storm-observatory",ground:[[0,466,330],[410,466,350],[840,466,440]],platforms:[[160,385,140],[375,325,145],[595,270,155],[815,340,155],[1030,285,150]],orbs:[[350,285],[785,280]],enemySpots:[315,630,865],bossX:1050,objects:[{type:"crate",id:"torre-crate-1",x:435},{type:"crate",id:"torre-crate-2",x:900}]}
    ],
    palacio:[
      {style:"dawn-atrium",ground:[[0,466,365],[445,466,345],[865,466,415]],platforms:[[185,385,145],[395,325,155],[630,365,145],[855,305,160],[1055,350,130]],orbs:[[255,330],[745,280]],enemySpots:[325,700],allyX:665,objects:[{type:"shrine",id:"palacio-shrine",x:145},{type:"chest",id:"palacio-chest-0",x:1050,reward:"heartPotion"}]},
      {style:"mirror-gallery",ground:[[0,466,275],[350,466,390],[820,466,460]],platforms:[[110,390,135],[310,330,155],[540,275,150],[765,340,160],[1000,290,160]],orbs:[[410,282],[870,255]],enemySpots:[360,850,1080],pageX:650,mechanic:"windGate",mechanicX:780,objects:[{type:"crate",id:"palacio-crate-0",x:465},{type:"chest",id:"palacio-chest-1",x:1030,reward:"bellCharge"}]},
      {style:"aurora-throne",ground:[[0,466,330],[410,466,355],[845,466,435]],platforms:[[160,385,145],[375,325,150],[600,270,155],[820,340,155],[1030,285,150]],orbs:[[350,285],[785,280]],enemySpots:[315,635,875],bossX:1050,objects:[{type:"crate",id:"palacio-crate-1",x:435},{type:"crate",id:"palacio-crate-2",x:910}]}
    ]
  });
  const ROOM_NAMES=Object.freeze({
    bosque:["Cabaña del claro","Sendero de luciérnagas","Claro del Vigía"],
    ruinas:["Patio del campanario","Galería de engranajes","Cámara del Relojero"],
    cantera:["Boca de la cantera","Galerías cristalinas","Cámara del Eco"],
    lago:["Orilla de los reflejos","Islas del espejo","Domo de la Marea"],
    jardin:["Terrazas floridas","Invernadero suspendido","Santuario del Polen"],
    torre:["Base de las corrientes","Escalinata celeste","Cima del Torbellino"],
    palacio:["Atrio del alba","Galería de espejos","Salón de Aurora"]
  });
  const ROOM_ENEMY_INDICES=[[0,1],[2,3,4],[5,6,7]];
  const TRAINING_ROOM=Object.freeze({
    id:"training-test-room",areaId:"bosque",index:0,name:"Campo de pruebas",
    startX:0,endX:ROOM_WIDTH,width:ROOM_WIDTH,spawnX:120,exitLeftX:null,exitRightX:null,
    groundSegments:[{x:0,y:GROUND,w:ROOM_WIDTH}],
    platforms:[{x:270,y:386,w:150},{x:555,y:348,w:145},{x:820,y:386,w:150}],
    spikes:[{x:452,w:68},{x:710,w:72}],
    orbs:[],enemyIndices:[],enemySpots:[350,600,810],
    allyX:null,pageX:null,bossX:PRACTICE_BOSS_X,objects:[],style:"training-arena",
    mechanic:"none",mechanicX:null,gateX:null,wallX:null,bridgeX:null,vineX:null,
    water:false,ambientSeed:77
  });
  const ROOMS=Object.freeze(AREAS.flatMap(area=>ROOM_BLUEPRINTS[area.id].map((scene,index)=>({
    id:area.id+"-room-"+(index+1),areaId:area.id,index,name:ROOM_NAMES[area.id][index],
    startX:0,endX:ROOM_WIDTH,width:ROOM_WIDTH,spawnX:145,
    exitLeftX:index>0?65:null,exitRightX:index<2?ROOM_WIDTH-65:null,
    groundSegments:scene.ground.map(([x,y,w])=>({x,y,w})),
    platforms:scene.platforms.map(([x,y,w])=>({x,y,w})),
    orbs:scene.orbs.map(([x,y],localIndex)=>({index:index*2+localIndex,x,y})),
    enemyIndices:ROOM_ENEMY_INDICES[index],enemySpots:scene.enemySpots,
    allyX:scene.allyX??null,pageX:scene.pageX??null,bossX:scene.bossX??null,
    objects:scene.objects,style:scene.style,
    mechanic:scene.mechanic||"none",mechanicX:scene.mechanicX??null,
    gateX:scene.mechanic==="windGate"?scene.mechanicX:null,
    wallX:scene.mechanic==="dashWall"?scene.mechanicX:null,
    bridgeX:scene.mechanic==="darkBridge"?scene.mechanicX:null,
    vineX:scene.mechanic==="vine"?scene.mechanicX:null,
    water:scene.style==="floating-isles"||scene.style==="tide-dome"||scene.style==="mirror-shore",
    ambientSeed:areaIndexForRoom(area.id)*17+index*7
  }))));
  function areaIndexForRoom(id){return AREAS.findIndex(area=>area.id===id);}
  const AMULETS=Object.freeze([
    {id:"sharp-claw",name:"Garra afilada",icon:"✦",cost:2,tone:"#c9a9ff",description:"Afila cada golpe cuerpo a cuerpo y castiga a los objetivos con mayor fuerza.",effect:"Daño de ataque +1."},
    {id:"swift-feather",name:"Pluma veloz",icon:"❖",cost:2,tone:"#9fd9e8",description:"Una corriente ligera impulsa a Bixie al correr y al lanzarse.",effect:"Movimiento +18%."},
    {id:"tempo-thread",name:"Hilo del compás",icon:"◌",cost:3,tone:"#e9c5ff",description:"El ritmo de los movimientos reduce los tiempos de recuperación.",effect:"Enfriamientos −25%."},
    {id:"bell-core",name:"Núcleo resonante",icon:"♫",cost:2,tone:"#efd59b",description:"La campana acumula una resonancia extra al liberar su pulso.",effect:"Pulso +2 de daño."},
    {id:"spring-heart",name:"Corazón elástico",icon:"♡",cost:2,tone:"#f2a9c8",description:"Un latido cálido amplía la vitalidad y alimenta la energía.",effect:"Vida máxima +1 · energía +8/s."},
    {id:"moon-shell",name:"Caparazón lunar",icon:"◈",cost:3,tone:"#a9baf2",description:"La protección lunar dura un poco más después de recibir un impacto.",effect:"Invulnerabilidad +0,35 s."},
    {id:"wall-grip",name:"Raíz trepadora",icon:"♜",cost:2,tone:"#b9d89a",description:"Permite agarrarse a los muros de la arena, subirlos y deslizarse lentamente.",effect:"Escalada más rápida · caída lenta."},
    {id:"winged-brooch",name:"Broche alado",icon:"⌁",cost:2,tone:"#c5d8ff",description:"El segundo salto recibe un impulso adicional y despliega alas breves.",effect:"Doble salto reforzado."},
    {id:"downbeat-pin",name:"Aguja descendente",icon:"⬡",cost:1,tone:"#a8e0d8",description:"Un golpe hacia abajo que conecta con un objetivo rebota con más fuerza.",effect:"Pogo reforzado."},
    {id:"deep-bell",name:"Campana profunda",icon:"☼",cost:2,tone:"#e7c67f",description:"La campana consume menos energía al liberar su proyectil.",effect:"Pulso cuesta 15 en vez de 25."},
    {id:"echo-lens",name:"Lente de eco",icon:"✧",cost:1,tone:"#b8b1ff",description:"La vibración del cristal amplía ligeramente el alcance de los golpes.",effect:"Alcance cuerpo a cuerpo +24%."},
    {id:"moss-bead",name:"Cuenta de musgo",icon:"❀",cost:1,tone:"#9ed3a4",description:"Una pequeña reserva natural regenera energía de forma constante.",effect:"Energía +4/s."},
    {id:"glass-step",name:"Paso de cristal",icon:"⟡",cost:2,tone:"#a9d6ef",description:"Mejora el control en el aire y permite corregir la trayectoria con suavidad.",effect:"Control aéreo +15%."},
    {id:"thorn-mark",name:"Marca de espinas",icon:"♧",cost:2,tone:"#e6a5ad",description:"Cuando la vitalidad está baja, los ataques se vuelven más contundentes.",effect:"Daño +1 con 2 corazones o menos."}
  ]);
  const TUTORIALS=Object.freeze({
    doubleJump:"Pulsa Espacio otra vez mientras estás en el aire para realizar un segundo salto.",
    dash:"Pulsa Shift para impulsarte en la dirección que miras. Consume energía y te ayuda a esquivar.",
    glide:"Mantén Espacio mientras desciendes para planear y cruzar distancias largas.",
    light:"Pulsa Q para encender la luz de Bixie y revelar caminos y señales escondidas.",
    climb:"Acércate a las raíces marcadas y mantén W para trepar.",
    windStep:"Acércate a un arco de viento y pulsa E para cruzarlo."
  });
  const KEY_ACTIONS = {
    ArrowLeft:"left", KeyA:"left", ArrowRight:"right", KeyD:"right",
    Space:"jump", ArrowUp:"jump", KeyW:"up", ShiftLeft:"dash", ShiftRight:"dash",
    KeyE:"interact", Enter:"interact", KeyQ:"light", KeyH:"hint"
  };

  function defaultState() {
    return {
      version:3,started:false,currentArea:"bosque",currentRoom:"bosque-room-1",
      visitedAreas:[],visitedRooms:["bosque-room-1"],tutorialsSeen:[],
      checkpoint:{area:"bosque",room:"bosque-room-1",x:170,savedAt:0},
      explored:{},bossesDefeated:[],alliesMet:[],collected:[],defeatedEnemies:[],
      inventory:{heartPotion:2,bellCharge:1},
      shards:0,hearts:MAX_HEARTS,energy:100,playerX:170,updatedAt:Date.now()
    };
  }

  function areaIndex(id) { return AREAS.findIndex(area => area.id === id); }
  function hasBoss(id) { return state.bossesDefeated.includes(id); }
  function unlockedCount() { return Math.min(AREAS.length, state.bossesDefeated.length + 1); }
  function areaUnlocked(id) { const index = areaIndex(id); return index >= 0 && index < unlockedCount(); }
  function skillUnlocked(id) {
    if(trainingMode)return true;
    if (["jump","listen","inspect"].includes(id)) return true;
    const rewardIndex = AREAS.findIndex(area => area.boss.reward === id);
    return rewardIndex >= 0 && hasBoss(AREAS[rewardIndex].boss.id);
  }
  function abilities() { return Object.keys(SKILLS).filter(skillUnlocked); }

  function normalizeState(raw) {
    const base = defaultState();
    if (!raw || typeof raw !== "object") return base;
    const candidate = { ...base, ...raw };
    const bossIds = AREAS.map(area => area.boss.id);
    candidate.bossesDefeated = [...new Set((Array.isArray(raw.bossesDefeated) ? raw.bossesDefeated : []).filter(id => bossIds.includes(id)))];
    let sequential = [];
    for (const area of AREAS) {
      if (!candidate.bossesDefeated.includes(area.boss.id)) break;
      sequential.push(area.boss.id);
    }
    candidate.bossesDefeated = sequential;
    const count = sequential.length + 1;
    candidate.visitedAreas = [...new Set((Array.isArray(raw.visitedAreas) ? raw.visitedAreas : []).filter(id => AREAS.slice(0,count).some(area => area.id === id)))];
    candidate.explored = {};
    for (const area of AREAS) candidate.explored[area.id] = Math.max(0, Math.min(area.required + 2, Math.floor(Number(raw.explored?.[area.id]) || 0)));
    candidate.currentArea=areaUnlockedWithCount(raw.currentArea,count)?raw.currentArea:AREAS[Math.min(count-1,AREAS.length-1)].id;
    if(!candidate.started)candidate.currentArea="bosque";
    if(!candidate.visitedAreas.includes("bosque"))candidate.visitedAreas.push("bosque");
    const allowedRooms=ROOMS.filter(room=>areaUnlockedWithCount(room.areaId,count));
    const allowedRoomIds=new Set(allowedRooms.map(room=>room.id));
    candidate.visitedRooms=[...new Set((Array.isArray(raw.visitedRooms)?raw.visitedRooms:[]).filter(id=>allowedRoomIds.has(id)))];
    const wantedRoom=allowedRooms.find(room=>room.id===raw.currentRoom&&room.areaId===candidate.currentArea);
    candidate.currentRoom=wantedRoom?.id||candidate.currentArea+"-room-1";
    if(!candidate.visitedRooms.includes(candidate.currentRoom))candidate.visitedRooms.push(candidate.currentRoom);
    const checkpointRaw=raw.checkpoint&&typeof raw.checkpoint==="object"?raw.checkpoint:{};
    const checkpointArea=areaUnlockedWithCount(checkpointRaw.area,count)?checkpointRaw.area:"bosque";
    const checkpointRoom=ROOMS.find(room=>room.id===checkpointRaw.room&&room.areaId===checkpointArea)||ROOMS.find(room=>room.areaId===checkpointArea);
    const checkpointX=Number(checkpointRaw.x);
    candidate.checkpoint={area:checkpointArea,room:checkpointRoom.id,x:Math.max(checkpointRoom.startX+45,Math.min(checkpointRoom.endX-90,Number.isFinite(checkpointX)?checkpointX:170)),savedAt:Number.isFinite(Number(checkpointRaw.savedAt))?Number(checkpointRaw.savedAt):0};
    candidate.tutorialsSeen=[...new Set((Array.isArray(raw.tutorialsSeen)?raw.tutorialsSeen:[]).filter(id=>Object.hasOwn(TUTORIALS,id)))];
    candidate.alliesMet = [...new Set((Array.isArray(raw.alliesMet) ? raw.alliesMet : []).filter(id => AREAS.some(area => area.ally.id === id)))];
    const collectibleIds=new Set(AREAS.flatMap(area=>[
      ...Array.from({length:6},(_,index)=>area.id+"-echo-"+index),
      area.id+"-chest-0",area.id+"-chest-1",area.id+"-crate-0",area.id+"-crate-1",area.id+"-crate-2"
    ]));
    candidate.collected=[...new Set((Array.isArray(raw.collected)?raw.collected:[]).filter(value=>collectibleIds.has(value)))];
    const enemyIds=new Set(AREAS.flatMap(area=>Array.from({length:8},(_,index)=>area.id+"-enemy-"+index)));
    candidate.defeatedEnemies=[...new Set((Array.isArray(raw.defeatedEnemies)?raw.defeatedEnemies:[]).filter(value=>enemyIds.has(value)))];
    const inventoryRaw=raw.inventory&&typeof raw.inventory==="object"?raw.inventory:base.inventory;
    candidate.inventory={heartPotion:Math.max(0,Math.min(20,Math.floor(Number(inventoryRaw.heartPotion)||0))),bellCharge:Math.max(0,Math.min(20,Math.floor(Number(inventoryRaw.bellCharge)||0)))};
    candidate.shards=Math.max(0,Math.min(9999,Math.floor(Number(raw.shards)||0)));
    candidate.hearts=Math.max(1,Math.min(MAX_HEARTS,Math.floor(Number(raw.hearts)||MAX_HEARTS)));
    candidate.energy=Math.max(0,Math.min(100,Number.isFinite(Number(raw.energy))?Math.floor(Number(raw.energy)):100));
    candidate.playerX=Math.max(50,Math.min(WORLD_WIDTH-100,Number(raw.playerX)||170));
    candidate.updatedAt = Number(raw.updatedAt) || Date.now();
    candidate.started = Boolean(raw.started);
    candidate.version=3;
    return candidate;
  }

  function areaUnlockedWithCount(id,count) {
    const index = areaIndex(id);
    return index >= 0 && index < count;
  }

  let state = defaultState();
  let authenticated = false;
  let syncAvailable = false;
  let account = null;
  let csrfToken = "";
  let saving = false;
  let saveQueued = false;
  let saveTimer = 0;
  let activeTab = "map";
  let modal = null;
  let currentBoss = null;
  let bossPhase = 0;
  let bossMistakes = 0;
  let bossHintVisible = false;
  let lastFrame = 0;
  let localSaveElapsed = 0;
  let remoteSaveElapsed = 0;
  let cameraX = 0;
  let messageTimer = 0;
  let flashTimer = 0;
  let lightActive = false;
  let pageReadForArea = new Set();
  let inputKeys = new Set();
  let touchInputs = new Set();
  let trainingMode=true;
  let trainingReturn=null;
  let speakerRevealTimer=null;
  let pauseOpen=false;
  let pauseMenuMode="pause";
  let rebindAction=null;
  let selectedAmuletId="sharp-claw";
  const DEFAULT_BINDINGS=Object.freeze({left:"KeyA",right:"KeyD",jump:"Space",upAttack:"KeyW",downAttack:"KeyS",attack:"KeyJ",pulse:"KeyK",dash:"ShiftLeft",interact:"KeyF",equip:"KeyE",map:"KeyM",inventory:"KeyI",pause:"Escape"});
  const DEFAULT_SETTINGS=Object.freeze({volume:70,graphics:"high",mobileHud:true,mobileScale:100,mobileOpacity:92,mobilePosition:"bottom",bindings:{...DEFAULT_BINDINGS}});
  let gameSettings=(()=>{try{const saved=JSON.parse(localStorage.getItem(SETTINGS_KEY)||"null")||{};return {...DEFAULT_SETTINGS,...saved,bindings:{...DEFAULT_BINDINGS,...(saved.bindings||{})}};}catch{return {...DEFAULT_SETTINGS,bindings:{...DEFAULT_BINDINGS}};}})();
  let visualEffects=[];
  let landingTimer=0;
  let cooldownHudClock=0;

  const player = {
    x:76,y:GROUND-44,w:40,h:44,vx:0,vy:0,grounded:true,jumps:0,facing:1,
    dashTimer:0,dashCooldown:0,climbing:false,wallCling:false,wallSide:0,wingTimer:0,pogoTimer:0,anim:0,checkpoint:76,
    attackTimer:0,attackDuration:.24,attackCooldown:0,attackDirection:"side",
    attackKick:0,hurtTimer:0,interactTimer:0,landTimer:0,safeSurface:{x:130,y:GROUND-44,roomId:"training-test-room"}
  };
  const ambient = Array.from({length:36},(_,index)=>({
    x:(index*179+37)%WORLD_WIDTH,
    y:35+(index*67)%300,
    phase:(index*1.71)%6.28,
    speed:.4+(index%5)*.13,
    size:1+(index%3)
  }));

  function setSaveStatus(text,status="") {
    const element=$("save-state");
    if (!element) return;
    element.textContent=text;
    element.dataset.state=status;
  }

  function toServerSave() {
    return {
      started:state.started,currentArea:state.currentArea,currentRoom:state.currentRoom,
      visitedAreas:state.visitedAreas,visitedRooms:state.visitedRooms,tutorialsSeen:state.tutorialsSeen,
      checkpoint:state.checkpoint,playerX:Math.round(player.x),
      explored:state.explored,bossesDefeated:state.bossesDefeated,alliesMet:state.alliesMet,
      collected:state.collected,defeatedEnemies:state.defeatedEnemies,inventory:state.inventory,
      shards:state.shards,hearts:state.hearts,energy:state.energy
    };
  }

  function storeLocal() {
    if(trainingMode)return;
    state.playerX=Math.max(50,Math.min(WORLD_WIDTH-100,Math.round(player.x)));
    state.updatedAt=Date.now();
    try { localStorage.setItem(SAVE_KEY,JSON.stringify(state)); } catch {}
  }

  function mergeSaves(remote,local) {
    if (!remote) return local;
    if (!local) return remote;
    const merged=normalizeState(remote);
    const localState=normalizeState(local);
    const count=Math.max(merged.bossesDefeated.length,localState.bossesDefeated.length);
    merged.bossesDefeated=AREAS.slice(0,count).map(area=>area.boss.id);
    for (const area of AREAS) {
      merged.explored[area.id]=Math.max(merged.explored[area.id]||0,localState.explored[area.id]||0);
    }
    merged.visitedAreas=[...new Set([...merged.visitedAreas,...localState.visitedAreas])].filter(id=>areaUnlockedWithCount(id,count+1));
    merged.visitedRooms=[...new Set([...merged.visitedRooms,...localState.visitedRooms])].filter(id=>{const room=ROOMS.find(item=>item.id===id);return room&&areaUnlockedWithCount(room.areaId,count+1);});
    merged.currentRoom=ROOMS.some(room=>room.id===localState.currentRoom&&room.areaId===merged.currentArea)?localState.currentRoom:merged.currentArea+"-room-1";
    merged.tutorialsSeen=[...new Set([...merged.tutorialsSeen,...localState.tutorialsSeen])];
    merged.checkpoint=(localState.checkpoint.savedAt||0)>=(merged.checkpoint.savedAt||0)?{...localState.checkpoint}:{...merged.checkpoint};
    merged.shards=Math.max(merged.shards,localState.shards);
    merged.hearts=localState.hearts;merged.energy=localState.energy;
    merged.inventory={...localState.inventory};
    merged.defeatedEnemies=[...new Set([...merged.defeatedEnemies,...localState.defeatedEnemies])];
    merged.alliesMet=[...new Set([...merged.alliesMet,...localState.alliesMet])];
    merged.collected=[...new Set([...merged.collected,...localState.collected])];
    merged.started=merged.started||localState.started;
    merged.currentArea=areaUnlockedWithCount(localState.currentArea,count+1)?localState.currentArea:merged.currentArea;
    merged.playerX=localState.currentArea===merged.currentArea?localState.playerX:76;
    return normalizeState(merged);
  }

  async function loadSave() {
    state=defaultState();
    state.started=false;state.currentArea="bosque";state.currentRoom="bosque-room-1";
    state.hearts=MAX_HEARTS;state.energy=100;
    state.inventory={heartPotion:99,bellCharge:99};state.equippedAmulets=[];
    state.visitedAreas=["bosque"];state.visitedRooms=["bosque-room-1"];state.explored={bosque:0};
    state.bossesDefeated=[];state.alliesMet=[];state.collected=[];state.defeatedEnemies=[];
    trainingMode=true;authenticated=false;syncAvailable=false;account=null;csrfToken="";
    player.x=130;player.y=GROUND-player.h;player.vx=0;player.vy=0;
    player.grounded=true;player.jumps=0;player.facing=1;player.wallCling=false;player.wallSide=0;player.wingTimer=0;player.pogoTimer=0;player.safeSurface={x:130,y:GROUND-player.h,roomId:TRAINING_ROOM.id};
    player.attackTimer=0;player.attackCooldown=0;player.specialCooldown=0;player.dashCooldown=0;player.invulnerabilityTimer=0;
    loadRoomRuntime(currentArea(),TRAINING_ROOM);
    setSaveStatus("Campo de pruebas · guardado desactivado");
    applySettings();renderHud();renderInventory();renderAmulets();renderPracticeMap();refreshCombatHud();
  }

  async function saveGame(force=false) {
    storeLocal();
    if(trainingMode){setSaveStatus("Campo de pruebas · guardado pausado");return;}
    if (!authenticated || !csrfToken || !syncAvailable) {
      setSaveStatus(authenticated?"Discord conectado · guardado local":"Guardado en este dispositivo",authenticated?"error":"");
      return;
    }
    if (saving) { saveQueued=true; return; }
    if (!force) {
      clearTimeout(saveTimer);
      saveTimer=setTimeout(()=>saveGame(true),420);
      setSaveStatus("Guardando partida…");
      return;
    }
    saving=true;
    setSaveStatus("Sincronizando…");
    try {
      const response=await fetch("/api/adventure/save",{
        method:"POST",credentials:"same-origin",
        headers:{"Content-Type":"application/json","X-CSRF-Token":csrfToken},
        body:JSON.stringify({save:toServerSave()})
      });
      const data=await response.json().catch(()=>({}));
      if (!response.ok) throw new Error(data.error||"No se pudo sincronizar.");
      state=mergeSaves(normalizeState(data.save),state);
      storeLocal();
      setSaveStatus("Partida guardada en Discord","saved");
    } catch(error) {
      setSaveStatus("Guardado local · sincronización pendiente","error");
      console.warn("[BIXIE][ADVENTURE] Save sync:",error.message);
    } finally {
      saving=false;
      if (saveQueued) { saveQueued=false; saveGame(true); }
    }
  }

  function currentArea(){return AREAS.find(area=>area.id===state.currentArea)||AREAS[0];}
  function currentRoom(){
    return trainingMode?TRAINING_ROOM:(ROOMS.find(room=>room.id===state.currentRoom)||ROOMS.find(room=>room.areaId===state.currentArea)||ROOMS[0]);
  }
  function roomFor(areaId,index){return ROOMS.find(room=>room.areaId===areaId&&room.index===index)||null;}
  function addMessage(text) {
    const notice=$("game-notice");
    notice.textContent=text;
    notice.hidden=false;
    messageTimer=2.7;
  }

  function enterArea(id,{silent=false,roomId=null,spawnX=null,skipSave=false}={}){
    const area=AREAS.find(item=>item.id===id);if(!area||!areaUnlocked(id))return false;
    const selectedRoom=ROOMS.find(room=>room.id===roomId&&room.areaId===id)||ROOMS.find(room=>room.areaId===id);
    if(state.started&&!skipSave&&(state.currentArea!==id||state.currentRoom!==selectedRoom.id)){
      const direction=state.currentArea===id&&selectedRoom.index<currentRoom().index?-1:1;
      transitionRoom(selectedRoom,direction);return true;
    }
    state.currentArea=id;
    state.currentRoom=selectedRoom.id;loadAreaRuntime(area);
    if(!state.visitedAreas.includes(id)){
      state.visitedAreas.push(id);state.explored[id]=Math.max(0,Number(state.explored[id])||0);
      if(!silent)showStory("📜",area.name,"Has llegado a "+selectedRoom.name+".\n\n"+area.memory,"Bixie: Voy a marcar esta zona en mi atlas.");
    }
    if(!state.visitedRooms.includes(state.currentRoom))state.visitedRooms.push(state.currentRoom);
    player.x=Number.isFinite(Number(spawnX))?Math.max(18,Math.min(ROOM_WIDTH-player.w-18,Number(spawnX))):selectedRoom.spawnX;
    player.y=GROUND-player.h;player.vx=0;player.vy=0;player.grounded=true;player.jumps=0;player.checkpoint=player.x;
    cameraX=Math.max(0,Math.min(ROOM_WIDTH-WIDTH,player.x-WIDTH*.42));lightActive=false;
    $("world-location").textContent=area.emoji+" "+area.name+" · "+selectedRoom.name;
    $("world-weather").textContent=area.weather;renderHud();refreshPanels();drawWorld(0);
    if(!skipSave)saveGame(true);return true;
  }

  function showStory(icon,title,text,reply=""){
    modal="story";
    $("story-icon").textContent=icon;
    $("story-speaker").textContent="";
    $("story-speaker").classList.remove("is-revealing");
    $("story-text").textContent=text;
    $("story-reply").textContent=reply;
    $("dialogue-overlay").hidden=false;
    $("dialogue-overlay").classList.remove("is-opening");
    void $("dialogue-overlay").offsetWidth;
    $("dialogue-overlay").classList.add("is-opening");
    if(speakerRevealTimer)clearInterval(speakerRevealTimer);
    let index=0;
    $("story-speaker").classList.add("is-revealing");
    speakerRevealTimer=setInterval(()=>{
      index++;$("story-speaker").textContent=title.slice(0,index);
      if(index>=title.length){clearInterval(speakerRevealTimer);speakerRevealTimer=null;}
    },32);
  }
  function showAbilityTutorial(skillId){
    const skill=SKILLS[skillId];if(!skill||state.tutorialsSeen.includes(skillId))return;
    state.tutorialsSeen.push(skillId);
    showStory(skill.icon,"Habilidad aprendida · "+skill.name,skill.description+"\n\nCómo usarla: "+TUTORIALS[skillId],"Bixie: ¡Voy a practicarla! Esto abrirá nuevos caminos.");
    refreshPanels();saveGame(true);playSfx("collect");
  }
  function closeStory() {
    $("dialogue-overlay").hidden=true;$("dialogue-overlay").classList.remove("is-opening");
    if(speakerRevealTimer){clearInterval(speakerRevealTimer);speakerRevealTimer=null;}modal=null;
  }

  function objectiveText() {
    if (!state.started) return "Comienza tu viaje por el valle.";
    if (state.bossesDefeated.includes("aurora")) return "La canción está completa. Vuelve a recorrer el valle para hallar secretos.";
    const area=currentArea();
    if (state.bossesDefeated.includes(area.boss.id)) {
      const next=AREAS[unlockedCount()-1];
      return next&&next.id!==area.id?"Viaja a "+next.name+".":"La historia principal está completa.";
    }
    const found=state.explored[area.id]||0;
    if (found<area.required) return "Encuentra fragmentos de eco: "+found+"/"+area.required+".";
    return "Habla con "+area.boss.name+" para resolver su desafío.";
  }

  function refreshPanels(){renderPracticeMap();renderInventory();renderAmulets();refreshInteractionPanel();}

  function renderMap(){
    renderWorldMap();renderRoomMap();
    const list=$("region-list");
    list.innerHTML="";
    AREAS.forEach((area,index)=>{
      const unlocked=areaUnlocked(area.id);
      const beaten=hasBoss(area.boss.id);
      const current=state.currentArea===area.id;
      const entry=document.createElement("div");
      entry.className="region-entry"+(current?" is-current":"")+(unlocked?"":" is-locked");
      const found=state.explored[area.id]||0;
      const status=beaten?"✓ Completado":unlocked?found+"/"+area.required+" ecos":"🔒 Cerrado";
      entry.innerHTML='<span class="region-icon">'+(unlocked?area.emoji:"🔒")+'</span><span class="region-copy"><strong></strong><small></small></span><span class="region-status"></span>';
      entry.querySelector(".region-copy strong").textContent=area.name;
      entry.querySelector(".region-copy small").textContent=unlocked?(current?"Estás aquí":area.weather):"Requiere "+SKILLS[AREAS[index-1]?.boss.reward||"jump"]?.name;
      entry.querySelector(".region-status").textContent=status;
      if (unlocked && !current) {
        const button=document.createElement("button");
        button.type="button";button.textContent="Viajar";
        button.addEventListener("click",()=>enterArea(area.id));
        entry.append(button);
      }
      list.append(entry);
    });
    $("next-objective").textContent=objectiveText();
  }

  function renderSkills() {
    const list=$("skill-list");
    list.innerHTML="";
    Object.entries(SKILLS).forEach(([id,skill])=>{
      const unlocked=skillUnlocked(id);
      const item=document.createElement("div");
      item.className="skill-entry"+(unlocked?"":" locked");
      item.innerHTML='<span class="skill-icon">'+skill.icon+'</span><span><strong></strong><p></p></span><span class="skill-state"></span>';
      item.querySelector("strong").textContent=skill.name;
      item.querySelector("p").textContent=skill.description;
      item.querySelector(".skill-state").textContent=unlocked?"APRENDIDA":"POR DESCUBRIR";
      list.append(item);
    });
  }

  function renderJournal() {
    const pages=$("page-list");
    const allies=$("ally-list");
    pages.innerHTML="";allies.innerHTML="";
    const visited=AREAS.filter(area=>state.visitedAreas.includes(area.id));
    if (!visited.length) {
      pages.innerHTML='<div class="journal-empty">Todavía no has recuperado páginas. Empieza a explorar.</div>';
    } else {
      visited.forEach(area=>{
        const card=document.createElement("article");
        card.className="journal-card";
        card.innerHTML="<strong></strong><p></p>";
        card.querySelector("strong").textContent=area.emoji+" "+area.name;
        card.querySelector("p").textContent=area.memory;
        pages.append(card);
      });
    }
    const known=AREAS.filter(area=>state.alliesMet.includes(area.ally.id));
    if (!known.length) allies.innerHTML='<div class="journal-empty">Aún no conoces a nadie. Busca a los habitantes de cada región.</div>';
    else known.forEach(area=>{
      const card=document.createElement("article");
      card.className="journal-card";
      card.innerHTML="<strong></strong><p></p>";
      card.querySelector("strong").textContent=area.ally.icon+" "+area.ally.name;
      card.querySelector("p").textContent=area.ally.text;
      allies.append(card);
    });
  }

  function renderHud(){
    const maxHearts=MAX_HEARTS+(amuletEquipped("spring-heart")?1:0);
    $("hud-region").textContent="Campo de pruebas";
    $("hud-hearts").textContent="♥ ".repeat(state.hearts).trim()+(state.hearts<maxHearts?" ♡".repeat(maxHearts-state.hearts):"");
    $("hud-shards").textContent="";
    $("hud-energy-text").textContent=Math.floor(state.energy)+" / 100";
    $("hud-energy-fill").style.width=state.energy+"%";
    $("hud-bosses").textContent="PRÁCTICA";
    $("hud-progress-fill").style.width="100%";
  }

  function setTab(name){
    activeTab=name;$("adventure-sidebar").hidden=false;inputKeys.clear();touchInputs.clear();
    document.querySelectorAll(".adventure-tab").forEach(button=>{const selected=button.dataset.tab===name;button.classList.toggle("is-active",selected);button.setAttribute("aria-selected",String(selected));});
    document.querySelectorAll(".adventure-panel").forEach(panel=>{panel.hidden=panel.id!=="panel-"+name;});
    if(name==="inventory")renderInventory();if(name==="map")renderPracticeMap();if(name==="charms")renderAmulets();if(name==="interact")refreshInteractionPanel();
  }
  function togglePanel(name){if(!$("adventure-sidebar").hidden&&activeTab===name)closeAdventureMenu();else setTab(name);}
  function closeAdventureMenu(){
    const menu=$("adventure-sidebar");if(menu)menu.hidden=true;
    inputKeys.clear();touchInputs.clear();
  }

  function pressKey(code) {
    if (modal) return;
    inputKeys.add(code);
  }
  function releaseKey(code) {
    inputKeys.delete(code);
    const aliases={left:"ArrowLeft",right:"ArrowRight",jump:"Space",attack:"KeyJ",upAttack:"KeyW",downAttack:"KeyS"};
    for(const [action,alias] of Object.entries(aliases))if(binding(action)===code)inputKeys.delete(alias);
    if(binding("dash")===code)inputKeys.delete("dash-pressed");
    if(binding("pulse")===code)inputKeys.delete("special-pressed");
  }

  function nearestTarget(){
    const area=currentArea(),room=currentRoom(),center=player.x+player.w/2,candidates=[];
    if(room.allyX!==null)candidates.push({type:"ally",x:room.allyX,distance:Math.abs(center-room.allyX)});
    if(trainingMode)candidates.push({type:"practiceNpc",x:PRACTICE_NPC_X,distance:Math.abs(center-PRACTICE_NPC_X)});
    if(room.pageX!==null)candidates.push({type:"page",x:room.pageX,distance:Math.abs(center-room.pageX)});
    for(const object of areaObjects){
      if(!object.used&&["chest","shrine","cabin"].includes(object.type))candidates.push({type:object.type,x:object.x,distance:Math.abs(center-object.x),object});
    }
    if(room.bossX!==null&&!bossFight)candidates.push({type:"boss",x:room.bossX,distance:Math.abs(center-room.bossX)});
    if(room.exitLeftX!==null){const destination=roomFor(area.id,room.index-1);candidates.push({type:"door",x:room.exitLeftX,distance:Math.abs(center-room.exitLeftX),destination,direction:-1});}
    if(room.exitRightX!==null){const destination=roomFor(area.id,room.index+1);candidates.push({type:"door",x:room.exitRightX,distance:Math.abs(center-room.exitRightX),destination,direction:1});}
    return candidates.sort((a,b)=>a.distance-b.distance)[0]||null;
  }
  function interact(){
    const target=nearestTarget();
    if(trainingMode&&target?.type==="practiceNpc"&&target.distance<104){
      showStory("✦","Nara · Guía del campo","¡Hola, Bixie! Aquí puedes probar cada movimiento sin límites. Salta y pulsa Espacio otra vez para abrir tus alas; después, golpea hacia abajo con S + J sobre un muñeco para rebotar. También puedes acercarte a una pared marcada, mantener la dirección hacia ella y pulsar W para trepar.\n\nCuando quieras, abre Amuletos y combina sus muescas para cambiar tus habilidades.","Bixie: ¡Voy a probar el pogo y las paredes!");
      return;
    }
    runTestInteraction();
  }
  function collectOrb(index) {
    const area=currentArea();
    const id=area.id+"-echo-"+index;
    if (state.collected.includes(id)) return;
    state.collected.push(id);playSfx("collect");
    state.explored[area.id]=Math.min(area.required+2,(state.explored[area.id]||0)+1);
    state.shards=Math.min(9999,state.shards+1);
    renderHud();refreshPanels();saveGame(true);
    addMessage("Fragmento de eco recogido. "+state.explored[area.id]+"/"+area.required+" para revelar al guardián.");
  }

  function update(dt){
    if(modal||!state.started||roomTransition||!$("adventure-sidebar").hidden)return;
    const area=currentArea(),room=currentRoom();
    const left=inputKeys.has("ArrowLeft")||inputKeys.has("KeyA")||touchInputs.has("ArrowLeft");
    const right=inputKeys.has("ArrowRight")||inputKeys.has("KeyD")||touchInputs.has("ArrowRight");
    const jump=inputKeys.has("Space")||inputKeys.has("ArrowUp")||touchInputs.has("Space");
    const up=inputKeys.has("KeyW")||touchInputs.has("KeyW");
    const move=(right?1:0)-(left?1:0),previousY=player.y;
    const wasGrounded=player.grounded;
    if(move)player.anim+=dt*9;
    const movementSpeed=228*(amuletEquipped("swift-feather")?1.18:1)*(amuletEquipped("glass-step")&&!player.grounded?1.15:1);
    if(move){player.facing=move;if(player.dashTimer<=0)player.vx=move*movementSpeed;}
    else if(player.dashTimer<=0)player.vx*=Math.pow(.002,dt);
    if(player.dashTimer>0){
      player.dashTimer=Math.max(0,player.dashTimer-dt);player.vx=player.facing*810;
      if(Math.random()<dt*34)spawnImpact(player.x+player.w/2-player.facing*22,player.y+player.h*.7,"#bfaeff",1);
    }
    player.dashCooldown=Math.max(0,player.dashCooldown-dt);
    if(inputKeys.has("dash-pressed")){
      inputKeys.delete("dash-pressed");
      if(player.dashCooldown<=0&&useDashEnergy())startPlayerDash();
    }
    if(inputKeys.has("jump-pressed")){
      inputKeys.delete("jump-pressed");
      if(player.wallCling){
        player.vy=-650;player.vx=-player.wallSide*360;player.facing=-player.wallSide;
        player.wallCling=false;player.climbing=false;player.jumps=1;player.landTimer=0;
        spawnImpact(player.x+player.w/2,player.y+player.h/2,"#c4e9ef",8);playSfx("jump");
      }else if(player.grounded){player.vy=-710;player.grounded=false;player.jumps=1;player.landTimer=0;spawnImpact(player.x+player.w/2,player.y+player.h,"#c4b5ff",5);playSfx("jump");}
      else if(skillUnlocked("doubleJump")&&player.jumps<2){
        player.vy=amuletEquipped("winged-brooch")?-720:-630;player.jumps=2;player.wingTimer=amuletEquipped("winged-brooch")?.68:.46;
        player.landTimer=0;flashTimer=.22;spawnImpact(player.x+player.w/2,player.y+player.h,"#d4c5ff",7);playSfx("jump");
      }
    }

    const mechanicX=room.mechanicX;
    if(room.mechanic==="dashWall"&&mechanicX!==null&&player.x<mechanicX+22&&player.x+player.w>mechanicX-18&&player.dashTimer<=0){
      player.x=mechanicX-player.w-20;player.vx=0;
      if(!inputKeys.has("wall-notice")){addMessage("La pared está agrietada. Necesitas Impulso para atravesarla.");inputKeys.add("wall-notice");}
    }else if(room.mechanic==="darkBridge"&&mechanicX!==null&&Math.abs(player.x+player.w/2-mechanicX)<35&&!lightActive){
      player.x=mechanicX-player.w/2-38;player.vx=0;
      if(!inputKeys.has("bridge-notice")){addMessage("El puente está oculto. Enciende la luz de Bixie.");inputKeys.add("bridge-notice");}
    }else if(room.mechanic==="windGate"&&mechanicX!==null&&Math.abs(player.x+player.w/2-mechanicX)<35&&!inputKeys.has("wind-gate-open")){
      player.x=mechanicX-player.w/2-38;player.vx=0;
      if(!inputKeys.has("wind-notice")){addMessage("El arco espera el Paso del viento. Acércate y pulsa E.");inputKeys.add("wind-notice");}
    }
    if(room.mechanic==="vine"&&mechanicX!==null&&Math.abs(player.x+player.w/2-mechanicX)<42&&up&&skillUnlocked("climb")){
      player.vy=0;player.y-=185*dt;player.grounded=false;player.climbing=true;
    }else{
      player.climbing=false;
      if(jump&&skillUnlocked("glide")&&player.vy>0)player.vy=Math.min(player.vy,135);
      player.vy=Math.min(780,player.vy+1620*dt);
      player.y+=player.vy*dt;
    }
    player.x+=player.vx*dt;
    player.x=Math.max(10,Math.min(ROOM_WIDTH-player.w-10,player.x));
    player.wallCling=false;
    if(trainingMode&&!wasGrounded&&player.y+player.h>198){
      const climbWalls=[238,505,785,1055];
      for(const wallX of climbWalls){
        const touchingRight=move>0&&player.x+player.w>=wallX&&player.x+player.w<=wallX+18;
        const touchingLeft=move<0&&player.x<=wallX+18&&player.x+player.w>wallX;
        if(touchingRight||touchingLeft){
          const wallSide=touchingRight?1:-1;
          player.x=wallSide>0?wallX-player.w:wallX+18;
          player.vx=0;player.wallCling=true;player.wallSide=wallSide;
          if(up){player.y-= (amuletEquipped("wall-grip")?260:190)*dt;player.vy=-40;player.climbing=true;}
          else{player.vy=Math.min(player.vy,amuletEquipped("wall-grip")?42:95);player.climbing=false;}
          break;
        }
      }
    }

    player.grounded=false;
    let landingY=Infinity;
    const groundSegments=[...room.groundSegments];
    if(room.mechanic==="darkBridge"&&lightActive&&mechanicX!==null)groundSegments.push({x:mechanicX-52,y:GROUND,w:104});
    for(const segment of groundSegments){
      const overlaps=player.x+player.w>segment.x&&player.x<segment.x+segment.w;
      if(overlaps&&player.vy>=0&&previousY+player.h<=segment.y+10&&player.y+player.h>=segment.y&&segment.y<landingY)landingY=segment.y;
    }
    if(landingY!==Infinity){
      player.y=landingY-player.h;player.vy=0;player.grounded=true;player.jumps=0;player.wallCling=false;player.climbing=false;
      if(!wasGrounded){player.landTimer=.2;spawnImpact(player.x+player.w/2,landingY,"#bdb3dc",6);playSfx("land");}
    }
    for(const platform of room.platforms){
      const overlaps=player.x+player.w>platform.x&&player.x<platform.x+platform.w;
      if(overlaps&&player.vy>=0&&previousY+player.h<=platform.y+8&&player.y+player.h>=platform.y){
        player.y=platform.y-player.h;player.vy=0;player.grounded=true;player.jumps=0;player.wallCling=false;player.climbing=false;
      }
    }
    if(checkSpikeCollision(room))return;
    if(player.grounded)updateSafeSurface(room);
    if(player.y>HEIGHT+70){respawn("Bixie cayó al vacío. Regresa a una superficie cercana.");return;}
    for(const orb of room.orbs){
      const id=area.id+"-echo-"+orb.index;
      if(!state.collected.includes(id)&&Math.hypot(player.x+player.w/2-orb.x,player.y+player.h/2-orb.y)<38)collectOrb(orb.index);
    }
    updateCombat(dt);
    updateVisualEffects(dt);
    player.landTimer=Math.max(0,player.landTimer-dt);
    player.wingTimer=Math.max(0,player.wingTimer-dt);
    player.pogoTimer=Math.max(0,player.pogoTimer-dt);
    player.attackKick=Math.max(0,player.attackKick-dt*2.8);
    player.hurtTimer=Math.max(0,player.hurtTimer-dt);
    const target=nearestTarget();
    $("world-location").textContent=area.emoji+" "+area.name+" · "+room.name;
    const hint=$("interaction-hint");
    if(hint){hint.hidden=!(target&&target.distance<88);if(!hint.hidden)hint.innerHTML='<kbd>E</kbd> '+({ally:"Hablar",practiceNpc:"Hablar",page:"Leer",boss:"Enfrentar",chest:"Abrir",cabin:"Guardar",shrine:"Descansar",door:"Cambiar de sala"}[target.type]||"Interactuar");}
    const cameraTarget=Math.max(0,Math.min(ROOM_WIDTH-WIDTH,player.x-WIDTH*.42));
    cameraX+=(cameraTarget-cameraX)*Math.min(1,dt*8);
    if(flashTimer>0)flashTimer-=dt;
    if(messageTimer>0){messageTimer-=dt;if(messageTimer<=0)$("game-notice").hidden=true;}
  }

  function drawWorld(time){
    const area=currentArea(),room=currentRoom();
    ctx.clearRect(0,0,WIDTH,HEIGHT);
    const gradient=ctx.createLinearGradient(0,0,0,HEIGHT);
    gradient.addColorStop(0,area.sky[0]);gradient.addColorStop(.58,area.sky[1]);gradient.addColorStop(1,area.sky[2]);
    ctx.fillStyle=gradient;ctx.fillRect(0,0,WIDTH,HEIGHT);
    ctx.save();ctx.translate(-cameraX,0);
    for(let index=0;index<ambient.length;index++){
      const particle=ambient[index],x=(particle.x-cameraX*.18+ROOM_WIDTH*2)%ROOM_WIDTH;
      const y=particle.y+Math.sin(time*.001*particle.speed+particle.phase)*8;
      ctx.globalAlpha=.2+.32*(.5+.5*Math.sin(time*.0015+particle.phase));
      ctx.fillStyle=area.accent;ctx.beginPath();ctx.arc(x,y,particle.size,0,Math.PI*2);ctx.fill();
    }
    ctx.globalAlpha=1;
    drawHills(area,time);
    drawRoomArchitecture(area,room,time);
    drawGround(area,room,time);
    drawSpikes(room,time);
    for(const platform of room.platforms)drawPlatform(platform,area);
    drawDecor(area,time);
    if(trainingMode)drawPracticeClimbWalls(time);
    drawAtmosphere(area,time);
    drawGate(area,time);
    drawRoomDoors(area,time);
    drawOrbs(area,time);
    drawAreaObjects(area,time);
    drawEnemies(time);
    drawCombatProjectiles();
    drawVisualEffects();
    drawMemory(area,time);
    drawAlly(area,time);
    if(trainingMode)drawPracticeNpc(time);
    drawGuardian(area,time);
    drawBossTelegraphs(time);
    drawCat(player,time);
    drawAttackEffect();
    ctx.restore();
    if(flashTimer>0){ctx.globalAlpha=flashTimer/.22*.25;ctx.fillStyle="#e5d8ff";ctx.fillRect(0,0,WIDTH,HEIGHT);ctx.globalAlpha=1;}
    drawCornerInfo(area);
    if(roomTransition){
      const alpha=roomTransition.phase==="out"?Math.min(1,roomTransition.elapsed/.18):Math.max(0,1-roomTransition.elapsed/.22);
      ctx.save();ctx.globalAlpha=alpha;ctx.fillStyle="#080d1d";ctx.fillRect(0,0,WIDTH,HEIGHT);ctx.restore();
    }
  }

  function drawHills(area,time) {
    for (let layer=0;layer<2;layer++) {
      const offset=(cameraX*(layer?.22:.1))%430;
      ctx.fillStyle=layer?area.near:area.far;
      ctx.globalAlpha=layer?.63:.48;
      ctx.beginPath();ctx.moveTo(-430,GROUND);
      for (let x=-430-offset;x< WORLD_WIDTH+500;x+=215) {
        const h=layer?140:185;
        ctx.lineTo(x,GROUND-h-(Math.sin((x+layer*90)*.004+layer)*24));
        ctx.lineTo(x+110,GROUND-h*.55);
      }
      ctx.lineTo(WORLD_WIDTH+800,GROUND);ctx.closePath();ctx.fill();
    }
    ctx.globalAlpha=1;
  }
  function drawGround(area,room,time){
    for(const segment of room.groundSegments){
      ctx.fillStyle=area.ground;ctx.fillRect(segment.x,segment.y,segment.w,HEIGHT-segment.y);
      ctx.fillStyle=area.accent;ctx.globalAlpha=.45;ctx.fillRect(segment.x,segment.y,segment.w,3);
      ctx.globalAlpha=.16;ctx.fillStyle="#0b1525";
      for(let x=segment.x+22;x<segment.x+segment.w-10;x+=58){
        const mark=8+Math.sin(x*.021+room.ambientSeed)*5;
        ctx.fillRect(x,segment.y+22+(x%3)*7,mark,2);
        ctx.fillRect(x+16,segment.y+62+(x%4)*5,mark*.7,2);
      }
      ctx.globalAlpha=1;
    }
    if(room.mechanic==="darkBridge"&&lightActive&&room.mechanicX!==null){
      const bridgeX=room.mechanicX;
      ctx.save();ctx.fillStyle="#7b6fb7";ctx.globalAlpha=.86;
      roundRect(ctx,bridgeX-52,GROUND-8,104,14,5,true);
      ctx.strokeStyle="#e1d6ff";ctx.lineWidth=2;ctx.globalAlpha=.75;
      ctx.beginPath();ctx.moveTo(bridgeX-48,GROUND-8);ctx.lineTo(bridgeX+48,GROUND-8);ctx.stroke();
      for(let index=0;index<7;index++){
        ctx.globalAlpha=.45;ctx.fillStyle=area.accent;
        ctx.beginPath();ctx.arc(bridgeX-42+index*14,GROUND-12-Math.sin(time*.005+index)*3,2.4,0,Math.PI*2);ctx.fill();
      }
      ctx.restore();ctx.globalAlpha=1;
    }
    if(room.water){
      for(let index=0;index<7;index++){
        const y=GROUND+24+index*13;
        ctx.strokeStyle="#a9f2ef";ctx.globalAlpha=.1+(index%2)*.05;ctx.lineWidth=1.4;
        ctx.beginPath();
        for(let x=0;x<ROOM_WIDTH;x+=9){
          const covered=room.groundSegments.some(segment=>x>=segment.x&&x<segment.x+segment.w);
          if(covered)continue;
          const wave=Math.sin(time*.002+x*.045+index)*3;
          if(x===0)ctx.moveTo(x,y+wave);else ctx.lineTo(x,y+wave);
        }
        ctx.stroke();
      }
      ctx.globalAlpha=1;
    }
  }

  function drawSpikes(room,time){
    for(const spike of (room.spikes||[])){
      const glow=.5+.3*Math.sin(time*.004+spike.x);ctx.save();ctx.fillStyle="#17211e";roundRect(ctx,spike.x,GROUND-3,spike.w,8,3,true);
      const count=Math.max(3,Math.floor(spike.w/17));
      for(let i=0;i<count;i++){const x=spike.x+5+i*(spike.w-10)/count;ctx.beginPath();ctx.moveTo(x,GROUND-3);ctx.lineTo(x+8,GROUND-25);ctx.lineTo(x+16,GROUND-3);ctx.closePath();ctx.fillStyle="#7c9690";ctx.fill();ctx.strokeStyle="#d1e1d2";ctx.globalAlpha=.48+glow*.28;ctx.lineWidth=1.2;ctx.stroke();}
      ctx.restore();
    }
  }
  function drawRoomArchitecture(area,room,time){
    const pulse=.5+.5*Math.sin(time*.0015+room.ambientSeed);
    ctx.save();
    if(room.style==="training-arena"){
      ctx.fillStyle="#1c2544";ctx.globalAlpha=.9;ctx.fillRect(0,72,ROOM_WIDTH,GROUND-72);
      ctx.globalAlpha=.25;ctx.strokeStyle="#c4bcff";ctx.lineWidth=2;
      for(let x=45;x<ROOM_WIDTH;x+=80){ctx.beginPath();ctx.moveTo(x,105);ctx.lineTo(x,GROUND-12);ctx.stroke();}
      ctx.globalAlpha=.65;ctx.strokeStyle="#b9aaff";ctx.lineWidth=2;
      for(const x of [360,625,915]){ctx.beginPath();ctx.arc(x,GROUND-180,38,0,Math.PI*2);ctx.stroke();ctx.fillRect(x-3,GROUND-150,6,15);}
      ctx.globalAlpha=.85;ctx.fillStyle="#dce0ff";ctx.font="bold 15px system-ui";ctx.textAlign="center";
      ctx.fillText("CAMPO DE PRUEBAS",640,112);
      ctx.globalAlpha=.62;ctx.font="12px system-ui";ctx.fillText("MOVIMIENTO · SALTO · ATAQUE LATERAL · ATAQUE ALTO",640,134);
      ctx.globalAlpha=.28;ctx.fillStyle="#b8aaff";roundRect(ctx,50,160,180,84,12,true);roundRect(ctx,1045,160,180,84,12,true);
      ctx.globalAlpha=.8;ctx.fillStyle="#eeeaff";ctx.font="bold 11px system-ui";ctx.fillText("J · GOLPE",140,193);ctx.fillText("I · ATAQUE ALTO",1135,193);
      ctx.restore();ctx.globalAlpha=1;return;
    }
    ctx.globalAlpha=.42;ctx.fillStyle=area.near;
    ctx.fillRect(0,0,30,GROUND);ctx.fillRect(ROOM_WIDTH-30,0,30,GROUND);
    ctx.globalAlpha=.75;
    for(const x of [28,ROOM_WIDTH-28]){
      ctx.fillStyle=area.far;roundRect(ctx,x-24,60,48,GROUND-60,12,true);
      ctx.fillStyle=area.accent;ctx.globalAlpha=.22;ctx.fillRect(x-3,82,6,GROUND-95);ctx.globalAlpha=.75;
      ctx.fillStyle=area.near;ctx.beginPath();ctx.moveTo(x-45,82);ctx.lineTo(x,38);ctx.lineTo(x+45,82);ctx.closePath();ctx.fill();
    }
    if(room.style.includes("forest")||room.style.includes("root")||room.style.includes("bell")){
      for(const [x,h] of [[125,170],[320,105],[880,140],[1115,188]]){
        ctx.strokeStyle=area.near;ctx.lineWidth=18;ctx.lineCap="round";
        ctx.beginPath();ctx.moveTo(x,GROUND);ctx.bezierCurveTo(x-22,GROUND-h*.45,x+28,GROUND-h*.72,x-5,GROUND-h);ctx.stroke();
        ctx.strokeStyle=area.accent;ctx.globalAlpha=.22+.12*pulse;ctx.lineWidth=4;
        ctx.beginPath();ctx.moveTo(x-8,GROUND-h*.55);ctx.quadraticCurveTo(x+38,GROUND-h*.72,x+20,GROUND-h);ctx.stroke();
      }
      if(room.style==="bell-sanctum"){ctx.strokeStyle=area.accent;ctx.lineWidth=6;ctx.globalAlpha=.55;ctx.beginPath();ctx.arc(650,178,110,Math.PI,Math.PI*2);ctx.stroke();ctx.fillStyle=area.accent;ctx.globalAlpha=.11;ctx.beginPath();ctx.arc(650,178,96,Math.PI,Math.PI*2);ctx.fill();}
    }else if(room.style.includes("clock")||room.style.includes("pendulum")){
      for(const x of [210,490,790,1085]){
        ctx.fillStyle=area.near;roundRect(ctx,x-24,115,48,GROUND-115,8,true);
        ctx.strokeStyle=area.accent;ctx.globalAlpha=.35;ctx.beginPath();ctx.arc(x,178,46,Math.PI,Math.PI*2);ctx.lineWidth=5;ctx.stroke();
        ctx.globalAlpha=.18;ctx.beginPath();ctx.arc(x,178,31,0,Math.PI*2);ctx.fill();
      }
      if(room.style==="pendulum-hall")for(const x of [380,650,930]){
        ctx.strokeStyle=area.accent;ctx.globalAlpha=.35;ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+Math.sin(time*.001+x)*42,220);ctx.stroke();
        ctx.fillStyle=area.accent;ctx.beginPath();ctx.arc(x+Math.sin(time*.001+x)*42,220,11,0,Math.PI*2);ctx.fill();
      }
    }else if(room.style.includes("crystal")||room.style.includes("prism")||room.style.includes("echo")){
      for(const [x,h] of [[180,145],[395,215],[815,180],[1080,245]]){
        ctx.fillStyle=area.accent;ctx.globalAlpha=.13+.06*pulse;ctx.beginPath();ctx.moveTo(x-28,GROUND);ctx.lineTo(x-8,GROUND-h*.8);ctx.lineTo(x+5,GROUND-h);ctx.lineTo(x+30,GROUND);ctx.closePath();ctx.fill();
        ctx.globalAlpha=.55;ctx.strokeStyle=area.accent;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x,GROUND);ctx.lineTo(x+5,GROUND-h);ctx.stroke();
      }
    }else if(room.style.includes("water")||room.style.includes("isles")||room.style.includes("tide")||room.style.includes("mirror-shore")){
      for(const x of [200,470,820,1080]){
        ctx.fillStyle=area.near;ctx.globalAlpha=.45;ctx.beginPath();ctx.moveTo(x-48,GROUND);ctx.quadraticCurveTo(x-52,GROUND-165,x,GROUND-210);ctx.quadraticCurveTo(x+54,GROUND-165,x+48,GROUND);ctx.closePath();ctx.fill();
        ctx.strokeStyle=area.accent;ctx.globalAlpha=.23;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x-33,GROUND-35);ctx.quadraticCurveTo(x,GROUND-80,x+32,GROUND-35);ctx.stroke();
      }
    }else if(room.style.includes("petal")||room.style.includes("greenhouse")||room.style.includes("pollen")){
      for(const x of [160,420,845,1110]){
        ctx.strokeStyle=area.near;ctx.lineWidth=9;ctx.globalAlpha=.6;ctx.beginPath();ctx.moveTo(x,GROUND);ctx.bezierCurveTo(x-35,GROUND-125,x+42,GROUND-180,x,GROUND-260);ctx.stroke();
        ctx.strokeStyle=area.accent;ctx.lineWidth=4;ctx.globalAlpha=.25;ctx.beginPath();ctx.arc(x,GROUND-260,42,0,Math.PI*2);ctx.stroke();
        for(let petal=0;petal<5;petal++){ctx.fillStyle=area.accent;ctx.globalAlpha=.18;ctx.beginPath();ctx.ellipse(x+Math.cos(petal*Math.PI*.4)*34,GROUND-260+Math.sin(petal*Math.PI*.4)*34,12,5,petal,0,Math.PI*2);ctx.fill();}
      }
    }else if(room.style.includes("wind")||room.style.includes("storm")){
      for(const x of [210,510,835,1080]){
        ctx.strokeStyle=area.near;ctx.lineWidth=12;ctx.globalAlpha=.55;ctx.beginPath();ctx.moveTo(x,GROUND);ctx.lineTo(x,120);ctx.stroke();
        ctx.save();ctx.translate(x,122);ctx.rotate(time*.0004+(x%3));
        for(let blade=0;blade<3;blade++){ctx.rotate(Math.PI*2/3);ctx.fillStyle=area.accent;ctx.globalAlpha=.28;ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(60,-10,72,0);ctx.quadraticCurveTo(36,15,0,0);ctx.fill();}
        ctx.restore();
      }
    }else{
      for(const x of [160,410,850,1100]){
        ctx.strokeStyle=area.accent;ctx.globalAlpha=.35;ctx.lineWidth=5;ctx.beginPath();ctx.arc(x,230,90,Math.PI,Math.PI*2);ctx.stroke();
        ctx.strokeStyle=area.near;ctx.lineWidth=23;ctx.beginPath();ctx.moveTo(x-90,230);ctx.lineTo(x-90,GROUND);ctx.moveTo(x+90,230);ctx.lineTo(x+90,GROUND);ctx.stroke();
      }
    }
    ctx.globalAlpha=.18;ctx.strokeStyle=area.accent;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(75,85);ctx.lineTo(75,GROUND);ctx.moveTo(ROOM_WIDTH-75,85);ctx.lineTo(ROOM_WIDTH-75,GROUND);ctx.stroke();
    ctx.restore();ctx.globalAlpha=1;
  }

  function drawPlatform(platform,area) {
    ctx.fillStyle="#0c1425aa";roundRect(ctx,platform.x,platform.y+7,platform.w,17,7,true);
    ctx.fillStyle=area.near;roundRect(ctx,platform.x,platform.y,platform.w,14,7,true);
    ctx.fillStyle=area.accent;ctx.globalAlpha=.42;roundRect(ctx,platform.x+5,platform.y+1,platform.w-10,3,2,true);ctx.globalAlpha=1;
    for(let x=platform.x+18;x<platform.x+platform.w-9;x+=34) {
      ctx.fillStyle=area.accent;ctx.globalAlpha=.22;ctx.fillRect(x,platform.y+8,5,2);
    }
    ctx.globalAlpha=1;
  }
  function drawDecor(area,time) {
    for(let x=80;x<WORLD_WIDTH;x+=155) {
      const sway=Math.sin(time*.0015+x)*5;
      if(area.id==="bosque"||area.id==="jardin") {
        ctx.strokeStyle=area.accent;ctx.globalAlpha=.5;ctx.lineWidth=3;
        ctx.beginPath();ctx.moveTo(x,GROUND);ctx.quadraticCurveTo(x-8+sway,GROUND-35,x+5+sway,GROUND-65);ctx.stroke();
        ctx.fillStyle=area.accent;ctx.globalAlpha=.48;
        for(let k=0;k<3;k++){ctx.beginPath();ctx.ellipse(x+sway+(k-1)*10,GROUND-55-k*4,8,4,k*.4,0,Math.PI*2);ctx.fill();}
      } else if(area.id==="ruinas"||area.id==="torre"||area.id==="palacio") {
        ctx.fillStyle=area.near;ctx.globalAlpha=.7;roundRect(ctx,x-9,GROUND-78,18,78,5,true);
        ctx.fillStyle=area.accent;ctx.globalAlpha=.5;roundRect(ctx,x-14,GROUND-84,28,9,4,true);
        ctx.globalAlpha=.12;ctx.beginPath();ctx.arc(x,GROUND-80,35,0,Math.PI*2);ctx.fill();
      } else {
        ctx.fillStyle=area.accent;ctx.globalAlpha=.16;
        for(let k=0;k<4;k++){ctx.beginPath();ctx.arc(x+sway+k*8,GROUND-22-k*19,4+k%2,0,Math.PI*2);ctx.fill();}
      }
    }
    ctx.globalAlpha=1;
  }
  function drawAtmosphere(area,time) {
    ctx.save();
    const phase=area.particles;
    if (phase==="fireflies"||phase==="crystal"||phase==="dawn") {
      const count=phase==="dawn"?18:24;
      for(let index=0;index<count;index++) {
        const x=(index*117+((time*.018*(index%4+1))%WORLD_WIDTH))%WORLD_WIDTH;
        const y=65+(index*59)%300+Math.sin(time*.0015+index*1.8)*15;
        const radius=phase==="crystal"?1.5+(index%3):1+(index%3);
        ctx.globalAlpha=.18+.48*(.5+.5*Math.sin(time*.002+index*2));
        ctx.fillStyle=phase==="dawn"?"#ffe7bd":area.accent;
        if(phase==="crystal"&&index%3===0) {
          ctx.save();ctx.translate(x,y);ctx.rotate(time*.0007+index);ctx.beginPath();ctx.moveTo(0,-8);ctx.lineTo(3,0);ctx.lineTo(0,8);ctx.lineTo(-3,0);ctx.closePath();ctx.fill();ctx.restore();
        } else {
          ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.fill();
          if(phase==="fireflies"&&index%4===0) {
            ctx.globalAlpha*=.28;ctx.beginPath();ctx.arc(x,y,11,0,Math.PI*2);ctx.fill();
          }
        }
      }
    } else if (phase==="petals") {
      for(let index=0;index<18;index++) {
        const x=(index*101+Math.sin(time*.0005+index)*32+cameraX*.12)%WORLD_WIDTH;
        const y=(index*47+(time*.035*(1+index%3)))%440;
        ctx.save();ctx.translate(x,y);ctx.rotate(time*.001+index);
        ctx.fillStyle=index%2?"#ffd4e9":"#f3b5dc";ctx.globalAlpha=.32+.22*Math.sin(time*.001+index);
        ctx.beginPath();ctx.ellipse(0,0,4,8,.5,0,Math.PI*2);ctx.fill();ctx.restore();
      }
    } else if (phase==="water") {
      for(let row=0;row<6;row++) {
        const y=GROUND+32+row*14;
        ctx.globalAlpha=.12+(row%2)*.05;ctx.strokeStyle="#a9f2ef";ctx.lineWidth=1.4;
        ctx.beginPath();
        for(let x=590;x<860;x+=8) {
          const wave=Math.sin(time*.002+x*.045+row)*3;
          if(x===590)ctx.moveTo(x,y+wave);else ctx.lineTo(x,y+wave);
        }
        ctx.stroke();
      }
    } else if (phase==="wind"||phase==="clock") {
      const count=phase==="wind"?16:10;
      for(let index=0;index<count;index++) {
        const x=(index*141+time*.045*(index%3+1))%WORLD_WIDTH;
        const y=90+(index*67)%300+Math.sin(time*.001+index)*13;
        ctx.strokeStyle=area.accent;ctx.globalAlpha=phase==="wind"?.18:.14;ctx.lineWidth=1.3;
        ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+12,y-8,x+27,y+Math.sin(time*.002+index)*5);ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawGate(area,time){
    const room=currentRoom(),x=room.mechanicX;
    if(x===null)return;
    const pulse=.6+.4*Math.sin(time*.004);
    ctx.save();
    if(room.mechanic==="dashWall"){
      ctx.fillStyle="#655c5a";roundRect(ctx,x-17,GROUND-104,34,104,6,true);
      ctx.strokeStyle="#b8a29c";ctx.lineWidth=3;ctx.strokeRect(x-15,GROUND-101,30,98);
      ctx.strokeStyle=skillUnlocked("dash")?"#e2c9ad":"#a58e87";ctx.lineWidth=3;
      ctx.beginPath();ctx.moveTo(x-10,GROUND-88);ctx.lineTo(x+3,GROUND-63);ctx.lineTo(x-5,GROUND-42);ctx.lineTo(x+11,GROUND-19);ctx.stroke();
      ctx.fillStyle="#f4e8db";ctx.font="bold 10px system-ui";ctx.textAlign="center";ctx.fillText("IMPULSO",x,GROUND-116);
    }else if(room.mechanic==="vine"){
      ctx.strokeStyle="#76bd91";ctx.lineWidth=12;ctx.lineCap="round";
      ctx.beginPath();ctx.moveTo(x,GROUND);ctx.bezierCurveTo(x-25,GROUND-60,x+25,GROUND-95,x,GROUND-160);ctx.stroke();
      for(let index=0;index<5;index++){
        const y=GROUND-24-index*29;
        ctx.fillStyle="#8dd7a1";ctx.beginPath();ctx.ellipse(x+(index%2?15:-15),y,14,6,index%2?-.5:.5,0,Math.PI*2);ctx.fill();
      }
      ctx.fillStyle="#f5efff";ctx.font="bold 10px system-ui";ctx.textAlign="center";ctx.fillText("ESCALAR",x,GROUND-174);
    }else if(room.mechanic==="darkBridge"){
      for(const anchor of [-52,52]){
        ctx.fillStyle="#5d6b75";roundRect(ctx,x+anchor-12,GROUND-20,24,20,5,true);
        ctx.strokeStyle=area.accent;ctx.lineWidth=2;ctx.strokeRect(x+anchor-10,GROUND-18,20,16);
      }
      ctx.globalAlpha=.4+.45*pulse;ctx.strokeStyle="#c6bbff";ctx.lineWidth=3;
      ctx.beginPath();ctx.arc(x,GROUND-12,27,Math.PI,Math.PI*2);ctx.stroke();
      ctx.globalAlpha=.9;ctx.fillStyle="#eee8ff";ctx.font="bold 10px system-ui";ctx.textAlign="center";ctx.fillText(lightActive?"PUENTE ILUMINADO":"LUZ",x,GROUND-50);
    }else if(room.mechanic==="windGate"){
      ctx.globalAlpha=.45+.28*pulse;ctx.strokeStyle="#b9e7f2";ctx.lineWidth=6;
      ctx.beginPath();ctx.moveTo(x-22,GROUND);ctx.lineTo(x-22,GROUND-92);ctx.quadraticCurveTo(x,GROUND-132,x+22,GROUND-92);ctx.lineTo(x+22,GROUND);ctx.stroke();
      ctx.globalAlpha=.2+.18*pulse;ctx.strokeStyle="#e6faff";ctx.lineWidth=2;
      for(let index=0;index<3;index++){ctx.beginPath();ctx.arc(x,GROUND-45-index*15,12+index*5,-1.2,1.2);ctx.stroke();}
      ctx.globalAlpha=.9;ctx.fillStyle="#f5efff";ctx.font="bold 10px system-ui";ctx.textAlign="center";ctx.fillText(inputKeys.has("wind-gate-open")?"ABIERTO":"VIENTO",x,GROUND-145);
    }else return;
    ctx.restore();ctx.globalAlpha=1;
  }
  function drawOrbs(area,time) {
    for(const orb of currentRoom().orbs) {
      const id=area.id+"-echo-"+orb.index;
      if(state.collected.includes(id))continue;
      const pulse=1+Math.sin(time*.004+orb.index*2)*.13;
      ctx.save();ctx.translate(orb.x,orb.y+Math.sin(time*.002+orb.index)*5);ctx.scale(pulse,pulse);
      ctx.globalAlpha=.2;ctx.fillStyle=area.accent;ctx.beginPath();ctx.arc(0,0,25,0,Math.PI*2);ctx.fill();
      ctx.globalAlpha=1;ctx.strokeStyle=area.accent;ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,11,0,Math.PI*2);ctx.stroke();
      ctx.fillStyle="#fff8e9";ctx.beginPath();ctx.arc(0,0,5,0,Math.PI*2);ctx.fill();
      ctx.restore();
    }
  }
  function drawMemory(area,time) {
    const x=currentRoom().pageX;if(x===null)return;
    ctx.save();ctx.translate(x,GROUND-80+Math.sin(time*.002)*5);
    ctx.globalAlpha=.3;ctx.fillStyle="#fff4d2";ctx.beginPath();ctx.arc(0,0,27,0,Math.PI*2);ctx.fill();
    ctx.rotate(Math.sin(time*.001)*.06);
    ctx.fillStyle="#f3e8cb";roundRect(ctx,-13,-17,26,34,4,true);
    ctx.strokeStyle="#ad8d70";ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(-7,-8);ctx.lineTo(7,-8);ctx.moveTo(-7,0);ctx.lineTo(7,0);ctx.moveTo(-7,8);ctx.lineTo(4,8);ctx.stroke();
    ctx.restore();
  }
  function drawAlly(area,time) {
    const x=currentRoom().allyX;if(x===null)return;
    ctx.save();ctx.translate(x,GROUND-30+Math.sin(time*.003)*2);
    ctx.fillStyle="#09122255";ctx.beginPath();ctx.ellipse(0,30,30,7,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=area.id==="bosque"?"#b38b83":area.id==="ruinas"?"#b5a3a0":area.id==="cantera"?"#b4a0cd":"#9ab8bd";
    ctx.beginPath();ctx.ellipse(0,0,20,22,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#f1e9e5";ctx.beginPath();ctx.arc(-7,-7,3,0,Math.PI*2);ctx.arc(7,-7,3,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#4b4056";ctx.beginPath();ctx.arc(-7,-7,1.3,0,Math.PI*2);ctx.arc(7,-7,1.3,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#f6e4eb";ctx.beginPath();ctx.arc(0,2,2.4,0,Math.PI*2);ctx.fill();
    ctx.restore();
  }
  function drawGuardian(area,time) {
    const room=currentRoom(),baseX=room.bossX;if(baseX===null)return;
    if(trainingMode){
      const boss=bossFight,x=boss?.x??baseX,phase=boss?.phase||1,bob=Math.sin(time*.0024)*5;
      const lean=boss?.attackState==="lunge"?(boss.lungeTarget<boss.lungeStart?-.22:.22):boss?.attackState==="tell"?.07:0;
      ctx.save();ctx.translate(x,GROUND-54+bob);ctx.rotate(lean);
      const glow=ctx.createRadialGradient(0,-65,8,0,-65,112);glow.addColorStop(0,phase===3?"#d8ecb477":"#9fd2ae55");glow.addColorStop(1,"#8eb6aa00");ctx.fillStyle=glow;ctx.beginPath();ctx.arc(0,-65,112,0,Math.PI*2);ctx.fill();
      ctx.fillStyle="#07131099";ctx.beginPath();ctx.ellipse(0,60,65,12,0,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle="#527d67";ctx.lineWidth=12;ctx.lineCap="round";
      for(const side of [-1,1]){ctx.beginPath();ctx.moveTo(side*26,-52);ctx.quadraticCurveTo(side*58,-35+Math.sin(time*.003+side)*8,side*51,-4);ctx.stroke();}
      ctx.fillStyle="#294d3a";ctx.beginPath();ctx.ellipse(0,-49,43,57,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle="#557b56";ctx.beginPath();ctx.ellipse(0,-81,37,39,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle="#9cbd83";ctx.beginPath();ctx.moveTo(-30,-100);ctx.quadraticCurveTo(-48,-139,-17,-130);ctx.quadraticCurveTo(-5,-155,8,-127);ctx.quadraticCurveTo(36,-145,31,-101);ctx.closePath();ctx.fill();
      ctx.fillStyle="#c7df9d";ctx.beginPath();ctx.arc(0,-80,20,0,Math.PI*2);ctx.fill();
      ctx.fillStyle="#26382c";ctx.beginPath();ctx.ellipse(-9,-84,3.8,6,0,0,Math.PI*2);ctx.ellipse(9,-84,3.8,6,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle="#fff0b3";ctx.beginPath();ctx.arc(-10,-86,1.5,0,Math.PI*2);ctx.arc(8,-86,1.5,0,Math.PI*2);ctx.fill();
      ctx.fillStyle="#dfd39a";ctx.beginPath();ctx.arc(0,-48,9+Math.sin(time*.004)*1.5,0,Math.PI*2);ctx.fill();
      for(let i=0;i<5;i++){ctx.save();ctx.translate(Math.sin(time*.0018+i)*48,-112-i%2*9);ctx.rotate(time*.001+i);ctx.fillStyle=i%2?"#b7d49a":"#d8dfad";ctx.beginPath();ctx.ellipse(0,0,8,15,.45,0,Math.PI*2);ctx.fill();ctx.restore();}
      if(boss?.flash>0){ctx.globalAlpha=Math.min(.65,boss.flash*3);ctx.fillStyle="#f5f4d5";ctx.beginPath();ctx.ellipse(0,-69,49,67,0,0,Math.PI*2);ctx.fill();}
      ctx.restore();if(!bossFight)drawSmallLabel(x,GROUND-185,"VIGÍA DEL CLARO","#bedba8");return;
    }
    const defeated=hasBoss(area.boss.id),pulse=.5+.5*Math.sin(time*.002);
    ctx.save();ctx.translate(baseX,GROUND-55+Math.sin(time*.0018)*4);if(defeated)ctx.globalAlpha=.55;
    ctx.fillStyle="#090f20aa";ctx.beginPath();ctx.ellipse(0,57,57,11,0,0,Math.PI*2);ctx.fill();
    ctx.globalAlpha=defeated?.55:1;ctx.fillStyle=area.far;roundRect(ctx,-42,-60,84,100,26,true);
    ctx.fillStyle=area.near;roundRect(ctx,-34,-98,68,58,22,true);ctx.fillStyle=area.accent;
    ctx.beginPath();ctx.arc(-25,-100,19,0,Math.PI*2);ctx.arc(0,-114,18,0,Math.PI*2);ctx.arc(25,-100,19,0,Math.PI*2);ctx.fill();
    ctx.globalAlpha=.5+.4*pulse;ctx.fillStyle="#fff4d6";ctx.beginPath();ctx.arc(-13,-79,4,0,Math.PI*2);ctx.arc(13,-79,4,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  function drawBossTelegraphs(time){
    if(!bossFight)return;
    for(const hazard of bossFight.hazards){
      const warning=hazard.state==="warn";ctx.save();ctx.globalAlpha=warning?.28+.16*Math.sin(time*.025):.82;
      if(warning){ctx.fillStyle="#e8dca0";ctx.fillRect(hazard.x-hazard.width/2,GROUND-36,hazard.width,34);ctx.strokeStyle="#f0e6b3";ctx.lineWidth=2;ctx.setLineDash([4,4]);ctx.strokeRect(hazard.x-hazard.width/2,GROUND-36,hazard.width,34);}
      else{ctx.fillStyle="#e4f0c8";for(let i=0;i<4;i++){const x=hazard.x-hazard.width/2+i*hazard.width/4;ctx.beginPath();ctx.moveTo(x,GROUND);ctx.lineTo(x+hazard.width/8,GROUND-34);ctx.lineTo(x+hazard.width/4,GROUND);ctx.fill();}}
      ctx.restore();
    }
    if(bossFight.attackState==="tell"){ctx.save();ctx.globalAlpha=.22+.18*Math.sin(time*.03);ctx.fillStyle="#e2eebd";ctx.beginPath();ctx.ellipse(bossFight.x,GROUND-106,55,68,0,0,Math.PI*2);ctx.fill();ctx.restore();}
  }
  function drawEnemies(time){
    for(const enemy of areaEnemies){
      if(!enemy.alive)continue;
      const bob=Math.sin(time*.006+enemy.phase)*3;
      ctx.save();ctx.translate(enemy.x,enemy.y+bob);
      ctx.globalAlpha=enemy.flash>0?.72:1;
      ctx.fillStyle=enemy.color;
      if(enemy.dummy){
        ctx.strokeStyle="#e8e0ff";ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,24,0,Math.PI*2);ctx.stroke();
        ctx.fillStyle=enemy.color;ctx.beginPath();ctx.ellipse(0,0,18,24,Math.sin(time*.003+enemy.phase)*.06,0,Math.PI*2);ctx.fill();
        ctx.fillStyle="#20213d";ctx.beginPath();ctx.arc(-6,-5,2.5,0,Math.PI*2);ctx.arc(6,-5,2.5,0,Math.PI*2);ctx.fill();
        ctx.fillStyle="#f5edff";ctx.font="bold 9px system-ui";ctx.textAlign="center";ctx.fillText("PRÁCTICA",0,-36);
      }else{
        ctx.beginPath();ctx.ellipse(0,0,20,17,Math.sin(enemy.phase)*.08,0,Math.PI*2);ctx.fill();
        ctx.fillStyle="#1c203b";ctx.beginPath();ctx.arc(-7,-3,3,0,Math.PI*2);ctx.arc(7,-3,3,0,Math.PI*2);ctx.fill();
        ctx.fillStyle="#fff2d9";ctx.beginPath();ctx.arc(-8,-4,1,0,Math.PI*2);ctx.arc(6,-4,1,0,Math.PI*2);ctx.fill();
      }
      ctx.fillStyle="#11172a";roundRect(ctx,-18,-28,36,4,2,true);
      ctx.fillStyle="#f2a6c6";roundRect(ctx,-18,-28,36*Math.max(0,enemy.hp/enemy.maxHp),4,2,true);
      ctx.restore();
    }
  }
  function spawnImpact(x,y,color,count=8){
    if(gameSettings.graphics==="low")count=Math.max(2,Math.floor(count*.4));
    else if(gameSettings.graphics==="medium")count=Math.max(3,Math.floor(count*.75));
    for(let index=0;index<count;index++){
      const angle=(Math.PI*2*index/count)+(Math.random()-.5)*.35,speed=38+Math.random()*115;
      visualEffects.push({x,y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed-18,
        life:.22+Math.random()*.24,maxLife:.46,size:1.8+Math.random()*2.7,color,gravity:140});
    }
    if(visualEffects.length>90)visualEffects=visualEffects.slice(-90);
  }
  function updateVisualEffects(dt){
    for(const effect of visualEffects){
      effect.life-=dt;effect.vx*=Math.pow(.08,dt);effect.vy+=effect.gravity*dt;
      effect.x+=effect.vx*dt;effect.y+=effect.vy*dt;
    }
    visualEffects=visualEffects.filter(effect=>effect.life>0);
  }
  function drawVisualEffects(){
    for(const effect of visualEffects){
      ctx.save();ctx.globalAlpha=Math.max(0,effect.life/effect.maxLife);
      ctx.fillStyle=effect.color;ctx.shadowColor=effect.color;ctx.shadowBlur=7;
      ctx.beginPath();ctx.arc(effect.x,effect.y,effect.size*Math.max(.25,effect.life/effect.maxLife),0,Math.PI*2);ctx.fill();
      ctx.restore();
    }
  }
  function drawCombatProjectiles(){
    for(const projectile of projectiles){
      ctx.save();ctx.globalAlpha=.86;ctx.fillStyle=projectile.friendly?"#b8a6ff":"#ffaecc";ctx.shadowColor=ctx.fillStyle;ctx.shadowBlur=18;
      ctx.beginPath();ctx.arc(projectile.x,projectile.y,projectile.radius||12,0,Math.PI*2);ctx.fill();ctx.restore();
    }
  }
  function drawAttackEffect(){
    if(player.attackTimer<=0)return;
    const progress=1-player.attackTimer/player.attackDuration,alpha=Math.max(0,Math.sin(progress*Math.PI));
    ctx.save();ctx.lineCap="round";ctx.lineJoin="round";
    if(player.attackDirection==="up"){
      ctx.translate(player.x+player.w/2,player.y+player.h/2-9);
      ctx.globalAlpha=alpha*.95;ctx.strokeStyle="#fff2cf";ctx.lineWidth=8;
      ctx.beginPath();ctx.arc(0,-8,48,Math.PI*1.08,Math.PI*1.92);ctx.stroke();
      ctx.globalAlpha=alpha*.72;ctx.strokeStyle="#cbb9ff";ctx.lineWidth=3;
      ctx.beginPath();ctx.arc(0,-8,59,Math.PI*1.12,Math.PI*1.88);ctx.stroke();
      for(let index=0;index<3;index++){
        ctx.globalAlpha=alpha*.8;ctx.fillStyle="#fff6da";
        ctx.beginPath();ctx.arc((index-1)*22,-59-Math.sin(progress*Math.PI)*12,3,0,Math.PI*2);ctx.fill();
      }
    }else if(player.attackDirection==="down"){
      ctx.translate(player.x+player.w/2,player.y+player.h/2+15);
      ctx.globalAlpha=alpha*.95;ctx.strokeStyle="#fff2cf";ctx.lineWidth=8;
      ctx.beginPath();ctx.arc(0,10,48,Math.PI*.08,Math.PI*.92);ctx.stroke();
      ctx.globalAlpha=alpha*.72;ctx.strokeStyle="#cbb9ff";ctx.lineWidth=3;
      ctx.beginPath();ctx.arc(0,10,59,Math.PI*.1,Math.PI*.9);ctx.stroke();
    }else if(player.attackDirection==="side"){
      ctx.translate(player.x+player.w/2+player.facing*40,player.y+player.h/2);ctx.scale(player.facing,1);
      ctx.globalAlpha=alpha;ctx.strokeStyle="#fff0c9";ctx.lineWidth=8;
      ctx.beginPath();ctx.arc(0,0,41,-.98,.98);ctx.stroke();
      ctx.globalAlpha=alpha*.75;ctx.strokeStyle="#bdaaff";ctx.lineWidth=3;
      ctx.beginPath();ctx.arc(0,0,51,-.9,.9);ctx.stroke();
    }else{
      ctx.translate(player.x+player.w/2,player.y+player.h/2);ctx.globalAlpha=alpha*.8;
      ctx.strokeStyle="#ffe6a9";ctx.lineWidth=4;ctx.beginPath();ctx.arc(0,0,34+progress*24,0,Math.PI*2);ctx.stroke();
    }
    ctx.restore();
  }

  let roomTransition=null;
  let audioContext=null,audioMaster=null,musicBus=null,sfxBus=null;
  let musicEnabled=true,musicProfileKey="",musicNextTime=0,musicStep=0,musicLastNote=-1,musicChordIndex=-1;
  const MUSIC_PROFILES=[
    {root:52,bpm:84,scale:[0,2,3,7,10],chords:[[0,3,7],[5,8,12],[3,7,10],[7,10,14]]},
    {root:47,bpm:78,scale:[0,2,5,7,9],chords:[[0,4,7],[5,9,12],[7,11,14],[2,5,9]]},
    {root:54,bpm:92,scale:[0,2,4,7,9],chords:[[0,4,7],[4,7,11],[5,9,12],[2,5,9]]},
    {root:49,bpm:88,scale:[0,2,3,7,9],chords:[[0,3,7],[7,10,14],[5,8,12],[3,7,10]]},
    {root:57,bpm:96,scale:[0,2,5,7,11],chords:[[0,4,7],[3,7,10],[5,9,12],[7,11,14]]},
    {root:50,bpm:102,scale:[0,2,4,7,9],chords:[[0,4,7],[2,5,9],[7,11,14],[5,9,12]]},
    {root:53,bpm:76,scale:[0,2,3,7,8],chords:[[0,3,7],[8,12,15],[5,8,12],[3,7,10]]}
  ];

  function ensureAudio(){
    if(!audioContext){
      const AudioCtor=window.AudioContext||window.webkitAudioContext;
      if(!AudioCtor)return false;
      try{
        audioContext=new AudioCtor();
        audioMaster=audioContext.createGain();
        audioMaster.gain.value=gameSettings.volume/100;
        audioMaster.connect(audioContext.destination);
        musicBus=audioContext.createGain();
        musicBus.gain.value=musicEnabled?.18:0;
        musicBus.connect(audioMaster);
        sfxBus=audioContext.createGain();
        sfxBus.gain.value=.38;
        sfxBus.connect(audioMaster);
        musicNextTime=audioContext.currentTime+.1;
      }catch(error){
        console.warn("[BIXIE][AUDIO]",error.message);
        return false;
      }
    }
    if(audioContext.state==="suspended")audioContext.resume().catch(()=>{});
    return true;
  }

  function midiHz(note){return 440*Math.pow(2,(note-69)/12);}

  function scheduleTone(note,when,duration,volume=.02,wave="sine",bus=musicBus,pan=0){
    if(!audioContext||!bus)return;
    const oscillator=audioContext.createOscillator();
    const gain=audioContext.createGain();
    const filter=audioContext.createBiquadFilter();
    const panner=audioContext.createStereoPanner();
    oscillator.type=wave;
    oscillator.frequency.setValueAtTime(midiHz(note),when);
    filter.type="lowpass";
    filter.frequency.setValueAtTime(wave==="sine"?1900:2800,when);
    panner.pan.setValueAtTime(Math.max(-.8,Math.min(.8,pan)),when);
    gain.gain.setValueAtTime(.0001,when);
    gain.gain.exponentialRampToValueAtTime(Math.max(.0002,volume),when+.035);
    gain.gain.exponentialRampToValueAtTime(.0001,when+Math.max(.09,duration));
    oscillator.connect(filter);
    filter.connect(gain);
    gain.connect(panner);
    panner.connect(bus);
    oscillator.start(when);
    oscillator.stop(when+duration+.05);
  }

  function playSfx(kind){
    if(!ensureAudio())return;
    const now=audioContext.currentTime;
    const sounds={
      jump:[[72,.13,.03,"triangle"],[79,.12,.015,"sine"]],
      land:[[48,.08,.024,"triangle"],[61,.08,.012,"sine"]],
      dash:[[78,.09,.025,"triangle"],[94,.12,.012,"sine"]],
      hit:[[46,.12,.05,"triangle"],[58,.09,.02,"sawtooth"]],
      damage:[[39,.2,.04,"sawtooth"],[43,.18,.025,"triangle"]],
      collect:[[79,.13,.03,"sine"],[86,.16,.022,"sine"],[91,.2,.014,"triangle"]],
      door:[[60,.18,.025,"sine"],[67,.22,.018,"triangle"]],
      save:[[62,.18,.025,"sine"],[74,.22,.026,"sine"],[81,.28,.018,"triangle"]],
      boss:[[43,.27,.035,"triangle"],[55,.3,.035,"sawtooth"],[67,.4,.022,"sine"]],
      "boss-clear":[[67,.2,.027,"sine"],[74,.22,.027,"sine"],[79,.28,.022,"triangle"],[86,.42,.018,"sine"]]
    };
    for(const [index,item] of (sounds[kind]||[]).entries()){
      scheduleTone(item[0],now+index*.075,item[1],item[2],item[3],sfxBus,index%2?.2:-.2);
    }
  }

  function toggleMusic(){
    musicEnabled=!musicEnabled;
    if(ensureAudio()){
      musicBus.gain.cancelScheduledValues(audioContext.currentTime);
      musicBus.gain.setTargetAtTime(musicEnabled?.18:0,audioContext.currentTime,.22);
      if(musicEnabled)musicNextTime=audioContext.currentTime+.08;
    }
    const button=$("music-toggle");
    if(button){
      button.textContent=musicEnabled?"♫":"♪";
      button.setAttribute("aria-label",musicEnabled?"Silenciar música":"Activar música");
      button.title=musicEnabled?"Silenciar música":"Activar música";
    }
  }

  function scheduleMusicStep(step,when,beat,profile,inCombat){
    const slot=step%8;
    if(slot===0){
      let next=Math.floor(Math.random()*profile.chords.length);
      if(next===musicChordIndex){
        next=(next+1+Math.floor(Math.random()*(profile.chords.length-1)))%profile.chords.length;
      }
      musicChordIndex=next;
    }
    const chord=profile.chords[Math.max(0,musicChordIndex)];
    if(slot===0){
      for(let index=0;index<chord.length;index++){
        scheduleTone(profile.root+chord[index]+12,when,beat*3.6,.011+(index===0?.003:0),"sine",musicBus,(index-1)*.34);
      }
      scheduleTone(profile.root-12,when,beat*1.35,.023,"triangle",musicBus,-.08);
    }
    if(slot===4)scheduleTone(profile.root+chord[0]-12,when,beat*1.1,.018,"triangle",musicBus,.08);
    if(Math.random()<(inCombat?.88:.58)){
      let degree=Math.floor(Math.random()*profile.scale.length);
      if(degree===musicLastNote)degree=(degree+1+Math.floor(Math.random()*2))%profile.scale.length;
      musicLastNote=degree;
      const octave=Math.random()<.8?24:36;
      scheduleTone(profile.root+octave+profile.scale[degree],when,beat*(.28+Math.random()*.56),.01+Math.random()*.012,"triangle",musicBus,(Math.random()-.5)*.65);
    }
    if((slot===2||slot===6)&&Math.random()<(inCombat?.8:.4)){
      const note=profile.root+36+chord[Math.floor(Math.random()*chord.length)];
      scheduleTone(note,when,beat*.24,.007,"sine",musicBus,.4);
    }
    if(inCombat&&slot===0)scheduleTone(profile.root-24,when,beat*.42,.03,"sawtooth",musicBus,0);
  }

  function updateMusic(){
    if(!state.started||!musicEnabled||!audioContext)return;
    const regionIndex=Math.max(0,areaIndex(state.currentArea));
    const room=currentRoom();
    const profile=MUSIC_PROFILES[regionIndex];
    const inCombat=Boolean(bossFight);
    const key=regionIndex+":"+room.index+":"+(inCombat?"battle":"explore");
    if(key!==musicProfileKey){
      musicProfileKey=key;
      musicStep=0;
      musicLastNote=-1;
      musicChordIndex=-1;
      musicNextTime=audioContext.currentTime+.08;
      musicBus.gain.cancelScheduledValues(audioContext.currentTime);
      musicBus.gain.setTargetAtTime(inCombat?.23:.18,audioContext.currentTime,.85);
    }
    const beat=60/(profile.bpm+(inCombat?9:0)+(room.index===2?2:0));
    while(musicNextTime<audioContext.currentTime+1.15){
      scheduleMusicStep(musicStep,musicNextTime,beat,profile,inCombat);
      musicStep++;
      musicNextTime+=beat/2;
    }
  }

  function drawRoomPortal(x,area,time,direction){
    const pulse=.5+.5*Math.sin(time*.003);
    ctx.save();
    ctx.translate(x,GROUND);
    ctx.lineWidth=5;
    ctx.strokeStyle=area.accent;
    ctx.globalAlpha=.48+.2*pulse;
    ctx.beginPath();
    ctx.moveTo(-21,0);
    ctx.lineTo(-21,-72);
    ctx.quadraticCurveTo(0,-108,21,-72);
    ctx.lineTo(21,0);
    ctx.stroke();
    ctx.globalAlpha=.1+.12*pulse;
    ctx.fillStyle=area.accent;
    ctx.beginPath();
    ctx.moveTo(-16,0);
    ctx.lineTo(-16,-70);
    ctx.quadraticCurveTo(0,-99,16,-70);
    ctx.lineTo(16,0);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha=.8;
    ctx.fillStyle="#f6efff";
    ctx.font="bold 10px system-ui";
    ctx.textAlign="center";
    ctx.fillText(direction>0?"›":"‹",0,-49);
    ctx.restore();
  }

  function drawRoomDoors(area,time){
    const room=currentRoom();
    if(room.exitLeftX!==null)drawRoomPortal(room.exitLeftX,area,time,-1);
    if(room.exitRightX!==null)drawRoomPortal(room.exitRightX,area,time,1);
  }

  document.addEventListener("keydown",onKeyDown);
  document.addEventListener("keyup",event=>releaseKey(event.code));
  window.addEventListener("blur",()=>{inputKeys.clear();touchInputs.clear();});
  $("start-game").addEventListener("click",startGame);
  $("open-start-settings").addEventListener("click",()=>openPauseMenu("main","graphics"));
  $("pause-toggle").addEventListener("click",togglePause);
  $("pause-resume").addEventListener("click",closePauseMenu);
  $("return-to-main").addEventListener("click",returnToMainMenu);
  $("fullscreen-toggle").addEventListener("click",toggleFullscreen);
  document.addEventListener("fullscreenchange",refreshFullscreenButton);
  $("music-toggle").addEventListener("click",toggleMusic);
  $("music-toggle-settings").addEventListener("click",toggleMusic);
  $("story-continue").addEventListener("click",closeStory);
  $("close-adventure-menu").addEventListener("click",closeAdventureMenu);
  $("test-dialogue").addEventListener("click",runTestInteraction);
  $("amulet-equip-button").addEventListener("click",equipSelectedAmulet);
  $("reset-dummies").addEventListener("click",resetPracticeDummies);
  $("restore-test-stats").addEventListener("click",()=>{
    state.hearts=MAX_HEARTS+(amuletEquipped("spring-heart")?1:0);
    state.energy=100;renderHud();renderInventory();addMessage("Vida y energía restauradas.");
  });
  $("simulate-test-hit").addEventListener("click",simulatePracticeHit);
  $("action-attack").addEventListener("click",()=>performMelee("side"));
  $("action-up-attack").addEventListener("click",()=>performMelee("up"));
  $("action-down-attack").addEventListener("click",()=>performMelee("down"));
  $("action-pulse").addEventListener("click",launchBellPulse);
  $("action-dash").addEventListener("click",()=>{if(player.dashCooldown<=0&&useDashEnergy())startPlayerDash();});
  document.querySelectorAll(".adventure-tab").forEach(button=>button.addEventListener("click",()=>togglePanel(button.dataset.tab)));
  document.querySelectorAll(".world-tool[data-open-tab]").forEach(button=>button.addEventListener("click",()=>togglePanel(button.dataset.openTab)));
  document.querySelectorAll("[data-pause-tab]").forEach(button=>button.addEventListener("click",()=>setPauseTab(button.dataset.pauseTab)));
  $("graphics-quality").addEventListener("change",event=>{gameSettings.graphics=event.target.value;saveSettings();applySettings();});
  $("master-volume").addEventListener("input",event=>{gameSettings.volume=Number(event.target.value);saveSettings();applySettings();});
  $("mobile-hud-enabled").addEventListener("change",event=>{gameSettings.mobileHud=event.target.checked;saveSettings();applySettings();});
  $("mobile-hud-scale").addEventListener("input",event=>{gameSettings.mobileScale=Number(event.target.value);saveSettings();applySettings();});
  $("mobile-hud-opacity").addEventListener("input",event=>{gameSettings.mobileOpacity=Number(event.target.value);saveSettings();applySettings();});
  $("mobile-hud-position").addEventListener("change",event=>{gameSettings.mobilePosition=event.target.value;saveSettings();applySettings();});
  $("keybind-reset").addEventListener("click",()=>{gameSettings.bindings={...DEFAULT_BINDINGS};rebindAction=null;saveSettings();renderKeybinds();});
  $("practice-toggle").addEventListener("click",resetPracticeDummies);
  document.querySelectorAll(".touch-button").forEach(button=>{
    const key=button.dataset.key;
    const down=event=>{
      event.preventDefault();
      if(key)touchInputs.add(key);
      if(button.dataset.direction==="up"){touchInputs.add("KeyW");touchInputs.add("KeyJ");}
      if(button.dataset.direction==="down"){touchInputs.add("KeyS");touchInputs.add("KeyJ");}
      if(button.dataset.direction==="side")touchInputs.add("KeyJ");
      if(key==="Space")inputKeys.add("jump-pressed");
      if(key==="ShiftLeft")inputKeys.add("dash-pressed");
    };
    const up=event=>{
      event.preventDefault();
      if(key)touchInputs.delete(key);
      touchInputs.delete("KeyW");touchInputs.delete("KeyS");touchInputs.delete("KeyJ");
    };
    button.addEventListener("pointerdown",down);
    button.addEventListener("pointerup",up);
    button.addEventListener("pointercancel",up);
    button.addEventListener("pointerleave",up);
  });
  document.addEventListener("pointerdown",()=>{if(musicEnabled)ensureAudio();},{once:true});
  document.addEventListener("keydown",()=>{if(musicEnabled)ensureAudio();},{once:true});

  // Prevent browser zoom and page scrolling only while the user is playing on the canvas.
  canvas.addEventListener("pointerdown",event=>{canvas.focus?.();if(event.button===0&&!modal)inputKeys.add("KeyJ");});
  window.addEventListener("pointerup",()=>inputKeys.delete("KeyJ"));
  window.addEventListener("beforeunload",storeLocal);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)saveGame(true);});

  loadSave().then(()=>{
    loadRoomRuntime(currentArea(),TRAINING_ROOM);renderInventory();renderAmulets();renderHud();refreshPanels();renderPracticeMap();refreshCombatHud();refreshFullscreenButton();
    resizeCanvas();
    requestAnimationFrame(loop);
  }).catch(error=>{
    console.warn("[BIXIE][ADVENTURE] No se pudo inicializar la partida:",error);
    setSaveStatus("Guardado local disponible","error");
    $("login-link").hidden=false;
    refreshCombatHud();refreshFullscreenButton();resizeCanvas();
    requestAnimationFrame(loop);
  });
  window.addEventListener("resize",resizeCanvas);
})();