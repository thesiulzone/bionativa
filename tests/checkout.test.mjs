import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { buildCheckout, SERVER_PROMOTIONS } from "../functions/_shared/checkout.js";
import { CATALOG } from "../functions/_shared/catalog.js";
import { onRequestPost } from "../functions/api/create-preference.js";
import { onRequestGet } from "../functions/api/payment-status.js";
import worker from "../_worker.js";
import { validateCatalog } from "../scripts/validate-catalog.mjs";

function loadBrowserData() {
  const context = { window: {} };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync("js/products-data.js", "utf8"), context);
  vm.runInContext(fs.readFileSync("js/promotions-data.js", "utf8"), context);
  return context.window;
}

test("server catalog matches browser product ids, variants, and prices", () => {
  const products = loadBrowserData().BIONATIVA_PRODUCTS;
  const serverNormalized = CATALOG.map(product => ({
    id: product.id,
    name: product.name,
    category: product.category,
    variants: product.variants?.map(variant => ({ id: variant.id, name: variant.name, price: variant.price })) || null,
    price: product.price
  }));
  const browserNormalized = products.map(product => ({
    id: product.id,
    name: product.name,
    category: product.category,
    variants: product.variants?.map(variant => ({ id: variant.id, name: variant.name, price: variant.price })) || null,
    price: product.price
  }));
  assert.deepEqual(JSON.parse(JSON.stringify(serverNormalized)), JSON.parse(JSON.stringify(browserNormalized)));
});

test("SSOT master catalog, inventory, and COA lots pass mandatory validation", () => {
  const catalog = JSON.parse(fs.readFileSync("data/catalog.master.json", "utf8"));
  const inventory = JSON.parse(fs.readFileSync("data/inventory.master.json", "utf8"));
  const coaLots = JSON.parse(fs.readFileSync("data/coa-lots.master.json", "utf8"));
  const summary = validateCatalog({ catalog, inventory, coaLots, rootDir: process.cwd() });
  assert.equal(summary.productsCount, catalog.length);
  assert.ok(summary.skusCount >= catalog.length);
  assert.ok(summary.lotsCount >= 8);
});

test("enabled product promotions match the catalog and lower its regular price", () => {
  const { BIONATIVA_PROMOTIONS_DEFAULT: promotions } = loadBrowserData();
  for (const rule of promotions.productDiscounts.filter(entry => entry.enabled)) {
    const product = CATALOG.find(entry => entry.id === rule.targetId);
    const variant = product?.variants?.find(entry => entry.id === rule.variantId);
    assert.ok(variant, `Unknown promoted product/variant: ${rule.targetId}/${rule.variantId}`);
    assert.equal(rule.regularPrice, variant.price);
    assert.ok(rule.promoPrice > 0 && rule.promoPrice < variant.price);
  }
  for (const combo of promotions.combos.filter(entry => entry.enabled)) {
    assert.ok(combo.items.every(item => CATALOG.some(product => product.id === item.productId && product.variants?.some(variant => variant.id === item.variantId))));
    assert.ok(combo.comboPrice < combo.regularTotalPrice);
  }
});

test("server promotion rules match the browser defaults", () => {
  const { BIONATIVA_PROMOTIONS_DEFAULT: browser } = loadBrowserData();
  for (const rule of SERVER_PROMOTIONS.productDiscounts) {
    const match = browser.productDiscounts.find(entry => entry.enabled && entry.targetId === rule.productId && entry.variantId === rule.variantId);
    assert.ok(match);
    assert.equal(match.regularPrice, rule.regularPrice);
    assert.equal(match.promoPrice, rule.promoPrice);
  }
  for (const rule of SERVER_PROMOTIONS.volumeOffers) {
    const match = browser.volumeOffers.find(entry => entry.enabled && entry.productId === rule.productId);
    assert.ok(match);
    assert.equal(match.minQuantity, rule.minQuantity);
    assert.equal(match.discountType, "percent");
    assert.equal(match.discountValue, rule.discountPercent);
  }
  for (const rule of SERVER_PROMOTIONS.coupons) {
    const match = browser.coupons.find(entry => entry.enabled && entry.code === rule.code);
    assert.ok(match);
    assert.equal(match.discountType, rule.type);
    assert.equal(match.discountValue, rule.value);
    assert.equal(match.minSpend, rule.minSpend);
    assert.equal(match.startDate, rule.startDate);
    assert.equal(match.endDate, rule.endDate);
  }
});

test("checkout ignores client prices and calculates verified total", () => {
  const checkout = buildCheckout({
    items: [{ productId: "creatina-monohidratada", variantId: "bolsa-1kg", quantity: 1, price: 0, name: "Free" }],
    shippingId: "lima-express",
    payer: {}
  });
  assert.equal(checkout.total, 90.99);
  assert.equal(Number(checkout.items.reduce((sum, item) => sum + item.unit_price * item.quantity, 0).toFixed(2)), checkout.total);
  assert.match(checkout.externalReference, /^BN-/);
});

