import { Wllama } from '@wllama/wllama';
import wasmUrl from '@wllama/wllama/esm/wasm/wllama.wasm?url';
import { createThinkingStreamParser, trimConversationToTokenBudget } from './chat-context.js';
import {
  MAX_CHAT_BACKUP_BYTES,
  parseChatBackup,
  serializeChatBackup,
} from './chat-backup.js';
import { getComputeThreads, getSpeedEstimateKey } from './compute-profile.js';
import { MODEL_CONTEXT_TOKENS } from './runtime-config.js';
import {
  canUseDiskBackedModel,
  isLargerThanReportedRam,
  stageModelInOPFS,
} from './disk-backed-model.js';
import './open-blank-page.js';
import './style.css';

const elements = {
  fileInput: document.querySelector('#model-file'),
  browseFiles: document.querySelector('#browse-files'),
  reopenRecentModel: document.querySelector('#reopen-recent-model'),
  dropZone: document.querySelector('#drop-zone'),
  selectedModel: document.querySelector('#selected-model'),
  modelName: document.querySelector('#model-name'),
  modelSize: document.querySelector('#model-size'),
  removeModel: document.querySelector('#remove-model'),
  rememberModelOption: document.querySelector('#remember-model-option'),
  rememberModel: document.querySelector('#remember-model'),
  memoryCheck: document.querySelector('#memory-check'),
  loadButton: document.querySelector('#load-button'),
  loadProgress: document.querySelector('#load-progress'),
  loadStatus: document.querySelector('#load-status'),
  loadEta: document.querySelector('#load-eta'),
  progressBar: document.querySelector('#progress-bar'),
  runtimeDot: document.querySelector('#runtime-dot'),
  runtimeLabel: document.querySelector('#runtime-label'),
  runtimeDetail: document.querySelector('#runtime-detail'),
  startupOptions: document.querySelector('#startup-options'),
  computeOptions: document.querySelector('#compute-options'),
  computeNote: document.querySelector('#compute-note'),
  tokensPerSecond: document.querySelector('#tokens-per-second'),
  speedStatus: document.querySelector('#speed-status'),
  contextStatus: document.querySelector('#context-status'),
  chatFeed: document.querySelector('#chat-feed'),
  emptyState: document.querySelector('#empty-state'),
  chatForm: document.querySelector('#chat-form'),
  chatInput: document.querySelector('#chat-input'),
  sendButton: document.querySelector('#send-button'),
  stopButton: document.querySelector('#stop-button'),
  exportChat: document.querySelector('#export-chat'),
  backupChats: document.querySelector('#backup-chats'),
  importChatsButton: document.querySelector('#import-chats-button'),
  importChats: document.querySelector('#import-chats'),
  clearChat: document.querySelector('#clear-chat'),
  chatHistory: document.querySelector('#chat-history'),
  chatHistoryStatus: document.querySelector('#chat-history-status'),
  savedChatManager: document.querySelector('#saved-chat-manager'),
  savedChatList: document.querySelector('#saved-chat-list'),
  newChat: document.querySelector('#new-chat'),
  deleteSavedChat: document.querySelector('#delete-saved-chat'),
  promptSuggestion: document.querySelector('.prompt-suggestion'),
};

const engine = new Wllama({ default: wasmUrl }, { suppressNativeLog: true });
const MODEL_DATABASE = 'local-studio';
const MODEL_STORE = 'settings';
const CHAT_STORE = 'chats';
let selectedFile = null;
let selectedFileHandle = null;
let rememberedFileHandle = null;
let modelLoaded = false;
let diskBackedModelCleanup = null;
let isGenerating = false;
let isLoading = false;
let activeAbortController = null;
let conversation = [];
let activeChatId = null;
let activeChatSaved = false;
let isolationWorkerFailed = false;
let isolationReloadRequested = false;
let webGpuSupported;

function isWebGpuSupported() {
  if (webGpuSupported !== undefined) return webGpuSupported;
  try {
    webGpuSupported = Boolean(engine.isSupportWebGPU());
  } catch (error) {
    console.warn('Could not determine WebGPU support.', error);
    webGpuSupported = false;
  }
  return webGpuSupported;
}

function getCurrentSpeedEstimateKey() {
  if (!selectedFile) return null;
  const computeMode = document.querySelector('input[name="compute-mode"]:checked').value;
  const supportsMultithreading = window.crossOriginIsolated
    && typeof SharedArrayBuffer !== 'undefined';
  const threads = getComputeThreads(
    computeMode,
    navigator.hardwareConcurrency || 1,
    supportsMultithreading,
  );
  return getSpeedEstimateKey(
    selectedFile,
    computeMode,
    threads,
    isWebGpuSupported() ? 'webgpu' : 'wasm',
  );
}

function updateSpeedEstimate() {
  const key = getCurrentSpeedEstimateKey();
  if (!key) {
    elements.tokensPerSecond.textContent = '—';
    elements.speedStatus.textContent = 'Choose a model to estimate speed';
    return;
  }
  try {
    const savedSpeed = Number(window.localStorage.getItem(key));
    if (Number.isFinite(savedSpeed) && savedSpeed > 0) {
      elements.tokensPerSecond.textContent = `~${savedSpeed.toFixed(1)}`;
      elements.speedStatus.textContent = 'Estimated from previous replies';
    } else {
      elements.tokensPerSecond.textContent = '—';
      elements.speedStatus.textContent = 'Estimate appears after first reply';
    }
  } catch (error) {
    console.warn('Could not read the saved speed estimate.', error);
    elements.tokensPerSecond.textContent = '—';
    elements.speedStatus.textContent = 'Estimate appears after first reply';
  }
}

function recordSpeedEstimate(tokensPerSecond) {
  const key = getCurrentSpeedEstimateKey();
  if (!key || !Number.isFinite(tokensPerSecond) || tokensPerSecond <= 0) return;
  try {
    const previousSpeed = Number(window.localStorage.getItem(key));
    const savedSpeed = Number.isFinite(previousSpeed) && previousSpeed > 0
      ? previousSpeed * 0.65 + tokensPerSecond * 0.35
      : tokensPerSecond;
    window.localStorage.setItem(key, savedSpeed.toFixed(2));
    updateSpeedEstimate();
  } catch (error) {
    console.warn('Could not save the speed estimate.', error);
  }
}

