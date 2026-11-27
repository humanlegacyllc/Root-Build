---
name: Stripe connector credential shape
description: Replit's current connected Stripe API settings and how StripeSync retains webhook signing secrets.
---

The connected Stripe API returns its server key in `settings.secret` (not `settings.secret_key`). StripeSync stores managed webhook signing secrets in its own managed-webhook table so the server can verify events after restarts.

**Why:** The integration's field names differ from some older example code, and Stripe only returns a webhook signing secret when creating an endpoint.

**How to apply:** Read the connected key from the current settings shape without logging it, and use StripeSync's managed webhook record for durable signature verification.