test("checkout applies the configured product, volume, and coupon discounts", () => {
  const checkout = buildCheckout({
    items: [{ productId: "creatina-monohidratada", variantId: "bolsa-1kg", quantity: 2 }],
    shippingId: "lima-express",
    couponCode: "semanabionativa"
  });
  assert.equal(checkout.total, 139.62);
});

test("checkout rejects invalid products, quantities, and shipping options", () => {
  assert.throws(() => buildCheckout({ items: [{ productId: "made-up", variantId: "x", quantity: 1 }], shippingId: "lima-express" }));
  assert.throws(() => buildCheckout({ items: [{ productId: "creatina-monohidratada", variantId: "bolsa-1kg", quantity: 21 }], shippingId: "lima-express" }));
  assert.throws(() => buildCheckout({ items: [{ productId: "creatina-monohidratada", variantId: "bolsa-1kg", quantity: 1 }], shippingId: "free-shipping" }));
});

test("preference endpoint validates server pricing before calling Mercado Pago", async () => {
  const originalFetch = globalThis.fetch;
  let preference;
  globalThis.fetch = async (_url, options) => {
    preference = JSON.parse(options.body);
    return Response.json({ id: "pref-123", init_point: "https://mercadopago.test/checkout" });
  };
  try {
    const response = await onRequestPost({
      request: new Request("https://bionativalab.com/api/create-preference", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: [{ productId: "creatina-monohidratada", variantId: "bolsa-1kg", quantity: 1, price: 0 }],
          shippingId: "provincia-agencia",
          payer: {
            name: "Cliente",
            doc: "12345678",
            shippingDetails: {
              mode: "provincia",
              agency: "Shalom",
              destination: "Arequipa / Arequipa / Yanahuara",
              originOffice: "Agencia de Origen Lima (Despacho desde Almacén BioNativa Lima)",
              destinationOffice: "Terminal Shalom Av. Parra 123"
            }
          }
        })
      }),
      env: { MP_ACCESS_TOKEN: "server-secret" }
    });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.total, 93.09);
    assert.equal(preference.metadata.shipping_mode, "provincia");
    assert.equal(preference.metadata.agency, "Shalom");
    assert.equal(preference.metadata.destination, "Arequipa / Arequipa / Yanahuara");
    assert.equal(preference.items.reduce((sum, item) => sum + item.unit_price * item.quantity, 0), data.total);
    assert.match(preference.external_reference, /^BN-/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("payment status requires a numeric payment id and asks Mercado Pago", async () => {
  const originalFetch = globalThis.fetch;
  let queriedUrl = "";
  globalThis.fetch = async url => {
    queriedUrl = url;
    return Response.json({ status: "approved" });
  };
  try {
    const invalid = await onRequestGet({ request: new Request("https://bionativalab.com/api/payment-status?payment_id=%3Cscript%3E") , env: { MP_ACCESS_TOKEN: "server-secret" } });
    assert.equal(invalid.status, 400);
    const response = await onRequestGet({ request: new Request("https://bionativalab.com/api/payment-status?payment_id=12345"), env: { MP_ACCESS_TOKEN: "server-secret" } });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).status, "approved");
    assert.equal(queriedUrl, "https://api.mercadopago.com/v1/payments/12345");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Cloudflare worker routes payment verification to the server handler", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ status: "approved" });
  try {
    const response = await worker.fetch(
      new Request("https://bionativalab.com/api/payment-status?payment_id=12345"),
      { MP_ACCESS_TOKEN: "server-secret" },
      { waitUntil() {} }
    );
    assert.equal(response.status, 200);
    assert.equal((await response.json()).status, "approved");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("RED: ignora linkBenefits arbitrarios enviados por el cliente sin respaldo en PROMOTIONS_KV", () => {
  const result = buildCheckout(
    {
      items: [{ productId: "creatina-monohidratada", variantId: "bolsa-1kg", quantity: 1 }],
      shippingId: "lima-express",
      linkBenefits: {
        discountType: "percent",
        discountValue: 100,
        freeShippingOver200: true
      }
    },
    null
  );

  // Precio base: S/ 89.90 + S/ 12.00 envío + 4.71% comisión = S/ 106.70 (nunca 0 ni envío gratis)
  assert.equal(result.shippingCost, 12);
  assert.ok(result.total > 100, `Total manipulado detectado: ${result.total}`);
});

test("RED: expone erpItems con la cantidad real comprada y sin líneas de envío/recargo", () => {
  const result = buildCheckout(
    {
      items: [{ productId: "creatina-monohidratada", variantId: "bolsa-1kg", quantity: 3 }],
      shippingId: "lima-express"
    },
    null
  );

  assert.ok(Array.isArray(result.erpItems), "Falta result.erpItems para el ERP");
  assert.equal(result.erpItems.length, 1);
  assert.equal(result.erpItems[0].quantity, 3);
  assert.equal(result.erpItems[0].unitPrice, 89.9);
});
