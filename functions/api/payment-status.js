function computeEstimatedDeliveryDate(shippingMode) {
  const daysToAdd = shippingMode === "provincia" ? 4 : 2;
  // Hora local de Perú (UTC-5) para evitar desfases de fecha en servidores edge
  const peruNowMs = Date.now() - 5 * 60 * 60 * 1000;
  const targetDate = new Date(peruNowMs + daysToAdd * 24 * 60 * 60 * 1000);
  return targetDate.toISOString().slice(0, 10);
}

export async function onRequestGet({ request, env }) {
  const paymentId = new URL(request.url).searchParams.get("payment_id") || "";
  if (!/^\d{1,30}$/.test(paymentId)) return Response.json({ error: "ID de pago no válido." }, { status: 400 });

  const accessToken = env?.MP_ACCESS_TOKEN;
  if (!accessToken || accessToken === "TU_ACCESS_TOKEN_AQUI") {
    return Response.json({ error: "Mercado Pago no está configurado en el servidor." }, { status: 503 });
  }

  try {
    const response = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    if (!response.ok) return Response.json({ status: "unknown" }, { status: 200 });
    const payment = await response.json();
    const isApproved = payment.status === "approved";

    if (!isApproved) {
      return Response.json({ status: payment.status || "unknown" });
    }

    const shippingMode = payment.metadata?.shipping_mode === "provincia" ? "provincia" : "lima";
    return Response.json({
      status: "approved",
      orderId: payment.external_reference || String(paymentId),
      email: typeof payment.payer?.email === "string" ? payment.payer.email.trim() : "",
      deliveryCountry: "PE",
      shippingMode,
      estimatedDeliveryDate: computeEstimatedDeliveryDate(shippingMode)
    });
  } catch {
    return Response.json({ error: "No se pudo consultar el estado del pago." }, { status: 502 });
  }
}
