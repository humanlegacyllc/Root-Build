---
name: Stripe Managed Payments
description: Checkout compatibility and pricing decisions for the connected Stripe account.
---

Preserve the connected account's enabled Managed Payments configuration rather than disabling it to retain a card-only checkout.

**Why:** Stripe rejected explicit payment-method restrictions with Managed Payments enabled. Disabling Managed Payments changes merchant-of-record and tax handling, not just the checkout UI.

**How to apply:** Follow Stripe's current Managed Payments documentation when adding checkout parameters. The digital game product needs an eligible product tax category. Treat hosted-checkout UI changes separately from application failures.

Keep the advertised $3.99 total tax-inclusive when using Managed Payments.

**Why:** Managed Payments defaults unspecified prices to tax-exclusive; the game promises $3.99 USD and verifies that exact paid amount before granting access. A tax-added charge would fail verification.

**How to apply:** Ensure the product catalog and access verifier agree on currency and total. The development test catalog was configured tax-inclusive; do not assume that separately configured live prices share this setting. Never loosen payment verification merely to make a test pass.

The user authorized live Stripe payments in production while retaining test-only payments in development.

**Why:** The user selected “Enable live payments” after the production startup failure caused by the former test-only restriction was explained.

**How to apply:** Preserve that environment separation in both the running API and catalog setup. This authorization does not authorize live test charges or publishing on the user's behalf.
