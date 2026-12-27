import { findAvailableBlockLayout } from "/builder-layout.js?v=0.56.0";

(() => {
"use strict";
const $ = id => document.getElementById(id);
const uuid = () => crypto.randomUUID();
const state = {
  csrf:"", user:null, guilds:[], guildId:"", guildName:"", projects:[], projectId:"",
  home:null, pages:[], categories:[{id:"general",name:"General",slug:"general"}],
  activePageId:"home", selectedBlock:-1, canvasTarget:null, codeTab:"html",
  theme:{backgroundType:"gradient",backgroundColor:"#11132e",backgroundSecondary:"#2b1947",backgroundImage:"",overlayOpacity:25,textColor:"#f5f4ff",mutedColor:"#c0c3e4",accentColor:"#a99af3",surfaceColor:"#20264b",fontFamily:"Inter, ui-sans-serif, system-ui, sans-serif",contentWidth:"standard",radius:12},
  environment:{public:{},private:{}}, database:{enabled:false,provider:"discord-json",collections:[]},
  dirty:false, previewTimer:0, previewSequence:0, assistantReady:false, assistantStep:0, assistantPurpose:"", assistantGoal:"", marketplaceExtensions:[], plannedUrl:""
};
const pageLabels = {home:"Inicio"};
const labels = {hero:"Portada",heading:"Título",text:"Texto",button:"Botón",image:"Imagen",divider:"Separador",notice:"Aviso",quote:"Cita",faq:"Preguntas",video:"Vídeo",list:"Lista",cards:"Tarjetas",footer:"Pie",gallery:"Galería",columns:"Columnas",accordion:"Acordeón",cta:"Llamada a la acción",stat:"Estadística",pageLink:"Enlace interno",spacer:"Espaciador",timeline:"Línea de tiempo",testimonials:"Testimonios"};
const heightDefaults = {hero:280,heading:100,text:130,button:72,image:210,divider:44,notice:120,quote:120,faq:260,video:220,list:180,cards:260,footer:90,gallery:250,columns:220,accordion:230,cta:170,stat:100,pageLink:70,spacer:90,timeline:300,testimonials:280};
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

function setPlannedUrl(value,published=false) {
  const url=String(value||"");
  state.plannedUrl=url;
  const code=$("planned-url");
  if(code)code.textContent=url||"Guarda el proyecto para generar su dirección.";
  const copy=$("copy-planned-url");
  if(copy)copy.disabled=!url;
  const note=$("planned-url-note");
  if(note)note.textContent=!url
    ?"El enlace se calcula al guardar el proyecto."
    :published
      ?"Tu sitio está publicado y esta dirección ya es accesible."
      :"Esta dirección queda reservada en el proyecto; publica el sitio para hacerla accesible.";
}
function renderStudioLinks(project) {
  const panel=$("studio-links-panel");
  if(!panel)return;
  if(!state.projectId||!project){
    panel.hidden=true;
    return;
  }
  panel.hidden=false;
  const published=project.published===true;
  const safeUrl=value=>{
    try{
      const parsed=new URL(String(value||""));
      return parsed.protocol==="https:"?parsed.href:"";
    }catch{return "";}
  };
  const homeUrl=safeUrl(project.shortUrl||project.canonicalUrl);
  const homeLink=$("studio-home-url");
  const homeDraft=$("studio-home-draft");
  const openHome=$("studio-open-home");
  const copyHome=$("studio-copy-home");
  homeLink.hidden=!published||!homeUrl;
  homeLink.textContent=homeUrl;
  if(homeUrl&&published)homeLink.href=homeUrl;
  else homeLink.removeAttribute("href");
  openHome.hidden=!published||!homeUrl;
  if(homeUrl&&published)openHome.href=homeUrl;
  else openHome.removeAttribute("href");
  homeDraft.hidden=Boolean(published&&homeUrl);
  homeDraft.textContent=homeUrl
    ?homeUrl+" · se activará al publicar"
    :"La dirección se mostrará cuando guardes el proyecto.";
  copyHome.disabled=!published||!homeUrl;
  copyHome.dataset.url=published?homeUrl:"";

  const host=$("studio-page-links");
  host.replaceChildren();
  const pageLinks=Array.isArray(project.pageLinks)?project.pageLinks:[];
  if(!pageLinks.length){
    const empty=document.createElement("p");
    empty.className="studio-links-empty";
    empty.textContent="Este sitio solo tiene la página Inicio por ahora. Añade páginas desde el panel izquierdo para crear más enlaces.";
    host.append(empty);
    return;
  }
  for(const page of pageLinks){
    const url=safeUrl(page.shortUrl||page.canonicalUrl);
    const card=document.createElement("article");
    card.className="studio-page-link";
    const details=document.createElement("div");
    details.className="studio-page-link-details";
    const name=document.createElement("strong");
    name.textContent=String(page.title||"Página");
    const address=document.createElement("code");
    address.textContent=url||("/"+String(page.slug||""));
    details.append(name,address);
    const actions=document.createElement("div");
    actions.className="studio-link-actions";
    if(published&&url){
      const open=document.createElement("a");
      open.href=url;open.target="_blank";open.rel="noopener noreferrer";
      open.textContent="Abrir ↗";
      const copy=document.createElement("button");
      copy.type="button";copy.textContent="Copiar";copy.dataset.copyUrl=url;
      actions.append(open,copy);
    }else{
      const pending=document.createElement("span");
      pending.textContent="Se activa al publicar";
      actions.append(pending);
    }
    card.append(details,actions);
    host.append(card);
  }
}
function showGate(which) {
  $("login-gate").hidden=which!=="login";
  $("server-gate").hidden=which!=="server";
  $("invite-gate").hidden=which!=="invites";
  $("studio").hidden=which!=="studio";
  const links=$("studio-links-panel");
  if(links)links.hidden=which!=="studio"||!state.projectId;
}
function cleanSlug(value) {
  return String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,48);
}
function createBlock(type,index=0) {
  const blocks = stateBlocks();
  const presets = {
    hero:{x:8,width:84,height:280},heading:{x:10,width:76,height:100},text:{x:10,width:62,height:130},
    button:{x:12,width:20,height:72},image:{x:12,width:46,height:210},divider:{x:8,width:84,height:44},
    notice:{x:10,width:62,height:120},quote:{x:10,width:65,height:120},faq:{x:10,width:70,height:260},
    video:{x:10,width:70,height:220},list:{x:10,width:56,height:180},cards:{x:8,width:84,height:260},footer:{x:8,width:84,height:90},
    gallery:{x:8,width:84,height:250},columns:{x:8,width:84,height:220},accordion:{x:10,width:70,height:230},
    cta:{x:8,width:84,height:170},stat:{x:10,width:32,height:100},pageLink:{x:10,width:40,height:70},
    spacer:{x:8,width:84,height:90},timeline:{x:10,width:72,height:300},testimonials:{x:8,width:84,height:280}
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
    button:{id,type,label:"Abrir enlace",url:"https://example.com",layout:{...layout,width:20}},
    image:{id,type,src:"",alt:"Descripción de la imagen",caption:"",layout},
    divider:{id,type,layout:{...layout,height:44}},
    notice:{id,type,title:"Un aviso importante",text:"Añade los detalles.",layout},
    quote:{id,type,text:"Una frase para destacar.",author:"",layout},
    faq:{id,type,title:"Preguntas frecuentes",items:[{title:"¿Cómo funciona?",text:"Escribe una respuesta."}],layout:{...layout,height:260}},
    accordion:{id,type,title:"Más información",items:[{title:"Apartado uno",text:"Explica este punto."},{title:"Apartado dos",text:"Añade más detalles."}],layout:{...layout,height:230}},
    list:{id,type,title:"Puntos importantes",items:[{text:"Primer punto"},{text:"Segundo punto"}],layout},
    cards:{id,type,title:"Descubre más",items:[{title:"Primera tarjeta",text:"Una descripción breve."},{title:"Segunda tarjeta",text:"Otra idea."}],layout:{...layout,height:260}},
    gallery:{id,type,title:"Galería",items:[{title:"Imagen uno",src:"",alt:""},{title:"Imagen dos",src:"",alt:""}],layout:{...layout,height:250}},
    columns:{id,type,title:"En dos columnas",items:[{title:"Columna uno",text:"Contenido."},{title:"Columna dos",text:"Contenido."}],layout:{...layout,height:220}},
    video:{id,type,src:"",poster:"",caption:"",layout:{...layout,height:220}},
    cta:{id,type,title:"¿Empezamos?",text:"Invita a dar el siguiente paso.",buttonText:"Contactar",buttonUrl:"",layout:{...layout,height:170}},
    stat:{id,type,value:"100+",label:"Dato destacado",layout:{...layout,width:32,height:100}},
    pageLink:{id,type,label:"Visitar otra página",pageId:state.pages[0]?.id||"",layout:{...layout,width:40,height:70}},
    spacer:{id,type,layout:{...layout,height:90}},
    footer:{id,type,text:"© 2026 · Mi sitio",layout:{...layout,height:90}},
    timeline:{id,type,title:"Nuestro recorrido",items:[{date:"2024",title:"Primer paso",text:"Comenzó el proyecto."},{date:"2025",title:"Crecimiento",text:"Llegamos más lejos."}],layout:{...layout,height:300}},
    testimonials:{id,type,title:"Lo que dice la comunidad",items:[{text:"Me ayudó a organizar mis ideas.",author:"Alex",role:"Miembro",src:""}],layout:{...layout,height:280}},
    hero:{id,type,eyebrow:"BIENVENIDO",title:"Tu sitio empieza aquí",text:"Presenta tu proyecto.",buttonText:"Conocer más",buttonUrl:"",layout:{...layout,height:280}}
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
function templateBlock(type, fields={}, layout={x:8,y:40,width:84,height:140}) {
  return {id:uuid(),type,...fields,layout};
}

function createSiteTemplate(name) {
  const general={id:"general",name:"General",slug:"general"};
  const pagesGroup={id:"sections",name:"Secciones",slug:"secciones"};
  const page=(title,slug,blocks,categoryId="sections")=>({
    id:uuid(),title,slug,categoryId,mode:"blocks",html:"",htmlOrigin:"generated",css:"",js:"",
    blocks:blocks.map((block,index)=>templateBlock(block.type,block.fields,{x:8,y:40+index*150,width:84,height:block.height||140})),extensions:[]
  });
  const home=(title,subtitle,items=[],extra=[])=>[
    templateBlock("hero",{eyebrow:"BIXIE STUDIO",title,text:subtitle,buttonText:"Explorar"},{x:8,y:42,width:84,height:250}),
    ...(items.length?[templateBlock("cards",{title:"Explora el sitio",items},{x:8,y:320,width:84,height:270})]:[]),
    ...extra
  ];
  if(name==="blank"){
    return {siteName:"Mi sitio",slug:"mi-sitio",description:"",categories:[general],homeTitle:"Inicio",
      homeBlocks:[templateBlock("spacer",{}, {x:8,y:40,width:84,height:80})],pages:[]};
  }
  if(name==="portfolio"){
    const workId=uuid(),contactId=uuid();
    return {
      siteName:"Mi portafolio",slug:"mi-portafolio",description:"Portafolio personal y proyectos.",
      categories:[general,pagesGroup],homeTitle:"Inicio",
      homeBlocks:home("Diseño, ideas y proyectos","Presenta quién eres, qué haces y los trabajos que quieres compartir.",[
        {title:"Proyecto destacado",text:"Explica el objetivo y tu aportación."},
        {title:"Experiencia",text:"Resume tu experiencia y tus habilidades."},
        {title:"Contacto",text:"Invita a conocer tus vías de contacto."}
      ],[templateBlock("pageLink",{label:"Ver proyectos",pageId:workId},{x:8,y:620,width:38,height:70}),
         templateBlock("pageLink",{label:"Contacto",pageId:contactId},{x:50,y:620,width:38,height:70})]),
      pages:[
        {id:workId,title:"Proyectos",slug:"proyectos",categoryId:"sections",mode:"blocks",html:"",htmlOrigin:"generated",css:"",js:"",extensions:[],blocks:[
          templateBlock("heading",{title:"Proyectos seleccionados",level:"h1"},{x:8,y:40,width:84,height:110}),
          templateBlock("gallery",{title:"Galería",items:[{title:"Proyecto uno",src:"",alt:""},{title:"Proyecto dos",src:"",alt:""},{title:"Proyecto tres",src:"",alt:""}]},{x:8,y:180,width:84,height:270}),
          templateBlock("text",{title:"Mi proceso",text:"Cuenta cómo trabajas, qué herramientas utilizas y cómo desarrollas tus ideas."},{x:8,y:480,width:84,height:150})
        ]},
        {id:contactId,title:"Contacto",slug:"contacto",categoryId:"sections",mode:"blocks",html:"",htmlOrigin:"generated",css:"",js:"",extensions:[],blocks:[
          templateBlock("hero",{title:"Hablemos de tu proyecto",text:"Explica cómo pueden ponerse en contacto contigo."},{x:8,y:40,width:84,height:220}),
          templateBlock("notice",{title:"Información de contacto",text:"Añade aquí tus enlaces públicos y horarios de respuesta."},{x:8,y:300,width:84,height:130})
        ]}
      ]
    };
  }
  if(name==="docs"){
    const manualId=uuid(),faqId=uuid();
    return {
      siteName:"Centro de ayuda",slug:"centro-ayuda",description:"Guías, documentación y preguntas frecuentes.",
      categories:[general,pagesGroup],homeTitle:"Inicio",
      homeBlocks:home("Centro de ayuda","Encuentra guías, pasos de configuración y respuestas organizadas para tu comunidad.",[
        {title:"Primeros pasos",text:"Guía para empezar."},{title:"Manual",text:"Instrucciones y referencias."},{title:"Preguntas",text:"Respuestas a dudas comunes."}
      ],[templateBlock("pageLink",{label:"Abrir manual",pageId:manualId},{x:8,y:620,width:38,height:70}),
         templateBlock("pageLink",{label:"Preguntas frecuentes",pageId:faqId},{x:50,y:620,width:38,height:70})]),
      pages:[
        {id:manualId,title:"Manual",slug:"manual",categoryId:"sections",mode:"blocks",html:"",htmlOrigin:"generated",css:"",js:"",extensions:[],blocks:[
          templateBlock("heading",{title:"Manual de uso",level:"h1"},{x:8,y:40,width:84,height:100}),
          templateBlock("list",{title:"Pasos para comenzar",items:[{text:"Revisa las reglas y requisitos."},{text:"Configura tu cuenta."},{text:"Sigue las instrucciones de cada sección."},{text:"Consulta soporte cuando necesites ayuda."}]},{x:8,y:170,width:84,height:220}),
          templateBlock("notice",{title:"Consejo",text:"Mantén las instrucciones breves, actualizadas y fáciles de seguir."},{x:8,y:420,width:84,height:130})
        ]},
        {id:faqId,title:"Preguntas frecuentes",slug:"preguntas",categoryId:"sections",mode:"blocks",html:"",htmlOrigin:"generated",css:"",js:"",extensions:[],blocks:[
          templateBlock("heading",{title:"Preguntas frecuentes",level:"h1"},{x:8,y:40,width:84,height:100}),
          templateBlock("faq",{title:"Respuestas",items:[{title:"¿Cómo empiezo?",text:"Describe aquí el primer paso."},{title:"¿Dónde puedo pedir ayuda?",text:"Añade el canal o enlace de soporte."},{title:"¿Cómo reporto un problema?",text:"Indica los datos que necesita el equipo."}]},{x:8,y:170,width:84,height:270})
        ]}
      ]
    };
  }
  if(name==="event"){
    const agendaId=uuid(),infoId=uuid();
    return {
      siteName:"Evento",slug:"mi-evento",description:"Información y agenda del evento.",
      categories:[general,pagesGroup],homeTitle:"Inicio",
      homeBlocks:home("Un evento para compartir","Presenta la fecha, el objetivo y la experiencia que quieres ofrecer.",[
        {title:"Fecha y lugar",text:"Añade los datos principales."},{title:"Programa",text:"Consulta la agenda."},{title:"Participación",text:"Explica cómo participar."}
      ],[templateBlock("pageLink",{label:"Ver agenda",pageId:agendaId},{x:8,y:620,width:38,height:70}),
         templateBlock("pageLink",{label:"Información",pageId:infoId},{x:50,y:620,width:38,height:70})]),
      pages:[
        {id:agendaId,title:"Agenda",slug:"agenda",categoryId:"sections",mode:"blocks",html:"",htmlOrigin:"generated",css:"",js:"",extensions:[],blocks:[
          templateBlock("heading",{title:"Programa",level:"h1"},{x:8,y:40,width:84,height:100}),
          templateBlock("timeline",{title:"Horarios y actividades",items:[{date:"09:00",title:"Apertura",text:"Bienvenida y presentación."},{date:"11:00",title:"Actividad principal",text:"Describe la actividad."},{date:"16:00",title:"Cierre",text:"Despedida y próximos pasos."}]},{x:8,y:170,width:84,height:300})
        ]},
        {id:infoId,title:"Información",slug:"informacion",categoryId:"sections",mode:"blocks",html:"",htmlOrigin:"generated",css:"",js:"",extensions:[],blocks:[
          templateBlock("notice",{title:"Antes de asistir",text:"Añade los requisitos, horarios de acceso y recomendaciones importantes."},{x:8,y:40,width:84,height:150}),
          templateBlock("faq",{title:"Dudas frecuentes",items:[{title:"¿Cómo participo?",text:"Añade instrucciones."},{title:"¿Hay cambios de horario?",text:"Indica dónde se publicarán las actualizaciones."}]},{x:8,y:220,width:84,height:240})
        ]}
      ]
    };
  }
  if(name==="catalog"){
    const productsId=uuid(),faqId=uuid();
    return {
      siteName:"Catálogo",slug:"mi-catalogo",description:"Catálogo de artículos, recursos o servicios.",
      categories:[general,pagesGroup],homeTitle:"Inicio",
      homeBlocks:home("Catálogo de productos","Presenta tus artículos, colecciones o servicios con información clara.",[
        {title:"Colección principal",text:"Describe esta colección."},{title:"Novedades",text:"Destaca lo más reciente."},{title:"Soporte",text:"Explica cómo resolver dudas."}
      ],[templateBlock("pageLink",{label:"Ver catálogo",pageId:productsId},{x:8,y:620,width:38,height:70}),
         templateBlock("pageLink",{label:"Preguntas",pageId:faqId},{x:50,y:620,width:38,height:70})]),
      pages:[
        {id:productsId,title:"Catálogo",slug:"catalogo",categoryId:"sections",mode:"blocks",html:"",htmlOrigin:"generated",css:"",js:"",extensions:[],blocks:[
          templateBlock("heading",{title:"Todos los artículos",level:"h1"},{x:8,y:40,width:84,height:100}),
          templateBlock("cards",{title:"Colección",items:[{title:"Artículo uno",text:"Descripción, características y detalles."},{title:"Artículo dos",text:"Descripción, características y detalles."},{title:"Artículo tres",text:"Descripción, características y detalles."}]},{x:8,y:170,width:84,height:300})
        ]},
        {id:faqId,title:"Preguntas",slug:"preguntas",categoryId:"sections",mode:"blocks",html:"",htmlOrigin:"generated",css:"",js:"",extensions:[],blocks:[
          templateBlock("faq",{title:"Preguntas sobre el catálogo",items:[{title:"¿Cómo solicito información?",text:"Explica cómo contactar."},{title:"¿Dónde se encuentran los detalles?",text:"Añade los enlaces o información relevante."}]},{x:8,y:40,width:84,height:240})
        ]}
      ]
    };
  }
  const aboutId=uuid(),rulesId=uuid(),faqId=uuid();
  return {
    siteName:"Comunidad",slug:"mi-comunidad",description:"Portal de una comunidad.",
    categories:[general,pagesGroup],homeTitle:"Inicio",
    homeBlocks:home("Tu comunidad, a tu manera","Un espacio para presentar a tu comunidad, organizar recursos y mantener a todos informados.",[
      {title:"Comunidad",text:"Conoce a las personas y los espacios."},{title:"Actividades",text:"Descubre eventos y novedades."},{title:"Recursos",text:"Encuentra guías y herramientas."}
    ],[templateBlock("pageLink",{label:"Sobre nosotros",pageId:aboutId},{x:8,y:620,width:28,height:70}),
       templateBlock("pageLink",{label:"Normas",pageId:rulesId},{x:38,y:620,width:24,height:70}),
       templateBlock("pageLink",{label:"Preguntas",pageId:faqId},{x:64,y:620,width:28,height:70})]),
    pages:[
      {id:aboutId,title:"Sobre nosotros",slug:"sobre-nosotros",categoryId:"sections",mode:"blocks",html:"",htmlOrigin:"generated",css:"",js:"",extensions:[],blocks:[
        templateBlock("heading",{title:"Quiénes somos",level:"h1"},{x:8,y:40,width:84,height:100}),
        templateBlock("text",{title:"Nuestra historia",text:"Cuenta cómo nació la comunidad, qué valores la representan y qué pueden encontrar sus integrantes."},{x:8,y:170,width:84,height:150}),
        templateBlock("cards",{title:"Nuestros espacios",items:[{title:"Conversación",text:"Un lugar para compartir."},{title:"Creaciones",text:"Un espacio para mostrar proyectos."}]},{x:8,y:350,width:84,height:230})
      ]},
      {id:rulesId,title:"Normas",slug:"normas",categoryId:"sections",mode:"blocks",html:"",htmlOrigin:"generated",css:"",js:"",extensions:[],blocks:[
        templateBlock("heading",{title:"Normas de convivencia",level:"h1"},{x:8,y:40,width:84,height:100}),
        templateBlock("list",{title:"Reglas principales",items:[{text:"Respeta a todas las personas."},{text:"Cuida la privacidad y los datos personales."},{text:"Evita spam y publicidad no autorizada."},{text:"Utiliza cada canal para su propósito."},{text:"Pide ayuda mediante los canales de soporte."}]},{x:8,y:170,width:84,height:270})
      ]},
      {id:faqId,title:"Preguntas",slug:"preguntas",categoryId:"sections",mode:"blocks",html:"",htmlOrigin:"generated",css:"",js:"",extensions:[],blocks:[
        templateBlock("faq",{title:"Preguntas de la comunidad",items:[{title:"¿Cómo me presento?",text:"Indica el canal destinado a presentaciones."},{title:"¿Cómo recibo ayuda?",text:"Explica cómo abrir una solicitud."},{title:"¿Cómo propongo una idea?",text:"Indica dónde se reciben sugerencias."}]},{x:8,y:40,width:84,height:280})
      ]}
    ]
  };
}

function applySiteTemplate() {
  const name=$("site-template").value;
  const template=createSiteTemplate(name);
  const hasExistingContent=Boolean(state.projectId||state.dirty||state.pages.length||state.home?.blocks?.length||state.home?.html);
  if(hasExistingContent&&!window.confirm("Aplicar esta plantilla reemplazará las páginas y el contenido actual de este proyecto. El cambio se guardará cuando pulses Guardar. ¿Quieres continuar?"))return;
  state.home={id:"home",title:template.homeTitle,slug:"",categoryId:"general",mode:"blocks",html:"",htmlOrigin:"generated",css:"",js:"",blocks:template.homeBlocks,extensions:[]};
  state.pages=template.pages;
  state.categories=template.categories;
  state.activePageId="home";state.selectedBlock=-1;state.canvasTarget=null;
  $("project-title").value=template.siteName;
  $("project-slug").value=template.slug;$("project-slug").dataset.edited="true";
  $("project-description").value=template.description;
  refreshPages();loadEditor();markDirty();
  status("Plantilla aplicada. Puedes editar, mover y personalizar todas sus páginas antes de publicar.");
}

function newProject() {
  state.projectId="";
  state.home={id:"home",title:"Inicio",slug:"",categoryId:"general",mode:"blocks",html:"",htmlOrigin:"generated",css:"",js:"",blocks:starterBlocks(),extensions:[]};
  state.pages=[];
  state.categories=[{id:"general",name:"General",slug:"general"}];
  state.activePageId="home";
  state.environment={public:{},private:{}};
  state.database={enabled:false,provider:"discord-json",collections:[]};
  state.theme={...state.theme};
  $("project-title").value="Mi primer sitio";
  $("project-slug").value="mi-primer-sitio";
  $("project-description").value="";$("project-favicon").value="";$("project-logo").value="";
  state.selectedBlock=-1;state.canvasTarget=null;state.dirty=true;
  setPublishedUrl("");setPlannedUrl("");renderStudioLinks(null);
  $("publish-status").textContent="Borrador sin guardar.";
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
  const active=activePage();if(active)active.blocks=stateBlocks();
  const pagePayload=page=>({...page,mode:page.mode==="html"?"html":"blocks",html:String(page.html||""),htmlOrigin:page.htmlOrigin==="generated"?"generated":"imported",css:String(page.css||""),js:String(page.js||""),blocks:Array.isArray(page.blocks)?page.blocks:[],extensions:Array.isArray(page.extensions)?page.extensions:[]});
  const home=pagePayload(state.home);
  return {
    title:$("project-title").value.trim()||"Mi sitio",slug:cleanSlug($("project-slug").value)||"mi-sitio",description:$("project-description").value.trim(),faviconUrl:$("project-favicon").value.trim(),logoUrl:$("project-logo").value.trim(),
    homePageTitle:state.home.title||"Inicio",mode:home.mode,html:home.html,htmlOrigin:home.htmlOrigin,css:home.css,js:home.js,blocks:home.blocks,extensions:home.extensions,
    pages:state.pages.map(pagePayload),categories:structuredClone(state.categories),theme:state.theme,environment:state.environment,database:state.database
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
  const required=Math.max(0,Number(access.requiredInvites)||0);
  if(required===0){
    $("invite-progress").textContent="Acceso gratuito";
    $("invite-remaining").textContent="Sin cuota";
    $("invite-progress-fill").style.width="100%";
  }else{
    const remaining=Math.max(0,required-invited);
    $("invite-progress").textContent=invited+" de "+required+" invitaciones";
    $("invite-remaining").textContent=remaining?("Faltan "+remaining):"Requisito completado";
    $("invite-progress-fill").style.width=Math.min(100,invited/required*100)+"%";
  }
  $("invite-gate-detail").textContent=access.reason||"No se requiere invitar a otras personas para usar el editor.";
  const link=$("invite-server-link");
  if(access.inviteUrl){
    link.href=access.inviteUrl;
    link.hidden=false;
    $("invite-server-help").textContent="Usa el enlace para entrar al servidor oficial de Bixie.";
  }else{
    link.hidden=true;
    $("invite-server-help").textContent="No necesitas invitar a otras personas. Comprueba que Bixie siga instalada en el servidor seleccionado y vuelve a intentarlo.";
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
    $("invite-status").textContent=result.access?.reason||"No se pudo verificar el acceso al Studio.";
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
  const value=String(raw||"").trim();
  if(!value)return "";
  const safe=importedReference(value,baseUrl,false);
  return safe.startsWith("https://")?safe:"";
}
function importedReference(raw,baseUrl="",keepRelative=false) {
  const value=String(raw||"").trim();if(!value)return "";
  if(/^(?:javascript|vbscript):/i.test(value))return "";
  if(/^(?:#|mailto:|tel:|sms:)/i.test(value))return value;
  if(/^data:image\/(?:png|jpeg|gif|webp|avif);base64,/i.test(value))return value.length<=260000?value:"";
  try {
    const url=new URL(value,baseUrl||"https://bixie-import.invalid/");
    if(url.protocol==="https:"&&url.hostname!=="bixie-import.invalid"&&!url.username&&!url.password)return url.href;
    if(keepRelative&&url.hostname==="bixie-import.invalid"&&!/^[a-z][a-z0-9+.-]*:/i.test(value))return value.slice(0,1200);
    return "";
  } catch { return keepRelative&&!/^[a-z][a-z0-9+.-]*:/i.test(value)?value.slice(0,1200):""; }
}
function rewriteImportedCss(css,baseUrl="") {
  let value=String(css||"").replace(/expression\s*\([^)]*\)/gi,"");
  value=value.replace(/@import\s+(["'])([^"']+)\1/gi,(match,quote,url)=>{const safe=importedReference(url,baseUrl,false);return safe?"@import "+quote+safe+quote:"";});
  return value.replace(/url\(\s*(["']?)(.*?)\1\s*\)/gi,(match,quote,url)=>{
    const safe=importedReference(url,baseUrl,true);return safe?"url("+quote+safe+quote+")":"url('')";
  }).slice(0,160000);
}
function rewriteImportedSrcset(value,baseUrl) {
  return String(value||"").split(",").map(candidate=>{
    const parts=candidate.trim().split(/\s+/);if(!parts[0])return "";
    const safe=importedReference(parts.shift(),baseUrl,true);return safe?[safe,...parts].join(" "):"";
  }).filter(Boolean).join(", ").slice(0,5000);
}
function importedDirectText(element,max=1400) {
  return [...(element?.childNodes||[])]
    .filter(node=>node.nodeType===Node.TEXT_NODE)
    .map(node=>String(node.textContent||"").trim())
    .filter(Boolean).join(" ").replace(/\s+/g," ").slice(0,max);
}
function htmlToBlocks(source,baseUrlOverride="") {
  const doc=new DOMParser().parseFromString(String(source||""),"text/html");
  const baseUrl=doc.querySelector("base[href]")?.getAttribute("href")||baseUrlOverride||"";
  const blocks=[],consumed=new WeakSet();
  const add=block=>{if(block&&blocks.length<80)blocks.push({id:uuid(),...block});};
  const markConsumed=node=>{
    if(!node||node.nodeType!==Node.ELEMENT_NODE)return;
    consumed.add(node);
    node.querySelectorAll("*").forEach(child=>consumed.add(child));
  };
  const cardItem=node=>{
    const titleNode=node.querySelector(".category-title,h3,h4,strong,code,.role-title");
    const title=importedHtmlText(titleNode,120)||"Elemento";
    const clone=node.cloneNode(true);
    clone.querySelectorAll(".category-title,h3,h4,strong,code,.role-title,.copybar,button").forEach(item=>item.remove());
    const text=importedHtmlText(clone,800);
    const urlNode=node.querySelector("a[href]");
    const url=urlNode?importedHtmlUrl(urlNode.getAttribute("href"),baseUrl):"";
    const imageNode=node.querySelector("img[src]");
    const src=imageNode?importedHtmlUrl(imageNode.getAttribute("src"),baseUrl):"";
    return {title,text,url,src,alt:String(imageNode?.getAttribute("alt")||"").slice(0,180)};
  };
  for(const group of [...doc.body.querySelectorAll(".grid,.roles")]){
    const children=[...group.children].filter(node=>!node.hidden);
    if(!children.length)continue;
    const section=group.closest("section");
    const sectionTitle=importedHtmlText(section?.querySelector(".section-head h2,h2"),100);
    const items=children.map(cardItem).filter(item=>item.title||item.text||item.src);
    for(let offset=0;offset<items.length&&blocks.length<80;offset+=16){
      const part=items.slice(offset,offset+16);
      add({
        type:"cards",
        title:sectionTitle+(items.length>16?" · "+(Math.floor(offset/16)+1):""),
        items:part
      });
    }
    markConsumed(group);
  }
  const selector="h1,h2,h3,h4,h5,h6,p,a[href],button,img[src],hr,blockquote,ul,ol,video,table,pre,main,section,article,header,footer,div";
  const renderable="h1,h2,h3,h4,h5,h6,p,a[href],button,img[src],hr,blockquote,ul,ol,video,table,pre";
  const elements=[...doc.body.querySelectorAll(selector)].filter(element=>{
    if(consumed.has(element)||element.closest(".grid,.roles"))return false;
    if(element.closest("script,style,template,noscript,[hidden],[aria-hidden='true']"))return false;
    if(element.matches("a")&&element.closest("p,h1,h2,h3,h4,h5,h6,li,blockquote"))return false;
    if(element.matches("li")&&element.closest("ul,ol"))return false;
    return true;
  }).slice(0,320);
  for(const element of elements){
    if(blocks.length>=80)break;
    const tag=element.tagName;
    let block=null;
    if(/^H[1-6]$/.test(tag)){
      const text=importedHtmlText(element,1200);
      if(text)block={type:"heading",title:text,level:tag.toLowerCase()};
    }else if(tag==="P"){
      const text=importedHtmlText(element,4000);
      if(text)block={type:"text",text};
    }else if(tag==="A"){
      const text=importedHtmlText(element,700);
      const url=importedHtmlUrl(element.getAttribute("href"),baseUrl);
      if(text)block=url
        ?{type:"button",label:text.slice(0,90),url}
        :{type:"text",text};
    }else if(tag==="BUTTON"){
      const text=importedHtmlText(element,90);
      if(text)block={type:"button",label:text,url:""};
    }else if(tag==="IMG"){
      const src=importedHtmlUrl(element.getAttribute("src"),baseUrl);
      if(src)block={type:"image",src,alt:String(element.getAttribute("alt")||"").slice(0,180)};
    }else if(tag==="HR"){
      block={type:"divider"};
    }else if(tag==="BLOCKQUOTE"){
      const text=importedHtmlText(element,2000);
      if(text)block={type:"quote",text,author:String(element.getAttribute("cite")||"").slice(0,120)};
    }else if(tag==="UL"||tag==="OL"){
      const items=[...element.querySelectorAll(":scope > li")].slice(0,16).map(item=>({text:importedHtmlText(item,700)})).filter(item=>item.text);
      if(items.length)block={type:"list",title:"",items};
    }else if(tag==="VIDEO"){
      const source=element.querySelector("source[src]")?.getAttribute("src")||element.getAttribute("src");
      const src=importedHtmlUrl(source,baseUrl);
      if(src)block={type:"video",src,poster:importedHtmlUrl(element.getAttribute("poster"),baseUrl),caption:String(element.getAttribute("aria-label")||"").slice(0,180)};
    }else if(tag==="TABLE"){
      const items=[...element.querySelectorAll("tr")].slice(0,16).map(row=>({
        text:[...row.querySelectorAll("th,td")].map(cell=>importedHtmlText(cell,220)).filter(Boolean).join(" · ")
      })).filter(item=>item.text);
      if(items.length)block={type:"list",title:"Tabla importada",items};
    }else if(tag==="PRE"){
      const text=String(element.textContent||"").replace(/\r/g,"").trim().slice(0,5000);
      if(text)block={type:"text",title:"Código o contenido",text};
    }else{
      const container=["MAIN","SECTION","ARTICLE","HEADER","FOOTER","DIV"].includes(tag);
      if(container){
        const direct=importedDirectText(element);
        const hasRenderable=Boolean(element.querySelector(renderable));
        const hasNestedContainer=Boolean(element.querySelector("main,section,article,header,footer,div"));
        const text=direct||(hasRenderable||hasNestedContainer?"":importedHtmlText(element));
        if(text)block={type:"text",text};
      }
    }
    add(block);
  }
  if(!blocks.length){
    const bodyText=importedHtmlText(doc.body,5000);
    if(bodyText)add({type:"text",text:bodyText});
  }
  let y=40;
  for(const block of blocks){
    const sizes={
      button:{width:28,height:72},image:{width:56,height:210},video:{width:70,height:220},
      divider:{width:84,height:44},heading:{width:84,height:100},list:{width:70,height:180},
      cards:{width:84,height:300},quote:{width:65,height:120},text:{width:70,height:130}
    };
    const size=sizes[block.type]||{width:84,height:120};
    block.layout={x:8,y,width:size.width,height:size.height};
    y+=size.height+18;
  }
  return blocks;
}
function importedHtmlStyles(doc,baseUrl="") {
  return [...doc.querySelectorAll("style")].map(node=>{
    const css=rewriteImportedCss(node.textContent||"",baseUrl);
    const media=String(node.getAttribute("media")||"").trim();
    return media?"@media "+media+"{"+css+"}":css;
  }).filter(Boolean).join("\n").slice(0,220000);
}
function importedHtmlScripts(doc) {
  return [...doc.querySelectorAll("script:not([src])")].filter(node=>{
    const type=String(node.getAttribute("type")||"").trim().toLowerCase();
    return !type||type==="text/javascript"||type==="application/javascript";
  }).map(node=>node.textContent||"").filter(Boolean).join("\n;\n").slice(0,220000);
}
function setProject(project) {
  state.projectId=project.id;
  const homeMode=project.mode==="html"?"html":"blocks";
  const homeBlocks=Array.isArray(project.blocks)&&project.blocks.length?structuredClone(project.blocks):(homeMode==="html"?htmlToBlocks(project.html):starterBlocks());
  state.home={id:"home",title:project.homePageTitle||"Inicio",slug:project.slug||"",categoryId:"general",mode:homeMode,html:project.html||"",htmlOrigin:project.htmlOrigin||(project.html?"imported":"generated"),css:project.css||"",js:project.js||"",blocks:homeBlocks,extensions:structuredClone(project.extensions||[])};
  state.pages=Array.isArray(project.pages)?structuredClone(project.pages):[];
  state.categories=Array.isArray(project.categories)&&project.categories.length?structuredClone(project.categories):[{id:"general",name:"General",slug:"general"}];
  for(const page of state.pages){page.mode=page.mode==="html"?"html":"blocks";page.htmlOrigin=page.htmlOrigin||(page.html?"imported":"generated");if(!Array.isArray(page.blocks))page.blocks=[];if(!page.blocks.length&&page.mode==="html")page.blocks=htmlToBlocks(page.html);}
  $("project-favicon").value=project.faviconUrl||"";$("project-logo").value=project.logoUrl||"";
  state.activePageId="home";state.selectedBlock=-1;state.canvasTarget=null;
  state.theme={...state.theme,...(project.theme||{})};
  state.environment=project.environment||{public:{},private:{}};
  state.database=project.database||{enabled:false,provider:"discord-json",collections:[]};
  $("project-title").value=project.title||"Mi sitio";$("project-slug").value=project.slug||cleanSlug(project.title);$("project-description").value=project.description||"";
  ensureLayouts(state.home);state.pages.forEach(ensureLayouts);
  loadEditor();state.dirty=false;setSaveState(project.published?"Publicado":"Guardado");
  $("project-publish").disabled=false;$("project-unpublish").disabled=!project.published;
  const publicUrl=project.shortUrl||project.canonicalUrl||"";
  setPlannedUrl(publicUrl,Boolean(project.published));
  setPublishedUrl(project.published?publicUrl:"");
  $("publish-status").textContent=project.published
    ?"Publicado · enlace activo."
    :publicUrl?"Borrador privado · dirección prevista generada.":"Borrador privado · guarda para generar la dirección.";
  renderStudioLinks(project);
}
function refreshPages() {
  const select=$("page-list");select.replaceChildren();
  const home=document.createElement("option");home.value="home";home.textContent="⌂  "+(state.home?.title||"Inicio");select.append(home);
  for(const page of state.pages){
    const category=state.categories.find(item=>item.id===page.categoryId)?.name||"General";
    const option=document.createElement("option");option.value=page.id;option.textContent=page.title+" · "+category+" · /"+page.slug;select.append(option);
  }
  select.value=state.activePageId;
  renderPageCategories();
  renderPageMetadata();
}

function renderPageMetadata() {
  const page=activePage();
  const isHome=state.activePageId==="home";
  $("page-title").value=page?.title||"";
  $("page-title").disabled=!page;
  $("page-slug").value=isHome?($("project-slug").value||""):page?.slug||"";
  $("page-slug").disabled=isHome||!page;
  $("page-slug-help").textContent=isHome
    ?"La página Inicio utiliza la dirección principal del sitio."
    :"Esta página se publicará dentro del enlace principal del sitio.";
}

function updateActivePageSlug() {
  const page=activePage();if(!page||state.activePageId==="home")return;
  const slug=cleanSlug($("page-slug").value);
  if(!slug){status("La dirección debe tener letras o números.",true);renderPageMetadata();return;}
  const used=new Set([cleanSlug($("project-slug").value),...state.pages.filter(item=>item.id!==page.id).map(item=>item.slug)]);
  if(used.has(slug)){status("Otra página ya utiliza esa dirección. Elige una diferente.",true);renderPageMetadata();return;}
  page.slug=slug;$("page-slug").value=slug;refreshPages();markDirty();schedulePreview();
  status("Dirección de página actualizada. Guarda para confirmar el cambio.");
}

function renderPageCategories() {
  const select=$("page-category");if(!select)return;
  select.replaceChildren();
  if(!state.categories.length)state.categories=[{id:"general",name:"General",slug:"general"}];
  if(!state.categories.some(category=>category.id==="general"))state.categories.unshift({id:"general",name:"General",slug:"general"});
  for(const category of state.categories){
    const option=document.createElement("option");option.value=category.id;option.textContent=category.name;select.append(option);
  }
  const page=activePage();
  if(page&&!state.categories.some(category=>category.id===page.categoryId))page.categoryId=state.categories[0].id;
  select.value=page?.categoryId||state.categories[0].id;
  const isHome=state.activePageId==="home";
  $("page-duplicate").disabled=!page;
  $("page-delete").disabled=isHome;
  $("category-rename").disabled=!state.categories.length;
  $("category-delete").disabled=state.categories.length<=1||select.value==="general";
}

function addPageCategory() {
  const name=window.prompt("Nombre del grupo de navegación:","Nuevo grupo");
  if(!name?.trim())return;
  if(state.categories.length>=20){status("Puedes crear hasta 20 grupos de páginas.",true);return;}
  const title=name.trim().slice(0,42);
  if(state.categories.some(item=>item.name.toLocaleLowerCase("es")===title.toLocaleLowerCase("es"))){status("Ya existe un grupo con ese nombre.",true);return;}
  const id=uuid();
  state.categories.push({id,name:title,slug:cleanSlug(title)||"grupo"});
  const page=activePage();if(page)page.categoryId=id;
  refreshPages();markDirty();status("Grupo de páginas creado.");
}

function renamePageCategory() {
  const id=$("page-category").value,category=state.categories.find(item=>item.id===id);
  if(!category)return;
  const name=window.prompt("Nuevo nombre del grupo:",category.name);
  if(!name?.trim())return;
  const title=name.trim().slice(0,42);
  if(state.categories.some(item=>item.id!==id&&item.name.toLocaleLowerCase("es")===title.toLocaleLowerCase("es"))){status("Ya existe otro grupo con ese nombre.",true);return;}
  category.name=title;category.slug=cleanSlug(title)||"grupo";
  refreshPages();markDirty();status("Grupo actualizado.");
}

function deletePageCategory() {
  const id=$("page-category").value;
  if(!id||id==="general")return;
  const category=state.categories.find(item=>item.id===id);
  if(!category||!window.confirm("¿Eliminar el grupo «"+category.name+"»? Sus páginas pasarán a General."))return;
  for(const page of [state.home,...state.pages])if(page?.categoryId===id)page.categoryId="general";
  state.categories=state.categories.filter(item=>item.id!==id);
  refreshPages();markDirty();status("Grupo eliminado. Las páginas se conservaron en General.");
}
function blocksToHtml(blocks,title="Mi página") {
  const esc=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
  const safeUrl=value=>{try{const url=new URL(String(value||""));return url.protocol==="https:"?url.href:"";}catch{return "";}};
  const render=block=>{
    const t=esc(block.text||"");
    if(block.type==="heading")return "<h2>"+esc(block.title)+"</h2>";
    if(block.type==="text")return "<p>"+t+"</p>";
    if(block.type==="hero")return "<header><small>"+esc(block.eyebrow)+"</small><h1>"+esc(block.title)+"</h1><p>"+t+"</p></header>";
    if(block.type==="button"&&safeUrl(block.url))return "<p><a href=\""+esc(safeUrl(block.url))+"\">"+esc(block.label)+"</a></p>";
    if(block.type==="image"&&safeUrl(block.src))return "<figure><img src=\""+esc(safeUrl(block.src))+"\" alt=\""+esc(block.alt)+"\"><figcaption>"+esc(block.caption)+"</figcaption></figure>";
    if(block.type==="video"&&safeUrl(block.src))return "<video controls src=\""+esc(safeUrl(block.src))+"\"></video>";
    if(block.type==="notice")return "<aside><strong>"+esc(block.title)+"</strong><p>"+t+"</p></aside>";
    if(block.type==="quote")return "<blockquote><p>"+t+"</p><cite>"+esc(block.author)+"</cite></blockquote>";
    if(block.type==="list")return "<section><h2>"+esc(block.title)+"</h2><ul>"+(block.items||[]).map(x=>"<li>"+esc(x.text||x.title)+"</li>").join("")+"</ul></section>";
    if(["faq","accordion"].includes(block.type))return "<section><h2>"+esc(block.title)+"</h2>"+(block.items||[]).map(x=>"<details><summary>"+esc(x.title)+"</summary><p>"+esc(x.text)+"</p></details>").join("")+"</section>";
    if(["cards","columns"].includes(block.type))return "<section><h2>"+esc(block.title)+"</h2>"+(block.items||[]).map(x=>{
      const image=block.type==="cards"&&safeUrl(x.src)?'<img loading="lazy" src="'+esc(safeUrl(x.src))+'" alt="'+esc(x.alt||x.title)+'">':"";
      const link=block.type==="cards"&&safeUrl(x.url)?'<a href="'+esc(safeUrl(x.url))+'">Ver más</a>':"";
      return "<article>"+image+"<h3>"+esc(x.title)+"</h3><p>"+esc(x.text)+"</p>"+link+"</article>";
    }).join("")+"</section>";
    if(block.type==="gallery")return "<section><h2>"+esc(block.title)+"</h2>"+(block.items||[]).filter(x=>safeUrl(x.src)).map(x=>"<img src=\""+esc(safeUrl(x.src))+"\" alt=\""+esc(x.alt)+"\">").join("")+"</section>";
    if(block.type==="cta")return "<section><h2>"+esc(block.title)+"</h2><p>"+t+"</p></section>";
    if(block.type==="stat")return "<p><strong>"+esc(block.value)+"</strong> "+esc(block.label)+"</p>";
    if(block.type==="pageLink")return "<p><a href=\"#"+esc(block.pageId)+"\">"+esc(block.label)+"</a></p>";
    if(block.type==="timeline")return "<section><h2>"+esc(block.title)+"</h2><ol>"+(block.items||[]).map(x=>"<li>"+esc(x.date)+" · "+esc(x.title)+" · "+esc(x.text)+"</li>").join("")+"</ol></section>";
    if(block.type==="testimonials")return "<section><h2>"+esc(block.title)+"</h2>"+(block.items||[]).map(x=>"<blockquote>"+esc(x.text)+"<cite>"+esc(x.author)+" · "+esc(x.role)+"</cite></blockquote>").join("")+"</section>";
    if(block.type==="footer")return "<footer>"+t+"</footer>";
    if(block.type==="divider")return "<hr>";
    if(block.type==="spacer")return "<div style=\"height:64px\"></div>";
    return "";
  };
  return "<!doctype html><html lang=\"es\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>"+esc(title)+"</title></head><body><main>"+(blocks||[]).map(render).join("\n")+"</main></body></html>";
}
function renderModeUI() {
  const page=activePage(),codeMode=page?.mode==="html";
  $("page-mode").value=codeMode?"html":"blocks";
  $("stage").classList.toggle("code-mode",codeMode);
  $("block-tools").hidden=codeMode;$("object-list").hidden=codeMode;
  $("preview-frame-wrap").hidden=false;$("code-editor").hidden=!codeMode;
  $("inspector-empty").hidden=codeMode||state.selectedBlock>=0;
  $("inspector-fields").hidden=codeMode||state.selectedBlock<0;
  if(codeMode)activateCodeTab(state.codeTab||"html");
}
function loadEditor() {
  refreshPages();const page=activePage();
  $("stage-title").textContent=(page?.title||"Inicio")+(page?.mode==="html"?" · editando código":" · arrastra los objetos para colocarlos");
  $("code-html").value=page?.html||"";$("code-css").value=page?.css||"";$("code-js").value=page?.js||"";
  refreshCodeEditor();
  renderObjects();renderInspector();renderModeUI();renderInstalledExtensions();renderEnvironment();schedulePreview();
  $("project-save").disabled=false;$("project-publish").disabled=!state.projectId;
}
function changePage(id) {
  if(id!=="home"&&!state.pages.some(page=>page.id===id))return;
  state.activePageId=id;state.selectedBlock=-1;state.canvasTarget=null;refreshPages();loadEditor();
}
function changePageMode(mode) {
  const page=activePage();if(!page)return;
  const hasSourceHtml=Boolean(String(page.html||"").trim());
  if(mode==="html"&&page.mode!=="html"){
    if(page.htmlOrigin!=="imported"||!hasSourceHtml){
      page.html=blocksToHtml(page.blocks||[],page.title||$("project-title").value||"Mi página");
      page.htmlOrigin="generated";
    }
    page.mode="html";
  }else if(mode==="blocks"&&page.mode!=="blocks"){
    const parsed=htmlToBlocks(page.html||"");if(!parsed.length){$("page-mode").value="html";status("No encontré contenido que pueda convertirse a bloques. El documento original se conservó.",true);return;}
    page.blocks=parsed;page.mode="blocks";ensureLayouts(page);
  }
  state.selectedBlock=-1;loadEditor();markDirty();
  status(mode==="html"
    ? (page.htmlOrigin==="imported"?"Se abrió el HTML importado. La conversión visual es independiente y el archivo original se conserva.":"Código generado desde los bloques visuales actualizados.")
    : "Editor visual activado. Puedes organizar los bloques; el HTML importado original se conserva como respaldo separado.");
}
function activateCodeTab(key) {
  if(!["html","css","js"].includes(key))key="html";
  state.codeTab=key;
  for(const button of document.querySelectorAll("[data-code-tab]")){
    const active=button.dataset.codeTab===key;
    button.classList.toggle("active",active);button.setAttribute("aria-pressed",String(active));
  }
  for(const pane of document.querySelectorAll("[data-code-pane]"))pane.hidden=pane.dataset.codePane!==key;
  updateCodeCursor("code-"+key);
}

function updateCodeGutter(id) {
  const editor=$(id),gutter=document.querySelector('[data-code-gutter="'+id+'"]');
  if(!editor||!gutter)return;
  const count=Math.max(1,editor.value.split("\n").length);
  gutter.textContent=Array.from({length:count},(_,index)=>String(index+1)).join("\n");
  gutter.scrollTop=editor.scrollTop;
}

function updateCodeCursor(id) {
  const editor=$(id);if(!editor)return;
  const before=editor.value.slice(0,editor.selectionStart||0);
  const line=before.split("\n").length;
  const lastBreak=before.lastIndexOf("\n");
  const column=before.length-lastBreak;
  const language=id==="code-css"?"CSS":id==="code-js"?"JavaScript":"HTML";
  $("code-caret-status").textContent=language+" · Línea "+line+", columna "+column;
}

function refreshCodeEditor() {
  for(const id of ["code-html","code-css","code-js"])updateCodeGutter(id);
  activateCodeTab(state.codeTab||"html");
}

function insertCodeText(editor,text) {
  const start=editor.selectionStart,end=editor.selectionEnd;
  editor.setRangeText(text,start,end,"end");
  editor.dispatchEvent(new Event("input",{bubbles:true}));
}

function bindCodeEditor() {
  for(const [id,key] of [["code-html","html"],["code-css","css"],["code-js","js"]]){
    const editor=$(id);
    editor.addEventListener("input",()=>{
      const page=activePage();if(!page)return;
      page[key]=editor.value;markDirty();updateCodeGutter(id);updateCodeCursor(id);
      $("code-preview-status").textContent="Cambios pendientes de vista previa…";
      schedulePreview();
    });
    editor.addEventListener("scroll",()=>{const gutter=document.querySelector('[data-code-gutter="'+id+'"]');if(gutter)gutter.scrollTop=editor.scrollTop;});
    editor.addEventListener("click",()=>updateCodeCursor(id));
    editor.addEventListener("keyup",()=>updateCodeCursor(id));
    editor.addEventListener("keydown",event=>{
      if(event.key==="Tab"){
        event.preventDefault();insertCodeText(editor,"  ");updateCodeCursor(id);
      }else if(event.key==="Enter"){
        const before=editor.value.slice(0,editor.selectionStart||0);
        const currentLine=before.split("\n").at(-1)||"";
        const indent=currentLine.match(/^\s*/)?.[0]||"";
        if(indent){event.preventDefault();insertCodeText(editor,"\n"+indent);updateCodeCursor(id);}
      }
    });
  }
}
function addObject(type) {
  if(activePage()?.mode==="html"){status("Cambia el modo de esta página a Visual para añadir bloques.",true);return;}
  const blocks=stateBlocks();if(blocks.length>=80){status("Esta página ya tiene 80 objetos.",true);return;}
  const block=createBlock(type,blocks.length);blocks.push(block);state.selectedBlock=blocks.length-1;
  renderObjects();renderInspector();renderModeUI();markDirty();schedulePreview();status(labels[type]+" añadido. Arrástralo en el lienzo para colocarlo.");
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
function addBlockStyleProperty(host,label,key,value,{type="color",min=0,max=80,step=1,select=null}={}) {
  const wrap=document.createElement("label");wrap.className="property-field block-style-field";
  wrap.append(document.createTextNode(label));
  const input=document.createElement(type==="checkbox"?"input":"input");
  input.type=type;
  if(type==="range"){input.min=String(min);input.max=String(max);input.step=String(step);input.value=String(value);}
  else if(type==="checkbox")input.checked=Boolean(value);
  else if(type==="select"){
    for(const [optionValue,optionText] of select||[]){
      const option=document.createElement("option");option.value=optionValue;option.textContent=optionText;input.append(option);
    }
    input.value=value;
  }else input.value=value;
  input.addEventListener("input",()=>{
    const block=stateBlocks()[state.selectedBlock];if(!block)return;
    block.style=block.style||{};
    block.style[key]=type==="range"?Number(input.value):type==="checkbox"?input.checked:input.value;
    markDirty();schedulePreview();
  });
  wrap.append(input);host.append(wrap);
}

function renderInspector() {
  const block=stateBlocks()[state.selectedBlock],empty=$("inspector-empty"),fields=$("inspector-fields"),codeMode=activePage()?.mode==="html";
  empty.hidden=codeMode||Boolean(block);fields.hidden=codeMode||!block;if(codeMode||!block)return;
  $("selected-type").textContent=(labels[block.type]||"OBJETO").toUpperCase();$("selected-name").textContent=summary(block);
  const host=$("content-properties");host.replaceChildren();
  if(block.type==="heading"){addProperty(host,"Texto del título","title",block.title);addProperty(host,"Nivel","level",block.level,{select:[["h1","Grande"],["h2","Mediano"],["h3","Pequeño"],["h4","Muy pequeño"]]});}
  else if(block.type==="text"){addProperty(host,"Subtítulo opcional","title",block.title);addProperty(host,"Contenido","text",block.text,{multiline:true});}
  else if(block.type==="button"){addProperty(host,"Texto del botón","label",block.label);addProperty(host,"Enlace HTTPS","url",block.url,{url:true});}
  else if(block.type==="image"){addProperty(host,"URL de la imagen","src",block.src,{url:true});addProperty(host,"Texto alternativo","alt",block.alt);addProperty(host,"Descripción","caption",block.caption);}
  else if(block.type==="video"){addProperty(host,"URL del vídeo HTTPS","src",block.src,{url:true});addProperty(host,"Imagen de portada HTTPS","poster",block.poster,{url:true});addProperty(host,"Descripción","caption",block.caption);}
  else if(block.type==="hero"){addProperty(host,"Texto pequeño","eyebrow",block.eyebrow);addProperty(host,"Título","title",block.title);addProperty(host,"Descripción","text",block.text,{multiline:true});addProperty(host,"Texto del botón","buttonText",block.buttonText);addProperty(host,"Enlace","buttonUrl",block.buttonUrl,{url:true});}
  else if(block.type==="notice"){addProperty(host,"Título","title",block.title);addProperty(host,"Texto","text",block.text,{multiline:true});}
  else if(block.type==="quote"){addProperty(host,"Cita","text",block.text,{multiline:true});addProperty(host,"Autor","author",block.author);}
  else if(["faq","accordion","list","cards","gallery","columns","timeline","testimonials"].includes(block.type)){addProperty(host,"Título","title",block.title);addProperty(host,"Elementos (JSON)","items",JSON.stringify(block.items||[],null,2),{multiline:true});}
  else if(block.type==="cta"){addProperty(host,"Título","title",block.title);addProperty(host,"Descripción","text",block.text,{multiline:true});addProperty(host,"Texto del botón","buttonText",block.buttonText);addProperty(host,"Enlace HTTPS","buttonUrl",block.buttonUrl,{url:true});}
  else if(block.type==="stat"){addProperty(host,"Valor","value",block.value);addProperty(host,"Etiqueta","label",block.label);}
  else if(block.type==="pageLink"){addProperty(host,"Texto del enlace","label",block.label);addProperty(host,"Página de destino","pageId",block.pageId,{select:[["","Elige una página"],...state.pages.map(page=>[page.id,page.title])]});}
  else if(block.type==="footer"){addProperty(host,"Texto del pie","text",block.text,{multiline:true});}
  else {const note=document.createElement("p");note.className="muted";note.textContent="Ajusta su posición y tamaño desde el panel inferior.";host.append(note);}
  const design=document.createElement("details");design.className="block-style-editor";
  const summaryNode=document.createElement("summary");summaryNode.textContent="Diseño de este objeto";design.append(summaryNode);
  const designBody=document.createElement("div");designBody.className="block-style-grid";
  const style=block.style||{};
  addBlockStyleProperty(designBody,"Fondo","backgroundColor",style.backgroundColor||"#24234b");
  addBlockStyleProperty(designBody,"Texto","textColor",style.textColor||"#f5f1fb");
  addBlockStyleProperty(designBody,"Color de acento","accentColor",style.accentColor||"#a99af3");
  addBlockStyleProperty(designBody,"Borde","borderColor",style.borderColor||"#9a8be5");
  addBlockStyleProperty(designBody,"Alineación","textAlign",style.textAlign||"left",{type:"select",select:[["left","Izquierda"],["center","Centro"],["right","Derecha"]]});
  addBlockStyleProperty(designBody,"Tamaño del texto","fontSize",style.fontSize??16,{type:"range",min:10,max:56,step:1});
  addBlockStyleProperty(designBody,"Espaciado","padding",style.padding??18,{type:"range",min:0,max:80,step:2});
  addBlockStyleProperty(designBody,"Redondeo","radius",style.radius??12,{type:"range",min:0,max:50,step:1});
  addBlockStyleProperty(designBody,"Grosor del borde","borderWidth",style.borderWidth??0,{type:"range",min:0,max:10,step:1});
  addBlockStyleProperty(designBody,"Sombra","shadow",style.shadow??false,{type:"checkbox"});
  const reset=document.createElement("button");reset.type="button";reset.className="quiet-button block-style-reset";reset.textContent="Restablecer diseño";
  reset.addEventListener("click",()=>{delete block.style;renderInspector();markDirty();schedulePreview();});
  designBody.append(reset);design.append(designBody);host.append(design);
  const layout=block.layout||{x:8,y:40,width:84,height:120};
  for(const [id,key] of [["object-x","x"],["object-y","y"],["object-width","width"],["object-height","height"]])$(id).value=layout[key];
}
function summary(block){return block.title||block.text||block.label||block.value||block.author||labels[block.type]||"Objeto";}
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
function schedulePreview(){
  clearTimeout(state.previewTimer);
  if(activePage()?.mode==="html")$("code-preview-status").textContent="Actualizando en breve…";
  state.previewTimer=setTimeout(()=>updatePreview().catch(error=>{
    if(activePage()?.mode==="html")$("code-preview-status").textContent="Error en la vista previa";
    status(error.message,true);
  }),activePage()?.mode==="html"?650:320);
}
async function updatePreview() {
  if(!state.guildId)return;
  const sequence=++state.previewSequence;
  const result=await $api("/api/page-builder/preview",{method:"POST",body:JSON.stringify({guildId:state.guildId,pageId:state.activePageId,project:projectPayload(),preview:true})});
  if(sequence!==state.previewSequence)return;
  const frame=$("page-preview");
  frame.addEventListener("load",()=>{
    if(state.selectedBlock>=0)frameFocus(state.selectedBlock);
    if(activePage()?.mode==="html")$("code-preview-status").textContent="Vista previa actualizada";
  },{once:true});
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
  const values={
    "theme-background-type":state.theme.backgroundType||"gradient",
    "theme-background-color":state.theme.backgroundColor||"#11132e",
    "theme-background-secondary":state.theme.backgroundSecondary||"#2b1947",
    "theme-background-image":state.theme.backgroundImage||"",
    "theme-overlay-opacity":state.theme.overlayOpacity??25,
    "theme-text-color":state.theme.textColor||"#f5f4ff",
    "theme-muted-color":state.theme.mutedColor||"#c0c3e4",
    "theme-accent-color":state.theme.accentColor||"#a99af3",
    "theme-surface-color":state.theme.surfaceColor||"#20264b",
    "theme-font-family":state.theme.fontFamily||"Inter, ui-sans-serif, system-ui, sans-serif",
    "theme-content-width":state.theme.contentWidth||"standard",
    "theme-radius":state.theme.radius??12
  };
  for(const [id,value] of Object.entries(values))$(id).value=value;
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
  state.theme.backgroundType=$("theme-background-type").value;
  state.theme.backgroundColor=$("theme-background-color").value;
  state.theme.backgroundSecondary=$("theme-background-secondary").value;
  state.theme.backgroundImage=$("theme-background-image").value.trim();
  state.theme.overlayOpacity=Number($("theme-overlay-opacity").value);
  state.theme.textColor=$("theme-text-color").value;
  state.theme.mutedColor=$("theme-muted-color").value;
  state.theme.accentColor=$("theme-accent-color").value;
  state.theme.surfaceColor=$("theme-surface-color").value;
  state.theme.fontFamily=$("theme-font-family").value;
  state.theme.contentWidth=$("theme-content-width").value;
  state.theme.radius=Number($("theme-radius").value);
}
async function saveProject() {
  if(!state.guildId)throw new Error("Selecciona un servidor.");
  saveSettingsToState();
  const payload=projectPayload(),pageId=state.activePageId;
  setSaveState("Guardando…");status("Guardando el proyecto en el espacio privado de Discord…");
  const url=state.projectId?"/api/page-builder/projects/"+encodeURIComponent(state.projectId):"/api/page-builder/projects";
  const response=await $api(url,{method:state.projectId?"PUT":"POST",body:JSON.stringify({guildId:state.guildId,project:payload})});
  state.projectId=response.project.id;state.dirty=false;
  const savedProject={...response.project,shortUrl:response.shortUrl||response.url||"",canonicalUrl:response.canonicalUrl||""};
  await loadProjects(state.projectId);changePage(pageId);
  setPlannedUrl(savedProject.shortUrl||savedProject.canonicalUrl,Boolean(savedProject.published));
  setSaveState("Guardado");
  status(savedProject.shortUrl||savedProject.canonicalUrl
    ?"Proyecto guardado. La dirección ya está reservada; publica para activarla."
    :"Proyecto guardado, pero el servidor no devolvió una dirección pública.");
  return savedProject;
}
async function publishProject() {
  try {
    const project=await saveProject();
    const result=await $api("/api/page-builder/projects/"+encodeURIComponent(project.id)+"/publish",{method:"POST",body:JSON.stringify({guildId:state.guildId})});
    await loadProjects(project.id);
    $("publish-status").textContent="Sitio publicado · dirección activa.";
    setPlannedUrl(result.url||result.canonicalUrl, true);
    setPublishedUrl(result.url||result.canonicalUrl||"");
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
  const categoryId=activePage()?.categoryId||state.categories[0]?.id||"general";
  const page={id:uuid(),title:title.trim().slice(0,70),slug:cleanSlug(title)||"pagina",categoryId,mode:"blocks",html:"",htmlOrigin:"generated",css:"",js:"",blocks:[],extensions:[]};
  state.pages.push(page);state.activePageId=page.id;refreshPages();loadEditor();markDirty();
}

function duplicatePage() {
  const page=activePage();if(!page)return;
  if(state.pages.length>=29){status("Puedes crear hasta 30 páginas contando Inicio.",true);return;}
  const copy=structuredClone(page);
  copy.id=uuid();copy.title=(page.title+" copia").slice(0,70);
  const base=cleanSlug(copy.title)||"pagina-copia";let candidate=base,suffix=2;
  const used=new Set([state.home.slug,...state.pages.map(item=>item.slug)]);
  while(used.has(candidate))candidate=base+"-"+suffix++;
  copy.slug=candidate;
  state.pages.push(copy);state.activePageId=copy.id;state.selectedBlock=-1;
  refreshPages();loadEditor();markDirty();status("Página duplicada con su contenido y estilos.");
}

function deletePage() {
  if(state.activePageId==="home"){status("La página Inicio no se puede eliminar.",true);return;}
  const page=activePage();if(!page)return;
  if(!window.confirm("¿Eliminar «"+page.title+"»? Esta acción se guardará al pulsar Guardar."))return;
  state.pages=state.pages.filter(item=>item.id!==page.id);
  state.activePageId="home";state.selectedBlock=-1;state.canvasTarget=null;
  refreshPages();loadEditor();markDirty();status("Página eliminada del proyecto. Guarda para confirmar el cambio.");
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
async function loadExtensionMarketplace() {
  if(!state.guildId)throw new Error("Selecciona primero un servidor.");
  const result=await $api("/api/page-builder/extensions?guildId="+encodeURIComponent(state.guildId));
  state.marketplaceExtensions=Array.isArray(result.extensions)?result.extensions:[];
  renderExtensionMarketplace();
  return state.marketplaceExtensions;
}
function renderExtensionMarketplace() {
  const host=$("extension-marketplace-list");if(!host)return;host.replaceChildren();
  const query=String($("extension-marketplace-search")?.value||"").trim().toLocaleLowerCase("es");
  const items=(state.marketplaceExtensions||[]).filter(item=>!query||[item.title,item.description,item.category].some(value=>String(value||"").toLocaleLowerCase("es").includes(query)));
  if(!items.length){const empty=document.createElement("p");empty.className="extension-empty";empty.textContent=query?"No hay extensiones que coincidan con tu búsqueda.":"Todavía no hay extensiones publicadas. ¡Puedes crear la primera!";host.append(empty);return;}
  for(const item of items){
    const card=document.createElement("article");card.className="marketplace-extension-card";
    const heading=document.createElement("div");heading.className="marketplace-extension-heading";
    const title=document.createElement("strong");title.textContent=item.title;
    const category=document.createElement("span");category.textContent=item.category||"Otros";
    heading.append(title,category);
    const description=document.createElement("p");description.textContent=item.description||"Paquete de bloques para Bixie Studio.";
    const meta=document.createElement("small");meta.textContent=(Number(item.downloads)||0)+" instalaciones · "+(Array.isArray(item.blocks)?item.blocks.length:0)+" bloques"+(item.isOwner?" · Tu publicación":"");
    const actions=document.createElement("div");actions.className="marketplace-extension-actions";
    const install=document.createElement("button");install.type="button";install.className="studio-button subtle";install.textContent=item.isInstalled?"Añadir a esta página":"Instalar en esta página";install.disabled=activePage()?.mode!=="blocks";install.title=install.disabled?"Cambia esta página al modo Visual para colocar bloques.":"";
    install.addEventListener("click",()=>installMarketplaceExtension(item.id));actions.append(install);
    if(item.isOwner){const remove=document.createElement("button");remove.type="button";remove.className="studio-button danger";remove.textContent="Retirar publicación";remove.addEventListener("click",()=>deleteMarketplaceExtension(item.id));actions.append(remove);}
    card.append(heading,description,meta,actions);host.append(card);
  }
}
async function installMarketplaceExtension(extensionId) {
  const page=activePage();
  if(!page||page.mode!=="blocks"){status("Cambia primero esta página al modo Visual para poder colocar los bloques de una extensión.",true);return;}
  try{
    const response=await $api("/api/page-builder/extensions/"+encodeURIComponent(extensionId)+"/install",{method:"POST",body:JSON.stringify({guildId:state.guildId})});
    const blocks=Array.isArray(response.extension?.blocks)?response.extension.blocks.slice(0,12):[];
    if(!blocks.length)throw new Error("Esta extensión no contiene bloques compatibles.");
    if(stateBlocks().length+blocks.length>80)throw new Error("Esta página ya tiene el máximo de 80 bloques.");
    let y=stateBlocks().reduce((max,block)=>Math.max(max,Number(block.layout?.y||0)+Number(block.layout?.height||120)),40)+18;
    for(const raw of blocks){const block=structuredClone(raw);block.id=uuid();block.layout={...(block.layout||{}),x:Number(block.layout?.x??8),y,width:Number(block.layout?.width??84),height:Number(block.layout?.height??120)};stateBlocks().push(block);y+=block.layout.height+18;}
    state.selectedBlock=stateBlocks().length-1;renderObjects();renderInspector();markDirty();schedulePreview();
    try{await saveProject();status("Extensión instalada y bloques guardados en esta página.");}catch(saveError){status("Los bloques están en el lienzo, pero no se guardaron todavía: "+saveError.message,true);}
    await loadExtensionMarketplace();
  }catch(error){status(error.message||"No se pudo instalar la extensión.",true);}
}
async function deleteMarketplaceExtension(extensionId) {
  if(!window.confirm("¿Retirar esta extensión de la tienda? Las copias que otras personas ya añadieron a sus páginas no se modificarán."))return;
  try{await $api("/api/page-builder/extensions/"+encodeURIComponent(extensionId),{method:"DELETE",body:JSON.stringify({guildId:state.guildId})});await loadExtensionMarketplace();status("La extensión ya no aparece en la tienda.");}
  catch(error){status(error.message||"No se pudo retirar la extensión.",true);}
}
async function publishCurrentPageExtension() {
  const page=activePage();
  if(!page||page.mode!=="blocks"){status("Cambia esta página al modo Visual para publicar sus bloques como extensión.",true);return;}
  const title=String($("extension-publish-title").value||"").trim();
  if(!title){status("Escribe un nombre para la extensión.",true);$("extension-publish-title").focus();return;}
  const selected=state.selectedBlock>=0&&stateBlocks()[state.selectedBlock]?[stateBlocks()[state.selectedBlock]]:stateBlocks().slice(0,12);
  if(!selected.length){status("Añade o selecciona al menos un bloque antes de publicar.",true);return;}
  try{
    const payload={id:cleanSlug(title),title,description:$("extension-publish-description").value.trim(),category:$("extension-publish-category").value,blocks:structuredClone(selected)};
    await $api("/api/page-builder/extensions",{method:"POST",body:JSON.stringify({guildId:state.guildId,extension:payload})});
    $("extension-publish-title").value="";$("extension-publish-description").value="";
    await loadExtensionMarketplace();
    const dialog=$("extension-marketplace-dialog");if(dialog?.open)dialog.close();
    status("Extensión publicada en la tienda comunitaria.");
  }catch(error){status(error.message||"No se pudo publicar la extensión.",true);}
}
function openExtensionMarketplace(){
  const dialog=$("extension-marketplace-dialog");if(!dialog)return;
  if(dialog.showModal)dialog.showModal();
  loadExtensionMarketplace().catch(error=>{$("extension-marketplace-status").textContent=error.message||"No se pudo cargar la tienda.";});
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
  if(!/\.(?:html?|xhtml)$/.test(filename)&&!["text/html","application/xhtml+xml"].includes(String(file.type||"").toLowerCase())){
    status("Selecciona un archivo HTML (.html, .htm o .xhtml).",true);return;
  }
  if(file.size>1200000){status("El HTML supera 1,2 MB. Reduce imágenes incrustadas o divide el sitio en varias páginas.",true);return;}
  try{
    const buffer=await file.arrayBuffer();
    const sample=new TextDecoder("utf-8").decode(buffer.slice(0,2048));
    const declared=sample.match(/<meta[^>]+charset=["']?([a-z0-9._-]+)/i)?.[1]||sample.match(/<meta[^>]+content=["'][^"']*charset=([a-z0-9._-]+)/i)?.[1]||"utf-8";
    let source;
    try{source=new TextDecoder(declared,{fatal:false}).decode(buffer);}catch{source=new TextDecoder("utf-8").decode(buffer);}
    if(!source.trim())throw new Error("El archivo está vacío.");
    const doc=new DOMParser().parseFromString(source,"text/html");
    const page=activePage();if(!page)throw new Error("Selecciona primero una página del proyecto.");
    let baseUrl=String(doc.querySelector("base[href]")?.getAttribute("href")||$("html-base-url")?.value||"").trim();
    if(baseUrl){let parsed;try{parsed=new URL(baseUrl);}catch{throw new Error("La URL base debe ser una dirección HTTPS válida.");}if(parsed.protocol!=="https:"||parsed.username||parsed.password)throw new Error("La URL base debe ser una dirección HTTPS válida.");baseUrl=parsed.href;}
    const blocks=htmlToBlocks(source,baseUrl);
    const editorModeBeforeImport=page.mode==="html"?"html":"blocks";
    const externalScriptNodes=[...doc.querySelectorAll("script[src]")];
    let externalScriptsKept=0,externalScriptsSkipped=0,externalStylesKept=0,externalStylesSkipped=0;
    for(const node of externalScriptNodes){const safe=importedReference(node.getAttribute("src")||"",baseUrl,false);if(safe){node.setAttribute("src",safe);externalScriptsKept++;}else{node.remove();externalScriptsSkipped++;}}
    for(const node of [...doc.querySelectorAll("link[rel~='stylesheet'][href]")]){const safe=importedReference(node.getAttribute("href")||"",baseUrl,false);if(safe){node.setAttribute("href",safe);externalStylesKept++;}else{node.remove();externalStylesSkipped++;}}
    for(const node of doc.querySelectorAll("[src],[href],[poster],[srcset],[style]")){
      for(const attr of ["src","href","poster"]){
        if(!node.hasAttribute(attr))continue;
        const raw=node.getAttribute(attr)||"";
        const safe=importedReference(raw,baseUrl,node.tagName==="A"||attr==="href");
        if(safe)node.setAttribute(attr,safe);
        else if(/^\s*(?:javascript|vbscript):/i.test(raw)||node.tagName!=="A")node.removeAttribute(attr);
      }
      if(node.hasAttribute("srcset")){const safe=rewriteImportedSrcset(node.getAttribute("srcset"),baseUrl);if(safe)node.setAttribute("srcset",safe);else node.removeAttribute("srcset");}
      if(node.hasAttribute("style"))node.setAttribute("style",rewriteImportedCss(node.getAttribute("style"),baseUrl));
    }
    page.blocks=blocks;page.mode=editorModeBeforeImport==="blocks"&&blocks.length?"blocks":"html";
    page.htmlOrigin="imported";page.css=importedHtmlStyles(doc,baseUrl);page.js=importedHtmlScripts(doc);
    doc.querySelectorAll("style,base,meta[http-equiv='refresh'],meta[http-equiv='Content-Security-Policy']").forEach(node=>node.remove());
    for(const node of [...doc.querySelectorAll("script:not([src])")]){
      const type=String(node.getAttribute("type")||"").trim().toLowerCase();
      if(!type||type==="text/javascript"||type==="application/javascript")node.remove();
    }
    page.html="<!doctype html>\n"+doc.documentElement.outerHTML;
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
    state.selectedBlock=-1;loadEditor();markDirty();
    const notes=[];
    if(externalScriptsKept)notes.push(externalScriptsKept+" scripts HTTPS conservados");
    if(externalStylesKept)notes.push(externalStylesKept+" hojas CSS HTTPS conservadas");
    if(externalScriptsSkipped)notes.push(externalScriptsSkipped+" scripts externos omitidos al no poder resolverse como HTTPS");
    if(externalStylesSkipped)notes.push(externalStylesSkipped+" hojas CSS externas omitidas al no poder resolverse como HTTPS");
    if(!baseUrl)notes.push("si el sitio usaba rutas relativas a otra web, vuelve a importarlo indicando su URL base");
    status("HTML importado en el editor "+(page.mode==="blocks"?"visual":"de código")+". Se reconocieron "+blocks.length+" bloques; el documento original y sus recursos se conservaron por separado."+(notes.length?" "+notes.join(". ")+".":""));
    const input=$("html-file");if(input)input.value="";
  }catch(error){status(error.message||"No se pudo importar el HTML.",true);}
}
function bindEvents() {
  const avatarImage=document.querySelector("[data-bixie-avatar]");
  avatarImage?.addEventListener("error",()=>{avatarImage.hidden=true;});
  $("server-select").addEventListener("change",updateServerChoice);
  $("page-mode").addEventListener("change",event=>changePageMode(event.target.value));
  bindCodeEditor();
  for(const button of document.querySelectorAll("[data-code-tab]"))button.addEventListener("click",()=>activateCodeTab(button.dataset.codeTab));
  $("code-preview-update").addEventListener("click",()=>updatePreview().then(()=>{$("code-preview-status").textContent="Vista previa actualizada";}).catch(error=>status(error.message,true)));
  $("connect-server").addEventListener("click",()=>openGuild($("server-select").value));
  $("invite-refresh").addEventListener("click",refreshInviteGate);
  $("open-extension-marketplace").addEventListener("click",openExtensionMarketplace);
  $("close-extension-marketplace").addEventListener("click",()=>$("extension-marketplace-dialog").close());
  $("extension-marketplace-search").addEventListener("input",renderExtensionMarketplace);
  $("extension-publish-button").addEventListener("click",publishCurrentPageExtension);
  $("project-list").addEventListener("change",()=>{const id=$("project-list").value;const project=state.projects.find(item=>item.id===id);if(project)setProject(project);else newProject();});
  $("project-new").addEventListener("click",()=>{newProject();$("project-list").value="";});
  $("project-save").addEventListener("click",async()=>{try{await saveProject();}catch(error){status(error.message,true);}});
  $("project-settings-save").addEventListener("click",async()=>{saveSettingsToState();markDirty();try{await saveProject();}catch(error){status(error.message,true);}});
  $("project-publish").addEventListener("click",publishProject);$("project-unpublish").addEventListener("click",unpublishProject);
  $("template-apply").addEventListener("click",applySiteTemplate);
  $("page-add").addEventListener("click",addPage);$("page-list").addEventListener("change",()=>changePage($("page-list").value));
  $("page-duplicate").addEventListener("click",duplicatePage);$("page-delete").addEventListener("click",deletePage);
  $("page-category").addEventListener("change",()=>{const page=activePage();if(page){page.categoryId=$("page-category").value;refreshPages();markDirty();schedulePreview();}});
  $("page-title").addEventListener("input",()=>{const page=activePage();if(!page)return;page.title=$("page-title").value.slice(0,70);if(state.activePageId==="home")state.home.title=page.title;refreshPages();markDirty();schedulePreview();});
  $("page-slug").addEventListener("change",updateActivePageSlug);
  $("category-add").addEventListener("click",addPageCategory);$("category-rename").addEventListener("click",renamePageCategory);$("category-delete").addEventListener("click",deletePageCategory);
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
  for(const id of ["theme-background-type","theme-background-color","theme-background-secondary","theme-background-image","theme-overlay-opacity","theme-text-color","theme-muted-color","theme-accent-color","theme-surface-color","theme-font-family","theme-content-width","theme-radius"])$(id).addEventListener("input",()=>{saveSettingsToState();markDirty();schedulePreview();});
  $("import-html").addEventListener("click",()=>$("html-file").click());$("html-file").addEventListener("change",event=>importHtml(event.target.files?.[0]));
  document.querySelectorAll("[data-device]").forEach(button=>button.addEventListener("click",()=>{document.querySelectorAll("[data-device]").forEach(item=>item.classList.toggle("active",item===button));$("preview-frame-wrap").dataset.device=button.dataset.device;}));
  async function copyStudioUrl(url) {
    if(!url)throw new Error("Guarda el proyecto para generar su dirección.");
    if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(url);
    else{
      const field=document.createElement("textarea");field.value=url;field.style.position="fixed";field.style.opacity="0";
      document.body.append(field);field.select();const copied=document.execCommand("copy");field.remove();
      if(!copied)throw new Error("El navegador no permitió copiar la dirección.");
    }
    status("Dirección copiada.");
  }
  $("copy-published-url").addEventListener("click",()=>copyStudioUrl($("published-url").dataset.url).catch(error=>status(error.message,true)));
  $("copy-planned-url").addEventListener("click",()=>copyStudioUrl(state.plannedUrl).catch(error=>status(error.message,true)));
  $("studio-copy-home").addEventListener("click",()=>copyStudioUrl($("studio-copy-home").dataset.url).catch(error=>status(error.message,true)));
  $("studio-page-links").addEventListener("click",event=>{
    const button=event.target.closest("[data-copy-url]");
    if(button)copyStudioUrl(button.dataset.copyUrl).catch(error=>status(error.message,true));
  });
  $("project-title").addEventListener("change",()=>{if(!$("project-slug").dataset.edited)$("project-slug").value=cleanSlug($("project-title").value);markDirty();});
  $("project-slug").addEventListener("input",()=>{$("project-slug").dataset.edited="true";markDirty();});
  $("project-description").addEventListener("input",markDirty);
  $("project-favicon").addEventListener("input",markDirty);
  $("project-logo").addEventListener("input",()=>{markDirty();schedulePreview();});
  document.addEventListener("keydown",event=>{
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="s"){
      event.preventDefault();saveProject().catch(error=>status(error.message,true));
    }else if((event.ctrlKey||event.metaKey)&&event.key==="Enter"&&activePage()?.mode==="html"){
      event.preventDefault();updatePreview().catch(error=>status(error.message,true));
    }
  });
  window.addEventListener("beforeunload",event=>{if(state.dirty){event.preventDefault();event.returnValue="";}});
}
bindEvents();initialize();
})();