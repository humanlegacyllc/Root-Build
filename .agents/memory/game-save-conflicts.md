---
name: Game save conflicts
description: Handling the latest save envelope returned with stale-revision conflicts.
---

A stale-save `409` response is expected control flow, not a malformed save response: the server includes the current save and revision so the client can merge and retry.

**Why:** rejecting the response based only on its non-2xx status prevented the existing merge-and-retry loop from seeing the newer revision.

**How to apply:** keep ordinary save reads strict, but allow `409` only in the save-write response path and validate its envelope before retrying.

Pending offline saves should be scoped to the signed-in account and treated as local snapshots, not as authority for the next write revision. On reconnect, read the latest account envelope and merge the queued snapshot; on an active session, use the current revision ref and let `409` provide the next revision.

**Why:** the server may advance while a device is offline, so replaying the stored revision can perpetuate a conflict or overwrite newer progress.

**How to apply:** preserve failed writes locally, but refresh the revision from the server or a conflict response before retrying.
