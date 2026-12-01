import { SEO_CATALOG } from "./seo-catalog.js";

const BASE_URL = "https://bionativalab.com";

const PRODUCT_GUIDE_LINKS = {
  "citrato-de-potasio": {
    href: "/articulo-magnesio",
    title: "Guía Clínica de Magnesio y Sinergia Electrolítica con Citrato de Potasio"
  },
  "citrato-de-magnesio": {
    href: "/articulo-magnesio",
    title: "Citrato vs. Glicinato vs. Cloruro de Magnesio: ¿Cuál elegir?"
  },
  "glicinato-de-magnesio": {
    href: "/articulo-magnesio",
    title: "Citrato vs. Glicinato vs. Cloruro de Magnesio: ¿Cuál elegir?"
  },
  "cloruro-de-magnesio": {
    href: "/articulo-magnesio",
    title: "Citrato vs. Glicinato vs. Cloruro de Magnesio: ¿Cuál elegir?"
  },
  "ashwagandha-pura": {
    href: "/articulo-ashwagandha",
    title: "Ashwagandha en Perú: Para Qué Sirve, Cortisol, Dosis y Cómo Tomarla"
  },
  "creatina-monohidratada": {
    href: "/articulo-creatina",
    title: "Creatina Monohidratada en Perú: Dosis, Mitos y Pureza COA"
  },
  "colageno-hidrolizado": {
    href: "/articulo-colageno",
    title: "Colágeno Hidrolizado: Tipos, Beneficios y Sinergia con Vitamina C"
  },
  "espirulina-pura": {
    href: "/articulo-espirulina",
    title: "Espirulina Pura en Polvo en Perú: Beneficios, Dosis y Control COA"
  },
  "proteina-suero-whey": {
    href: "/articulo-proteinas",
    title: "Whey Protein 80% vs. Proteína de Soya 90%: Comparativa Técnica"
  },
  "proteina-soya-vegetal": {
    href: "/articulo-proteinas",
    title: "Whey Protein 80% vs. Proteína de Soya 90%: Comparativa Técnica"
  },
  "omega-3-epa-dha": {
    href: "/articulo-omega-3",
    title: "Omega 3 EPA y DHA: Beneficios Cardiovasculares y Pureza"
  }
};

/**
 * Escapa caracteres especiales HTML para evitar inyección en atributos o texto SSR.
 */
function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Recorta un texto en límites de palabra para respetar el máximo de caracteres SEO.
 */
