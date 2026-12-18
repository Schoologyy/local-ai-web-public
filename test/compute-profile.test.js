import { describe, expect, it } from 'vitest';
import { getComputeThreads, getSpeedEstimateKey } from '../src/compute-profile.js';

describe('getComputeThreads', () => {
  it('uses about half of reported cores to leave the device responsive', () => {
    expect(getComputeThreads('responsive', 8)).toBe(4);
    expect(getComputeThreads('responsive', 3)).toBe(1);
  });

  it('uses all reported cores in maximum mode', () => {
    expect(getComputeThreads('maximum', 8)).toBe(8);
  });

  it('falls back to one thread when the browser cannot isolate threaded WebAssembly', () => {
    expect(getComputeThreads('maximum', 8, false)).toBe(1);
    expect(getComputeThreads('responsive', 8, false)).toBe(1);
  });

  it('falls back to one thread for unknown core counts', () => {
    expect(getComputeThreads('maximum', 0)).toBe(1);
    expect(getComputeThreads('responsive', Number.NaN)).toBe(1);
  });
});

describe('getSpeedEstimateKey', () => {
  it('keeps learned estimates scoped to the model and runtime configuration', () => {
    const model = { name: 'small model.gguf', size: 1024 };
    const key = getSpeedEstimateKey(model, 'responsive', 4, 'wasm');
    expect(key).toBe('local-studio-speed-v1:small%20model.gguf:1024:responsive:4:wasm');
    expect(getSpeedEstimateKey(model, 'maximum', 8, 'webgpu')).not.toBe(key);
  });
});
