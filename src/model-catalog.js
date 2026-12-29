import { MODEL_CONTEXT_TOKENS } from './runtime-config.js';

export const MODEL_CATALOG = [
  {
    name: 'Qwen3 0.6B', family: 'qwen', size: 'small', task: 'general',
    approximateSize: '~0.5 GB · Q4', description: 'A tiny, quick starter for simple questions and everyday chat.',
    tags: ['Lightweight', 'General chat'], search: 'qwen qwen3 0.6b lightweight everyday chat instruction multilingual',
  },
  {
    name: 'Qwen3 1.7B', family: 'qwen', size: 'medium', task: 'general',
    approximateSize: '~1.2 GB · Q4', description: 'A compact general-purpose model with a useful quality-to-size balance.',
    tags: ['Everyday chat', 'Multilingual'], search: 'qwen qwen3 1.7b everyday chat instruction multilingual',
  },
  {
    name: 'Qwen2.5 Coder 1.5B Instruct', family: 'qwen', size: 'medium', task: 'coding',
    approximateSize: '~1.0 GB · Q4', description: 'A compact coding assistant for code generation and programming questions.',
    tags: ['Coding', 'Compact'], search: 'qwen qwen2.5 coder 1.5b instruct programming code',
  },
  {
    name: 'Qwen2.5 Coder 7B Instruct', family: 'qwen', size: 'large', task: 'coding',
    approximateSize: '~4.7 GB · Q4', description: 'A more capable coding model for programming help, code completion, and debugging.',
    tags: ['Coding', 'Higher memory'], search: 'qwen qwen2.5 coder 7b instruct programming code',
  },
  {
    name: 'Qwen2.5 3B Instruct', family: 'qwen', size: 'medium', task: 'general',
    approximateSize: '~1.9 GB · Q4', description: 'A small instruction model for general chat, writing, and everyday tasks.',
    tags: ['General chat', '3B parameters'], search: 'qwen qwen2.5 3b instruct chat writing',
  },
  {
    name: 'Qwen3 4B Thinking', family: 'qwen', size: 'large', task: 'reasoning',
    approximateSize: '~2.5 GB · Q4', description: 'A reasoning-focused option for harder, multi-step questions.',
    tags: ['Reasoning', 'More capable'], search: 'qwen qwen3 4b thinking 2507 reasoning hard questions',
  },
  {
    name: 'Qwen3 4B Instruct', family: 'qwen', size: 'large', task: 'general',
    approximateSize: '~2.5 GB · Q4', description: 'An instruction-tuned 4B model for general questions and everyday tasks.',
    tags: ['General chat', 'Instructions'], search: 'qwen qwen3 4b instruct 2507 instruction following everyday chat',
  },
  {
    name: 'Qwen3 8B', family: 'qwen', size: 'large', task: 'reasoning',
    approximateSize: '~5.0 GB · Q4', description: 'A larger general and reasoning model; allow extra memory for browser and context.',
    tags: ['Reasoning', 'Higher memory'], search: 'qwen qwen3 8b reasoning advanced chat',
  },
  {
    name: 'Qwen3 14B Thinking', family: 'qwen', size: 'large', task: 'reasoning',
    approximateSize: '~9.0 GB · Q4', description: 'A stronger local model for multi-step analysis and synthesizing sources you provide. It does not browse the web.',
    tags: ['Deep research', 'High memory'], search: 'qwen qwen3 14b gguf thinking reasoning',
  },
  {
    name: 'Qwen3.5 2B', family: 'qwen', size: 'medium', task: 'general',
    approximateSize: '~1.3 GB · Q4', description: 'A newer compact Qwen model for everyday chat and lighter devices.',
    tags: ['New generation', 'Compact'], search: 'qwen qwen3.5 2b gguf instruct',
  },
  {
    name: 'Qwen3.5 4B', family: 'qwen', size: 'large', task: 'reasoning',
    approximateSize: '~2.7 GB · Q4', description: 'A newer mid-sized Qwen model for more capable chat and multi-step tasks.',
    tags: ['New generation', 'Reasoning'], search: 'qwen qwen3.5 4b gguf instruct reasoning',
  },
  {
    name: 'Qwen3.5 9B', family: 'qwen', size: 'large', task: 'reasoning',
    approximateSize: '~6.0 GB · Q4', description: 'A newer, more capable model; allow plenty of free memory for the browser and context.',
    tags: ['New generation', 'High memory'], search: 'qwen qwen3.5 9b gguf instruct reasoning',
  },
  {
    name: 'Qwen3.8 27B', family: 'qwen', size: 'large', task: 'reasoning',
    approximateSize: '~17 GB · Q4', description: 'A high-capacity recent model for demanding tasks; far beyond typical browser memory budgets.',
    tags: ['New generation', 'Very high memory'], search: 'qwen qwen3.8 27b gguf',
  },
  {
    name: 'Qwen4 35B-A3B', family: 'qwen', size: 'large', task: 'reasoning',
    approximateSize: '~22 GB · Q4', description: 'A recent mixture-of-experts model. Despite using 3B active parameters, the full quantized weights require substantial memory.',
    tags: ['New generation', 'MoE', 'Very high memory'], search: 'qwen qwen4 35b a3b gguf',
  },
  {
    name: 'DeepSeek R1 Distill 1.5B', family: 'deepseek', size: 'medium', task: 'reasoning',
    approximateSize: '~1.1 GB · Q4', description: 'A compact reasoning model distilled from DeepSeek R1.',
    tags: ['Reasoning', 'Compact'], search: 'deepseek r1 distill qwen 1.5b reasoning math',
  },
  {
    name: 'DeepSeek R1 Distill Qwen 7B', family: 'deepseek', size: 'large', task: 'reasoning',
    approximateSize: '~4.7 GB · Q4', description: 'A stronger reasoning model for multi-step questions; allow extra memory for browser and context.',
    tags: ['Reasoning', 'Higher memory'], search: 'deepseek r1 distill qwen 7b reasoning math',
  },
  {
    name: 'DeepSeek R1 Distill Llama 8B', family: 'deepseek', size: 'large', task: 'reasoning',
    approximateSize: '~5.0 GB · Q4', description: 'An 8B reasoning model suited to complex questions, with substantial memory requirements.',
    tags: ['Reasoning', 'Higher memory'], search: 'deepseek r1 distill llama 8b reasoning',
  },
  {
    name: 'DeepSeek R1 Distill Qwen 14B', family: 'deepseek', size: 'large', task: 'reasoning',
    approximateSize: '~8.5 GB · Q4', description: 'A larger reasoning model for challenging multi-step problems; allow substantial memory for the model and context.',
    tags: ['Reasoning', 'High memory'], search: 'deepseek r1 distill qwen 14b reasoning math',
  },
  {
    name: 'Llama 3.2 1B Instruct', family: 'llama', size: 'small', task: 'general',
    approximateSize: '~0.8 GB · Q4', description: 'A small instruction-following assistant for quick, everyday tasks.',
    tags: ['Lightweight', 'General chat'], search: 'meta llama 3.2 1b instruct lightweight everyday assistant chat',
  },
  {
    name: 'Llama 3.2 3B Instruct', family: 'llama', size: 'medium', task: 'general',
    approximateSize: '~2.0 GB · Q4', description: 'A stronger compact assistant for chat and instruction-following tasks.',
    tags: ['General chat', '3B parameters'], search: 'meta llama 3.2 3b instruct assistant chat',
  },
  {
    name: 'Llama 3.1 8B Instruct', family: 'llama', size: 'large', task: 'general',
    approximateSize: '~4.9 GB · Q4', description: 'A versatile instruction-following assistant; needs plenty of available RAM.',
    tags: ['General chat', 'Higher memory'], search: 'meta llama 3.1 8b instruct assistant chat',
  },
  {
    name: 'Gemma 3 1B IT', family: 'gemma', size: 'small', task: 'general',
    approximateSize: '~0.8 GB · Q4', description: 'A lightweight instruction-tuned model for chat and summaries.',
    tags: ['Summaries', 'General chat'], search: 'google gemma 3 1b it instruction tuned chat lightweight',
  },
  {
    name: 'Gemma 3 270M IT', family: 'gemma', size: 'small', task: 'general',
    approximateSize: '~0.3 GB · Q4', description: 'An extra-small model for simple prompts and lightweight text tasks.',
    tags: ['Very lightweight', 'General chat'], search: 'google gemma 3 270m it instruction tuned',
  },
  {
    name: 'Gemma 3 4B IT', family: 'gemma', size: 'large', task: 'general',
    approximateSize: '~2.5 GB · Q4', description: 'A mid-sized instruction-tuned model for chat and everyday assistance.',
    tags: ['General chat', '4B parameters'], search: 'google gemma 3 4b it instruction tuned chat',
  },
  {
    name: 'Gemma 3 12B IT', family: 'gemma', size: 'large', task: 'general',
    approximateSize: '~7.3 GB · Q4', description: 'A larger Gemma model for stronger chat and summarization; needs plenty of free memory.',
    tags: ['General chat', 'High memory'], search: 'google gemma 3 12b it instruction tuned',
  },
  {
    name: 'Gemma 3 27B IT', family: 'gemma', size: 'large', task: 'general',
    approximateSize: '~16 GB · Q4', description: 'A high-capacity Gemma model for demanding tasks; the download and runtime memory are beyond most devices.',
    tags: ['General chat', 'Very high memory'], search: 'google gemma 3 27b it instruction tuned',
  },
  {
    name: 'Mistral 7B Instruct', family: 'mistral', size: 'large', task: 'coding',
    approximateSize: '~4.4 GB · Q4', description: 'A capable instruction model for general help and code-related questions.',
    tags: ['Coding', 'Higher memory'], search: 'mistral 7b instruct v0.3 coding assistant general',
  },
  {
    name: 'Phi-4 Mini Instruct', family: 'phi', size: 'large', task: 'coding',
    parameters: '3.8B',
    approximateSize: '~2.5 GB · Q4', description: 'A compact model suited to coding help and structured instructions.',
    tags: ['Coding', 'Instructions'], search: 'microsoft phi 4 mini instruct coding reasoning',
  },
  {
    name: 'Phi-4 14B Instruct', family: 'phi', size: 'large', task: 'reasoning',
    approximateSize: '~8.5 GB · Q4', description: 'A larger Phi model for structured reasoning and difficult instructions; allow substantial memory.',
    tags: ['Reasoning', 'High memory'], search: 'microsoft phi 4 14b instruct reasoning',
  },
  {
    name: 'SmolLM2 1.7B Instruct', family: 'smollm', size: 'medium', task: 'general',
    approximateSize: '~1.1 GB · Q4', description: 'A small instruction model for quick chat and everyday writing tasks.',
    tags: ['Lightweight', 'General chat'], search: 'huggingface smollm2 1.7b instruct chat',
  },
];

