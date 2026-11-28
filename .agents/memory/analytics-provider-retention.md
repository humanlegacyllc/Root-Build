---
name: Analytics provider retention
description: Avoid presenting provider plan terms as the game's confirmed analytics retention.
---

The published game uses Replit Project Analytics, which injects `https://i.replit.com/script.js` through the deployment proxy; it is not configured with a game-owned Umami Cloud plan or self-hosted server. The injected script uses Umami's default automatic pageviews. Replit documents page views, page/referrer and visitor breakdowns (approximate visitors, countries, browsers, devices); Umami's default pageview payload can also include hostname, browser language, screen dimensions, title, URL and its query parameters. The IP is used for default visitor metrics, but Replit's docs do not specify whether raw IP is stored. The in-game analytics preference gates only the app's optional custom events, not platform-injected pageviews. The checkout success URL includes a Stripe Checkout `session_id` query value that the app removes after loading, so a pageview may capture it before cleanup.

Replit's Project Analytics documentation describes a 30-day reporting window but does not specify storage retention or backup retention. Do not present that reporting window as a data-retention period. Umami Cloud retention tiers and its backup terms apply only as provider comparisons, not to Replit-hosted analytics.

**Why:** the player-facing notice must describe both automatically collected pageviews and app-defined events accurately, and avoid implying an Umami Cloud plan or a retention period that the provider has not published.

**How to apply:** inspect published HTML for the injected tracker and its pageview settings, then use official Replit and Umami documentation for collection behavior and reporting limits. Keep automatic pageviews distinct from the app's custom-event preference, mention query parameters when they can contain identifiers, and state plainly when storage retention is undisclosed.
