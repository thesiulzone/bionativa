import { CATALOG } from "./catalog.js";

const SHIPPING = {
  "lima-express": { name: "Envío Lima Metropolitana Urbano", price: 12 },
  "lima-semiurbano": { name: "Envío Lima Metropolitana Semiurbano", price: 14 },
  "provincia-agencia": { name: "Envío a Provincia (Agencia de Transportes)", price: 14 }
};

export const SERVER_PROMOTIONS = {
  startDate: "2026-11-20T00:00:00",
  endDate: "2026-12-15T23:59:59",
  productDiscounts: [
    { productId: "creatina-monohidratada", variantId: "bolsa-1kg", regularPrice: 85.4, promoPrice: 74.9 },
    { productId: "citrato-de-magnesio", variantId: "bolsa-1kg", regularPrice: 22.4, promoPrice: 19.49 }
  ],
  volumeOffers: [
    { productId: "creatina-monohidratada", minQuantity: 2, discountPercent: 10 },
    { productId: "citrato-de-magnesio", minQuantity: 3, discountPercent: 15 }
  ],
  coupons: [
    { code: "SEMANABIONATIVA", type: "percent", value: 10, minSpend: 90, startDate: "2026-11-20T00:00:00", endDate: "2026-12-15T23:59:59" },
    { code: "CLIENTEPRO", type: "fixed_amount", value: 15, minSpend: 130, startDate: "2026-01-01T00:00:00", endDate: "2027-12-31T23:59:59" },
    { code: "BIENVENIDA10", type: "percent", value: 10, minSpend: 80, startDate: "2026-01-01T00:00:00", endDate: "2027-12-31T23:59:59" }
  ]
};

const money = value => Math.round((value + Number.EPSILON) * 100) / 100;

function isDateWithinRange(startDate, endDate, now = Date.now()) {
  if (startDate) {
    const startMs = Date.parse(startDate);
    if (!Number.isNaN(startMs) && now < startMs) return false;
  }
  if (endDate) {
    const endMs = Date.parse(endDate);
    if (!Number.isNaN(endMs) && now > endMs) return false;
  }
  return true;
}

function isCampaignActive(promoConfig, now = Date.now()) {
  if (promoConfig && typeof promoConfig === "object") {
    const camp = promoConfig.activeCampaign;
    if (!camp || camp.status === "paused") return false;
    return isDateWithinRange(camp.startDate, camp.endDate, now);
  }
  return isDateWithinRange(SERVER_PROMOTIONS.startDate, SERVER_PROMOTIONS.endDate, now);
}

