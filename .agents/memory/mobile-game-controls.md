---
name: Mobile game controls
description: Phone browser requirements, compact landscape layout, and scroll-first tap-to-place controls.
---

The game is landscape-only on every device. When gameplay is open in portrait, block the controls with a clear rotate-to-landscape notice and freeze gameplay timers until landscape returns.

**Why:** the user decided portrait gameplay causes a poor mobile experience and asked for a landscape-only game with an orientation notice.

**How to apply:** keep native swiping available over all food artwork in landscape. Use tap-food/tap-slot on touch devices, without a Drag button; preserve mouse dragging. Verify portrait is blocked, timers stop there, and rotating to landscape resumes play.

Landscape phones need compact, side-by-side category columns in a horizontally scrollable tray, not category-selection buttons. Each column scrolls vertically. Keep the order plate immediately below the Front End banner and controls grouped on the left. Move the background up to free list space without covering faces.

**Why:** the user reported landscape scrolling failures across screen sizes, then supplied column comparisons showing enough room for multiple categories. The horizontal tray replaces the earlier request for centered category buttons.

**How to apply:** include wide phones, not just widths below 900px, and constrain the food scroller inside a shrinking layout so native swipes reach every item. Use condensed, zero-letter-spacing titles beneath the art, aiming for 18-character lines and no more than two character-widths of side padding.

Nested menu scrollers must permit horizontal gestures to reach the outer tray while containing vertical gestures within each category.

**Why:** vertical-only touch actions and horizontal overscroll containment on the inner list prevent horizontal swipes over food artwork. Native scrolling works without custom touch handlers when both axes are permitted and horizontal scroll chaining is allowed.

**How to apply:** verify actual swipes over cards in both directions. Only expect horizontal movement when the columns actually overflow; at wider sizes all starting categories can fit.

Level 1's second category is the 40-dish Sides menu, replacing Fried Items; the Level 3 Sides category uses the same 40 dishes. The 35-dish Proteins catalog remains available from Level 1.

**Why:** the user specified both the 35-item Proteins menu and the same 40-item Sides list in the Level 1 second column and Level 3 Sides category.

**How to apply:** preserve all 35 Proteins and 40 Sides choices in their menus, including on mobile, and migrate saved orders that reference removed dishes.
