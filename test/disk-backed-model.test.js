import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  canUseDiskBackedModel,
  isLargerThanReportedRam,
  stageModelInOPFS,
} from '../src/disk-backed-model.js';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('canUseDiskBackedModel', () => {
  const deviceMemoryGb = 8;
  const largerThanRamFileSize = deviceMemoryGb * 1024 ** 3 + 1;

  it('only enables disk-backed loading above reported RAM with both browser capabilities', () => {
    expect(canUseDiskBackedModel(largerThanRamFileSize, {
      deviceMemoryGb,
      supportsAsyncFileRead: true,
      supportsOPFS: true,
    })).toBe(true);
    expect(canUseDiskBackedModel(deviceMemoryGb * 1024 ** 3, {
      deviceMemoryGb,
      supportsAsyncFileRead: true,
      supportsOPFS: true,
    })).toBe(false);
    expect(canUseDiskBackedModel(largerThanRamFileSize, {
      deviceMemoryGb: undefined,
      supportsAsyncFileRead: true,
      supportsOPFS: true,
    })).toBe(false);
    expect(canUseDiskBackedModel(largerThanRamFileSize, {
      deviceMemoryGb,
      supportsAsyncFileRead: false,
      supportsOPFS: true,
    })).toBe(false);
    expect(canUseDiskBackedModel(largerThanRamFileSize, {
      deviceMemoryGb,
      supportsAsyncFileRead: true,
      supportsOPFS: false,
    })).toBe(false);
  });

  it('reports whether a file exceeds the approximate RAM amount', () => {
    expect(isLargerThanReportedRam(largerThanRamFileSize, deviceMemoryGb)).toBe(true);
    expect(isLargerThanReportedRam(deviceMemoryGb * 1024 ** 3, deviceMemoryGb)).toBe(false);
    expect(isLargerThanReportedRam(largerThanRamFileSize, undefined)).toBe(false);
  });
});

describe('stageModelInOPFS', () => {
  it('copies the file with progress and returns a disposable cached blob', async () => {
    vi.stubGlobal('navigator', { storage: { estimate: async () => ({ quota: 100, usage: 0 }) } });
    vi.stubGlobal('crypto', { randomUUID: () => 'model-key' });
    const file = new File([Uint8Array.from([1, 2, 3])], 'model.gguf');
    let cachedBlob;
    const cacheManager = {
      write: vi.fn(async (_key, stream) => {
        cachedBlob = await new Response(stream).blob();
      }),
      open: vi.fn(async () => cachedBlob),
      delete: vi.fn(async () => {}),
    };
    const onProgress = vi.fn();

    const staged = await stageModelInOPFS(file, cacheManager, onProgress);

    expect([...new Uint8Array(await staged.blob.arrayBuffer())]).toEqual([1, 2, 3]);
    expect(onProgress).toHaveBeenLastCalledWith(file.size, file.size);
    await staged.dispose();
    expect(cacheManager.delete).toHaveBeenCalledWith('local-studio-disk-model-model-key');
  });

  it('does not stage when browser storage has insufficient free space', async () => {
    vi.stubGlobal('navigator', { storage: { estimate: async () => ({ quota: 2, usage: 1 }) } });
    const cacheManager = { write: vi.fn() };
    const file = new File([new Uint8Array(2)], 'model.gguf');

    await expect(stageModelInOPFS(file, cacheManager)).rejects.toThrow('does not have enough free space');
    expect(cacheManager.write).not.toHaveBeenCalled();
  });
});
