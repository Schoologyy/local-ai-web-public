export function isLargerThanReportedRam(fileSize, deviceMemoryGb) {
  return Number.isFinite(deviceMemoryGb)
    && deviceMemoryGb > 0
    && fileSize > deviceMemoryGb * 1024 ** 3;
}

export function canUseDiskBackedModel(
  fileSize,
  { deviceMemoryGb, supportsAsyncFileRead, supportsOPFS },
) {
  return isLargerThanReportedRam(fileSize, deviceMemoryGb)
    && supportsAsyncFileRead
    && supportsOPFS;
}

export async function stageModelInOPFS(file, cacheManager, onProgress = () => {}) {
  const storageEstimate = await navigator.storage.estimate();
  const availableBytes = storageEstimate.quota - storageEstimate.usage;
  if (Number.isFinite(availableBytes) && availableBytes < file.size) {
    throw new Error(`Browser storage does not have enough free space for a temporary ${formatBytes(file.size)} model copy.`);
  }

  const cacheKey = `local-studio-disk-model-${crypto.randomUUID()}`;
  let copiedBytes = 0;
  const progressStream = file.stream().pipeThrough(new TransformStream({
    transform(chunk, controller) {
      copiedBytes += chunk.byteLength;
      onProgress(copiedBytes, file.size);
      controller.enqueue(chunk);
    },
  }));

  try {
    await cacheManager.write(cacheKey, progressStream, {
      etag: 'local-file',
      originalSize: file.size,
      originalURL: `local:${file.name}`,
      localStudioCreatedAt: Date.now(),
    });
    const blob = await cacheManager.open(cacheKey);
    if (!blob || blob.size !== file.size) {
      throw new Error('The temporary disk-backed model copy could not be verified.');
    }

    let disposal;
    return {
      blob,
      async dispose() {
        if (!disposal) {
          disposal = cacheManager.delete(cacheKey).catch((error) => {
            disposal = null;
            throw error;
          });
        }
        await disposal;
      },
    };
  } catch (error) {
    try {
      await cacheManager.delete(cacheKey);
    } catch (cleanupError) {
      console.error('Could not remove an incomplete disk-backed model copy.', cleanupError);
    }
    throw error;
  }
}

function formatBytes(bytes) {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let size = bytes;
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex += 1;
  }
  return `${size.toFixed(unitIndex > 0 ? 1 : 0)} ${units[unitIndex]}`;
}
