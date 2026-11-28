import Stripe from "stripe";
import { StripeSync } from "stripe-replit-sync";
import { sql } from "drizzle-orm";
import { db } from "@workspace/db";

async function getStripeCredentials(): Promise<{ secretKey: string; webhookSecret?: string }> {
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const token = process.env.REPL_IDENTITY
    ? `repl ${process.env.REPL_IDENTITY}`
    : process.env.WEB_REPL_RENEWAL
      ? `depl ${process.env.WEB_REPL_RENEWAL}`
      : null;
  if (!hostname || !token) {
    throw new Error("Stripe integration credentials are unavailable in this runtime.");
  }
  const response = await fetch(
    `https://${hostname}/api/v2/connection?include_secrets=true&connector_names=stripe`,
    { headers: { Accept: "application/json", X_REPLIT_TOKEN: token }, signal: AbortSignal.timeout(10_000) },
  );
  if (!response.ok) throw new Error(`Unable to load Stripe connection (${response.status}).`);
  const data = await response.json() as {
    items?: Array<{ settings?: { secret_key?: string; secret?: string; webhook_secret?: string } }>;
  };
  const settings = data.items?.[0]?.settings;
  const secretKey = settings?.secret_key ?? settings?.secret;
  if (!secretKey) throw new Error("The connected Stripe integration has no secret key.");
  const isTestKey = secretKey.startsWith("sk_test_") || secretKey.startsWith("rk_test_");
  const isLiveKey = secretKey.startsWith("sk_live_") || secretKey.startsWith("rk_live_");
  const isProduction = process.env.NODE_ENV === "production";
  if (isProduction ? !isLiveKey : !isTestKey) {
    throw new Error(
      isProduction
        ? "Soul Food production requires Stripe live-mode credentials."
        : "Soul Food development is restricted to Stripe test-mode credentials.",
    );
  }
  return { secretKey, webhookSecret: settings?.webhook_secret };
}

export async function getUncachableStripeClient(): Promise<Stripe> {
  const { secretKey } = await getStripeCredentials();
  return new Stripe(secretKey);
}

export async function getStripeWebhookSecret(): Promise<string> {
  const { webhookSecret } = await getStripeCredentials();
  if (webhookSecret) return webhookSecret;
  const result = await db.execute(sql`SELECT secret FROM stripe._managed_webhooks ORDER BY created DESC LIMIT 1`);
  const secret = result.rows[0]?.secret;
  if (typeof secret !== "string" || !secret) throw new Error("The Stripe webhook signing secret is not configured.");
  return secret;
}

export async function getStripeSync(): Promise<StripeSync> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is required for Stripe synchronization.");
  const { secretKey, webhookSecret } = await getStripeCredentials();
  return new StripeSync({
    poolConfig: { connectionString: databaseUrl },
    stripeSecretKey: secretKey,
    stripeWebhookSecret: webhookSecret ?? "",
  });
}
