import app from "./app";
import { logger } from "./lib/logger";
import { runMigrations } from "stripe-replit-sync";
import { getStripeSync } from "./stripeClient";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

async function initializeStripe() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is required for Stripe data synchronization.");
  const domains = process.env.REPLIT_DOMAINS?.split(",").map((domain) => domain.trim()).filter(Boolean);
  const webhookDomain = domains?.[0] || process.env.REPLIT_DEV_DOMAIN;
  if (!webhookDomain) throw new Error("A Replit app domain is required to configure the Stripe webhook.");

  await runMigrations({ databaseUrl });
  const stripeSync = await getStripeSync();
  await stripeSync.findOrCreateManagedWebhook(`https://${webhookDomain}/api/stripe/webhook`);
  await stripeSync.syncBackfill({ object: "all" });
  logger.info("Stripe webhook and synchronized data are ready");
}

await initializeStripe();

app.listen(port, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");
});
