export async function trimConversationToTokenBudget(conversation, engine, maxPromptTokens = 1024) {
  if (!conversation.length) return [];

  const selected = [];
  let tokenCount = 0;

  const newestFirst = [...conversation].reverse();
  const tokenCounts = await Promise.all(
    newestFirst.map(async (message) => ({
      message,
      tokens: await engine.tokenize(message.content),
    })),
  );

  for (const { message, tokens } of tokenCounts) {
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

export function createThinkingStreamParser() {
  let thinking = '';
  let answer = '';
  let buffer = '';
  let insideThinking = false;

  const openingTag = /<(?:think|thinking|analysis)>/i;
  const closingTag = /<\/(?:think|thinking|analysis)>/i;
  const possibleTags = [
    '<think>', '</think>', '<thinking>', '</thinking>',
    '<analysis>', '</analysis>',
  ];

  function holdsPartialTag(value) {
    const tagStart = value.lastIndexOf('<');
    if (tagStart < 0) return '';
    const suffix = value.slice(tagStart).toLowerCase();
    return possibleTags.some((tag) => tag.startsWith(suffix))
      ? value.slice(tagStart)
      : '';
  }

  return {
    push(chunk) {
      buffer += chunk;

      while (buffer) {
        if (insideThinking) {
          const closingMatch = buffer.match(closingTag);
          if (!closingMatch) {
            const partial = holdsPartialTag(buffer);
            const amount = partial ? buffer.length - partial.length : buffer.length;
            thinking += buffer.slice(0, amount);
            buffer = partial;
            break;
          }
          const closingIndex = closingMatch.index ?? 0;
          thinking += buffer.slice(0, closingIndex);
          buffer = buffer.slice(closingIndex + closingMatch[0].length);
          insideThinking = false;
        } else {
          const openingMatch = buffer.match(openingTag);
          if (!openingMatch) {
            const partial = holdsPartialTag(buffer);
            const amount = partial ? buffer.length - partial.length : buffer.length;
            answer += buffer.slice(0, amount);
            buffer = partial;
            break;
          }
          const openingIndex = openingMatch.index ?? 0;
          answer += buffer.slice(0, openingIndex);
          buffer = buffer.slice(openingIndex + openingMatch[0].length);
          insideThinking = true;
        }
      }

      return { thinking: thinking.trim(), answer };
    },
  };
}
