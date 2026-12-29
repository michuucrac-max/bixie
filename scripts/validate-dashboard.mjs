import fs from "node:fs";
import assert from "node:assert/strict";

const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));
const releases = JSON.parse(fs.readFileSync("release-notes.json", "utf8"));
const portal = fs.readFileSync("web/portal.js", "utf8");
const launcher = fs.readFileSync("index.js", "utf8");
const index = fs.readFileSync("platforms/discord/index.js", "utf8");
const matadorEntry = fs.readFileSync("platforms/matador/index.js", "utf8");
const dashboard = fs.readFileSync("web/public/dashboard.html", "utf8");
const serverExtensions = fs.readFileSync("pageBuilderExtensions.js", "utf8");
const pageBuilder = fs.readFileSync("pageBuilderFeatures.js", "utf8");
const help = fs.readFileSync("web/public/help.html", "utf8");
const languagePreferences = fs.readFileSync("web/public/language-preferences.js", "utf8");
const matadorDocs = fs.readFileSync("web/public/matador-docs.html", "utf8");
const matadorDocsScript = fs.readFileSync("web/public/matador-docs.js", "utf8");
const matadorDocsStyle = fs.readFileSync("web/public/matador-docs.css", "utf8");
const sitemap = fs.readFileSync("web/public/sitemap.xml", "utf8");
const nav = fs.readFileSync("web/public/global-nav.js", "utf8");
const home = fs.readFileSync("web/public/index.html", "utf8");
const seasonalCss = fs.readFileSync("web/public/seasonal.css", "utf8");
const seasonalJs = fs.readFileSync("web/public/seasonal.js", "utf8");
const serversPage = fs.readFileSync("web/public/servers.html", "utf8");
const botsPage = fs.readFileSync("web/public/bots.html", "utf8");
const publicHtmlFiles = fs.readdirSync("web/public").filter(name => name.endsWith(".html"));
for (const filename of publicHtmlFiles) {
  const html = fs.readFileSync("web/public/" + filename, "utf8");
  const assetVersions = [...html.matchAll(/(?:src|href)="[^"]+\.(?:css|js)\?v=([^"]+)"/g)].map(match => match[1]);
  assert.ok(assetVersions.every(version => /^[A-Za-z0-9._-]+$/.test(version)), filename + " debe usar etiquetas de caché válidas para sus recursos.");
}
for (const [pageName, page] of [["Bixie Servers", serversPage], ["Bixie Bots", botsPage]]) {
  const pageVersions = [...page.matchAll(/(?:src|href)="[^"]+\.(?:css|js)\?v=([^"]+)"/g)].map(match => match[1]);
  assert.ok(pageVersions.length > 0, pageName + " debe declarar recursos versionados.");
  assert.equal(new Set(pageVersions).size, 1, pageName + " no debe mezclar cachés de CSS y JavaScript de versiones distintas.");
  const assetVersion = pageVersions[0];
  for (const asset of ["seasonal.css", "site-effects.js", "seasonal.js", "global-nav.js"]) {
    const marker = "/" + asset + "?v=";
    assert.equal(page.split(marker).length - 1, 1, pageName + " debe declarar una sola referencia para " + asset + ".");
    const versionStart = page.indexOf(marker) + marker.length;
    const versionEnd = page.indexOf('"', versionStart);
    assert.equal(page.slice(versionStart, versionEnd), assetVersion, pageName + " debe mantener todos sus recursos sincronizados.");
  }
}
assert.ok(index.includes("build: BUILD_MARKER") && index.includes('version: JSON.parse(fs.readFileSync(path.join(__dirname, "package.json"), "utf8")).version') && index.includes("databaseReady: primaryStorageReady") && index.includes("discordStorageReady: storageStatus.ready") && index.includes("postgresSecondaryReady: isPostgresReady()"), "El estado público debe mostrar compilación, versión, almacenamiento principal y estado de PostgreSQL secundario.");
assert.ok(launcher.includes("./platforms/discord/index.js") && launcher.includes("./platforms/matador/index.js"), "El lanzador combinado debe cargar las dos entradas aisladas.");
assert.ok(matadorEntry.includes("./runtime.js") && matadorEntry.includes("./command-dispatcher.js") && !matadorEntry.includes("discord.js"), "Matador debe iniciar desde su propio runtime y despachador, sin crear un cliente Discord.");
assert.ok(index.includes('from "../matador/state.js"') && !index.includes('from "../matador/runtime.js"') &&
  !index.includes('from "../matador/adapter.js"') && !index.includes('from "../matador/command-bridge.js"') &&
  !index.includes('from "../matador/command-dispatcher.js"'),
  "La entrada de Discord solo puede depender del puente de estado Matador, no de su runtime ni sus adaptadores.");
assert.ok(pkg.scripts["start:discord"] === "node platforms/discord/index.js" &&
  pkg.scripts["start:matador"] === "node platforms/matador/index.js",
  "Cada plataforma debe tener un comando de inicio independiente.");
assert.ok(fs.existsSync("PLATFORM_ARCHITECTURE.md"), "La separación de plataformas debe estar documentada.");
assert.ok(portal.includes("WEB_PUBLIC_DIR"), "El servidor debe servir los recursos desde web/public.");
assert.ok(!fs.existsSync("public"), "La carpeta public/ antigua no debe permanecer en la raíz.");
assert.ok(!portal.includes('app.get("/builder"') && !portal.includes("pageBuilderFeatures"), "El portal no debe registrar el creador de páginas.");
assert.ok(index.includes('status(410)') && index.includes("/builder"), "Las rutas antiguas del creador deben responder HTTP 410.");
for (const filename of ["builder.html", "builder.js", "builder.css", "builder-layout.js", "builder-studio.js", "builder-studio.css", "builder-extensions.js"]) assert.ok(!fs.existsSync("web/public/" + filename), "El recurso retirado no debe publicarse: " + filename);
assert.ok(!nav.includes('href="/builder"') && !nav.includes('data-section="builder"'), "La navegación global no debe ofrecer páginas web.");
assert.ok(serverExtensions.includes("IntersectionObserver") && serverExtensions.includes("document.execCommand") && serverExtensions.includes("scrollTo") && serverExtensions.includes("data-bixie-extension"), "Las extensiones deben ejecutar interacciones reales y no ser solo etiquetas visuales.");
assert.ok(pageBuilder.includes("STORAGE_TOPIC_PREFIX") && pageBuilder.includes("BIXIE_PAGE_BUILDER_V1") && pageBuilder.includes("aes-256-gcm") && pageBuilder.includes("PermissionFlagsBits.ManageChannels") && pageBuilder.includes("MAX_SITE_PAGES") && pageBuilder.includes("sanitizeTheme") && pageBuilder.includes("buildSiteNavigation") && pageBuilder.includes("bixie-preview-navigate") && pageBuilder.includes("PAGE_SHORT_LINKS_KEY") && pageBuilder.includes("getStoredJson(PAGE_SHORT_LINKS_KEY") && pageBuilder.includes("setStoredJson(PAGE_SHORT_LINKS_KEY") && !pageBuilder.includes("getStoredJson(storageKey") && !pageBuilder.includes("setStoredJson(storageKey"), "El módulo archivado debe conservar los proyectos cifrados y mantener la vista previa aislada para posibles recuperaciones.");
assert.ok(pageBuilder.includes("createIfMissing = true") && pageBuilder.includes("resolveStorageChannel(guild, false)") && pageBuilder.includes("if (!channel) return null"), "Las páginas públicas no deben crear canales de almacenamiento al recibir visitas anónimas.");
assert.ok(pageBuilder.includes('sandbox="allow-scripts allow-forms allow-popups"') && !pageBuilder.includes("allow-same-origin"), "Las páginas publicadas deben usar un iframe aislado sin acceso same-origin.");


assert.ok(releases[pkg.version], "La versión del paquete debe tener una entrada de novedades.");
for (const suffix of ["overview","moderation","settings","embeds","tickets","community","entertainment","verification","honeypot","activity-roles","roles","channels","autoreactions","alliances","forms","bot-profile"]) {
  assert.ok(portal.includes("/api/dashboard/:guildId/" + suffix), "Falta la ruta web de dashboard: " + suffix);
}
for (const name of ["community/test","verification/publish","moderation/actions","embeds/:embedId/send","embeds/publish","bot-profile/reset"]) {
  assert.ok(portal.includes("/api/dashboard/:guildId/" + name), "Falta la acción web: " + name);
}
assert.ok(dashboard.includes('headers["x-csrf-token"]'), "El cliente web debe enviar el token CSRF.");
assert.ok(dashboard.includes("d.error||friendly"), "La interfaz debe conservar el error devuelto por la API.");
assert.ok(portal.includes("guild.members.fetch({ user: userId, force: true })"), "El acceso del dashboard debe revalidar el miembro.");
assert.ok(portal.includes('app.get("/api/auth/status"') && portal.includes("missingVariables: oauthMissingVariables") && portal.includes("redirectMatchesPublicBase") && portal.includes("databaseReady: isDatabaseReady()"), "OAuth debe exponer un diagnóstico público que no revele secretos.");
assert.ok(dashboard.includes("database_session_save") && dashboard.includes("token_exchange") && dashboard.includes("state_error"), "El dashboard debe explicar los fallos de inicio de sesión por etapa.");
assert.ok(portal.includes('scope: "identify guilds guilds.join"'), "OAuth debe permitir consultar los servidores del usuario.");
assert.ok(portal.includes("guilds: guilds.map(g =>"), "La sesión debe conservar todos los servidores del usuario.");
assert.ok(portal.includes("userCanInviteGuild(item)"), "La API debe distinguir permisos para invitar bots.");
assert.ok(portal.includes("canManage,") && portal.includes("canInvite,"), "La API debe exponer ambos estados de permiso.");
assert.ok(portal.includes('["servers","bots","dashboard","matador"].includes(requestedNext)') && portal.includes('["/servers","/bots","/dashboard","/babel","/donate","/matador"].includes(savedNext)'), "OAuth debe permitir solo páginas existentes y conservar el retorno del portal Matador.");
for (const id of ["guilds-installed","guilds-missing","guild-search","guild-filter","guild-sort"]) assert.ok(dashboard.includes(id), "Falta control del selector: "+id);
assert.ok(dashboard.includes("Refresh list from Discord") && languagePreferences.includes("Actualizar lista desde Discord"), "The user must be able to refresh Discord permissions through the translated OAuth link.");
assert.ok(dashboard.includes("dashboard-tool-search") && dashboard.includes("recent-dashboard-tools"), "Falta el buscador global o accesos recientes.");
assert.ok(dashboard.includes('id="bot-profile"') && dashboard.includes('id="bot-profile-avatar"') && dashboard.includes('id="bot-profile-banner"') && dashboard.includes('id="bot-profile-save"'), "El dashboard web debe exponer el editor de identidad de Bixie por servidor.");
assert.ok(dashboard.includes('data-view="bot-profile"') && dashboard.includes('get("view")==="bot-profile"'), "La categoría Servidor y el enlace directo deben abrir el editor de perfil local.");
assert.ok(portal.includes('app.post("/api/dashboard/:guildId/embeds/publish"'), "The web dashboard must expose non-persistent direct embed publishing.");
assert.ok(dashboard.includes("Publish without saving") && dashboard.includes("Save template") && languagePreferences.includes("Publicar sin guardar") && languagePreferences.includes("Guardar plantilla") && dashboard.includes("/embeds/publish"), "The web embed editor must clearly separate publishing from template saving in English source and Spanish display copy.");
assert.ok(dashboard.includes('id="captcha-panel-title"') && dashboard.includes('id="captcha-panel-description"') && dashboard.includes('id="captcha-panel-color"'), "The CAPTCHA web editor must expose panel embed title, description and color.");
for (const id of ["captcha-wrong-message","captcha-exhausted-message","captcha-expired-message","captcha-success-message","captcha-system-error-message"]) assert.ok(dashboard.includes('id="' + id + '"'), "The CAPTCHA web editor must expose " + id);
assert.ok(dashboard.includes("verificationPanelTitle") && dashboard.includes("verificationSystemErrorMessage"), "The CAPTCHA form must load and save custom panel and result messages.");
assert.ok(help.includes("if you publish a design without saving it, Bixie sends the message and discards the draft") && help.includes("responses for incorrect answers, exhausted attempts, expired challenges") && help.includes("{attempts}") && languagePreferences.includes("si publicas un diseño sin guardarlo") && languagePreferences.includes("intentos agotados") && languagePreferences.includes("intentos restantes"), "The web help must explain explicit embed saves and CAPTCHA message placeholders in its English source and Spanish display copy.");
assert.ok(portal.includes("decodeBotProfileImageData") && portal.includes("resetGuildBotProfile"), "La API de perfil debe validar imágenes y permitir restablecer la identidad local.");
assert.ok(portal.includes('app.put("/api/dashboard/:guildId/bot-profile"') && portal.includes('app.post("/api/dashboard/:guildId/bot-profile/reset"'), "La API debe exponer operaciones protegidas para guardar y restablecer el perfil.");
assert.ok(dashboard.includes("molly_recent_guilds_v1"), "El selector debe recordar los servidores recientes.");
assert.ok(!dashboard.includes("guilds-restricted") && !dashboard.includes("guild-group-restricted"), "El selector no debe mostrar servidores sin permisos de administración.");
assert.ok(dashboard.includes('visibleGuilds=(d.guilds||[]).filter(g=>g?.canManage===true)'), "El cliente debe filtrar cualquier servidor no administrable recibido por API.");
assert.ok(dashboard.includes("All servers you manage") && dashboard.includes("Only servers you own or manage are shown") && languagePreferences.includes("Todos los que administras") && languagePreferences.includes("Solo aparecen los servidores que administras"), "The selector must describe only servers the user can manage in both source and translated copy.");
const styleOpenCount = dashboard.split("<style").length - 1;
const styleCloseCount = dashboard.split("</style>").length - 1;
assert.equal(styleOpenCount, styleCloseCount, "Los bloques CSS del dashboard deben estar correctamente cerrados.");
assert.equal((dashboard.match(/<style id="molly-server-picker-refresh">/g) || []).length, 1, "El selector debe tener un solo bloque de estilos.");
assert.ok(dashboard.includes(".server-row{") && !dashboard.includes(".server-card"), "El CSS del selector debe usar las filas reales sin reglas antiguas.");
const guildPermissionHelper = portal.slice(portal.indexOf("function userCanManageGuild("), portal.indexOf("function userCanInviteGuild("));
assert.ok(guildPermissionHelper.includes("guildInfo.owner === true") && guildPermissionHelper.includes("0x8n") && guildPermissionHelper.includes("0x20n"), "Solo propietario, Administrador o Gestionar servidor deben aparecer en la lista.");
assert.ok(!guildPermissionHelper.includes("0x2000n") && !guildPermissionHelper.includes("0x10000000n") && !guildPermissionHelper.includes("0x10000000000n"), "Permisos parciales no deben dar acceso al selector del dashboard.");
assert.ok(portal.includes("snowflake(String(item.id)) && userCanManageGuild(item)") && !portal.includes("legacyAccess"), "La API debe filtrar permisos parciales también en sesiones antiguas.");
const guildDiscoveryRoute = portal.slice(portal.indexOf('app.get("/api/dashboard/guilds"'), portal.indexOf('app.get("/api/dashboard/:guildId/overview"'));
assert.ok(guildDiscoveryRoute.includes("guild.members.fetch({ user: userId, force: true })") && guildDiscoveryRoute.includes("currentManageable.push(...batch.filter(Boolean))"), "Los servidores instalados deben revalidar en Discord los permisos actuales del usuario.");
assert.ok(help.includes('href="/dashboard"'), "La documentación debe enlazar a la ruta web existente.");
assert.ok(portal.includes('app.get("/matador"') && portal.includes('res.sendFile("matador.html", { root: WEB_PUBLIC_DIR })'), "La página Matador debe estar disponible en su ruta web propia.");
assert.ok(portal.includes('app.get("/matador-docs"') && portal.includes('res.sendFile("matador-docs.html", { root: WEB_PUBLIC_DIR })'), "La guía pública de desarrolladores Matador debe tener su propia ruta web.");
assert.ok(portal.includes('app.get("/matador-docs/source/:document"') && portal.includes('guide: new URL("../MATADOR_DEVELOPERS.md", import.meta.url)') && portal.includes('sdk: new URL("../MATADOR_SDK_REFERENCE.md", import.meta.url)') && portal.includes('node: new URL("../examples/matador/node-bot.mjs", import.meta.url)') && portal.includes('python: new URL("../examples/matador/python-bot.py", import.meta.url)'), "La página Matador debe servir únicamente las fuentes permitidas.");
assert.ok(portal.includes('X-Content-Type-Options') && portal.includes('readFileSync(source, "utf8")'), "Las rutas de fuentes deben entregar texto con tipo seguro y sin aceptar rutas arbitrarias.");
assert.ok(nav.includes('href="/matador-docs" data-section="matador-docs"') && nav.includes('currentPath.startsWith("/matador-docs") ? "matador-docs"'), "La Guía Matador debe aparecer junto a Documentación y tener su ruta activa propia.");
assert.ok(nav.indexOf('currentPath.startsWith("/matador-docs")') < nav.indexOf('currentPath.startsWith("/matador")'), "La ruta /matador-docs debe detectarse antes del prefijo /matador.");
assert.ok(matadorDocs.includes('<title>Matador development · Bixie</title>') && matadorDocs.includes('id="matador-doc-content"') && matadorDocs.includes('id="matador-doc-toc"') && matadorDocs.includes('data-doc="sdk"') && matadorDocs.includes('data-doc="node"') && matadorDocs.includes('data-doc="python"'), "La página de desarrolladores debe ofrecer las secciones del SDK y los ejemplos.");
for (const [asset, version] of [
  ["/seasonal.css", "0.60.4"],
  ["/site-minimal.css", "0.61.0"],
  ["/matador-docs.css", "0.60.4"],
  ["/site-effects.js", "0.60.4"],
  ["/seasonal.js", "0.60.4"],
  ["/global-nav.js", "0.60.4"],
  ["/matador-docs.js", "0.60.4"]
]) {
  assert.ok(matadorDocs.includes(asset + "?v=" + version), "The Matador guide must load " + asset + " at cache version " + version + ".");
}
assert.ok(matadorDocsScript.includes("escapeHtml") && matadorDocsScript.includes("buildToc") && matadorDocsScript.includes("data-copy-code") && matadorDocsScript.includes("fetch(item.url"), "El visor debe escapar HTML, generar un índice, copiar ejemplos y cargar las fuentes.");
assert.ok(matadorDocsStyle.includes(".matador-doc-layout") && matadorDocsStyle.includes("@media(max-width:650px)") && matadorDocsStyle.includes(".doc-code"), "La página técnica debe tener diseño adaptable y bloques de código.");
assert.ok(sitemap.includes("https://bixie.go.altare.global/matador-docs"), "La guía pública debe aparecer en el sitemap.");
assert.ok(!help.includes('href="/panel"'), "La documentación no debe usar la antigua ruta /panel.");
assert.ok(seasonalCss.includes('html[data-background="solid"] body:not(.babel-page)') && seasonalCss.includes("background:#111214!important"), "Las páginas normales deben usar el nuevo fondo minimalista plano.");
assert.ok(seasonalCss.includes('html[data-background="solid"] body:not(.babel-page)::before') && seasonalCss.includes("display:none!important"), "Los fondos de imagen y capas antiguas deben ocultarse en páginas normales sin alterar la Torre de Babel.");
assert.ok(seasonalJs.includes('root.dataset.animation = "none"') && seasonalJs.includes('root.dataset.particles = "none"') && seasonalJs.includes('root.dataset.oceanEvents = "false"') && seasonalJs.includes('root.dataset.background = "solid"') && seasonalJs.includes('root.style.setProperty("--molly-season-accent", "#a5afff")'), "Las páginas generales deben usar el canvas minimalista y mantener apagadas las partículas y escenas animadas.");
assert.ok(nav.includes("background:#111214!important") && nav.includes("body:not(.babel-page)::before"), "La navegación global debe anular los fondos antiguos y mantener el fondo minimalista en todas las páginas.");
assert.ok(seasonalCss.includes(".molly-underwater-jellyfish") && seasonalCss.includes(".molly-ocean-event"), "Los estilos antiguos de escenas pueden permanecer archivados, pero no deben mostrarse en páginas normales.");
assert.ok(seasonalCss.includes("body:not(.babel-page) .home-primary") && seasonalCss.includes("body:not(.babel-page) a.action"), "Los botones-enlace de la portada y Matador también deben recibir el acento violeta.");
assert.ok(seasonalJs.includes('const isBabelPage = document.body?.classList.contains("babel-page") === true;') && seasonalJs.includes("if (!isBabelPage)"), "La Torre de Babel debe conservar sus atributos de escena originales.");
assert.ok(seasonalCss.includes("body:not(.babel-page)") && seasonalCss.includes("display:none!important"), "El fondo y los efectos decorativos deben limitarse a las páginas normales, sin alterar la Torre de Babel.");
assert.ok(!seasonalJs.includes("scheduleOceanEvent") && !seasonalJs.includes('const kinds = ["whale", "school", "deep-ray", "dolphins", "turtle"]'), "Las páginas generales no deben activar ni programar eventos estacionales.");
assert.ok(seasonalCss.includes(".molly-underwater-jellyfish") && seasonalCss.includes(".molly-ocean-event"), "Los estilos anteriores deben permanecer disponibles, ocultos en páginas normales.");
assert.ok(home.includes('rel="stylesheet" href="/site-minimal.css?v=0.61.0"') && !home.includes('href="/seasonal.css'), "The homepage must use the minimal site stylesheet without seasonal backgrounds.");
assert.ok(home.includes('rel="stylesheet" href="/homepage-structure.css?v=0.60.4"') &&
  home.includes("home-hero-grid") && home.includes('class="home-service-grid"') &&
  home.includes('class="home-feature-grid"') && home.includes('class="home-resource-grid"') &&
  home.includes('id="contributors"'), "The homepage must use the redesigned service, feature, resource and contributor sections.");
assert.ok(home.includes('rel="stylesheet" href="/site-minimal.css?v=0.61.0"') && home.includes('href="/homepage-structure.css?v=0.60.4"') && !home.includes('src="/seasonal.js') && !home.includes('href="/seasonal.css'), "The homepage must load the minimal layout and omit seasonal effects.");
assert.ok(home.includes('id="matador-latency-value"') && home.includes('id="matador-server-count"') && home.includes('id="matador-member-count"') && home.includes('id="matador-uptime-value"') && home.includes('id="matador-refresh"') && !home.includes('id="matador-server-list"') && !home.includes("Ver todos los servidores") && !home.includes("status.servers"), "El contador de Matador debe compartir las cuatro métricas de Discord sin listar servidores.");
assert.ok(home.includes('id="bot-avatar"') && (home.match(/id="bot-avatar"/g) || []).length === 1, "El panel clásico de Discord debe tener un único avatar de Bixie.");
assert.ok(!nav.includes("molly-minimal.css") && !nav.includes("cosmic-sky.js"), "La navegación no debe imponer el tema cósmico minimalista.");
assert.ok(!nav.includes("recordDiarySecretClick") && !nav.includes("molly_diary"), "La navegación no debe conservar los secretos del diario.");
assert.ok(!home.includes("molly-diary") && !home.includes("mollyDiary") && !home.includes("mollyMemoryFragments"), "La portada no debe incluir el diario ni sus fragmentos.");
assert.ok(serversPage.includes("guild.installed&&guild.canManage"), "El directorio público debe registrar solo servidores administrables con Bixie instalada.");
assert.ok(dashboard.includes('loginButton.hidden=true;login.classList.add("hidden")') && dashboard.includes('app.classList.remove("hidden")'), "Al terminar OAuth el dashboard debe ocultar el login y mostrar el selector.");
assert.ok(dashboard.includes('location.href="/auth/discord?next=dashboard"') && dashboard.includes('reconnect.href="/auth/discord?next=dashboard"'), "El login y el estado vacío deben volver al dashboard después de autorizar Discord.");
assert.ok(dashboard.includes('className="guild-empty-state"') && dashboard.includes("guild-empty-action") && dashboard.includes("window.scrollTo(0,0)"), "El estado vacío del dashboard debe mostrar su acción dentro del panel y regresar arriba tras OAuth.");
assert.ok(serversPage.includes("#server-modal-card::-webkit-scrollbar") && serversPage.includes("scrollbar-width:thin") && serversPage.includes("overflow-y:auto") && serversPage.includes("max-height:calc(100dvh - 32px)"), "El modal de Bixie Servers debe limitar su altura y mostrar desplazamiento vertical.");
assert.ok(serversPage.includes('aria-hidden="true"') && serversPage.includes('modal.setAttribute("aria-hidden","false")') && serversPage.includes("serverModalPreviousOverflow"), "El modal de Bixie Servers debe gestionar su estado accesible y restaurar el scroll.");
assert.ok(botsPage.includes('id="bot-modal"') && botsPage.includes('id="bot-modal-description"') && botsPage.includes("View details") && languagePreferences.includes("Ver detalles"), "Bixie Bots must expose a full-description modal in its English source and Spanish display copy.");
assert.ok(botsPage.includes("#bot-modal-card::-webkit-scrollbar") && botsPage.includes("scrollbar-width:thin") && botsPage.includes("overflow-y:auto") && botsPage.includes("max-height:calc(100dvh - 32px)"), "El modal de Bixie Bots debe limitar su altura y mostrar desplazamiento vertical.");
assert.ok(botsPage.includes('modal.setAttribute("aria-hidden","false")') && botsPage.includes("botModalPreviousOverflow"), "El modal de Bixie Bots debe gestionar su estado accesible y restaurar el scroll.");
assert.ok(botsPage.includes("const video=/\\.(mp4|webm|mov|m4v)$/i"), "El modal de bots debe reconocer las extensiones de vídeo de los banners.");
console.log("Dashboard, OAuth guild discovery, minimalist site theme and diary removal checks passed for Bixie " + pkg.version);

const publicHtmlPages = fs.readdirSync("web/public").filter(name => name.endsWith(".html"));
for (const name of publicHtmlPages) {
  const html = fs.readFileSync("web/public/" + name, "utf8");
  assert.ok(/\/site-minimal\.css\?v=[A-Za-z0-9._-]+/.test(html), "La página pública " + name + " debe cargar el estilo minimalista global.");
}
