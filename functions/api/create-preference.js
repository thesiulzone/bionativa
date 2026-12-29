import { buildCheckout } from "../_shared/checkout.js";
import { forwardOrderToErp } from "../_shared/erp-webhook.js";

export async function onRequestPost({ request, env, waitUntil }) {
  const accessToken = env?.MP_ACCESS_TOKEN;
  if (!accessToken || accessToken === "TU_ACCESS_TOKEN_AQUI") {
    return Response.json({ error: "Mercado Pago no está configurado en el servidor." }, { status: 503 });
  }

  try {
    const body = await request.json();
    if (body.acceptedTerms !== true) {
      return Response.json(
        { error: "Debes aceptar los Términos y Condiciones y Políticas de Envío antes de continuar." },
        { status: 400 }
      );
    }
    const termsVersion = String(body.termsVersion || "2026-12").slice(0, 20);
    const termsAcceptedAt = String(body.acceptedTermsAt || new Date().toISOString()).slice(0, 40);
    let kvConfig = null;
    if (env?.PROMOTIONS_KV) {
      try {
        kvConfig = await env.PROMOTIONS_KV.get("bionativa_promotions_config_v1", "json");
      } catch (e) {
        kvConfig = null;
      }
    }
    const checkout = buildCheckout(body, kvConfig);

    // Control anti-abuso de cupones por IP (24h), DNI/RUC y Correo (30 días) en PROMOTIONS_KV
    const clientIp = (request.headers.get("CF-Connecting-IP") || request.headers.get("X-Forwarded-For") || "").split(",")[0].trim();
    const payerDoc = String(body.payer?.doc || "").replace(/\s+/g, "").toUpperCase();
    const payerEmail = String(body.payer?.email || "").trim().toLowerCase();
    const usedCoupon = checkout.couponApplied;
    const MAX_IP_COUPON_ATTEMPTS = 2;

    let ipUsageCount = 0;
    const ipKey = usedCoupon && clientIp ? `promo_usage:ip:${usedCoupon}:${clientIp}` : null;
    const docKey = usedCoupon && payerDoc.length >= 6 ? `promo_usage:doc:${usedCoupon}:${payerDoc}` : null;
    const emailKey = usedCoupon && payerEmail && payerEmail !== "cliente@bionativalab.com" ? `promo_usage:email:${usedCoupon}:${payerEmail}` : null;

    if (usedCoupon && env?.PROMOTIONS_KV) {
      if (docKey) {
        const docUsed = await env.PROMOTIONS_KV.get(docKey);
        if (docUsed) {
          return Response.json({ error: `El documento ingresado ya utilizó el cupón ${usedCoupon}.` }, { status: 400 });
        }
      }
      if (emailKey) {
        const emailUsed = await env.PROMOTIONS_KV.get(emailKey);
        if (emailUsed) {
          return Response.json({ error: `El correo ingresado ya utilizó el cupón ${usedCoupon}.` }, { status: 400 });
        }
      }
      if (ipKey) {
        const ipData = await env.PROMOTIONS_KV.get(ipKey, "json").catch(() => null);
        ipUsageCount = Number(ipData?.count || 0);
        if (ipUsageCount >= MAX_IP_COUPON_ATTEMPTS) {
          return Response.json({ error: `Se alcanzó el límite de uso del cupón ${usedCoupon} desde tu conexión actual.` }, { status: 429 });
        }
      }
    }

    const origin = new URL(request.url).origin;
    const shippingDetails = body.payer?.shippingDetails || {};
    const isProvince = body.shippingId === "provincia-agencia" || shippingDetails.mode === "provincia";
    const formattedAddress = isProvince
      ? [
          shippingDetails.agency ? `Agencia: ${shippingDetails.agency}` : "",
          shippingDetails.destination ? `Destino: ${shippingDetails.destination}` : "",
          shippingDetails.originOffice ? `Origen: ${shippingDetails.originOffice}` : "",
          shippingDetails.destinationOffice ? `Oficina Destino: ${shippingDetails.destinationOffice}` : ""
        ].filter(Boolean).join(" | ")
      : String(body.payer?.address || "");

    const payload = {
      items: checkout.items,
      payer: {
        name: String(body.payer?.name || "Cliente").slice(0, 100),
        email: String(body.payer?.email || "cliente@bionativalab.com").slice(0, 120),
        phone: { number: String(body.payer?.phone || "").slice(0, 30) },
        address: { street_name: formattedAddress.slice(0, 150) }
      },
      metadata: {
        shipping_id: String(body.shippingId || "").slice(0, 60),
        shipping_mode: isProvince ? "provincia" : "lima",
        customer_doc: String(body.payer?.doc || "").slice(0, 20),
        agency: String(shippingDetails.agency || "").slice(0, 80),
        destination: String(shippingDetails.destination || "").slice(0, 120),
        origin_office: String(shippingDetails.originOffice || "").slice(0, 150),
        destination_office: String(shippingDetails.destinationOffice || "").slice(0, 150),
        terms_accepted: "true",
        terms_version: termsVersion,
        terms_accepted_at: termsAcceptedAt
      },
      back_urls: { success: `${origin}/pago-resultado.html`, failure: `${origin}/pago-resultado.html`, pending: `${origin}/pago-resultado.html` },
      auto_return: "approved",
      statement_descriptor: "BIONATIVA LAB",
      external_reference: checkout.externalReference
    };

    const mpResponse = await fetch("https://api.mercadopago.com/checkout/preferences", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(payload)
    });
    const preferenceData = await mpResponse.json();
    if (!mpResponse.ok) return Response.json({ error: "Mercado Pago no pudo crear la preferencia." }, { status: 502 });

    // Registrar uso del cupón en KV solo tras crear la preferencia exitosamente
    if (usedCoupon && env?.PROMOTIONS_KV) {
      const writes = [];
      const nowIso = new Date().toISOString();
      if (docKey) writes.push(env.PROMOTIONS_KV.put(docKey, nowIso, { expirationTtl: 60 * 60 * 24 * 30 }));
      if (emailKey) writes.push(env.PROMOTIONS_KV.put(emailKey, nowIso, { expirationTtl: 60 * 60 * 24 * 30 }));
      if (ipKey) writes.push(env.PROMOTIONS_KV.put(ipKey, JSON.stringify({ count: ipUsageCount + 1, lastAt: nowIso }), { expirationTtl: 60 * 60 * 24 }));
      await Promise.allSettled(writes);
    }

    // Enviar pedido automáticamente a ERP MAESTRO
    const erpPromise = forwardOrderToErp(env, {
      webOrderCode: checkout.externalReference,
      paymentMethod: "mercadopago",
      status: "Recibido de Web",
      customer: {
        phone: body.payer?.phone || "",
        fullName: body.payer?.name || "Cliente Web",
        docNumber: body.payer?.doc || "",
        email: body.payer?.email || ""
      },
      logistics: {
        mode: isProvince ? "provincia" : "lima",
        districtOrDest: isProvince ? (shippingDetails.destination || "") : (body.payer?.city || ""),
        addressLine: formattedAddress,
        agency: shippingDetails.agency || "",
        originOffice: shippingDetails.originOffice || "",
        destinationOffice: shippingDetails.destinationOffice || "",
        shippingCost: Number(checkout.shippingCost || 0)
      },
      items: (checkout.erpItems || checkout.items || []).map(it => ({
        sku: it.sku || it.id || "",
        name: it.name || it.title || "Producto BioNativa",
        variantName: it.variantName || "",
        quantity: Number(it.quantity || 1),
        unitPrice: Number(it.unitPrice ?? it.unit_price ?? 0),
        discount: Number(it.discount || 0)
      })),
      notes: `Términos aceptados: v${termsVersion} (${termsAcceptedAt})`
    }).catch(() => null);
    if (typeof waitUntil === "function") {
      waitUntil(erpPromise);
    } else {
      await erpPromise;
    }

    return Response.json({ id: preferenceData.id, init_point: preferenceData.init_point, total: checkout.total });
  } catch (error) {
    return Response.json({ error: error.message || "No se pudo validar el pedido." }, { status: 400 });
  }
}
