# Plan Técnico: Rewriting SSR/SEO en Cloudflare Worker para `/producto?id=...`

**Proyecto:** BioNativa LAB (`https://bionativalab.com`)  
**Fecha:** 2026-12-01  
**Alcance:** Renderizado inicial en el borde (Edge SSR vía `HTMLRewriter` en `_worker.js`) para todas las rutas `/producto?id=...` generadas desde la fuente única de verdad (`data/catalog.master.json` + `data/inventory.master.json`).

---

## 1. Diagnóstico y Decisión de Arquitectura

Actualmente:
- `producto.html` es una plantilla SPA que depende de JavaScript en el cliente (`initProduct()`, `updatePageMeta()`, `renderProductPage()`) para poblar `<title>`, `meta[name="description"]`, `<h1>`, descripción, beneficios, dosificación y el bloque JSON-LD `Product`.
- `_worker.js` (líneas 498-508) solo reescribe `<link id="canonical-url">` con `HTMLRewriter` cuando la ruta es `/producto?id=...`.
- Como Cloudflare Pages sirve `producto.html` para cualquier `/producto?id=...`, un archivo estático por ruta con query string (`?id=...`) no es enrutable directamente por `ASSETS` sin pasar por `_worker.js`.

**Solución elegida:** Reescritura streaming en el Worker de Cloudflare (`_worker.js` + `HTMLRewriter`) respaldada por un módulo generado automáticamente desde el SSOT (`scripts/build-catalog.mjs` -> `functions/_shared/seo-catalog.js`).

### Ventajas
1. **Cero duplicación de plantillas:** `producto.html` sigue siendo la única plantilla visual; el diseño, Tailwind y la interactividad JS del cliente se mantienen intactos.
2. **Sincronización automática (SSOT):** Al ejecutar `node scripts/build-catalog.mjs`, se actualiza `functions/_shared/seo-catalog.js` junto con `js/products-data.js` y `functions/_shared/catalog.js`.
3. **HTML inicial 100% completo para Googlebot y AEO:** Sin esperar ejecución de JS, el HTML devuelto en la primera respuesta HTTP incluye metadatos únicos, canonical exacto, JSON-LD `Product` válido y contenido semántico (`<h1>`, descripción, beneficios y dosificación).

---

## 2. Arquitectura y Flujo de Datos

```mermaid
flowchart LR
    A["data/catalog.master.json + inventory.master.json"] -->|"node scripts/build-catalog.mjs"| B["functions/_shared/seo-catalog.js"]
    B -->|"import"| C["_worker.js (Cloudflare Worker)"]
    D["Request: GET /producto?id=slug"] --> C
    C -->|"env.ASSETS.fetch(request)"| E["producto.html base"]
    C -->|"HTMLRewriter (por producto)"| F["HTML inicial completo (SEO + JSON-LD + H1/Beneficios/Dosificación)"]
```

---

## 3. Cambios Detallados por Archivo

### 3.1. `scripts/build-catalog.mjs`
- Generar el archivo `functions/_shared/seo-catalog.js` exportando `SEO_CATALOG` (mapa o arreglo indexado por `id` de producto) con los campos necesarios para SSR/SEO:
  - `id`, `name`, `shortName`, `brand`, `category`, `categoryName`, `origin`
  - `image`, `variantImages` (para `Product.image` en JSON-LD y `og:image`)
  - `price` (precio web de la variante por defecto), `availability` (`InStock` o `OutOfStock` según `inventory.master.json`)
  - `rating`, `reviewsCount`
  - `description`, `benefits` (array), `howToUse`, `dosage` (`scoopEquivalent`, `timingText`, `frequencyText`)

### 3.2. `functions/_shared/product-seo.js` (nuevo módulo helper para `_worker.js`)
Para mantener `_worker.js` limpio y modular:
- Función `buildProductMeta(product)` que construye:
  - `title`: `${product.name} | BioNativa LAB Perú`
  - `description`: `${product.shortName}: ${product.description.slice(0, 155)}` (escapado HTML)
  - `canonicalUrl`: `https://bionativalab.com/producto?id=${encodeURIComponent(product.id)}`
  - `ogImage`: `https://bionativalab.com/${product.image}`
- Función `buildProductJsonLd(product, canonicalUrl)` que genera el JSON-LD `schema.org/Product` completo (incluyendo `offers` con `priceCurrency: "PEN"`, `price`, `availability`, `shippingDetails`, `hasMerchantReturnPolicy`, `seller`, y `aggregateRating`).
- Función `buildProductSsrHtml(product)` que genera el contenido semántico inicial dentro de `#product-container`:
  - `<h1>` con `product.name`
  - Párrafo con `product.description`
  - Sección de **Beneficios** (`<ul>` con `product.benefits`)
  - Sección de **Dosificación y Modo de Uso** (`product.howToUse`, `dosage.scoopEquivalent`, `dosage.timingText`)
  - Nota: Cuando el navegador ejecuta `producto.html`, `renderProductPage()` reemplaza `#product-container` con la interfaz interactiva completa (calculadora de dosis, selector de variantes, pestañas, carrito), sin parpadeo ni conflicto.
- Función `rewriteProductResponse(response, prodId)` usando `HTMLRewriter`:
  - Si `prodId` existe en `SEO_CATALOG`:
    - Reescribe `title#page-title`
    - Reescribe `meta#meta-description`, `meta#og-description`, `meta#twitter-description`
    - Reescribe `link#canonical-url`, `meta#og-url`
    - Reescribe `meta#og-title`, `meta#twitter-title`, `meta#og-image`, `meta#twitter-image`
    - Reescribe `script#schema-product` con el JSON-LD `Product`
    - Reescribe `li#breadcrumb-product` con `product.shortName`
    - Inserta `buildProductSsrHtml(product)` dentro de `div#product-container`
  - Si `/producto` no tiene `id` o el `id` no existe en `SEO_CATALOG`:
    - Fija `link#canonical-url` a `https://bionativalab.com/tienda`
    - Fija `meta#meta-robots` a `noindex, follow`

### 3.3. `_worker.js`
- Importar `rewriteProductResponse` desde `./functions/_shared/product-seo.js`.
- En el bloque `else if ("ASSETS")` cuando `originalUrl.pathname === "/producto"` (o `/producto.html`):
  - Delegar la transformación de la respuesta a `rewriteProductResponse(response, originalUrl.searchParams.get("id"))`.

---

## 4. Plan de Verificación

1. Ejecutar `node scripts/build-catalog.mjs` y verificar la generación correcta de `functions/_shared/seo-catalog.js`.
2. Probar la lógica de `buildProductMeta`, `buildProductJsonLd` y `buildProductSsrHtml` con un script de prueba en Node.js sobre productos de BioNativa LAB y Profit Pharma.
3. Si `wrangler` está disponible localmente, verificar que `_worker.js` compila/levanta sin errores y devuelve `<title>`, `<meta name="description">`, `<link rel="canonical">`, `<h1>`, descripción, beneficios, dosificación y JSON-LD `Product` en el HTML inicial de `/producto?id=creatina-monohidratada` (sin ejecutar JS).
