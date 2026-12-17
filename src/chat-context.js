export async function trimConversationToTokenBudget(conversation, engine, maxPromptTokens = 1024) {
  if (!conversation.length) return [];

  const selected = [];
  let tokenCount = 0;

  for (let index = conversation.length - 1; index >= 0; index -= 1) {
    const message = conversation[index];
    const tokens = await engine.tokenize(message.content);
    if (tokenCount + tokens.length > maxPromptTokens) {
      if (selected.length === 0) {
        throw new Error('The latest message is too long for the model context. Shorten it and try again.');
      }
      break;
    }

    selected.unshift(message);
    tokenCount += tokens.length;
  }

  return selected;
}

export function splitThinkingText(text) {
  const openingTag = /<(?:think|thinking|analysis)>/i;
  const closingTag = /<\/(?:think|thinking|analysis)>/i;
  let thinking = '';
  let answer = '';
  let remaining = text;

  function stripIncompleteTag(value) {
    const tagStart = value.lastIndexOf('<');
    if (tagStart < 0) return value;
    const suffix = value.slice(tagStart);
    if (suffix.includes('>')) return value;
    const possibleTags = [
      '<think>', '</think>', '<thinking>', '</thinking>',
      '<analysis>', '</analysis>',
    ];
    return possibleTags.some((tag) => tag.startsWith(suffix.toLowerCase()))
      ? value.slice(0, tagStart)
      : value;
  }

  while (remaining) {
    const openingMatch = remaining.match(openingTag);
    if (!openingMatch) {
      answer += stripIncompleteTag(remaining);
      break;
    }

    const openingIndex = openingMatch.index ?? 0;
    answer += remaining.slice(0, openingIndex);
    remaining = remaining.slice(openingIndex + openingMatch[0].length);

    const closingMatch = remaining.match(closingTag);
    if (!closingMatch) {
      thinking += stripIncompleteTag(remaining);
      remaining = '';
      break;
    }

    const closingIndex = closingMatch.index ?? 0;
    thinking += remaining.slice(0, closingIndex);
    remaining = remaining.slice(closingIndex + closingMatch[0].length);
  }

  return { thinking: thinking.trim(), answer: answer.trimStart() };
}
