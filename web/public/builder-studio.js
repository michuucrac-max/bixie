import { findAvailableBlockLayout } from "/builder-layout.js?v=0.55.0";

(() => {
"use strict";
const $ = id => document.getElementById(id);
const uuid = () => crypto.randomUUID();
const state = {
  csrf:"", user:null, guilds:[], guildId:"", guildName:"", projects:[], projectId:"",
  home:null, pages:[], activePageId:"home", selectedBlock:-1, canvasTarget:null,
  theme:{backgroundType:"gradient",backgroundColor:"#11132e",backgroundSecondary:"#2b1947",backgroundImage:"",overlayOpacity:25,textColor:"#f5f4ff",mutedColor:"#c0c3e4",accentColor:"#a99af3",surfaceColor:"#20264b",fontFamily:"Inter, ui-sans-serif, system-ui, sans-serif",contentWidth:"standard",radius:12},
  environment:{public:{},private:{}}, database:{enabled:false,provider:"discord-json",collections:[]},
  dirty:false, previewTimer:0, previewSequence:0, assistantReady:false, assistantStep:0, assistantPurpose:"", assistantGoal:""
};
const pageLabels = {home:"Inicio"};
const labels = {hero:"Portada",heading:"Título",text:"Texto",button:"Botón",image:"Imagen",divider:"Separador",notice:"Aviso",quote:"Cita",faq:"Preguntas",video:"Vídeo",list:"Lista",cards:"Tarjetas",footer:"Pie"};
const heightDefaults = {hero:280,heading:100,text:130,button:72,image:210,divider:44,notice:120,quote:120,faq:260,video:220,list:180,cards:260,footer:90};
const $api = async (url, options={}) => {
  const headers = {...(options.headers||{})};
  if (options.body) headers["Content-Type"]="application/json";
  if (state.csrf) headers["x-csrf-token"]=state.csrf;
  const response = await fetch(url,{...options,headers,credentials:"same-origin",cache:"no-store"});
  const data = await response.json().catch(()=>({}));
  if (!response.ok) { const error = new Error(data.error || "No se pudo completar la operación."); error.status=response.status; throw error; }
  return data;
};
function status(message,error=false) {
  $("editor-status").textContent=message||"";
  $("editor-status").style.color=error?"#f0a1ae":"";
}
function setSaveState(message) { $("save-state").textContent=message; }
function setPublishedUrl(value) {
  const url=String(value||"");
  const link=$("published-url");
  link.textContent=url;
  link.href=url;
  link.dataset.url=url;
  link.hidden=!url;
  const copy=$("copy-published-url");
  if(copy)copy.disabled=!url;
}
function showGate(which) {
  $("login-gate").hidden=which!=="login";
  $("server-gate").hidden=which!=="server";
  $("invite-gate").hidden=which!=="invites";
  $("studio").hidden=which!=="studio";
}
function cleanSlug(value) {
  return String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,48);
}
function createBlock(type,index=0) {
  const blocks = stateBlocks();
  const presets = {
    hero:{x:8,width:84,height:280},heading:{x:10,width:76,height:100},text:{x:10,width:62,height:130},
    button:{x:12,width:28,height:72},image:{x:12,width:46,height:210},divider:{x:8,width:84,height:44},
    notice:{x:10,width:62,height:120},quote:{x:10,width:65,height:120},faq:{x:10,width:70,height:260},
    video:{x:10,width:70,height:220},list:{x:10,width:56,height:180},cards:{x:8,width:84,height:260},footer:{x:8,width:84,height:90}
  };
  const preset = presets[type] || {x:10,width:70,height:heightDefaults[type]||120};
  const layout = findAvailableBlockLayout(blocks,{
    x:preset.x,width:preset.width,height:preset.height,
    selectedIndex:state.selectedBlock
  });
  const id=uuid();
  const defaults = {
    heading:{id,type,title:"Un título nuevo",level:"h2",layout},
    text:{id,type,text:"Escribe aquí tu texto.",layout},
    button:{id,type,label:"Abrir enlace",url:"https://example.com",layout:{...layout,width:28}},
    image:{id,type,src:"",alt:"Descripción de la imagen",caption:"",layout},
    divider:{id,type,layout:{...layout,height:44}},
    notice:{id,type,title:"Un aviso importante",text:"Añade los detalles.",layout},
    quote:{id,type,text:"Una frase para destacar.",author:"",layout},
    faq:{id,type,title:"Preguntas frecuentes",items:[{title:"¿Cómo funciona?",text:"Escribe una respuesta."}],layout:{...layout,height:260}},
    hero:{id,type,eyebrow:"BIENVENIDO",title:"Tu sitio empieza aquí",text:"Presenta tu proyecto.",buttonText:"Conocer más",buttonUrl:"https://example.com",layout:{...layout,height:280}}
  };
  return defaults[type]||defaults.text;
}
function starterBlocks() {
  return [
    {id:uuid(),type:"heading",title:"Tu sitio empieza aquí",level:"h1",layout:{x:8,y:54,width:84,height:120}},
    {id:uuid(),type:"text",text:"Añade aquí una descripción breve de tu proyecto o comunidad.",layout:{x:8,y:190,width:68,height:110}},
    {id:uuid(),type:"button",label:"Conocer más",url:"https://example.com",layout:{x:8,y:330,width:28,height:72}}
  ];
}
function newProject() {
  state.projectId="";
  state.home={id:"home",title:"Inicio",slug:"",categoryId:"general",mode:"blocks",html:"",css:"",js:"",blocks:starterBlocks(),extensions:[]};
  state.pages=[];
  state.activePageId="home";
  state.environment={public:{},private:{}};
  state.database={enabled:false,provider:"discord-json",collections:[]};
  state.theme={...state.theme};
  $("project-title").value="Mi primer sitio";
  $("project-slug").value="mi-primer-sitio";
  $("project-description").value="";
  state.selectedBlock=-1;state.canvasTarget=null;state.dirty=true;
  refreshPages();loadEditor();setSaveState("Sitio nuevo");status("Añade objetos desde la izquierda y colócalos en el lienzo.");
}
function stateBlocks() { return activePage()?.blocks || []; }
function activePage() { return state.activePageId==="home"?state.home:state.pages.find(page=>page.id===state.activePageId); }
function ensureLayouts(page) {
  if (!page || !Array.isArray(page.blocks)) return;
  let nextY=40;
  page.blocks.forEach(block=>{
    const height=heightDefaults[block.type]||120;
    if (!block.layout) block.layout={x:8,y:nextY,width:84,height};
    else block.layout={x:Number(block.layout.x??8),y:Number(block.layout.y??nextY),width:Number(block.layout.width??84),height:Number(block.layout.height??height)};
    nextY=Math.max(nextY,block.layout.y+block.layout.height+20);
  });
}
function projectPayload() {
  const active=activePage();
  if(active) active.blocks=stateBlocks();
  return {
    title:$("project-title").value.trim()||"Mi sitio",
    slug:cleanSlug($("project-slug").value)||"mi-sitio",
    description:$("project-description").value.trim(),
    faviconUrl:"",
    homePageTitle:state.home.title||"Inicio",
    mode:"blocks",html:"",css:state.home.css||"",js:state.home.js||"",
    blocks:state.home.blocks,
    extensions:state.home.extensions||[],
    pages:state.pages.map(page=>({...page,mode:"blocks",blocks:page.blocks,extensions:page.extensions||[]})),
    categories:[{id:"general",name:"General",slug:"general"}],
    theme:state.theme,
    environment:state.environment,
    database:state.database
  };
}
async function initialize() {
  try {
    const me=await $api("/api/auth/me");
    if(!me.authenticated){showGate("login");return;}
    state.user=me.user||null;state.csrf=me.csrfToken||"";
    const result=await $api("/api/page-builder/guilds");
    state.guilds=Array.isArray(result.guilds)?result.guilds:[];
    const select=$("server-select");select.replaceChildren();
    for(const guild of state.guilds){const option=document.createElement("option");option.value=guild.id;option.textContent=guild.name+(guild.installed?"":" · Bixie no instalada");select.append(option);}
    if(!state.guilds.length){const option=document.createElement("option");option.value="";option.textContent="No hay servidores disponibles";select.append(option);}
    updateServerChoice();showGate("server");
    const requested=new URLSearchParams(location.search).get("server");
    const preferred=state.guilds.find(guild=>guild.id===requested&&guild.installed);
    const installed=state.guilds.filter(guild=>guild.installed);
    if(preferred)await openGuild(preferred.id);else if(installed.length===1)await openGuild(installed[0].id);
  } catch(error) { showGate(error.status===401?"login":"server");$("server-status").textContent=error.message; }
}
function updateServerChoice() {
  const selected=state.guilds.find(guild=>guild.id===$("server-select").value);
  $("connect-server").disabled=!selected?.installed;
  $("add-bixie").hidden=!selected||selected.installed||!selected.inviteUrl;
  if(selected?.installed)$("server-hint").textContent="Bixie está instalada. Tus proyectos se guardarán aquí.";
  else if(selected?.inviteUrl){$("add-bixie").href=selected.inviteUrl;$("server-hint").textContent="Agrega Bixie a este servidor y vuelve a seleccionarlo.";}
  else $("server-hint").textContent="Elige un servidor donde puedas agregar Bixie.";
}
function renderInviteGate(access={}) {
  const invited=Math.max(0,Number(access.invitedCount)||0);
  const required=Math.max(5,Number(access.requiredInvites)||5);
  const remaining=Math.max(0,required-invited);
  $("invite-progress").textContent=invited+" de "+required+" invitaciones";
  $("invite-remaining").textContent=remaining?("Faltan "+remaining):"Requisito completado";
  $("invite-progress-fill").style.width=Math.min(100,invited/required*100)+"%";
  $("invite-gate-detail").textContent=access.reason||"Las invitaciones se cuentan una sola vez por persona.";
  const link=$("invite-server-link");
  if(access.inviteUrl){
    link.href=access.inviteUrl;
    link.hidden=false;
    $("invite-server-help").textContent="Crea tu propio enlace dentro del servidor oficial para que Discord registre las entradas a tu nombre.";
  }else{
    link.hidden=true;
    $("invite-server-help").textContent="En el servidor oficial, abre Crear invitación desde un canal y comparte tu enlace personal con cinco personas. Si aún no puedes entrar, pide al equipo el enlace de acceso.";
  }
}
async function refreshInviteGate() {
  if(!state.guildId)return;
  $("invite-status").textContent="Comprobando tus invitaciones…";
  try{
    const result=await $api("/api/page-builder/access?guildId="+encodeURIComponent(state.guildId));
    if(result.access?.unlocked){
      $("invite-status").textContent="¡Requisito completado! Abriendo Studio…";
      showGate("studio");await loadProjects();greetBixie();
      return;
    }
    renderInviteGate(result.access||{});
    $("invite-status").textContent="Todavía faltan invitaciones para desbloquear los editores.";
  }catch(error){$("invite-status").textContent=error.message;}
}
async function openGuild(guildId) {
  const guild=state.guilds.find(item=>item.id===guildId&&item.installed);if(!guild)return;
  $("server-status").textContent="Comprobando el espacio privado…";
  try {
    const result=await $api("/api/page-builder/access?guildId="+encodeURIComponent(guildId));
    state.csrf=result.csrfToken||state.csrf;state.guildId=guildId;state.guildName=result.access?.guildName||guild.name;
    if(result.access?.unlocked===false){
      renderInviteGate(result.access);
      showGate("invites");
      return;
    }
    showGate("studio");await loadProjects();
    history.replaceState(null,"","/builder?server="+encodeURIComponent(guildId));
    greetBixie();
  } catch(error){showGate("server");$("server-status").textContent=error.message;}
}
async function loadProjects(preferredId="") {
  const result=await $api("/api/page-builder/projects?guildId="+encodeURIComponent(state.guildId));
  state.projects=Array.isArray(result.projects)?result.projects:[];
  const list=$("project-list");list.replaceChildren();
  const blank=document.createElement("option");blank.value="";blank.textContent="Nuevo sitio";list.append(blank);
  for(const project of state.projects){const option=document.createElement("option");option.value=project.id;option.textContent=project.title+(project.published?" · Publicado":"");list.append(option);}
  const choice=state.projects.find(project=>project.id===preferredId)||state.projects[0];
  if(choice){list.value=choice.id;setProject(choice);}
  else{list.value="";newProject();}
}
function importedHtmlText(element,max=1400) {
  if(!element)return "";
  const clone=element.cloneNode(true);
  clone.querySelectorAll("script,style,template,noscript,[hidden],[aria-hidden='true']").forEach(node=>node.remove());
  clone.querySelectorAll("br,span,strong,b,em,i,a").forEach(node=>node.insertAdjacentText("afterend"," "));
  return String(clone.textContent||"").replace(/\s+/g," ").trim().slice(0,max);
}
function importedHtmlUrl(raw,baseUrl="") {
  try {
    const value=String(raw||"").trim();
    if(!value)return "";
    const url=new URL(value,baseUrl||"https://bixie-import.invalid/");
    return url.protocol==="https:"&&url.hostname!=="bixie-import.invalid"&&!url.username&&!url.password?url.href:"";
  } catch { return ""; }
}
function importedDirectText(element,max=1400) {
  return [...(element?.childNodes||[])]
    .filter(node=>node.nodeType===Node.TEXT_NODE)
    .map(node=>String(node.textContent||"").trim())
    .filter(Boolean).join(" ").replace(/\s+/g," ").slice(0,max);
}
function htmlToBlocks(source) {
  const doc=new DOMParser().parseFromString(String(source||""),"text/html");
  const baseUrl=doc.querySelector("base[href]")?.getAttribute("href")||"";
  const selector="h1,h2,h3,h4,h5,h6,p,a[href],button,img[src],hr,blockquote,ul,ol,video[src],table,main,section,article,header,footer,div";
  const renderable="h1,h2,h3,h4,h5,h6,p,a[href],button,img[src],hr,blockquote,ul,ol,video[src],table";
  const elements=[...doc.body.querySelectorAll(selector)].filter(element=>{
    if(element.closest("script,style,template,noscript,[hidden],[aria-hidden='true']"))return false;
    if(element.matches("a")&&element.closest("p,h1,h2,h3,h4,h5,h6,li,blockquote"))return false;
    if(element.matches("li")&&element.closest("ul,ol"))return false;
    return true;
  }).slice(0,240);
  const blocks=[];
  for(const element of elements){
    const tag=element.tagName;
    let block=null;
    const container=["MAIN","SECTION","ARTICLE","HEADER","FOOTER","DIV"].includes(tag);
    if(container){
      const direct=importedDirectText(element);
      const hasRenderable=Boolean(element.querySelector(renderable));
      const hasNestedContainer=Boolean(element.querySelector("main,section,article,header,footer,div"));
      const text=direct||(hasRenderable||hasNestedContainer?"":importedHtmlText(element));
      if(text)block={id:uuid(),type:"text",text};
    }else{
      const text=importedHtmlText(element);
      if(/^H[1-6]$/.test(tag)&&text){
        block={id:uuid(),type:"heading",title:text.slice(0,300),level:tag.toLowerCase()};
      }else if(tag==="P"&&text){
        block={id:uuid(),type:"text",text};
      }else if(tag==="A"&&text){
        block={id:uuid(),type:"button",label:text.slice(0,90),url:importedHtmlUrl(element.getAttribute("href"),baseUrl)};
      }else if(tag==="BUTTON"&&text){
        block={id:uuid(),type:"button",label:text.slice(0,90),url:""};
      }else if(tag==="IMG"){
        const src=importedHtmlUrl(element.getAttribute("src"),baseUrl);
        if(src)block={id:uuid(),type:"image",src,alt:String(element.getAttribute("alt")||"").slice(0,180)};
      }else if(tag==="HR"){
        block={id:uuid(),type:"divider"};
      }else if(tag==="BLOCKQUOTE"&&text){
        block={id:uuid(),type:"quote",text,author:String(element.getAttribute("cite")||"").slice(0,120)};
      }else if(tag==="UL"||tag==="OL"){
        const items=[...element.querySelectorAll(":scope > li")].slice(0,16).map(item=>({text:importedHtmlText(item,700)})).filter(item=>item.text);
        if(items.length)block={id:uuid(),type:"list",title:"",items};
      }else if(tag==="VIDEO"){
        const source=element.querySelector("source[src]")?.getAttribute("src")||element.getAttribute("src");
        const src=importedHtmlUrl(source,baseUrl);
        if(src)block={id:uuid(),type:"video",src,poster:importedHtmlUrl(element.getAttribute("poster"),baseUrl),caption:String(element.getAttribute("aria-label")||"").slice(0,180)};
      }else if(tag==="TABLE"){
        const items=[...element.querySelectorAll("tr")].slice(0,16).map(row=>({
          text:[...row.querySelectorAll("th,td")].map(cell=>importedHtmlText(cell,220)).filter(Boolean).join(" · ")
        })).filter(item=>item.text);
        if(items.length)block={id:uuid(),type:"list",title:"",items};
      }
    }
    if(block)blocks.push(block);
    if(blocks.length>=80)break;
  }
  if(!blocks.length){
    const bodyText=importedHtmlText(doc.body,5000);
    if(bodyText)blocks.push({id:uuid(),type:"text",text:bodyText});
  }
  let y=48;
  for(const block of blocks){
    const sizes={
      button:{width:28,height:72},image:{width:56,height:210},video:{width:70,height:220},
      divider:{width:84,height:44},heading:{width:84,height:100},list:{width:70,height:180},
      quote:{width:65,height:120},text:{width:70,height:130}
    };
    const size=sizes[block.type]||{width:84,height:120};
    block.layout={x:8,y,width:size.width,height:size.height};
    y+=size.height+18;
  }
  return blocks;
}
function importedHtmlStyles(doc) {
  return [...doc.querySelectorAll("style")].map(node=>node.textContent||"").join("\n")
    .replace(/@import\s+[^;]+;?/gi,"")
    .replace(/expression\s*\([^)]*\)/gi,"")
    .replace(/url\(\s*(['"]?)\s*javascript:[^)]*\)/gi,"url('')")
    .slice(0,40000);
}
function importedHtmlScripts(doc) {
  return [...doc.querySelectorAll("script:not([src])")].map(node=>node.textContent||"")
    .filter(Boolean).join("\n;\n").slice(0,40000);
}
function setProject(project) {
  state.projectId=project.id;
  const homeBlocks=Array.isArray(project.blocks)&&project.blocks.length?structuredClone(project.blocks):(project.mode==="html"?htmlToBlocks(project.html):starterBlocks());
  state.home={id:"home",title:project.homePageTitle||"Inicio",slug:project.slug||"",categoryId:"general",mode:"blocks",html:"",css:project.css||"",js:project.js||"",blocks:homeBlocks,extensions:structuredClone(project.extensions||[])};
  state.pages=Array.isArray(project.pages)?structuredClone(project.pages):[];
  for(const page of state.pages)if((!Array.isArray(page.blocks)||!page.blocks.length)&&page.mode==="html")page.blocks=htmlToBlocks(page.html);
  state.activePageId="home";state.selectedBlock=-1;state.canvasTarget=null;
  state.theme={...state.theme,...(project.theme||{})};
  state.environment=project.environment||{public:{},private:{}};
  state.database=project.database||{enabled:false,provider:"discord-json",collections:[]};
  $("project-title").value=project.title||"Mi sitio";$("project-slug").value=project.slug||cleanSlug(project.title);$("project-description").value=project.description||"";
  ensureLayouts(state.home);state.pages.forEach(ensureLayouts);
  loadEditor();state.dirty=false;setSaveState(project.published?"Publicado":"Guardado");
  $("project-publish").disabled=false;$("project-unpublish").disabled=!project.published;
  $("publish-status").textContent=project.published?"El sitio está publicado.":"Borrador privado.";
  const publicUrl=project.published?(project.shortUrl||location.origin+"/s/"+encodeURIComponent(project.slug)):"";setPublishedUrl(publicUrl);
}
function refreshPages() {
  const select=$("page-list");select.replaceChildren();
  const home=document.createElement("option");home.value="home";home.textContent="⌂  "+(state.home?.title||"Inicio");select.append(home);
  for(const page of state.pages){const option=document.createElement("option");option.value=page.id;option.textContent=page.title+" · /"+page.slug;select.append(option);}
  select.value=state.activePageId;
}
function loadEditor() {
  refreshPages();$("stage-title").textContent=(activePage()?.title||"Inicio")+" · arrastra los objetos para colocarlos";
  renderObjects();renderInspector();renderInstalledExtensions();renderEnvironment();schedulePreview();
  $("project-save").disabled=false;$("project-publish").disabled=!state.projectId;
}
function changePage(id) {
  if(id!=="home"&&!state.pages.some(page=>page.id===id))return;
  state.activePageId=id;state.selectedBlock=-1;state.canvasTarget=null;refreshPages();loadEditor();
}
function addObject(type) {
  const blocks=stateBlocks();if(blocks.length>=80){status("Esta página ya tiene 80 objetos.",true);return;}
  const block=createBlock(type,blocks.length);blocks.push(block);state.selectedBlock=blocks.length-1;
  renderObjects();renderInspector();markDirty();schedulePreview();status(labels[type]+" añadido. Arrástralo en el lienzo para colocarlo.");
}
function renderObjects() {
  const host=$("object-list");host.replaceChildren();
  stateBlocks().forEach((block,index)=>{
    const row=document.createElement("div");row.className="object-row"+(index===state.selectedBlock?" selected":"");
    const pip=document.createElement("span");pip.className="object-pip";
    const name=document.createElement("button");name.type="button";name.textContent=labels[block.type]||"Objeto";name.addEventListener("click",()=>selectObject(index));
    const up=document.createElement("button");up.type="button";up.className="move-object";up.textContent="↑";up.disabled=index===0;up.title="Subir en la lista";up.addEventListener("click",()=>moveObject(index,-1));
    const down=document.createElement("button");down.type="button";down.className="move-object";down.textContent="↓";down.disabled=index===stateBlocks().length-1;down.title="Bajar en la lista";down.addEventListener("click",()=>moveObject(index,1));
    row.append(pip,name,up,down);host.append(row);
  });
}
function moveObject(index,delta) {
  const blocks=stateBlocks(),next=index+delta;if(next<0||next>=blocks.length)return;
  [blocks[index],blocks[next]]=[blocks[next],blocks[index]];state.selectedBlock=next;renderObjects();renderInspector();markDirty();schedulePreview();
}
function selectObject(index) {state.selectedBlock=index;renderObjects();renderInspector();frameFocus(index);}
function frameFocus(index) { $("page-preview").contentWindow?.postMessage({type:"bixie-canvas-focus",blockIndex:index},"*"); }
function addProperty(host,label,key,value,{multiline=false,url=false,select=null}={}) {
  const wrap=document.createElement("label");wrap.className="property-field";wrap.append(document.createTextNode(label));
  let input;
  if(select){input=document.createElement("select");for(const [v,t] of select){const option=document.createElement("option");option.value=v;option.textContent=t;input.append(option);}input.value=value||select[0][0];}
  else if(multiline){input=document.createElement("textarea");input.value=value||"";}
  else{input=document.createElement("input");input.type=url?"url":"text";input.value=value||"";if(url)input.placeholder="https://";}
  input.addEventListener("input",()=>{
    const block=stateBlocks()[state.selectedBlock];if(!block)return;
    if(key==="items"){
      try{const parsed=JSON.parse(input.value);if(!Array.isArray(parsed))throw new Error();block.items=parsed.slice(0,16);input.setCustomValidity("");}
      catch{input.setCustomValidity("Escribe una lista JSON válida.");return;}
    }else block[key]=input.value;
    markDirty();schedulePreview();
  });
  wrap.append(input);host.append(wrap);
}
function renderInspector() {
  const block=stateBlocks()[state.selectedBlock],empty=$("inspector-empty"),fields=$("inspector-fields");
  empty.hidden=Boolean(block);fields.hidden=!block;if(!block)return;
  $("selected-type").textContent=(labels[block.type]||"OBJETO").toUpperCase();$("selected-name").textContent=summary(block);
  const host=$("content-properties");host.replaceChildren();
  if(block.type==="heading"){addProperty(host,"Texto del título","title",block.title);addProperty(host,"Nivel","level",block.level,{select:[["h1","Grande"],["h2","Mediano"],["h3","Pequeño"]]});}
  else if(block.type==="text")addProperty(host,"Contenido","text",block.text,{multiline:true});
  else if(block.type==="button"){addProperty(host,"Texto del botón","label",block.label);addProperty(host,"Enlace HTTPS","url",block.url,{url:true});}
  else if(block.type==="image"){addProperty(host,"URL de la imagen","src",block.src,{url:true});addProperty(host,"Texto alternativo","alt",block.alt);addProperty(host,"Descripción","caption",block.caption);}
  else if(block.type==="hero"){addProperty(host,"Texto pequeño","eyebrow",block.eyebrow);addProperty(host,"Título","title",block.title);addProperty(host,"Descripción","text",block.text,{multiline:true});addProperty(host,"Texto del botón","buttonText",block.buttonText);addProperty(host,"Enlace","buttonUrl",block.buttonUrl,{url:true});}
  else if(["notice","quote"].includes(block.type)){addProperty(host,block.type==="quote"?"Cita":"Título","title",block.title);addProperty(host,"Texto","text",block.text,{multiline:true});if(block.type==="quote")addProperty(host,"Autor","author",block.author);}
  else if(block.type==="faq"){addProperty(host,"Título","title",block.title);addProperty(host,"Preguntas (JSON)","items",JSON.stringify(block.items||[],null,2),{multiline:true});}
  else {const note=document.createElement("p");note.className="muted";note.textContent="Este objeto mantiene sus propiedades básicas.";host.append(note);}
  const layout=block.layout||{x:8,y:40,width:84,height:120};
  for(const [id,key] of [["object-x","x"],["object-y","y"],["object-width","width"],["object-height","height"]])$(id).value=layout[key];
}
function summary(block){return block.title||block.text||block.label||block.value||labels[block.type]||"Objeto";}
function bindGeometry() {
  for(const [id,key] of [["object-x","x"],["object-y","y"],["object-width","width"],["object-height","height"]]){
    $(id).addEventListener("change",()=>{
      const block=stateBlocks()[state.selectedBlock];if(!block)return;
      const min=key==="width"?5:key==="height"?30:0,max=key==="x"?100:key==="y"?30000:key==="width"?100:2400;
      block.layout=block.layout||{x:8,y:40,width:84,height:120};
      block.layout[key]=Math.max(min,Math.min(max,Number($(id).value)||0));
      $(id).value=block.layout[key];markDirty();schedulePreview();
    });
  }
}
function markDirty(){state.dirty=true;setSaveState("Cambios sin guardar");$("project-save").disabled=false;}
function schedulePreview(){clearTimeout(state.previewTimer);state.previewTimer=setTimeout(()=>updatePreview().catch(error=>status(error.message,true)),320);}
async function updatePreview() {
  if(!state.guildId)return;
  const sequence=++state.previewSequence;
  const result=await $api("/api/page-builder/preview",{method:"POST",body:JSON.stringify({guildId:state.guildId,pageId:state.activePageId,project:projectPayload(),preview:true})});
  if(sequence!==state.previewSequence)return;
  const frame=$("page-preview");
  frame.addEventListener("load",()=>{if(state.selectedBlock>=0)frameFocus(state.selectedBlock);},{once:true});
  frame.srcdoc=result.document||"<!doctype html><html><body></body></html>";
}
function handleCanvasMessage(event) {
  const frame=$("page-preview");if(event.source!==frame.contentWindow||!event.data)return;
  const data=event.data;
  if(data.type==="bixie-canvas-select"){const index=Number(data.blockIndex);if(Number.isInteger(index)&&index>=0&&index<stateBlocks().length){selectObject(index);}}
  else if(data.type==="bixie-canvas-target"){if(typeof data.selector==="string"){state.canvasTarget={selector:data.selector,label:String(data.label||"Elemento").slice(0,90)};}}
  else if(data.type==="bixie-canvas-layout"){
    const index=Number(data.blockIndex),block=stateBlocks()[index];
    if(!block||!data.layout)return;
    block.layout={x:Number(data.layout.x),y:Number(data.layout.y),width:Number(data.layout.width),height:Number(data.layout.height)};
    if(index===state.selectedBlock)renderInspector();markDirty();status("Posición y tamaño actualizados.");
  }
  else if(data.type==="bixie-preview-external"){try{const target=new URL(data.href);if(target.protocol==="https:")window.open(target.href,"_blank","noopener,noreferrer");}catch{}}
  else if(data.type==="bixie-preview-navigate"){try{const target=new URL(data.href),base=new URL(data.base),part=target.pathname.split("/").filter(Boolean).at(-1)||"";const slug=decodeURIComponent(part);const page=state.pages.find(item=>item.slug===slug);changePage(page?.id||"home");}catch{}}
}
function parseEnv(text) {
  const result={};
  for(const line of String(text||"").split(/\r?\n/)){
    const match=line.match(/^\s*([A-Z][A-Z0-9_]{0,47})\s*=\s*(.*?)\s*$/);
    if(match)result[match[1]]=match[2].slice(0,1200);
  }
  return result;
}
function showEnv() {
  const lines=object=>Object.entries(object||{}).map(([key,value])=>key+"="+String(value)).join("\n");
  $("env-public").value=lines(state.environment.public);$("env-private").value=lines(state.environment.private);
  $("database-enabled").checked=Boolean(state.database.enabled);
  $("theme-background-color").value=state.theme.backgroundColor||"#11132e";
  $("theme-accent-color").value=state.theme.accentColor||"#a99af3";
  $("theme-text-color").value=state.theme.textColor||"#f5f4ff";
  renderCollections();
}
function renderEnvironment(){showEnv();}
function renderCollections() {
  const host=$("database-collections");host.replaceChildren();
  for(const [index,collection] of (state.database.collections||[]).entries()){
    const card=document.createElement("article");card.className="collection-card";
    const head=document.createElement("div");head.className="collection-card-head";
    const name=document.createElement("input");name.value=collection.name;name.placeholder="nombre_coleccion";name.setAttribute("aria-label","Nombre de la colección");
    const publicLabel=document.createElement("label"),publicToggle=document.createElement("input");publicToggle.type="checkbox";publicToggle.checked=Boolean(collection.publicRead);publicLabel.append(publicToggle,document.createTextNode("Lectura pública"));
    const remove=document.createElement("button");remove.type="button";remove.textContent="×";remove.className="quiet-button";remove.title="Eliminar colección";
    name.addEventListener("change",()=>{collection.name=name.value.replace(/[^a-zA-Z0-9_]/g,"").slice(0,32);markDirty();});
    publicToggle.addEventListener("change",()=>{collection.publicRead=publicToggle.checked;markDirty();});
    remove.addEventListener("click",()=>{state.database.collections.splice(index,1);renderCollections();markDirty();});
    head.append(name,publicLabel,remove);
    const records=document.createElement("textarea");records.rows=4;records.spellcheck=false;records.placeholder='[{"id":"welcome","value":{"text":"Hola"}}]';records.value=JSON.stringify(collection.records||[],null,2);
    records.addEventListener("change",()=>{try{const parsed=JSON.parse(records.value);if(!Array.isArray(parsed))throw new Error();collection.records=parsed.slice(0,300);records.setCustomValidity("");markDirty();}catch{records.setCustomValidity("Los registros deben ser una lista JSON.");records.reportValidity();}});
    card.append(head,records);host.append(card);
  }
}
function saveSettingsToState() {
  state.environment={public:parseEnv($("env-public").value),private:parseEnv($("env-private").value)};
  state.database.enabled=$("database-enabled").checked;
  state.theme.backgroundColor=$("theme-background-color").value;
  state.theme.accentColor=$("theme-accent-color").value;
  state.theme.textColor=$("theme-text-color").value;
}
async function saveProject() {
  if(!state.guildId)throw new Error("Selecciona un servidor.");
  saveSettingsToState();
  const payload=projectPayload(),pageId=state.activePageId;
  setSaveState("Guardando…");status("Guardando el proyecto en el espacio privado de Discord…");
  const url=state.projectId?"/api/page-builder/projects/"+encodeURIComponent(state.projectId):"/api/page-builder/projects";
  const response=await $api(url,{method:state.projectId?"PUT":"POST",body:JSON.stringify({guildId:state.guildId,project:payload})});
  state.projectId=response.project.id;state.dirty=false;
  await loadProjects(state.projectId);changePage(pageId);
  setSaveState("Guardado");status("Proyecto guardado correctamente.");return response.project;
}
async function publishProject() {
  try {
    const project=await saveProject();
    const result=await $api("/api/page-builder/projects/"+encodeURIComponent(project.id)+"/publish",{method:"POST",body:JSON.stringify({guildId:state.guildId})});
    await loadProjects(project.id);
    $("publish-status").textContent="Sitio publicado."; setPublishedUrl(result.url||"");
    $("project-unpublish").disabled=false;setSaveState("Publicado");status("Tu sitio ya está publicado.");
  } catch(error){status(error.message,true);}
}
async function unpublishProject() {
  if(!state.projectId)return;
  try{await $api("/api/page-builder/projects/"+encodeURIComponent(state.projectId)+"/unpublish",{method:"POST",body:JSON.stringify({guildId:state.guildId})});await loadProjects(state.projectId);status("La publicación se retiró; el borrador sigue guardado.");}
  catch(error){status(error.message,true);}
}
function addPage() {
  if(state.pages.length>=29){status("Puedes crear hasta 30 páginas contando Inicio.",true);return;}
  const title=window.prompt("¿Cómo se llamará la página?","Nueva página");if(!title?.trim())return;
  const page={id:uuid(),title:title.trim().slice(0,70),slug:cleanSlug(title)||"pagina",categoryId:"general",mode:"blocks",html:"",css:"",js:"",blocks:[],extensions:[]};
  state.pages.push(page);state.activePageId=page.id;refreshPages();loadEditor();markDirty();
}
function installExtension(item,text) {
  const page=activePage();if(!page)return;
  const api=window.BixieExtensions;
  if(api?.needsSpecificTarget(text||"")&&!state.canvasTarget){bixSay("Selecciona primero el objeto del lienzo donde quieres colocar esa extensión. Después vuelve a pedírmelo.");return;}
  page.extensions=Array.isArray(page.extensions)?page.extensions:[];
  const selector=state.canvasTarget?.selector||"";
  const position=api?.position(text)||"page-end";
  const settings=api?.settingsFromText(item.id,text)||{};
  const current=page.extensions.findIndex(extension=>extension.id===item.id&&extension.selector===selector);
  const value={id:item.id,selector,position,settings};
  if(current>=0)page.extensions[current]=value;else page.extensions.push(value);
  renderInstalledExtensions();markDirty();schedulePreview();
  bixiSay("Ya añadí «"+item.name+"» a "+(state.canvasTarget?.label||"la página")+". La extensión se ejecuta en la vista previa y se guardará con tu sitio.");
}
function renderInstalledExtensions() {
  const host=$("installed-extensions");if(!host)return;host.replaceChildren();
  const extensions=activePage()?.extensions||[];
  if(!extensions.length){const empty=document.createElement("p");empty.className="extension-empty";empty.textContent="No hay extensiones en esta página.";host.append(empty);return;}
  for(const extension of extensions){
    const row=document.createElement("div");row.className="installed-extension";
    const title=document.createElement("strong");title.textContent=window.BixieExtensions?.catalog.find(item=>item.id===extension.id)?.name||extension.id;
    const detail=document.createElement("small");detail.textContent=extension.selector?"En un objeto seleccionado":"En la página";
    const remove=document.createElement("button");remove.type="button";remove.textContent="Quitar";remove.title="Desinstalar extensión";
    remove.addEventListener("click",()=>{const page=activePage();page.extensions=page.extensions.filter(item=>item!==extension);renderInstalledExtensions();markDirty();schedulePreview();status("Extensión retirada de esta página.");});
    row.append(title,detail,remove);host.append(row);
  }
}
function addRecommendationCards(items) {
  const host=document.createElement("div");host.className="chat-suggestions";
  for(const item of items){
    const button=document.createElement("button");button.type="button";button.textContent="＋ "+item.name;
    button.addEventListener("click",()=>installExtension(item,state.assistantGoal||""));host.append(button);
  }
  addChatBubble("bix","Estas son las extensiones que encajan con tu idea:");const bubble=$("assistant-messages").lastElementChild;bubble.append(host);
}
function addChatBubble(kind,text) {
  const row=document.createElement("div");row.className="chat-message "+kind;
  const p=document.createElement("p");p.textContent=text;row.append(p);$("assistant-messages").append(row);
  $("assistant-messages").scrollTop=$("assistant-messages").scrollHeight;return row;
}
function typingBubble() {
  const row=document.createElement("div");row.className="chat-message bix typing";row.innerHTML="<i></i><i></i><i></i>";$("assistant-messages").append(row);$("assistant-messages").scrollTop=$("assistant-messages").scrollHeight;return row;
}
function bixiReply(text,after) {
  const typing=typingBubble();
  window.setTimeout(()=>{typing.remove();addChatBubble("bix",text);after?.();},480+Math.min(text.length*4,650));
}
function bixiSay(text){bixiReply(text);}
function greetBixie() {
  if(state.assistantReady)return;state.assistantReady=true;
  const title=$("project-title").value.trim()||"tu sitio";
  if(state.projectId){
    state.assistantStep=3;
    bixiReply("¡Hellows de nuevo! Ya abre «"+title+"». Puedes pedirme una mejora concreta, contarme qué quieres añadir o decirme dónde colocar una extensión.");
  }else{
    bixiReply("¡Hellows! Soy Bixie. Primero cuéntame qué tipo de sitio quieres crear y para quién. Después te ayudaré a elegir las piezas y extensiones adecuadas.",()=>{state.assistantStep=1;});
  }
}
function assistantProjectText() {
  const parts=[$("project-title").value,$("project-description").value];
  for(const block of state.home?.blocks||[])parts.push(block.title,block.text,block.label);
  for(const page of state.pages)for(const block of page.blocks||[])parts.push(block.title,block.text,block.label);
  return parts.filter(Boolean).join(" ").slice(0,16000);
}
function sendAssistantMessage() {
  const input=$("assistant-input"),text=input.value.trim();if(!text)return;input.value="";addChatBubble("user",text);
  if(state.assistantStep===1){
    state.assistantPurpose=text;state.assistantStep=2;
    bixiReply("¡Entendido! ¿Qué te gustaría que pudiera hacer tu sitio? Por ejemplo, mostrar novedades, responder preguntas, tener animaciones o guardar información.");
    return;
  }
  if(state.assistantStep===2){
    state.assistantGoal=text;state.assistantStep=3;
    const matches=window.BixieExtensions?.recommend({purpose:state.assistantPurpose,goal:text,project:assistantProjectText()})||[];
    bixiReply("He relacionado tu idea con lo que ya tienes en el sitio. Estas extensiones encajan con lo que describes:",()=>addRecommendationCards(matches));
    return;
  }
  const detected=window.BixieExtensions?.detect(text);
  if(detected){installExtension(detected,text);return;}
  const suggestions=window.BixieExtensions?.recommend({goal:text,project:assistantProjectText()})||[];
  bixiReply("No encontré una acción exacta, pero sí algunas extensiones relacionadas:",()=>addRecommendationCards(suggestions));
}
async function importHtml(file) {
  if(!file)return;
  const filename=String(file.name||"").toLowerCase();
  if(!/\.x?html?$/.test(filename)&&!["text/html","application/xhtml+xml"].includes(String(file.type||"").toLowerCase())){
    status("Selecciona un archivo HTML (.html o .htm).",true);return;
  }
  if(file.size>500000){status("El HTML supera 500 KB.",true);return;}
  try{
    const source=await file.text();
    if(!source.trim())throw new Error("El archivo está vacío.");
    const doc=new DOMParser().parseFromString(source,"text/html");
    if(doc.querySelector("parsererror"))throw new Error("No se pudo interpretar el documento HTML.");
    const blocks=htmlToBlocks(source);
    if(!blocks.length)throw new Error("El archivo no contiene texto ni elementos que se puedan importar.");
    const page=activePage();
    if(!page)throw new Error("Selecciona primero una página del proyecto.");
    page.blocks=blocks;
    page.mode="blocks";
    page.css=importedHtmlStyles(doc);
    page.js=importedHtmlScripts(doc);
    const importedTitle=importedHtmlText(doc.querySelector("title"),70);
    if(importedTitle){
      if(state.activePageId==="home"&&(!state.home.title||state.home.title==="Inicio"))state.home.title=importedTitle;
      if(!state.projectId&&(!$("project-title").value.trim()||$("project-title").value.trim()==="Mi primer sitio")){
        $("project-title").value=importedTitle;
        if(!$("project-slug").dataset.edited)$("project-slug").value=cleanSlug(importedTitle);
      }
    }
    if(!$("project-description").value.trim()){
      const description=doc.querySelector('meta[name="description"]')?.getAttribute("content")||"";
      if(description)$("project-description").value=description.slice(0,180);
    }
    state.selectedBlock=-1;
    loadEditor();markDirty();
    const externalScripts=doc.querySelectorAll("script[src]").length;
    const externalStyles=doc.querySelectorAll('link[rel~="stylesheet"]').length;
    const notes=[];
    if(externalScripts)notes.push(externalScripts+" scripts externos omitidos");
    if(externalStyles)notes.push(externalStyles+" hojas CSS externas no incluidas");
    status("Importación lista: "+blocks.length+" objetos. Se conservaron estilos y scripts internos."+(notes.length?" Atención: "+notes.join("; ")+".":""));
    const input=$("html-file");if(input)input.value="";
  }catch(error){status(error.message||"No se pudo importar el HTML.",true);}
}
function bindEvents() {
  $("server-select").addEventListener("change",updateServerChoice);
  $("connect-server").addEventListener("click",()=>openGuild($("server-select").value));
  $("invite-refresh").addEventListener("click",refreshInviteGate);
  $("project-list").addEventListener("change",()=>{const id=$("project-list").value;const project=state.projects.find(item=>item.id===id);if(project)setProject(project);else newProject();});
  $("project-new").addEventListener("click",()=>{newProject();$("project-list").value="";});
  $("project-save").addEventListener("click",async()=>{try{await saveProject();}catch(error){status(error.message,true);}});
  $("project-settings-save").addEventListener("click",async()=>{saveSettingsToState();markDirty();try{await saveProject();}catch(error){status(error.message,true);}});
  $("project-publish").addEventListener("click",publishProject);$("project-unpublish").addEventListener("click",unpublishProject);
  $("page-add").addEventListener("click",addPage);$("page-list").addEventListener("change",()=>changePage($("page-list").value));
  document.querySelectorAll("[data-add]").forEach(button=>button.addEventListener("click",()=>addObject(button.dataset.add)));
  $("object-duplicate").addEventListener("click",()=>{const block=stateBlocks()[state.selectedBlock];if(!block)return;const copy=structuredClone(block);copy.id=uuid();copy.layout={...block.layout,y:block.layout.y+block.layout.height+12};stateBlocks().splice(state.selectedBlock+1,0,copy);state.selectedBlock++;renderObjects();renderInspector();markDirty();schedulePreview();});
  $("object-delete").addEventListener("click",()=>{if(state.selectedBlock<0)return;stateBlocks().splice(state.selectedBlock,1);state.selectedBlock=Math.min(state.selectedBlock,stateBlocks().length-1);renderObjects();renderInspector();markDirty();schedulePreview();});
  bindGeometry();$("page-preview").addEventListener("load",()=>{if(state.selectedBlock>=0)frameFocus(state.selectedBlock);});
  window.addEventListener("message",handleCanvasMessage);
  $("assistant-send").addEventListener("click",sendAssistantMessage);$("assistant-input").addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();sendAssistantMessage();}});
  $("env-public").addEventListener("change",()=>{state.environment.public=parseEnv($("env-public").value);markDirty();});
  $("env-private").addEventListener("change",()=>{state.environment.private=parseEnv($("env-private").value);markDirty();});
  $("database-enabled").addEventListener("change",()=>{state.database.enabled=$("database-enabled").checked;markDirty();});
  $("database-add-collection").addEventListener("click",()=>{state.database.collections=state.database.collections||[];if(state.database.collections.length>=24)return status("Puedes crear hasta 24 colecciones.",true);state.database.collections.push({name:"nueva_coleccion",publicRead:false,records:[]});renderCollections();markDirty();});
  for(const id of ["theme-background-color","theme-accent-color","theme-text-color"])$(id).addEventListener("input",()=>{saveSettingsToState();markDirty();schedulePreview();});
  $("import-html").addEventListener("click",()=>$("html-file").click());$("html-file").addEventListener("change",event=>importHtml(event.target.files?.[0]));
  document.querySelectorAll("[data-device]").forEach(button=>button.addEventListener("click",()=>{document.querySelectorAll("[data-device]").forEach(item=>item.classList.toggle("active",item===button));$("preview-frame-wrap").dataset.device=button.dataset.device;}));
  $("copy-published-url").addEventListener("click",async()=>{
    const url=$("published-url").dataset.url||"";
    if(!url)return;
    try{
      if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(url);
      else{
        const field=document.createElement("textarea");field.value=url;field.style.position="fixed";field.style.opacity="0";
        document.body.append(field);field.select();const copied=document.execCommand("copy");field.remove();
        if(!copied)throw new Error("El navegador no permitió copiar el enlace.");
      }
      status("Enlace copiado.");
    }catch(error){status(error.message||"No se pudo copiar el enlace.",true);}
  });
  $("project-title").addEventListener("change",()=>{if(!$("project-slug").dataset.edited)$("project-slug").value=cleanSlug($("project-title").value);markDirty();});
  $("project-slug").addEventListener("input",()=>{$("project-slug").dataset.edited="true";markDirty();});
  $("project-description").addEventListener("input",markDirty);
  window.addEventListener("beforeunload",event=>{if(state.dirty){event.preventDefault();event.returnValue="";}});
}
bindEvents();initialize();
})();