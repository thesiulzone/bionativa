import fs from "node:fs";
import path from "node:path";

const BASE_URL = "https://bionativalab.com";
const DEFAULT_SHIPPING_PEN = 14.0;

function encodeUrlPath(relPath) {
  return String(relPath)
    .replace(/^\/+/, "")
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
}

function truncateText(text, maxLen) {
  const clean = String(text ?? "").replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(" ");
  return (lastSpace > maxLen * 0.5 ? sliced.slice(0, lastSpace) : sliced).trim() + "…";
}

function toAmountMicros(amount) {
  return String(Math.round(Number(amount) * 1_000_000));
}

function resolveBrandName(brandSlug) {
  if (brandSlug === "profit-pharma") return "Profit Pharma";
  return "BioNativa LAB";
}

function resolveAvailability(inv) {
  if (!inv) return "OUT_OF_STOCK";
  const net = (inv.stockAvailable ?? 0) - (inv.stockReserved ?? 0);
  if (net <= 0 && !inv.allowBackorder) return "OUT_OF_STOCK";
  return "IN_STOCK";
}

/**
 * Construye el payload ProductInput compatible con Google Merchant API v1
 * (endpoint: accounts.productInputs.insert).
 */
export function buildMerchantFeed(rootDir = process.cwd(), options = {}) {
  const defaultOnly = Boolean(options.defaultOnly);
  const catalogPath = path.join(rootDir, "data/catalog.master.json");
  const inventoryPath = path.join(rootDir, "data/inventory.master.json");

  const catalog = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
  const inventory = JSON.parse(fs.readFileSync(inventoryPath, "utf8"));

  const productInputs = [];

  for (const product of catalog) {
    if (product.active === false) continue;

    const activeVariants = (product.variants || []).filter((v) => v.active !== false);
    if (activeVariants.length === 0) continue;

    const variantsToExport = defaultOnly
      ? [activeVariants.find((v) => v.id === product.defaultVariant) || activeVariants[0]]
      : activeVariants;

    const brandName = resolveBrandName(product.brand);
    const hasMultipleVariants = activeVariants.length > 1;
    const productLink = `${BASE_URL}/producto?id=${encodeURIComponent(product.id)}`;

    for (const variant of variantsToExport) {
      const inv = inventory[variant.sku];
      const availability = resolveAvailability(inv);
      const imageRel = variant.image || product.image;
      const imageLink = `${BASE_URL}/${encodeUrlPath(imageRel)}`;

      const webPrice = Number(variant.pricing?.webPrice ?? 0);
      const regularPrice = variant.pricing?.regularPrice ? Number(variant.pricing.regularPrice) : null;
      const hasDiscount = regularPrice !== null && regularPrice > webPrice;

      const rawTitle = hasMultipleVariants && variant.name
        ? `${product.name} - ${variant.name}`
        : product.name;

      const productAttributes = {
        title: truncateText(rawTitle, 150),
        description: truncateText(product.description || product.seoDescription || product.name, 5000),
        link: productLink,
        imageLink,
        availability,
        condition: "NEW",
        brand: brandName,
        mpn: variant.sku,
        identifierExists: false,
        price: {
          amountMicros: toAmountMicros(hasDiscount ? regularPrice : webPrice),
          currencyCode: "PEN"
        },
        ...(hasDiscount
          ? {
              salePrice: {
                amountMicros: toAmountMicros(webPrice),
                currencyCode: "PEN"
              }
            }
          : {}),
        ...(hasMultipleVariants ? { itemGroupId: product.skuMaster || product.id } : {}),
        ...(variant.weight ? { size: String(variant.weight) } : {}),
        ...(product.categoryName ? { productTypes: [product.categoryName] } : {}),
        shipping: [
          {
            country: "PE",
            price: {
              amountMicros: toAmountMicros(DEFAULT_SHIPPING_PEN),
              currencyCode: "PEN"
            }
          }
        ]
      };

      productInputs.push({
        contentLanguage: "es",
        feedLabel: "PE",
        offerId: variant.sku,
        productAttributes
      });
    }
  }

  const outPath = path.join(rootDir, "data/merchant-api-products.json");
  fs.writeFileSync(outPath, JSON.stringify(productInputs, null, 2), "utf8");

  return {
    outPath,
    totalItems: productInputs.length,
    inStock: productInputs.filter((p) => p.productAttributes.availability === "IN_STOCK").length,
    outOfStock: productInputs.filter((p) => p.productAttributes.availability === "OUT_OF_STOCK").length
  };
}

const isDirectRun =
  process.argv[1] &&
  (path.resolve(process.argv[1]) ===
    path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")) ||
    process.argv[1].endsWith("build-merchant-feed.mjs"));

if (isDirectRun) {
  const defaultOnly = process.argv.includes("--default-only");
  const result = buildMerchantFeed(process.cwd(), { defaultOnly });
  console.log(
    `Archivo Merchant API generado: ${result.outPath} (${result.totalItems} productos/variantes: ${result.inStock} IN_STOCK, ${result.outOfStock} OUT_OF_STOCK).`
  );
}
