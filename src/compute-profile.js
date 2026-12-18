export function getComputeThreads(mode, reportedCores = 1, supportsMultithreading = true) {
  if (!supportsMultithreading) return 1;
  const cores = Number.isFinite(reportedCores)
    ? Math.max(1, Math.floor(reportedCores))
    : 1;
  return mode === 'maximum' ? cores : Math.max(1, Math.floor(cores / 2));
}

export function getSpeedEstimateKey(file, mode, threads, accelerator) {
  return `local-studio-speed-v1:${encodeURIComponent(file.name)}:${file.size}:${mode}:${threads}:${accelerator}`;
}
