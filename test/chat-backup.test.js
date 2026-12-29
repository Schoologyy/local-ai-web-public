import { describe, expect, it } from 'vitest';
import {
  CHAT_BACKUP_FORMAT,
  createChatBackup,
  parseChatBackup,
  serializeChatBackup,
} from '../src/chat-backup.js';

const sampleChat = {
  id: 'chat-1',
  title: 'A saved chat',
  updatedAt: 123,
  messages: [
    { role: 'user', content: 'Hello' },
    { role: 'assistant', content: 'Hi' },
  ],
};

describe('chat backup', () => {
  it('round-trips supported chats without carrying extra data', () => {
    const backup = createChatBackup([{ ...sampleChat, internalField: 'discarded' }], '2026-12-29T00:00:00Z');

    expect(backup.format).toBe(CHAT_BACKUP_FORMAT);
    expect(backup.exportedAt).toBe('2026-12-29T00:00:00Z');
    expect(parseChatBackup(serializeChatBackup([sampleChat]))).toEqual([sampleChat]);
  });

  it('rejects unsupported versions and malformed messages', () => {
    expect(() => parseChatBackup(JSON.stringify({
      format: CHAT_BACKUP_FORMAT,
      version: 2,
      chats: [],
    }))).toThrow('not a supported');

    const backup = createChatBackup([sampleChat]);
    backup.chats[0].messages[0].role = 'system';
    expect(() => parseChatBackup(JSON.stringify(backup))).toThrow('invalid chat message');
  });

  it('rejects duplicate chat IDs rather than ambiguously restoring them', () => {
    const backup = createChatBackup([sampleChat, sampleChat]);
    expect(() => parseChatBackup(JSON.stringify(backup))).toThrow('duplicate chat IDs');
  });

  it('rejects oversized backups', () => {
    expect(() => parseChatBackup(' '.repeat(25 * 1024 * 1024 + 1))).toThrow('too large');
    expect(() => serializeChatBackup([{
      ...sampleChat,
      messages: [{ role: 'user', content: 'a'.repeat(25 * 1024 * 1024) }],
    }])).toThrow('too large to export');
  });
});
