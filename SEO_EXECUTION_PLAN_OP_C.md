# Plan Técnico de Implementación SEO — Opción C (BioNativa LAB)

**Dominio:** `https://bionativalab.com`  
**Fecha:** 2026-12-11  
**Alcance:** Rescate de posiciones 10–45 en Google Search Console (Paso 4) + Corrección técnica de rutas `.html` + Creación de Landings de Categoría SEO para capturar brechas transaccionales frente a Nutripoint, MarketFit, Organa y HSN.

---

## 1. Fase A — Rescate Rápido (Paso 4) y Fix Técnico

### 1.1 Redirección `301` de `/producto.html` en `_worker.js`
- **Problema actual:** `wrangler.jsonc` tiene `run_worker_first: ["/producto", "/producto.html"]`, por lo que `/producto.html?id=...` responde `200 OK` en lugar de redirigir a `/producto?id=...`, manteniendo URLs duplicadas en Google Search Console (`producto.html?id=cloruro-de-magnesio`, `producto.html?id=sal-de-epsom`).
- **Solución:** En `_worker.js`, si `originalUrl.pathname === "/producto.html"` (o `http://` -> `https://`), devolver `Response.redirect("https://bionativalab.com/producto" + originalUrl.search, 301)`.

### 1.2 Optimización de Artículos en "Striking Distance"
1. **`articulo-creatina.html`** (pos. actual `23.5` – `68.2` en GSC para `creatina`, `creatina monohidratada`):
   - Actualizar `<title>`, `<h1>`, `og:title` y `headline` con enfoque transaccional/informativo de alto CTR en Perú (ej. *Creatina Monohidratada Pura en Perú: Para Qué Sirve, Dosis y Guía 2026*).
   - Actualizar `dateModified` a `2026-12-11` en JSON-LD y fecha visible en la cabecera del artículo.
   - Añadir bloques faltantes detectados frente a competencia (HSN / Nutripoint):
     - Tabla comparativa rápida: **Monohidratada vs. Micronizada 200 Mesh vs. HCl**.
     - Sección de **cómo verificar pureza con Certificado COA** y retención de agua intracelular vs. mito renal.
     - Enlace directo transaccional a `/producto?id=creatina-monohidratada` y `/creatina-peru`.
2. **`articulo-magnesio.html`** (pos. actual `10.0` en `citrato de magnesio usp` y `14.0` en `cloruro de magnesio unguento`):
   - Actualizar `<title>`, `<h1>` y `dateModified` (`2026-12-11`).
   - Añadir sección comparativa **Citrato vs. Glicinato vs. Cloruro vs. Sal de Epsom (tópico/baños)** con enlace directo a cada ficha (`/producto?id=citrato-de-magnesio`, `/producto?id=glicinato-de-magnesio`, `/producto?id=cloruro-de-magnesio`, `/producto?id=sal-de-epsom`).

---

## 2. Fase B — Landings de Categoría Transaccionales (Brechas Paso 3)

Crear 4 páginas de categoría estáticas con URLs limpias (compatibles con Cloudflare Assets + Antigravity Visual Editor), reutilizando el diseño editorial actual de `tienda.html` y `js/products-data.js`:

| Nueva URL | Categoría / Filtro que agrupa | Competidor que ataca esa intención |
| :--- | :--- | :--- |
| `/creatina-peru` (`creatina-peru.html`) | Creatina Monohidratada, Creatina Profit | Nutripoint (`/creatina`) |
| `/magnesio-peru` (`magnesio-peru.html`) | Citrato, Glicinato, Cloruro, Sal de Epsom | Inkafarma / Nutripoint |
| `/proteinas-peru` (`proteinas-peru.html`) | Suero de Leche WPC 80%, Proteína Soya Vegetal | Nutripoint (`/proteina/*`), MarketFit (`/collections/proteinas`) |
| `/aminoacidos-peru` (`aminoacidos-peru.html`) | Glutamina, Arginina, L-Carnitina, Glutamax | Nutripoint (`/aminoacidos-y-recuperacion`), MarketFit (`/collections/aminoacidos`) |

Cada landing incluirá:
- `<link rel="canonical">` limpio, Schema.org `CollectionPage` + `ItemList` + `FAQPage`.
- Introducción editorial técnica (tono *Boticario Científico Moderno*, sin afirmaciones médicas).
- Tarjetas de producto interactivas conectadas al carrito existente (`js/cart.js` / `js/products-data.js`).
- Enlazado interno desde `tienda.html`, los artículos pilar correspondientes y actualización de `sitemap.xml`.

---

## 3. Verificación Post-Implementación
- Pruebas locales con `wrangler dev` / Node para confirmar redirección `301` de `/producto.html?id=...` → `/producto?id=...`.
- Validación de HTML, enlaces internos, canonicals y `sitemap.xml`.
- Despliegue / push y solicitud de re-indexación en Google Search Console.