function updateComputeNote() {
  const reportedCores = navigator.hardwareConcurrency || 1;
  const mode = document.querySelector('input[name="compute-mode"]:checked').value;
  const supportsMultithreading = window.crossOriginIsolated
    && typeof SharedArrayBuffer !== 'undefined';
  const threads = getComputeThreads(mode, reportedCores, supportsMultithreading);
  elements.computeNote.textContent = !supportsMultithreading
    ? isolationWorkerFailed
      ? 'Threaded WebAssembly could not be enabled here; inference will use one CPU thread.'
      : 'Preparing threaded WebAssembly support; this page may reload once. Until then, inference uses one CPU thread.'
    : reportedCores <= 1
      ? 'This browser reports one logical CPU core, so both modes use one thread.'
      : mode === 'maximum'
        ? `Requests all ${threads} reported CPU threads. WebGPU may offload model work, so speed differences can be modest.`
        : `Requests ${threads} of ${reportedCores} reported CPU threads to leave headroom. WebGPU may make the speed difference modest.`;
}

function reloadForThreadedWasm() {
  if (window.crossOriginIsolated || isolationReloadRequested) return;
  isolationReloadRequested = true;
  if (hasUnsavedPageState()) {
    elements.computeNote.textContent = 'Threaded WebAssembly is ready after a page reload. Finish or save your current work, then reload to enable it.';
    return;
  }
  try {
    if (window.sessionStorage.getItem('local-studio-coi-reload-v1')) return;
    window.sessionStorage.setItem('local-studio-coi-reload-v1', '1');
  } catch (error) {
    isolationWorkerFailed = true;
    console.warn('Could not prepare a reload for threaded WebAssembly.', error);
    updateComputeNote();
    return;
  }
  window.location.reload();
}

async function enableThreadedWasmWhenAvailable() {
  if (window.crossOriginIsolated) {
    try {
      window.sessionStorage.removeItem('local-studio-coi-reload-v1');
    } catch (error) {
      console.warn('Could not clear the threaded WebAssembly reload marker.', error);
    }
    return;
  }
  if (!window.isSecureContext || !('serviceWorker' in navigator)) {
    isolationWorkerFailed = true;
    updateComputeNote();
    return;
  }

  navigator.serviceWorker.addEventListener('controllerchange', reloadForThreadedWasm, { once: true });
  try {
    const workerUrl = new URL('./coi-serviceworker.js', document.baseURI);
    const scope = new URL('./', document.baseURI).pathname;
    const registration = await navigator.serviceWorker.register(workerUrl, { scope });
    if (navigator.serviceWorker.controller) {
      reloadForThreadedWasm();
    } else if (registration && (registration.installing || registration.waiting || registration.active)) {
      updateComputeNote();
    } else {
      isolationWorkerFailed = true;
      updateComputeNote();
    }
  } catch (error) {
    isolationWorkerFailed = true;
    console.warn('Could not enable threaded WebAssembly.', error);
    updateComputeNote();
  }
}

function hasUnsavedPageState() {
  return isLoading
    || isGenerating
    || modelLoaded
    || Boolean(selectedFile)
    || (conversation.length > 0 && !activeChatSaved)
    || Boolean(elements.chatInput.value.trim());
}

window.addEventListener('beforeunload', (event) => {
  if (!hasUnsavedPageState()) return;
  event.preventDefault();
  event.returnValue = '';
});

window.addEventListener('pagehide', () => {
  if (diskBackedModelCleanup) {
    diskBackedModelCleanup().catch((error) => {
      console.error('Could not remove the temporary disk-backed model copy when closing the page.', error);
    });
  }
});

function formatBytes(bytes) {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

function formatRemainingTime(seconds) {
  if (seconds < 60) return `${seconds}s left`;
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = String(seconds % 60).padStart(2, '0');
  return `${minutes}m ${remainingSeconds}s left`;
}

function estimateLoadDuration(file, warmup) {
  const accelerator = isWebGpuSupported() ? 'gpu' : 'cpu';
  const storageKey = `local-studio-load-rate-v1:${accelerator}:${warmup ? 'warm' : 'fast'}`;
  let secondsPerGiB = accelerator === 'gpu' ? 16 : 32;
  try {
    const savedRate = Number(window.localStorage.getItem(storageKey));
    if (Number.isFinite(savedRate) && savedRate > 0) secondsPerGiB = savedRate;
  } catch (error) {
    console.warn('Could not read the saved model load estimate.', error);
  }
  const warmupSeconds = warmup ? 15 : 0;
  const sizeGiB = file.size / (1024 ** 3);
  return Math.max(20, Math.ceil(secondsPerGiB * sizeGiB + warmupSeconds + 8));
}

function recordLoadDuration(file, warmup, durationSeconds) {
  const accelerator = isWebGpuSupported() ? 'gpu' : 'cpu';
  const storageKey = `local-studio-load-rate-v1:${accelerator}:${warmup ? 'warm' : 'fast'}`;
  const sizeGiB = Math.max(file.size / (1024 ** 3), 0.25);
  const observedRate = Math.max(1, durationSeconds - (warmup ? 15 : 0)) / sizeGiB;
  try {
    const previousRate = Number(window.localStorage.getItem(storageKey));
    const savedRate = Number.isFinite(previousRate) && previousRate > 0
      ? previousRate * 0.65 + observedRate * 0.35
      : observedRate;
    window.localStorage.setItem(storageKey, savedRate.toFixed(2));
  } catch (error) {
    console.warn('Could not save the model load estimate.', error);
  }
}

function openModelDatabase() {
  if (!window.indexedDB) {
    return Promise.reject(new Error('This browser does not support local browser storage.'));
  }
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(MODEL_DATABASE, 2);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(MODEL_STORE)) {
        request.result.createObjectStore(MODEL_STORE);
      }
      if (!request.result.objectStoreNames.contains(CHAT_STORE)) {
        request.result.createObjectStore(CHAT_STORE, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open local model storage.'));
    request.onblocked = () => reject(new Error('Close other Localy tabs to update local storage.'));
  });
}

async function getSavedChats() {
  const database = await openModelDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(CHAT_STORE, 'readonly');
    const request = transaction.objectStore(CHAT_STORE).getAll();
    request.onsuccess = () => resolve(request.result ?? []);
    request.onerror = () => reject(request.error ?? new Error('Could not read saved chats.'));
    transaction.oncomplete = () => database.close();
    transaction.onabort = () => {
      database.close();
      reject(transaction.error ?? new Error('Could not read saved chats.'));
    };
  });
}

async function saveChat(chat) {
  const database = await openModelDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(CHAT_STORE, 'readwrite');
    transaction.objectStore(CHAT_STORE).put(chat);
    transaction.oncomplete = () => {
      database.close();
      resolve();
    };
    transaction.onerror = () => {
      database.close();
      reject(transaction.error ?? new Error('Could not save this chat.'));
    };
    transaction.onabort = () => {
      database.close();
      reject(transaction.error ?? new Error('Could not save this chat.'));
    };
  });
}

async function addChats(chats) {
  const database = await openModelDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(CHAT_STORE, 'readwrite');
    const store = transaction.objectStore(CHAT_STORE);
    for (const chat of chats) store.add(chat);
    transaction.oncomplete = () => {
      database.close();
      resolve();
    };
    transaction.onerror = () => {
      database.close();
      reject(transaction.error ?? new Error('Could not import saved chats.'));
    };
    transaction.onabort = () => {
      database.close();
      reject(transaction.error ?? new Error('Could not import saved chats.'));
    };
  });
}

