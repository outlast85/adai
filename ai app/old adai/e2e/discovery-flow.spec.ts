import { test, expect } from '@playwright/test';
import path from 'path';

// Resolve the test-evidence path relative to project root
const testEvidencePath = path.join(__dirname, '..', 'test-evidence');

test.describe('Discovery Flow', () => {
  test('should load the app and start conversation', async ({ page }) => {
    // Navigate to the app
    await page.goto('/');

    // Wait for the app to load - check for ADAI header in sidebar
    await expect(page.getByRole('heading', { name: 'ADAI' })).toBeVisible();

    // Check that "Video Ad Creator" subtitle is visible
    await expect(page.getByText('Video Ad Creator')).toBeVisible();

    // Check the progress sidebar shows Discovery step as active (blue background)
    await expect(page.getByText('Discovery')).toBeVisible();
    await expect(page.getByText('Gathering brand info')).toBeVisible();

    // Wait for the initial assistant message from Abil
    // The assistant should greet the user and start the discovery process
    const messageContainer = page.locator('.overflow-y-auto');
    await expect(messageContainer).toBeVisible();

    // Wait for the textarea to become enabled (streaming complete)
    const textarea = page.getByPlaceholder('Type your message...');
    await expect(textarea).toBeVisible();
    await expect(textarea).toBeEnabled({ timeout: 30000 });

    // Verify Send button exists
    const sendButton = page.getByRole('button', { name: 'Send' });
    await expect(sendButton).toBeVisible();

    // Take screenshot for evidence
    await page.screenshot({
      path: path.join(testEvidencePath, '02-discovery-flow.png'),
      fullPage: true
    });
  });

  test('should allow user to send a message', async ({ page }) => {
    await page.goto('/');

    // Wait for the app to load
    await expect(page.getByRole('heading', { name: 'ADAI' })).toBeVisible();

    // Wait for the textarea to become enabled (streaming complete)
    const textarea = page.getByPlaceholder('Type your message...');
    await expect(textarea).toBeEnabled({ timeout: 30000 });

    // Type a message in the input
    await textarea.fill('I want to create a video ad for my fitness app called FitTrack');

    // Click Send
    const sendButton = page.getByRole('button', { name: 'Send' });
    await sendButton.click();

    // The input should be cleared after sending
    await expect(textarea).toHaveValue('');

    // The user message should appear in the chat
    await expect(page.getByText('I want to create a video ad for my fitness app called FitTrack')).toBeVisible();
  });

  test('should show progress indicators in sidebar', async ({ page }) => {
    await page.goto('/');

    // Wait for the app to load
    await expect(page.getByRole('heading', { name: 'ADAI' })).toBeVisible();

    // Check all stage labels are visible in the progress sidebar
    await expect(page.getByText('Discovery')).toBeVisible();
    await expect(page.getByText('Creative Brief')).toBeVisible();
    await expect(page.getByText('Ideation')).toBeVisible();
    await expect(page.getByText('Selection')).toBeVisible();
    await expect(page.getByText('Production')).toBeVisible();
    await expect(page.getByText('Complete')).toBeVisible();
  });
});
