export const CHAT_BACKUP_FORMAT = 'localy-chat-backup';
export const CHAT_BACKUP_VERSION = 1;
export const MAX_CHAT_BACKUP_BYTES = 25 * 1024 * 1024;
const MAX_CHAT_COUNT = 1000;
const MAX_MESSAGES_PER_CHAT = 10000;

export function createChatBackup(chats, exportedAt = new Date().toISOString()) {
  if (!Array.isArray(chats) || chats.length > MAX_CHAT_COUNT) {
    throw new Error('The backup contains an invalid number of chats.');
  }
  return {
    format: CHAT_BACKUP_FORMAT,
    version: CHAT_BACKUP_VERSION,
    exportedAt,
    chats: chats.map(normalizeChat),
  };
}

export function serializeChatBackup(chats) {
  const serialized = JSON.stringify(createChatBackup(chats));
  if (new TextEncoder().encode(serialized).byteLength > MAX_CHAT_BACKUP_BYTES) {
    throw new Error('The chat backup is too large to export (maximum 25 MB).');
  }
  return serialized;
}

export function parseChatBackup(serialized) {
  if (typeof serialized !== 'string' || new TextEncoder().encode(serialized).byteLength > MAX_CHAT_BACKUP_BYTES) {
    throw new Error('The chat backup is too large to import (maximum 25 MB).');
  }

  let backup;
  try {
    backup = JSON.parse(serialized);
  } catch {
    throw new Error('This file is not valid JSON.');
  }

  if (backup?.format !== CHAT_BACKUP_FORMAT || backup.version !== CHAT_BACKUP_VERSION) {
    throw new Error('This is not a supported Localy chat backup.');
  }
  if (!Array.isArray(backup.chats) || backup.chats.length > MAX_CHAT_COUNT) {
    throw new Error('The backup contains an invalid number of chats.');
  }

  const chats = backup.chats.map(normalizeChat);
  if (new Set(chats.map((chat) => chat.id)).size !== chats.length) {
    throw new Error('The backup contains duplicate chat IDs.');
  }
  return chats;
}

function normalizeChat(chat) {
  if (
    !chat
    || typeof chat.id !== 'string'
    || !chat.id
    || chat.id.length > 200
    || typeof chat.title !== 'string'
    || chat.title.length > 500
    || !Number.isFinite(chat.updatedAt)
    || !Array.isArray(chat.messages)
    || chat.messages.length > MAX_MESSAGES_PER_CHAT
  ) {
    throw new Error('The backup contains a chat with invalid fields.');
  }

  const messages = chat.messages.map((message) => {
    if (
      !message
      || !['user', 'assistant'].includes(message.role)
      || typeof message.content !== 'string'
    ) {
      throw new Error('The backup contains an invalid chat message.');
    }
    return { role: message.role, content: message.content };
  });

  return {
    id: chat.id,
    title: chat.title,
    updatedAt: chat.updatedAt,
    messages,
  };
}
