(() => {
  "use strict";

  const $ = id => document.getElementById(id);
  const canvas = $("adventure-canvas");
  const ctx = canvas?.getContext("2d");
  if (!canvas || !ctx) return;

  const WIDTH = canvas.width;
  const HEIGHT = canvas.height;
  const GROUND = 466;
  const WORLD_WIDTH = 1540;
  const SAVE_KEY = "bixie-valle-save-v1";
  const MAX_HEARTS = 3;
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

  const AREAS = Object.freeze([
    {
      id:"bosque",name:"Bosque de las Campanas",emoji:"🌲",weather:"✦ Brisa tranquila",sky:["#172344","#293b59","#526f79"],far:"#334d5c",near:"#233e4b",ground:"#263e48",accent:"#b9e8c7",
      intro:"Los árboles guardan pequeñas luces entre sus ramas. Una campana lejana responde cuando te acercas.",
      memory:"Hace mucho tiempo, las campanas del valle compartían una canción que mantenía unidos todos los senderos. Una noche, la melodía se apagó.",
      ally:{id:"muna",name:"Muna, la cartógrafa",icon:"🐭",text:"Muna dibuja mapas de caminos que aún no existen. Te entrega una brújula de hojas para que nunca pierdas el rumbo."},
      boss:{id:"vigia",name:"El Vigía de Musgo",icon:"🌳",intro:"Una figura antigua despierta entre los faroles. Parece más curiosa que peligrosa; quiere saber si puedes escuchar al bosque.",reward:"doubleJump",
        phases:[
          {clue:"Dos plataformas flotan una sobre otra, separadas por un pequeño espacio.",answer:"jump",hint:"Piensa en el movimiento que te permite elevarte."},
          {clue:"Tres campanillas vibran sin que nadie las toque. Cada una responde a una nota distinta.",answer:"listen",hint:"Presta atención a los sonidos del sendero."},
          {clue:"Una runa aparece bajo una hoja. Sus detalles forman una pequeña espiral.",answer:"inspect",hint:"Observa el símbolo muy de cerca."}
        ]},
      allyX:360,pageX:790,bossX:1340,required:2,orbs:[{x:220,y:380},{x:580,y:340},{x:980,y:390}],
      platforms:[{x:300,y:388,w:130},{x:520,y:340,w:135},{x:760,y:375,w:155},{x:1040,y:332,w:140}],
      particles:"fireflies",mechanic:"none"
    },
    {
      id:"ruinas",name:"Ruinas del Campanario",emoji:"🔔",weather:"✦ Relojes dormidos",sky:["#1b2444","#3a3c62","#6c6078"],far:"#4a4a69",near:"#363b58",ground:"#373954",accent:"#d6c5ff",
      intro:"El campanario se eleva sobre una plaza de piedra. Los relojes están quietos, pero sus péndulos siguen soñando.",
      memory:"El campanario no medía las horas. Sus engranajes mantenían conectadas las rutas del valle y cada campanada señalaba un camino seguro.",
      ally:{id:"pipo",name:"Pipo, el reparador",icon:"🐿️",text:"Pipo arregla un ascensor que lleva años detenido. A cambio, te enseña a reconocer los mecanismos antiguos."},
      boss:{id:"relojero",name:"El Relojero de Piedra",icon:"⏳",intro:"Una esfera enorme se abre como una flor mecánica. El guardián necesita que alguien vuelva a sincronizar sus engranajes.",reward:"dash",
        phases:[
          {clue:"Dos anillos flotan uno sobre otro. El primero queda fuera del alcance de un solo salto.",answer:"doubleJump",hint:"Usa la habilidad que aprendiste del Vigía."},
          {clue:"Un péndulo dibuja un ritmo: lento, rápido, pausa, lento.",answer:"listen",hint:"Sigue el ritmo antes de elegir."},
          {clue:"Una pequeña marca aparece bajo el número doce.",answer:"inspect",hint:"Fíjate en el detalle del reloj."}
        ]},
      allyX:360,pageX:840,bossX:1340,required:3,orbs:[{x:230,y:350},{x:620,y:365},{x:1010,y:335}],
      platforms:[{x:200,y:370,w:120},{x:420,y:310,w:150},{x:690,y:360,w:130},{x:900,y:300,w:145},{x:1130,y:365,w:115}],
      particles:"clock",mechanic:"high"
    },
    {
      id:"cantera",name:"Cantera de Cristal",emoji:"💎",weather:"✦ Ecos luminosos",sky:["#172d42","#25566a","#547a87"],far:"#31566d",near:"#24495a",ground:"#24424e",accent:"#91e9ed",
      intro:"Los cristales repiten sonidos de otras épocas. Sus reflejos forman un sendero que cambia con cada paso.",
      memory:"Los cristales conservan recuerdos de quienes cruzaron la cantera. En sus ecos se escucha que la niebla apareció para proteger una memoria olvidada.",
      ally:{id:"nara",name:"Nara, la cuidadora",icon:"🦝",text:"Nara cultiva semillas luminosas. Te regala una que florece cuando hay un secreto cerca."},
      boss:{id:"eco",name:"El Eco de Cristal",icon:"🔷",intro:"Una figura cristalina aparece entre los reflejos. Sus voces se superponen y esperan que encuentres la nota correcta.",reward:"glide",
        phases:[
          {clue:"Un corredor de cristales se cierra y se abre con rapidez. La señal pide un movimiento veloz.",answer:"dash",hint:"Necesitas una ráfaga que te lleve más lejos."},
          {clue:"Un pequeño arco flota por encima de dos plataformas.",answer:"doubleJump",hint:"Combina dos saltos seguidos."},
          {clue:"Un cristal repite una nota distinta a todas las demás.",answer:"listen",hint:"Escucha el eco que no encaja."}
        ]},
      allyX:350,pageX:850,bossX:1340,required:3,orbs:[{x:240,y:390},{x:700,y:345},{x:1080,y:380}],
      platforms:[{x:190,y:365,w:120},{x:430,y:340,w:130},{x:660,y:300,w:145},{x:930,y:350,w:145},{x:1160,y:315,w:120}],
      particles:"crystal",mechanic:"dashWall",wallX:610
    },
    {
      id:"lago",name:"Lago de los Reflejos",emoji:"🌊",weather:"✦ Agua de espejo",sky:["#192c52","#326c86","#82aab3"],far:"#436e86",near:"#2f6579",ground:"#275569",accent:"#98e5ef",
      intro:"El lago refleja islas que parecen estar a kilómetros. Pequeñas corrientes de aire dibujan puentes sobre el agua.",
      memory:"En el reflejo del lago aparece una silueta junto al palacio. Lleva mucho tiempo esperando que alguien recuerde su nombre.",
      ally:{id:"oru",name:"Oru, el barquero",icon:"🦦",text:"Oru conoce cada corriente del lago. Te muestra un paso entre los islotes que solo aparece al atardecer."},
      boss:{id:"marea",name:"La Marea de Espejo",icon:"🫧",intro:"El agua se eleva formando un espejo inmenso. El guardián te invita a descubrir el ritmo de las corrientes.",reward:"light",
        phases:[
          {clue:"Una corriente sostiene hojas por encima del agua y las lleva hasta la otra orilla.",answer:"glide",hint:"Déjate llevar por el aire."},
          {clue:"Un símbolo aparece bajo la superficie, visible solo desde el ángulo correcto.",answer:"inspect",hint:"Observa el reflejo con atención."},
          {clue:"El agua repite tres notas y deja una pausa al final.",answer:"listen",hint:"Escucha el patrón completo."}
        ]},
      allyX:360,pageX:950,bossX:1370,required:3,orbs:[{x:250,y:380},{x:740,y:360},{x:1110,y:350}],
      platforms:[{x:180,y:360,w:135},{x:440,y:345,w:130},{x:760,y:330,w:145},{x:1070,y:355,w:160}],
      particles:"water",mechanic:"glideGap"
    },
    {
      id:"jardin",name:"Jardín Suspendido",emoji:"🌸",weather:"✦ Pétalos flotantes",sky:["#28284c","#685074","#b27b9a"],far:"#795b7b",near:"#59496b",ground:"#48405d",accent:"#f4c0e4",
      intro:"Terrazas de flores flotan sobre el valle. Los senderos aparecen y desaparecen bajo una luz muy tenue.",
      memory:"Cada pétalo conserva una nota de la canción que mantenía unido al valle. El jardín recuerda la melodía completa, pero necesita que alguien la reúna.",
      ally:{id:"lila",name:"Lila, la archivista",icon:"🦋",text:"Lila ordena páginas antiguas y encuentra una canción escrita en los bordes del mapa."},
      boss:{id:"polen",name:"El Jardín de los Susurros",icon:"🌺",intro:"Las flores despiertan a tu alrededor. Una voz suave pide que reveles los caminos ocultos.",reward:"climb",
        phases:[
          {clue:"Un arco de runas apagadas bloquea el sendero. Una luz tenue espera ser encendida.",answer:"light",hint:"Usa la luz de luciérnaga."},
          {clue:"Una ráfaga atraviesa el puente antes de que los pétalos toquen el suelo.",answer:"dash",hint:"Cruza con una ráfaga rápida."},
          {clue:"Una flor flota por encima del jardín y deja una corriente debajo.",answer:"glide",hint:"Aprovecha el aire para avanzar."}
        ]},
      allyX:360,pageX:900,bossX:1360,required:3,orbs:[{x:240,y:360},{x:730,y:380},{x:1120,y:345}],
      platforms:[{x:200,y:345,w:130},{x:440,y:300,w:150},{x:700,y:360,w:140},{x:960,y:310,w:145},{x:1180,y:350,w:120}],
      particles:"petals",mechanic:"darkBridge",bridgeX:690
    },
    {
      id:"torre",name:"Torre del Viento",emoji:"🌬️",weather:"✦ Corrientes danzantes",sky:["#20294c","#53627c","#a6a4bc"],far:"#59627b",near:"#414d6d",ground:"#343f5b",accent:"#b8d7f0",
      intro:"La torre está abierta al cielo. Sus paredes se convierten en caminos cuando el viento cambia de dirección.",
      memory:"Desde lo alto se ve que la niebla rodea el palacio, pero deja una pequeña puerta abierta. Las corrientes han guiado a todos los viajeros hasta aquí.",
      ally:{id:"taro",name:"Taro, el afinador",icon:"🕊️",text:"Taro distingue las notas de cada corriente. Te enseña a subir por los muros cubiertos de marcas."},
      boss:{id:"torbellino",name:"El Torbellino Dormido",icon:"🌪️",intro:"La torre cambia de orientación y las paredes se convierten en senderos. El guardián espera una respuesta serena.",reward:"windStep",
        phases:[
          {clue:"Una pared cubierta de marcas ofrece pequeñas presas para subir.",answer:"climb",hint:"Usa la escalada serena."},
          {clue:"Una señal escondida aparece dentro de una corriente oscura.",answer:"light",hint:"Revela lo que permanece oculto."},
          {clue:"Un arco muy alto pide encadenar dos impulsos verticales.",answer:"doubleJump",hint:"Combina dos saltos."}
        ]},
      allyX:360,pageX:920,bossX:1360,required:3,orbs:[{x:240,y:385},{x:730,y:330},{x:1110,y:365}],
      platforms:[{x:180,y:390,w:140},{x:450,y:320,w:130},{x:700,y:265,w:145},{x:960,y:330,w:145},{x:1170,y:275,w:130}],
      particles:"wind",mechanic:"vine",vineX:730
    },
    {
      id:"palacio",name:"Palacio del Alba",emoji:"🏰",weather:"✦ Primera luz",sky:["#3a315e","#75658a","#c5a5a9"],far:"#8a7790",near:"#665b7e",ground:"#514967",accent:"#f2d2b4",
      intro:"En el salón del alba, un gran espejo guarda la última parte de la canción. La guardiana parece llevar siglos esperando.",
      memory:"La guardiana no apagó la luz para borrar el valle. La guardó para que sus habitantes no olvidaran a quienes se marcharon. Al reunir las campanas, los recuerdos pueden volver a casa.",
      ally:{id:"alba",name:"La guardiana del alba",icon:"🦌",text:"La guardiana te confía el último recuerdo del valle. Ahora sabes por qué las campanas dejaron de sonar."},
      boss:{id:"aurora",name:"La Última Aurora",icon:"🌅",intro:"El espejo se ilumina y muestra todos los caminos recorridos. No queda nada que temer: solo una canción que debes recordar.",reward:null,
        phases:[
          {clue:"Una corriente circular forma un puente de aire en el salón.",answer:"windStep",hint:"Confía en el paso del viento."},
          {clue:"Una última runa aparece sobre el espejo.",answer:"light",hint:"Ilumina el símbolo."},
          {clue:"Una melodía reúne todas las campanas del valle.",answer:"listen",hint:"Escucha el conjunto, no una sola nota."}
        ]},
      allyX:380,pageX:900,bossX:1360,required:4,orbs:[{x:230,y:365},{x:560,y:320},{x:890,y:355},{x:1120,y:310}],
      platforms:[{x:180,y:360,w:130},{x:420,y:315,w:140},{x:690,y:355,w:150},{x:960,y:300,w:145},{x:1190,y:345,w:120}],
      particles:"dawn",mechanic:"windGate",gateX:760
    }
  ]);

  const KEY_ACTIONS = {
    ArrowLeft:"left", KeyA:"left", ArrowRight:"right", KeyD:"right",
    Space:"jump", ArrowUp:"jump", KeyW:"up", ShiftLeft:"dash", ShiftRight:"dash",
    KeyE:"interact", Enter:"interact", KeyQ:"light", KeyH:"hint"
  };

  function defaultState() {
    return {
      version:1, started:false, currentArea:"bosque", visitedAreas:[],
      explored:{}, bossesDefeated:[], alliesMet:[], collected:[],
      shards:0, hearts:MAX_HEARTS, playerX:76, updatedAt:Date.now()
    };
  }

  function areaIndex(id) { return AREAS.findIndex(area => area.id === id); }
  function hasBoss(id) { return state.bossesDefeated.includes(id); }
  function unlockedCount() { return Math.min(AREAS.length, state.bossesDefeated.length + 1); }
  function areaUnlocked(id) { const index = areaIndex(id); return index >= 0 && index < unlockedCount(); }
  function skillUnlocked(id) {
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
    candidate.currentArea = areaUnlockedWithCount(raw.currentArea, count) ? raw.currentArea : AREAS[Math.min(count - 1, AREAS.length - 1)].id;
    if (!candidate.started) candidate.currentArea = "bosque";
    if (!candidate.visitedAreas.includes("bosque")) candidate.visitedAreas.push("bosque");
    candidate.alliesMet = [...new Set((Array.isArray(raw.alliesMet) ? raw.alliesMet : []).filter(id => AREAS.some(area => area.ally.id === id)))];
    candidate.collected = [...new Set((Array.isArray(raw.collected) ? raw.collected : []).filter(value => typeof value === "string" && value.length <= 80))];
    candidate.shards = Math.max(0, Math.min(9999, Math.floor(Number(raw.shards) || 0)));
    candidate.hearts = Math.max(1, Math.min(MAX_HEARTS, Math.floor(Number(raw.hearts) || MAX_HEARTS)));
    candidate.playerX = Math.max(50, Math.min(WORLD_WIDTH - 100, Number(raw.playerX) || 76));
    candidate.updatedAt = Number(raw.updatedAt) || Date.now();
    candidate.started = Boolean(raw.started);
    candidate.version = 1;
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
  let cameraX = 0;
  let messageTimer = 0;
  let flashTimer = 0;
  let lightActive = false;
  let pageReadForArea = new Set();
  let inputKeys = new Set();
  let touchInputs = new Set();

  const player = { x:76,y:GROUND-44,w:40,h:44,vx:0,vy:0,grounded:true,jumps:0,facing:1,dashTimer:0,dashCooldown:0,climbing:false,anim:0,checkpoint:76 };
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
      started:state.started,
      currentArea:state.currentArea,
      visitedAreas:state.visitedAreas,
      explored:state.explored,
      bossesDefeated:state.bossesDefeated,
      alliesMet:state.alliesMet,
      collected:state.collected,
      shards:state.shards,
      hearts:state.hearts
    };
  }

  function storeLocal() {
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
    merged.shards=Math.max(merged.shards,localState.shards);
    merged.hearts=Math.max(merged.hearts,localState.hearts);
    merged.alliesMet=[...new Set([...merged.alliesMet,...localState.alliesMet])];
    merged.collected=[...new Set([...merged.collected,...localState.collected])];
    merged.started=merged.started||localState.started;
    merged.currentArea=areaUnlockedWithCount(localState.currentArea,count+1)?localState.currentArea:merged.currentArea;
    merged.playerX=localState.currentArea===merged.currentArea?localState.playerX:76;
    return normalizeState(merged);
  }

  async function loadSave() {
    let local=null;
    try {
      const parsed=JSON.parse(localStorage.getItem(SAVE_KEY)||"null");
      if (parsed) local=normalizeState(parsed);
    } catch {}
    state=local||defaultState();
    try {
      const response=await fetch("/api/adventure/me",{credentials:"same-origin",cache:"no-store"});
      const data=await response.json();
      if (data.authenticated) {
        authenticated=true;
        account=data.user||null;
        csrfToken=data.csrfToken||"";
        syncAvailable=data.storageAvailable!==false&&Boolean(csrfToken);
        $("adventure-user").hidden=false;
        $("login-link").hidden=true;
        $("user-name").textContent=account?.name||"Jugador";
        const avatar=$("user-avatar");
        if (account?.avatarUrl) avatar.innerHTML='<img src="'+String(account.avatarUrl).replace(/"/g,"&quot;")+'" alt="">';
        if (data.save) state=mergeSaves(normalizeState(data.save),local);
        else if (local?.started) setTimeout(()=>saveGame(true),100);
      } else {
        authenticated=false;
        $("login-link").hidden=false;
        $("adventure-user").hidden=true;
      }
    } catch {
      authenticated=false;
      $("login-link").hidden=false;
      $("adventure-user").hidden=true;
    }
    state=normalizeState(state);
    if (state.started) {
      $("start-card").hidden=true;
      enterArea(state.currentArea,{silent:true});
      player.x=state.playerX||76;
    }
    refreshPanels();
    renderHud();
    storeLocal();
    setSaveStatus(authenticated?(syncAvailable?"Partida sincronizada con Discord":"Discord conectado · guardado local"):"Guardado en este dispositivo",authenticated&&syncAvailable?"saved":authenticated?"error":"");
  }

  async function saveGame(force=false) {
    storeLocal();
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

  function currentArea() { return AREAS.find(area=>area.id===state.currentArea)||AREAS[0]; }
  function addMessage(text) {
    const notice=$("game-notice");
    notice.textContent=text;
    notice.hidden=false;
    messageTimer=2.7;
  }

  function enterArea(id,{silent=false}={}) {
    const area=AREAS.find(item=>item.id===id);
    if (!area || !areaUnlocked(id)) return false;
    state.currentArea=id;
    if (!state.visitedAreas.includes(id)) {
      state.visitedAreas.push(id);
      state.explored[id]=Math.max(0,Number(state.explored[id])||0);
      if (!silent) showStory("📜",area.name,"Has encontrado una página del antiguo atlas.\n\n"+area.memory);
    }
    player.x=78;
    player.y=GROUND-player.h;
    player.vx=0;player.vy=0;player.grounded=true;player.jumps=0;
    player.checkpoint=76;
    cameraX=0;
    lightActive=false;
    $("world-location").textContent=area.emoji+" "+area.name;
    $("world-weather").textContent=area.weather;
    renderHud();
    refreshPanels();
    drawWorld(0);
    saveGame(true);
    return true;
  }

  function showStory(icon,title,text) {
    modal="story";
    $("story-icon").textContent=icon;
    $("story-title").textContent=title;
    $("story-text").textContent=text;
    $("dialogue-overlay").hidden=false;
  }
  function closeStory() {
    $("dialogue-overlay").hidden=true;
    modal=null;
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

  function refreshPanels() {
    renderMap();
    renderSkills();
    renderJournal();
    $("next-objective").textContent=objectiveText();
  }

  function renderMap() {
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

  function renderHud() {
    const area=currentArea();
    $("hud-region").textContent=area.name;
    $("hud-hearts").textContent="♥ ".repeat(state.hearts).trim()+(state.hearts<MAX_HEARTS?" ♡".repeat(MAX_HEARTS-state.hearts):"");
    $("hud-shards").textContent="◇ "+state.shards;
    $("hud-bosses").textContent=state.bossesDefeated.length+" / "+AREAS.length;
    $("hud-progress-fill").style.width=(state.bossesDefeated.length/AREAS.length*100)+"%";
  }

  function setTab(name) {
    activeTab=name;
    document.querySelectorAll(".adventure-tab").forEach(button=>{
      const active=button.dataset.tab===name;
      button.classList.toggle("is-active",active);
      button.setAttribute("aria-selected",String(active));
    });
    document.querySelectorAll(".adventure-panel").forEach(panel=>{
      panel.hidden=panel.id!=="panel-"+name;
    });
  }

  function pressKey(code) {
    if (modal) return;
    inputKeys.add(code);
  }
  function releaseKey(code) { inputKeys.delete(code); }

  function nearestTarget() {
    const area=currentArea();
    const candidates=[
      {type:"ally",x:area.allyX,distance:Math.abs(player.x-area.allyX)},
      {type:"page",x:area.pageX,distance:Math.abs(player.x-area.pageX)},
      {type:"boss",x:area.bossX,distance:Math.abs(player.x-area.bossX)}
    ];
    return candidates.sort((a,b)=>a.distance-b.distance)[0];
  }

  function interact() {
    if (modal) return;
    const area=currentArea();
    const target=nearestTarget();
    if (!target || target.distance>84) { addMessage("No hay nada cerca para interactuar."); return; }
    if (target.type==="ally") {
      if (!state.alliesMet.includes(area.ally.id)) {
        state.alliesMet.push(area.ally.id);
        saveGame(true);
        refreshPanels();
        showStory(area.ally.icon,area.ally.name,area.ally.text);
      } else {
        showStory(area.ally.icon,area.ally.name,"Te saluda con una sonrisa. "+area.ally.text);
      }
      return;
    }
    if (target.type==="page") {
      showStory("📜 "+area.emoji,area.name,area.memory);
      return;
    }
    if (target.type==="boss") {
      const found=state.explored[area.id]||0;
      if (hasBoss(area.boss.id)) {
        addMessage("Este guardián ya te enseñó su secreto. Explora otra región.");
        return;
      }
      if (found<area.required) {
        addMessage("El guardián espera. Encuentra "+(area.required-found)+" fragmento(s) de eco más.");
        return;
      }
      openBoss();
    }
  }

  function openBoss() {
    const area=currentArea();
    currentBoss=area.boss;
    bossPhase=0;bossMistakes=0;bossHintVisible=false;
    modal="boss";
    $("boss-icon").textContent=currentBoss.icon;
    $("boss-name").textContent=currentBoss.name;
    $("boss-story").textContent=currentBoss.intro;
    $("boss-overlay").hidden=false;
    renderBossPhase();
  }

  function renderBossPhase() {
    const phase=currentBoss.phases[bossPhase];
    if (!phase) return;
    $("boss-phase").textContent="SEÑAL "+(bossPhase+1)+" / "+currentBoss.phases.length;
    $("boss-clue").textContent=phase.clue;
    $("boss-feedback").textContent=bossHintVisible?("💡 "+phase.hint):"Elige la habilidad que mejor encaja con la señal.";
    const choices=$("boss-choices");
    choices.innerHTML="";
    const available=abilities();
    const decoys=available.filter(id=>id!==phase.answer);
    const pick=[phase.answer,...decoys.slice(0,2)].sort((a,b)=>((a.charCodeAt(0)+bossPhase*7)%7)-((b.charCodeAt(0)+bossPhase*7)%7));
    pick.forEach(id=>{
      const skill=SKILLS[id];
      if (!skill) return;
      const button=document.createElement("button");
      button.type="button";button.className="boss-choice";
      button.innerHTML="<span></span><strong></strong>";
      button.querySelector("span").textContent=skill.icon;
      button.querySelector("strong").textContent=skill.name;
      button.addEventListener("click",()=>chooseBossSkill(id));
      choices.append(button);
    });
  }

  function chooseBossSkill(id) {
    const phase=currentBoss?.phases?.[bossPhase];
    if (!phase || modal!=="boss") return;
    if (id===phase.answer) {
      bossPhase++;
      bossHintVisible=false;
      if (bossPhase>=currentBoss.phases.length) {
        completeBoss();
      } else {
        $("boss-feedback").textContent="✧ La señal encaja. Una nueva parte de la melodía aparece.";
        renderBossPhase();
      }
      return;
    }
    bossMistakes++;
    state.hearts=Math.max(0,state.hearts-1);
    renderHud();
    if (state.hearts<=0 || bossMistakes>=3) {
      state.hearts=MAX_HEARTS-1;
      $("boss-choices").querySelectorAll("button").forEach(button=>button.disabled=true);
      saveGame(true);
      $("boss-feedback").textContent="El patrón se dispersó. Descansas junto al sendero y puedes volver a intentarlo.";
      setTimeout(()=>{
        $("boss-overlay").hidden=true;modal=null;currentBoss=null;
        addMessage("Has recuperado el aliento. Tus descubrimientos siguen a salvo.");
        saveGame(true);
      },1050);
    } else {
      $("boss-feedback").textContent="Esa señal no coincide. "+(3-bossMistakes)+" oportunidades más. Puedes pedir una pista.";
      renderHud();
      saveGame(true);
    }
  }

  function completeBoss() {
    const area=currentArea();
    if (!state.bossesDefeated.includes(area.boss.id)) state.bossesDefeated.push(area.boss.id);
    state.hearts=Math.min(MAX_HEARTS,state.hearts+1);
    const nextSkill=area.boss.reward;
    const nextIndex=unlockedCount()-1;
    const nextArea=AREAS[nextIndex];
    $("boss-overlay").hidden=true;modal=null;currentBoss=null;
    renderHud();refreshPanels();saveGame(true);
    if (nextSkill) {
      showStory(SKILLS[nextSkill].icon,"¡Habilidad descubierta!", "Has aprendido "+SKILLS[nextSkill].name+".\n\n"+SKILLS[nextSkill].description+"\n\nUna nueva región aparece en el mapa.");
    } else {
      showStory("🌅","El valle recuerda","Las siete campanas vuelven a sonar. Cada región recupera sus colores y los recuerdos regresan a casa.\n\nHas completado la historia principal. El valle sigue abierto para que descubras los rincones que te falten.");
    }
    if (nextArea && nextArea.id!==area.id) {
      const once=()=>{
        $("story-continue").removeEventListener("click",once);
        closeStory();
        enterArea(nextArea.id);
      };
      $("story-continue").addEventListener("click",once);
    } else {
      $("story-continue").onclick=closeStory;
    }
  }

  function collectOrb(index) {
    const area=currentArea();
    const id=area.id+"-echo-"+index;
    if (state.collected.includes(id)) return;
    state.collected.push(id);
    state.explored[area.id]=Math.min(area.required+2,(state.explored[area.id]||0)+1);
    state.shards=Math.min(9999,state.shards+1);
    renderHud();refreshPanels();saveGame(true);
    addMessage("Fragmento de eco recogido. "+state.explored[area.id]+"/"+area.required+" para revelar al guardián.");
  }

  function update(dt) {
    if (modal || !state.started) return;
    const area=currentArea();
    const left=inputKeys.has("ArrowLeft")||inputKeys.has("KeyA")||touchInputs.has("ArrowLeft");
    const right=inputKeys.has("ArrowRight")||inputKeys.has("KeyD")||touchInputs.has("ArrowRight");
    const jump=inputKeys.has("Space")||inputKeys.has("ArrowUp")||touchInputs.has("Space");
    const up=inputKeys.has("KeyW");
    const move=(right?1:0)-(left?1:0);
    const previousX=player.x;
    const previousY=player.y;
    player.anim+=dt*9;
    if (move) {
      player.facing=move;
      if (player.dashTimer<=0) player.vx=move*228;
    } else if (player.dashTimer<=0) player.vx*=Math.pow(.002,dt);
    if (player.dashTimer>0) {
      player.dashTimer-=dt;
      player.vx=player.facing*810;
    }
    player.dashCooldown=Math.max(0,player.dashCooldown-dt);
    if (inputKeys.has("dash-pressed")) {
      inputKeys.delete("dash-pressed");
      if (skillUnlocked("dash")&&player.dashCooldown<=0) {
        player.dashTimer=.19;player.dashCooldown=.8;
      }
    }
    if (inputKeys.has("jump-pressed")) {
      inputKeys.delete("jump-pressed");
      if (player.grounded) {
        player.vy=-710;player.grounded=false;player.jumps=1;
      } else if (skillUnlocked("doubleJump")&&player.jumps<2) {
        player.vy=-630;player.jumps=2;
        flashTimer=.22;
      }
    }

    if (area.mechanic==="darkBridge"&&area.bridgeX&&player.x>area.bridgeX+70&&player.x<area.bridgeX+150&&!lightActive) {
      player.x=area.bridgeX+62;player.vx=0;
      if (!inputKeys.has("bridge-notice")) { addMessage("El puente está oculto. Pulsa Q para encender tu luz.");inputKeys.add("bridge-notice"); }
    } else if (area.mechanic==="dashWall"&&area.wallX&&player.x>area.wallX&&player.x<area.wallX+30&&player.dashTimer<=0) {
      player.x=area.wallX-10;player.vx=0;
      addMessage("La pared está agrietada. Usa Shift para atravesarla.");
    } else if (area.mechanic==="windGate"&&area.gateX&&player.x>area.gateX&&player.x<area.gateX+35&&!inputKeys.has("wind-gate-open")) {
      player.x=area.gateX-12;player.vx=0;
      addMessage("La corriente está cerrada. Pulsa E cerca de la puerta para usar Paso del viento.");
    }

    if (area.mechanic==="vine"&&Math.abs(player.x-area.vineX)<35&&up&&skillUnlocked("climb")) {
      player.vy=0;player.y-=185*dt;player.grounded=false;player.climbing=true;
    } else {
      player.climbing=false;
      if (jump&&skillUnlocked("glide")&&player.vy>0) player.vy=Math.min(player.vy,135);
      player.vy=Math.min(780,player.vy+1620*dt);
      player.y+=player.vy*dt;
    }
    player.x+=player.vx*dt;
    player.x=Math.max(8,Math.min(WORLD_WIDTH-player.w-8,player.x));

    if (area.mechanic==="glideGap"&&player.x>590&&player.x<850&&player.y>GROUND-15&&player.vy>0) {
      if (player.y>HEIGHT+20) respawn("Una corriente te devuelve a la última plataforma.");
    }

    if (area.mechanic==="darkBridge"&&player.x>area.bridgeX+70&&player.x<area.bridgeX+150&&lightActive) {
      player.y=Math.min(player.y,GROUND-player.h);
    }

    player.grounded=false;
    if (!(area.mechanic==="glideGap"&&player.x>590&&player.x<850)) {
      if (player.y+player.h>=GROUND) {
        player.y=GROUND-player.h;player.vy=0;player.grounded=true;player.jumps=0;player.checkpoint=player.x;
      }
    }
    const platforms=area.platforms||[];
    for (const platform of platforms) {
      const overlap=player.x+player.w>platform.x&&player.x<platform.x+platform.w;
      if (overlap&&player.vy>=0&&previousY+player.h<=platform.y+8&&player.y+player.h>=platform.y) {
        player.y=platform.y-player.h;player.vy=0;player.grounded=true;player.jumps=0;player.checkpoint=player.x;
      }
    }
    if (player.y>HEIGHT+45) respawn("Has caído entre las plataformas. Vuelves al último punto seguro.");
    for (let index=0;index<area.orbs.length;index++) {
      const orb=area.orbs[index];
      if (!state.collected.includes(area.id+"-echo-"+index) && Math.hypot((player.x+player.w/2)-orb.x,(player.y+player.h/2)-orb.y)<38) collectOrb(index);
    }
    if (Math.abs(player.x-previousX)>1.4) player.anim+=dt*7;

    const target=nearestTarget();
    if (target&&target.distance<82) {
      $("world-location").textContent=currentArea().emoji+" "+currentArea().name+" · Pulsa E";
    } else {
      $("world-location").textContent=currentArea().emoji+" "+currentArea().name;
    }
    const cameraTarget=Math.max(0,Math.min(WORLD_WIDTH-WIDTH,player.x-WIDTH*.40));
    cameraX+=(cameraTarget-cameraX)*Math.min(1,dt*7);
    if (flashTimer>0) flashTimer-=dt;
    if (messageTimer>0) {
      messageTimer-=dt;
      if (messageTimer<=0) $("game-notice").hidden=true;
    }
  }

  function respawn(message) {
    player.x=Math.max(60,player.checkpoint-100);
    player.y=GROUND-player.h;
    player.vx=0;player.vy=0;player.grounded=true;player.jumps=0;
    addMessage(message);
  }

  function drawWorld(time) {
    const area=currentArea();
    ctx.clearRect(0,0,WIDTH,HEIGHT);
    const gradient=ctx.createLinearGradient(0,0,0,HEIGHT);
    gradient.addColorStop(0,area.sky[0]);gradient.addColorStop(.58,area.sky[1]);gradient.addColorStop(1,area.sky[2]);
    ctx.fillStyle=gradient;ctx.fillRect(0,0,WIDTH,HEIGHT);
    ctx.save();ctx.translate(-cameraX,0);

    // Lejanas luces y parallax.
    for (let i=0;i<ambient.length;i++) {
      const particle=ambient[i];
      const x=(particle.x-cameraX*.18+WORLD_WIDTH*2)%WORLD_WIDTH;
      const y=particle.y+Math.sin(time*.001*particle.speed+particle.phase)*8;
      ctx.globalAlpha=.2+.32*(.5+.5*Math.sin(time*.0015+particle.phase));
      ctx.fillStyle=area.accent;ctx.beginPath();ctx.arc(x,y,particle.size,0,Math.PI*2);ctx.fill();
    }
    ctx.globalAlpha=1;
    drawHills(area,time);
    drawGround(area);

    for (const platform of area.platforms) drawPlatform(platform,area);
    drawDecor(area,time);
    drawAtmosphere(area,time);
    drawGate(area,time);
    drawOrbs(area,time);
    drawMemory(area,time);
    drawAlly(area,time);
    drawGuardian(area,time);
    drawCat(player,time);

    // hint for interact target.
    const target=nearestTarget();
    if (target&&target.distance<82) drawPrompt(target);
    ctx.restore();
    if (flashTimer>0) {
      ctx.globalAlpha=flashTimer/.22*.25;ctx.fillStyle="#e5d8ff";ctx.fillRect(0,0,WIDTH,HEIGHT);ctx.globalAlpha=1;
    }
    drawCornerInfo(area);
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
  function drawGround(area) {
    ctx.fillStyle=area.ground;
    if (area.mechanic==="glideGap") {
      ctx.fillRect(0,GROUND,WORLD_WIDTH,HEIGHT-GROUND);
      ctx.clearRect(590,GROUND,270,HEIGHT-GROUND);
      ctx.fillStyle="#8edfe0";ctx.globalAlpha=.4;ctx.fillRect(590,GROUND+17,270,6);ctx.globalAlpha=1;
      for(let i=0;i<13;i++){const x=600+i*20;ctx.globalAlpha=.25;ctx.fillStyle="#d6faff";ctx.fillRect(x,GROUND+25+(i%3)*12,3,5);}
      ctx.globalAlpha=1;
      ctx.fillStyle=area.ground;
      ctx.fillRect(0,GROUND,590,HEIGHT-GROUND);ctx.fillRect(860,GROUND,WORLD_WIDTH-860,HEIGHT-GROUND);
    } else {
      ctx.fillRect(0,GROUND,WORLD_WIDTH,HEIGHT-GROUND);
    }
    ctx.fillStyle=area.accent;ctx.globalAlpha=.32;ctx.fillRect(0,GROUND,WORLD_WIDTH,3);ctx.globalAlpha=1;
    for(let x=30;x<WORLD_WIDTH;x+=76) {
      const y=GROUND+20+(Math.sin(x*.04)*8);
      ctx.fillStyle=area.accent;ctx.globalAlpha=.12;
      ctx.fillRect(x,y,23,2);
    }
    ctx.globalAlpha=1;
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
          ctx.translate(x,y);ctx.rotate(time*.0007+index);ctx.beginPath();ctx.moveTo(0,-8);ctx.lineTo(3,0);ctx.lineTo(0,8);ctx.lineTo(-3,0);ctx.closePath();ctx.fill();ctx.setTransform(1,0,0,1,-cameraX,0);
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

  function drawGate(area,time) {
    let x=null,label="",active=false;
    if(area.mechanic==="dashWall"){x=area.wallX;label="IMPULSO";active=skillUnlocked("dash");}
    if(area.mechanic==="darkBridge"){x=area.bridgeX;label="LUZ";active=lightActive;}
    if(area.mechanic==="vine"){x=area.vineX;label="ESCALAR";active=skillUnlocked("climb");}
    if(area.mechanic==="windGate"){x=area.gateX;label="VIENTO";active=skillUnlocked("windStep");}
    if(x===null)return;
    const pulse=.6+.4*Math.sin(time*.004);
    ctx.save();ctx.globalAlpha=active?.5:.86;
    ctx.strokeStyle=area.accent;ctx.lineWidth=5;roundRect(ctx,x-18,GROUND-128,42,128,17,false);
    ctx.globalAlpha=.12+.12*pulse;ctx.fillStyle=area.accent;ctx.fillRect(x-14,GROUND-124,34,122);
    ctx.globalAlpha=.8;ctx.fillStyle="#f5efff";ctx.font="bold 11px system-ui";ctx.textAlign="center";ctx.fillText(label,x+3,GROUND-142);
    ctx.restore();
  }
  function drawOrbs(area,time) {
    const count=area.orbs.length;
    for(let i=0;i<count;i++) {
      const id=area.id+"-echo-"+i;
      if(state.collected.includes(id))continue;
      const orb=area.orbs[i],pulse=1+Math.sin(time*.004+i*2)*.13;
      ctx.save();ctx.translate(orb.x,orb.y+Math.sin(time*.002+i)*5);ctx.scale(pulse,pulse);
      ctx.globalAlpha=.2;ctx.fillStyle=area.accent;ctx.beginPath();ctx.arc(0,0,25,0,Math.PI*2);ctx.fill();
      ctx.globalAlpha=1;ctx.strokeStyle=area.accent;ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,11,0,Math.PI*2);ctx.stroke();
      ctx.fillStyle="#fff8e9";ctx.beginPath();ctx.arc(0,0,5,0,Math.PI*2);ctx.fill();
      ctx.restore();
    }
  }
  function drawMemory(area,time) {
    const x=area.pageX;
    ctx.save();ctx.translate(x,GROUND-80+Math.sin(time*.002)*5);
    ctx.globalAlpha=.3;ctx.fillStyle="#fff4d2";ctx.beginPath();ctx.arc(0,0,27,0,Math.PI*2);ctx.fill();
    ctx.rotate(Math.sin(time*.001)*.06);
    ctx.fillStyle="#f3e8cb";roundRect(ctx,-13,-17,26,34,4,true);
    ctx.strokeStyle="#ad8d70";ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(-7,-8);ctx.lineTo(7,-8);ctx.moveTo(-7,0);ctx.lineTo(7,0);ctx.moveTo(-7,8);ctx.lineTo(4,8);ctx.stroke();
    ctx.restore();
  }
  function drawAlly(area,time) {
    const x=area.allyX;
    const met=state.alliesMet.includes(area.ally.id);
    ctx.save();ctx.translate(x,GROUND-30+Math.sin(time*.003)*2);
    ctx.fillStyle="#09122255";ctx.beginPath();ctx.ellipse(0,30,30,7,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=area.id==="bosque"?"#b38b83":area.id==="ruinas"?"#b5a3a0":area.id==="cantera"?"#b4a0cd":"#9ab8bd";
    ctx.beginPath();ctx.ellipse(0,0,20,22,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#f1e9e5";ctx.beginPath();ctx.arc(-7,-7,3,0,Math.PI*2);ctx.arc(7,-7,3,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#4b4056";ctx.beginPath();ctx.arc(-7,-7,1.3,0,Math.PI*2);ctx.arc(7,-7,1.3,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#f6e4eb";ctx.beginPath();ctx.arc(0,2,2.4,0,Math.PI*2);ctx.fill();
    ctx.restore();
    if(!met) drawSmallLabel(x,GROUND-67,"E · "+area.ally.name.split(",")[0],area.accent);
    else drawSmallLabel(x,GROUND-67,"✦ "+area.ally.name.split(",")[0],area.accent);
  }
  function drawGuardian(area,time) {
    const x=area.bossX;
    const defeated=hasBoss(area.boss.id);
    const pulse=.5+.5*Math.sin(time*.002);
    ctx.save();ctx.translate(x,GROUND-55+Math.sin(time*.0018)*4);
    if(defeated) ctx.globalAlpha=.55;
    ctx.fillStyle="#090f20aa";ctx.beginPath();ctx.ellipse(0,57,57,11,0,0,Math.PI*2);ctx.fill();
    ctx.globalAlpha=defeated ? .55 : 1;
    ctx.fillStyle=area.far;roundRect(ctx,-42,-60,84,100,26,true);
    ctx.fillStyle=area.near;roundRect(ctx,-34,-98,68,58,22,true);
    ctx.fillStyle=area.accent;
    if(area.id==="bosque"||area.id==="jardin"){ctx.beginPath();ctx.arc(-25,-100,19,0,Math.PI*2);ctx.arc(0,-114,18,0,Math.PI*2);ctx.arc(25,-100,19,0,Math.PI*2);ctx.fill();}
    if(area.id==="ruinas"){ctx.fillRect(-28,-108,56,8);ctx.beginPath();ctx.arc(0,-116,25,Math.PI,0);ctx.fill();}
    ctx.globalAlpha=.5+.4*pulse;ctx.fillStyle="#fff4d6";
    ctx.beginPath();ctx.arc(-13,-79,4,0,Math.PI*2);ctx.arc(13,-79,4,0,Math.PI*2);ctx.fill();
    ctx.globalAlpha=1;ctx.strokeStyle="#fff5dd";ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,-63,8,.15,Math.PI-.15);ctx.stroke();
    ctx.restore();
    drawSmallLabel(x,GROUND-165,defeated?"✓ "+area.boss.name:"E · "+area.boss.name,area.accent);
  }
  function drawCat(cat,time) {
    const bob=cat.grounded?Math.sin(time*.012)*2:0;
    const run=Math.sin(cat.anim*1.6)*4;
    ctx.save();ctx.translate(cat.x+cat.w/2,cat.y+cat.h/2+bob);ctx.scale(cat.facing,1);
    if(lightActive){const glow=ctx.createRadialGradient(0,0,10,0,0,66);glow.addColorStop(0,"#ffe9a044");glow.addColorStop(1,"#ffe9a000");ctx.fillStyle=glow;ctx.beginPath();ctx.arc(0,0,66,0,Math.PI*2);ctx.fill();}
    if(cat.dashTimer>0){ctx.globalAlpha=.28;ctx.fillStyle="#c1b4ff";ctx.beginPath();ctx.ellipse(-30,7,24,7,0,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;}
    ctx.fillStyle="#080e1e66";ctx.beginPath();ctx.ellipse(0,cat.h/2+7,25,6,0,0,Math.PI*2);ctx.fill();
    // Tail and body.
    ctx.strokeStyle="#a78bea";ctx.lineWidth=9;ctx.lineCap="round";ctx.beginPath();ctx.moveTo(-12,7);ctx.quadraticCurveTo(-32,-2,-27,-18+Math.sin(time*.005)*4);ctx.stroke();
    ctx.fillStyle="#9177d8";ctx.beginPath();ctx.ellipse(0,10,18,18,0,0,Math.PI*2);ctx.fill();
    // A little tunic keeps Bixie dressed in her familiar violet style.
    ctx.fillStyle="#7760bc";ctx.beginPath();ctx.moveTo(-15,2);ctx.quadraticCurveTo(0,-5,15,2);ctx.lineTo(19,25);ctx.quadraticCurveTo(0,34,-19,25);ctx.closePath();ctx.fill();
    ctx.strokeStyle="#c7b3ff";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-15,24);ctx.quadraticCurveTo(0,30,15,24);ctx.stroke();
    ctx.fillStyle="#b59af4";ctx.beginPath();ctx.ellipse(0,15,10,10,0,0,Math.PI*2);ctx.fill();
    // Ears and head.
    ctx.fillStyle="#9a80e7";ctx.beginPath();ctx.moveTo(-18,-17);ctx.lineTo(-17,-38);ctx.lineTo(-2,-26);ctx.closePath();ctx.fill();
    ctx.beginPath();ctx.moveTo(18,-17);ctx.lineTo(17,-38);ctx.lineTo(2,-26);ctx.closePath();ctx.fill();
    ctx.fillStyle="#c6a7f8";ctx.beginPath();ctx.arc(0,-15,23,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#edc5f4";ctx.beginPath();ctx.moveTo(-14,-25);ctx.lineTo(-16,-33);ctx.lineTo(-7,-27);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(14,-25);ctx.lineTo(16,-33);ctx.lineTo(7,-27);ctx.closePath();ctx.fill();
    // Eyes, muzzle and nose.
    ctx.fillStyle="#29244c";ctx.beginPath();ctx.ellipse(-8,-17,3.3,5,0,0,Math.PI*2);ctx.ellipse(8,-17,3.3,5,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(-9,-19,1.1,0,Math.PI*2);ctx.arc(7,-19,1.1,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#f2d7ee";ctx.beginPath();ctx.ellipse(0,-7,8,5,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#8c5a9d";ctx.beginPath();ctx.arc(0,-9,2,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle="#784b91";ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(0,-4);ctx.stroke();
    // Little bell.
    ctx.fillStyle="#f4d58c";ctx.beginPath();ctx.arc(0,10,4.5,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#fff3c2";ctx.beginPath();ctx.arc(-1,8,1.5,0,Math.PI*2);ctx.fill();
    // Feet.
    ctx.fillStyle="#8167c7";ctx.beginPath();ctx.ellipse(-10,28+run*.2,8,5,0,0,Math.PI*2);ctx.ellipse(10,28-run*.2,8,5,0,0,Math.PI*2);ctx.fill();
    ctx.restore();
  }
  function drawPrompt(target) {
    const labels={ally:"E · Hablar",page:"E · Leer recuerdo",boss:"E · Desafío"};
    drawSmallLabel(target.x,GROUND-215,labels[target.type],"#f4e8ff");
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

  function interactWithGate() {
    const area=currentArea();
    if (area.mechanic==="windGate"&&Math.abs(player.x-area.gateX)<90&&skillUnlocked("windStep")) {
      inputKeys.add("wind-gate-open");
      addMessage("El Paso del viento abre el arco. ¡El camino está libre!");
      return;
    }
    interact();
  }

  function onKeyDown(event) {
    const code=event.code;
    if (["ArrowLeft","ArrowRight","ArrowUp","Space"].includes(code)) event.preventDefault();
    if (code==="Escape") {
      if (modal==="boss") { $("boss-overlay").hidden=true;modal=null;currentBoss=null; }
      else if (modal==="story") closeStory();
      return;
    }
    if (code==="KeyE"||code==="Enter") {
      if (!inputKeys.has("KeyE")&&!inputKeys.has("Enter")) {
        if (!modal) interactWithGate();
      }
      inputKeys.add(code);return;
    }
    if (code==="KeyQ"&&!event.repeat) { activateLight();return; }
    if ((code==="ShiftLeft"||code==="ShiftRight")&&!event.repeat) {inputKeys.add("dash-pressed");return;}
    if ((code==="Space"||code==="ArrowUp")&&!event.repeat) {inputKeys.add("jump-pressed");}
    inputKeys.add(code);
  }

  function resizeCanvas() {
    const ratio=WIDTH/HEIGHT;
    const rect=canvas.getBoundingClientRect();
    if (rect.width<1) return;
    const dpr=Math.min(2,window.devicePixelRatio||1);
    const targetWidth=Math.round(rect.width*dpr);
    const targetHeight=Math.round(rect.width/ratio*dpr);
    if (canvas.width!==targetWidth||canvas.height!==targetHeight) {
      canvas.width=targetWidth;canvas.height=targetHeight;
      ctx.setTransform(dpr,0,0,dpr,0,0);
      // Logical drawing dimensions remain fixed; CSS scales the intrinsic scene.
      canvas.width=WIDTH;canvas.height=HEIGHT;
    }
  }

  function loop(timestamp) {
    const dt=Math.min(.035,(timestamp-lastFrame)/1000||0);
    lastFrame=timestamp;
    localSaveElapsed+=dt;
    if(localSaveElapsed>=4&&state.started){localSaveElapsed=0;storeLocal();}
    update(dt);
    drawWorld(timestamp);
    requestAnimationFrame(loop);
  }

  function startGame() {
    state.started=true;
    if (!state.visitedAreas.includes("bosque")) state.visitedAreas.push("bosque");
    $("start-card").hidden=true;
    enterArea(state.currentArea||"bosque");
    saveGame(true);
    addMessage("Busca a Muna, recoge fragmentos y encuentra al primer guardián.");
  }

  document.addEventListener("keydown",onKeyDown);
  document.addEventListener("keyup",event=>releaseKey(event.code));
  window.addEventListener("blur",()=>{inputKeys.clear();touchInputs.clear();});
  $("start-game").addEventListener("click",startGame);
  $("story-continue").addEventListener("click",closeStory);
  $("boss-hint").addEventListener("click",()=>{
    if (!currentBoss) return;
    bossHintVisible=true;
    const hint=currentBoss.phases[bossPhase]?.hint||"Escucha la señal con calma.";
    $("boss-feedback").textContent="💡 "+hint;
  });
  $("boss-leave").addEventListener("click",()=>{
    $("boss-overlay").hidden=true;modal=null;currentBoss=null;
  });
  document.querySelectorAll(".adventure-tab").forEach(button=>button.addEventListener("click",()=>setTab(button.dataset.tab)));
  document.querySelectorAll(".touch-button").forEach(button=>{
    const code=button.dataset.key;
    const start=event=>{event.preventDefault();touchInputs.add(code);if(code==="Space")inputKeys.add("jump-pressed");if(code==="KeyE"&&!modal)interactWithGate();};
    const end=event=>{event.preventDefault();touchInputs.delete(code);};
    button.addEventListener("pointerdown",start);
    button.addEventListener("pointerup",end);
    button.addEventListener("pointercancel",end);
    button.addEventListener("pointerleave",end);
  });

  // Prevent browser zoom and page scrolling only while the user is playing on the canvas.
  canvas.addEventListener("pointerdown",()=>canvas.focus?.());
  window.addEventListener("beforeunload",storeLocal);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)saveGame(true);});

  loadSave().then(()=>{
    resizeCanvas();
    requestAnimationFrame(loop);
  }).catch(error=>{
    console.warn("[BIXIE][ADVENTURE] No se pudo inicializar la partida:",error);
    setSaveStatus("Guardado local disponible","error");
    $("login-link").hidden=false;
    resizeCanvas();
    requestAnimationFrame(loop);
  });
  window.addEventListener("resize",resizeCanvas);
})();