import test from "node:test";
import fs from "node:fs";
import assert from "node:assert/strict";
import {
  normalizePageSlug,
  sanitizePageBuilderProject,
  buildBlockPage,
  buildPageDocument,
  renderPublishedPageWrapper,
  getPageBuilderPublicUrl,
  getPageBuilderShortUrl
} from "../pageBuilderFeatures.js";
import { sanitizePageExtensions, buildPageExtensionRuntime } from "../pageBuilderExtensions.js";
import { findAvailableBlockLayout } from "../web/public/builder-layout.js";
import { getBixieDeveloperIds, isBixieDeveloper } from "../bixieDevelopers.js";

test("Bixie Studio access is permanently free and never requires invite counts", () => {
  const source = fs.readFileSync(new URL("../pageBuilderFeatures.js", import.meta.url), "utf8");
  assert.match(source, /const PAGE_BUILDER_REQUIRED_INVITES = 0;/);
  assert.match(source, /if \(PAGE_BUILDER_REQUIRED_INVITES <= 0\)/);
  assert.match(source, /enabled: false, unlocked: true/);
  assert.match(source, /Bixie Studio está disponible sin cuotas de invitaciones/);
});

test("only verified IDs in developers.json receive the Bixie Studio invite bypass", () => {
  const developerIds = getBixieDeveloperIds();
  assert.ok(developerIds.length > 0);
  assert.ok(developerIds.every(id => /^[0-9]{17,20}$/.test(id)));
  assert.ok(developerIds.every(id => isBixieDeveloper(id)));
  assert.equal(isBixieDeveloper("123456789012345678"), false);
  assert.equal(isBixieDeveloper(""), false);
});

test("page slugs are stable, readable and bounded", () => {
  assert.equal(normalizePageSlug("Mi Página Súper Genial!"), "mi-pagina-super-genial");
  assert.equal(normalizePageSlug("  --- "), "");
  assert.ok(normalizePageSlug("A".repeat(90)).length <= 48);
});

test("HTML and block projects normalize content, SEO metadata and size", () => {
  const html = sanitizePageBuilderProject({
    title: "Portfolio",
    slug: "mi-portfolio",
    description: "Mi sitio personal",
    faviconUrl: "https://example.com/favicon.png",
    mode: "html",
    html: "<main><h1>Hola</h1></main>",
    css: "h1 { color: red; }",
    js: "console.log('hola')"
  });
  assert.equal(html.title, "Portfolio");
  assert.equal(html.slug, "mi-portfolio");
  assert.equal(html.description, "Mi sitio personal");
  assert.equal(html.faviconUrl, "https://example.com/favicon.png");
  assert.equal(html.mode, "html");

  const blocks = sanitizePageBuilderProject({
    title: "Bloques",
    mode: "blocks",
    blocks: [
      { type: "hero", title: "Hola", buttonUrl: "javascript:alert(1)" },
      { type: "video", src: "https://cdn.example/video.mp4", poster: "javascript:alert(1)" },
      { type: "faq", items: [{ title: "¿Qué es?", text: "Una prueba." }] }
    ]
  });
  assert.equal(blocks.blocks.length, 3);
  assert.equal(blocks.blocks[0].buttonUrl, "");
  assert.equal(blocks.blocks[1].src, "https://cdn.example/video.mp4");
  assert.equal(blocks.blocks[1].poster, "");
  const rich = sanitizePageBuilderProject({ title: "Sitio de bloques", mode: "blocks", blocks: [
    { type: "timeline", title: "Etapas", items: [{ date: "2026", title: "Hito", text: "Detalle" }] },
    { type: "testimonials", title: "Opiniones", items: [{ author: "A", role: "Miembro", src: "javascript:alert(1)", text: "Texto" }] }
  ] });
  assert.equal(rich.blocks[0].items[0].date, "2026");
  assert.equal(rich.blocks[1].items[0].src, "");
  assert.throws(() => sanitizePageBuilderProject({ title: "", mode: "html" }), /nombre/);
  assert.throws(() => sanitizePageBuilderProject({ title: "Vacía", mode: "blocks", blocks: [] }), /bloque/);
});

test("sanitized card blocks retain safe HTTPS images and destination links", () => {
  const project = sanitizePageBuilderProject({
    title: "Tarjetas",
    mode: "blocks",
    blocks: [{
      type: "cards",
      title: "Guía",
      items: [
        { title: "Canal", text: "Descripción", src: "https://example.com/card.png", url: "https://example.com/guide", alt: "Tarjeta" },
        { title: "Bloque inseguro", src: "javascript:alert(1)", url: "javascript:alert(1)" }
      ]
    }]
  });
  assert.equal(project.blocks[0].items[0].src, "https://example.com/card.png");
  assert.equal(project.blocks[0].items[0].url, "https://example.com/guide");
  assert.equal(project.blocks[0].items[1].src, "");
  assert.equal(project.blocks[0].items[1].url, "");
});

