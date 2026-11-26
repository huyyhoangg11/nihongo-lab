import { test as base, expect } from '@playwright/test';

export const test = base.extend({
  page: async ({ page }, runTest) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    // Dev Tools can cover the mobile tab bar. Hide only developer chrome in tests;
    // retain real pointer hit-testing and fail on uncaught application errors.
    await page.addInitScript(() => {
      document.addEventListener('DOMContentLoaded', () => {
        const style = document.createElement('style');
        style.textContent = 'nextjs-portal { display: none !important; }';
        document.head.appendChild(style);
      }, { once: true });
    });
    await runTest(page);
    expect(errors, 'Uncaught browser errors').toEqual([]);
  },
});

export { expect };