export function getHuggingFaceSearchUrl(modelName) {
  const url = new URL('https://huggingface.co/models');
  url.searchParams.set('search', `${modelName} GGUF`);
  url.searchParams.set('filter', 'gguf');
  url.searchParams.set('sort', 'downloads');
  url.searchParams.set('direction', '-1');
  return url.href;
}

export function getModelResourceEstimate(model) {
  const size = model.approximateSize.match(/~([\d.]+)\s*GB/i);
  const parameters = model.parameters ?? model.name.match(/(\d+(?:\.\d+)?)([BM])(?:\b|(?=-))/i)?.[0];
  if (!size || !parameters) {
    throw new Error(`Missing size or parameter metadata for ${model.name}.`);
  }

  return {
    parameters: parameters.toUpperCase(),
    quantization: 'Q4_K_M',
    contextTokens: MODEL_CONTEXT_TOKENS,
    approximateDownloadGb: Number(size[1]),
    estimatedFreeRamGb: Math.max(2, Math.ceil(Number(size[1]) * 1.5 + 1)),
  };
}

export function matchesModelCatalogEntry(model, filters) {
  const query = filters.query?.trim().toLowerCase() ?? '';
  return (!query || `${model.search} ${model.name}`.toLowerCase().includes(query))
    && (filters.family === 'all' || model.family === filters.family)
    && (filters.size === 'all' || model.size === filters.size)
    && (filters.task === 'all' || model.task === filters.task);
}
