import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizePageSlug,
  sanitizePageBuilderProject,
  buildBlockPage,
  buildPageDocument,
  renderPublishedPageWrapper
} from "../pageBuilderFeatures.js";
import { sanitizePageExtensions, buildPageExtensionRuntime } from "../pageBuilderExtensions.js";

// The public website editor has been retired. These tests only protect the
// archived, encrypted project format so historical data can still be recovered.

test("archived project slugs and metadata remain safely normalized", () => {
  assert.equal(normalizePageSlug("Mi Página Súper Genial!"), "mi-pagina-super-genial");
  assert.equal(normalizePageSlug("  --- "), "");
  assert.ok(normalizePageSlug("A".repeat(90)).length <= 48);
  const project = sanitizePageBuilderProject({
    title: "Portfolio",
    slug: "mi-portfolio",
    description: "Mi sitio personal",
    faviconUrl: "https://example.com/favicon.png",
    mode: "html",
    html: "<main><h1>Hola</h1></main>",
    css: "h1 { color: red; }",
    js: "console.log('hola')"
  });
  assert.equal(project.title, "Portfolio");
  assert.equal(project.slug, "mi-portfolio");
  assert.equal(project.description, "Mi sitio personal");
  assert.equal(project.faviconUrl, "https://example.com/favicon.png");
  assert.throws(() => sanitizePageBuilderProject({ title: "", mode: "html" }), /nombre/);
});

test("archived block projects sanitize unsafe URLs and render escaped content", () => {
  const project = sanitizePageBuilderProject({
    title: "Bloques",
    mode: "blocks",
    blocks: [
      { type: "hero", title: "<script>alert(1)</script>", buttonUrl: "javascript:alert(1)" },
      { type: "image", src: "javascript:alert(1)" },
      { type: "video", src: "https://cdn.example/video.mp4", poster: "javascript:alert(1)" }
    ]
  });
  assert.equal(project.blocks[0].buttonUrl, "");
  assert.equal(project.blocks[1].src, "");
  assert.equal(project.blocks[2].src, "https://cdn.example/video.mp4");
  assert.equal(project.blocks[2].poster, "");
  const rendered = buildBlockPage(project.blocks);
  assert.ok(rendered.html.includes("&lt;script&gt;"));
  assert.ok(!rendered.html.includes("javascript:"));
  assert.ok(rendered.html.includes("<video"));
});

test("archived HTML project rendering retains its own CSS and isolated wrapper", () => {
  const document = buildPageDocument({
    title: "Guía importada",
    mode: "html",
    html: "<!doctype html><html lang='es'><head></head><body><main><h1>Guía</h1></main></body></html>",
    css: "body{background:linear-gradient(90deg,#171522,#242035);color:#f8f3ff;font-family:Georgia,serif}"
  });
  assert.match(document, /background:linear-gradient\(90deg,#171522,#242035\)/);
  assert.match(document, /font-family:Georgia,serif/);
  assert.match(document, /Content-Security-Policy/);
  const wrapper = renderPublishedPageWrapper({ title: "Mi página", mode: "html", html: "<h1>Hola</h1>" });
  assert.ok(wrapper.includes('sandbox="allow-scripts allow-forms allow-popups"'));
  assert.ok(!wrapper.includes("allow-same-origin"));
  assert.ok(wrapper.includes("srcdoc="));
});

test("archived page extensions remain allowlisted and safely rendered", () => {
  const extensions = sanitizePageExtensions([
    { id:"faq-section", selector:"body > main > section:nth-of-type(2)", position:"after", settings:{title:"Ayuda",items:[{title:"¿Cómo creo una cuenta?",text:"Usa Discord."}]} },
    { id:"announcement-banner", position:"page-start", settings:{title:"Aviso",text:"Volvemos pronto"} },
    { id:"table-of-contents", position:"page-start" },
    { id:"back-to-top", position:"page-end" },
    { id:"copy-page-link", position:"page-end" },
    { id:"unknown-plugin", position:"page-end", settings:{html:"<script>alert(1)</script>"} }
  ]);
  assert.equal(extensions.length, 5);
  const runtime = buildPageExtensionRuntime(extensions);
  assert.ok(runtime.css.includes("bixie-ext-faq"));
  assert.ok(runtime.css.includes("bixie-ext-toc"));
  assert.ok(runtime.script.includes("bixie-ext-announcement"));
  assert.ok(runtime.script.includes("bixie-ext-top"));
  assert.ok(runtime.script.includes("bixie-ext-copy-link"));
  assert.ok(runtime.script.includes("IntersectionObserver"));
  assert.ok(!runtime.script.includes("alert(1)"));
});

test("archived project renderer still supports validated multi-page content", () => {
  const project = sanitizePageBuilderProject({
    title: "Sitio multipágina",
    slug: "sitio",
    mode: "blocks",
    blocks: [{ type: "hero", title: "Inicio" }],
    categories: [{ id: "docs", name: "Documentación" }],
    pages: [
      { id: "manual", title: "Manual", slug: "manual", categoryId: "docs", mode: "blocks", blocks: [{ type: "text", title: "Ayuda", text: "Contenido" }] },
      { id: "about", title: "Acerca de", slug: "acerca-de", categoryId: "docs", mode: "html", html: "<main>Hola</main>" }
    ],
    theme: { backgroundType: "solid", backgroundColor: "#123456", accentColor: "#abcdef" }
  });
  assert.equal(project.pages.length, 2);
  assert.equal(project.pages[0].categoryId, "docs");
  assert.equal(project.pages[1].slug, "acerca-de");
  assert.equal(project.theme.backgroundColor, "#123456");
  assert.equal(project.theme.accentColor, "#abcdef");
});
