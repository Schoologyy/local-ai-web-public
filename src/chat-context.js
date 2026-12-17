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
