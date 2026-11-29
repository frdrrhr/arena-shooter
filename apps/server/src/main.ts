import { loadConfig } from './config.js';
import { createServer } from './server.js';

const { app, loop, config } = createServer(loadConfig(process.env));

const shutdown = async () => {
  await app.close();
  process.exit(0);
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

loop.start();
await app.listen({ port: config.port, host: config.host });
