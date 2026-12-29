import { describe, expect, it } from 'vitest';
import {
  MODEL_CATALOG,
  getHuggingFaceSearchUrl,
  getModelResourceEstimate,
  matchesModelCatalogEntry,
} from '../src/model-catalog.js';

describe('research model catalog entry', () => {
  it('includes Qwen3 14B as a large reasoning model', () => {
    const model = MODEL_CATALOG.find((entry) => entry.name === 'Qwen3 14B Thinking');

    expect(model).toBeDefined();
    expect(model.size).toBe('large');
    expect(model.task).toBe('reasoning');
    expect(model.tags).toContain('Deep research');
    expect(getHuggingFaceSearchUrl(model.name)).toContain('Qwen3+14B+Thinking+GGUF');
  });
});

describe('additional catalog models', () => {
  it('includes the new coding, reasoning, and lightweight options', () => {
    const names = MODEL_CATALOG.map((model) => model.name);

    expect(names).toContain('Qwen2.5 Coder 7B Instruct');
    expect(names).toContain('DeepSeek R1 Distill Qwen 7B');
    expect(names).toContain('DeepSeek R1 Distill Llama 8B');
    expect(names).toContain('SmolLM2 1.7B Instruct');
  });
});

describe('new model generation entries', () => {
  it('includes current Qwen model sizes with searchable GGUF links', () => {
    const names = ['Qwen3.5 2B', 'Qwen3.5 4B', 'Qwen3.5 9B', 'Qwen3.8 27B', 'Qwen4 35B-A3B'];

    for (const name of names) {
      const model = MODEL_CATALOG.find((entry) => entry.name === name);
      expect(model).toBeDefined();
      expect(getHuggingFaceSearchUrl(model.name)).toContain('GGUF');
    }
  });
});

describe('additional high-capacity model entries', () => {
  it('includes deeper reasoning and larger general models', () => {
    const names = MODEL_CATALOG.map((model) => model.name);

    expect(names).toContain('DeepSeek R1 Distill Qwen 14B');
    expect(names).toContain('Gemma 3 12B IT');
    expect(names).toContain('Gemma 3 27B IT');
    expect(names).toContain('Phi-4 14B Instruct');
  });
});

describe('getHuggingFaceSearchUrl', () => {
  it('searches Hugging Face for the named model in GGUF format', () => {
    const url = new URL(getHuggingFaceSearchUrl('Qwen3 4B Thinking'));

    expect(url.origin).toBe('https://huggingface.co');
    expect(url.pathname).toBe('/models');
    expect(url.searchParams.get('search')).toBe('Qwen3 4B Thinking GGUF');
    expect(url.searchParams.get('filter')).toBe('gguf');
    expect(url.searchParams.get('sort')).toBe('downloads');
    expect(url.searchParams.get('direction')).toBe('-1');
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

describe('getModelResourceEstimate', () => {
  it('reports model size, parameter count, and a conservative free-memory target', () => {
    const model = MODEL_CATALOG.find((entry) => entry.name === 'Qwen4 35B-A3B');
    expect(getModelResourceEstimate(model)).toEqual({
      parameters: '35B',
      quantization: 'Q4_K_M',
      contextTokens: 3072,
      approximateDownloadGb: 22,
      estimatedFreeRamGb: 34,
    });
  });

  it('fails clearly when catalog metadata cannot support an estimate', () => {
    expect(() => getModelResourceEstimate({ name: 'unknown', approximateSize: 'not available' }))
      .toThrow('Missing size or parameter metadata');
  });
});