async function deleteChat(chatId) {
  const database = await openModelDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(CHAT_STORE, 'readwrite');
    transaction.objectStore(CHAT_STORE).delete(chatId);
    transaction.oncomplete = () => {
      database.close();
      resolve();
    };
    transaction.onerror = () => {
      database.close();
      reject(transaction.error ?? new Error('Could not delete the saved chat.'));
    };
    transaction.onabort = () => {
      database.close();
      reject(transaction.error ?? new Error('Could not delete the saved chat.'));
    };
  });
}

async function refreshSavedChats() {
  if (!window.indexedDB) {
    elements.chatHistory.disabled = true;
    elements.deleteSavedChat.disabled = true;
    elements.backupChats.disabled = true;
    elements.importChatsButton.disabled = true;
    elements.savedChatManager.hidden = true;
    elements.chatHistoryStatus.textContent = 'Saved chats are unavailable in this browser.';
    return;
  }
  try {
    const chats = await getSavedChats();
    const selectedId = activeChatId;
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = 'Previous chats';
    const options = [placeholder];
    chats.sort((first, second) => second.updatedAt - first.updatedAt);
    const savedChatRows = [];
    for (const chat of chats) {
      const option = document.createElement('option');
      option.value = chat.id;
      option.textContent = `${chat.title} · ${new Date(chat.updatedAt).toLocaleString()}`;
      options.push(option);

      const row = document.createElement('div');
      row.className = 'saved-chat-row';
      const details = document.createElement('div');
      details.className = 'saved-chat-details';
      const title = document.createElement('strong');
      title.textContent = chat.title;
      const updated = document.createElement('span');
      updated.textContent = new Date(chat.updatedAt).toLocaleString();
      details.append(title, updated);

      const openButton = document.createElement('button');
      openButton.className = 'saved-chat-open';
      openButton.type = 'button';
      openButton.textContent = 'Open';
      openButton.disabled = isGenerating;
      openButton.addEventListener('click', () => {
        elements.savedChatManager.open = false;
        void openSavedChat(chat.id);
      });

      const deleteButton = document.createElement('button');
      deleteButton.className = 'saved-chat-delete';
      deleteButton.type = 'button';
      deleteButton.textContent = 'Delete';
      deleteButton.setAttribute('aria-label', `Delete saved chat: ${chat.title}`);
      deleteButton.disabled = isGenerating;
      deleteButton.addEventListener('click', () => {
        void removeSavedChat(chat.id, chat.title);
      });

      row.append(details, openButton, deleteButton);
      savedChatRows.push(row);
    }
    elements.chatHistory.replaceChildren(...options);
    elements.savedChatList.replaceChildren(...savedChatRows);
    elements.savedChatManager.hidden = chats.length === 0;
    elements.chatHistory.value = chats.some((chat) => chat.id === selectedId) ? selectedId : '';
    elements.chatHistory.disabled = chats.length === 0 || isGenerating;
    elements.newChat.disabled = isGenerating;
    elements.deleteSavedChat.disabled = !elements.chatHistory.value || isGenerating;
    elements.backupChats.disabled = chats.length === 0 || isGenerating;
    elements.importChatsButton.disabled = isGenerating;
    elements.chatHistoryStatus.textContent = chats.length
      ? 'Saved only in this browser'
      : 'Your completed chats will be saved here';
  } catch (error) {
    console.error('Could not load saved chats.', error);
    elements.chatHistoryStatus.textContent = 'Could not load saved chats.';
  }
}

async function getRememberedModelHandle() {
  const database = await openModelDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(MODEL_STORE, 'readonly');
    const request = transaction.objectStore(MODEL_STORE).get('recent-model');
    request.onsuccess = () => resolve(request.result ?? null);
    request.onerror = () => reject(request.error ?? new Error('Could not read the saved model reference.'));
    transaction.oncomplete = () => database.close();
    transaction.onabort = () => {
      database.close();
      reject(transaction.error ?? new Error('Could not read the saved model reference.'));
    };
  });
}

async function saveRememberedModelHandle(handle) {
  const database = await openModelDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(MODEL_STORE, 'readwrite');
    transaction.objectStore(MODEL_STORE).put(handle, 'recent-model');
    transaction.oncomplete = () => {
      database.close();
      resolve();
    };
    transaction.onerror = () => {
      database.close();
      reject(transaction.error ?? new Error('Could not save the model reference.'));
    };
    transaction.onabort = () => {
      database.close();
      reject(transaction.error ?? new Error('Could not save the model reference.'));
    };
  });
}

async function deleteRememberedModelHandle() {
  const database = await openModelDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(MODEL_STORE, 'readwrite');
    transaction.objectStore(MODEL_STORE).delete('recent-model');
    transaction.oncomplete = () => {
      database.close();
      resolve();
    };
    transaction.onerror = () => {
      database.close();
      reject(transaction.error ?? new Error('Could not remove the saved model reference.'));
    };
    transaction.onabort = () => {
      database.close();
      reject(transaction.error ?? new Error('Could not remove the saved model reference.'));
    };
  });
}

function updateMemoryCheck(file) {
  const deviceMemoryGb = navigator.deviceMemory;
  const fileSizeGb = file.size / (1024 ** 3);
  const estimatedMemoryGb = fileSizeGb * 1.25 + 1.25;
  elements.memoryCheck.hidden = false;
  elements.memoryCheck.classList.remove('warning');
  if (typeof deviceMemoryGb === 'number' && deviceMemoryGb > 0) {
    const warning = estimatedMemoryGb > deviceMemoryGb * 0.75;
    elements.memoryCheck.classList.toggle('warning', warning);
    elements.memoryCheck.textContent = `Rough estimate: about ${estimatedMemoryGb.toFixed(1)} GB of memory including runtime overhead; this browser reports about ${deviceMemoryGb} GB of device memory. ${warning ? 'This model may not fit.' : 'Actual free memory may be lower.'}${getDiskBackedModelNote(file)}`;
  } else {
    elements.memoryCheck.textContent = `Memory availability is not exposed by this browser. The ${formatBytes(file.size)} model file will need additional memory while running.${getDiskBackedModelNote(file)}`;
  }
}

