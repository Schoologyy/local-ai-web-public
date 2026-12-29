import JavaScriptObfuscator from 'javascript-obfuscator';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const assetsDirectory = resolve('dist/assets');
const assets = (await readdir(assetsDirectory)).filter((name) => name.endsWith('.js'));

if (!assets.length) {
  throw new Error(`No JavaScript assets found in ${assetsDirectory}.`);
}

for (const asset of assets) {
  const assetPath = resolve(assetsDirectory, asset);
  const source = await readFile(assetPath, 'utf8');
  const obfuscated = JavaScriptObfuscator.obfuscate(source, {
    compact: true,
    identifierNamesGenerator: 'hexadecimal',
    renameGlobals: false,
    stringArray: true,
    stringArrayThreshold: 0.4,
    transformObjectKeys: false,
    controlFlowFlattening: false,
    deadCodeInjection: false,
    debugProtection: false,
    selfDefending: false,
    sourceMap: false,
  }).getObfuscatedCode();
  await writeFile(assetPath, obfuscated);
}

console.log(`Obfuscated ${assets.length} JavaScript assets.`);