test("visual blocks escape text and render the expanded site components safely", () => {
  const result = buildBlockPage([
    { type: "hero", title: "<script>alert(1)</script>", text: "Hola", buttonText: "Abrir", buttonUrl: "javascript:alert(1)" },
    { type: "image", src: "javascript:alert(1)", alt: "Imagen" },
    { type: "text", title: "", text: "Texto normal" },
    { type: "cards", title: "Mis tarjetas", items: [{ title: "<b>Dato</b>", text: "Contenido", url: "https://example.com" }] },
    { type: "video", src: "https://cdn.example/video.mp4", poster: "https://cdn.example/poster.jpg" },
    { type: "quote", text: "Una cita", author: "Autora" },
    { type: "list", title: "Pasos", items: [{ text: "Uno" }, { text: "Dos" }] },
    { type: "faq", title: "Dudas", items: [{ title: "Pregunta", text: "Respuesta" }] },
    { type: "notice", title: "Aviso", text: "Información" },
    { type: "timeline", title: "Historia", items: [{ date: "2025", title: "Inicio", text: "Primera etapa" }] },
    { type: "testimonials", title: "Opiniones", items: [{ text: "Muy útil", author: "Alex", role: "Miembro", src: "https://example.com/avatar.png" }] }
  ]);
  assert.ok(result.html.includes("&lt;script&gt;"));
  assert.ok(!result.html.includes("javascript:"));
  assert.ok(result.html.includes("<p>Texto normal</p>"));
  assert.ok(result.html.includes("https://example.com"));
  assert.ok(result.html.includes("<video"));
  assert.ok(result.html.includes("<blockquote"));
  assert.ok(result.html.includes("<ul"));
  assert.ok(result.html.includes("<details"));
  assert.ok(result.html.includes("builder-notice"));
  assert.ok(result.html.includes("builder-timeline"));
  assert.ok(result.html.includes("builder-testimonials"));
  const cards = buildBlockPage([{ type: "cards", title: "Galería", items: [
    { title: "Tarjeta con imagen", text: "Descripción", src: "https://example.com/card.png", alt: "Ilustración" }
  ] }]);
  assert.match(cards.html, /builder-card-image/);
  assert.match(cards.html, /https:\/\/example\.com\/card\.png/);
  assert.ok(result.html.includes("Primera etapa"));
  assert.ok(result.html.includes("https://example.com/avatar.png"));
});