export function buildCheckout(body, promoConfig = null) {
  if (!Array.isArray(body?.items) || body.items.length < 1 || body.items.length > 50) {
    throw new Error("El carrito no contiene productos válidos.");
  }

  const now = Date.now();
  const hasKvConfig = Boolean(promoConfig && typeof promoConfig === "object");
  const campaignActive = isCampaignActive(promoConfig, now);

  const items = body.items.map(item => {
    const product = CATALOG.find(entry => entry.id === item.productId);
    const variant = product?.variants?.find(entry => entry.id === item.variantId);
    const quantity = Number(item.quantity);
    if (!product || !variant || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      throw new Error("Un producto o una cantidad del carrito no es válida. Actualiza la tienda e inténtalo otra vez.");
    }
    if (typeof variant.stockAvailable === "number" && !variant.allowBackorder) {
      const netStock = variant.stockAvailable - (variant.stockReserved || 0);
      if (netStock < quantity) {
        throw new Error(`Stock insuficiente para ${product.name} (${variant.name}). Disponible: ${Math.max(0, netStock)}.`);
      }
    }

    const regularUnitPrice = Number(variant.price);
    let unitPrice = regularUnitPrice;
    if (campaignActive) {
      if (hasKvConfig) {
        const discounts = Array.isArray(promoConfig.productDiscounts) ? promoConfig.productDiscounts : [];
        let rule = discounts.find(d =>
          d.enabled !== false &&
          d.targetType === "product" &&
          d.targetId === product.id &&
          (!d.variantId || d.variantId === variant.id)
        );
        if (!rule && product.category) {
          rule = discounts.find(d =>
            d.enabled !== false &&
            d.targetType === "category" &&
            d.targetId === product.category
          );
        }
        if (rule) {
          if (rule.promoPrice && Number(rule.promoPrice) > 0) {
            unitPrice = Number(rule.promoPrice);
          } else if (Number(rule.discountPercent) > 0) {
            unitPrice = money(Math.max(0, unitPrice * (1 - Number(rule.discountPercent) / 100)));
          }
        }
      } else {
        const discount = SERVER_PROMOTIONS.productDiscounts.find(rule => rule.productId === product.id && rule.variantId === variant.id);
        if (discount) unitPrice = discount.promoPrice;
      }
    }

    if (hasKvConfig) {
      const volumeOffers = (Array.isArray(promoConfig.volumeOffers) ? promoConfig.volumeOffers : [])
        .filter(o => o.enabled !== false && o.productId === product.id && quantity >= Number(o.minQuantity || 0))
        .sort((a, b) => Number(b.minQuantity) - Number(a.minQuantity));
      const offer = volumeOffers[0];
      if (offer) {
        if (offer.discountType === "fixed_amount") {
          unitPrice = money(Math.max(0, unitPrice - Number(offer.discountValue || 0)));
        } else {
          unitPrice = money(Math.max(0, unitPrice * (1 - Number(offer.discountValue || 0) / 100)));
        }
      }
    } else {
      const offer = campaignActive && SERVER_PROMOTIONS.volumeOffers.find(rule => rule.productId === product.id && quantity >= rule.minQuantity);
      if (offer) unitPrice = money(unitPrice * (1 - offer.discountPercent / 100));
    }

    return {
      id: `${product.id}__${variant.id}`,
      productId: product.id,
      variantId: variant.id,
      productName: product.name,
      variantName: variant.name,
      title: `${product.name} — ${variant.name} (x${quantity})`,
      quantity,
      regularLineTotal: money(regularUnitPrice * quantity),
      lineTotal: money(unitPrice * quantity)
    };
  });

  const subtotalRegular = money(items.reduce((sum, item) => sum + item.regularLineTotal, 0));
  let subtotalAfterPromos = money(items.reduce((sum, item) => sum + item.lineTotal, 0));

  // Evaluar Combos / Packs Sinergia desde PROMOTIONS_KV
  if (hasKvConfig && Array.isArray(promoConfig.combos) && promoConfig.combos.length > 0) {
    const activeCombos = promoConfig.combos
      .filter(c => c && c.enabled !== false && Array.isArray(c.items) && c.items.length > 0 && (Number(c.comboPrice) > 0 || Number(c.savings) > 0))
      .sort((a, b) => Number(b.savings || 0) - Number(a.savings || 0));

    if (activeCombos.length > 0) {
      const remainingUnits = items.map(item => ({
        productId: item.productId,
        variantId: item.variantId,
        remaining: item.quantity,
        effectiveUnitPrice: item.quantity > 0 ? (item.lineTotal / item.quantity) : 0
      }));

      let comboDiscountTotal = 0;
      for (const combo of activeCombos) {
        while (true) {
          const allocations = [];
          let canForm = true;
          for (const req of combo.items) {
            const match = remainingUnits.find(u =>
              u.remaining > 0 &&
              u.productId === req.productId &&
              (!req.variantId || u.variantId === req.variantId) &&
              (allocations.filter(a => a === u).length < u.remaining)
            );
            if (!match) {
              canForm = false;
              break;
            }
            allocations.push(match);
          }
          if (!canForm) break;

          let matchedCurrentTotal = 0;
          for (const u of allocations) {
            u.remaining -= 1;
            matchedCurrentTotal += u.effectiveUnitPrice;
          }
          const targetComboPrice = Number(combo.comboPrice) || 0;
          const bundleDiscount = targetComboPrice > 0
            ? Math.max(0, matchedCurrentTotal - targetComboPrice)
            : Math.min(matchedCurrentTotal, Number(combo.savings) || 0);
          if (bundleDiscount > 0) comboDiscountTotal += bundleDiscount;
        }
      }
      subtotalAfterPromos = money(Math.max(0, subtotalAfterPromos - comboDiscountTotal));
    }
  }

  const promoSavings = money(Math.max(0, subtotalRegular - subtotalAfterPromos));
  let subtotal = subtotalAfterPromos;
  let useRegularAllocation = false;
  let couponApplied = "";

  const couponCode = typeof body.couponCode === "string" ? body.couponCode.trim().toUpperCase() : "";
  if (couponCode) {
    let couponDiscount = 0;
    if (hasKvConfig) {
      const coupons = Array.isArray(promoConfig.coupons) ? promoConfig.coupons : [];
      const coupon = coupons.find(entry => String(entry.code || "").trim().toUpperCase() === couponCode);
      const validUses = !coupon?.maxUses || Number(coupon.usedCount || 0) < Number(coupon.maxUses);
      if (!coupon || coupon.enabled === false || !isDateWithinRange(coupon.startDate, coupon.endDate, now) || !validUses || subtotalRegular < Number(coupon.minSpend || 0)) {
        throw new Error("El cupón no es válido para este pedido. Revisa su vigencia y el monto mínimo.");
      }
      couponDiscount = coupon.discountType === "percent"
        ? subtotalRegular * (Number(coupon.discountValue || 0) / 100)
        : Math.min(subtotalRegular, Number(coupon.discountValue || 0));
    } else {
      const coupon = SERVER_PROMOTIONS.coupons.find(entry => entry.code === couponCode && isDateWithinRange(entry.startDate, entry.endDate, now));
      if (!coupon || subtotalRegular < coupon.minSpend) throw new Error("El cupón no es válido para este pedido. Revisa su vigencia y el monto mínimo.");
      couponDiscount = coupon.type === "percent" ? subtotalRegular * coupon.value / 100 : Math.min(subtotalRegular, coupon.value);
    }

    // Regla de No Acumulación: solo aplicar cupón si supera el ahorro de promos/combos
    if (couponDiscount > promoSavings) {
      subtotal = money(Math.max(0, subtotalRegular - couponDiscount));
      useRegularAllocation = true;
      couponApplied = couponCode;
    }
  }

  // Descuento global exclusivo de enlace (% o importe fijo) solo si está respaldado por PROMOTIONS_KV
  const linkBenefits = hasKvConfig && promoConfig.linkBenefits && typeof promoConfig.linkBenefits === "object"
    ? promoConfig.linkBenefits
    : {};
  const linkDiscType = linkBenefits.discountType;
  const linkDiscVal = Math.max(0, Number(linkBenefits.discountValue) || 0);
  if ((linkDiscType === "percent" || linkDiscType === "fixed_amount") && linkDiscVal > 0 && subtotal > 0) {
    const linkDiscount = linkDiscType === "percent"
      ? money(subtotal * (Math.min(100, linkDiscVal) / 100))
      : money(Math.min(subtotal, linkDiscVal));
    subtotal = money(Math.max(0, subtotal - linkDiscount));
  }

  const shipping = SHIPPING[body.shippingId];
  if (!shipping) throw new Error("Selecciona una opción de envío válida.");
  const freeShippingUnlocked = Boolean(linkBenefits.freeShippingOver200) && subtotal > 200;
  const shippingCost = freeShippingUnlocked ? 0 : shipping.price;
  const cardFee = money((subtotal + shippingCost) * 0.0471);
  const allocationBase = useRegularAllocation ? subtotalRegular : items.reduce((sum, entry) => sum + entry.lineTotal, 0);
  const finalItems = items.map(item => ({
    id: item.id,
    title: item.title,
    quantity: 1,
    currency_id: "PEN",
    unit_price: money((useRegularAllocation ? item.regularLineTotal : item.lineTotal) * (subtotal / Math.max(0.01, allocationBase)))
  }));
  const allocatedProducts = money(finalItems.reduce((sum, item) => sum + item.unit_price, 0));
  if (subtotal > 0 && allocatedProducts !== subtotal) finalItems[0].unit_price = money(finalItems[0].unit_price + subtotal - allocatedProducts);

  const erpItems = items.map((item, idx) => {
    const allocatedLineTotal = finalItems[idx].unit_price;
    return {
      sku: item.id,
      productId: item.productId,
      variantId: item.variantId,
      name: item.productName,
      variantName: item.variantName,
      quantity: item.quantity,
      unitPrice: money(allocatedLineTotal / item.quantity),
      discount: money(Math.max(0, item.regularLineTotal - allocatedLineTotal))
    };
  });

  if (shippingCost > 0) finalItems.push({ id: `envio-${body.shippingId}`, title: `Envío: ${shipping.name}`, quantity: 1, currency_id: "PEN", unit_price: shippingCost });
  if (cardFee > 0) finalItems.push({ id: "recargo-tarjeta-mp", title: "Comisión pasarela tarjeta (3.99% + IGV)", quantity: 1, currency_id: "PEN", unit_price: cardFee });

  return {
    items: finalItems,
    erpItems,
    shippingCost,
    total: money(subtotal + shippingCost + cardFee),
    couponApplied,
    externalReference: `BN-${crypto.randomUUID()}`
  };
}

export { SHIPPING };
