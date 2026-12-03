# AI Code Generation Rules

**IMPORTANT**: When generating or modifying HTML, JSX, or TSX code in this project, ALWAYS follow these rules for compatibility with the Antigravity Visual Editor.

## Required Structure

1. **Use proper tag structure** - Opening/closing tags on separate lines, properly indented
2. **Add identifiers** - Give key sections `id` or `class`/`className` attributes
3. **No fragments for editable elements** - Avoid `<>...</>` for elements that need visual editing
4. **Wrap logical groups** - Cards, list items, etc. should be wrapped in container elements
5. **Direct text content** - Use `<p>Text here</p>` not `<p>{textVariable}</p>` for editable text
6. **Inline styles in JSX** - Use `style={{ camelCase: 'value' }}` format

## Quick Examples

**DO:**
```jsx
<section id="features" className="features-section">
  <div className="feature-card">
    <h3>Feature Title</h3>
    <p>Feature description text here.</p>
  </div>
</section>
```

**DON'T:**
```jsx
<>
  <h3>{title}</h3>
  <p>{description}</p>
</>
```

## Full Guidelines

See `.agent/workflows/code-generation.md` for complete rules.

## Price List & SSOT Rule

Whenever any product price or cost changes in `data/catalog.master.json`, ALWAYS run `node scripts/build-catalog.mjs` so that `js/products-data.js`, `functions/_shared/catalog.js`, and `LISTA DE PRECIOS/LISTA_PRECIOS_BIONATIVA_LAB_2026.xlsx` are automatically regenerated together.

## Google Merchant Center Sync Rule

Whenever pushing updates to GitHub (or updating `data/catalog.master.json` / `data/inventory.master.json`), ALWAYS regenerate the Merchant API feed and sync products to Google Merchant Center:
1. Run `npm run build:merchant` (`node scripts/build-merchant-feed.mjs`) to update `data/merchant-api-products.json`.
2. Run `npm run upload:merchant` (`node scripts/upload-merchant-api.mjs`) with `MERCHANT_ACCOUNT_ID=5923250019`, `MERCHANT_DATA_SOURCE_ID=10801910054`, and the local `GOOGLE_APPLICATION_CREDENTIALS` service account JSON (never commit private key JSON files to Git).
