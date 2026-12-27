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
    boss:{id:PRACTICE_BOSS_ID,name:"Vigía del Claro",icon:"🌿",intro:"Un antiguo guardián del bosque despierta entre raíces y campanas.",reward:null,challengeMode:"plate",phases:[{name:"Hojas errantes"},{name:"Raíces cruzadas"},{name:"Cielo de semillas"}]},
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
    allyX:null,pageX:null,bossX:null,objects:[],style:"training-arena",
    mechanic:"none",mechanicX:null,gateX:null,wallX:null,bridgeX:null,vineX:null,
    water:false,ambientSeed:77
  });
  const BOSS_ROOM=Object.freeze({
    id:"training-vigia-sanctum",areaId:"bosque",index:-1,name:"Santuario del Vigía",
    startX:0,endX:ROOM_WIDTH,width:ROOM_WIDTH,spawnX:220,exitLeftX:null,exitRightX:null,
    groundSegments:[{x:0,y:GROUND,w:ROOM_WIDTH}],
    platforms:[{x:270,y:390,w:160},{x:540,y:342,w:170},{x:835,y:390,w:170}],
    spikes:[],orbs:[],enemyIndices:[],enemySpots:[],allyX:null,pageX:null,bossX:1015,challengePlate:{x:488,w:118},
    objects:[],style:"boss-sanctum",mechanic:"none",mechanicX:null,gateX:null,
    wallX:null,bridgeX:null,vineX:null,water:false,ambientSeed:204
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
    {id:"thorn-mark",name:"Marca de espinas",icon:"♧",cost:2,tone:"#e6a5ad",description:"Cuando la vitalidad está baja, los ataques se vuelven más contundentes.",effect:"Daño +1 con 2 corazones o menos."},
    {id:"reed-heart",name:"Corazón de junco",icon:"♧",cost:2,tone:"#a8d7c1",description:"Una reserva flexible devuelve energía mientras avanzas.",effect:"Regeneración de energía +3/s."},
    {id:"storm-seed",name:"Semilla de tormenta",icon:"✺",cost:3,tone:"#d6bd91",description:"El abanico de esporas se abre en más direcciones.",effect:"El abanico lanza 2 esporas adicionales."},
    {id:"root-braid",name:"Trenza de raíz",icon:"⌘",cost:2,tone:"#b6c79b",description:"Las raíces responden con más fuerza cuando las invocas.",effect:"Onda de raíces +2 de daño."},
    {id:"dawn-shell",name:"Concha del alba",icon:"◖",cost:2,tone:"#d5c7a1",description:"Una capa ligera prolonga la protección tras un impacto.",effect:"Invulnerabilidad +0,25 s."}
  ]);
  const SPELLS=Object.freeze([
    {id:"echo-bell",name:"Pulso de campana",icon:"✦",key:"K",cost:25,cooldown:1.35,description:"Una nota concentrada viaja en línea recta y alcanza objetivos a distancia."},
    {id:"spore-fan",name:"Abanico de esporas",icon:"❋",key:"L",cost:28,cooldown:2.35,description:"Tres semillas salen en abanico para cubrir una zona amplia."},
    {id:"root-wave",name:"Onda de raíces",icon:"⌁",key:"U",cost:36,cooldown:3.4,description:"Una raíz baja recorre el suelo y golpea a los objetivos que encuentre."}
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
    Space:"jump", ArrowUp:"jump", KeyW:"lookUp", KeyS:"lookDown", ShiftLeft:"dash", ShiftRight:"dash",
    KeyE:"interact", Enter:"interact", KeyK:"spell", KeyL:"spellFan", KeyU:"spellRoot", KeyH:"hint"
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
  let lightActive = false;
  let pageReadForArea = new Set();
  let inputKeys = new Set();
  let touchInputs = new Set();
  let trainingMode=true;
  let trainingReturn=null;
  let bossArenaActive=false;
  let speakerRevealTimer=null;
  let pauseOpen=false;
  let pauseMenuMode="pause";
  let rebindAction=null;
  let selectedAmuletId="sharp-claw";
  const DEFAULT_BINDINGS=Object.freeze({left:"KeyA",right:"KeyD",jump:"Space",lookUp:"KeyW",lookDown:"KeyS",attack:"KeyJ",pulse:"KeyK",spellFan:"KeyL",spellRoot:"KeyU",dash:"ShiftLeft",interact:"KeyE",equip:"KeyR",map:"KeyM",inventory:"KeyI",pause:"Escape"});
  const DEFAULT_SETTINGS=Object.freeze({volume:70,graphics:"high",mobileHud:true,mobileScale:100,mobileOpacity:92,mobilePosition:"bottom",bindings:{...DEFAULT_BINDINGS}});
  let gameSettings=(()=>{
    try{
      const saved=JSON.parse(localStorage.getItem(SETTINGS_KEY)||"null")||{};
      const old=saved.bindings||{};
      const bindings={...DEFAULT_BINDINGS,...old};
      bindings.lookUp=old.lookUp||"KeyW";
      bindings.lookDown=old.lookDown||"KeyS";
      bindings.interact=!old.interact||old.interact==="KeyF"?"KeyE":old.interact;
      bindings.equip=!old.equip||old.equip==="KeyE"?"KeyR":old.equip;
      delete bindings.upAttack;delete bindings.downAttack;
      bindings.spellFan=old.spellFan||"KeyL";
      bindings.spellRoot=old.spellRoot||"KeyU";
      return {...DEFAULT_SETTINGS,...saved,bindings};
    }catch{return {...DEFAULT_SETTINGS,bindings:{...DEFAULT_BINDINGS}};}
  })();
  let visualEffects=[];
  let landingTimer=0;
  let cooldownHudClock=0;

  const player = {
    x:76,y:GROUND-44,w:40,h:44,vx:0,vy:0,grounded:true,jumps:0,facing:1,
    dashTimer:0,dashCooldown:0,climbing:false,wallCling:false,wallSide:0,wingTimer:0,pogoTimer:0,anim:0,checkpoint:76,
    attackTimer:0,attackDuration:.24,attackCooldown:0,attackDirection:"side",
    attackKick:0,hurtTimer:0,interactTimer:0,landTimer:0,lookDirection:0,challengeTimer:0,challengeDirection:0,sporeFanCooldown:0,rootWaveCooldown:0,safeSurface:{x:130,y:GROUND-44,roomId:"training-test-room"}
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
    player.grounded=true;player.jumps=0;player.facing=1;player.wallCling=false;player.wallSide=0;player.wingTimer=0;player.pogoTimer=0;player.lookDirection=0;player.safeSurface={x:130,y:GROUND-player.h,roomId:TRAINING_ROOM.id};
    player.attackTimer=0;player.attackCooldown=0;player.specialCooldown=0;player.sporeFanCooldown=0;player.rootWaveCooldown=0;player.dashCooldown=0;player.invulnerabilityTimer=0;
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
    if(bossArenaActive)return BOSS_ROOM;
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
    if(name==="inventory")renderInventory();if(name==="map")renderPracticeMap();if(name==="charms")renderAmulets();if(name==="spells")renderSpells();if(name==="interact")refreshInteractionPanel();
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
    const aliases={left:"ArrowLeft",right:"ArrowRight",jump:"Space",attack:"KeyJ",lookUp:"KeyW",lookDown:"KeyS",spellFan:"KeyL",spellRoot:"KeyU"};
    for(const [action,alias] of Object.entries(aliases))if(binding(action)===code)inputKeys.delete(alias);
    if(binding("dash")===code)inputKeys.delete("dash-pressed");
    if(binding("pulse")===code)inputKeys.delete("special-pressed");
  }

  function nearestTarget(){
    const area=currentArea(),room=currentRoom(),center=player.x+player.w/2,candidates=[];
    if(room.allyX!==null)candidates.push({type:"ally",x:room.allyX,distance:Math.abs(center-room.allyX)});
    if(trainingMode&&!bossArenaActive)candidates.push({type:"practiceNpc",x:PRACTICE_NPC_X,distance:Math.abs(center-PRACTICE_NPC_X)});
    if(room.pageX!==null)candidates.push({type:"page",x:room.pageX,distance:Math.abs(center-room.pageX)});
    for(const object of areaObjects){
      if(!object.used&&["chest","shrine","cabin"].includes(object.type))candidates.push({type:object.type,x:object.x,distance:Math.abs(center-object.x),object});
    }
    if(room.exitLeftX!==null){const destination=roomFor(area.id,room.index-1);candidates.push({type:"door",x:room.exitLeftX,distance:Math.abs(center-room.exitLeftX),destination,direction:-1});}
    if(room.exitRightX!==null){const destination=roomFor(area.id,room.index+1);candidates.push({type:"door",x:room.exitRightX,distance:Math.abs(center-room.exitRightX),destination,direction:1});}
    return candidates.sort((a,b)=>a.distance-b.distance)[0]||null;
  }
  function interact(){
    if(bossArenaActive){addMessage("El Vigía está en su santuario. Acércate a la placa para desafiarlo.");return;}
    const target=nearestTarget();
    if(!target||target.distance>112){addMessage("No hay nadie cerca con quien interactuar.");return;}
    if(target.type==="practiceNpc"){
      showStory("✦","Nara · Guía del campo","¡Hola, Bixie! Los pinchos te devuelven a la última superficie segura. E sirve para hablar con los personajes. W y S hacen que Bixie mire arriba o abajo; con J, W golpea hacia arriba y S hace el pogo. Los hechizos se lanzan con K, L y U.","Bixie: ¡Gracias, Nara! Voy a intentarlo.");return;
    }
    if(target.type==="boss"){openBoss();return;}
    if(target.type==="ally"){const area=currentArea();showStory(area.ally.icon||"✦",area.ally.name||"Habitante del valle",area.ally.text||"¡Qué bueno verte por aquí! El sendero está tranquilo hoy.","Bixie: Gracias por recibirme.");return;}
    if(target.type==="chest"){openAreaObject(target.object);return;}
    if(target.type==="shrine"){useShrine(target.object);return;}
    if(target.type==="cabin"){useCabin(target.object);return;}
    if(target.type==="door"){transitionRoom(target.destination,target.direction);return;}
    if(target.type==="page"){showStory("📖","Página del valle","Unas notas antiguas describen los caminos, las criaturas y los secretos de esta región.","Bixie: Seguiré leyendo más adelante.");return;}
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

  function updateBossChallengePlate(room){
    const lookedUp=inputKeys.delete("look-up-pressed"),lookedDown=inputKeys.delete("look-down-pressed");
    if(!bossArenaActive||!room.challengePlate||bossFight||player.challengeTimer>0||currentArea().boss.challengeMode!=="plate")return;
    const plate=room.challengePlate,center=player.x+player.w/2;
    const standing=player.grounded&&Math.abs(center-plate.x)<=plate.w/2;
    const striking=inputKeys.has("KeyJ")||touchInputs.has("KeyJ");
    if(!standing||striking||(!lookedUp&&!lookedDown))return;
    player.challengeDirection=lookedUp?-1:1;player.challengeTimer=.88;player.lookDirection=player.challengeDirection;
    player.vx=0;player.vy=0;addMessage(lookedUp?"Bixie levanta la mirada y acepta el desafío.":"Bixie inclina la cabeza y acepta el desafío.");
    playSfx("save");
  }
  function update(dt){
    if(modal||!state.started||roomTransition||!$("adventure-sidebar").hidden)return;
    const area=currentArea(),room=currentRoom();
    if(player.challengeTimer>0){
      player.challengeTimer=Math.max(0,player.challengeTimer-dt);player.lookDirection=player.challengeDirection;player.vx=0;player.vy=0;
      if(player.challengeTimer<=0){player.challengeDirection=0;openBoss();}
      updateVisualEffects(dt);return;
    }
    const left=inputKeys.has("ArrowLeft")||inputKeys.has("KeyA")||touchInputs.has("ArrowLeft");
    const right=inputKeys.has("ArrowRight")||inputKeys.has("KeyD")||touchInputs.has("ArrowRight");
    const jump=inputKeys.has("Space")||inputKeys.has("ArrowUp")||touchInputs.has("Space");
    const up=inputKeys.has("KeyW")||touchInputs.has("KeyW");
    const down=inputKeys.has("KeyS")||touchInputs.has("KeyS");
    const attackHeld=inputKeys.has("KeyJ")||touchInputs.has("KeyJ");
    player.lookDirection=attackHeld?0:up?-1:down?1:0;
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
        player.landTimer=0;spawnImpact(player.x+player.w/2,player.y+player.h,"#a9a2bb",3);playSfx("jump");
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
    if(trainingMode&&!bossArenaActive&&!wasGrounded&&player.y+player.h>198){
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
    updateBossChallengePlate(room);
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
    if(trainingMode&&!bossArenaActive)drawPracticeClimbWalls(time);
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
    if(trainingMode&&!bossArenaActive)drawPracticeNpc(time);
    drawGuardian(area,time);
    drawBossTelegraphs(time);
    drawCat(player,time);
    drawAttackEffect();
    ctx.restore();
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
    if(room.style==="boss-sanctum"){
      const sky=ctx.createLinearGradient(0,0,0,GROUND);
      sky.addColorStop(0,"#111d27");sky.addColorStop(.55,"#1c3935");sky.addColorStop(1,"#101d1c");
      ctx.globalAlpha=1;ctx.fillStyle=sky;ctx.fillRect(0,0,ROOM_WIDTH,GROUND);
      ctx.globalAlpha=.19;ctx.fillStyle="#8db79a";ctx.beginPath();ctx.ellipse(1015,205,270,190,0,0,Math.PI*2);ctx.fill();
      ctx.globalAlpha=.48;ctx.strokeStyle="#92b99a";ctx.lineWidth=5;ctx.lineCap="round";
      for(const x of [80,210,370,1130,1210]){
        ctx.beginPath();ctx.moveTo(x,GROUND);ctx.bezierCurveTo(x-48,350,x+42,175,x,85);ctx.stroke();
        ctx.beginPath();ctx.moveTo(x,GROUND-88);ctx.quadraticCurveTo(x+40,GROUND-145,x+82,GROUND-180);ctx.stroke();
      }
      ctx.globalAlpha=.38;ctx.strokeStyle="#c3d8aa";ctx.lineWidth=4;
      ctx.beginPath();ctx.arc(1015,255,150,Math.PI,Math.PI*2);ctx.stroke();
      ctx.globalAlpha=.2;ctx.lineWidth=2;ctx.beginPath();ctx.arc(1015,255,178,Math.PI,Math.PI*2);ctx.stroke();
      ctx.globalAlpha=.7;ctx.fillStyle="#e0e9ca";ctx.textAlign="center";ctx.font="bold 16px Georgia";
      ctx.fillText("SANTUARIO DEL VIGÍA",640,78);
      ctx.globalAlpha=.38;ctx.font="12px system-ui";ctx.fillText("UN RECINTO AISLADO ENTRE RAÍCES ANTIGUAS",640,101);
      const plate=room.challengePlate;if(plate){ctx.globalAlpha=1;ctx.fillStyle="#293b36";ctx.beginPath();ctx.ellipse(plate.x,GROUND-5,plate.w*.55,12,0,0,Math.PI*2);ctx.fill();ctx.fillStyle="#a9bda2";ctx.beginPath();ctx.ellipse(plate.x,GROUND-11,plate.w*.48,8,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#e0e4c9";ctx.lineWidth=2;ctx.beginPath();ctx.arc(plate.x,GROUND-12,20,0,Math.PI*2);ctx.stroke();ctx.fillStyle="#263c32";ctx.font="bold 12px system-ui";ctx.textAlign="center";ctx.fillText("✧",plate.x,GROUND-7);ctx.fillStyle="#e3e8d4";ctx.font="bold 10px system-ui";ctx.fillText("W / S",plate.x,GROUND-40);}
      for(let i=0;i<16;i++){
        const x=(i*173+67)%ROOM_WIDTH,y=70+(i*89)%260;
        ctx.globalAlpha=.28+.2*Math.sin(time*.002+i);ctx.fillStyle="#c6dfb5";
        ctx.beginPath();ctx.arc(x,y,1.5+(i%3),0,Math.PI*2);ctx.fill();
      }
      ctx.restore();ctx.globalAlpha=1;return;
    }
    if(room.style==="training-arena"){
      ctx.fillStyle="#1c2544";ctx.globalAlpha=.9;ctx.fillRect(0,72,ROOM_WIDTH,GROUND-72);
      ctx.globalAlpha=.25;ctx.strokeStyle="#c4bcff";ctx.lineWidth=2;
      for(let x=45;x<ROOM_WIDTH;x+=80){ctx.beginPath();ctx.moveTo(x,105);ctx.lineTo(x,GROUND-12);ctx.stroke();}
      ctx.globalAlpha=.65;ctx.strokeStyle="#b9aaff";ctx.lineWidth=2;
      for(const x of [360,625,915]){ctx.beginPath();ctx.arc(x,GROUND-180,38,0,Math.PI*2);ctx.stroke();ctx.fillRect(x-3,GROUND-150,6,15);}
      ctx.globalAlpha=.85;ctx.fillStyle="#dce0ff";ctx.font="bold 15px system-ui";ctx.textAlign="center";
      ctx.fillText("CAMPO DE PRUEBAS",640,112);
      ctx.globalAlpha=.62;ctx.font="12px system-ui";ctx.fillText("W · MIRAR ARRIBA     S · MIRAR ABAJO     J · GOLPE",640,134);
      ctx.globalAlpha=.28;ctx.fillStyle="#b8aaff";roundRect(ctx,50,160,180,84,12,true);roundRect(ctx,1045,160,180,84,12,true);
      ctx.globalAlpha=.8;ctx.fillStyle="#eeeaff";ctx.font="bold 11px system-ui";ctx.fillText("J · GOLPE",140,193);ctx.fillText("W · MIRAR ARRIBA",1135,193);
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
      const boss=bossFight,x=boss?.x??baseX,phase=boss?.phase||1;
      const bob=Math.sin(time*.0024)*4+(boss?.attackState==="tell"?-3:0);
      const lean=boss?.attackState==="lunge"?(boss.lungeTarget<boss.lungeStart?-.28:.28):boss?.attackState==="sweep"?.2:boss?.attackState==="tell"?.08:0;
      const fade=boss?.teleportAlpha??1,rootMotion=boss?.attackType==="roots"&&boss?.attackState==="tell"?Math.sin(time*.012)*8:0;
      ctx.save();ctx.globalAlpha*=fade;ctx.translate(x,GROUND-54+bob);ctx.rotate(lean);
      ctx.fillStyle="#07131099";ctx.beginPath();ctx.ellipse(0,60,65,12,0,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle="#527d67";ctx.lineWidth=13;ctx.lineCap="round";
      for(const side of [-1,1]){
        const swing=Math.sin(time*.003+side*1.2)*7+rootMotion;
        ctx.beginPath();ctx.moveTo(side*25,-55);
        ctx.quadraticCurveTo(side*(62+swing),-40+Math.sin(time*.003+side)*10,side*52,-3);ctx.stroke();
        ctx.strokeStyle="#9caf83";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(side*29,-48);
        ctx.quadraticCurveTo(side*(48+swing),-35,side*47,-8);ctx.stroke();
        ctx.strokeStyle="#527d67";ctx.lineWidth=13;
      }
      ctx.fillStyle="#294d3a";ctx.beginPath();ctx.ellipse(0,-49,43,57,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle="#557b56";ctx.beginPath();ctx.ellipse(0,-81,37,39,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle="#9cbd83";ctx.beginPath();ctx.moveTo(-30,-100);
      ctx.quadraticCurveTo(-48,-139,-17,-130);ctx.quadraticCurveTo(-5,-155,8,-127);
      ctx.quadraticCurveTo(36,-145,31,-101);ctx.closePath();ctx.fill();
      ctx.strokeStyle="#78936d";ctx.lineWidth=2;ctx.beginPath();
      ctx.moveTo(-27,-60);ctx.quadraticCurveTo(-8,-41,-14,-13);
      ctx.moveTo(25,-65);ctx.quadraticCurveTo(11,-39,17,-18);
      ctx.moveTo(-18,-31);ctx.quadraticCurveTo(0,-22,18,-31);ctx.stroke();
      ctx.fillStyle="#c7df9d";ctx.beginPath();ctx.arc(0,-80,20,0,Math.PI*2);ctx.fill();
      ctx.fillStyle="#26382c";ctx.beginPath();ctx.ellipse(-9,-84,3.8,6,0,0,Math.PI*2);ctx.ellipse(9,-84,3.8,6,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle="#fff0b3";ctx.beginPath();ctx.arc(-10,-86,1.5,0,Math.PI*2);ctx.arc(8,-86,1.5,0,Math.PI*2);ctx.fill();
      ctx.fillStyle="#dfd39a";ctx.beginPath();ctx.arc(0,-48,9+Math.sin(time*.004)*1.5,0,Math.PI*2);ctx.fill();
      for(let i=0;i<5;i++){
        ctx.save();ctx.translate(Math.sin(time*.0018+i)*48,-112-i%2*9);
        ctx.rotate(time*.001+i);ctx.fillStyle=i%2?"#b7d49a":"#d8dfad";
        ctx.beginPath();ctx.ellipse(0,0,8,15,.45,0,Math.PI*2);ctx.fill();ctx.restore();
      }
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
    ctx.save();
    if(!bossFight){
      if(bossArenaActive&&currentRoom().challengePlate){
        const plate=currentRoom().challengePlate;
        ctx.globalAlpha=.78;ctx.fillStyle="#d4d8c2";ctx.font="bold 12px system-ui";ctx.textAlign="center";
        ctx.fillText("SOBRE LA PLACA · W / S PARA DESAFIAR",plate.x,GROUND-58);
      }
      ctx.restore();return;
    }
    for(const hazard of bossFight.hazards){
      const warning=hazard.state==="warn";
      ctx.globalAlpha=warning?.5:.78;ctx.lineWidth=2;ctx.setLineDash(warning?[5,5]:[]);
      ctx.strokeStyle=hazard.kind==="rain"?"#c2ad8a":"#b7c5a3";ctx.fillStyle="#9aa88b";
      if(hazard.kind==="rain"){
        ctx.strokeRect(hazard.x-hazard.width/2,hazard.y,hazard.width,hazard.height);
        ctx.beginPath();ctx.moveTo(hazard.x,hazard.y+hazard.height);ctx.lineTo(hazard.x,hazard.y+hazard.height+36);ctx.stroke();
      }else{
        ctx.strokeRect(hazard.x-hazard.width/2,GROUND-36,hazard.width,34);
        if(!warning){ctx.beginPath();ctx.moveTo(hazard.x-14,GROUND);ctx.lineTo(hazard.x,GROUND-31);ctx.lineTo(hazard.x+14,GROUND);ctx.fill();}
      }
    }
    ctx.setLineDash([]);
    if(bossFight.attackState==="tell"){
      const kind=bossFight.attackType,targets=bossFight.telegraphTargets||[];
      ctx.globalAlpha=.7;ctx.strokeStyle="#cfccb0";ctx.fillStyle="#929b7c";ctx.lineWidth=2;
      if(kind==="lunge"||kind==="blink-strike"||kind==="sweep"){
        const direction=(player.x+player.w/2)<bossFight.x?-1:1;
        ctx.setLineDash([8,7]);ctx.beginPath();ctx.moveTo(bossFight.x,GROUND-12);
        ctx.lineTo(kind==="blink-strike"?bossFight.teleportTarget:Math.max(75,Math.min(ROOM_WIDTH-75,bossFight.x+direction*260)),kind==="sweep"?GROUND-82:GROUND-12);ctx.stroke();
        if(kind==="blink-strike"){ctx.beginPath();ctx.arc(bossFight.teleportTarget,GROUND-48,24,0,Math.PI*2);ctx.stroke();}
      }else if(kind==="thorn-ring"){
        ctx.setLineDash([5,6]);ctx.beginPath();ctx.arc(bossFight.x,GROUND-94,112,0,Math.PI*2);ctx.stroke();
      }else if(kind==="seed-rain"){
        for(const x of targets){ctx.beginPath();ctx.moveTo(x,72);ctx.lineTo(x,GROUND-20);ctx.stroke();ctx.beginPath();ctx.moveTo(x-8,GROUND-28);ctx.lineTo(x,GROUND-18);ctx.lineTo(x+8,GROUND-28);ctx.stroke();}
      }else{
        ctx.setLineDash([5,5]);for(const x of targets){ctx.strokeRect(x-17,GROUND-36,34,34);}
      }
    }
    ctx.restore();
  }
  function drawCat(cat,time) {
    const moving=Math.abs(cat.vx)>35,airborne=!cat.grounded;
    const attackProgress=cat.attackTimer>0?1-cat.attackTimer/cat.attackDuration:0;
    const attackPose=cat.attackTimer>0?Math.sin(attackProgress*Math.PI):0;
    const challengePose=cat.challengeTimer>0?Math.sin((1-cat.challengeTimer/.88)*Math.PI):0;
    const bob=cat.grounded?(moving?Math.abs(Math.sin(cat.anim*1.45))*3:Math.sin(time*.003)*1.4):Math.min(7,Math.abs(cat.vy)*.008);
    const run=moving?Math.sin(cat.anim*1.85)*10:0;
    const landing=cat.landTimer>0?Math.sin(cat.landTimer/.2*Math.PI):0;
    const squash=(cat.grounded&&!moving ? .012*Math.sin(time*.002) : 0)+landing*.07;
    const tilt=cat.challengeTimer>0?(cat.challengeDirection===-1?-.22:.2):cat.dashTimer>0?cat.facing*.16:cat.attackDirection==="up"?-.09*attackPose:cat.attackDirection==="down"?.14*attackPose:moving?.075:.02*Math.sin(time*.002)+(cat.lookDirection===-1?-.055:cat.lookDirection===1?.085:0);
    ctx.save();ctx.translate(cat.x+cat.w/2,cat.y+cat.h/2+bob+landing*2);ctx.rotate(tilt);
    ctx.scale(cat.facing*(1+squash+attackPose*.04),1-squash-(airborne?.025:0));
    if(lightActive){const glow=ctx.createRadialGradient(0,0,10,0,0,66);glow.addColorStop(0,"#ffe9a044");glow.addColorStop(1,"#ffe9a000");ctx.fillStyle=glow;ctx.beginPath();ctx.arc(0,0,66,0,Math.PI*2);ctx.fill();}
    if(cat.dashTimer>0){ctx.globalAlpha=.24;ctx.fillStyle="#c1b4ff";ctx.beginPath();ctx.ellipse(-30,7,30,10,0,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;}
    ctx.fillStyle="#080e1e66";ctx.beginPath();ctx.ellipse(0,cat.h/2+7,25,6,0,0,Math.PI*2);ctx.fill();
    if(cat.wingTimer>0){
      const wingAlpha=Math.min(1,cat.wingTimer/.18)*.72;
      const flap=Math.sin(time*.035)*7;
      ctx.save();ctx.globalAlpha=wingAlpha;ctx.fillStyle="#e7e0ff";ctx.strokeStyle="#b9a6f3";ctx.lineWidth=2;
      for(const side of [-1,1]){
        ctx.beginPath();ctx.moveTo(side*7,-4);ctx.quadraticCurveTo(side*(30+flap),-42,side*(50+flap),-13);ctx.quadraticCurveTo(side*32,12,side*7,7);ctx.closePath();ctx.fill();ctx.stroke();
        ctx.globalAlpha=wingAlpha*.65;ctx.beginPath();ctx.moveTo(side*12,-2);ctx.quadraticCurveTo(side*28,-25,side*(40+flap),-14);ctx.stroke();ctx.globalAlpha=wingAlpha;
      }
      ctx.restore();
    }
    ctx.strokeStyle="#7e67bd";ctx.lineWidth=7;ctx.lineCap="round";
    ctx.beginPath();ctx.moveTo(-8,17);ctx.lineTo(-11-run*.45,25+Math.max(0,run)*.2);ctx.stroke();
    ctx.beginPath();ctx.moveTo(8,17);ctx.lineTo(11+run*.45,25+Math.max(0,-run)*.2);ctx.stroke();
    ctx.strokeStyle="#a78bea";ctx.lineWidth=9;ctx.lineCap="round";ctx.beginPath();ctx.moveTo(-12,7);
    ctx.bezierCurveTo(-37,8+Math.sin(time*.006)*4,-32,-16+Math.sin(time*.004+cat.anim)*7,-23,-22+Math.sin(time*.005+cat.anim)*5-attackPose*7);ctx.stroke();
    ctx.fillStyle="#8167c7";ctx.beginPath();
    ctx.ellipse(-11,26+(airborne?-4:run*.24),8,5,0,0,Math.PI*2);
    ctx.ellipse(11,26+(airborne?-4:-run*.24),8,5,0,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle="#9a80e7";ctx.lineWidth=7;ctx.lineCap="round";
    ctx.beginPath();ctx.moveTo(-13,5);
    if(cat.challengeTimer>0&&cat.challengeDirection===-1)ctx.quadraticCurveTo(-23,-13-challengePose*12,-25,-42-challengePose*17);
    else if(cat.challengeTimer>0&&cat.challengeDirection===1)ctx.quadraticCurveTo(-23,22,-30,32);
    else ctx.quadraticCurveTo(-23,14,-18-run*.35,22);ctx.stroke();
    ctx.beginPath();ctx.moveTo(13,5);
    if(cat.challengeTimer>0&&cat.challengeDirection===-1)ctx.quadraticCurveTo(23,-13-challengePose*12,25,-42-challengePose*17);
    else if(cat.challengeTimer>0&&cat.challengeDirection===1)ctx.quadraticCurveTo(23,22,30,32);
    else if(cat.attackTimer>0&&cat.attackDirection==="up")ctx.quadraticCurveTo(23,-8,13,-36-attackPose*7);
    else if(cat.attackTimer>0)ctx.quadraticCurveTo(25,0,30+attackPose*13,8);
    else ctx.quadraticCurveTo(22,14,18+run*.25,21);
    ctx.stroke();
    ctx.fillStyle="#9177d8";ctx.beginPath();ctx.ellipse(0,10,18,18,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#7760bc";ctx.beginPath();ctx.moveTo(-15,2);ctx.quadraticCurveTo(0,-5+run*.12,15,2);ctx.lineTo(19,25+run*.18);ctx.quadraticCurveTo(0,34-run*.08,-19,25-run*.18);ctx.closePath();ctx.fill();
    ctx.strokeStyle="#c7b3ff";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-15,24);ctx.quadraticCurveTo(0,30,15,24);ctx.stroke();
    ctx.fillStyle="#b59af4";ctx.beginPath();ctx.ellipse(0,15,10,10,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#9a80e7";ctx.beginPath();ctx.moveTo(-18,-17);ctx.lineTo(-17,-38);ctx.lineTo(-2,-26);ctx.closePath();ctx.fill();
    ctx.beginPath();ctx.moveTo(18,-17);ctx.lineTo(17,-38);ctx.lineTo(2,-26);ctx.closePath();ctx.fill();
    ctx.fillStyle="#c6a7f8";ctx.beginPath();ctx.arc(0,-15,23,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#edc5f4";ctx.beginPath();ctx.moveTo(-14,-25);ctx.lineTo(-16,-33);ctx.lineTo(-7,-27);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(14,-25);ctx.lineTo(16,-33);ctx.lineTo(7,-27);ctx.closePath();ctx.fill();
    const eyeY=cat.lookDirection===-1?-21:cat.lookDirection===1?-12:-17;
    ctx.fillStyle="#29244c";ctx.beginPath();
    if(moving)ctx.ellipse(7,eyeY,3.1,4.8,0,0,Math.PI*2);
    else{ctx.ellipse(-8,eyeY,3.3,5,0,0,Math.PI*2);ctx.ellipse(8,eyeY,3.3,5,0,0,Math.PI*2);}
    ctx.fill();
    ctx.fillStyle="#fff";ctx.beginPath();
    if(moving)ctx.arc(6,eyeY-2,1.1,0,Math.PI*2);
    else{ctx.arc(-9,eyeY-2,1.1,0,Math.PI*2);ctx.arc(7,eyeY-2,1.1,0,Math.PI*2);}
    ctx.fill();
    ctx.fillStyle="#f2d7ee";ctx.beginPath();ctx.ellipse(moving?7:0,-7,moving?7:8,5,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#8c5a9d";ctx.beginPath();ctx.arc(moving?12:0,-9,2,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle="#784b91";ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(moving?12:0,-7);ctx.lineTo(moving?12:0,-4);ctx.stroke();
    ctx.fillStyle="#f4d58c";ctx.beginPath();ctx.arc(0,10,4.5,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#fff3c2";ctx.beginPath();ctx.arc(-1,8,1.5,0,Math.PI*2);ctx.fill();
    ctx.restore();
  }

  function drawPracticeClimbWalls(time){
    for(const x of [238,505,785,1055]){
      ctx.save();
      const shimmer=.35+.18*Math.sin(time*.002+x);
      ctx.fillStyle="#142a31";roundRect(ctx,x-8,GROUND-258,16,258,7,true);
      ctx.fillStyle="#31534b";roundRect(ctx,x-5,GROUND-254,10,250,5,true);
      ctx.strokeStyle="#9ac7a0";ctx.globalAlpha=shimmer;ctx.lineWidth=2;
      for(let y=GROUND-238;y<GROUND-18;y+=39){
        ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x-15,y-8,x-7,y-22);ctx.moveTo(x+2,y+14);ctx.quadraticCurveTo(x+15,y+2,x+7,y-10);ctx.stroke();
      }
      ctx.restore();
    }
  }
  function drawPracticeNpc(time){
    const x=PRACTICE_NPC_X,y=GROUND-4,bob=Math.sin(time*.0027)*3;
    ctx.save();ctx.translate(x,y+bob);
    const glow=ctx.createRadialGradient(0,-45,6,0,-45,82);glow.addColorStop(0,"#b7d9d955");glow.addColorStop(1,"#b7d9d900");
    ctx.fillStyle=glow;ctx.beginPath();ctx.arc(0,-48,82,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#07151a77";ctx.beginPath();ctx.ellipse(0,2,25,6,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#8fa9a5";ctx.beginPath();ctx.moveTo(-20,-54);ctx.quadraticCurveTo(-27,-18,-13,-5);ctx.quadraticCurveTo(0,4,18,-5);ctx.quadraticCurveTo(26,-26,19,-54);ctx.closePath();ctx.fill();
    ctx.fillStyle="#d7e9d0";ctx.beginPath();ctx.ellipse(0,-58,18,19,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#91b8aa";ctx.beginPath();ctx.moveTo(-12,-70);ctx.lineTo(-9,-91);ctx.lineTo(1,-74);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(9,-73);ctx.lineTo(22,-88);ctx.lineTo(18,-64);ctx.closePath();ctx.fill();
    ctx.fillStyle="#243b41";ctx.beginPath();ctx.ellipse(-6,-59,2.5,3.5,0,0,Math.PI*2);ctx.ellipse(6,-59,2.5,3.5,0,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle="#577e74";ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,-53,5,.2,2.8);ctx.stroke();
    ctx.fillStyle="#efd49a";ctx.beginPath();ctx.arc(0,-31,4,0,Math.PI*2);ctx.fill();
    ctx.restore();
    drawSmallLabel(x,GROUND-112,"NARA · GUÍA","#a8d9c8");
    ctx.save();ctx.globalAlpha=.55+.35*Math.sin(time*.003);ctx.fillStyle="#f2dc9f";ctx.beginPath();ctx.arc(x+26,GROUND-104,3,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  function drawSmallLabel(x,y,text,color) {
    ctx.save();ctx.font="bold 12px system-ui";const width=ctx.measureText(text).width+20;
    ctx.fillStyle="#11172acc";roundRect(ctx,x-width/2,y-18,width,24,8,true);
    ctx.strokeStyle=color;ctx.globalAlpha=.55;ctx.strokeRect(x-width/2,y-18,width,24);ctx.globalAlpha=1;
    ctx.fillStyle="#f4f1ff";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(text,x,y-6);
    ctx.restore();
  }
  function drawCornerInfo(area) {
    ctx.save();
    const progress=state.explored[area.id]||0;
    ctx.font="bold 12px system-ui";ctx.textAlign="left";
    ctx.fillStyle="#10172ab9";roundRect(ctx,13,HEIGHT-44,200,30,9,true);
    ctx.fillStyle="#e6e6ff";ctx.fillText("Ecos "+progress+" / "+area.required,25,HEIGHT-24);
    ctx.restore();
  }

  function roundRect(context,x,y,w,h,r,fill) {
    const radius=Math.min(r,w/2,h/2);
    context.beginPath();context.moveTo(x+radius,y);context.arcTo(x+w,y,x+w,y+h,radius);context.arcTo(x+w,y+h,x,y+h,radius);context.arcTo(x,y+h,x,y,radius);context.arcTo(x,y,x+w,y,radius);context.closePath();
    if(fill)context.fill();else context.stroke();
  }

  function activateLight() {
    if (!skillUnlocked("light")) { addMessage("La luz de luciérnaga se descubre más adelante.");return; }
    lightActive=!lightActive;
    if (lightActive) addMessage("La luciérnaga ilumina los senderos escondidos.");
    else addMessage("La luz vuelve a descansar.");
  }

  function interactWithGate(){
    const room=currentRoom();
    if(room.mechanic==="windGate"&&room.gateX!==null&&Math.abs(player.x+player.w/2-room.gateX)<100&&skillUnlocked("windStep")){
      inputKeys.add("wind-gate-open");addMessage("El Paso del viento abre el arco. ¡El camino está libre!");return;
    }
    interact();
  }

  function binding(action){return gameSettings.bindings[action]||DEFAULT_BINDINGS[action];}
  function saveSettings(){try{localStorage.setItem(SETTINGS_KEY,JSON.stringify(gameSettings));}catch{}}
  function applySettings(){
    gameFrame.style.setProperty("--touch-scale",String(gameSettings.mobileScale/100));
    gameFrame.style.setProperty("--touch-opacity",String(gameSettings.mobileOpacity/100));
    gameFrame.dataset.touchPosition=gameSettings.mobilePosition;
    gameFrame.dataset.touchHidden=String(!gameSettings.mobileHud);
    if(audioMaster&&audioContext)audioMaster.gain.setTargetAtTime(gameSettings.volume/100,audioContext.currentTime,.08);
    [["graphics-quality",gameSettings.graphics],["master-volume",gameSettings.volume],["mobile-hud-scale",gameSettings.mobileScale],["mobile-hud-opacity",gameSettings.mobileOpacity],["mobile-hud-position",gameSettings.mobilePosition]].forEach(([id,value])=>{const element=$(id);if(element)element.value=String(value);});
    const enabled=$("mobile-hud-enabled");if(enabled)enabled.checked=gameSettings.mobileHud;
    const volume=$("volume-output");if(volume)volume.textContent=gameSettings.volume+"%";
    const scale=$("mobile-scale-output");if(scale)scale.textContent=gameSettings.mobileScale+"%";
    const opacity=$("mobile-opacity-output");if(opacity)opacity.textContent=gameSettings.mobileOpacity+"%";
  }
  const KEY_LABELS={left:"Mover a la izquierda",right:"Mover a la derecha",jump:"Saltar",lookUp:"Mirar arriba",lookDown:"Mirar abajo",attack:"Golpe (J)",pulse:"Pulso de campana",spellFan:"Abanico de esporas",spellRoot:"Onda de raíces",dash:"Impulso",interact:"Hablar / interactuar",equip:"Equipar / retirar",map:"Mapa",inventory:"Inventario",pause:"Pausa"};
  function prettyKey(code){return String(code||"").replace("Key","").replace("Arrow","").replace("ShiftLeft","Shift").replace("ShiftRight","Shift").replace("Space","Espacio");}
  function renderKeybinds(){
    const list=$("keybind-list");if(!list)return;list.innerHTML="";
    Object.entries(KEY_LABELS).forEach(([action,label])=>{
      const row=document.createElement("div");row.className="keybind-row";
      const name=document.createElement("span");name.textContent=label;
      const button=document.createElement("button");button.type="button";button.className="keybind-capture";
      button.textContent=rebindAction===action?"Pulsa una tecla":prettyKey(binding(action));
      button.addEventListener("click",()=>{rebindAction=action;renderKeybinds();});
      row.append(name,button);list.append(row);
    });
  }
  function openPauseMenu(mode="pause",tab="graphics"){
    pauseOpen=true;pauseMenuMode=mode;modal="pause";inputKeys.clear();touchInputs.clear();
    $("pause-menu-overlay").hidden=false;
    $("pause-title").textContent=mode==="main"?"Configuración":"Pausa";
    $("pause-resume").textContent=mode==="main"?"Volver":"Continuar";
    $("return-to-main").hidden=mode==="main";
    setPauseTab(tab);renderKeybinds();applySettings();
  }
  function setPauseTab(tab){
    document.querySelectorAll("[data-pause-tab]").forEach(button=>button.classList.toggle("is-active",button.dataset.pauseTab===tab));
    document.querySelectorAll(".pause-panel").forEach(panel=>{panel.hidden=panel.id!=="pause-panel-"+tab;});
    if(tab==="keys")renderKeybinds();
  }
  function closePauseMenu(){
    $("pause-menu-overlay").hidden=true;pauseOpen=false;modal=null;
    if(!state.started)$("start-card").hidden=false;
  }
  function togglePause(){if(pauseOpen){closePauseMenu();return;}closeAdventureMenu();openPauseMenu("pause","graphics");}
  function returnToMainMenu(){closePauseMenu();state.started=false;player.vx=0;player.vy=0;$("start-card").hidden=false;}
  function handleRebind(event){
    if(!rebindAction)return false;event.preventDefault();event.stopImmediatePropagation();
    if(event.code==="Escape"){rebindAction=null;renderKeybinds();return true;}
    if(["F5","F11","AltLeft","AltRight","ControlLeft","ControlRight","MetaLeft","MetaRight"].includes(event.code))return true;
    const conflict=Object.entries(gameSettings.bindings).find(([action,key])=>action!==rebindAction&&key===event.code);
    if(conflict){addMessage("Esa tecla ya está asignada a "+KEY_LABELS[conflict[0]]+".");return true;}
    gameSettings.bindings[rebindAction]=event.code;rebindAction=null;saveSettings();renderKeybinds();return true;
  }
  function onKeyDown(event){
    const code=event.code;
    if(handleRebind(event))return;
    if(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Space"].includes(code))event.preventDefault();
    if(modal==="story"){if(code==="Enter"||code==="Space"||code==="Escape")closeStory();return;}
    if(pauseOpen){if(code===binding("pause")&&!event.repeat)closePauseMenu();return;}
    if(code===binding("pause")&&!event.repeat){togglePause();return;}
    if(!$("start-card").hidden){if(code==="Enter"&&!event.repeat)startGame();return;}
    if(code===binding("map")&&!event.repeat){togglePanel("map");return;}
    if(code===binding("inventory")&&!event.repeat){togglePanel("inventory");return;}
    if(!$("adventure-sidebar").hidden){
      if(code==="Escape"){closeAdventureMenu();return;}
      if((code===binding("equip")||code==="Enter")&&!event.repeat&&activeTab==="charms"){equipSelectedAmulet();return;}
      if(code===binding("interact")&&!event.repeat){closeAdventureMenu();interact();return;}
      return;
    }
    if((code===binding("equip")||code==="Enter")&&!event.repeat){if(activeTab==="charms")equipSelectedAmulet();return;}
    if(code===binding("interact")&&!event.repeat){interact();return;}
    if(code===binding("pulse")){inputKeys.add("special-pressed");return;}
    if(code===binding("dash")&&!event.repeat){inputKeys.add("dash-pressed");return;}
    if(code===binding("jump")){inputKeys.add("Space");if(!event.repeat)inputKeys.add("jump-pressed");return;}
    if(code===binding("attack")){inputKeys.add("KeyJ");return;}
    if(code===binding("lookUp")){inputKeys.add("KeyW");if(!event.repeat)inputKeys.add("look-up-pressed");return;}
    if(code===binding("lookDown")){inputKeys.add("KeyS");if(!event.repeat)inputKeys.add("look-down-pressed");return;}
    if(code===binding("spellFan")){inputKeys.add("spell-fan-pressed");return;}
    if(code===binding("spellRoot")){inputKeys.add("spell-root-pressed");return;}
    if(code===binding("left")){inputKeys.add("ArrowLeft");return;}
    if(code===binding("right")){inputKeys.add("ArrowRight");return;}
    inputKeys.add(code);
  }
  function resizeCanvas(){
    const rect=canvas.getBoundingClientRect();
    if(rect.width<1||rect.height<1)return;
    const qualityScale=gameSettings.graphics==="low"?.78:gameSettings.graphics==="medium"?.9:1;
    const maxDpr=gameSettings.graphics==="low"?1:gameSettings.graphics==="medium"?1.35:1.75;
    const dpr=Math.min(maxDpr,window.devicePixelRatio||1)*qualityScale;
    const targetWidth=Math.max(1,Math.round(rect.width*dpr));
    const targetHeight=Math.max(1,Math.round(rect.height*dpr));
    if(canvas.width!==targetWidth||canvas.height!==targetHeight){
      canvas.width=targetWidth;canvas.height=targetHeight;
    }
    ctx.setTransform(targetWidth/WIDTH,0,0,targetHeight/HEIGHT,0,0);
  }

  async function toggleFullscreen(){
    try{
      if(document.fullscreenElement){
        await document.exitFullscreen();
      }else if(gameFrame?.requestFullscreen){
        await gameFrame.requestFullscreen();
      }else{
        document.documentElement.classList.toggle("adventure-expanded");
      }
    }catch(error){
      addMessage("El navegador no permitió activar la pantalla completa.");
    }
  }
  function refreshFullscreenButton(){
    const button=$("fullscreen-toggle");if(!button)return;
    const active=Boolean(document.fullscreenElement)||document.documentElement.classList.contains("adventure-expanded");
    button.textContent=active?"⤢":"⛶";
    button.title=active?"Salir de pantalla completa":"Pantalla completa";
    button.setAttribute("aria-label",button.title);
    resizeCanvas();
  }

  function loop(timestamp) {
    const dt=Math.min(.035,(timestamp-lastFrame)/1000||0);
    lastFrame=timestamp;
    localSaveElapsed+=dt;
    remoteSaveElapsed+=dt;
    if(!trainingMode&&localSaveElapsed>=4&&state.started){localSaveElapsed=0;storeLocal();}
    if(!trainingMode&&remoteSaveElapsed>=20&&state.started){remoteSaveElapsed=0;saveGame(false);}
    updateRoomTransition(dt);update(dt);updateMusic();
    drawWorld(timestamp);
    requestAnimationFrame(loop);
  }

  function startGame(){
    state=defaultState();state.started=true;state.currentArea="bosque";state.currentRoom="bosque-room-1";
    state.hearts=MAX_HEARTS;state.energy=100;state.inventory={heartPotion:99,bellCharge:99};state.equippedAmulets=[];
    state.visitedAreas=["bosque"];state.visitedRooms=["bosque-room-1"];state.explored={bosque:0};
    state.bossesDefeated=[];state.alliesMet=[];state.collected=[];state.defeatedEnemies=[];
    trainingMode=true;trainingReturn=null;bossArenaActive=false;roomTransition=null;modal=null;pauseOpen=false;
    player.x=130;player.y=GROUND-player.h;player.vx=0;player.vy=0;player.grounded=true;player.jumps=0;player.facing=1;player.wallCling=false;player.wallSide=0;player.wingTimer=0;player.pogoTimer=0;player.safeSurface={x:130,y:GROUND-player.h,roomId:TRAINING_ROOM.id};
    player.attackTimer=0;player.attackCooldown=0;player.specialCooldown=0;player.dashCooldown=0;player.invulnerabilityTimer=0;
    cameraX=0;visualEffects=[];loadRoomRuntime(currentArea(),TRAINING_ROOM);
    $("start-card").hidden=true;$("dialogue-overlay").hidden=true;$("pause-menu-overlay").hidden=true;
    $("world-location").textContent="🧪 Campo de pruebas";$("world-weather").textContent="Movimiento · combate";$("world-mode").textContent="PRÁCTICA";
    ensureAudio();applySettings();renderHud();renderInventory();renderAmulets();renderPracticeMap();refreshCombatHud();syncBossRoomControls();
    addMessage("Arena lista. W mira arriba · S mira abajo · J golpea · Q/C + J atacan en vertical.");
  }


  let areaEnemies=[],areaObjects=[],projectiles=[],bossFight=null,combatHudClock=0;
  player.attackTimer=0;player.attackCooldown=0;player.specialCooldown=0;player.invulnerabilityTimer=0;

  function loadAreaRuntime(area){
    loadRoomRuntime(area,currentRoom());
  }
  function enterTrainingMap(){
    if(!state.started)startGame();
    if(trainingMode)return;
    trainingReturn={
      area:state.currentArea,room:state.currentRoom,x:player.x,y:player.y,
      vx:player.vx,vy:player.vy,grounded:player.grounded,jumps:player.jumps,facing:player.facing,
      cameraX,hearts:state.hearts,energy:state.energy,
      inventory:{...state.inventory}
    };
    trainingMode=true;roomTransition=null;lightActive=false;closeAdventureMenu();
    loadRoomRuntime(currentArea(),TRAINING_ROOM);
    player.x=130;player.y=GROUND-player.h;player.vx=0;player.vy=0;
    player.grounded=true;player.jumps=0;player.attackCooldown=0;player.dashCooldown=0;
    cameraX=0;visualEffects=[];renderHud();
    $("world-location").textContent="🧪 Campo de pruebas";
    $("world-weather").textContent="Prueba ataques, saltos y habilidades";
    $("world-mode").textContent="Práctica";
    $("practice-toggle").textContent="↩";$("practice-toggle").title="Salir del campo de pruebas";$("practice-toggle").setAttribute("aria-label","Salir del campo de pruebas");
    addMessage("Campo de pruebas: J golpea; ↑ + J o I ataca hacia arriba. Practica con los muñecos.");
  }
  function leaveTrainingMap(){
    if(!trainingMode||!trainingReturn)return;
    const saved=trainingReturn;trainingReturn=null;trainingMode=false;
    state.currentArea=saved.area;state.currentRoom=saved.room;
    state.hearts=saved.hearts;state.energy=saved.energy;state.inventory={...saved.inventory};
    loadAreaRuntime(currentArea());
    player.x=saved.x;player.y=saved.y;player.vx=saved.vx;player.vy=saved.vy;
    player.grounded=saved.grounded;player.jumps=saved.jumps;player.facing=saved.facing;
    player.attackTimer=0;player.attackCooldown=0;
    cameraX=saved.cameraX;visualEffects=[];refreshPanels();renderHud();
    $("world-location").textContent=currentArea().emoji+" "+currentArea().name+" · "+currentRoom().name;
    $("world-weather").textContent=currentArea().weather;$("world-mode").textContent="Exploración";
    $("practice-toggle").textContent="⌁";$("practice-toggle").title="Campo de pruebas";$("practice-toggle").setAttribute("aria-label","Abrir campo de pruebas");
    addMessage("Has vuelto a tu aventura. El campo de pruebas no altera tu progreso.");
  }
  function loadRoomRuntime(area,room){
    if(trainingMode){
      if(bossArenaActive){areaEnemies=[];}else{
      areaEnemies=[
        {id:"training-dummy-0",index:0,x:360,baseX:360,roamMin:360,roamMax:360,y:GROUND-34,hp:5,maxHp:5,speed:0,phase:0,cooldown:0,alive:true,flash:0,dummy:true,color:"#a8a3c9"},
        {id:"training-dummy-1",index:1,x:625,baseX:625,roamMin:625,roamMax:625,y:331,hp:5,maxHp:5,speed:0,phase:1,cooldown:0,alive:true,flash:0,dummy:true,color:"#8fc4d0"},
        {id:"training-dummy-2",index:2,x:915,baseX:915,roamMin:915,roamMax:915,y:GROUND-34,hp:5,maxHp:5,speed:0,phase:2,cooldown:0,alive:true,flash:0,dummy:true,color:"#d5a9c8"}
      ];
      }
      areaObjects=[];projectiles=[];bossFight=null;currentBoss=null;
      $("boss-hud").hidden=true;$("world-mode").textContent=bossArenaActive?"DESAFÍO":"PRÁCTICA";
      return;
    }
    areaEnemies=room.enemyIndices.map((index,slot)=>{
      const id=area.id+"-enemy-"+index,hp=2+index%3,x=room.enemySpots[slot]??(300+slot*250);
      const floor=room.groundSegments.reduce((best,segment)=>{
        const gap=x<segment.x?segment.x-x:x>segment.x+segment.w?x-(segment.x+segment.w):0;
        return !best||gap<best.gap?{segment,gap}:best;
      },null).segment;
      const safeX=Math.max(floor.x+24,Math.min(floor.x+floor.w-24,x));
      return {id,index,x:safeX,baseX:safeX,roamMin:floor.x+24,roamMax:floor.x+floor.w-24,
        y:GROUND-34,hp,maxHp:hp,speed:48+(index%3)*13,phase:index*.91,cooldown:.35+(index%4)*.22,
        alive:!state.defeatedEnemies.includes(id),flash:0,
        color:["#8db3a8","#ba91c9","#d0ad78","#7da6c9"][index%4]};
    });
    areaObjects=room.objects.map(source=>({...source,used:state.collected.includes(source.id),hp:2,flash:0}));
    projectiles=[];bossFight=null;currentBoss=null;
    $("boss-hud").hidden=true;$("world-mode").textContent="Exploración";
    inputKeys.delete("wall-notice");inputKeys.delete("bridge-notice");inputKeys.delete("wind-notice");inputKeys.delete("wind-gate-open");
  }

  function amuletEquipped(id){return Array.isArray(state.equippedAmulets)&&state.equippedAmulets.includes(id);}
  function amuletCost(ids=state.equippedAmulets){
    return ids.reduce((total,id)=>total+(AMULETS.find(item=>item.id===id)?.cost||0),0);
  }
  function renderAmulets(){
    const list=$("amulet-list"),slots=$("amulet-slots"),notches=$("amulet-notches");
    if(!list||!slots||!notches)return;
    list.innerHTML="";slots.innerHTML="";notches.innerHTML="";
    for(const id of state.equippedAmulets){
      const amulet=AMULETS.find(item=>item.id===id);if(!amulet)continue;
      const slot=document.createElement("span");slot.className="amulet-slot is-filled";slot.dataset.amulet=id;
      slot.textContent=amulet.icon;slot.title=amulet.name;slots.append(slot);
    }
    const used=amuletCost();
    for(let i=0;i<MAX_AMULET_NOTCHES;i++){
      const notch=document.createElement("i");notch.className="amulet-notch"+(i<used?" is-used":"");notches.append(notch);
    }
    $("amulet-notch-count").textContent=used+" / "+MAX_AMULET_NOTCHES+" MUESCAS";
    for(const amulet of AMULETS){
      const equipped=amuletEquipped(amulet.id),selected=selectedAmuletId===amulet.id;
      const card=document.createElement("button");card.type="button";
      card.className="amulet-card"+(equipped?" is-equipped":"")+(selected?" is-selected":"");
      card.dataset.amulet=amulet.id;card.title=amulet.name+" · "+amulet.cost+" muesca"+(amulet.cost===1?"":"s");
      card.setAttribute("aria-label",amulet.name+(equipped?", equipado":", disponible"));
      card.innerHTML='<span class="amulet-card-icon" aria-hidden="true"></span><span class="amulet-equipped-mark" aria-hidden="true">✓</span>';
      card.querySelector(".amulet-card-icon").textContent=amulet.icon;
      card.addEventListener("click",()=>{selectedAmuletId=amulet.id;renderAmulets();});
      list.append(card);
    }
    const selected=AMULETS.find(item=>item.id===selectedAmuletId)||AMULETS[0];
    $("amulet-selected-name").textContent=selected.name;
    $("amulet-detail-icon").textContent=selected.icon;
    $("amulet-detail-icon").dataset.amulet=selected.id;
    $("amulet-detail-name").textContent=selected.name;
    $("amulet-detail-description").textContent=selected.description;
    $("amulet-detail-effect").textContent=selected.effect;
    $("amulet-detail-cost").textContent=selected.cost+" muesca"+(selected.cost===1?"":"s");
    const action=$("amulet-equip-button");
    const isEquipped=amuletEquipped(selected.id);
    action.textContent=isEquipped?"Retirar amuleto · R":"Equipar amuleto · R";
    action.disabled=!isEquipped&&used+selected.cost>MAX_AMULET_NOTCHES;
    action.title=action.disabled?"No quedan suficientes muescas":"";
  }
  function equipSelectedAmulet(){
    const amulet=AMULETS.find(item=>item.id===selectedAmuletId);if(!amulet)return;
    const next=[...state.equippedAmulets],wasEquipped=next.includes(amulet.id);
    if(wasEquipped)state.equippedAmulets=next.filter(id=>id!==amulet.id);
    else if(amuletCost(next)+amulet.cost<=MAX_AMULET_NOTCHES)state.equippedAmulets=[...next,amulet.id];
    else{addMessage("No tienes muescas suficientes. Retira otro amuleto para liberar espacio.");return;}
    const maxHearts=MAX_HEARTS+(amuletEquipped("spring-heart")?1:0);
    state.hearts=Math.min(maxHearts,state.hearts+(amulet.id==="spring-heart"&&!wasEquipped?1:0));
    renderAmulets();renderHud();renderInventory();refreshCombatHud();
    addMessage(wasEquipped?"Amuleto retirado: "+amulet.name+".":"Amuleto equipado: "+amulet.name+".");
  }
  function renderPracticeMap(){
    const svg=$("practice-map-svg");if(!svg)return;svg.innerHTML="";
    const ns="http://www.w3.org/2000/svg";
    const add=(tag,attributes,textValue)=>{
      const node=document.createElementNS(ns,tag);
      Object.entries(attributes).forEach(([key,value])=>node.setAttribute(key,String(value)));
      if(textValue)node.textContent=textValue;svg.append(node);return node;
    };
    add("defs",{},null);
    const defs=svg.querySelector("defs");
    const gradient=document.createElementNS(ns,"linearGradient");gradient.setAttribute("id","atlas-ground");gradient.setAttribute("x1","0");gradient.setAttribute("y1","0");gradient.setAttribute("x2","1");gradient.setAttribute("y2","1");
    [["0","#30463a"],[".55","#27392f"],["1","#1c2c27"]].forEach(([offset,color])=>{const stop=document.createElementNS(ns,"stop");stop.setAttribute("offset",offset);stop.setAttribute("stop-color",color);gradient.append(stop);});defs.append(gradient);
    const paper=document.createElementNS(ns,"linearGradient");paper.setAttribute("id","atlas-paper");paper.setAttribute("x1","0");paper.setAttribute("y1","0");paper.setAttribute("x2","0");paper.setAttribute("y2","1");
    [["0","#18241f"],["1","#0d1513"]].forEach(([offset,color])=>{const stop=document.createElementNS(ns,"stop");stop.setAttribute("offset",offset);stop.setAttribute("stop-color",color);paper.append(stop);});defs.append(paper);
    add("rect",{x:0,y:0,width:1280,height:540,fill:"url(#atlas-paper)"});
    for(let i=0;i<13;i++){
      const x=40+i*101,y=68+(i%3)*128;
      add("path",{d:"M"+x+" "+y+" q44 -34 88 0 q-44 24 -88 0",class:"atlas-contour"});
    }
    if(bossArenaActive){
      add("path",{d:"M86 374 Q130 300 238 324 L316 245 Q413 144 548 190 L694 111 Q845 67 970 165 L1176 246 Q1228 292 1182 390 L1015 448 L804 420 L610 465 L414 412 L202 450Z",fill:"url(#atlas-ground)",class:"atlas-island"});
      add("path",{d:"M150 385 Q285 340 420 369 T690 338 T1004 300 L1125 355",class:"atlas-trail"});
      add("path",{d:"M250 362 Q367 256 500 300 Q654 354 780 250 Q891 160 1050 236",class:"atlas-river"});
      for(const x of [188,350,515,700,875,1080]){
        add("path",{d:"M"+x+" 405 q-32 -85 5 -166 q14 48 0 82 q42 -22 52 -71 q20 62 -20 106 q-13 22 -5 49",class:"atlas-root"});
      }
      add("path",{d:"M1015 272 l20 -35 20 35 -20 35Z",class:"atlas-sanctum"});
      add("circle",{cx:1015,cy:272,r:38,class:"atlas-sanctum-ring"});
      add("text",{x:42,y:54,class:"map-title"},"RECINTO DE LAS RAÍCES");
      add("text",{x:640,y:505,class:"map-subtitle","text-anchor":"middle"},"PLACA DE OFRENDA · VIGÍA");
      const markerX=150+Math.max(0,Math.min(ROOM_WIDTH,player.x))/ROOM_WIDTH*980;
      add("circle",{cx:markerX,cy:383,r:12,class:"atlas-player-halo"});
      add("path",{d:"M"+markerX+" 369 l-9 17 h18Z",class:"atlas-player"});
      return;
    }
    add("path",{d:"M68 340 Q91 260 193 228 Q267 166 372 194 Q470 103 578 156 Q691 112 771 180 Q877 128 980 191 Q1100 189 1190 286 Q1226 366 1146 426 Q1039 468 915 427 Q800 480 682 430 Q540 470 430 414 Q286 466 178 408 Q91 402 68 340Z",fill:"url(#atlas-ground)",class:"atlas-island"});
    add("path",{d:"M95 352 Q196 282 276 324 Q355 368 437 303 Q536 218 626 276 Q722 334 821 258 Q931 172 1038 240 Q1114 286 1185 315",class:"atlas-river"});
    add("path",{d:"M105 374 Q210 335 286 368 Q378 409 455 342 Q550 267 637 316 Q731 370 831 293 Q932 216 1041 276 Q1121 322 1174 344",class:"atlas-trail"});
    add("path",{d:"M135 248 q34 -80 90 -35 q40 32 58 -4 M390 204 q35 -68 82 -24 q34 31 64 -8 M830 211 q29 -68 72 -24 q32 27 52 -4 M1026 374 q35 -70 76 -24",class:"atlas-ridges"});
    add("path",{d:"M180 382 Q274 340 348 356 M455 337 Q540 288 634 316 M744 346 Q835 300 919 284 M980 296 Q1064 310 1138 354",class:"atlas-route"});
    add("path",{d:"M255 315 l18 -28 18 28 -18 26Z",class:"atlas-landmark"});
    add("path",{d:"M570 296 l22 -35 22 35 -22 31Z",class:"atlas-landmark"});
    add("path",{d:"M920 272 l20 -30 20 30 -20 29Z",class:"atlas-landmark"});
    add("text",{x:202,y:285,class:"atlas-label"},"LINDE DE LINO");
    add("text",{x:521,y:245,class:"atlas-label"},"PASO DE LAS SEMILLAS");
    add("text",{x:850,y:220,class:"atlas-label"},"POZO DE SAVIA");
    add("text",{x:1012,y:405,class:"atlas-label"},"BORDE DE JUNCO");
    [[255,315],[592,296],[941,272]].forEach(([x,y],index)=>add("circle",{cx:x,cy:y,r:16,class:"atlas-node","data-node":index}));
    const markerX=150+Math.max(0,Math.min(ROOM_WIDTH,player.x))/ROOM_WIDTH*980;
    const markerY=markerX<450?356:markerX<830?316:300;
    add("circle",{cx:markerX,cy:markerY,r:16,class:"atlas-player-halo"});
    add("path",{d:"M"+markerX+" "+(markerY-11)+" l-9 18 h18Z",class:"atlas-player"});
    add("text",{x:42,y:54,class:"map-title"},"ATLAS DEL BREÑAL");
    add("text",{x:1238,y:54,class:"map-subtitle","text-anchor":"end"},"M · CERRAR");
  }
  function refreshInteractionPanel(){
    const label=$("interaction-position");if(label)label.textContent="Bixie: "+Math.round(player.x)+" / "+ROOM_WIDTH+" · Objetivos: "+areaEnemies.filter(enemy=>enemy.alive).length+"/3";
  }
  function resetPracticeDummies(){
    loadRoomRuntime(currentArea(),TRAINING_ROOM);player.x=130;player.y=GROUND-player.h;player.vx=0;player.vy=0;player.grounded=true;
    renderPracticeMap();refreshInteractionPanel();addMessage("Muñecos restaurados. La arena está lista.");
  }
  function runTestInteraction(){showStory("✦","Nara · Guía del campo","¡Bienvenida al laboratorio de movimiento! Puedes practicar ataques, pogo, salto doble, agarre a paredes y combinaciones de amuletos. Los pinchos te devuelven a una superficie segura. W/S miran arriba o abajo; W + J golpea arriba y S + J hace pogo. K, L y U lanzan hechizos. E sirve para hablar con personajes.","Bixie: ¡Gracias, Nara! Probemos las habilidades.");}
  function resetPracticeBoss(){if(bossArenaActive){bossFight=null;currentBoss=null;$("boss-hud").hidden=true;openBoss();}else startBossChallenge();}
  function simulatePracticeHit(){takeDamage("Impacto simulado. Comprueba la protección y los corazones.");renderHud();renderInventory();}

  function castSpell(id){
    if(id==="echo-bell")return launchBellPulse();
    if(id==="spore-fan")return castSporeFan();
    if(id==="root-wave")return castRootWave();
    addMessage("Ese hechizo todavía no está disponible.");return false;
  }
  function renderSpells(){
    const list=$("spell-list");if(!list)return;list.innerHTML="";
    for(const spell of SPELLS){
      const card=document.createElement("article");card.className="spell-card";
      card.innerHTML='<span class="spell-mark" aria-hidden="true"></span><div class="spell-copy"><strong></strong><small></small><p></p></div><button type="button" class="spell-cast-button"></button>';
      card.querySelector(".spell-mark").textContent=spell.icon||"✦";
      card.querySelector(".spell-copy strong").textContent=spell.name;
      card.querySelector(".spell-copy small").textContent=spell.key+" · "+spell.cost+" energía";
      card.querySelector(".spell-copy p").textContent=spell.description;
      const button=card.querySelector(".spell-cast-button");button.textContent="Lanzar";button.dataset.spellId=spell.id;button.addEventListener("click",()=>castSpell(spell.id));
      list.append(card);
    }
  }
  function renderInventory(){
    const list=$("inventory-list");if(!list)return;list.innerHTML="";
    const items=[
      {id:"heartPotion",name:"Poción de corazón",icon:"🧪",description:"Recupera dos corazones.",count:state.inventory.heartPotion},
      {id:"bellCharge",name:"Carga de campana",icon:"🔔",description:"Restaura 45 puntos de energía.",count:state.inventory.bellCharge}
    ];
    for(const item of items){
      const row=document.createElement("article");row.className="inventory-entry";
      row.innerHTML='<span class="inventory-icon"></span><span class="inventory-copy"><strong></strong><small></small></span><b class="inventory-count"></b>';
      row.querySelector(".inventory-icon").textContent=item.icon;
      row.querySelector(".inventory-copy strong").textContent=item.name;
      row.querySelector(".inventory-copy small").textContent=item.description;
      row.querySelector(".inventory-count").textContent="×"+item.count;
      const button=document.createElement("button");button.type="button";button.textContent="Usar";
      button.disabled=item.count<1;button.addEventListener("click",()=>useItem(item.id));
      row.append(button);list.append(row);
    }
    $("inventory-summary").textContent="Salud "+state.hearts+"/"+(MAX_HEARTS+(amuletEquipped("spring-heart")?1:0))+" · Energía "+Math.floor(state.energy)+"/100";
  }
  function useItem(id){
    if(id==="heartPotion"){
      const maxHearts=MAX_HEARTS+(amuletEquipped("spring-heart")?1:0);
      if(state.inventory.heartPotion<1||state.hearts>=maxHearts){addMessage(state.hearts>=maxHearts?"Tu salud ya está completa.":"No te quedan pociones.");return;}
      state.inventory.heartPotion--;state.hearts=Math.min(maxHearts,state.hearts+2);addMessage("Has recuperado dos corazones.");
    }else if(id==="bellCharge"){
      if(state.inventory.bellCharge<1||state.energy>=100){addMessage(state.energy>=100?"Tu energía ya está completa.":"No te quedan cargas de campana.");return;}
      state.inventory.bellCharge--;state.energy=Math.min(100,state.energy+45);addMessage("La campana restaura tu energía.");
    }
    renderHud();renderInventory();storeLocal();saveGame(true);
  }
  function openAreaObject(object){
    if(!object||object.used)return;
    if(object.type==="chest"){
      object.used=true;state.collected.push(object.id);
      if(object.reward==="heartPotion")state.inventory.heartPotion=Math.min(20,state.inventory.heartPotion+1);
      else state.inventory.bellCharge=Math.min(20,state.inventory.bellCharge+1);
      renderInventory();renderHud();storeLocal();saveGame(true);
      showStory("🎁","Cofre del valle",object.reward==="heartPotion"?"Has encontrado una poción de corazón. Guárdala para un combate complicado.":"Has encontrado una carga de campana. Te ayudará a recuperar energía durante la aventura.");
    }
  }
  function useShrine(object){
    if(!object)return;const changed=state.hearts<MAX_HEARTS||state.energy<100;
    state.hearts=MAX_HEARTS;state.energy=100;player.checkpoint=player.x;renderHud();saveGame(true);playSfx("save");
    addMessage(changed?"El santuario ha restaurado tu salud y tu energía.":"El santuario guarda este punto seguro.");
  }
  function useCabin(object){
    if(!object)return;
    state.checkpoint={area:state.currentArea,room:state.currentRoom,x:Math.round(player.x),savedAt:Date.now()};
    player.checkpoint=player.x;state.playerX=Math.round(player.x);
    state.hearts=MAX_HEARTS;state.energy=100;renderHud();renderInventory();storeLocal();saveGame(true);playSfx("save");
    if(!object.silent)showStory("🏡","Cabaña guardada","Tu aventura está a salvo. Aquí puedes recuperar todos tus corazones y la energía antes de volver al valle.","Bixie: Perfecto. Este será mi refugio; puedo continuar desde aquí.");
  }
  function transitionRoom(destination,direction=1){
    if(!destination||bossFight||roomTransition||!areaUnlocked(destination.areaId))return;
    closeAdventureMenu();
    inputKeys.clear();touchInputs.clear();
    roomTransition={phase:"out",elapsed:0,destination,direction};
  }
  function finishRoomTransition(){
    const destination=roomTransition.destination,direction=roomTransition.direction;
    const area=AREAS.find(item=>item.id===destination.areaId);
    state.currentArea=area.id;state.currentRoom=destination.id;
    if(!state.visitedAreas.includes(area.id))state.visitedAreas.push(area.id);
    if(!state.visitedRooms.includes(destination.id))state.visitedRooms.push(destination.id);
    loadRoomRuntime(area,destination);
    player.x=direction>0?destination.spawnX:ROOM_WIDTH-player.w-destination.spawnX;
    player.y=GROUND-player.h;player.vx=0;player.vy=0;player.dashTimer=0;player.attackTimer=0;player.grounded=true;player.jumps=0;player.safeSurface={x:player.x,y:player.y,roomId:destination.id};
    cameraX=Math.max(0,Math.min(ROOM_WIDTH-WIDTH,player.x-WIDTH*.42));
    lightActive=false;musicProfileKey="";
    $("world-location").textContent=area.emoji+" "+area.name+" · "+destination.name;
    $("world-weather").textContent=area.weather;renderRoomMap();renderHud();refreshPanels();
    storeLocal();saveGame(true);playSfx("door");
    if(destination.bossX!==null&&area.boss.challengeMode==="direct"&&!hasBoss(area.boss.id))openBoss();
  }
  function updateRoomTransition(dt){
    if(!roomTransition)return;
    roomTransition.elapsed+=dt;
    if(roomTransition.phase==="out"&&roomTransition.elapsed>=.18){
      finishRoomTransition();roomTransition.phase="in";roomTransition.elapsed=0;
    }else if(roomTransition.phase==="in"&&roomTransition.elapsed>=.22)roomTransition=null;
  }

  function renderRoomMap(){renderPracticeMap();return;
    const map=$("room-map");if(!map)return;
    ROOMS.filter(room=>room.areaId===state.currentArea).forEach(room=>{
      const visited=state.visitedRooms.includes(room.id),node=document.createElement("button");
      node.type="button";node.className="room-map-node"+(state.currentRoom===room.id?" is-current":"")+(visited?"":" is-locked");
      node.disabled=!visited;node.innerHTML="<span>"+(visited?"✦":"·")+"</span><strong></strong>";
      node.querySelector("strong").textContent=room.name;node.title=room.name+(visited?" · Descubierta":" · Aún no explorada");
      if(visited&&room.id!==state.currentRoom)node.addEventListener("click",()=>enterArea(state.currentArea,{roomId:room.id}));
      map.append(node);
    });
  }
  function returnToCabin(message){
    const saved=state.checkpoint||{area:"bosque",room:"bosque-room-1",x:170};
    const area=AREAS.find(item=>item.id===saved.area&&areaUnlocked(item.id))||AREAS[0];
    const room=ROOMS.find(item=>item.id===saved.room&&item.areaId===area.id)||roomFor(area.id,0);
    state.currentArea=area.id;state.currentRoom=room.id;loadAreaRuntime(area);
    player.x=Math.max(room.startX+35,Math.min(room.endX-player.w-35,Number(saved.x)||170));
    player.y=GROUND-player.h;player.vx=0;player.vy=0;player.grounded=true;player.jumps=0;
    state.hearts=3;state.energy=60;player.invulnerabilityTimer=2;
    cameraX=Math.max(0,Math.min(WORLD_WIDTH-WIDTH,player.x-WIDTH*.4));
    roomTransition=null;musicProfileKey="";
    $("world-location").textContent=area.emoji+" "+area.name+" · "+room.name;$("world-weather").textContent=area.weather;
    renderHud();refreshPanels();storeLocal();saveGame(true);
    addMessage(message||"Has vuelto a la última cabaña donde guardaste.");
  }
  function renderWorldMap(){renderPracticeMap();return;
    const map=$("world-map");if(!map)return;
    const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
    svg.setAttribute("viewBox","0 0 700 170");svg.setAttribute("preserveAspectRatio","none");
    const points=[[34,105],[133,58],[232,118],[333,52],[432,118],[535,58],[666,105]];
    const path=document.createElementNS("http://www.w3.org/2000/svg","polyline");
    path.setAttribute("points",points.map(point=>point.join(",")).join(" "));
    path.setAttribute("fill","none");path.setAttribute("stroke","rgba(185,165,255,.45)");
    path.setAttribute("stroke-width","7");path.setAttribute("stroke-linecap","round");path.setAttribute("stroke-linejoin","round");
    svg.append(path);map.append(svg);
    AREAS.forEach((area,index)=>{
      const [x,y]=points[index],unlocked=areaUnlocked(area.id);
      const node=document.createElement("button");node.type="button";
      node.className="world-map-node"+(state.currentArea===area.id?" is-current":"")+(hasBoss(area.boss.id)?" is-cleared":"")+(unlocked?"":" is-locked");
      node.style.left=(x/700*100)+"%";node.style.top=(y/170*100)+"%";
      node.disabled=!unlocked;node.title=area.name+(unlocked?" · Viajar":" · Región bloqueada");
      node.setAttribute("aria-label",node.title);node.innerHTML="<span>"+(unlocked?area.emoji:"🔒")+"</span><small>"+(index+1)+"</small>";
      if(unlocked)node.addEventListener("click",()=>enterArea(area.id));map.append(node);
    });
  }
  function rectsOverlap(a,b){return Boolean(a&&b&&a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y);}
  function getPlayerHitbox(){return {x:player.x+8,y:player.y+7,w:24,h:31};}
  function getEnemyHitbox(enemy){return enemy.dummy?{x:enemy.x-12,y:enemy.y-17,w:24,h:34}:{x:enemy.x-12,y:enemy.y-11,w:24,h:22};}
  function getObjectHitbox(object){if(object.type==="crate")return {x:object.x-10,y:GROUND-39,w:20,h:26};if(object.type==="chest")return {x:object.x-13,y:GROUND-35,w:26,h:22};return {x:object.x-12,y:GROUND-42,w:24,h:34};}
  function getBossHitbox(){const x=bossFight?.x??currentRoom().bossX??PRACTICE_BOSS_X;return {x:x-29,y:GROUND-150,w:58,h:140};}
  function projectileHitbox(projectile){const w=projectile.w||(projectile.radius||10)*1.5,h=projectile.h||(projectile.radius||10)*1.5;return {x:projectile.x-w/2,y:projectile.y-h/2,w,h};}
  function spikeHitboxes(room=currentRoom()){return (room.spikes||[]).map(spike=>({x:spike.x+9,y:GROUND-15,w:Math.max(14,spike.w-18),h:15}));}
  function overlapsSpike(room=currentRoom()){const box=getPlayerHitbox();return spikeHitboxes(room).some(h=>rectsOverlap(box,h));}
  function updateSafeSurface(room=currentRoom()){if(player.grounded&&!overlapsSpike(room))player.safeSurface={x:player.x,y:player.y,roomId:room.id};}
  function respawnAtNearbySurface(message="Bixie ha vuelto a una superficie segura."){
    const room=currentRoom();let safe=player.safeSurface;
    if(!safe||safe.roomId!==room.id){
      const surfaces=[...room.groundSegments.map(s=>({x:s.x,y:s.y,w:s.w})),...room.platforms.map(s=>({x:s.x,y:s.y,w:s.w}))];
      const center=player.x+player.w/2;
      const candidates=surfaces.map(surface=>({x:Math.max(surface.x+8,Math.min(surface.x+surface.w-player.w-8,center-player.w/2)),y:surface.y-player.h,roomId:room.id})).filter(c=>!spikeHitboxes(room).some(h=>rectsOverlap({x:c.x+8,y:c.y+7,w:24,h:31},h)));
      safe=candidates.sort((a,b)=>Math.abs(a.x-player.x)-Math.abs(b.x-player.x))[0]||{x:130,y:GROUND-player.h,roomId:room.id};
    }
    player.x=Math.max(8,Math.min(ROOM_WIDTH-player.w-8,safe.x));player.y=safe.y;player.vx=0;player.vy=0;player.grounded=true;player.jumps=0;
    player.wallCling=false;player.climbing=false;player.dashTimer=0;player.pogoTimer=0;player.safeSurface={x:player.x,y:player.y,roomId:room.id};
    player.invulnerabilityTimer=Math.max(player.invulnerabilityTimer,1.15);cameraX=Math.max(0,Math.min(ROOM_WIDTH-WIDTH,player.x-WIDTH*.42));
    spawnImpact(player.x+player.w/2,player.y+player.h,"#f4c4d0",9);renderHud();addMessage(message);
  }
  function checkSpikeCollision(room=currentRoom()){
    if(player.invulnerabilityTimer>0)return false;
    const box=getPlayerHitbox(),hazard=spikeHitboxes(room).find(item=>rectsOverlap(box,item));if(!hazard)return false;
    takeDamage("¡Cuidado con los pinchos! Bixie vuelve a una superficie segura.");
    if(trainingMode)respawnAtNearbySurface("La práctica continúa desde la superficie cercana.");return true;
  }
  function takeDamage(message="Has recibido un golpe."){
    if(player.invulnerabilityTimer>0)return;
    player.invulnerabilityTimer=amuletEquipped("moon-shell")?1.4:amuletEquipped("dawn-shell")?1.3:1.05;
    state.hearts=trainingMode?Math.max(1,state.hearts-1):Math.max(0,state.hearts-1);
    state.energy=Math.max(0,state.energy-8);renderHud();
    player.hurtTimer=.22;spawnImpact(player.x+player.w/2,player.y+player.h/2,"#b99aa2",4);
    if(state.hearts<=0&&!trainingMode){returnToCabin("Bixie ha vuelto a la cabaña. La aventura está a salvo.");return;}
    addMessage(message);if(!trainingMode)saveGame(true);
  }
  function hitEnemy(enemy,damage){
    if(!enemy||!enemy.alive)return;
    enemy.hp-=damage;enemy.flash=.18;enemy.hitFlash=.18;playSfx("hit");
    spawnImpact(enemy.x,enemy.y,"#aab4a1",3);
    if(enemy.hp<=0){
      enemy.alive=false;
      if(trainingMode){addMessage("¡Buen impacto! El muñeco de práctica ha caído.");return;}
      state.defeatedEnemies.push(enemy.id);state.shards=Math.min(9999,state.shards+2);
      if(enemy.index%3===0)state.inventory.heartPotion=Math.min(20,state.inventory.heartPotion+1);
      addMessage(enemy.index%3===0?"Criatura derrotada · +2 esquirlas y una poción.":"Criatura derrotada · +2 esquirlas.");
      renderHud();renderInventory();saveGame(true);
    }
  }
  function performMelee(direction="side"){
    if(player.attackCooldown>0||modal)return false;
    player.attackDuration=.24;player.attackTimer=player.attackDuration;
    player.attackCooldown=amuletEquipped("tempo-thread")?.32:.43;
    player.attackDirection=direction;player.attackKick=.22;
    const box=getPlayerHitbox(),verticalReach=amuletEquipped("echo-lens")?74:58,sideReach=amuletEquipped("echo-lens")?142:112;
    const attackBox=direction==="up"
      ?{x:box.x+box.w*.25,y:box.y-verticalReach,w:box.w*.5,h:verticalReach}
      :direction==="down"?{x:box.x+box.w*.25,y:box.y+box.h-1,w:box.w*.5,h:70}
      :{x:player.facing>0?box.x+box.w-3:box.x-sideReach,y:box.y+5,w:sideReach,h:box.h-10};
    let connected=false,pogoed=false;playSfx("hit");
    const bonusDamage=amuletEquipped("thorn-mark")&&state.hearts<=2?1:0;
    for(const enemy of areaEnemies){
      if(!enemy.alive||!rectsOverlap(attackBox,getEnemyHitbox(enemy)))continue;
      hitEnemy(enemy,1+(amuletEquipped("sharp-claw")?1:0)+bonusDamage);
      if(direction==="side")enemy.x+=player.facing*18;
      if(direction==="down"&&!player.grounded&&!pogoed){player.vy=amuletEquipped("downbeat-pin")?-640:-510;player.grounded=false;player.jumps=1;player.pogoTimer=.24;pogoed=true;spawnImpact(enemy.x,enemy.y,"#c7f4e9",12);playSfx("jump");}
      connected=true;
    }
    if(direction==="side"){
      for(const object of areaObjects){
        if(object.type!=="crate"||object.used||!rectsOverlap(attackBox,getObjectHitbox(object)))continue;
        object.hp--;object.flash=.12;connected=true;
        if(object.hp<=0){object.used=true;state.collected.push(object.id);state.shards=Math.min(9999,state.shards+3);state.inventory.bellCharge=Math.min(20,state.inventory.bellCharge+1);addMessage("Caja rota · +3 esquirlas y una carga de campana.");renderHud();renderInventory();saveGame(true);}
      }
    }
    if(bossFight&&rectsOverlap(attackBox,getBossHitbox())){
      const damage=direction==="down"?14:direction==="up"?16:13;
      bossFight.hp=Math.max(0,bossFight.hp-damage-(amuletEquipped("sharp-claw")?2:0));bossFight.flash=.2;bossFight.hitCooldown=.18;connected=true;spawnImpact(bossFight.x,GROUND-100,"#dff3cf",8);updateBossHud();
      if(direction==="down"&&!player.grounded&&!pogoed){player.vy=amuletEquipped("downbeat-pin")?-680:-540;player.grounded=false;player.jumps=1;player.pogoTimer=.26;pogoed=true;playSfx("jump");}
      if(bossFight.hp<=0){completeBoss();return true;}
    }
    spawnImpact(direction==="up"?player.x+player.w/2:direction==="down"?player.x+player.w/2:player.x+player.w/2+player.facing*45,direction==="up"?player.y-5:direction==="down"?player.y+player.h+10:player.y+player.h/2,"#f6e6ff",connected?7:4);
    refreshCombatHud();return true;
  }
  function startPlayerDash(){
    player.dashTimer=amuletEquipped("swift-feather")?.26:.2;
    player.dashCooldown=amuletEquipped("tempo-thread")?.7:.92;player.attackKick=0;
    spawnImpact(player.x+player.w/2-player.facing*20,player.y+player.h*.75,"#c8bcff",9);
    playSfx("dash");refreshCombatHud();
  }
  function launchBellPulse(){
    if(player.specialCooldown>0){addMessage("La campana aún está recuperándose.");return;}
    const bellCost=Math.max(8,(amuletEquipped("deep-bell")?15:25)-(amuletEquipped("reed-heart")?4:0));
    if(state.energy<bellCost){addMessage("Necesitas "+bellCost+" puntos de energía para el pulso de campana.");return;}
    state.energy-=bellCost;player.specialCooldown=amuletEquipped("tempo-thread")?.98:1.35;player.attackDirection="pulse";
    player.attackTimer=.16;player.attackDuration=.16;
    projectiles.push({friendly:true,x:player.x+player.w/2+player.facing*25,y:player.y+player.h/2,
      vx:player.facing*570,vy:-12,life:amuletEquipped("echo-lens")?1.45:1.2,radius:17,damage:3+(amuletEquipped("bell-core")?2:0)});
    spawnImpact(player.x+player.w/2,player.y+player.h/2,"#f4dfaa",11);
    renderHud();refreshCombatHud();if(!trainingMode)saveGame(true);
  }
  function castSporeFan(){
    if(player.sporeFanCooldown>0){addMessage("Las esporas todavía se están reuniendo.");return false;}
    const cost=Math.max(8,28-(amuletEquipped("reed-heart")?4:0));
    if(state.energy<cost){addMessage("Necesitas "+cost+" de energía para el Abanico de esporas.");return false;}
    state.energy-=cost;player.sporeFanCooldown=amuletEquipped("tempo-thread")?1.9:2.35;
    const count=amuletEquipped("storm-seed")?5:3,originX=player.x+player.w/2+player.facing*24;
    for(let i=0;i<count;i++){
      const centered=i-(count-1)/2,angle=centered*.22;
      projectiles.push({friendly:true,type:"spore",x:originX,y:player.y+player.h*.44,
        vx:player.facing*Math.cos(angle)*470,vy:Math.sin(angle)*470-18,life:1.65,radius:9,w:16,h:16,damage:2});
    }
    player.attackDirection="pulse";player.attackTimer=.18;player.attackDuration=.18;
    renderHud();refreshCombatHud();if(!trainingMode)saveGame(true);return true;
  }
  function castRootWave(){
    if(player.rootWaveCooldown>0){addMessage("La onda de raíces aún se está formando.");return false;}
    const cost=Math.max(10,36-(amuletEquipped("reed-heart")?4:0));
    if(state.energy<cost){addMessage("Necesitas "+cost+" de energía para la Onda de raíces.");return false;}
    state.energy-=cost;player.rootWaveCooldown=amuletEquipped("tempo-thread")?2.8:3.4;
    projectiles.push({friendly:true,type:"root-wave",x:player.x+player.w/2+player.facing*35,y:GROUND-22,
      vx:player.facing*470,vy:0,life:2.2,w:68,h:26,radius:12,damage:5+(amuletEquipped("root-braid")?2:0)});
    player.attackDirection="pulse";player.attackTimer=.2;player.attackDuration=.2;
    spawnImpact(player.x+player.w/2,GROUND-18,"#aab79a",5);
    renderHud();refreshCombatHud();if(!trainingMode)saveGame(true);return true;
  }
  function updateBossHud(){
    if(!bossFight)return;const ratio=Math.max(0,bossFight.hp/bossFight.maxHp);
    $("boss-hud-fill").style.width=(ratio*100)+"%";
    $("boss-hud-value").textContent=Math.max(0,Math.ceil(bossFight.hp))+" / "+bossFight.maxHp;
    $("boss-hud-phase").textContent=String(bossFight.phase);$("boss-hud").dataset.phase=String(bossFight.phase);
  }
    function startBossAttack(boss){
    const pools=[
      ["volley","wave","blink-strike"],
      ["double-volley","roots","sweep","seed-rain","blink-strike"],
      ["triple-volley","roots","lunge","thorn-ring","seed-rain","blink-strike","sweep"]
    ];
    const pool=pools[boss.phase-1]||pools[2];
    boss.attackType=pool[boss.patternIndex%pool.length];boss.patternIndex++;
    boss.attackState="tell";
    const tells={"volley":.58,"wave":.62,"double-volley":.72,"triple-volley":.82,"roots":.68,"lunge":.78,"blink-strike":.9,"thorn-ring":.88,"seed-rain":.82,"sweep":.7};
    boss.tellTimer=tells[boss.attackType]||.62;
    const target=player.x+player.w/2;
    boss.telegraphTargets=boss.attackType==="roots"?(boss.phase===3?[-84,0,84]:[0]).map(offset=>Math.max(70,Math.min(ROOM_WIDTH-70,target+offset))):
      boss.attackType==="seed-rain"?[-132,-66,0,66,132].map(offset=>Math.max(70,Math.min(ROOM_WIDTH-70,target+offset))):[target];
    if(boss.attackType==="blink-strike")boss.teleportTarget=Math.max(150,Math.min(ROOM_WIDTH-150,target+(target<boss.x?190:-190)));
    boss.attackTimer=0;playSfx("hit");
  }
  function emitBossAttack(boss){
    const target=player.x+player.w/2,fromX=boss.x-20,fromY=GROUND-116;
    if(boss.attackType.includes("volley")){
      const count=boss.attackType==="triple-volley"?3:boss.attackType==="double-volley"?2:1;
      const angle=Math.atan2(player.y+player.h/2-fromY,target-fromX);
      for(let i=0;i<count;i++){
        const spread=(i-(count-1)/2)*.24,speed=235+boss.phase*35;
        projectiles.push({friendly:false,type:"seed",x:fromX,y:fromY,vx:Math.cos(angle+spread)*speed,vy:Math.sin(angle+spread)*speed,life:3.2,radius:9,w:17,h:17,damage:1});
      }
    }else if(boss.attackType==="wave"){
      const direction=target<boss.x?-1:1;
      projectiles.push({friendly:false,type:"wave",x:boss.x-36,y:GROUND-19,vx:direction*(330+boss.phase*48),vy:0,life:3.4,radius:8,w:50,h:18,damage:1});
    }else if(boss.attackType==="roots"){
      boss.hazards=boss.telegraphTargets.map(x=>({kind:"root",x,width:34,state:"warn",timer:.66,activeTimer:.5,hit:false}));
    }else if(boss.attackType==="lunge"){
      boss.lungeStart=boss.x;
      boss.lungeTarget=Math.max(170,Math.min(ROOM_WIDTH-150,target+(target<boss.x?24:-24)));
      boss.lungeTimer=.46;boss.attackState="lunge";return;
    }else if(boss.attackType==="blink-strike"){
      boss.teleportTarget=Math.max(150,Math.min(ROOM_WIDTH-150,target+(target<boss.x?190:-190)));
      boss.teleportTimer=.24;boss.teleportAlpha=1;boss.attackState="teleport-out";return;
    }else if(boss.attackType==="thorn-ring"){
      const count=boss.phase===3?10:8,speed=190+boss.phase*18,centerY=GROUND-94;
      for(let i=0;i<count;i++){
        const angle=(Math.PI*2/count)*i;
        projectiles.push({friendly:false,type:"thorn",x:boss.x,y:centerY,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,life:2.5,radius:9,w:17,h:17,damage:1});
      }
    }else if(boss.attackType==="seed-rain"){
      for(const x of boss.telegraphTargets){
        projectiles.push({friendly:false,type:"seed-fall",x,y:95,vx:(target-x)*.08,vy:320+boss.phase*28,life:2.3,radius:10,w:18,h:20,damage:1});
      }
    }else if(boss.attackType==="sweep"){
      const direction=target<boss.x?-1:1;
      projectiles.push({friendly:false,type:"sweep",x:boss.x-30,y:GROUND-86,vx:direction*(390+boss.phase*35),vy:0,life:2.6,radius:10,w:66,h:26,damage:1});
    }
    boss.attackState="recover";boss.attackTimer=.72;
  }
  function updateBossFight(dt){
    if(!bossFight)return;
    const boss=bossFight;boss.elapsed+=dt;boss.anim+=dt;
    boss.flash=Math.max(0,boss.flash-dt);boss.hitCooldown=Math.max(0,boss.hitCooldown-dt);
    const ratio=boss.hp/boss.maxHp,nextPhase=ratio<=.3?3:ratio<=.66?2:1;
    if(nextPhase!==boss.phase){
      boss.phase=nextPhase;boss.attackClock=.42;boss.patternIndex=0;
      spawnImpact(boss.x,GROUND-115,"#aab99b",7);
      addMessage(nextPhase===2?"El guardián agita sus ramas: los patrones cambian.":"El santuario se agita: el Vigía combina todos sus movimientos.");
    }
    if(boss.attackState==="idle"){
      boss.attackClock-=dt;
      boss.x=boss.originX+Math.sin(boss.elapsed*1.12)*18;
      if(boss.attackClock<=0)startBossAttack(boss);
    }else if(boss.attackState==="tell"){
      boss.tellTimer-=dt;
      if(boss.tellTimer<=0)emitBossAttack(boss);
    }else if(boss.attackState==="lunge"){
      boss.lungeTimer-=dt;
      const progress=1-Math.max(0,boss.lungeTimer)/.46,eased=progress*progress*(3-2*progress);
      boss.x=boss.lungeStart+(boss.lungeTarget-boss.lungeStart)*eased;
      if(rectsOverlap(getPlayerHitbox(),getBossHitbox())&&boss.lungeTimer>.04)takeDamage("El Vigía se ha lanzado hacia ti. ¡Esquiva con Shift!");
      if(boss.lungeTimer<=0){
        boss.attackState="recover";boss.attackTimer=.82;boss.x=boss.originX;
        spawnImpact(boss.lungeTarget,GROUND-9,"#9ba98f",7);
        const direction=player.x<boss.lungeTarget?-1:1;
        projectiles.push({friendly:false,type:"wave",x:boss.lungeTarget,y:GROUND-18,vx:direction*300,vy:0,life:2.2,w:44,h:16,radius:8,damage:1});
      }
    }else if(boss.attackState==="teleport-out"){
      boss.teleportTimer-=dt;boss.teleportAlpha=Math.max(0,boss.teleportTimer/.24);
      if(boss.teleportTimer<=0){
        boss.x=boss.teleportTarget;boss.originX=boss.x;boss.teleportTimer=.3;
        boss.attackState="teleport-in";spawnImpact(boss.x,GROUND-8,"#aebc9e",6);
      }
    }else if(boss.attackState==="teleport-in"){
      boss.teleportTimer-=dt;boss.teleportAlpha=1-Math.max(0,boss.teleportTimer/.3);
      if(boss.teleportTimer<=0){
        boss.teleportAlpha=1;boss.attackState="recover";boss.attackTimer=.56;
        const direction=player.x<boss.x?-1:1;
        projectiles.push({friendly:false,type:"wave",x:boss.x-direction*24,y:GROUND-18,vx:-direction*420,vy:0,life:2,w:54,h:18,radius:8,damage:1});
        addMessage("El Vigía se ha desplazado. ¡Vigila el lado opuesto!");
      }
    }else if(boss.attackState==="recover"){
      boss.attackTimer-=dt;
      if(boss.attackTimer<=0){boss.attackState="idle";boss.attackClock=Math.max(.55,1.42-boss.phase*.2);}
    }
    for(const hazard of boss.hazards){
      if(hazard.state==="warn"){
        hazard.timer-=dt;
        if(hazard.timer<=0){hazard.state="active";spawnImpact(hazard.x,GROUND-8,"#aebc9e",4);}
      }else{
        hazard.activeTimer-=dt;
        const box=hazard.kind==="rain"?{x:hazard.x-hazard.width/2,y:hazard.y,w:hazard.width,h:hazard.height}:{x:hazard.x-hazard.width/2,y:GROUND-34,w:hazard.width,h:34};
        if(!hazard.hit&&rectsOverlap(getPlayerHitbox(),box)){hazard.hit=true;takeDamage("¡Las raíces han brotado! Muévete antes del siguiente aviso.");}
      }
    }
    boss.hazards=boss.hazards.filter(h=>h.state==="warn"||h.activeTimer>0);
    updateBossHud();
  }
  function updateCombat(dt){
    player.attackCooldown=Math.max(0,player.attackCooldown-dt);
    player.specialCooldown=Math.max(0,player.specialCooldown-dt);
    player.invulnerabilityTimer=Math.max(0,player.invulnerabilityTimer-dt);
    player.attackTimer=Math.max(0,player.attackTimer-dt);
    state.energy=Math.min(100,state.energy+(9+(amuletEquipped("spring-heart")?8:0)+(amuletEquipped("moss-bead")?4:0)+(amuletEquipped("reed-heart")?3:0))*dt);
    const attackPressed=inputKeys.has("KeyJ")||touchInputs.has("KeyJ");
    const upAttack=inputKeys.has("KeyW")||touchInputs.has("KeyW");
    const downAttack=inputKeys.has("KeyS")||touchInputs.has("KeyS");
    if(attackPressed&&!modal&&player.attackCooldown<=0){performMelee(upAttack?"up":downAttack?"down":"side");}
    player.sporeFanCooldown=Math.max(0,player.sporeFanCooldown-dt);
    player.rootWaveCooldown=Math.max(0,player.rootWaveCooldown-dt);
    if((inputKeys.has("special-pressed")||touchInputs.has("KeyK"))&&!modal){
      inputKeys.delete("special-pressed");if(player.specialCooldown<=0)launchBellPulse();
    }
    if(inputKeys.has("spell-fan-pressed")||touchInputs.has("KeyL")){inputKeys.delete("spell-fan-pressed");touchInputs.delete("KeyL");castSporeFan();}
    if(inputKeys.has("spell-root-pressed")||touchInputs.has("KeyU")){inputKeys.delete("spell-root-pressed");touchInputs.delete("KeyU");castRootWave();}
    for(const enemy of areaEnemies){
      if(!enemy.alive)continue;
      enemy.phase+=dt*(1.4+enemy.speed/90);
      enemy.flash=Math.max(0,(enemy.flash||0)-dt);
      if(!enemy.dummy){
        const distance=player.x+player.w/2-enemy.x;
        if(Math.abs(distance)<245)enemy.x+=Math.sign(distance)*enemy.speed*.58*dt;
        else enemy.x=enemy.baseX+Math.sin(enemy.phase)*44;
        enemy.x=Math.max(enemy.roamMin,Math.min(enemy.roamMax,enemy.x));
      }
      enemy.cooldown=Math.max(0,enemy.cooldown-dt);
      if(!trainingMode&&rectsOverlap(getPlayerHitbox(),getEnemyHitbox(enemy))&&enemy.cooldown<=0){
        enemy.cooldown=1.05;takeDamage("Una criatura te ha alcanzado. Esquiva o contraataca.");
      }
    }
    for(const projectile of projectiles){
      projectile.x+=projectile.vx*dt;projectile.y+=projectile.vy*dt;projectile.life-=dt;
      const projectileBox=projectileHitbox(projectile);
      if(projectile.friendly){
        for(const enemy of areaEnemies){if(enemy.alive&&rectsOverlap(projectileBox,getEnemyHitbox(enemy))){hitEnemy(enemy,projectile.damage);projectile.life=0;break;}}
        if(projectile.life>0&&bossFight&&rectsOverlap(projectileBox,getBossHitbox())){bossFight.hp=Math.max(0,bossFight.hp-(projectile.damage||18));bossFight.flash=.22;projectile.life=0;updateBossHud();if(bossFight.hp<=0){completeBoss();break;}}
      }else if(rectsOverlap(getPlayerHitbox(),projectileBox)){projectile.life=0;takeDamage(projectile.type==="wave"?"¡Salta sobre la onda del Vigía!":"Una semilla de eco te ha alcanzado.");}
    }
    projectiles=projectiles.filter(projectile=>projectile.life>0&&projectile.x>-60&&projectile.x<ROOM_WIDTH+60);
    updateBossFight(dt);
    combatHudClock+=dt;
    if(combatHudClock>.14){combatHudClock=0;refreshCombatHud();renderHud();}
  }
  function refreshCombatHud(){
    const ready=state.started;
    const set=(prefix,remaining,total,disabled)=>{
      const value=$(prefix+"-cooldown"),mask=$(prefix+"-cooldown-mask"),button=$("action-"+prefix);
      const ratio=Math.max(0,Math.min(1,remaining/total));
      if(value)value.textContent=remaining>.03?remaining.toFixed(1)+"s":"LISTO";
      if(mask)mask.style.height=(ratio*100)+"%";
      if(button)button.disabled=!ready||disabled||remaining>.02;
      if(button)button.classList.toggle("is-cooling",remaining>.02);
    };
    const meleeCooldown=amuletEquipped("tempo-thread")?.32:.43;
    set("attack",player.attackCooldown,meleeCooldown,false);
    set("up-attack",player.attackCooldown,meleeCooldown,false);
    set("down-attack",player.attackCooldown,meleeCooldown,false);
    const bellCost=Math.max(8,(amuletEquipped("deep-bell")?15:25)-(amuletEquipped("reed-heart")?4:0));
    const fanCost=Math.max(8,28-(amuletEquipped("reed-heart")?4:0));
    const rootCost=Math.max(10,36-(amuletEquipped("reed-heart")?4:0));
    set("pulse",player.specialCooldown,amuletEquipped("tempo-thread")?.98:1.35,state.energy<bellCost);
    set("spore-fan",player.sporeFanCooldown,amuletEquipped("tempo-thread")?1.9:2.35,state.energy<fanCost);
    set("root-wave",player.rootWaveCooldown,amuletEquipped("tempo-thread")?2.8:3.4,state.energy<rootCost);
    set("dash",player.dashCooldown,amuletEquipped("tempo-thread")?.7:.92,state.energy<18);
    const pulseText=$("pulse-cooldown");if(pulseText&&player.specialCooldown<=.02&&state.energy<bellCost)pulseText.textContent="ENERGÍA";
    const fanText=$("spore-fan-cooldown");if(fanText&&player.sporeFanCooldown<=.02&&state.energy<fanCost)fanText.textContent="ENERGÍA";
    const rootText=$("root-wave-cooldown");if(rootText&&player.rootWaveCooldown<=.02&&state.energy<rootCost)rootText.textContent="ENERGÍA";
    const dashText=$("dash-cooldown");if(dashText&&player.dashCooldown<=.02&&state.energy<18)dashText.textContent="ENERGÍA";
  }  function useDashEnergy(){
    if(state.energy<18){addMessage("Necesitas 18 puntos de energía para esquivar.");return false;}
    state.energy-=18;player.invulnerabilityTimer=Math.max(player.invulnerabilityTimer,.24);renderHud();refreshCombatHud();return true;
  }
  function syncBossRoomControls(){
    const challenge=$("challenge-boss"),back=$("boss-return");
    if(challenge){challenge.hidden=bossArenaActive;challenge.disabled=false;}
    if(back){back.hidden=!bossArenaActive;back.disabled=false;}
  }
  function startBossChallenge(){
    if(!state.started)startGame();
    if(bossArenaActive){if(!bossFight&&currentArea().boss.challengeMode==="direct")openBoss();return;}
    closeAdventureMenu();modal=null;roomTransition=null;inputKeys.clear();touchInputs.clear();
    bossArenaActive=true;loadRoomRuntime(currentArea(),BOSS_ROOM);
    player.x=BOSS_ROOM.spawnX;player.y=GROUND-player.h;player.vx=0;player.vy=0;player.challengeTimer=0;player.challengeDirection=0;
    player.grounded=true;player.jumps=0;player.facing=1;player.dashTimer=0;player.attackTimer=0;
    player.wallCling=false;player.climbing=false;player.lookDirection=0;
    player.safeSurface={x:player.x,y:player.y,roomId:BOSS_ROOM.id};
    cameraX=0;visualEffects=[];$("dialogue-overlay").hidden=true;
    $("world-location").textContent="🌿 Santuario del Vigía";
    $("world-weather").textContent="Raíces antiguas · desafío";$("world-mode").textContent="DESAFÍO";
    syncBossRoomControls();renderHud();renderPracticeMap();drawWorld(0);
    if(currentArea().boss.challengeMode==="direct"){openBoss();addMessage("El Vigía ha despertado. ¡Prepárate!");}
    else addMessage("Sube a la placa antigua y pulsa W o S para desafiar al Vigía.");
    syncBossRoomControls();return true;
  }
  function returnToPracticeRoom(){
    if(!bossArenaActive)return false;
    bossArenaActive=false;bossFight=null;currentBoss=null;modal=null;roomTransition=null;
    inputKeys.clear();touchInputs.clear();projectiles=[];visualEffects=[];
    loadRoomRuntime(currentArea(),TRAINING_ROOM);
    player.x=130;player.y=GROUND-player.h;player.vx=0;player.vy=0;player.grounded=true;
    player.jumps=0;player.facing=1;player.dashTimer=0;player.attackTimer=0;player.challengeTimer=0;player.challengeDirection=0;
    player.wallCling=false;player.climbing=false;player.lookDirection=0;
    player.safeSurface={x:player.x,y:player.y,roomId:TRAINING_ROOM.id};
    cameraX=0;$("boss-hud").hidden=true;$("dialogue-overlay").hidden=true;
    $("world-location").textContent="🧪 Campo de pruebas";
    $("world-weather").textContent="Movimiento · combate";$("world-mode").textContent="PRÁCTICA";
    syncBossRoomControls();renderHud();renderPracticeMap();refreshInteractionPanel();drawWorld(0);
    addMessage("Has vuelto al campo de pruebas.");return true;
  }
  function openBoss(){
    if(trainingMode&&!bossArenaActive){startBossChallenge();return;}
    const area=currentArea(),found=state.explored[area.id]||0;
    if(found<area.required){addMessage("Aún no se puede despertar al guardián.");return;}
    if((!trainingMode&&hasBoss(area.boss.id))||bossFight)return;
    currentBoss=area.boss;const maxHp=trainingMode?380:100+areaIndex(area.id)*18;
    const bossX=currentRoom().bossX??PRACTICE_BOSS_X;
    bossFight={hp:maxHp,maxHp,phase:1,attackClock:1.35,elapsed:0,flash:0,
      x:bossX,originX:bossX,anim:0,attackState:"idle",attackType:"",tellTimer:0,attackTimer:0,patternIndex:0,
      lungeStart:0,lungeTarget:0,lungeTimer:0,teleportTarget:0,teleportTimer:0,teleportAlpha:1,telegraphTargets:[],hitCooldown:0,hazards:[]};
    modal=null;$("boss-hud").hidden=false;$("boss-hud-name").textContent=area.boss.name;
    $("boss-hud-fill").style.width="100%";$("boss-hud-value").textContent=maxHp+" / "+maxHp;
    $("boss-hud-phase").textContent="1";$("world-mode").textContent=trainingMode?"JEFE · PRUEBA":"Combate · Guardián";
    addMessage("¡El Vigía despierta! Observa sus avisos y aprovecha los momentos de descanso.");playSfx("boss");syncBossRoomControls();saveGame(true);
  }
  function completeBoss(){
    const area=currentArea();if(!bossFight||(!trainingMode&&state.bossesDefeated.includes(area.boss.id)))return;
    if(!trainingMode)state.bossesDefeated.push(area.boss.id);
    bossFight=null;currentBoss=null;musicProfileKey="";$("boss-hud").hidden=true;$("world-mode").textContent=bossArenaActive?"JEFE SUPERADO":trainingMode?"PRÁCTICA":"Exploración";
    state.hearts=Math.min(MAX_HEARTS+(amuletEquipped("spring-heart")?1:0),state.hearts+2);state.energy=100;
    renderHud();refreshPanels();saveGame(true);playSfx("boss-clear");syncBossRoomControls();
    if(trainingMode)showStory("🌿","El Vigía se calma","Has superado el desafío en su santuario. Puedes volver al campo de pruebas con el botón de la esquina superior.","Bixie: ¡Lo conseguí!");
    else if(area.boss.reward)showAbilityTutorial(area.boss.reward);
    else showStory("🌅","El valle recuerda","Las siete campanas vuelven a sonar. La niebla se retira y los recuerdos regresan a casa.");
    addMessage("Guardián superado. Has recuperado salud y energía.");
  }
  function respawn(message){if(trainingMode){respawnAtNearbySurface(message||"Bixie vuelve a una superficie cercana.");return;}returnToCabin(message||"Has vuelto a la cabaña. La partida continúa.");}
  function drawAreaObjects(area,time){
    for(const object of areaObjects){
      ctx.save();ctx.translate(object.x,GROUND-20+Math.sin(time*.002+object.x)*1.4);
      if(object.type==="chest"&&!object.used){
        ctx.fillStyle="#7a4e65";roundRect(ctx,-23,-20,46,28,6,true);
        ctx.fillStyle="#d9b17b";roundRect(ctx,-23,-22,46,10,5,true);
        ctx.fillStyle="#ffe6a6";ctx.fillRect(-3,-15,7,12);
      }else if(object.type==="shrine"){
        ctx.strokeStyle="#a9e5ed";ctx.lineWidth=4;ctx.globalAlpha=.7;
        ctx.beginPath();ctx.arc(0,-20,24+Math.sin(time*.003)*2,0,Math.PI*2);ctx.stroke();
        ctx.fillStyle="#d5f6ef";ctx.globalAlpha=.7;ctx.beginPath();ctx.arc(0,-20,9,0,Math.PI*2);ctx.fill();
      }else if(object.type==="cabin"){
        const glow=.5+.5*Math.sin(time*.003);
        ctx.fillStyle="#584954";ctx.beginPath();ctx.moveTo(-44,-10);ctx.lineTo(-36,-48);ctx.lineTo(0,-79);ctx.lineTo(36,-48);ctx.lineTo(44,-10);ctx.closePath();ctx.fill();
        ctx.fillStyle="#a07b60";ctx.fillRect(-34,-38,68,48);
        ctx.fillStyle="#d6af82";ctx.beginPath();ctx.moveTo(-45,-34);ctx.lineTo(0,-81);ctx.lineTo(45,-34);ctx.closePath();ctx.fill();
        ctx.fillStyle="#34293a";roundRect(ctx,-10,-30,20,40,6,true);
        ctx.fillStyle="#ffe2a6";ctx.globalAlpha=.58+.38*glow;ctx.beginPath();ctx.arc(0,-15,4,0,Math.PI*2);ctx.fill();
        ctx.globalAlpha=1;ctx.fillStyle="#a5e8d9";ctx.beginPath();ctx.arc(29,-34,5,0,Math.PI*2);ctx.fill();
      }else if(object.type==="crate"&&!object.used){
        ctx.fillStyle="#795d56";roundRect(ctx,-17,-22,34,28,4,true);
        ctx.strokeStyle="#d2a77e";ctx.lineWidth=3;ctx.strokeRect(-12,-17,24,18);
        ctx.beginPath();ctx.moveTo(-13,-15);ctx.lineTo(13,0);ctx.moveTo(13,-15);ctx.lineTo(-13,0);ctx.stroke();
        ctx.fillStyle="#ffe6a6";ctx.font="bold 10px system-ui";ctx.textAlign="center";ctx.fillText("×"+object.hp,0,-29);
      }
      ctx.restore();
    }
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
    const particleCap=gameSettings.graphics==="low"?28:gameSettings.graphics==="medium"?48:72;
    if(visualEffects.length>particleCap)visualEffects=visualEffects.slice(-particleCap);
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
      ctx.fillStyle=effect.color;ctx.beginPath();
      ctx.arc(effect.x,effect.y,effect.size*Math.max(.25,effect.life/effect.maxLife),0,Math.PI*2);ctx.fill();
      ctx.restore();
    }
  }
  function drawCombatProjectiles(){
    for(const projectile of projectiles){
      ctx.save();ctx.globalAlpha=.92;
      if(projectile.type==="root-wave"){
        ctx.fillStyle="#82947a";ctx.strokeStyle="#bdc5a8";ctx.lineWidth=2;
        roundRect(ctx,projectile.x-(projectile.w||68)/2,projectile.y-(projectile.h||26)/2,projectile.w||68,projectile.h||26,4,true);
        ctx.beginPath();ctx.moveTo(projectile.x-18,projectile.y);ctx.lineTo(projectile.x-7,projectile.y-12);ctx.lineTo(projectile.x+3,projectile.y+3);ctx.lineTo(projectile.x+14,projectile.y-9);ctx.stroke();
      }else if(projectile.type==="wave"||projectile.type==="sweep"){
        ctx.fillStyle=projectile.friendly?"#a3b49a":"#b6a78d";ctx.strokeStyle="#303c31";ctx.lineWidth=2;
        roundRect(ctx,projectile.x-(projectile.w||46)/2,projectile.y-(projectile.h||18)/2,projectile.w||46,projectile.h||18,4,true);ctx.stroke();
      }else{
        ctx.fillStyle=projectile.friendly?"#acb2a0":projectile.type==="thorn"?"#87947c":"#c0aa84";
        ctx.strokeStyle="#344236";ctx.lineWidth=1.5;ctx.beginPath();
        if(projectile.type==="seed-fall")ctx.ellipse(projectile.x,projectile.y,5,10,.25,0,Math.PI*2);
        else ctx.arc(projectile.x,projectile.y,projectile.radius||9,0,Math.PI*2);
        ctx.fill();ctx.stroke();
      }
      ctx.restore();
    }
  }
  function drawAttackEffect(){
    if(player.attackTimer<=0)return;
    const progress=1-player.attackTimer/player.attackDuration,alpha=Math.max(0,Math.sin(progress*Math.PI));
    ctx.save();ctx.lineCap="round";ctx.lineJoin="round";ctx.globalAlpha=alpha*.82;ctx.strokeStyle="#c7b8a6";ctx.lineWidth=4;
    if(player.attackDirection==="up"){
      ctx.translate(player.x+player.w/2,player.y+player.h/2-9);ctx.beginPath();ctx.arc(0,-8,46,Math.PI*1.08,Math.PI*1.92);ctx.stroke();
    }else if(player.attackDirection==="down"){
      ctx.translate(player.x+player.w/2,player.y+player.h/2+15);ctx.beginPath();ctx.arc(0,10,46,Math.PI*.08,Math.PI*.92);ctx.stroke();
    }else if(player.attackDirection==="side"){
      ctx.translate(player.x+player.w/2+player.facing*38,player.y+player.h/2);ctx.scale(player.facing,1);ctx.beginPath();ctx.arc(0,0,38,-.98,.98);ctx.stroke();
    }else{
      ctx.translate(player.x+player.w/2,player.y+player.h/2);ctx.strokeStyle="#b7b39e";ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,30+progress*18,0,Math.PI*2);ctx.stroke();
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
  $("challenge-boss").addEventListener("click",startBossChallenge);
  $("boss-return").addEventListener("click",returnToPracticeRoom);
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
  $("action-spore-fan").addEventListener("click",castSporeFan);
  $("action-root-wave").addEventListener("click",castRootWave);
  $("action-dash").addEventListener("click",()=>{if(player.dashCooldown<=0&&useDashEnergy())startPlayerDash();});
  document.querySelectorAll(".adventure-tab").forEach(button=>button.addEventListener("click",()=>togglePanel(button.dataset.tab)));
  document.querySelectorAll(".world-tool[data-open-tab]").forEach(button=>button.addEventListener("click",()=>togglePanel(button.dataset.openTab)));
  document.querySelectorAll("[data-pause-tab]").forEach(button=>button.addEventListener("click",()=>setPauseTab(button.dataset.pauseTab)));
  $("graphics-quality").addEventListener("change",event=>{gameSettings.graphics=event.target.value;saveSettings();applySettings();resizeCanvas();});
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
    loadRoomRuntime(currentArea(),TRAINING_ROOM);renderInventory();renderAmulets();renderHud();refreshPanels();renderPracticeMap();refreshCombatHud();refreshFullscreenButton();syncBossRoomControls();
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