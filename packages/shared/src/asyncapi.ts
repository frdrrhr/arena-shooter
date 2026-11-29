import { z } from 'zod';
import rootPackage from '../../../package.json' with { type: 'json' };
import {
  ErrorMessageSchema,
  InputMessageSchema,
  LobbyMessageSchema,
  RoundOverMessageSchema,
  RoundStartedMessageSchema,
  SnapshotMessageSchema,
  StartMessageSchema,
} from './schemas.js';

const messages = {
  input: InputMessageSchema,
  start: StartMessageSchema,
  lobby: LobbyMessageSchema,
  roundStarted: RoundStartedMessageSchema,
  roundOver: RoundOverMessageSchema,
  snapshot: SnapshotMessageSchema,
  error: ErrorMessageSchema,
};

const ref = (names: string[]) => names.map((name) => ({ $ref: `#/components/messages/${name}` }));

// Generated from the Zod schemas so the WebSocket contract has a single source of truth.
export function buildAsyncApi() {
  return {
    asyncapi: '3.0.0',
    info: {
      title: 'Arena shooter WebSocket API',
      version: rootPackage.version,
      description:
        'Connect to /ws?room=<code>&token=<token> using the token returned by the REST API.',
    },
    channels: {
      game: {
        address: '/ws',
        messages: Object.fromEntries(
          Object.keys(messages).map((name) => [name, { $ref: `#/components/messages/${name}` }]),
        ),
      },
    },
    operations: {
      sendToServer: {
        action: 'send',
        channel: { $ref: '#/channels/game' },
        messages: ref(['input', 'start']),
      },
      receiveFromServer: {
        action: 'receive',
        channel: { $ref: '#/channels/game' },
        messages: ref(['lobby', 'roundStarted', 'snapshot', 'roundOver', 'error']),
      },
    },
    components: {
      messages: Object.fromEntries(
        Object.entries(messages).map(([name, schema]) => [
          name,
          { name, payload: z.toJSONSchema(schema) },
        ]),
      ),
    },
  };
}
