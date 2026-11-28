import Stripe from "stripe";

async function getStripeSecretKey(): Promise<string> {
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const token = process.env.REPL_IDENTITY
    ? `repl ${process.env.REPL_IDENTITY}`
    : process.env.WEB_REPL_RENEWAL
      ? `depl ${process.env.WEB_REPL_RENEWAL}`
      : null;
  if (!hostname || !token) throw new Error("Stripe integration credentials are unavailable in this runtime.");
  const response = await fetch(
    `https://${hostname}/api/v2/connection?include_secrets=true&connector_names=stripe`,
    { headers: { Accept: "application/json", X_REPLIT_TOKEN: token }, signal: AbortSignal.timeout(10_000) },
  );
  if (!response.ok) throw new Error(`Unable to load Stripe connection (${response.status}).`);
  const data = await response.json() as { items?: Array<{ settings?: { secret_key?: string; secret?: string } }> };
  const settings = data.items?.[0]?.settings;
  const secretKey = settings?.secret_key ?? settings?.secret;
  if (!secretKey) throw new Error("The connected Stripe integration has no secret key.");
  const isTestKey = secretKey.startsWith("sk_test_") || secretKey.startsWith("rk_test_");
  const isLiveKey = secretKey.startsWith("sk_live_") || secretKey.startsWith("rk_live_");
  const isProduction = process.env.NODE_ENV === "production";
  if (isProduction ? !isLiveKey : !isTestKey) {
    throw new Error(
      isProduction
        ? "Full-game product setup requires Stripe live-mode credentials."
        : "Full-game product setup is restricted to Stripe test-mode credentials.",
    );
  }
  return secretKey;
}

export async function getUncachableStripeClient(): Promise<Stripe> {
  return new Stripe(await getStripeSecretKey());
}
