import { describe, expect, it } from 'vitest';
import { matchesModelCatalogEntry } from '../src/model-catalog.js';

describe('matchesModelCatalogEntry', () => {
  const model = {
    name: 'Phi-4 Mini Instruct',
    family: 'phi',
    size: 'large',
    task: 'coding',
    search: 'microsoft phi 4 mini instruct coding reasoning',
  };

  it('matches combined filters', () => {
    expect(matchesModelCatalogEntry(model, {
      query: 'coding',
      family: 'phi',
      size: 'large',
      task: 'coding',
    })).toBe(true);
  });

  it('rejects mismatched filters', () => {
    expect(matchesModelCatalogEntry(model, {
      query: '',
      family: 'qwen',
      size: 'large',
      task: 'coding',
    })).toBe(false);
  });
});
