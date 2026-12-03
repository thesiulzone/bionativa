import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const MERCHANT_API_BASE = "https://merchantapi.googleapis.com/products/v1";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const MERCHANT_SCOPE = "https://www.googleapis.com/auth/content";

function parseArgs(argv) {
  const args = { dryRun: false, limit: null };
  for (const arg of argv) {
    if (arg === "--dry-run") args.dryRun = true;
    else if (arg.startsWith("--limit=")) {
      const n = Number(arg.slice("--limit=".length));
      if (Number.isFinite(n) && n > 0) args.limit = n;
    }
  }
  return args;
}

function base64UrlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), "utf8");
  return buf.toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

/**
 * Obtiene un Access Token OAuth2 usando un archivo Service Account JSON (sin dependencias externas).
 */
async function getAccessTokenFromServiceAccount(keyFilePath) {
  const raw = fs.readFileSync(keyFilePath, "utf8");
  const sa = JSON.parse(raw);

  const now = Math.floor(Date.now() / 1000);
  const header = { alg: "RS256", typ: "JWT" };
  const payload = {
    iss: sa.client_email,
    scope: MERCHANT_SCOPE,
    aud: GOOGLE_TOKEN_URL,
    iat: now,
    exp: now + 3600
  };

  const unsignedJwt = `${base64UrlEncode(JSON.stringify(header))}.${base64UrlEncode(JSON.stringify(payload))}`;
  const sign = crypto.createSign("RSA-SHA256");
  sign.update(unsignedJwt);
  sign.end();
  const signature = sign.sign(sa.private_key);
  const jwt = `${unsignedJwt}.${base64UrlEncode(signature)}`;

  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt
    })
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Error al autenticar Service Account (${res.status}): ${errText}`);
  }

  const data = await res.json();
  return data.access_token;
}

async function resolveAccessToken() {
  if (process.env.MERCHANT_ACCESS_TOKEN) {
    return process.env.MERCHANT_ACCESS_TOKEN.trim();
  }
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    return getAccessTokenFromServiceAccount(process.env.GOOGLE_APPLICATION_CREDENTIALS.trim());
  }
  throw new Error(
    "Falta credencial: define MERCHANT_ACCESS_TOKEN o GOOGLE_APPLICATION_CREDENTIALS (ruta al JSON de Service Account)."
  );
}

async function insertProductInput({ accountId, dataSourceId, accessToken, productInput }) {
  const parent = `accounts/${accountId}`;
  const dataSource = `accounts/${accountId}/dataSources/${dataSourceId}`;
  const url = `${MERCHANT_API_BASE}/${parent}/productInputs:insert?dataSource=${encodeURIComponent(dataSource)}`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(productInput)
  });

  if (!res.ok) {
    const bodyText = await res.text();
    throw new Error(`HTTP ${res.status}: ${bodyText}`);
  }
  return res.json();
}

async function main() {
  const { dryRun, limit } = parseArgs(process.argv.slice(2));
  const accountId = (process.env.MERCHANT_ACCOUNT_ID || "").trim();
  const dataSourceId = (process.env.MERCHANT_DATA_SOURCE_ID || "").trim();

  const feedPath = path.join(process.cwd(), "data/merchant-api-products.json");
  if (!fs.existsSync(feedPath)) {
    throw new Error("No existe data/merchant-api-products.json. Ejecuta primero: node scripts/build-merchant-feed.mjs");
  }

  let items = JSON.parse(fs.readFileSync(feedPath, "utf8"));
  if (limit) items = items.slice(0, limit);

  if (dryRun) {
    console.log(`[DRY-RUN] Productos listos para subir: ${items.length}`);
    console.log(`[DRY-RUN] Endpoint destino: ${MERCHANT_API_BASE}/accounts/${accountId || "<MERCHANT_ACCOUNT_ID>"}/productInputs:insert?dataSource=accounts/${accountId || "<MERCHANT_ACCOUNT_ID>"}/dataSources/${dataSourceId || "<MERCHANT_DATA_SOURCE_ID>"}`);
    console.log("[DRY-RUN] Primer producto de muestra:");
    console.log(JSON.stringify(items[0], null, 2));
    return;
  }

  if (!accountId || !dataSourceId) {
    throw new Error("Faltan variables de entorno requeridas: MERCHANT_ACCOUNT_ID y MERCHANT_DATA_SOURCE_ID.");
  }

  const accessToken = await resolveAccessToken();
  let okCount = 0;
  const failures = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    try {
      await insertProductInput({ accountId, dataSourceId, accessToken, productInput: item });
      okCount++;
      console.log(`[${i + 1}/${items.length}] OK: ${item.offerId}`);
    } catch (err) {
      failures.push({ offerId: item.offerId, error: err.message });
      console.error(`[${i + 1}/${items.length}] ERROR ${item.offerId}: ${err.message}`);
    }
  }

  console.log(`\nResumen: ${okCount} subidos correctamente, ${failures.length} con error.`);
  if (failures.length > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("Error fatal:", err.message);
  process.exit(1);
});
