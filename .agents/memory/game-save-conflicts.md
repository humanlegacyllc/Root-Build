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

When polling for another device's save, merge against the last acknowledged save field by field: use remote values for fields unchanged locally, and retain local values changed since that baseline. For progression, retain whichever save is farther by the ordered level, stage, and stage-order tuple.

**Why:** a blind replacement discards in-progress edits, while a maxima-only merge cannot correctly preserve fields that legitimately decrease, such as coins after a purchase. Keeping the farther progression prevents a stale device's in-flight stage from regressing a newer stage saved elsewhere.

**How to apply:** keep the last accepted server save as a baseline, advance it with each newer revision, and queue a write if combining remote and local changes produces a new save. Apply the farther-progress rule consistently to conflict retries and background polling.
