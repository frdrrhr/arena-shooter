import { writeFileSync } from 'node:fs';
import { buildAsyncApi } from '../src/asyncapi.js';

const target = new URL('../asyncapi.json', import.meta.url);
writeFileSync(target, `${JSON.stringify(buildAsyncApi(), null, 2)}\n`);
console.log(`wrote ${target.pathname}`);
