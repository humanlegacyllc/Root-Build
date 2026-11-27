---
name: Unclaimed Stripe sandbox webhooks
description: Behavior observed when testing hosted payments against this workspace's unclaimed Stripe sandbox.
---

In this workspace, hosted test-mode checkout completed and returned successfully while Stripe kept the event pending for the managed development webhook. Retrying the event through Stripe's API did not deliver it. Replaying the genuine paid event to the configured endpoint with the managed signing secret verified the signature handler and entitlement flow, but did not prove automatic Stripe delivery.

**Why:** Treating a successful return URL as proof of webhook delivery would hide a real access gap; the sandbox can show a completed payment while the entitlement is still absent.

**How to apply:** When validating this unclaimed sandbox, check the event's delivery status separately. If using a signed replay to verify app behavior, clearly distinguish that from Stripe's automatic delivery.
