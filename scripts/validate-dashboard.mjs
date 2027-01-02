import fs from "node:fs";
import assert from "node:assert/strict";

const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));
const releases = JSON.parse(fs.readFileSync("release-notes.json", "utf8"));
const portal = fs.readFileSync("controllers/webPortal.js", "utf8");
const index = fs.readFileSync("index.js", "utf8");
const dashboard = fs.readFileSync("web/public/dashboard.html", "utf8");
const serverExtensions = fs.readFileSync("pageBuilderExtensions.js", "utf8");
const pageBuilder = fs.readFileSync("pageBuilderFeatures.js", "utf8");
const help = fs.readFileSync("web/public/help.html", "utf8");
const nav = fs.readFileSync("web/public/global-nav.js", "utf8");
const home = fs.readFileSync("web/public/index.html", "utf8");
const homepageRedesign = fs.readFileSync("web/public/homepage-redesign.css", "utf8");
const homepageStructure = fs.readFileSync("web/public/homepage-structure.css", "utf8");
const seasonalCss = fs.readFileSync("web/public/seasonal.css", "utf8");
const seasonalJs = fs.readFileSync("web/public/seasonal.js", "utf8");
assert.ok(!dashboard.includes("quick-report") && !dashboard.includes("quickReport") && !dashboard.includes("reportChannelId") && !dashboard.includes("ticket-report-channel"), "The public ticket dashboard must not expose the retired quick-report form or its settings.");
const publicHtmlFiles = fs.readdirSync("web/public").filter(name => name.endsWith(".html"));
for (const filename of publicHtmlFiles) {
  const html = fs.readFileSync("web/public/" + filename, "utf8");
  const assetVersions = [...html.matchAll(/(?:src|href)="[^"]+\.(?:css|js)\?v=([^"]+)"/g)].map(match => match[1]);
  assert.ok(assetVersions.every(version => /^[A-Za-z0-9._-]+$/.test(version)), filename + " debe usar etiquetas de caché válidas para sus recursos.");
}
// The retired Servers/Bots directory pages are no longer part of Bixie Web.
// All currently published HTML pages are checked for valid, synchronized asset versions above.
assert.ok(index.includes("build: BUILD_MARKER") && index.includes('version: JSON.parse(fs.readFileSync(path.join(__dirname, "package.json"), "utf8")).version') && index.includes("databaseReady: primaryStorageReady") && index.includes("discordStorageReady: storageStatus.ready") && index.includes("postgresSecondaryReady: isPostgresReady()"), "El estado público debe mostrar compilación, versión, almacenamiento principal y estado de PostgreSQL secundario.");
assert.ok(portal.includes("getBixieWebPublicDirectory()") && index.includes("startBixieWeb(") && index.includes("express.static(getBixieWebPublicDirectory()"), "The Discord controller must serve static assets from the independent Bixie Web checkout and initialise its controls.");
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
assert.ok(dashboard.includes('href="https://bixiehub.go.altare.global"') && dashboard.includes("dashboard-shell.css?v=1.0.0") && dashboard.includes("dashboard-shell.js?v=1.0.0"), "El dashboard debe mostrar el nuevo estilo lateral y un acceso directo a Bixie Hub.");
assert.ok(nav.includes('if (dashboardPath === "/dashboard") return;'), "La navegación global no debe reemplazar el encabezado propio del dashboard.");
assert.ok(portal.includes('scope: "identify guilds guilds.join"'), "OAuth debe permitir consultar los servidores del usuario.");
assert.ok(portal.includes("guilds: guilds.map(g =>"), "La sesión debe conservar todos los servidores del usuario.");
assert.ok(portal.includes("userCanInviteGuild(item)"), "La API debe distinguir permisos para invitar bots.");
assert.ok(portal.includes("canManage,") && portal.includes("canInvite,"), "La API debe exponer ambos estados de permiso.");
assert.ok(portal.includes('["dashboard","matador"].includes(requestedNext)') && portal.includes('["/dashboard","/babel","/donate","/matador"].includes(savedNext)'), "OAuth debe permitir solo páginas existentes y conservar el retorno de la documentación Matator.");
for (const id of ["guilds-installed","guilds-missing","guild-search","guild-filter","guild-sort"]) assert.ok(dashboard.includes(id), "Falta control del selector: "+id);
assert.ok(dashboard.includes("Actualizar lista desde Discord"), "El usuario debe poder renovar los permisos de Discord.");
assert.ok(dashboard.includes("dashboard-tool-search") && dashboard.includes("recent-dashboard-tools"), "Falta el buscador global o accesos recientes.");
assert.ok(dashboard.includes('id="bot-profile"') && dashboard.includes('id="bot-profile-avatar"') && dashboard.includes('id="bot-profile-banner"') && dashboard.includes('id="bot-profile-save"'), "El dashboard web debe exponer el editor de identidad de Bixie por servidor.");
assert.ok(dashboard.includes('data-view="bot-profile"') && dashboard.includes('get("view")==="bot-profile"'), "La categoría Servidor y el enlace directo deben abrir el editor de perfil local.");
assert.ok(portal.includes('app.post("/api/dashboard/:guildId/embeds/publish"'), "The web dashboard must expose non-persistent direct embed publishing.");
assert.ok(dashboard.includes("Publicar sin guardar") && dashboard.includes('/embeds/publish'), "The web embed editor must clearly separate publishing from template saving.");
assert.ok(dashboard.includes('id="captcha-panel-title"') && dashboard.includes('id="captcha-panel-description"') && dashboard.includes('id="captcha-panel-color"'), "The CAPTCHA web editor must expose panel embed title, description and color.");
for (const id of ["captcha-wrong-message","captcha-exhausted-message","captcha-expired-message","captcha-success-message","captcha-system-error-message"]) assert.ok(dashboard.includes('id="' + id + '"'), "The CAPTCHA web editor must expose " + id);
assert.ok(dashboard.includes("verificationPanelTitle") && dashboard.includes("verificationSystemErrorMessage"), "The CAPTCHA form must load and save custom panel and result messages.");
assert.ok(help.includes("Publicar no guarda una copia adicional") && help.includes("mensajes de respuesta incorrecta") && help.includes("{attempts}"), "The web help must explain explicit embed saves and CAPTCHA message placeholders.");
assert.ok(portal.includes("decodeBotProfileImageData") && portal.includes("resetGuildBotProfile"), "La API de perfil debe validar imágenes y permitir restablecer la identidad local.");
assert.ok(portal.includes('app.put("/api/dashboard/:guildId/bot-profile"') && portal.includes('app.post("/api/dashboard/:guildId/bot-profile/reset"'), "La API debe exponer operaciones protegidas para guardar y restablecer el perfil.");
assert.ok(dashboard.includes("molly_recent_guilds_v1"), "El selector debe recordar los servidores recientes.");
assert.ok(!dashboard.includes("guilds-restricted") && !dashboard.includes("guild-group-restricted"), "El selector no debe mostrar servidores sin permisos de administración.");
assert.ok(dashboard.includes('visibleGuilds=(d.guilds||[]).filter(g=>g?.canManage===true)'), "El cliente debe filtrar cualquier servidor no administrable recibido por API.");
assert.ok(dashboard.includes('Todos los que administras') && dashboard.includes('Puedes administrar este servidor'), "El selector debe describir solo servidores que el usuario puede administrar.");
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
assert.ok(!help.includes('href="/panel"'), "La documentación no debe usar la antigua ruta /panel.");
assert.ok(seasonalCss.includes("linear-gradient(132deg,#10132c 0%,#17284b 52%,#2b1947 100%)"), "Las páginas deben usar un fondo fijo de tonos violetas, azules y morados.");
assert.ok(seasonalCss.includes("body:not(.babel-page)") && seasonalCss.includes("body::before,body::after") && seasonalCss.includes("display:none!important"), "El fondo global debe evitar imágenes y partículas y excluir la Torre de Babel.");
assert.ok(seasonalJs.includes('root.dataset.animation = "none"') && seasonalJs.includes('root.dataset.particles = "none"') && seasonalJs.includes('root.dataset.oceanEvents = "false"'), "Las páginas generales deben desactivar los fondos estacionales y partículas sin retirar el código del sistema.");
assert.ok(seasonalJs.includes('const isBabelPage = document.body?.classList.contains("babel-page") === true;') && seasonalJs.includes("if (!isBabelPage)"), "La Torre de Babel debe conservar sus atributos de escena originales.");
assert.ok(seasonalCss.includes("body:not(.babel-page)") && seasonalCss.includes("display:none!important"), "El fondo y los efectos decorativos deben limitarse a las páginas normales, sin alterar la Torre de Babel.");
assert.ok(seasonalJs.includes("scheduleOceanEvent") && seasonalJs.includes('const kinds = ["whale", "school", "deep-ray", "dolphins", "turtle"]'), "The retained seasonal controller must preserve its legacy event catalogue for pages that still use it.");
assert.ok(seasonalCss.includes(".molly-underwater-jellyfish") && seasonalCss.includes(".molly-ocean-event"), "Los estilos anteriores deben permanecer disponibles, ocultos en páginas normales.");
assert.ok(home.includes("https://bixiehub.go.altare.global/") &&
  home.includes("window.location.replace") && home.includes('http-equiv="refresh"') &&
  home.includes('rel="canonical"'),
  "La antigua portada de Bixie debe dirigir al portal central Bixie Hub.");
assert.ok(!nav.includes("molly-minimal.css") && !nav.includes("cosmic-sky.js"), "La navegación no debe imponer el tema cósmico minimalista.");
assert.ok(!nav.includes("recordDiarySecretClick") && !nav.includes("molly_diary"), "La navegación no debe conservar los secretos del diario.");
assert.ok(portal.includes('"/help.html"') && portal.includes('"/info.html"') &&
  portal.includes('"/matador-docs.html"') && portal.includes('requestPath === "/projects.html"'),
  "Direct legacy HTML filenames must redirect to Hub as well as extensionless aliases.");
assert.ok(portal.includes("legacyMatadorDocs") && portal.includes('requestPath === "/matador"') === false &&
  portal.includes('"/matador-docs.html"') && portal.includes("legacySourcePrefix") &&
  portal.includes('examples: "matador-platform-examples"'),
  "Old Matator documentation paths must preserve their document selection when sent to Hub.");
assert.ok(portal.includes("const hubOrigin") && portal.includes("const matatorOrigin") && portal.includes("const bridgeOrigin") &&
  portal.includes('requestPath === "/matator"') && portal.includes('requestPath === "/bridge"') &&
  portal.includes("hubEntryPaths.has(requestPath)") && portal.includes("status(410)"),
  "Las rutas de páginas retiradas deben apuntar al Hub; Matator y Bridge deben conservar sus hosts independientes.");
const hubRouteStart = portal.indexOf("const hubEntryPaths");
const hubRouteEnd = portal.indexOf("app.use((req, res, next) =>", hubRouteStart);
const hubRouteBlock = hubRouteStart >= 0 && hubRouteEnd > hubRouteStart ? portal.slice(hubRouteStart, hubRouteEnd) : "";
assert.ok(hubRouteBlock && !hubRouteBlock.includes('"/babel"') && !hubRouteBlock.includes('"/donate"') &&
  !hubRouteBlock.includes('"/fanarts"') && !hubRouteBlock.includes('"/my-profile"') &&
  !portal.includes("retiredHubApiPrefixes"),
  "Las páginas públicas activas y sus APIs no deben formar parte del conjunto de redirecciones retiradas.");
assert.ok(portal.includes('app.get("/babel"') && portal.includes('app.get("/my-profile"') &&
  portal.includes('app.get("/profile/:userId"') && portal.includes('app.get("/api/babel/status"') &&
  portal.includes('app.get("/api/donate/messages"') && portal.includes('app.get("/api/fanarts"'),
  "Las rutas activas de Babel, perfil, donaciones y fanarts deben seguir registradas.");
assert.ok(index.includes("mountWebPortal(app, client);") &&
  index.indexOf("mountWebPortal(app, client);") < index.indexOf("const bixieWebStatic = express.static"),
  "Las rutas y redirecciones de servicios deben registrarse antes de los archivos estáticos.");
assert.ok(index.includes('res.redirect(302, "https://bixiehub.go.altare.global/")'),
  "La raíz pública del host de Bixie debe abrir Bixie Hub.");
assert.ok(!home.includes("molly-diary") && !home.includes("mollyDiary") && !home.includes("mollyMemoryFragments"), "La portada no debe incluir el diario ni sus fragmentos.");
assert.ok(dashboard.includes('loginButton.hidden=true;login?.classList.add("hidden")') && dashboard.includes('app?.classList.remove("hidden")'), "Al terminar OAuth el dashboard debe ocultar el login y mostrar el selector sin fallar si un nodo no existe.");
assert.ok(dashboard.includes('location.href="/auth/discord?next=dashboard"') && dashboard.includes('reconnect.href="/auth/discord?next=dashboard"'), "El login y el estado vacío deben volver al dashboard después de autorizar Discord.");
assert.ok(dashboard.includes('className="guild-empty-state"') && dashboard.includes("guild-empty-action") && dashboard.includes("window.scrollTo(0,0)"), "El estado vacío del dashboard debe mostrar su acción dentro del panel y regresar arriba tras OAuth.");
console.log("Dashboard, OAuth guild discovery, seasonal theme and diary removal checks passed for Bixie " + pkg.version);

const publicHtmlPages = fs.readdirSync("web/public").filter(name => name.endsWith(".html"));
for (const name of publicHtmlPages) {
  const html = fs.readFileSync("web/public/" + name, "utf8");
  if (name === "index.html") {
    assert.ok(html.includes("https://bixiehub.go.altare.global/") &&
      html.includes("window.location.replace") && html.includes('http-equiv="refresh"') &&
      html.includes('rel="canonical"'),
      "La portada antigua debe enviar al portal central Bixie Hub.");
    continue;
  }
  assert.ok(/\/site-minimal\.css\?v=[A-Za-z0-9._-]+/.test(html), "La página pública " + name + " debe cargar el estilo minimalista global.");
}
