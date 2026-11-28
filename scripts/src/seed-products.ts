import { getUncachableStripeClient } from "./stripeClient";

const sku = "soul-food-full-game";
const priceCents = 399;

async function seedFullGameProduct() {
  const stripe = await getUncachableStripeClient();
  const existing = await stripe.products.search({
    query: `metadata['sku']:'${sku}'`,
    limit: 10,
  });
  if (existing.data.length > 1) throw new Error("More than one Soul Food full-game product exists in Stripe.");
  const product = existing.data[0] ?? await stripe.products.create({
    name: "Soul Food — Full Game Unlock",
    description: "One-time unlock of all remaining stages and levels, including Sauces, Desserts, expanded menus, and future standard levels. Use on up to three registered devices.",
    // Permanent-access video game; required by Stripe Managed Payments.
    tax_code: "txcd_10201000",
    metadata: { sku },
  }, { idempotencyKey: "soul-food-full-game-product-v1" });

  const prices = await stripe.prices.list({ product: product.id, limit: 100 });
  const matching = prices.data.filter((price) =>
    price.unit_amount === priceCents &&
    price.currency === "usd" &&
    price.type === "one_time",
  );
  if (matching.length > 1) throw new Error("More than one $3.99 one-time price exists for the Soul Food product.");
  const price = matching[0] ?? await stripe.prices.create({
    product: product.id,
    unit_amount: priceCents,
    currency: "usd",
    // Keep the advertised $3.99 total when Managed Payments calculates tax.
    tax_behavior: "inclusive",
  }, { idempotencyKey: "soul-food-full-game-price-usd-399-v1" });

  // Report identifiers only; no payment credentials are read or printed.
  process.stdout.write(`Soul Food full-game product ready (${product.id}); one-time price ${price.id} is $3.99 USD.\n`);
}

seedFullGameProduct().catch((error: unknown) => {
  process.stderr.write(`Unable to prepare the Soul Food product: ${error instanceof Error ? error.message : "unknown error"}\n`);
  process.exitCode = 1;
});