test("custom HTML documents keep their own CSS instead of receiving the block editor theme", () => {
  const document = buildPageDocument({
    title: "Guía importada",
    mode: "html",
    html: "<!doctype html><html lang=\"es\"><head></head><body><main><h1>Guía</h1></main></body></html>",
    css: "body{background:linear-gradient(90deg,#171522,#242035);color:#f8f3ff;font-family:Georgia,serif}"
  });
  assert.match(document, /background:linear-gradient\(90deg,#171522,#242035\)/);
  assert.match(document, /font-family:Georgia,serif/);
  assert.doesNotMatch(document, /html,body\{background:/);
});

test("HTML importer adds converted blocks without forcing the code editor when visual mode was active", () => {
  const studio = fs.readFileSync(new URL("../web/public/builder-studio.js", import.meta.url), "utf8");
  assert.match(studio, /querySelectorAll\("\.grid,\.roles"\)/);
  assert.match(studio, /page\.html="<!doctype html>/);
  assert.match(studio, /const editorModeBeforeImport=page\.mode==="html"\?"html":"blocks"/);
  assert.match(studio, /page\.mode=editorModeBeforeImport==="blocks"&&blocks\.length\?"blocks":"html"/);
  assert.match(studio, /type:"cards"/);
  assert.match(studio, /HTML importado en el editor/);
});

test("Studio mode changes never overwrite an existing HTML source with a block approximation", () => {
  const studio = fs.readFileSync(new URL("../web/public/builder-studio.js", import.meta.url), "utf8");
  assert.match(studio, /page\.htmlOrigin!==\"imported\"\|\|!hasSourceHtml/);
  assert.match(studio, /page\.html=blocksToHtml/);
  assert.match(studio, /page\.htmlOrigin=\"imported\"/);
  assert.match(studio, /HTML importado original se conserva como respaldo separado/i);
});

test("published HTML includes SEO metadata, a restrictive policy and an isolated frame", () => {
  const document = buildPageDocument({
    title: "Mi sitio",
    description: "Descripción para buscadores",
    faviconUrl: "https://example.com/icon.png",
    mode: "html",
    html: "<main><h1>Hola</h1></main>",
    css: "h1{color:purple}",
    js: "document.body.dataset.ready = 'yes';"
  });
  assert.ok(document.includes("<title>Mi sitio</title>"));
  assert.ok(document.includes("Descripción para buscadores"));
  assert.ok(document.includes("https://example.com/icon.png"));
  assert.ok(document.includes("Content-Security-Policy"));
  assert.ok(document.includes("connect-src 'self'"));
  assert.ok(document.includes("bixie.go.altare.global"));
  assert.ok(document.includes("style-src") && document.includes("https:"));
  assert.ok(document.includes("script-src"));
  assert.ok(document.includes("form-action https:"));
  assert.ok(document.includes("<script>document.body.dataset.ready"));
  const wrapper = renderPublishedPageWrapper({ title: "Mi página", mode: "html", html: "<h1>Hola</h1>" });
  assert.ok(wrapper.includes('sandbox="allow-scripts allow-forms allow-popups"'));
  assert.ok(!wrapper.includes("allow-same-origin"));
  assert.ok(wrapper.includes("srcdoc="));
});

test("large imported HTML, CSS and JavaScript fit the advertised Studio project and account limits", () => {
  const source = fs.readFileSync(new URL("../pageBuilderFeatures.js", import.meta.url), "utf8");
  const studio = fs.readFileSync(new URL("../web/public/builder-studio.js", import.meta.url), "utf8");
  assert.match(source, /const MAX_PROJECT_BYTES_PER_USER = 10_000_000;/);
  assert.match(source, /const MAX_PROJECT_BYTES = 2_000_000;/);
  assert.match(source, /const html = plainText\(input\.html, 1_200_000\)/);
  assert.match(source, /const htmlOrigin = input\.htmlOrigin === \"generated\"/);
  assert.match(source, /css: plainText\(input\?\.css, 220_000\)/);
  assert.match(source, /js: plainText\(input\?\.js, 220_000\)/);
  assert.match(studio, /file\.size>1200000/);
  const project = sanitizePageBuilderProject({
    title: "Importación grande",
    mode: "html",
    html: "<main>" + "h".repeat(920_000) + "</main>",
    css: "/*" + "c".repeat(180_000) + "*/",
    js: "/*" + "j".repeat(180_000) + "*/"
  });
  assert.ok(Buffer.byteLength(JSON.stringify(project), "utf8") > 1_100_000);
  assert.ok(Buffer.byteLength(JSON.stringify(project), "utf8") < 2_000_000);
});

test("HTML project and secondary page imports preserve enlarged HTML, CSS and JS fields", () => {
  const longHtml = "<main>" + "contenido ".repeat(18000) + "</main>";
  const project = sanitizePageBuilderProject({
    title: "Importación extensa", mode: "html", html: longHtml,
    css: "/* " + "c".repeat(65000) + " */", js: "/* " + "j".repeat(65000) + " */",
    pages: [{ title: "Secundaria", slug: "secundaria", mode: "html", html: longHtml, css: "body{}".repeat(9000), js: "void 0;".repeat(10000) }]
  });
  assert.equal(project.html.length, longHtml.length);
  assert.equal(project.pages[0].html.length, longHtml.length);
  assert.ok(project.css.length > 40000);
  assert.ok(project.js.length > 40000);
  assert.ok(project.pages[0].css.length > 40000);
  assert.ok(project.pages[0].js.length > 40000);
});

test("public page links are scoped to server, owner and normalized slug", () => {
  assert.match(
    getPageBuilderPublicUrl("123456789012345678", "123456789012345679", "Mi Página"),
    /\/p\/123456789012345678\/123456789012345679\/mi-pagina$/
  );
});


test("short links preserve internal page paths with fallback and wildcard domains", () => {
  const previousBase = process.env.PUBLIC_BASE_URL;
  const previousShortDomain = process.env.BIXIE_SHORT_DOMAIN;
  try {
    process.env.PUBLIC_BASE_URL = "https://bixie.go.altare.global";
    delete process.env.BIXIE_SHORT_DOMAIN;
    assert.equal(
      getPageBuilderShortUrl("Mi Página", "Acerca de"),
      "https://bixie.go.altare.global/s/mi-pagina/acerca-de"
    );
    process.env.BIXIE_SHORT_DOMAIN = "bixie.net";
    assert.equal(
      getPageBuilderShortUrl("Mi Página", "Acerca de"),
      "https://mi-pagina.bixie.net/acerca-de"
    );
    assert.equal(getPageBuilderShortUrl("Mi Página", "!!!"), "");
  } finally {
    if (previousBase === undefined) delete process.env.PUBLIC_BASE_URL;
    else process.env.PUBLIC_BASE_URL = previousBase;
    if (previousShortDomain === undefined) delete process.env.BIXIE_SHORT_DOMAIN;
    else process.env.BIXIE_SHORT_DOMAIN = previousShortDomain;
  }
});

test("multi-page sites sanitize categories, themes and connected page records", () => {
  const project = sanitizePageBuilderProject({
    title: "Sitio multipágina",
    slug: "sitio",
    mode: "blocks",
    blocks: [{ type: "hero", title: "Inicio" }],
    categories: [{ id: "docs", name: "Documentación" }, { id: "community", name: "Comunidad" }],
    pages: [
      { id: "manual", title: "Manual", slug: "manual", categoryId: "docs", mode: "blocks", blocks: [{ type: "text", title: "Ayuda", text: "Contenido" }] },
      { id: "about", title: "Acerca de", slug: "acerca-de", categoryId: "community", mode: "html", html: "<main>Hola</main>" }
    ],
    theme: {
      backgroundType: "image",
      backgroundImage: "javascript:alert(1)",
      overlayOpacity: 120,
      backgroundColor: "#123456",
      accentColor: "#abcdef",
      fontFamily: "Comic Sans MS"
    }
  });
  assert.equal(project.pages.length, 2);
  assert.equal(project.pages[0].categoryId, "docs");
  assert.equal(project.pages[1].slug, "acerca-de");
  assert.equal(project.theme.backgroundType, "image");
  assert.equal(project.theme.backgroundImage, "");
  assert.equal(project.theme.overlayOpacity, 90);
  assert.equal(project.theme.backgroundColor, "#123456");
  assert.equal(project.theme.accentColor, "#abcdef");
  assert.equal(project.theme.fontFamily, "Inter, ui-sans-serif, system-ui, sans-serif");
});

test("published multipage sites link to the home page and all categorized pages", () => {
  const project = {
    title: "Mi sitio",
    slug: "mi-sitio",
    guildId: "123456789012345678",
    ownerId: "123456789012345679",
    homePageTitle: "Inicio",
    mode: "blocks",
    blocks: [{ type: "pageLink", pageId: "manual", label: "Leer el manual" }],
    categories: [{ id: "docs", name: "Documentación" }],
    pages: [{
      id: "manual",
      title: "Manual",
      slug: "manual",
      categoryId: "docs",
      mode: "blocks",
      blocks: [{ type: "hero", title: "Guía de uso", text: "Contenido del manual." }]
    }],
    theme: { backgroundType: "solid", backgroundColor: "#10152b", textColor: "#ffffff" }
  };
  const home = buildPageDocument(project, "home");
  assert.ok(home.includes("bixie-site-nav"));
  assert.ok(home.includes("Documentación"));
  assert.ok(home.includes("Inicio"));
  assert.ok(home.includes("/p/123456789012345678/123456789012345679/mi-sitio/manual"));
  assert.ok(home.includes("Leer el manual"));

  const subpage = buildPageDocument(project, "manual");
  assert.ok(subpage.includes("<title>Manual</title>"));
  assert.ok(subpage.includes("Guía de uso"));
  assert.ok(subpage.includes('class="bixie-site-home"'));
  assert.ok(subpage.includes('href="https://bixie.go.altare.global/p/123456789012345678/123456789012345679/mi-sitio"'));
  const wrapper = renderPublishedPageWrapper({ ...project, activePageId: "manual" });
  assert.ok(wrapper.includes("Guía de uso"));
  assert.ok(wrapper.includes('sandbox="allow-scripts allow-forms allow-popups"'));
});


test("visual canvas previews expose selectable blocks and keep internal routes inside the editor", () => {
  const project = {
    title: "Sitio de prueba",
    slug: "sitio-de-prueba",
    guildId: "123456789012345678",
    ownerId: "123456789012345679",
    homePageTitle: "Inicio",
    mode: "blocks",
    blocks: [
      { type: "hero", title: "Portada", buttonText: "Abrir contacto", buttonUrl: "https://example.com" },
      { type: "pageLink", label: "Ver manual", pageId: "manual" }
    ],
    categories: [{ id: "docs", name: "Documentación" }],
    pages: [{
      id: "manual", title: "Manual", slug: "manual", categoryId: "docs",
      mode: "blocks", blocks: [{ type: "text", title: "Ayuda", text: "Contenido." }]
    }]
  };
  const preview = buildPageDocument(project, "home", { preview: true });
  assert.ok(preview.includes('<base href="https://bixie.go.altare.global/p/123456789012345678/123456789012345679/sitio-de-prueba/">'));
  assert.ok(preview.includes('data-bixie-block="0"'));
  assert.ok(preview.includes('data-bixie-block="1"'));
  assert.ok(preview.includes("bixie-canvas-select"));
  assert.ok(preview.includes("bixie-preview-navigate"));
  assert.ok(preview.includes("bixie-preview-external"));

  const published = buildPageDocument(project, "home");
  assert.ok(published.includes("bixie-site-nav"));
  assert.ok(!published.includes("bixie-preview-navigate"));
});


test("manual page extensions are allowlisted, sanitized and rendered without arbitrary scripts", () => {
  const extensions = sanitizePageExtensions([
    { id:"faq-section", selector:"body > main > section:nth-of-type(2)", position:"after", settings:{title:"Ayuda",items:[{title:"¿Cómo creo una cuenta?",text:"Usa Discord."},{title:"<script>",text:"Texto seguro"}]} },
    { id:"sticker-gallery", position:"page-end", settings:{stickers:["https://cdn.example/sticker.webp","javascript:alert(1)"]} },
    { id:"unknown-plugin", position:"page-end", settings:{html:"<script>alert(1)</script>"} },
    { id:"announcement-banner", position:"page-start", settings:{title:"Aviso",text:"Volvemos pronto"} },
    { id:"table-of-contents", position:"page-start" },
    { id:"back-to-top", position:"page-end" },
    { id:"copy-page-link", position:"page-end" },
    { id:"motion-reveal", selector:"body > main > section;body", position:"after" }
  ]);
  assert.equal(extensions.length, 6);
  assert.equal(extensions[0].selector, "body > main > section:nth-of-type(2)");
  assert.equal(extensions[0].settings.title, "Ayuda");
  assert.deepEqual(extensions[0].settings.items, [
    {title:"¿Cómo creo una cuenta?",text:"Usa Discord."},
    {title:"<script>",text:"Texto seguro"}
  ]);
  assert.deepEqual(extensions[1].settings.stickers, ["https://cdn.example/sticker.webp"]);
  const runtime = buildPageExtensionRuntime(extensions);
  assert.ok(runtime.css.includes("bixie-ext-faq"));
  assert.ok(runtime.css.includes("bixie-ext-toc"));
  assert.ok(runtime.script.includes("bixie-ext-stickers"));
  assert.ok(runtime.script.includes("bixie-ext-announcement"));
  assert.ok(runtime.script.includes("bixie-ext-top"));
  assert.ok(runtime.script.includes("bixie-ext-copy-link"));
  assert.ok(runtime.script.includes("IntersectionObserver"));
  assert.ok(runtime.script.includes("scrollTo"));
  assert.ok(runtime.script.includes("clipboard"));
  assert.ok(runtime.script.includes("document.execCommand"));
  assert.ok(!runtime.script.includes("alert(1)"));
});

test("page extensions persist on home and subpages and render in published documents", () => {
  const project = sanitizePageBuilderProject({
    title:"Web con extensiones",slug:"web-extensiones",mode:"blocks",
    blocks:[{type:"hero",title:"Inicio"}],
    extensions:[{id:"gradient-heading",position:"page-end"}],
    pages:[{id:"faq",title:"Preguntas",slug:"preguntas",mode:"html",html:"<main><h1>Ayuda</h1></main>",
      extensions:[{id:"faq-section",selector:"body > main > h1",position:"after",settings:{title:"Dudas"}}]}]
  });
  assert.equal(project.extensions[0].id,"gradient-heading");
  assert.equal(project.pages[0].extensions[0].id,"faq-section");
  const home=buildPageDocument({...project,guildId:"123456789012345678",ownerId:"123456789012345679"},"home");
  const subpage=buildPageDocument({...project,guildId:"123456789012345678",ownerId:"123456789012345679"},"faq");
  assert.ok(home.includes("bixie-ext-gradient-heading"));
  assert.ok(subpage.includes("bixie-ext-faq"));
});


test("Studio objects keep individual geometry and the private environment never reaches published HTML", () => {
  const project = sanitizePageBuilderProject({
    title: "Lienzo",
    mode: "blocks",
    blocks: [{
      id: "heading-1", type: "heading", title: "Un título",
      layout: { x: 12, y: 240, width: 44, height: 96 }
    }],
    environment: {
      public: { SITE_NAME: "Mi sitio", "bad-key": "ignored" },
      private: { API_SECRET: "do-not-publish" }
    },
    database: {
      enabled: true,
      collections: [{
        name: "posts", publicRead: true,
        records: [{ id: "first", value: { title: "Hola" }, updatedAt: 10 }]
      }]
    }
  });
  assert.deepEqual(project.blocks[0].layout, { x: 12, y: 240, width: 44, height: 96 });
  assert.deepEqual(project.environment.public, { SITE_NAME: "Mi sitio" });
  assert.deepEqual(project.environment.private, { API_SECRET: "do-not-publish" });
  assert.equal(project.database.enabled, true);
  assert.equal(project.database.collections[0].publicRead, true);
  const document = buildPageDocument({
    ...project, guildId: "123456789012345678", ownerId: "123456789012345679"
  }, "home");
  assert.match(document, /bixie-free-canvas/);
  assert.match(document, /left:12%;top:240px;width:44%;height:96px/);
  assert.match(document, /window\.BIXIE_ENV=Object\.freeze/);
  assert.match(document, /window\.BIXIE_DB=Object\.freeze/);
  assert.match(document, /api\/public-sites\/123456789012345678\/123456789012345679\/lienzo\/data\//);
  assert.match(document, /SITE_NAME/);
  assert.doesNotMatch(document, /do-not-publish|API_SECRET/);
});


test("FAQ entries are escaped and new extensions expose working interactions", () => {
  const runtime = buildPageExtensionRuntime([
    { id:"faq-section", settings:{title:"Preguntas",items:[{title:"<img src=x>",text:"<script>alert(1)</script>"}]} },
    { id:"announcement-banner" },
    { id:"table-of-contents" },
    { id:"back-to-top" },
    { id:"copy-page-link" }
  ]);
  assert.ok(runtime.script.includes("&lt;img src=x&gt;"));
  assert.ok(runtime.script.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
  assert.ok(!runtime.script.includes("<script>alert(1)</script>"));
});


test("block-mode imported pages keep their imported CSS and JavaScript in the isolated document", () => {
  const document = buildPageDocument({
    title: "Importación",
    mode: "blocks",
    blocks: [{ type: "heading", title: "Página importada" }],
    css: ".pagina-importada{padding:12px}",
    js: "document.body.dataset.imported = 'yes';"
  });
  assert.match(document, /\.pagina-importada\{padding:12px\}/);
  assert.match(document, /document\.body\.dataset\.imported = 'yes'/);
});


test("page short links use a readable fallback and an optional wildcard domain", () => {
  const original = process.env.BIXIE_SHORT_DOMAIN;
  delete process.env.BIXIE_SHORT_DOMAIN;
  assert.equal(getPageBuilderShortUrl("Mi Página"), "https://bixie.go.altare.global/s/mi-pagina");
  process.env.BIXIE_SHORT_DOMAIN = "bixie.net";
  assert.equal(getPageBuilderShortUrl("Mi Página"), "https://mi-pagina.bixie.net");
  process.env.BIXIE_SHORT_DOMAIN = "not a valid domain";
  assert.equal(getPageBuilderShortUrl("Mi Página"), "https://bixie.go.altare.global/s/mi-pagina");
  if (original === undefined) delete process.env.BIXIE_SHORT_DOMAIN;
  else process.env.BIXIE_SHORT_DOMAIN = original;
});


test("Bixie Studio chooses a free nearby position instead of overlapping existing objects", () => {
  const blocks = [
    { layout: { x: 8, y: 54, width: 84, height: 120 } },
    { layout: { x: 10, y: 190, width: 68, height: 110 } },
    { layout: { x: 8, y: 330, width: 28, height: 72 } }
  ];
  const layout = findAvailableBlockLayout(blocks, {
    x: 12, width: 28, height: 72, selectedIndex: 1
  });
  assert.ok(layout.x >= 0 && layout.x + layout.width <= 100);
  assert.ok(layout.y >= 0);
  for (const item of blocks) {
    const overlaps = layout.x < item.layout.x + item.layout.width + 1.5 &&
      layout.x + layout.width + 1.5 > item.layout.x &&
      layout.y < item.layout.y + item.layout.height + 14 &&
      layout.y + layout.height + 14 > item.layout.y;
    assert.equal(overlaps, false, "new objects must not cover existing content");
  }
});

test("Bixie Studio can place a new object at the top of an empty canvas", () => {
  assert.deepEqual(
    findAvailableBlockLayout([], { x: 8, width: 42, height: 90 }),
    { x: 8, y: 0, width: 42, height: 90 }
  );
});

test("a small Studio button fits beside the starter paragraph when that space is free", () => {
  const starter = [
    { layout: { x: 8, y: 54, width: 84, height: 120 } },
    { layout: { x: 8, y: 190, width: 68, height: 110 } },
    { layout: { x: 8, y: 330, width: 28, height: 72 } }
  ];
  const layout = findAvailableBlockLayout(starter, {
    x: 12, width: 20, height: 72, selectedIndex: -1
  });
  assert.equal(layout.x, 78);
  assert.equal(layout.y, 192);
});


test("Studio code editor tabs, line numbers, preview controls and keyboard shortcuts are connected", () => {
  const html = fs.readFileSync(new URL("../web/public/builder.html", import.meta.url), "utf8");
  const studio = fs.readFileSync(new URL("../web/public/builder-studio.js", import.meta.url), "utf8");
  const css = fs.readFileSync(new URL("../web/public/builder-studio.css", import.meta.url), "utf8");
  assert.match(html, /<section id="stage" class="stage">/);
  assert.match(studio, /\$\("stage"\)\.classList\.toggle\("code-mode"/);
  for (const id of ["code-html", "code-css", "code-js", "code-preview-update", "code-caret-status", "code-preview-status"]) {
    assert.match(html, new RegExp('id="' + id + '"'));
  }
  for (const tab of ["html", "css", "js"]) assert.match(html, new RegExp('data-code-tab="' + tab + '"'));
  assert.match(studio, /function activateCodeTab/);
  assert.match(studio, /function updateCodeGutter/);
  assert.match(studio, /insertCodeText\(editor,"  "\)/);
  assert.match(studio, /event\.key\.toLowerCase\(\)==="s"/);
  assert.match(studio, /event\.key==="Enter"&&activePage\(\)\?\.mode==="html"/);
  assert.match(css, /\.stage\.code-mode #preview-frame-wrap/);
  assert.match(css, /\.code-line-numbers/);
});

test("Studio custom themes, page groups and page management are wired to project persistence", () => {
  const html = fs.readFileSync(new URL("../web/public/builder.html", import.meta.url), "utf8");
  const studio = fs.readFileSync(new URL("../web/public/builder-studio.js", import.meta.url), "utf8");
  for (const id of ["theme-background-type", "theme-background-secondary", "theme-background-image", "theme-overlay-opacity", "theme-muted-color", "theme-surface-color", "theme-font-family", "theme-content-width", "theme-radius", "project-favicon", "page-category", "page-duplicate", "page-delete", "category-add", "category-rename", "category-delete"]) {
    assert.match(html, new RegExp('id="' + id + '"'));
  }
  assert.match(studio, /categories:structuredClone\(state\.categories\)/);
  assert.match(studio, /state\.theme\.backgroundImage/);
  assert.match(studio, /function duplicatePage/);
  assert.match(studio, /function deletePage/);
  assert.match(studio, /function addPageCategory/);
  assert.match(studio, /function renamePageCategory/);
  assert.match(studio, /function deletePageCategory/);
});

test("Bixie Studio uses a renewable mascot image endpoint with a visible fallback", () => {
  const html = fs.readFileSync(new URL("../web/public/builder.html", import.meta.url), "utf8");
  const portal = fs.readFileSync(new URL("../web/portal.js", import.meta.url), "utf8");
  assert.match(html, /src="\/api\/public-assets\/bixie-avatar"/);
  assert.match(html, /class="assistant-avatar-fallback"/);
  assert.match(portal, /app\.get\("\/api\/public-assets\/bixie-avatar"/);
  assert.match(portal, /resolveBixieImageAsset\(client, "profileAvatar"\)/);
});

test("imported HTML pages remember their origin separately from generated visual HTML", () => {
  const imported = sanitizePageBuilderProject({
    title: "Importada",
    mode: "html",
    html: "<main><h1>Original</h1></main>",
    htmlOrigin: "imported",
    pages: [{ title: "Otra", slug: "otra", mode: "html", html: "<main>Secundaria</main>", htmlOrigin: "imported" }]
  });
  const generated = sanitizePageBuilderProject({
    title: "Visual",
    mode: "blocks",
    blocks: [{ type: "heading", title: "Visual" }],
    html: "<main><h1>Generado</h1></main>",
    htmlOrigin: "generated"
  });
  assert.equal(imported.htmlOrigin, "imported");
  assert.equal(imported.pages[0].htmlOrigin, "imported");
  assert.equal(generated.htmlOrigin, "generated");
});


test("visual blocks save safe independent design values and clamp out-of-range settings", () => {
  const project = sanitizePageBuilderProject({
    title: "Diseño por bloque",
    mode: "blocks",
    blocks: [{
      type: "heading",
      title: "Tarjeta principal",
      layout: { x: 8, y: 30, width: 64, height: 120 },
      style: {
        backgroundColor: "#123abc",
        textColor: "#fefefe",
        accentColor: "#9876dc",
        borderColor: "#aabbcc",
        textAlign: "center",
        padding: 120,
        radius: -10,
        fontSize: 90,
        borderWidth: 20,
        shadow: true
      }
    }]
  });
  const style = project.blocks[0].style;
  assert.equal(style.backgroundColor, "#123abc");
  assert.equal(style.textColor, "#fefefe");
  assert.equal(style.accentColor, "#9876dc");
  assert.equal(style.borderColor, "#aabbcc");
  assert.equal(style.textAlign, "center");
  assert.equal(style.padding, 80);
  assert.equal(style.radius, 0);
  assert.equal(style.fontSize, 56);
  assert.equal(style.borderWidth, 10);
  assert.equal(style.shadow, true);
  const document = buildPageDocument({
    ...project, guildId: "123456789012345678", ownerId: "123456789012345679"
  }, "home");
  assert.match(document, /background-color:#123abc/);
  assert.match(document, /--bixie-block-accent:#/);
  assert.match(document, /--bixie-block-accent/);
  assert.match(document, /\.bixie-canvas-block\[style\*='--bixie-block-accent'\] \.builder-button/);
  assert.match(document, /text-align:center/);
  assert.match(document, /padding:80px/);
  assert.match(document, /border:10px solid #aabbcc/);
  assert.match(document, /box-shadow:0 12px 34px rgba\(0,0,0,\.2\)/);
  assert.doesNotMatch(document, /javascript:alert\(1\)/);
  const unsafe = sanitizePageBuilderProject({
    title: "Acento inseguro",
    mode: "blocks",
    blocks: [{ type: "heading", title: "Seguro", style: { accentColor: "url(javascript:alert(1))" } }]
  });
  assert.equal(unsafe.blocks[0].style.accentColor, "");
});

test("page block inspector exposes appearance controls and the preview renderer uses sanitized block style", () => {
  const studio = fs.readFileSync(new URL("../web/public/builder-studio.js", import.meta.url), "utf8");
  const css = fs.readFileSync(new URL("../web/public/builder-studio.css", import.meta.url), "utf8");
  assert.match(studio, /function addBlockStyleProperty/);
  for (const key of ["backgroundColor", "textColor", "accentColor", "borderColor", "textAlign", "fontSize", "padding", "radius", "borderWidth", "shadow"]) {
    assert.match(studio, new RegExp('"' + key + '"'));
  }
  assert.match(css, /\.block-style-editor/);
  assert.match(css, /\.block-style-grid/);
});


test("published multi-page sites preserve a safe navigation logo", () => {
  const project = sanitizePageBuilderProject({
    title: "Comunidad", slug: "comunidad", mode: "blocks",
    logoUrl: "https://cdn.example.com/logo.webp",
    blocks: [{ type: "hero", title: "Bienvenida" }],
    categories: [{ id: "general", name: "General" }],
    pages: [{ id: "about", title: "Acerca de", slug: "acerca-de", categoryId: "general", mode: "blocks", blocks: [{ type: "text", text: "Historia" }] }]
  });
  assert.equal(project.logoUrl, "https://cdn.example.com/logo.webp");
  const document = buildPageDocument({ ...project, guildId: "123456789012345678", ownerId: "123456789012345679" }, "home");
  assert.match(document, /class="bixie-site-home"/);
  assert.match(document, /https:\/\/cdn\.example\.com\/logo\.webp/);
  const unsafe = sanitizePageBuilderProject({
    title: "Sin logo", mode: "blocks", logoUrl: "javascript:alert(1)",
    blocks: [{ type: "hero", title: "Hola" }]
  });
  assert.equal(unsafe.logoUrl, "");
});

test("Bixie Studio offers editable multi-page starter templates and independent page URL fields", () => {
  const html = fs.readFileSync(new URL("../web/public/builder.html", import.meta.url), "utf8");
  const studio = fs.readFileSync(new URL("../web/public/builder-studio.js", import.meta.url), "utf8");
  for (const template of ["community", "portfolio", "docs", "event", "catalog", "blank"]) assert.match(html, new RegExp('value="' + template + '"'));
  for (const id of ["site-template", "template-apply", "page-title", "page-slug"]) assert.match(html, new RegExp('id="' + id + '"'));
  assert.match(studio, /function createSiteTemplate/);
  assert.match(studio, /function applySiteTemplate/);
  assert.match(studio, /function updateActivePageSlug/);
  assert.match(studio, /state\.categories=template\.categories/);
});


test("applying a starter template protects saved projects and blank really starts empty", () => {
  const studio = fs.readFileSync(new URL("../web/public/builder-studio.js", import.meta.url), "utf8");
  assert.match(studio, /const hasExistingContent=Boolean\(state\.projectId\|\|state\.dirty\|\|state\.pages\.length/);
  assert.match(studio, /hasExistingContent&&!window\.confirm/);
  assert.match(studio, /homeBlocks:\[templateBlock\("spacer"/);
  assert.match(studio, /El cambio se guardará cuando pulses Guardar/);
});


test("Bixie Studio shows the reserved short URL for private drafts and only marks it public after publishing", () => {
  const portal = fs.readFileSync(new URL("../web/portal.js", import.meta.url), "utf8");
  const studio = fs.readFileSync(new URL("../web/public/builder-studio.js", import.meta.url), "utf8");
  const html = fs.readFileSync(new URL("../web/public/builder.html", import.meta.url), "utf8");
  assert.match(portal, /shortUrl: getPageBuilderShortUrl\(project\.slug\)/);
  assert.match(portal, /canonicalUrl: getPageBuilderPublicUrl\(guildId, req\.mollySession\.user\.id, project\.slug\)/);
  assert.match(portal, /published: project\.published === true/);
  assert.match(studio, /function setPlannedUrl/);
  assert.match(studio, /project\.shortUrl\|\|project\.canonicalUrl/);
  assert.match(studio, /publicUrl\s*\?"Borrador privado · dirección prevista generada\."/);
  assert.match(html, /id="planned-url"/);
  assert.match(html, /id="copy-planned-url"/);
});

test("Bixie short-domain routing is configurable and documented for wildcard DNS", () => {
  const index = fs.readFileSync(new URL("../index.js", import.meta.url), "utf8");
  const builder = fs.readFileSync(new URL("../pageBuilderFeatures.js", import.meta.url), "utf8");
  assert.match(index, /process\.env\.BIXIE_SHORT_DOMAIN/);
  assert.match(index, /host\.endsWith\("\." \+ domain\)/);
  assert.match(builder, /process\.env\.BIXIE_SHORT_DOMAIN/);
  assert.match(builder, /getPageBuilderShortUrl/);
});
