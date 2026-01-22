import { test, expect } from '@playwright/test';
import path from 'path';

// Resolve the test-evidence path relative to project root
const testEvidencePath = path.join(__dirname, '..', 'test-evidence');

// Viewport configurations
const viewports = {
  mobile: { width: 375, height: 667, name: 'mobile' },
  tablet: { width: 768, height: 1024, name: 'tablet' },
  desktop: { width: 1920, height: 1080, name: 'desktop' },
};

test.describe('Responsive Layout', () => {
  test('should render correctly at mobile viewport (375x667)', async ({ page }) => {
    // Set mobile viewport
    await page.setViewportSize({ width: viewports.mobile.width, height: viewports.mobile.height });

    // Navigate to the app
    await page.goto('/');

    // Wait for the app to load - ADAI heading should be visible
    await expect(page.getByRole('heading', { name: 'ADAI' })).toBeVisible({ timeout: 30000 });

    // Verify main container is visible and responsive
    const main = page.locator('main');
    await expect(main).toBeVisible();

    // Verify chat interface is visible
    const chatContainer = page.locator('[class*="chat"]').first();
    await expect(chatContainer).toBeVisible();

    // Wait for initial streaming to complete
    const textarea = page.getByPlaceholder('Type your message...');
    await expect(textarea).toBeEnabled({ timeout: 30000 });
    await expect(textarea).toBeVisible();

    // Take screenshot
    await page.screenshot({
      path: path.join(testEvidencePath, '10-responsive-mobile.png'),
      fullPage: true,
    });
  });

  test('should render correctly at tablet viewport (768x1024)', async ({ page }) => {
    // Set tablet viewport
    await page.setViewportSize({ width: viewports.tablet.width, height: viewports.tablet.height });

    // Navigate to the app
    await page.goto('/');

    // Wait for the app to load
    await expect(page.getByRole('heading', { name: 'ADAI' })).toBeVisible({ timeout: 30000 });

    // Verify main container is visible
    const main = page.locator('main');
    await expect(main).toBeVisible();

    // Verify the layout adjusts properly for tablet
    // Chat should have more horizontal space
    const textarea = page.getByPlaceholder('Type your message...');
    await expect(textarea).toBeEnabled({ timeout: 30000 });
    await expect(textarea).toBeVisible();

    // Take screenshot
    await page.screenshot({
      path: path.join(testEvidencePath, '10-responsive-tablet.png'),
      fullPage: true,
    });
  });

  test('should render correctly at desktop viewport (1920x1080)', async ({ page }) => {
    // Set desktop viewport
    await page.setViewportSize({ width: viewports.desktop.width, height: viewports.desktop.height });

    // Navigate to the app
    await page.goto('/');

    // Wait for the app to load
    await expect(page.getByRole('heading', { name: 'ADAI' })).toBeVisible({ timeout: 30000 });

    // Verify main container is visible
    const main = page.locator('main');
    await expect(main).toBeVisible();

    // At desktop, verify full layout is visible
    const textarea = page.getByPlaceholder('Type your message...');
    await expect(textarea).toBeEnabled({ timeout: 30000 });
    await expect(textarea).toBeVisible();

    // Verify sidebar or additional UI elements that appear at larger viewports
    // The app should show the full wizard layout
    const pageContent = page.locator('body');
    await expect(pageContent).toBeVisible();

    // Take screenshot
    await page.screenshot({
      path: path.join(testEvidencePath, '10-responsive-desktop.png'),
      fullPage: true,
    });
  });

  test('should keep chat input usable at all viewport sizes', async ({ page }) => {
    // Test at each viewport size that the chat input works
    for (const [, viewport] of Object.entries(viewports)) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });

      // Navigate to the app
      await page.goto('/');

      // Wait for the app to load
      await expect(page.getByRole('heading', { name: 'ADAI' })).toBeVisible({ timeout: 30000 });

      // Wait for initial streaming to complete
      const textarea = page.getByPlaceholder('Type your message...');
      await expect(textarea).toBeEnabled({ timeout: 30000 });

      // Verify textarea is visible and interactable
      await expect(textarea).toBeVisible();

      // Type a test message to verify input works
      const testMessage = `Testing input at ${viewport.name} viewport`;
      await textarea.fill(testMessage);
      await expect(textarea).toHaveValue(testMessage);

      // Verify Send button is visible and clickable
      const sendButton = page.getByRole('button', { name: 'Send' });
      await expect(sendButton).toBeVisible();
      await expect(sendButton).toBeEnabled();

      // Clear the input for next iteration
      await textarea.clear();
    }

    // Take a final screenshot showing the input is working
    await page.setViewportSize({ width: viewports.mobile.width, height: viewports.mobile.height });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'ADAI' })).toBeVisible({ timeout: 30000 });

    const textarea = page.getByPlaceholder('Type your message...');
    await expect(textarea).toBeEnabled({ timeout: 30000 });
    await textarea.fill('Chat input works at all sizes!');

    await page.screenshot({
      path: path.join(testEvidencePath, '10-responsive-input.png'),
      fullPage: true,
    });
  });
});
