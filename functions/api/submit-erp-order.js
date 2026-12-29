import { forwardOrderToErp } from "../_shared/erp-webhook.js";

const ORDER_WINDOW_MS = 5 * 60 * 1000;
const MAX_ORDERS_PER_IP = 8;
const orderSubmissions = new Map();

function isOrderRateLimited(ip) {
  const now = Date.now();
  const entry = orderSubmissions.get(ip);
  if (!entry || now >= entry.resetAt) {
    orderSubmissions.set(ip, { count: 1, resetAt: now + ORDER_WINDOW_MS });
    return false;
  }
  if (entry.count >= MAX_ORDERS_PER_IP) return true;
  entry.count += 1;
  return false;
}

export async function onRequestPost({ request, env }) {
  try {
    const clientIp = request.headers.get("CF-Connecting-IP") || "local";
    if (isOrderRateLimited(clientIp)) {
      return Response.json(
        { error: "Demasiadas solicitudes. Intenta nuevamente en unos minutos." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const digits = String(body?.customer?.phone || "").replace(/\D/g, "");
    if (digits.length < 7) {
      return Response.json({ error: "El celular del cliente es obligatorio y debe ser válido." }, { status: 400 });
    }
    if (!Array.isArray(body?.items) || body.items.length < 1 || body.items.length > 50) {
      return Response.json({ error: "El pedido debe incluir al menos un producto válido." }, { status: 400 });
    }
    const result = await forwardOrderToErp(env, body);
    return Response.json({ ok: true, ...result });
  } catch (error) {
    return Response.json({ error: error.message || "No se pudo registrar el pedido en ERP." }, { status: 502 });
  }
}
