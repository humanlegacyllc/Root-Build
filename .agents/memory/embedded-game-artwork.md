---
name: Embedded game artwork
description: Keep supplied poster lettering and buttons intact when artwork and viewport aspect ratios differ.
---

For supplied game-screen art that already includes its logo or CTA, avoid `object-fit: cover` when it crops embedded copy. Fit the original art inside an aspect-ratio frame, fill any remaining viewport area with a backdrop derived from the same image, and anchor transparent hit targets to that frame rather than the viewport.

**Why:** the replacement splash image is 16:9 while the landing page also runs on 9:16 phones; cropping the image would cut off its embedded KIOSCO BORICUA title or Play button.

**How to apply:** check the source image and target viewport ratios before positioning controls over supplied artwork. Recheck the full title and CTA on both landscape and narrow portrait screenshots.
