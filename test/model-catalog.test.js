import { describe, expect, it } from 'vitest';
import {
  getHuggingFaceSearchUrl,
  matchesModelCatalogEntry,
} from '../src/model-catalog.js';

describe('getHuggingFaceSearchUrl', () => {
  it('searches Hugging Face for the named model in GGUF format', () => {
    const url = new URL(getHuggingFaceSearchUrl('Qwen3 4B Thinking'));

    expect(url.origin).toBe('https://huggingface.co');
    expect(url.pathname).toBe('/models');
    expect(url.searchParams.get('search')).toBe('Qwen3 4B Thinking GGUF');
  });
});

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