function getDiskBackedModelNote(file) {
  const deviceMemoryGb = navigator.deviceMemory;
  if (!Number.isFinite(deviceMemoryGb) || deviceMemoryGb <= 0) {
    return ' Disk-backed loading is disabled because this browser does not report device RAM.';
  }
  if (!isLargerThanReportedRam(file.size, deviceMemoryGb)) return '';
  const supportsAsyncFileRead = typeof WebAssembly.Suspending === 'function';
  const supportsOPFS = typeof navigator.storage?.getDirectory === 'function';
  return canUseDiskBackedModel(file.size, {
    deviceMemoryGb,
    supportsAsyncFileRead,
    supportsOPFS,
  })
    ? ' A temporary copy can be read from browser disk storage on demand; this needs about the same amount of extra free storage. The browser still controls RAM use.'
    : ' This file exceeds the browser-reported device RAM, but disk-backed loading is unavailable in this browser; the original file will be loaded normally.';
}

async function refreshRecentModelButton() {
  if (typeof window.showOpenFilePicker !== 'function' || !window.indexedDB) return;
  try {
    const handle = await getRememberedModelHandle();
    rememberedFileHandle = handle;
    elements.reopenRecentModel.hidden = !handle;
    if (handle) elements.reopenRecentModel.textContent = `Open saved model: ${handle.name}`;
  } catch (error) {
    console.error('Could not check for a saved model reference.', error);
    showError(error instanceof Error ? error.message : 'Could not check saved models.');
  }
}

function setRuntimeStatus() {
  if (typeof WebAssembly === 'undefined') {
    elements.runtimeDot.classList.add('offline');
    elements.runtimeLabel.textContent = 'Browser not supported';
    elements.runtimeDetail.textContent = 'Use a recent browser with WebAssembly enabled.';
    elements.fileInput.disabled = true;
    elements.browseFiles.disabled = true;
    return;
  }

  const webGpuAvailable = isWebGpuSupported();
  elements.runtimeDot.classList.toggle('accelerated', webGpuAvailable);
  elements.runtimeLabel.textContent = webGpuAvailable
    ? 'WebGPU acceleration available'
    : 'Browser inference available';
  elements.runtimeDetail.textContent = webGpuAvailable
    ? 'Your model will run locally with WebGPU acceleration.'
    : 'This browser will use WebAssembly on the CPU. Current Safari, Chrome, Edge, and Firefox versions are supported.';
}

function selectModel(file, fileHandle = null, isRemembered = false) {
  if (!file) return;
  if (typeof WebAssembly === 'undefined') {
    showError('This browser does not support WebAssembly. Open the site in a current version of Safari, Chrome, Edge, or Firefox.');
    return;
  }
  if (!file.name.toLowerCase().endsWith('.gguf')) {
    showError('Choose a .gguf model file. Executables and batch files are not supported.');
    return;
  }

  selectedFile = file;
  selectedFileHandle = fileHandle;
  elements.modelName.textContent = file.name;
  elements.modelSize.textContent = formatBytes(file.size);
  elements.selectedModel.hidden = false;
  elements.rememberModelOption.hidden = !fileHandle || !window.indexedDB;
  elements.rememberModel.checked = isRemembered;
  updateMemoryCheck(file);
  elements.dropZone.hidden = true;
  elements.loadButton.disabled = false;
  updateSpeedEstimate();
  clearError();
}

async function resetModelSelection() {
  if (isLoading || isGenerating) return;
  let cleanupError = null;
  if (modelLoaded) {
    try {
      await engine.exit();
    } catch (error) {
      console.error('Could not unload the selected model.', error);
      showError(error instanceof Error ? error.message : 'Could not unload the model.');
      return;
    }
  }
  if (diskBackedModelCleanup) {
    try {
      await diskBackedModelCleanup();
    } catch (error) {
      console.error('Could not remove the temporary disk-backed model copy.', error);
      cleanupError = error;
    }
    diskBackedModelCleanup = null;
  }
  modelLoaded = false;
  selectedFile = null;
  selectedFileHandle = null;
  elements.fileInput.value = '';
  elements.selectedModel.hidden = true;
  elements.rememberModelOption.hidden = true;
  elements.rememberModel.checked = false;
  elements.memoryCheck.hidden = true;
  elements.dropZone.hidden = false;
  elements.loadButton.disabled = true;
  elements.removeModel.disabled = false;
  elements.startupOptions.disabled = false;
  elements.computeOptions.disabled = false;
  elements.loadButton.textContent = 'Load model';
  elements.loadButton.classList.remove('ready', 'loading');
  elements.chatInput.disabled = true;
  elements.chatInput.value = '';
  elements.chatInput.placeholder = 'Load a model to begin…';
  elements.sendButton.disabled = true;
  elements.tokensPerSecond.textContent = '—';
  elements.speedStatus.textContent = 'Waiting for chat';
  elements.contextStatus.textContent = `Context: ${MODEL_CONTEXT_TOKENS.toLocaleString()} tokens`;
  updateSpeedEstimate();
  if (cleanupError) {
    showError('The model was unloaded, but its temporary browser-storage copy could not be removed.');
  }
  elements.promptSuggestion?.setAttribute('disabled', '');
  clearConversation();
  setRuntimeStatus();
  clearError();
}

async function browseForModel() {
  if (typeof window.showOpenFilePicker !== 'function') {
    elements.fileInput.click();
    return;
  }
  try {
    const [handle] = await window.showOpenFilePicker({
      multiple: false,
      types: [{ description: 'GGUF model', accept: { 'application/octet-stream': ['.gguf'] } }],
    });
    if (handle) selectModel(await handle.getFile(), handle);
  } catch (error) {
    if (error?.name === 'AbortError') return;
    console.error('Could not open the selected model file.', error);
    showError(error instanceof Error ? error.message : 'Could not open the selected model file.');
  }
}

async function openSavedModel() {
  const handle = rememberedFileHandle;
  if (!handle) {
    showError('No saved model reference is available. Browse for the file again.');
    return;
  }
  try {
    let permission = await handle.queryPermission({ mode: 'read' });
    if (permission !== 'granted') permission = await handle.requestPermission({ mode: 'read' });
    if (permission !== 'granted') {
      showError('File access was not granted. Browse for the model to continue.');
      return;
    }
    selectModel(await handle.getFile(), handle, true);
  } catch (error) {
    console.error('Could not reopen the saved model.', error);
    showError(error instanceof Error ? error.message : 'Could not reopen the saved model.');
  }
}

function setError(message) {
  let notice = document.querySelector('#error-notice');
  if (!notice) {
    notice = document.createElement('p');
    notice.id = 'error-notice';
    notice.className = 'error-notice';
    elements.loadButton.after(notice);
  }
  notice.textContent = message;
}

function showError(message) {
  setError(message);
}

function clearError() {
  document.querySelector('#error-notice')?.remove();
}

function clearConversation() {
  conversation = [];
  activeChatId = null;
  activeChatSaved = false;
  elements.chatHistory.value = '';
  elements.deleteSavedChat.disabled = true;
  elements.chatFeed.querySelectorAll('.message').forEach((message) => message.remove());
  elements.emptyState.hidden = false;
  elements.clearChat.disabled = true;
  elements.exportChat.disabled = true;
  clearError();
}

