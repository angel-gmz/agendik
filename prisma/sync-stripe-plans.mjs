import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function resolveStripeSecretKey() {
  const fromEnv = process.env.STRIPE_SECRET_KEY?.trim();
  if (fromEnv) return fromEnv;

  const envPath = path.join(process.cwd(), ".env");
  if (fs.existsSync(envPath)) {
    const raw = fs.readFileSync(envPath, "utf8");
    const match = raw.match(/^STRIPE_SECRET_KEY="?([^\r\n"]+)"?/m);
    if (match?.[1]) return match[1].trim();
  }
  return "";
}

const STRIPE_SECRET_KEY = resolveStripeSecretKey();

async function stripeRequest(method, endpoint, params) {
  const url = `https://api.stripe.com/v1${endpoint}`;
  const headers = {
    Authorization: `Bearer ${STRIPE_SECRET_KEY}`,
  };

  let body;
  if (method === "POST" && params) {
    headers["Content-Type"] = "application/x-www-form-urlencoded";
    const form = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== "") {
        form.append(key, String(value));
      }
    }
    body = form.toString();
  }

  const res = await fetch(url, { method, headers, body });
  const data = await res.json();
  if (!res.ok) {
    const message = data?.error?.message || `HTTP ${res.status}`;
    throw new Error(`Stripe API ${method} ${endpoint}: ${message}`);
  }
  return data;
}

async function main() {
  if (!STRIPE_SECRET_KEY) {
    throw new Error("STRIPE_SECRET_KEY no está configurado.");
  }

  const mode = STRIPE_SECRET_KEY.startsWith("sk_live_")
    ? "LIVE"
    : STRIPE_SECRET_KEY.startsWith("sk_test_")
    ? "TEST"
    : "UNKNOWN";
  console.log(`[sync-stripe-plans] Running in Stripe ${mode} mode...`);

  const plans = await prisma.plan.findMany({
    orderBy: { priceMonthlyCents: "asc" },
  });

  if (plans.length === 0) {
    throw new Error("No hay planes en la tabla Plan. Ejecuta primero node ./prisma/seed-plans.mjs.");
  }

  const existingProductsRes = await stripeRequest("GET", "/products?active=true&limit=100");
  const existingProducts = existingProductsRes.data || [];

  for (const plan of plans) {
    if (plan.priceMonthlyCents <= 0) {
      console.log(`[sync-stripe-plans] Skipping free plan ${plan.code}`);
      continue;
    }

    const currency = (plan.currency || "MXN").toLowerCase();

    let product = null;
    if (plan.stripeProductId) {
      product = existingProducts.find((p) => p.id === plan.stripeProductId) || null;
    }
    if (!product) {
      product = existingProducts.find((p) => p.metadata?.planCode === plan.code) || null;
    }

    let productAction = "reused";
    if (!product) {
      product = await stripeRequest("POST", "/products", {
        name: `Atendik — Plan ${plan.name}`,
        description: plan.description || undefined,
        tax_code: "txcd_10000000",
        "metadata[planCode]": plan.code,
        "metadata[app]": "atendik",
      });
      existingProducts.push(product);
      productAction = "created";
    }

    const pricesRes = await stripeRequest(
      "GET",
      `/prices?product=${encodeURIComponent(product.id)}&active=true&limit=100`
    );
    const activePrices = pricesRes.data || [];

    let price =
      activePrices.find(
        (pr) =>
          pr.unit_amount === plan.priceMonthlyCents &&
          pr.currency === currency &&
          pr.recurring?.interval === "month"
      ) || null;

    let priceAction = "reused";
    if (!price) {
      const lookupKey = `atendik_${plan.code.toLowerCase()}_monthly_${currency}`;
      price = await stripeRequest("POST", "/prices", {
        product: product.id,
        currency,
        unit_amount: plan.priceMonthlyCents,
        "recurring[interval]": "month",
        lookup_key: lookupKey,
        transfer_lookup_key: "true",
        "metadata[planCode]": plan.code,
      });
      priceAction = "created";
    }

    if (product.default_price !== price.id) {
      await stripeRequest("POST", `/products/${encodeURIComponent(product.id)}`, {
        default_price: price.id,
      });
    }

    await prisma.plan.update({
      where: { id: plan.id },
      data: {
        stripeProductId: product.id,
        stripePriceId: price.id,
      },
    });

    console.log(
      `[sync-stripe-plans] ${plan.code} (${plan.name}): product=${product.id} (${productAction}), price=${price.id} (${priceAction}) -> $${(
        plan.priceMonthlyCents / 100
      ).toLocaleString("es-MX")} ${plan.currency}/mes`
    );
  }
}

main()
  .catch((err) => {
    console.error("[sync-stripe-plans] Error:", err.message || err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
