import fs from "node:fs";
import path from "node:path";

const BASE_URL = "https://bionativalab.com";

function escapeXml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function encodeUrlPath(relPath) {
  return String(relPath)
    .replace(/^\/+/, "")
    .split("/")
    .map(seg => encodeURIComponent(seg))
    .join("/");
}

/**
 * Genera sitemap.xml automáticamente desde las rutas limpias del sitio y data/catalog.master.json.
 */
export function buildSitemap(rootDir = process.cwd()) {
  const today = new Date().toISOString().slice(0, 10);
  const catalogPath = path.join(rootDir, "data/catalog.master.json");
  const catalog = JSON.parse(fs.readFileSync(catalogPath, "utf8"));

  const staticPages = [
    { loc: "/", changefreq: "daily", priority: "1.0" },
    { loc: "/tienda", changefreq: "daily", priority: "0.9" },
    { loc: "/creatina-peru", changefreq: "weekly", priority: "0.9" },
    { loc: "/magnesio-peru", changefreq: "weekly", priority: "0.9" },
    { loc: "/proteinas-peru", changefreq: "weekly", priority: "0.9" },
    { loc: "/aminoacidos-peru", changefreq: "weekly", priority: "0.9" },
    { loc: "/nosotros", changefreq: "weekly", priority: "0.85" },
    { loc: "/blog", changefreq: "weekly", priority: "0.8" },
    { loc: "/articulo-magnesio", changefreq: "monthly", priority: "0.85" },
    { loc: "/articulo-ashwagandha", changefreq: "monthly", priority: "0.85" },
    { loc: "/articulo-creatina", changefreq: "monthly", priority: "0.85" },
    { loc: "/articulo-colageno", changefreq: "monthly", priority: "0.85" },
    { loc: "/articulo-espirulina", changefreq: "monthly", priority: "0.85" },
    { loc: "/articulo-proteinas", changefreq: "monthly", priority: "0.85" },
    { loc: "/articulo-omega-3", changefreq: "monthly", priority: "0.85" },
    { loc: "/envios-y-cobertura", changefreq: "monthly", priority: "0.7" },
    { loc: "/contacto", changefreq: "monthly", priority: "0.6" },
    { loc: "/reclamaciones", changefreq: "monthly", priority: "0.4" },
    { loc: "/terminos-y-privacidad", changefreq: "yearly", priority: "0.3" }
  ];

  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
    '        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    "  <!-- Core Pages & Blog Pillar Articles -->"
  ];

  for (const page of staticPages) {
    lines.push("  <url>");
    lines.push(`    <loc>${escapeXml(`${BASE_URL}${page.loc}`)}</loc>`);
    lines.push(`    <lastmod>${today}</lastmod>`);
    lines.push(`    <changefreq>${page.changefreq}</changefreq>`);
    lines.push(`    <priority>${page.priority}</priority>`);
    lines.push("  </url>");
  }

  lines.push("");
  lines.push(`  <!-- Complete Catalog (${catalog.length} Products: BioNativa LAB & Profit Pharma) -->`);

  for (const product of catalog) {
    if (product.active === false) continue;
    const isFlagship = product.brand === "bionativa-lab";
    const priority = isFlagship ? "0.85" : "0.75";
    const productUrl = `${BASE_URL}/producto?id=${encodeURIComponent(product.id)}`;

    lines.push("  <url>");
    lines.push(`    <loc>${escapeXml(productUrl)}</loc>`);
    lines.push(`    <lastmod>${today}</lastmod>`);
    lines.push("    <changefreq>weekly</changefreq>");
    lines.push(`    <priority>${priority}</priority>`);
    if (product.image) {
      const imgUrl = `${BASE_URL}/${encodeUrlPath(product.image)}`;
      lines.push("    <image:image>");
      lines.push(`      <image:loc>${escapeXml(imgUrl)}</image:loc>`);
      lines.push(`      <image:title>${escapeXml(product.name)}</image:title>`);
      lines.push("    </image:image>");
    }
    lines.push("  </url>");
  }

  lines.push("</urlset>");
  lines.push("");

  const outPath = path.join(rootDir, "sitemap.xml");
  fs.writeFileSync(outPath, lines.join("\n"), "utf8");
  return { totalStatic: staticPages.length, totalProducts: catalog.filter(p => p.active !== false).length };
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
if (isDirectRun || process.argv[1]?.endsWith("build-sitemap.mjs")) {
  const res = buildSitemap();
  console.log(`sitemap.xml generado: ${res.totalStatic} páginas + ${res.totalProducts} productos = ${res.totalStatic + res.totalProducts} URLs.`);
}
