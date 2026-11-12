---
name: Mobile game controls
description: Phone browser requirements and the reason scrolling and dragging use separate touch targets.
---

The game must remain playable in portrait on Android and iOS Chrome, including the timer, header controls, food scrolling, and order completion. Do not replace portrait gameplay with a rotate-only screen.

**Why:** the user reported that actual phones could not scroll or place food and that the portrait clock appeared stuck.

**How to apply:** keep native swiping available over the food artwork and reserve an explicit grip for touch dragging, with tap-food/tap-slot as an alternative. A touch target cannot reliably start native vertical scrolling and unrestricted dragging from the same gesture. Verify a complete order, not merely selection styling. Browser emulation is not proof of physical iOS Chrome behavior.

The Starch catalog is intended to have 24 supplied dishes, not an eight-dish level restriction.

**Why:** the user identified eight visible Starch choices instead of the expected 24; the earlier uploaded artwork includes the missing dishes.

**How to apply:** preserve all 24 choices from Level 1; category unlock rules must not silently reduce that catalog.
