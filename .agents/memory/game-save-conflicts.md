---
name: Game save conflicts
description: Handling the latest save envelope returned with stale-revision conflicts.
---

A stale-save `409` response is expected control flow, not a malformed save response: the server includes the current save and revision so the client can merge and retry.

**Why:** rejecting the response based only on its non-2xx status prevented the existing merge-and-retry loop from seeing the newer revision.

**How to apply:** keep ordinary save reads strict, but allow `409` only in the save-write response path and validate its envelope before retrying.
