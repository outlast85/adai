import { test, expect } from '@playwright/test';
import path from 'path';

// Resolve the test-evidence path relative to project root
const testEvidencePath = path.join(__dirname, '..', 'test-evidence');

test.describe('Error Handling', () => {
  test('should show user-friendly error message on network error during chat', async ({ page }) => {
    // Navigate to the app
    await page.goto('/');

    // Wait for the app to load
    await expect(page.getByRole('heading', { name: 'ADAI' })).toBeVisible();

    // Wait for initial streaming to complete (textarea becomes enabled)
    const textarea = page.getByPlaceholder('Type your message...');
    await expect(textarea).toBeEnabled({ timeout: 30000 });

    // Type a message first (Send button is disabled when input is empty)
    await textarea.fill('Tell me about creating video ads');

    // Wait for Send button to be enabled (after streaming completes and input has text)
    const sendButton = page.getByRole('button', { name: 'Send' });
    await expect(sendButton).toBeEnabled({ timeout: 30000 });

    // Now intercept the chat API and simulate a network error
    await page.route('**/api/chat', (route) => {
      route.abort('failed');
    });

    // Click send - this should trigger the network error
    await sendButton.click();

    // Wait for error toast to appear
    // ErrorToast has: bg-red-50, "Something went wrong" heading, error message
    const errorToast = page.locator('.fixed.bottom-4.right-4');
    await expect(errorToast).toBeVisible({ timeout: 10000 });

    // Verify "Something went wrong" heading
    await expect(errorToast.getByText('Something went wrong')).toBeVisible();

    // Verify error message is shown (network error message)
    const errorMessage = errorToast.locator('.text-red-600');
    await expect(errorMessage).toBeVisible();

    // Take screenshot for evidence
    await page.screenshot({
      path: path.join(testEvidencePath, '09-error-handling.png'),
      fullPage: true
    });
  });

  test('should allow user to recover after error by dismissing toast and retrying', async ({ page }) => {
    // Navigate to the app
    await page.goto('/');

    // Wait for the app to load
    await expect(page.getByRole('heading', { name: 'ADAI' })).toBeVisible();

    // Wait for initial streaming to complete
    const textarea = page.getByPlaceholder('Type your message...');
    await expect(textarea).toBeEnabled({ timeout: 30000 });

    // Type a message first (Send button is disabled when input is empty)
    await textarea.fill('Tell me about creating video ads');

    // Wait for Send button to be enabled (after streaming completes and input has text)
    const sendButton = page.getByRole('button', { name: 'Send' });
    await expect(sendButton).toBeEnabled({ timeout: 30000 });

    // Intercept the chat API and fail it once, then allow subsequent requests
    let requestCount = 0;
    await page.route('**/api/chat', (route) => {
      requestCount++;
      if (requestCount === 1) {
        // First request fails
        route.abort('failed');
      } else {
        // Subsequent requests go through
        route.continue();
      }
    });

    // Click send - this will fail
    await sendButton.click();

    // Wait for error toast to appear
    const errorToast = page.locator('.fixed.bottom-4.right-4');
    await expect(errorToast).toBeVisible({ timeout: 10000 });

    // Click "Try again" button in the toast to dismiss
    const tryAgainButton = errorToast.getByText('Try again');
    await tryAgainButton.click();

    // Toast should be dismissed
    await expect(errorToast).not.toBeVisible({ timeout: 5000 });

    // Verify the app is still functional - textarea should still be usable
    await expect(textarea).toBeEnabled();
    await expect(textarea).toBeVisible();

    // Now retry the message - fill in the textarea first, then check Send is enabled
    await textarea.fill('I want to create a video ad for my coffee shop');

    // Wait for Send button to be enabled (textarea has text, streaming is done)
    await expect(sendButton).toBeEnabled({ timeout: 5000 });

    // Click send - this time it should succeed
    await sendButton.click();

    // The message should be sent (input cleared)
    await expect(textarea).toHaveValue('');

    // Wait for the user message to appear in the chat
    await expect(page.getByText('I want to create a video ad for my coffee shop')).toBeVisible({ timeout: 10000 });

    // Wait for assistant response (streaming should start)
    // The assistant should respond after network is restored
    await expect(textarea).toBeEnabled({ timeout: 30000 });
  });
});
