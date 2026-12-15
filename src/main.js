import { Wllama } from '@wllama/wllama';
import wasmUrl from '@wllama/wllama/esm/wasm/wllama.wasm?url';
import './style.css';

const elements = {
  fileInput: document.querySelector('#model-file'),
  dropZone: document.querySelector('#drop-zone'),
  selectedModel: document.querySelector('#selected-model'),
  modelName: document.querySelector('#model-name'),
  modelSize: document.querySelector('#model-size'),
  removeModel: document.querySelector('#remove-model'),
  loadButton: document.querySelector('#load-button'),
  loadProgress: document.querySelector('#load-progress'),
  loadStatus: document.querySelector('#load-status'),
  loadPercent: document.querySelector('#load-percent'),
  runtimeDot: document.querySelector('#runtime-dot'),
  runtimeLabel: document.querySelector('#runtime-label'),
  runtimeDetail: document.querySelector('#runtime-detail'),
  chatFeed: document.querySelector('#chat-feed'),
  emptyState: document.querySelector('#empty-state'),
  chatForm: document.querySelector('#chat-form'),
  chatInput: document.querySelector('#chat-input'),
  sendButton: document.querySelector('#send-button'),
  clearChat: document.querySelector('#clear-chat'),
};

const engine = new Wllama({ default: wasmUrl }, { suppressNativeLog: true });
let selectedFile = null;
let modelLoaded = false;
let isGenerating = false;
let conversation = [];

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

function setRuntimeStatus() {
  if (typeof WebAssembly === 'undefined') {
    elements.runtimeDot.classList.add('offline');
    elements.runtimeLabel.textContent = 'Browser not supported';
    elements.runtimeDetail.textContent = 'Use a recent browser with WebAssembly enabled.';
    return;
  }

  const webGpuAvailable = engine.isSupportWebGPU();
  elements.runtimeDot.classList.toggle('accelerated', webGpuAvailable);
  elements.runtimeLabel.textContent = webGpuAvailable
    ? 'WebGPU acceleration available'
    : 'Browser inference available';
  elements.runtimeDetail.textContent = webGpuAvailable
    ? 'Your model will run locally with WebGPU acceleration.'
    : 'This browser will use your CPU. A recent Chrome or Edge is recommended.';
}

function selectModel(file) {
  if (!file) return;
  if (!file.name.toLowerCase().endsWith('.gguf')) {
    showError('Choose a .gguf model file. Executables and batch files are not supported.');
    return;
  }

  selectedFile = file;
  elements.modelName.textContent = file.name;
  elements.modelSize.textContent = formatBytes(file.size);
  elements.selectedModel.hidden = false;
  elements.dropZone.hidden = true;
  elements.loadButton.disabled = false;
  clearError();
}

function resetModelSelection() {
  if (modelLoaded) return;
  selectedFile = null;
  elements.fileInput.value = '';
  elements.selectedModel.hidden = true;
  elements.dropZone.hidden = false;
  elements.loadButton.disabled = true;
  clearError();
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

function addMessage(role, text) {
  const message = document.createElement('article');
  message.className = `message message-${role}`;
  const author = document.createElement('span');
  author.className = 'message-author';
  author.textContent = role === 'user' ? 'YOU' : 'LOCAL MODEL';
  const content = document.createElement('p');
  content.className = 'message-content';
  content.textContent = text;
  message.append(author, content);
  elements.chatFeed.append(message);
  elements.emptyState.hidden = true;
  message.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  return content;
}

async function loadModel() {
  if (!selectedFile || modelLoaded) return;
  clearError();
  elements.loadButton.disabled = true;
  elements.loadButton.classList.add('loading');
  elements.loadProgress.hidden = false;
  elements.loadStatus.textContent = `Loading ${selectedFile.name}…`;
  elements.loadPercent.textContent = 'ON DEVICE';

  try {
    await engine.loadModel([selectedFile], {
      n_ctx: 2048,
      n_threads: 1,
    });
    modelLoaded = true;
    elements.loadProgress.hidden = true;
    elements.loadButton.textContent = 'Model ready';
    elements.loadButton.classList.add('ready');
    elements.chatInput.placeholder = 'Ask your model anything…';
    elements.chatInput.disabled = false;
    elements.clearChat.disabled = true;
    elements.runtimeDot.classList.add('accelerated');
    elements.runtimeLabel.textContent = 'Model ready on this device';
    elements.runtimeDetail.textContent = 'Your model is loaded locally. Your chat stays in this tab.';
    elements.chatInput.focus();
  } catch (error) {
    console.error('Could not load the selected GGUF model.', error);
    elements.loadProgress.hidden = true;
    elements.loadButton.classList.remove('loading');
    elements.loadButton.disabled = false;
    setError(error instanceof Error ? error.message : 'The model could not be loaded.');
  } finally {
    elements.loadButton.classList.remove('loading');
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
  elements.clearChat.disabled = true;

  conversation.push({ role: 'user', content: prompt });
  const userElement = addMessage('user', prompt);
  const responseElement = addMessage('assistant', '');
  const assistantMessage = { role: 'assistant', content: '' };
  conversation.push(assistantMessage);

  try {
    const stream = await engine.createChatCompletion({
      messages: conversation,
      stream: true,
      max_tokens: 512,
      temperature: 0.7,
    });
    for await (const chunk of stream) {
      const token = chunk.choices?.[0]?.delta?.content;
      if (typeof token === 'string') {
        assistantMessage.content += token;
        responseElement.textContent = assistantMessage.content;
        responseElement.parentElement.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  } catch (error) {
    console.error('Local generation failed.', error);
    conversation.splice(-2);
    userElement.remove();
    responseElement.parentElement.remove();
    setError(error instanceof Error ? error.message : 'Generation failed. Try a shorter prompt.');
  } finally {
    isGenerating = false;
    elements.chatInput.disabled = false;
    elements.chatInput.focus();
    elements.clearChat.disabled = conversation.length === 0;
    elements.sendButton.disabled = !elements.chatInput.value.trim();
  }
}

elements.dropZone.addEventListener('click', () => elements.fileInput.click());
elements.fileInput.addEventListener('change', (event) => selectModel(event.target.files?.[0]));
elements.removeModel.addEventListener('click', resetModelSelection);
elements.loadButton.addEventListener('click', loadModel);
elements.chatForm.addEventListener('submit', sendMessage);

elements.chatInput.addEventListener('input', () => {
  elements.chatInput.style.height = 'auto';
  elements.chatInput.style.height = `${Math.min(elements.chatInput.scrollHeight, 160)}px`;
  elements.sendButton.disabled = !modelLoaded || isGenerating || !elements.chatInput.value.trim();
});

elements.chatInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    elements.chatForm.requestSubmit();
  }
});

elements.clearChat.addEventListener('click', () => {
  if (isGenerating) return;
  conversation = [];
  elements.chatFeed.querySelectorAll('.message').forEach((message) => message.remove());
  elements.emptyState.hidden = false;
  elements.clearChat.disabled = true;
  clearError();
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
