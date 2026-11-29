import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Ajv2020 } from 'ajv/dist/2020.js';
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { createServer } from './server.js';

interface Spec {
  paths: Record<string, Record<string, { responses: Record<string, unknown> }>>;
  components: { responses: Record<string, unknown> };
}

const spec = parse(
  readFileSync(
    fileURLToPath(new URL('../../../packages/shared/openapi.yaml', import.meta.url)),
    'utf8',
  ),
) as Spec;

const ajv = new Ajv2020({ strict: false });
const exercised = new Set<string>();

/** Asserts that a response is documented in the OpenAPI spec and that its body matches the documented schema. */
function expectContract(res: LightMyRequestResponse, method: string, pathTemplate: string): void {
  const operation = spec.paths[pathTemplate]?.[method.toLowerCase()];
  expect(operation, `${method} ${pathTemplate} is not documented`).toBeDefined();

  let response = operation!.responses[String(res.statusCode)] as
    { $ref?: string; content?: unknown } | undefined;
  expect(
    response,
    `${method} ${pathTemplate} -> ${res.statusCode} is not documented`,
  ).toBeDefined();
  if (response!.$ref) {
    response = spec.components.responses[response!.$ref.split('/').pop()!] as typeof response;
  }

  const schema = (response as { content: { 'application/json': { schema: object } } }).content[
    'application/json'
  ].schema;
  const validate = ajv.compile({ ...schema, components: spec.components });
  expect(validate(res.json()), JSON.stringify(validate.errors)).toBe(true);
  exercised.add(`${method} ${pathTemplate} ${res.statusCode}`);
}

describe('REST API honours openapi.yaml', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    app?.close();
    ({ app } = createServer({ maxRooms: 2, maxPlayersPerRoom: 2 }));
    await app.ready();
  });

  const post = (url: string, body: unknown) =>
    app.inject({ method: 'POST', url, payload: body as object });

  it('GET /health', async () => {
    expectContract(await app.inject({ url: '/health' }), 'GET', '/health');
  });

  it('POST /api/rooms', async () => {
    expectContract(await post('/api/rooms', { name: 'Ada' }), 'POST', '/api/rooms'); // 201
    expectContract(await post('/api/rooms', { name: '' }), 'POST', '/api/rooms'); // 400
    const extra = await post('/api/rooms', { name: 'x', extra: 1 });
    expect(extra.statusCode, 'additionalProperties: false in openapi.yaml').toBe(400);
    expectContract(extra, 'POST', '/api/rooms');
    await post('/api/rooms', { name: 'Bob' });
    expectContract(await post('/api/rooms', { name: 'Eve' }), 'POST', '/api/rooms'); // 503
  });

  it('GET /api/rooms/{code}', async () => {
    const { roomCode } = (await post('/api/rooms', { name: 'Ada' })).json();
    expectContract(await app.inject({ url: `/api/rooms/${roomCode}` }), 'GET', '/api/rooms/{code}'); // 200
    expectContract(await app.inject({ url: '/api/rooms/abc' }), 'GET', '/api/rooms/{code}'); // 400
    expectContract(await app.inject({ url: '/api/rooms/ZZZZ' }), 'GET', '/api/rooms/{code}'); // 404
  });

  it('POST /api/rooms/{code}/join', async () => {
    const { roomCode } = (await post('/api/rooms', { name: 'Ada' })).json();
    const join = '/api/rooms/{code}/join';
    expectContract(await post(`/api/rooms/${roomCode}/join`, { name: 'Grace' }), 'POST', join); // 200
    expectContract(await post(`/api/rooms/${roomCode}/join`, { name: 'Late' }), 'POST', join); // 409 full
    expectContract(await post(`/api/rooms/${roomCode}/join`, {}), 'POST', join); // 400
    expectContract(await post('/api/rooms/ZZZZ/join', { name: 'Grace' }), 'POST', join); // 404
  });

  it('does not leak player tokens through GET /api/rooms/{code}', async () => {
    const created = (await post('/api/rooms', { name: 'Ada' })).json();
    const room = await app.inject({ url: `/api/rooms/${created.roomCode}` });
    expect(room.body).not.toContain(created.token);
  });

  afterAll(async () => {
    await app.close();
    const documented = Object.entries(spec.paths).flatMap(([path, methods]) =>
      Object.entries(methods).flatMap(([method, op]) =>
        Object.keys(op.responses).map((status) => `${method.toUpperCase()} ${path} ${status}`),
      ),
    );
    expect([...exercised].sort(), 'every documented response must be covered by a test').toEqual(
      documented.sort(),
    );
  });
});
