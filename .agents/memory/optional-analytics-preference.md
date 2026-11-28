---
name: Optional analytics preference
description: The product decision for default and persistence of optional analytics.
---

Optional analytics remain enabled by default. Signed-in players use the preference stored with their account, while signed-out play keeps the choice local. Pause optional events until a signed-in preference has loaded or saved successfully.

**Why:** the original opt-out request did not ask for first-run consent, while account syncing makes a player's choice consistent across devices. When the account preference cannot be confirmed, keeping optional tracking paused avoids overriding an opt-out with a stale local value.

**How to apply:** keep every optional event behind the shared preference check. Signed-out users should continue to work from local storage; signed-in users should hydrate and refresh the account value.
