import { eq } from "drizzle-orm";
import { db, gameAccountsTable } from "@workspace/db";
import { getStripeWebhookSecret, getStripeSync, getUncachableStripeClient } from "./stripeClient";
import { qualifiesForFullGameEntitlement } from "./gameAccessPolicy";
import { getFullGameProductAndPrice, grantFullGameEntitlement } from "./gameEntitlement";

export class WebhookHandlers {
  static async processWebhook(payload: Buffer, signature: string): Promise<void> {
    if (!Buffer.isBuffer(payload)) throw new Error("Stripe webhook body must be a raw Buffer.");
    const stripe = await getUncachableStripeClient();
    const event = stripe.webhooks.constructEvent(payload, signature, await getStripeWebhookSecret());

    // Keep Stripe's own synchronized data current, then grant the app entitlement
    // only from a signed, paid Checkout Session for the fixed full-game product.
    await (await getStripeSync()).processWebhook(payload, signature);
    if (event.type !== "checkout.session.completed" && event.type !== "checkout.session.async_payment_succeeded") return;

    const eventSession = event.data.object;
    const userId = eventSession.metadata?.userId;
    if (!userId) return;
    const [account] = await db.select().from(gameAccountsTable)
      .where(eq(gameAccountsTable.userId, userId))
      .limit(1);
    if (!account?.stripeCustomerId) return;

    const session = await stripe.checkout.sessions.retrieve(eventSession.id);
    const [lineItems, expected] = await Promise.all([
      stripe.checkout.sessions.listLineItems(session.id, { limit: 2 }),
      getFullGameProductAndPrice(stripe),
    ]);
    if (!qualifiesForFullGameEntitlement(event.type, session, lineItems, {
      userId,
      stripeCustomerId: account.stripeCustomerId,
      ...expected,
    })) return;

    await grantFullGameEntitlement(userId, session);
  }
}
