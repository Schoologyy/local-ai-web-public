import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: { addEventListener() {}, async register() { return null; } },
    });
  });
});

test('model catalog filters and theme preference work', async ({ page }) => {
  await page.goto('/models.html');
  await expect(page.getByRole('heading', { name: 'Find a model' })).toBeVisible();
  await expect(page.locator('#result-count')).toHaveAttribute('aria-live', 'polite');

  await page.getByLabel('Search models').fill('Phi-4 Mini');
  await expect(page.locator('.model-card:visible')).toHaveCount(1);
  await expect(page.locator('.model-card:visible')).toContainText('Phi-4 Mini Instruct');
  await expect(page.locator('.model-card:visible')).toContainText('3.8B parameters');
  await expect(page.locator('.model-card:visible')).toContainText('Q4_K_M download estimate');
  await expect(page.locator('.model-card:visible')).toContainText('3,072-token Localy context');
  await expect(page.locator('.model-card:visible')).toContainText('plan for about 5 GB free RAM');
  const modelSearch = new URL(await page.locator('.model-card:visible .download-link').getAttribute('href'));
  expect(modelSearch.searchParams.get('filter')).toBe('gguf');
  expect(modelSearch.searchParams.get('sort')).toBe('downloads');
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(page.locator('.model-card:visible').first()).toBeVisible();

  const toggle = page.getByRole('button', { name: 'Switch to dark mode' });
  await toggle.click();
  await expect(page.getByRole('button', { name: 'Switch to light mode' })).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/chat.html');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('model filters follow a usable keyboard tab order', async ({ page }) => {
  await page.goto('/models.html');
  await page.getByLabel('Search models').focus();

  await page.keyboard.press('Tab');
  await expect(page.locator(':focus')).toHaveId('family-filter');
  await page.keyboard.press('Tab');
  await expect(page.locator(':focus')).toHaveId('size-filter');
  await page.keyboard.press('Tab');
  await expect(page.locator(':focus')).toHaveId('task-filter');
  await page.keyboard.press('Tab');
  await expect(page.locator(':focus')).toHaveId('reset-filters');
});

test('loads the mocked runtime, sends a message, and backs up/restores chats', async ({ page }) => {
  await page.goto('/chat.html');
  await expect(page.locator('#compute-note')).toContainText('Threaded WebAssembly could not be enabled');
  await page.locator('#model-file').setInputFiles({
    name: 'smoke-test.gguf',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from('test model'),
  });
  await expect(page.getByText('smoke-test.gguf')).toBeVisible();
  await page.getByRole('button', { name: /Load model/ }).click();
  await expect(page.getByRole('button', { name: 'Model ready' })).toBeVisible();

  await page.getByLabel('Message your model').fill('Say hello');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.locator('#chat-feed')).toContainText('Mock reply: Say hello');
  await expect(page.locator('#chat-history option')).toHaveCount(2);

  const markdownDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export' }).click();
  const markdown = await markdownDownload;
  expect(markdown.suggestedFilename()).toMatch(/local-studio-chat-\d{4}-\d{2}-\d{2}\.md/);
  expect(await readFile(await markdown.path(), 'utf8')).toContain('Mock reply: Say hello');

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Backup chats' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/localy-chats-\d{4}-\d{2}-\d{2}\.json/);
  const backupPath = await download.path();
  const backup = JSON.parse(await readFile(backupPath, 'utf8'));
  expect(backup.format).toBe('localy-chat-backup');
  expect(backup.chats[0].messages).toHaveLength(2);

  page.once('dialog', (dialog) => dialog.accept());
  await page.locator('#import-chats').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup)),
  });
  await expect(page.locator('#chat-history option')).toHaveCount(3);
  await expect(page.locator('#chat-history-status')).toContainText('Imported 1 chat');
});

test('can stop a streamed reply and continue using the chat', async ({ page }) => {
  await page.goto('/chat.html');
  await page.locator('#model-file').setInputFiles({
    name: 'stop-test.gguf',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from('test model'),
  });
  await page.getByRole('button', { name: /Load model/ }).click();
  await expect(page.getByRole('button', { name: 'Model ready' })).toBeVisible();

  await page.getByLabel('Message your model').fill('Please write a longer response');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.locator('#chat-feed')).toContainText('Mock reply: Please write');
  await page.getByRole('button', { name: 'Stop' }).click();
  await expect(page.locator('#stop-button')).toBeHidden();
  await expect(page.getByLabel('Message your model')).toBeEnabled();
  await expect(page.locator('#chat-feed')).toContainText('Mock reply: Please write');
});

test('chat page startup stays within a repeatable baseline', async ({ page }) => {
  const startupTimes = [];
  for (let run = 0; run < 3; run += 1) {
    await page.goto('/chat.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#runtime-label')).toHaveText('Browser inference available');
    startupTimes.push(await page.evaluate(
      () => performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd,
    ));
  }

  const median = startupTimes.sort((left, right) => left - right)[1];
  console.log(`Chat page DOMContentLoaded median (${test.info().project.name}): ${median.toFixed(1)} ms`);
  expect(median).toBeLessThan(5000);
});
