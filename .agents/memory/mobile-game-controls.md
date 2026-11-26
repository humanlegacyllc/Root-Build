---
name: Mobile game controls
description: Phone browser requirements, compact landscape layout, and scroll-first tap-to-place controls.
---

The game is landscape-only on every device. When gameplay is open in portrait, block the controls with a clear rotate-to-landscape notice and freeze gameplay timers until landscape returns.

**Why:** the user decided portrait gameplay causes a poor mobile experience and asked for a landscape-only game with an orientation notice.

**How to apply:** keep native swiping available over all food artwork in landscape. Use tap-food/tap-slot on touch devices, without a Drag button; preserve mouse dragging. Verify portrait is blocked, timers stop there, and rotating to landscape resumes play.

Landscape phones keep compact, side-by-side category columns in a horizontally scrollable tray, not category-selection buttons. Keep the Front End HUD, currency, and order ticket on the left-side play rail. Center the food columns in the available tray when they fit; use a safe start position when the columns overflow so horizontal scrolling stays accessible. Keep each column vertically scrollable and preserve the Back End supply panel on the right to keep its character visible.

**Why:** the user reported landscape scrolling failures across screen sizes, then supplied column comparisons showing enough room for multiple categories. The user asked for Kiosco Boricua's mobile behavior, with controls left and food columns centered.

**How to apply:** include wide phones, not just widths below 900px, and constrain the food scroller inside a shrinking layout so native swipes reach every item. Use condensed, zero-letter-spacing titles beneath the art, aiming for 18-character lines and no more than two character-widths of side padding.

Nested menu scrollers must permit horizontal gestures to reach the outer tray while containing vertical gestures within each category.

**Why:** vertical-only touch actions and horizontal overscroll containment on the inner list prevent horizontal swipes over food artwork. Native scrolling works without custom touch handlers when both axes are permitted and horizontal scroll chaining is allowed.

**How to apply:** verify actual swipes over cards in both directions. Only expect horizontal movement when the columns actually overflow; at wider sizes all starting categories can fit.

Level 1 has three columns: 35 Proteins, 40 Sides (replacing Fried Items), and Drinks. Level 2 adds 20 Sauces as the fourth column; Level 3 adds Desserts as the fifth column. Do not duplicate Sides in later levels.

**Why:** the user clarified that Level 1 has only Proteins, Sides, and Drinks; Sauces unlock at Level 2 and Desserts at Level 3.

**How to apply:** preserve the 35 Proteins, 40 Sides, and 20 Sauces with matching illustrations. Migrate saved orders that reference removed or level-locked categories.