async function saveCurrentConversation() {
  const messages = conversation.filter((message) => message.role === 'user' || message.role === 'assistant');
  const firstUserMessage = messages.find((message) => message.role === 'user')?.content;
  if (!firstUserMessage || !messages.some((message) => message.role === 'assistant')) return;

  activeChatId ??= createChatId();
  const title = firstUserMessage.replace(/\s+/g, ' ').trim().slice(0, 48) || 'New chat';
  await saveChat({
    id: activeChatId,
    title,
    updatedAt: Date.now(),
    messages,
  });
  activeChatSaved = true;
}

async function openSavedChat(chatId) {
  if (!chatId || isGenerating) return;
  const previousChatId = activeChatId;
  if (elements.chatInput.value.trim()
    && !window.confirm('Opening another chat will discard the unsent draft. Continue?')) {
    elements.chatHistory.value = previousChatId ?? '';
    return;
  }
  try {
    if (conversation.length && !activeChatSaved) await saveCurrentConversation();
    const chats = await getSavedChats();
    const chat = chats.find((savedChat) => savedChat.id === chatId);
    if (!chat) throw new Error('That saved chat could not be found.');

    clearConversation();
    activeChatId = chat.id;
    activeChatSaved = true;
    conversation = chat.messages;
    for (const message of conversation) addMessage(message.role, message.content);
    elements.clearChat.disabled = conversation.length === 0;
    elements.exportChat.disabled = conversation.length === 0;
    elements.chatInput.disabled = !modelLoaded;
    elements.sendButton.disabled = !modelLoaded;
    elements.chatHistory.value = chat.id;
    elements.deleteSavedChat.disabled = false;
    elements.chatHistoryStatus.textContent = modelLoaded
      ? 'Saved chat opened; continue chatting with the loaded model'
      : 'Saved chat opened; load a model to continue';
  } catch (error) {
    console.error('Could not open the saved chat.', error);
    elements.chatHistory.value = activeChatId ?? '';
    elements.chatHistoryStatus.textContent = error instanceof Error
      ? error.message
      : 'Could not open the saved chat.';
  }
}

async function removeSavedChat(chatId, title = 'this saved chat') {
  if (!chatId || isGenerating) return;
  if (!window.confirm(`Delete “${title}” permanently from this browser?`)) return;
  try {
    await deleteChat(chatId);
    if (chatId === activeChatId) clearConversation();
    await refreshSavedChats();
    elements.chatHistoryStatus.textContent = 'Saved chat deleted';
  } catch (error) {
    console.error('Could not delete the saved chat.', error);
    elements.chatHistoryStatus.textContent = error instanceof Error
      ? error.message
      : 'Could not delete the saved chat.';
  }
}

function addMessage(role, text) {
  const message = document.createElement('article');
  message.className = `message message-${role}`;
  const author = document.createElement('span');
  author.className = 'message-author';
  author.textContent = role === 'user' ? 'YOU' : 'LOCAL MODEL';
  message.append(author);

  if (role === 'assistant') {
    const thinking = document.createElement('details');
    thinking.className = 'thinking-block';
    thinking.hidden = true;
    const summary = document.createElement('summary');
    summary.textContent = 'Thinking';
    const thinkingContent = document.createElement('p');
    thinkingContent.className = 'thinking-content';
    thinking.append(summary, thinkingContent);
    message.append(thinking);

    const questionTokenCount = document.createElement('p');
    questionTokenCount.className = 'question-token-count';
    questionTokenCount.hidden = true;
    const answerTokenCount = document.createElement('p');
    answerTokenCount.className = 'answer-token-count';
    answerTokenCount.hidden = true;
    message.append(questionTokenCount, answerTokenCount);
  }

  const content = document.createElement('p');
  content.className = 'message-content';
  content.textContent = text;
  message.append(content);
  elements.chatFeed.append(message);
  elements.emptyState.hidden = true;
  elements.chatFeed.scrollTop = elements.chatFeed.scrollHeight;
  return content;
}

