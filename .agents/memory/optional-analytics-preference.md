---
name: Optional analytics preference
description: The product decision for default and persistence of optional analytics.
---

Optional analytics remain enabled by default to preserve the existing behavior; players can disable them in Settings, and the preference persists in that browser.

**Why:** the request added an opt-out, not a first-run consent requirement, so silently changing the default would broaden the change.

**How to apply:** keep every optional event behind the shared preference check. If changing the default or syncing preferences between devices, treat it as a product behavior change rather than a technical cleanup.