function truncateWords(text, maxLen, suffix = "") {
  const clean = String(text ?? "").replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  const limit = maxLen - suffix.length;
  if (limit <= 0) return clean.slice(0, maxLen);
  const sliced = clean.slice(0, limit);
  const lastSpace = sliced.lastIndexOf(" ");
  let base = (lastSpace > limit * 0.4 ? sliced.slice(0, lastSpace) : sliced)
    .replace(/[,:;.\-—(\/\s]+$/, "");
  // Evita dejar paréntesis abiertos sin cerrar tras el recorte
  const openIdx = base.lastIndexOf("(");
  if (openIdx !== -1 && base.indexOf(")", openIdx) === -1) {
    base = base.slice(0, openIdx).replace(/[,:;.\-—\s]+$/, "");
  }
  return `${base}${suffix}`;
}

/**
 * Construye los metadatos SEO y Open Graph específicos de un producto (<=60 y <=160 chars).
 */
export function buildProductMeta(product) {
  const brandSuffixes = [" | BioNativa LAB Perú", " | BioNativa LAB", " | BioNativa"];
  const nameCandidates = [product.name, product.shortName].filter(Boolean);
  let title = "";
  for (const suffix of brandSuffixes) {
    for (const candidate of nameCandidates) {
      const candidateTitle = `${candidate}${suffix}`;
      if (candidateTitle.length <= 60) {
        title = candidateTitle;
        break;
      }
    }
    if (title) break;
  }
  if (!title) {
    const baseName = product.shortName && product.shortName.length < (product.name || "").length
      ? product.shortName
      : product.name;
    const brand = " | BioNativa LAB";
    title = `${truncateWords(baseName, 60 - brand.length)}${brand}`;
  }

  const rawDesc = String(product.description || "").replace(/\s+/g, " ").trim();
  const prefixedDesc = product.shortName ? `${product.shortName}: ${rawDesc}` : rawDesc;
  let description = prefixedDesc;
  if (description.length > 160) {
    description = rawDesc.length <= 160 && rawDesc.length >= 70
      ? rawDesc
      : truncateWords(prefixedDesc, 160, "…");
  }

  const canonicalUrl = `${BASE_URL}/producto?id=${encodeURIComponent(product.id)}`;
  const primaryImage = `${BASE_URL}/${product.image}`;

  return { title, description, canonicalUrl, primaryImage };
}

/**
 * Construye el objeto JSON-LD Schema.org Product para Google Rich Results.
 */
export function buildProductJsonLd(product, canonicalUrl) {
  const brandName = product.brand === "profit-pharma" ? "Profit Pharma" : "BioNativa LAB";
  const allImages = (product.images && product.images.length ? product.images : [product.image])
    .filter(Boolean)
    .map((img) => `${BASE_URL}/${img}`);

  return {
    "@context": "https://schema.org/",
    "@type": "Product",
    name: product.name,
    image: allImages,
    description: product.description,
    sku: product.id,
    brand: {
      "@type": "Brand",
      name: brandName
    },
    offers: {
      "@type": "Offer",
      url: canonicalUrl,
      priceCurrency: "PEN",
      price: product.price,
      validFrom: "2026-01-01",
      priceValidUntil: "2027-12-31",
      availability: product.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
      shippingDetails: {
        "@type": "OfferShippingDetails",
        shippingRate: {
          "@type": "MonetaryAmount",
          value: "14.00",
          currency: "PEN"
        },
        shippingDestination: {
          "@type": "DefinedRegion",
          addressCountry: "PE"
        },
        deliveryTime: {
          "@type": "ShippingDeliveryTime",
          handlingTime: {
            "@type": "QuantitativeValue",
            minValue: 0,
            maxValue: 1,
            unitCode: "DAY"
          },
          transitTime: {
            "@type": "QuantitativeValue",
            minValue: 1,
            maxValue: 4,
            unitCode: "DAY"
          }
        }
      },
      hasMerchantReturnPolicy: {
        "@type": "MerchantReturnPolicy",
        applicableCountry: "PE",
        returnPolicyCategory: "https://schema.org/MerchantReturnNotPermitted"
      },
      seller: {
        "@type": "Organization",
        name: "BioNativa LAB"
      }
    },
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: product.rating,
      reviewCount: product.reviewsCount
    }
  };
}

/**
 * Construye el HTML semántico inicial (H1, descripción, beneficios y dosificación)
 * para que Googlebot lo lea antes de la hidratación en el cliente.
 */
