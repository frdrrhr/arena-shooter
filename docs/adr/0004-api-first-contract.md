# API first: OpenAPI for REST, Zod for WebSocket

Status: accepted

The contract is written before the code and is the thing tests are checked against:

- REST: `packages/shared/openapi.yaml`, hand-written. `apps/server/src/contract.test.ts` calls every documented endpoint and validates each response against it, and fails if a documented response is never exercised or the server returns an undocumented one.
- WebSocket: Zod schemas in `packages/shared/src/schemas.ts` are the source of truth, used by server (validating inbound messages) and client (validating inbound messages). `packages/shared/asyncapi.json` is generated from them (`npm run gen:asyncapi`) and a test fails if it is stale.

Why Zod for WebSocket: OpenAPI cannot describe WebSocket messages, and generating AsyncAPI from the runtime schemas keeps documentation and validation from drifting.

Consequence: the REST request schemas exist twice (OpenAPI and Zod); the contract test keeps them consistent.
