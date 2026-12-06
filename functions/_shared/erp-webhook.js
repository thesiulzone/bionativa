/**
 * Envía pedidos de BioNativa LAB (bionativalab.com) al Worker de ERP MAESTRO.
 */
export async function forwardOrderToErp(env, orderPayload) {
  const webhookUrl = env?.ERP_WEBHOOK_URL;
  if (!webhookUrl) {
    return { skipped: true, reason: "ERP_WEBHOOK_URL no configurado" };
  }

  const headers = {
    "Content-Type": "application/json"
  };
  if (env?.ERP_WEBHOOK_SECRET) {
    headers["X-ERP-Webhook-Secret"] = env.ERP_WEBHOOK_SECRET;
  }

  const response = await fetch(webhookUrl, {
    method: "POST",
    headers,
    body: JSON.stringify({
      source: "bionativalab.com",
      brand: "bionativa",
      ...orderPayload
    })
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `ERP webhook respondió HTTP ${response.status}`);
  }
  return data;
}
