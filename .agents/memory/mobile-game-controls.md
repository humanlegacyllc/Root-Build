---
name: Mobile game controls
description: Phone browser requirements, compact landscape layout, and scroll-first tap-to-place controls.
---

The game must remain playable in portrait on Android and iOS Chrome, including the timer, header controls, food scrolling, and order completion. Do not replace portrait gameplay with a rotate-only screen.

**Why:** the user reported that actual phones could not scroll or place food and that the portrait clock appeared stuck.

**How to apply:** keep native swiping available over all food artwork. Use tap-food/tap-slot on touch devices, without a Drag button; preserve mouse dragging. The user rejected the bulky grip because it worsened the oversized cards. Verify a complete order and actual touch swipes over cards, not merely selection styling or programmatic scrolling. Browser emulation is not proof of physical iOS Chrome behavior.

Landscape phones need compact, side-by-side category columns in a horizontally scrollable tray, not category-selection buttons. Each column scrolls vertically. Keep the order plate immediately below the Front End banner and controls grouped on the left. Move the background up to free list space without covering faces.

**Why:** the user reported landscape scrolling failures across screen sizes, then supplied column comparisons showing enough room for multiple categories. The horizontal tray replaces the earlier request for centered category buttons.

**How to apply:** include wide phones, not just widths below 900px, and constrain the food scroller inside a shrinking layout so native swipes reach every item. Use condensed, zero-letter-spacing titles beneath the art, aiming for 18-character lines and no more than two character-widths of side padding.

Nested menu scrollers must permit horizontal gestures to reach the outer tray while containing vertical gestures within each category.

**Why:** vertical-only touch actions and horizontal overscroll containment on the inner list prevent horizontal swipes over food artwork. Native scrolling works without custom touch handlers when both axes are permitted and horizontal scroll chaining is allowed.

**How to apply:** verify actual swipes over cards in both directions. Only expect horizontal movement when the columns actually overflow; at wider sizes all starting categories can fit.

The Starch catalog is intended to have 24 supplied dishes, not an eight-dish level restriction.

**Why:** the user identified eight visible Starch choices instead of the expected 24; the earlier uploaded artwork includes the missing dishes.

**How to apply:** preserve all 24 choices from Level 1; category unlock rules must not silently reduce that catalog.
