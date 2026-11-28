import { eq } from "drizzle-orm";
import type Stripe from "stripe";
import { db, gameAccountsTable } from "@workspace/db";
import { getStripeWebhookSecret, getStripeSync, getUncachableStripeClient } from "./stripeClient";
import { getEntitlementChange, qualifiesForFullGameEntitlement } from "./gameAccessPolicy";
import {
  getFullGameProductAndPrice,
  grantFullGameEntitlement,
  restoreGameEntitlementAfterDisputeWin,
  revokeFullGameEntitlement,
} from "./gameEntitlement";

type DisputeSnapshot = Pick<Stripe.Dispute, "id" | "payment_intent" | "status">;

export async function processClosedDispute(
  eventDispute: Pick<Stripe.Dispute, "id">,
  retrieveDispute: (disputeId: string) => Promise<DisputeSnapshot>,
): Promise<void> {
  // Read Stripe's current state so an old delivery cannot undo a newer result.
  const dispute = await retrieveDispute(eventDispute.id);
  const change = getEntitlementChange("charge.dispute.closed", dispute);
  const paymentIntentId = typeof dispute.payment_intent === "string"
    ? dispute.payment_intent
    : dispute.payment_intent?.id;
  if (paymentIntentId && change === "dispute_lost") {
    await revokeFullGameEntitlement(paymentIntentId, change);
  } else if (paymentIntentId && change === "dispute_won") {
    await restoreGameEntitlementAfterDisputeWin(paymentIntentId);
  }
}

export class WebhookHandlers {
  static async processWebhook(payload: Buffer, signature: string): Promise<void> {
    if (!Buffer.isBuffer(payload)) throw new Error("Stripe webhook body must be a raw Buffer.");
    const stripe = await getUncachableStripeClient();
    const event = stripe.webhooks.constructEvent(payload, signature, await getStripeWebhookSecret());

    // Keep Stripe's synchronized data current, then apply entitlement changes only
    // from a signed Stripe event tied to the full-game payment.
    await (await getStripeSync()).processWebhook(payload, signature);
    if (event.type === "charge.refunded") {
      const charge = event.data.object;
      const change = getEntitlementChange(event.type, charge);
      const paymentIntentId = typeof charge.payment_intent === "string"
        ? charge.payment_intent
        : charge.payment_intent?.id;
      if (change === "full_refund" && paymentIntentId) {
        await revokeFullGameEntitlement(paymentIntentId, change);
      }
      return;
    }
    if (event.type === "charge.dispute.closed") {
      const eventDispute = event.data.object;
      await processClosedDispute(eventDispute, (disputeId) => stripe.disputes.retrieve(disputeId));
      return;
    }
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