async function loadModel() {
  if (!selectedFile || modelLoaded) return;
  isLoading = true;
  const warmup = document.querySelector('input[name="startup-mode"]:checked').value === 'fast-reply';
  const computeMode = document.querySelector('input[name="compute-mode"]:checked').value;
  const supportsMultithreading = window.crossOriginIsolated
    && typeof SharedArrayBuffer !== 'undefined';
  const computeThreads = getComputeThreads(
    computeMode,
    navigator.hardwareConcurrency || 1,
    supportsMultithreading,
  );
  const estimatedDuration = estimateLoadDuration(selectedFile, warmup);
  const loadStartedAt = Date.now();
  clearError();
  elements.loadButton.disabled = true;
  elements.loadButton.classList.add('loading');
  elements.startupOptions.disabled = true;
  elements.computeOptions.disabled = true;
  elements.removeModel.disabled = true;
  elements.loadProgress.hidden = false;
  elements.progressBar.style.width = '';
  elements.progressBar.parentElement.classList.remove('staging');
  elements.loadStatus.textContent = warmup
    ? `Loading ${selectedFile.name} and warming up for a faster first reply…`
    : `Loading ${selectedFile.name}…`;
  const updateLoadEta = () => {
    const elapsed = Math.floor((Date.now() - loadStartedAt) / 1000);
    const remaining = Math.max(0, estimatedDuration - elapsed);
    elements.loadEta.textContent = remaining > 0
      ? `~${formatRemainingTime(remaining)}`
      : 'Estimate exceeded';
  };
  updateLoadEta();
  const etaTimer = window.setInterval(updateLoadEta, 1000);
  let stagedModel = null;
  let diskBackedMessage = '';

  try {
    const supportsAsyncFileRead = typeof WebAssembly.Suspending === 'function';
    const supportsOPFS = typeof navigator.storage?.getDirectory === 'function';
    const deviceMemoryGb = navigator.deviceMemory;
    if (canUseDiskBackedModel(selectedFile.size, {
      deviceMemoryGb,
      supportsAsyncFileRead,
      supportsOPFS,
    })) {
      try {
        elements.loadStatus.textContent = 'Preparing a temporary disk-backed model copy…';
        elements.progressBar.parentElement.classList.add('staging');
        stagedModel = await stageModelInOPFS(selectedFile, engine.cacheManager, (copied, total) => {
          elements.progressBar.style.width = `${(copied / total) * 100}%`;
          elements.loadStatus.textContent = `Copying model to browser storage… ${Math.round((copied / total) * 100)}%`;
        });
        elements.progressBar.parentElement.classList.remove('staging');
        elements.progressBar.style.width = '';
        diskBackedMessage = 'The model is being read from temporary browser storage as needed; actual RAM use is still controlled by the browser.';
      } catch (error) {
        console.warn('Disk-backed model preparation failed; using the original file.', error);
        diskBackedMessage = `Disk-backed loading was unavailable (${error instanceof Error ? error.message : 'browser storage error'}); using the original file instead.`;
      }
      elements.loadStatus.textContent = stagedModel
        ? `Loading ${selectedFile.name} from browser storage…`
        : `Loading ${selectedFile.name} from its original file…`;
    } else if (isLargerThanReportedRam(selectedFile.size, deviceMemoryGb)) {
      diskBackedMessage = 'This file exceeds the browser-reported device RAM, but disk-backed loading is unavailable in this browser; the original file is loaded normally.';
    }

    await engine.loadModel([stagedModel?.blob ?? selectedFile], {
      n_ctx: MODEL_CONTEXT_TOKENS,
      n_threads: computeThreads,
      n_parallel: 1,
      cache_type_k: 'q8_0',
      cache_type_v: 'q8_0',
      reasoning: true,
      reasoning_format: 'deepseek',
      reasoning_budget_tokens: -1,
      warmup,
    });
    diskBackedModelCleanup = stagedModel?.dispose ?? null;
    recordLoadDuration(selectedFile, warmup, (Date.now() - loadStartedAt) / 1000);
    modelLoaded = true;
    elements.loadProgress.hidden = true;
    elements.loadButton.textContent = 'Model ready';
    elements.loadButton.classList.add('ready');
    elements.chatInput.placeholder = 'Ask your model anything…';
    elements.chatInput.disabled = false;
    elements.clearChat.disabled = conversation.length === 0;
    elements.exportChat.disabled = conversation.length === 0;
    elements.contextStatus.textContent = `Context: ${MODEL_CONTEXT_TOKENS.toLocaleString()} tokens; ~896 prompt tokens reserved`;
    updateSpeedEstimate();
    const activeThreads = engine.getNumThreads();
    const threadMode = computeMode === 'maximum'
      ? 'Maximum performance'
      : 'Keep device responsive';
    const gpuNote = isWebGpuSupported()
      ? ' WebGPU may run much of the model, so CPU thread changes may have a modest effect on speed.'
      : '';
    elements.computeNote.textContent = `Loaded in ${threadMode} mode using ${activeThreads} CPU thread${activeThreads === 1 ? '' : 's'}.${gpuNote} Unload and reload to switch modes.`;
    elements.promptSuggestion?.removeAttribute('disabled');
    elements.runtimeDot.classList.add('accelerated');
    elements.runtimeLabel.textContent = 'Model ready on this device';
    const startupNote = warmup
      ? 'Model warmed up for a quicker first reply. Q8 cache keeps memory use lower.'
      : 'Fast-loading mode skipped warmup. The first reply may take longer; Q8 cache keeps memory use lower.';
    elements.runtimeDetail.textContent = [diskBackedMessage, startupNote].filter(Boolean).join(' ');
    elements.chatInput.focus();
  } catch (error) {
    console.error('Could not load the selected GGUF model.', error);
    let cleanupFailed = false;
    if (stagedModel) {
      try {
        await stagedModel.dispose();
      } catch (cleanupError) {
        console.error('Could not remove the temporary disk-backed model copy.', cleanupError);
        cleanupFailed = true;
      }
    }
    elements.progressBar.parentElement.classList.remove('staging');
    elements.progressBar.style.width = '';
    elements.loadProgress.hidden = true;
    elements.loadButton.classList.remove('loading');
    elements.loadButton.disabled = false;
    elements.startupOptions.disabled = false;
    elements.computeOptions.disabled = false;
    const loadError = error instanceof Error ? error.message : 'The model could not be loaded.';
    setError(cleanupFailed
      ? `${loadError} The temporary browser-storage copy could not be removed.`
      : loadError);
  } finally {
    isLoading = false;
    window.clearInterval(etaTimer);
    elements.loadButton.classList.remove('loading');
    elements.removeModel.disabled = false;
  }
}

