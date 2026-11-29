// Runs as the npm `version` lifecycle hook (`npm version patch|minor|major`): copies the new root
// version into the hand-written openapi.yaml and regenerates asyncapi.json.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };

const openApiPath = 'packages/shared/openapi.yaml';
const openApi = readFileSync(openApiPath, 'utf8');
const updated = openApi.replace(/^(info:\n(?:.*\n)*? {2}version: ).*$/m, `$1${version}`);
if (!updated.includes(`\n  version: ${version}\n`)) {
  throw new Error(`Could not set info.version in ${openApiPath}`);
}
writeFileSync(openApiPath, updated);

execFileSync('npm', ['run', 'gen:asyncapi'], { stdio: 'inherit' });
console.log(`Synced API documents to version ${version}`);
