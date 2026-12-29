import { expect, test } from '@playwright/test';

test('production bundles execute without source maps or exposed source identifiers @production', async ({ page }) => {
  test.skip(process.env.PLAYWRIGHT_PREVIEW !== '1', 'Production-only browser verification.');
  page.on('pageerror', (error) => console.error(`Production page error: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') console.error(`Production console error: ${message.text()}`);
  });
  const failedResponses = [];
  page.on('response', (response) => {
    if (response.status() >= 400) failedResponses.push(`${response.status()} ${response.url()}`);
  });

  await page.goto('/models.html');
  await expect(page.locator('#result-count')).toContainText('models');
  await page.getByLabel('Search models').fill('Phi-4 Mini');
  await expect(page.locator('#result-count')).toHaveText('1 model');
  await expect(page.locator('.model-card:visible')).toHaveCount(1);
  await expect(page.locator('.model-card:visible')).toContainText('3.8B parameters');

  const javascriptAssets = await page.evaluate(() => performance.getEntriesByType('resource')
    .map(({ name }) => name)
    .filter((name) => name.endsWith('.js')));
  expect(javascriptAssets.length).toBeGreaterThan(0);
  for (const assetUrl of javascriptAssets) {
    const response = await page.request.get(assetUrl);
    expect(response.ok()).toBe(true);
    const source = await response.text();
    expect(source).not.toContain('getModelResourceEstimate');
    expect(source).not.toContain('sourceMappingURL=');
  }
  expect(javascriptAssets.every((assetUrl) => !assetUrl.endsWith('.map'))).toBe(true);

  await page.goto('/chat.html');
  await expect(page.getByLabel('Message your model')).toBeDisabled();
  await expect(page.locator('#runtime-label')).toBeVisible();
  expect(failedResponses).toEqual([]);
});
