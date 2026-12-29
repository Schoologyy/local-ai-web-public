import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: { addEventListener() {}, async register() { return null; } },
    });
  });
});

for (const route of ['/', '/chat.html', '/models.html', '/contact.html', '/privacy.html', '/terms.html']) {
  test(`has no serious accessibility violations on ${route} in both themes`, async ({ page }) => {
    await page.goto(route);
    await page.locator('main').waitFor();
    await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation: none !important; }' });
    for (const theme of ['light', 'dark']) {
      if (theme === 'dark') await page.getByRole('button', { name: 'Switch to dark mode' }).click();
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();
      const violations = results.violations.map(({ id, impact, nodes }) => ({
        id,
        impact,
        nodes: nodes.map(({ target, any }) => ({
          target,
          contrast: any.map(({ data }) => data),
        })),
      }));
      expect(violations, `Accessibility violations in ${theme} theme`).toEqual([]);
    }
  });
}
