---
name: Optional analytics preference
description: The product decision for default and persistence of optional analytics.
---

Optional analytics remain enabled by default when browser storage is readable and has no saved choice. Signed-in players use the preference stored with their account, while signed-out play keeps the choice local. Pause optional events until a signed-in preference has loaded or saved successfully. If browser storage is unavailable or contains malformed data, fail closed unless the player has made an explicit in-memory choice; a failed opt-out write must not be overridden by stale stored consent.

**Why:** the original opt-out request did not ask for first-run consent, while account syncing makes a player's choice consistent across devices. Missing or unreadable storage cannot confirm that tracking is allowed, and malformed data or a failed opt-out write must not override a privacy choice.

**How to apply:** keep every optional event behind the shared preference check. Signed-out users should use readable local storage; signed-in users should hydrate and refresh the account value.
