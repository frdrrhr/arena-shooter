Status: resolved

# 10 Versioning

Blocked by: 09

Root `package.json` version as the single source of truth, synced into `openapi.yaml` and `asyncapi.json` by `npm version` (`scripts/sync-version.ts`), guarded by `version.test.ts`. CI publishes a Docker image tagged from the git tag, after checking the tag matches `package.json`.

## Answer

Done: see [ADR 0005](../../../docs/adr/0005-versioning.md).
