---
name: Analytics provider retention
description: Avoid presenting provider plan terms as the game's confirmed analytics retention.
---

The published game uses Replit Project Analytics, which injects an Umami tracker through the deployment proxy; it is not configured with a game-owned Umami Cloud plan or self-hosted server. Replit's Project Analytics documentation describes a 30-day reporting window but does not specify storage retention or backup retention. Do not present that reporting window as a data-retention period. Umami Cloud retention tiers and its backup terms apply only as provider comparisons, not to Replit-hosted analytics.

**Why:** the player-facing notice must describe the active tracker accurately and avoid implying an Umami Cloud plan or a retention period that the provider has not published.

**How to apply:** inspect the published HTML for the injected tracker, then use official Project Analytics documentation for its reporting limits. State plainly when storage retention is undisclosed, and keep active analytics retention separate from backup retention.
