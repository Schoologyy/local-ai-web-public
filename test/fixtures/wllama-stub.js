export class Wllama {
  constructor() {
    this.cacheManager = {};
  }

  isSupportWebGPU() {
    return false;
  }

  async loadModel() {}

  getNumThreads() {
    return 1;
  }

  async tokenize(text) {
    return text.trim() ? text.trim().split(/\s+/) : [];
  }

  async createChatCompletion({ messages, abortSignal }) {
    const prompt = [...messages].reverse().find((message) => message.role === 'user')?.content ?? '';
    const response = prompt.includes('longer response')
      ? `Mock reply: ${prompt} ${'additional text '.repeat(80)}`
      : `Mock reply: ${prompt}`;
    return (async function* stream() {
      for (const content of response.match(/.{1,8}/g) ?? []) {
        if (abortSignal.aborted) return;
        await new Promise((resolve) => setTimeout(resolve, 25));
        yield { choices: [{ delta: { content } }] };
      }
    }());
  }

  async exit() {}
}
