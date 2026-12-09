// Copies @microsoft/clarity from node_modules into vendor/clarity so the
// static site (no bundler) can import it. Run after upgrading the package:
//   pnpm vendor:clarity
import { cpSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const from = join(root, 'node_modules', '@microsoft', 'clarity');
const to = join(root, 'vendor', 'clarity');

rmSync(to, { recursive: true, force: true });
mkdirSync(join(to, 'src'), { recursive: true });
for (const file of ['index.js', 'src/utils.js', 'package.json', 'README.md']) {
  cpSync(join(from, file), join(to, file));
}

const { version } = JSON.parse(readFileSync(join(from, 'package.json'), 'utf8'));
console.log(`Vendored @microsoft/clarity ${version} into vendor/clarity`);
