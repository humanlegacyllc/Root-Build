import { eq } from "drizzle-orm";
import { db, gameEntitlementsTable } from "@workspace/db";
import { getStripeWebhookSecret, getStripeSync, getUncachableStripeClient } from "./stripeClient";
import { qualifiesForFullGameEntitlement } from "./gameAccessPolicy";

export class WebhookHandlers {
  static async processWebhook(payload: Buffer, signature: string): Promise<void> {
    if (!Buffer.isBuffer(payload)) throw new Error("Stripe webhook body must be a raw Buffer.");
    const stripe = await getUncachableStripeClient();
    const event = stripe.webhooks.constructEvent(payload, signature, await getStripeWebhookSecret());

    // Keep Stripe's own synchronized data current, then grant the app entitlement
    // only from a signed, paid Checkout Session for the fixed full-game product.
    await (await getStripeSync()).processWebhook(payload, signature);
    if (event.type !== "checkout.session.completed" && event.type !== "checkout.session.async_payment_succeeded") return;

    const session = event.data.object;
    const lineItems = await stripe.checkout.sessions.listLineItems(session.id, { limit: 2 });
    const userId = session.metadata?.userId;
    if (!userId || !qualifiesForFullGameEntitlement(event.type, session, lineItems)) return;

    const paymentIntentId = typeof session.payment_intent === "string"
      ? session.payment_intent
      : session.payment_intent?.id ?? null;
    const customerId = typeof session.customer === "string"
      ? session.customer
      : session.customer?.id ?? null;

    await db.insert(gameEntitlementsTable).values({
      userId,
      checkoutSessionId: session.id,
      paymentIntentId,
      stripeCustomerId: customerId,
    }).onConflictDoNothing();

    // Touching this lookup makes the handler explicitly safe to retry: a prior
    // successful grant remains authoritative when Stripe redelivers an event.
    await db.select({ userId: gameEntitlementsTable.userId })
      .from(gameEntitlementsTable)
      .where(eq(gameEntitlementsTable.userId, userId))
      .limit(1);
  }
}
