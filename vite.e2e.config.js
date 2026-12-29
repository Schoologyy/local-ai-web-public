import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, mergeConfig } from 'vite';
import baseConfig from './vite.config.js';

const projectRoot = fileURLToPath(new URL('.', import.meta.url));

export default mergeConfig(baseConfig, defineConfig({
  configFile: false,
  plugins: [{
    name: 'localy-e2e-wllama-stub',
    enforce: 'pre',
    resolveId(source) {
      if (source === '@wllama/wllama') {
        return resolve(projectRoot, 'test/fixtures/wllama-stub.js');
      }
      return null;
    },
  }],
}));