export function buildProductSsrHtml(product) {
  const benefitsHtml = (product.benefits || [])
    .map((b) => `<li class="flex items-start gap-2 text-sm text-stone-700"><span>•</span><span>${escapeHtml(b)}</span></li>`)
    .join("");

  const dosageLines = [
    product.howToUse ? `<p class="text-sm text-stone-700 leading-relaxed">${escapeHtml(product.howToUse)}</p>` : "",
    product.dosage?.scoopEquivalent ? `<p class="text-xs text-stone-600"><strong>Medida aproximada:</strong> ${escapeHtml(product.dosage.scoopEquivalent)}</p>` : "",
    product.dosage?.timingText ? `<p class="text-xs text-stone-600"><strong>Momento óptimo:</strong> ${escapeHtml(product.dosage.timingText)}</p>` : ""
  ].filter(Boolean).join("");

  const guide = PRODUCT_GUIDE_LINKS[product.id];
  const guideHtml = guide
    ? `
      <section aria-labelledby="ssr-guide-heading" class="bg-[#FAF6F0] p-4 rounded-2xl border border-[#E8E2D8] space-y-1">
        <h2 id="ssr-guide-heading" class="font-bold text-xs uppercase tracking-wider text-[#B67A52]">Guía Técnica Relacionada</h2>
        <p class="text-sm font-bold text-[#1E3B2B]">
          <a href="${escapeHtml(guide.href)}" class="underline hover:text-[#B67A52]">${escapeHtml(guide.title)}</a>
        </p>
      </section>
    `
    : "";

  return `
    <article id="ssr-product-content" class="lg:col-span-12 space-y-6 bg-white p-6 sm:p-8 rounded-3xl border border-[#E8E2D8]">
      <header class="space-y-2">
        <p class="text-xs font-extrabold text-[#B67A52] uppercase tracking-wider">${escapeHtml(product.categoryName)}</p>
        <h1 class="text-2xl sm:text-3xl font-black text-[#1E3B2B] leading-tight tracking-tight">${escapeHtml(product.name)}</h1>
        ${product.origin ? `<p class="text-xs text-stone-500">Procedencia: <strong>${escapeHtml(product.origin)}</strong></p>` : ""}
        <p class="text-sm text-stone-700 leading-relaxed">${escapeHtml(product.description)}</p>
        <p class="text-2xl font-black text-[#1E3B2B]">S/ ${Number(product.price).toFixed(2)}</p>
      </header>
      ${benefitsHtml ? `
        <section aria-labelledby="ssr-benefits-heading" class="space-y-2">
          <h2 id="ssr-benefits-heading" class="font-bold text-base text-[#1E3B2B]">Beneficios Principales</h2>
          <ul class="space-y-1.5">${benefitsHtml}</ul>
        </section>
      ` : ""}
      ${dosageLines ? `
        <section aria-labelledby="ssr-dosage-heading" class="space-y-2">
          <h2 id="ssr-dosage-heading" class="font-bold text-base text-[#1E3B2B]">Dosificación y Modo de Uso</h2>
          ${dosageLines}
        </section>
      ` : ""}
      ${guideHtml}
    </article>
  `.trim();
}

/**
 * Reescribe la respuesta HTML de /producto?id=... en Cloudflare Worker usando HTMLRewriter.
 */
export function rewriteProductResponse(response, prodId) {
  const product = prodId ? SEO_CATALOG[prodId] : null;

  if (!product) {
    return new HTMLRewriter()
      .on("link#canonical-url", {
        element(el) {
          el.setAttribute("href", `${BASE_URL}/tienda`);
        }
      })
      .on("meta#meta-robots", {
        element(el) {
          el.setAttribute("content", "noindex, follow");
        }
      })
      .transform(response);
  }

  const meta = buildProductMeta(product);
  const schemaJson = JSON.stringify(buildProductJsonLd(product, meta.canonicalUrl)).replace(/<\/script/gi, "<\\/script");
  const ssrHtml = buildProductSsrHtml(product);

  return new HTMLRewriter()
    .on("title#page-title", {
      element(el) {
        el.setInnerContent(meta.title);
      }
    })
    .on("meta#meta-description", {
      element(el) {
        el.setAttribute("content", meta.description);
      }
    })
    .on("link#canonical-url", {
      element(el) {
        el.setAttribute("href", meta.canonicalUrl);
      }
    })
    .on("meta#og-url", {
      element(el) {
        el.setAttribute("content", meta.canonicalUrl);
      }
    })
    .on("meta#og-title", {
      element(el) {
        el.setAttribute("content", meta.title);
      }
    })
    .on("meta#og-description", {
      element(el) {
        el.setAttribute("content", meta.description);
      }
    })
    .on("meta#og-image", {
      element(el) {
        el.setAttribute("content", meta.primaryImage);
      }
    })
    .on("meta#twitter-title", {
      element(el) {
        el.setAttribute("content", meta.title);
      }
    })
    .on("meta#twitter-description", {
      element(el) {
        el.setAttribute("content", meta.description);
      }
    })
    .on("meta#twitter-image", {
      element(el) {
        el.setAttribute("content", meta.primaryImage);
      }
    })
    .on("script#schema-product", {
      element(el) {
        el.setInnerContent(schemaJson, { html: true });
      }
    })
    .on("li#breadcrumb-product", {
      element(el) {
        el.setInnerContent(product.shortName);
      }
    })
    .on("div#product-container", {
      element(el) {
        el.setInnerContent(ssrHtml, { html: true });
      }
    })
    .transform(response);
}
