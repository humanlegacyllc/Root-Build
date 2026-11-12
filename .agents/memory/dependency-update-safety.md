---
name: Dependency update safety
description: Preserve supply-chain safeguards when pnpm rewrites the workspace configuration.
---

After package updates, inspect the workspace configuration for stripped policy comments and preserve the minimum-release-age protection.

**Why:** The workspace's pnpm update command rewrote and reordered its YAML, dropping comments even though the security settings remained enabled.

**How to apply:** Keep the one-day release-age safeguard enabled during dependency remediation, and preserve explanatory comments when the package manager rewrites the configuration.
