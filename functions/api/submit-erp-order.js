import { forwardOrderToErp } from "../_shared/erp-webhook.js";

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();
    if (!body?.customer?.phone) {
      return Response.json({ error: "El celular del cliente es obligatorio." }, { status: 400 });
    }
    const result = await forwardOrderToErp(env, body);
    return Response.json({ ok: true, ...result });
  } catch (error) {
    return Response.json({ error: error.message || "No se pudo registrar el pedido en ERP." }, { status: 502 });
  }
}
