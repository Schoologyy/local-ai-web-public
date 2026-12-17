import { describe, expect, it } from 'vitest';
import { createThinkingStreamParser, splitThinkingText, trimConversationToTokenBudget } from '../src/chat-context.js';

describe('createThinkingStreamParser', () => {
  it('handles tags split across streamed chunks', () => {
    const parser = createThinkingStreamParser();
    let result = parser.push('<thi');
    result = parser.push('nk>Plan');
    result = parser.push(' this.</th');
    result = parser.push('ink>Answer');

    expect(result).toEqual({
      thinking: 'Plan this.',
      answer: 'Answer',
    });
  });
});

describe('splitThinkingText', () => {
  it('separates thinking tags from the final answer', () => {
    expect(splitThinkingText('<think>Check the facts.</think>The answer is 42.')).toEqual({
      thinking: 'Check the facts.',
      answer: 'The answer is 42.',
    });
  });

  it('keeps an unfinished thinking block visible', () => {
    expect(splitThinkingText('<thinking>Still reasoning')).toEqual({
      thinking: 'Still reasoning',
      answer: '',
    });
  });
});

describe('trimConversationToTokenBudget', () => {
  it('keeps the newest messages within the prompt budget', async () => {
    const engine = {
      tokenize: async (text) => text.split(' '),
    };
    const conversation = [
      { role: 'user', content: 'old prompt' },
      { role: 'assistant', content: 'old answer' },
      { role: 'user', content: 'new prompt' },
      { role: 'assistant', content: 'new answer' },
    ];

    await expect(trimConversationToTokenBudget(conversation, engine, 4)).resolves.toEqual([
      { role: 'user', content: 'new prompt' },
      { role: 'assistant', content: 'new answer' },
    ]);
  });

  it('returns an empty list for empty conversations', async () => {
    const engine = { tokenize: async () => [] };
    await expect(trimConversationToTokenBudget([], engine)).resolves.toEqual([]);
  });

  it('rejects an oversized latest message', async () => {
    const engine = { tokenize: async (text) => text.split(' ') };
    await expect(trimConversationToTokenBudget([
      { role: 'user', content: 'one two three four five' },
    ], engine, 3)).rejects.toThrow('too long');
  });
});