async function sendMessage(event) {
  event.preventDefault();
  const prompt = elements.chatInput.value.trim();
  if (!prompt || !modelLoaded || isGenerating) return;

  isGenerating = true;
  elements.chatInput.value = '';
  elements.chatInput.style.height = 'auto';
  elements.chatInput.disabled = true;
  elements.sendButton.disabled = true;
  elements.stopButton.hidden = false;
  elements.stopButton.disabled = false;
  elements.stopButton.textContent = 'Stop';
  elements.clearChat.disabled = true;
  elements.exportChat.disabled = false;
  elements.chatHistory.disabled = true;
  elements.newChat.disabled = true;
  elements.deleteSavedChat.disabled = true;
  elements.backupChats.disabled = true;
  elements.importChatsButton.disabled = true;
  elements.savedChatList.querySelectorAll('button').forEach((button) => {
    button.disabled = true;
  });
  const abortController = new AbortController();
  activeAbortController = abortController;

  conversation.push({ role: 'user', content: prompt });
  activeChatSaved = false;
  const userElement = addMessage('user', prompt);
  const responseElement = addMessage('assistant', '');
  const responseText = document.createTextNode('');
  responseElement.append(responseText);
  const assistantMessage = { role: 'assistant', content: '' };
  conversation.push(assistantMessage);
  let reasoningStreamText = '';
  let pendingAnswer = '';
  let pendingThinking = 'The model is preparing a response…';
  let hasModelThought = false;
  let renderFrame = 0;
  let generatedChunks = 0;
  let generatedTokenCount = 0;
  let firstTokenAt = 0;
  let speedTimer = 0;
  const thinkingBlock = responseElement.parentElement.querySelector('.thinking-block');
  const thinkingSummary = thinkingBlock?.querySelector('summary');
  const thinkingContent = responseElement.parentElement.querySelector('.thinking-content');
  const questionTokenCount = responseElement.parentElement.querySelector('.question-token-count');
  const answerTokenCount = responseElement.parentElement.querySelector('.answer-token-count');
  const thinkingParser = createThinkingStreamParser();
  if (thinkingBlock) {
    thinkingBlock.hidden = false;
    thinkingBlock.open = true;
  }
  if (thinkingSummary) thinkingSummary.textContent = 'Thinking…';
  if (thinkingContent) thinkingContent.textContent = pendingThinking;

  function renderAssistantOutput(answer, thinking) {
    pendingAnswer = answer;
    if (thinking) {
      pendingThinking = thinking;
      hasModelThought = true;
    }
  }

  function finishThinking() {
    if (!hasModelThought) {
      pendingThinking = abortController.signal.aborted
        ? 'Stopped before the model returned separate thinking text.'
        : 'This model did not return separate thinking text.';
      if (thinkingSummary) {
        thinkingSummary.textContent = abortController.signal.aborted
          ? 'Thinking stopped'
          : 'Thinking unavailable';
      }
    } else if (thinkingSummary) {
      thinkingSummary.textContent = abortController.signal.aborted
        ? 'Thinking stopped'
        : 'Model thinking';
    }
    if (thinkingContent) thinkingContent.textContent = pendingThinking;
  }

  async function updateAnswerTokenCount(partial = false) {
    if (!answerTokenCount || !pendingAnswer) return;
    try {
      const answerTokens = await engine.tokenize(pendingAnswer);
      answerTokenCount.textContent = `Answer${partial ? ' so far' : ''}: ${answerTokens.length.toLocaleString()} tokens`;
    } catch (error) {
      console.warn('Could not count answer tokens.', error);
      answerTokenCount.textContent = 'Answer token count unavailable';
    }
    answerTokenCount.hidden = false;
  }

  function updateSpeed(isFinal = false, measuredTokenCount = generatedTokenCount || generatedChunks) {
    if (!firstTokenAt) return;
    const elapsedSeconds = (performance.now() - firstTokenAt) / 1000;
    if (elapsedSeconds <= 0) return;
    elements.tokensPerSecond.textContent = (measuredTokenCount / elapsedSeconds).toFixed(1);
    elements.speedStatus.textContent = isFinal ? 'Last response · estimate' : 'Generating · estimate';
  }

  function flushResponse() {
    if (pendingAnswer !== responseText.textContent) {
      responseText.textContent = pendingAnswer;
    }
    if (thinkingBlock) {
      thinkingBlock.hidden = false;
      thinkingBlock.open = true;
      if (thinkingContent && thinkingContent.textContent !== pendingThinking) {
        thinkingContent.textContent = pendingThinking;
      }
      if (thinkingSummary) {
        thinkingSummary.textContent = hasModelThought ? 'Model thinking' : 'Thinking…';
      }
    }
    const chatFeed = elements.chatFeed;
    const isNearBottom = chatFeed.scrollHeight - chatFeed.scrollTop - chatFeed.clientHeight < 80;
    if (isNearBottom) chatFeed.scrollTop = chatFeed.scrollHeight;
    renderFrame = 0;
  }

  try {
    try {
      const questionTokens = await engine.tokenize(prompt);
      if (questionTokenCount) {
        questionTokenCount.textContent = `Your question: ${questionTokens.length.toLocaleString()} tokens`;
        questionTokenCount.hidden = false;
      }
    } catch (error) {
      console.warn('Could not count question tokens.', error);
      if (questionTokenCount) {
        questionTokenCount.textContent = 'Question token count unavailable';
        questionTokenCount.hidden = false;
      }
    }

    const boundedMessages = await trimConversationToTokenBudget(conversation, engine, 896);
    const stream = await engine.createChatCompletion({
      messages: boundedMessages,
      stream: true,
      max_tokens: 2048,
      temperature: 0.7,
      abortSignal: abortController.signal,
    });
    for await (const chunk of stream) {
      const token = chunk.choices?.[0]?.delta?.content;
      const delta = chunk.choices?.[0]?.delta;
      if (typeof chunk.timings?.predicted_n === 'number' && chunk.timings.predicted_n > 0) {
        generatedTokenCount = chunk.timings.predicted_n;
      }
      const reasoning = delta?.reasoning_content
        ?? delta?.reasoning
        ?? delta?.analysis;

      if (typeof reasoning === 'string' && reasoning) {
        reasoningStreamText += reasoning;
      }
      if (typeof token === 'string' && token) {
        if (!firstTokenAt) {
          firstTokenAt = performance.now();
          elements.speedStatus.textContent = 'Generating · estimate';
          speedTimer = window.setInterval(updateSpeed, 250);
        }
        generatedChunks += 1;
        const parts = thinkingParser.push(token);
        renderAssistantOutput(parts.answer, reasoningStreamText || parts.thinking);
        if (!renderFrame) {
          renderFrame = requestAnimationFrame(flushResponse);
        }
      }
      if (typeof reasoning === 'string' && reasoning) {
        if (!firstTokenAt) {
          firstTokenAt = performance.now();
          elements.speedStatus.textContent = 'Thinking · estimate';
          speedTimer = window.setInterval(updateSpeed, 250);
        }
        const parts = thinkingParser.push('');
        renderAssistantOutput(parts.answer, reasoningStreamText || parts.thinking);
        if (!renderFrame) {
          renderFrame = requestAnimationFrame(flushResponse);
        }
      }
    }
    if (renderFrame) cancelAnimationFrame(renderFrame);
    flushResponse();
    assistantMessage.content = pendingAnswer;
    finishThinking();
    await updateAnswerTokenCount();
    if (!generatedTokenCount) generatedTokenCount = generatedChunks;
    updateSpeed(true, generatedTokenCount);
    if (firstTokenAt && !abortController.signal.aborted) {
      const elapsedSeconds = (performance.now() - firstTokenAt) / 1000;
      if (elapsedSeconds > 0) recordSpeedEstimate(generatedTokenCount / elapsedSeconds);
    }
    if (abortController.signal.aborted) elements.speedStatus.textContent = 'Response stopped';
  } catch (error) {
    if (renderFrame) cancelAnimationFrame(renderFrame);
    renderFrame = 0;
    if (abortController.signal.aborted) {
      flushResponse();
      finishThinking();
      await updateAnswerTokenCount(true);
      elements.speedStatus.textContent = 'Response stopped';
    } else {
      console.error('Local generation failed.', error);
      conversation.splice(-2);
      userElement.remove();
      responseElement.parentElement.remove();
      setError(error instanceof Error ? error.message : 'Generation failed. Try a shorter prompt.');
    }
  } finally {
    if (speedTimer) window.clearInterval(speedTimer);
    activeAbortController = null;
    let saveError;
    try {
      await saveCurrentConversation();
    } catch (error) {
      activeChatSaved = false;
      saveError = error instanceof Error ? error.message : 'Could not save this chat.';
      console.error('Could not save the chat history.', error);
    }
    isGenerating = false;
    elements.stopButton.hidden = true;
    elements.stopButton.disabled = false;
    elements.stopButton.textContent = 'Stop';
    elements.chatInput.disabled = false;
    elements.chatInput.focus();
    elements.clearChat.disabled = conversation.length === 0;
    elements.exportChat.disabled = conversation.length === 0;
    elements.sendButton.disabled = !elements.chatInput.value.trim();
    await refreshSavedChats();
    if (saveError) elements.chatHistoryStatus.textContent = `Could not save chat: ${saveError}`;
  }
}

