---
name: Embedded game artwork
description: Keep supplied poster lettering and buttons intact when artwork and viewport aspect ratios differ.
---

For supplied game-screen art that already includes its logo or CTA, avoid `object-fit: cover` when it crops embedded copy. Fit the original art inside an aspect-ratio frame, fill any remaining viewport area with a backdrop derived from the same image, and anchor transparent hit targets to that frame rather than the viewport.

**Why:** the landing illustration's roughly 445×700 ratio is wider than a 9:16 phone screen; cover cropped the ends of the KIOSCO BORICUA title.

**How to apply:** check the source image and target viewport ratios before positioning controls over supplied artwork. Recheck the full title and CTA on a narrow portrait screenshot.
