# One semantic version for the whole game

Status: accepted

The `version` in the root `package.json` is the only place a version is decided. It follows [semantic versioning](https://semver.org), where the public API is the contract (`openapi.yaml`, `asyncapi.json`):

- **major**: breaking change to REST or WebSocket messages (removed or changed fields, new required input).
- **minor**: backwards-compatible addition (new endpoint, new server message).
- **patch**: fixes and internal changes.

Everything else derives from it:

- `npm version <patch|minor|major>` runs `scripts/sync-version.ts`, which writes the version into `openapi.yaml` and regenerates `asyncapi.json`, and stages both in the version commit. npm also creates the git tag `vX.Y.Z`.
- A test (`packages/shared/src/version.test.ts`) fails if the API documents drift from the root version.
- Pushing the tag makes CI check that it matches `package.json`, then publish the Docker image as `ghcr.io/<owner>/<repo>:X.Y.Z` and `:latest`. The image carries the version in its `org.opencontainers.image.version` label.

The workspace packages are private and unversioned on purpose: they are never published, and the client and server ship together in one image, so there is no compatibility matrix to manage.