function createChatId() {
  return typeof globalThis.crypto?.randomUUID === 'function'
    ? globalThis.crypto.randomUUID()
    : `chat-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function exportConversation() {
  if (!conversation.length) return;
  const markdown = conversation
    .map(({ role, content }) => `## ${role === 'assistant' ? 'Local model' : 'You'}\n\n${content}`)
    .join('\n\n---\n\n');
  const blobUrl = URL.createObjectURL(new Blob([markdown], { type: 'text/markdown;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = `local-studio-chat-${new Date().toISOString().slice(0, 10)}.md`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
}

async function backupSavedChats() {
  if (isGenerating) return;
  try {
    const chats = await getSavedChats();
    if (!chats.length) {
      elements.chatHistoryStatus.textContent = 'There are no saved chats to back up.';
      return;
    }
    const backup = serializeChatBackup(chats);
    const blobUrl = URL.createObjectURL(new Blob([backup], { type: 'application/json;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = `localy-chats-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
    elements.chatHistoryStatus.textContent = `Backed up ${chats.length} saved ${chats.length === 1 ? 'chat' : 'chats'}.`;
  } catch (error) {
    console.error('Could not back up saved chats.', error);
    elements.chatHistoryStatus.textContent = `Could not back up chats: ${error instanceof Error ? error.message : 'storage error'}`;
  }
}

async function importSavedChats(file) {
  if (!file || isGenerating) return;
  try {
    if (file.size > MAX_CHAT_BACKUP_BYTES) {
      throw new Error('The chat backup is too large to import (maximum 25 MB).');
    }
    const chats = parseChatBackup(await file.text());
    if (!chats.length) {
      elements.chatHistoryStatus.textContent = 'This backup contains no chats.';
      return;
    }
    if (!window.confirm(`Import ${chats.length} ${chats.length === 1 ? 'chat' : 'chats'}? Existing chats will not be changed.`)) return;

    const importedIds = new Set((await getSavedChats()).map((chat) => chat.id));
    const importedChats = chats.map((chat) => {
      let id = chat.id;
      if (importedIds.has(id)) {
        id = createChatId();
        while (importedIds.has(id)) id = createChatId();
      }
      importedIds.add(id);
      return {
        ...chat,
        id,
      };
    });
    await addChats(importedChats);
    await refreshSavedChats();
    elements.chatHistoryStatus.textContent = `Imported ${chats.length} ${chats.length === 1 ? 'chat' : 'chats'}. Existing chats were not changed.`;
  } catch (error) {
    console.error('Could not import saved chats.', error);
    elements.chatHistoryStatus.textContent = `Could not import chats: ${error instanceof Error ? error.message : 'invalid backup'}`;
  } finally {
    elements.importChats.value = '';
  }
}

elements.fileInput.addEventListener('change', (event) => {
  selectModel(event.target.files?.[0]);
  elements.fileInput.value = '';
});
elements.browseFiles.addEventListener('click', browseForModel);
elements.reopenRecentModel.addEventListener('click', openSavedModel);
elements.removeModel.addEventListener('click', resetModelSelection);
elements.loadButton.addEventListener('click', loadModel);
elements.stopButton.addEventListener('click', () => {
  if (!activeAbortController) return;
  elements.stopButton.disabled = true;
  elements.stopButton.textContent = 'Stopping…';
  activeAbortController.abort();
});
elements.exportChat.addEventListener('click', exportConversation);
elements.backupChats.addEventListener('click', backupSavedChats);
elements.importChatsButton.addEventListener('click', () => elements.importChats.click());
elements.importChats.addEventListener('change', (event) => {
  void importSavedChats(event.target.files?.[0]);
});
elements.chatForm.addEventListener('submit', sendMessage);
elements.chatHistory.addEventListener('change', (event) => {
  void openSavedChat(event.target.value);
});
elements.newChat.addEventListener('click', () => {
  if (isGenerating) return;
  if (elements.chatInput.value.trim() && !window.confirm('Start a new chat and discard the unsent draft?')) return;
  clearConversation();
  elements.chatInput.value = '';
  elements.chatInput.style.height = 'auto';
  elements.chatInput.disabled = !modelLoaded;
  elements.sendButton.disabled = true;
  elements.chatHistoryStatus.textContent = 'New chat; previous chats remain saved';
});
elements.deleteSavedChat.addEventListener('click', async () => {
  const chatId = elements.chatHistory.value;
  if (!chatId || isGenerating) return;
  const selectedTitle = elements.chatHistory.selectedOptions[0]?.textContent?.split(' · ')[0] ?? 'this saved chat';
  await removeSavedChat(chatId, selectedTitle);
});

elements.rememberModel.addEventListener('change', async () => {
  if (!selectedFileHandle) return;
  try {
    if (elements.rememberModel.checked) {
      await saveRememberedModelHandle(selectedFileHandle);
      rememberedFileHandle = selectedFileHandle;
    } else {
      await deleteRememberedModelHandle();
      rememberedFileHandle = null;
    }
    elements.reopenRecentModel.hidden = !rememberedFileHandle;
    if (rememberedFileHandle) {
      elements.reopenRecentModel.textContent = `Open saved model: ${rememberedFileHandle.name}`;
    }
    clearError();
  } catch (error) {
    elements.rememberModel.checked = !elements.rememberModel.checked;
    console.error('Could not update the saved model reference.', error);
    showError(error instanceof Error ? error.message : 'Could not update the saved model reference.');
  }
});

elements.chatInput.addEventListener('input', () => {
  elements.chatInput.style.height = 'auto';
  elements.chatInput.style.height = `${Math.min(elements.chatInput.scrollHeight, 160)}px`;
  elements.sendButton.disabled = !modelLoaded || isGenerating || !elements.chatInput.value.trim();
});

elements.chatInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
  if (typeof elements.chatForm.requestSubmit === 'function') {
    elements.chatForm.requestSubmit();
  } else {
    elements.sendButton.click();
  }
  }
});

elements.clearChat.addEventListener('click', () => {
  if (isGenerating) return;
  clearConversation();
  elements.chatHistoryStatus.textContent = 'Chat cleared; saved history remains available';
});

elements.promptSuggestion.addEventListener('click', () => {
  if (!modelLoaded || isGenerating) return;
  elements.chatInput.value = 'What can you help me with?';
  elements.chatInput.dispatchEvent(new Event('input'));
  elements.chatInput.focus();
});

for (const eventName of ['dragenter', 'dragover']) {
  elements.dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    elements.dropZone.classList.add('dragging');
  });
}
for (const eventName of ['dragleave', 'drop']) {
  elements.dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    elements.dropZone.classList.remove('dragging');
    if (eventName === 'drop') selectModel(event.dataTransfer?.files?.[0]);
  });
}

setRuntimeStatus();
updateComputeNote();
updateSpeedEstimate();
void refreshSavedChats();
void enableThreadedWasmWhenAvailable();
for (const option of document.querySelectorAll('input[name="compute-mode"]')) {
  option.addEventListener('change', () => {
    updateComputeNote();
    updateSpeedEstimate();
  });
}
void refreshRecentModelButton();
