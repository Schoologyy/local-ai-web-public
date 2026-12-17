export const MODEL_CATALOG = [
  {
    name: 'Qwen3 0.6B', family: 'qwen', size: 'small', task: 'general',
    approximateSize: '~0.5 GB · Q4', description: 'A tiny, quick starter for simple questions and everyday chat.',
    tags: ['Lightweight', 'General chat'], search: 'qwen qwen3 0.6b lightweight everyday chat instruction multilingual',
    url: 'https://huggingface.co/bartowski/Qwen3-0.6B-GGUF/tree/main',
  },
  {
    name: 'Qwen3 1.7B', family: 'qwen', size: 'medium', task: 'general',
    approximateSize: '~1.2 GB · Q4', description: 'A compact general-purpose model with a useful quality-to-size balance.',
    tags: ['Everyday chat', 'Multilingual'], search: 'qwen qwen3 1.7b everyday chat instruction multilingual',
    url: 'https://huggingface.co/bartowski/Qwen3-1.7B-GGUF/tree/main',
  },
  {
    name: 'Qwen3 4B Thinking', family: 'qwen', size: 'large', task: 'reasoning',
    approximateSize: '~2.5 GB · Q4', description: 'A reasoning-focused option for harder, multi-step questions.',
    tags: ['Reasoning', 'More capable'], search: 'qwen qwen3 4b thinking 2507 reasoning hard questions',
    url: 'https://huggingface.co/bartowski/Qwen3-4B-Thinking-2507-GGUF/tree/main',
  },
  {
    name: 'Qwen3 4B Instruct', family: 'qwen', size: 'large', task: 'general',
    approximateSize: '~2.5 GB · Q4', description: 'An instruction-tuned 4B model for general questions and everyday tasks.',
    tags: ['General chat', 'Instructions'], search: 'qwen qwen3 4b instruct 2507 instruction following everyday chat',
    url: 'https://huggingface.co/bartowski/Qwen3-4B-Instruct-2507-GGUF/tree/main',
  },
  {
    name: 'Qwen3 8B', family: 'qwen', size: 'large', task: 'reasoning',
    approximateSize: '~5.0 GB · Q4', description: 'A larger general and reasoning model; allow extra memory for browser and context.',
    tags: ['Reasoning', 'Higher memory'], search: 'qwen qwen3 8b reasoning advanced chat',
    url: 'https://huggingface.co/bartowski/Qwen3-8B-GGUF/tree/main',
  },
  {
    name: 'DeepSeek R1 Distill 1.5B', family: 'deepseek', size: 'medium', task: 'reasoning',
    approximateSize: '~1.1 GB · Q4', description: 'A compact reasoning model distilled from DeepSeek R1.',
    tags: ['Reasoning', 'Compact'], search: 'deepseek r1 distill qwen 1.5b reasoning math',
    url: 'https://huggingface.co/bartowski/DeepSeek-R1-Distill-Qwen-1.5B-GGUF/tree/main',
  },
  {
    name: 'Llama 3.2 1B Instruct', family: 'llama', size: 'small', task: 'general',
    approximateSize: '~0.8 GB · Q4', description: 'A small instruction-following assistant for quick, everyday tasks.',
    tags: ['Lightweight', 'General chat'], search: 'meta llama 3.2 1b instruct lightweight everyday assistant chat',
    url: 'https://huggingface.co/bartowski/Llama-3.2-1B-Instruct-GGUF/tree/main',
  },
  {
    name: 'Llama 3.1 8B Instruct', family: 'llama', size: 'large', task: 'general',
    approximateSize: '~4.9 GB · Q4', description: 'A versatile instruction-following assistant; needs plenty of available RAM.',
    tags: ['General chat', 'Higher memory'], search: 'meta llama 3.1 8b instruct assistant chat',
    url: 'https://huggingface.co/bartowski/Meta-Llama-3.1-8B-Instruct-GGUF/tree/main',
  },
  {
    name: 'Gemma 3 1B IT', family: 'gemma', size: 'small', task: 'general',
    approximateSize: '~0.8 GB · Q4', description: 'A lightweight instruction-tuned model for chat and summaries.',
    tags: ['Summaries', 'General chat'], search: 'google gemma 3 1b it instruction tuned chat lightweight',
    url: 'https://huggingface.co/bartowski/gemma-3-1b-it-GGUF/tree/main',
  },
  {
    name: 'Gemma 3 4B IT', family: 'gemma', size: 'large', task: 'general',
    approximateSize: '~2.5 GB · Q4', description: 'A mid-sized instruction-tuned model for chat and everyday assistance.',
    tags: ['General chat', '4B parameters'], search: 'google gemma 3 4b it instruction tuned chat',
    url: 'https://huggingface.co/bartowski/gemma-3-4b-it-GGUF/tree/main',
  },
  {
    name: 'Mistral 7B Instruct', family: 'mistral', size: 'large', task: 'coding',
    approximateSize: '~4.4 GB · Q4', description: 'A capable instruction model for general help and code-related questions.',
    tags: ['Coding', 'Higher memory'], search: 'mistral 7b instruct v0.3 coding assistant general',
    url: 'https://huggingface.co/bartowski/Mistral-7B-Instruct-v0.3-GGUF/tree/main',
  },
  {
    name: 'Phi-4 Mini Instruct', family: 'phi', size: 'large', task: 'coding',
    approximateSize: '~2.5 GB · Q4', description: 'A compact model suited to coding help and structured instructions.',
    tags: ['Coding', 'Instructions'], search: 'microsoft phi 4 mini instruct coding reasoning',
    url: 'https://huggingface.co/bartowski/Phi-4-mini-instruct-GGUF/tree/main',
  },
];

export function matchesModelCatalogEntry(model, filters) {
  const query = filters.query?.trim().toLowerCase() ?? '';
  return (!query || `${model.search} ${model.name}`.toLowerCase().includes(query))
    && (filters.family === 'all' || model.family === filters.family)
    && (filters.size === 'all' || model.size === filters.size)
    && (filters.task === 'all' || model.task === filters.task);
}
