# Plan Técnico: Guías Pilares de Espirulina y Proteínas (BioNativa LAB)

**Proyecto:** BioNativa LAB (`https://bionativalab.com`)  
**Fecha:** 01 de Diciembre, 2026  
**Prioridad SEO:** Segundo lugar (después de Movida 2: Colágeno y Omega 3, publicados el `2026-12-01`)

---

## 1. Objetivo y Alcance SEO / AEO

Crear dos guías técnicas comparativas alineadas al sistema editorial **Aplós** (mismo layout, tipografía, paleta y estructura Schema.org que `articulo-colageno.html` y `articulo-omega-3.html`) para capturar demanda informacional-transaccional y transferir autoridad interna hacia las fichas de producto ya indexadas en Google Search Console:

| Guía | URL Limpia / Canónica | Demanda Estimada | Fichas de Producto Enlazadas |
| :--- | :--- | :--- | :--- |
| **Espirulina Pura** | `https://bionativalab.com/articulo-espirulina` | ~14,800 est./mes | [`producto?id=espirulina-pura`](https://bionativalab.com/producto?id=espirulina-pura) |
| **Proteína Whey vs. Vegetal** | `https://bionativalab.com/articulo-proteinas` | ~7,600 est./mes | [`producto?id=proteina-suero-leche-80`](https://bionativalab.com/producto?id=proteina-suero-leche-80), [`producto?id=proteina-soya-vegetal`](https://bionativalab.com/producto?id=proteina-soya-vegetal) |

---

## 2. Arquitectura de Archivos a Crear y Modificar

1. **`articulo-espirulina.html`** *(Nuevo)*
   - **Meta & SEO:** `<title>`, `<meta name="description">`, `<link rel="canonical" href="https://bionativalab.com/articulo-espirulina" />`, Open Graph y Twitter Card con imagen `img/products/espirulina-pura-bolsa-1kg.jpg`.
   - **Datos Estructurados (JSON-LD):** `@graph` con `Article` + `FAQPage` (3 preguntas frecuentes técnicas sobre espirulina en polvo vs. tabletas/rellenos, hemoglobina/hierro vegetal y control de metales pesados vía COA).
   - **Secciones del artículo:**
     1. *Hero* con badge de categoría, título H1, fecha de publicación y tiempo de lectura.
     2. *Resumen Ejecutivo / Respuesta Rápida* (optimizado para AEO / AI Overviews).
     3. *Tabla Comparativa Técnica:* Espirulina Pura Deshidratada en Frío (120 Mesh, *Arthrospira platensis* 100%) vs. Tabletas/Fórmulas Comerciales con aglutinantes.
     4. *Protocolo de Dosificación y Combinaciones:* 3 g a 5 g diarios (1 cucharadita), sinergia con Vitamina C (`producto?id=ascorbato-de-sodio`) para absorción de hierro.
     5. *Seguridad y Certificado COA por Lote:* Verificación de metales pesados, microcistinas y microbiología.
     6. *Bloque CTA Comercial:* Enlace directo a `producto?id=espirulina-pura` (Bolsa 1 kg desde S/ 91.00 web y Tambor 25 kg).

2. **`articulo-proteinas.html`** *(Nuevo)*
   - **Meta & SEO:** `<title>`, `<meta name="description">`, `<link rel="canonical" href="https://bionativalab.com/articulo-proteinas" />`, Open Graph y Twitter Card con imagen `img/products/proteina-suero-leche-80-bolsa-1kg.jpg`.
   - **Datos Estructurados (JSON-LD):** `@graph` con `Article` + `FAQPage` (3 preguntas frecuentes técnicas sobre Whey WPC 80 pura vs. proteínas saborizadas con maltodextrina/gomas, Aislado de Soya 90% No-GMO para intolerantes a la lactosa/veganos, y verificación proteica por COA).
   - **Secciones del artículo:**
     1. *Hero* con badge de categoría, título H1, fecha de publicación y tiempo de lectura.
     2. *Resumen Ejecutivo / Respuesta Rápida* (cuándo elegir Whey WPC 80 vs. Proteína Vegetal de Soya 90%).
     3. *Tabla Comparativa Técnica:* Proteína de Suero WPC 80% Pura (`producto?id=proteina-suero-leche-80`) vs. Aislado de Soya 90% No-GMO (`producto?id=proteina-soya-vegetal`) vs. Proteínas comerciales con saborizantes/espesantes.
     4. *Protocolo de Dosificación y Sinergias:* Porción estándar de 30 g (1 a 2 veces al día), combinación con Creatina Monohidratada (`producto?id=creatina-monohidratada` y guía `articulo-creatina`).
     5. *Pureza y Certificado COA por Lote:* Porcentaje real de proteína neta (80.2% en WPC80 / 90% en Soya SPI90) sin rellenos ni aminoácidos añadidos (*amino spiking*).
     6. *Bloque CTA Dual:* Enlaces directos a `producto?id=proteina-suero-leche-80` (Bolsa 1 kg S/ 131.60 web) y `producto?id=proteina-soya-vegetal` (Bolsa 1 kg S/ 39.90 web).

3. **`blog.html`** *(Actualización)*
   - Añadir las dos tarjetas de guía en la grilla de artículos (`articulo-espirulina` y `articulo-proteinas`) manteniendo el mismo diseño de card, badges, extracto y enlace limpio sin `.html`.

4. **`sitemap.xml`** *(Actualización)*
   - Añadir las entradas `<url>` para `https://bionativalab.com/articulo-espirulina` y `https://bionativalab.com/articulo-proteinas` con `priority` `0.85` y `changefreq` `monthly`.

---

## 3. Nota sobre Publicación vs. Validación de Movida 2

- Las guías de la **Movida 2** (`articulo-colageno.html` y `articulo-omega-3.html`) tienen fecha `2026-12-01` (hoy).
- Podemos **crear y publicar ambas guías ahora** (incluyendo `blog.html` y `sitemap.xml`) para que queden listas en tu próximo despliegue, o **crear solo los archivos HTML** sin enlazarlos todavía en `blog.html`/`sitemap.xml` hasta validar Search Console.
