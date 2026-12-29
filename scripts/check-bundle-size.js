import { gzipSync } from 'node:zlib';
import { readdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const assetsDirectory = resolve('dist/assets');
const budgets = {
  'JavaScript (gzip)': { limit: 200 * 1024, extension: '.js', compressed: true },
  'CSS (gzip)': { limit: 16 * 1024, extension: '.css', compressed: true },
  'WebAssembly (raw)': { limit: 13 * 1024 * 1024, extension: '.wasm', compressed: false },
};

const assetNames = await readdir(assetsDirectory);
let failed = false;

const sourceMapFiles = assetNames.filter((name) => name.endsWith('.map'));
if (sourceMapFiles.length) {
  throw new Error(`Production assets must not include source maps: ${sourceMapFiles.join(', ')}`);
}

for (const [label, budget] of Object.entries(budgets)) {
  const files = assetNames.filter((name) => name.endsWith(budget.extension));
  if (!files.length) {
    throw new Error(`No ${budget.extension} build assets found in ${assetsDirectory}.`);
  }

  let totalBytes = 0;
  for (const name of files) {
    const content = await readFile(resolve(assetsDirectory, name));
    if (content.includes(Buffer.from('sourceMappingURL='))) {
      throw new Error(`Source map reference found in ${name}.`);
    }
    totalBytes += budget.compressed ? gzipSync(content).byteLength : content.byteLength;
  }

  const passed = totalBytes <= budget.limit;
  const unit = budget.limit >= 1024 * 1024 ? 'MiB' : 'KiB';
  const divisor = unit === 'MiB' ? 1024 * 1024 : 1024;
  const actual = (totalBytes / divisor).toFixed(2);
  const limit = (budget.limit / divisor).toFixed(2);
  console.log(`${passed ? 'PASS' : 'FAIL'} ${label}: ${actual} / ${limit} ${unit} across ${files.length} asset(s)`);
  if (!passed) failed = true;
}

if (failed) process.exitCode = 1;
