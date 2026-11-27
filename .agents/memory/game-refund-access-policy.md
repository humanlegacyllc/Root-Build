---
name: Refunded game access
description: The product policy for refund and dispute events on the one-time full-game purchase.
---

Full refunds remove full-game access; partial refunds do not. An open dispute leaves access in place, a lost dispute removes access, and a won dispute restores it unless the purchase was fully refunded. A later new purchase may restore access, while a replay of the old paid-checkout event must not.

**Why:** players and support need consistent access after a refund or payment dispute, and Stripe may redeliver events.

**How to apply:** preserve the refund/dispute outcome with the entitlement and return a clear reason to the player. Keep refund revocation higher priority than dispute restoration.
