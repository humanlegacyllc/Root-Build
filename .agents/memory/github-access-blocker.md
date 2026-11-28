---
name: GitHub access blocker
description: Recognize the workspace's repeated GitHub authorization-without-access problem.
---

Successful GitHub attachment has repeatedly left credentials unavailable in this workspace, even after the user connected the account and requested retries.

**Why:** Repeating the connection request did not resolve access; a healthy saved authorization was not evidence of usable access.

**How to apply:** Check access once when asked to retry. If the same condition persists, explain that no repository settings changed and offer manual GitHub configuration rather than another unsupported promise that reconnecting will fix it.
