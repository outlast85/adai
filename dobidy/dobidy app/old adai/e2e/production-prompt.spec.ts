import { test, expect } from '@playwright/test';
import path from 'path';

// Resolve the test-evidence path relative to project root
const testEvidencePath = path.join(__dirname, '..', 'test-evidence');

// Extend timeout for these tests as they involve multiple AI responses
test.describe('Production Prompt', () => {
  // Set longer timeout for this test suite since it involves full flow through production
  test.setTimeout(300000); // 5 minutes

  // Helper to conduct discovery conversation, confirm brief, select scenario, and get to production stage
  async function getToProductionStage(page: import('@playwright/test').Page) {
    await page.goto('/');

    // Wait for the app to load
    await expect(page.getByRole('heading', { name: 'ADAI' })).toBeVisible();

    // Wait for initial assistant message - may take longer on first load
    const textarea = page.getByPlaceholder('Type your message...');
    await expect(textarea).toBeEnabled({ timeout: 60000 });

    // Send comprehensive discovery message with all required info
    await textarea.fill(
      'I want to create a video ad for my fitness app called FitTrack. ' +
      'It helps users track their workouts and nutrition with AI-powered personalized workout plans. ' +
      'Our target audience is health-conscious millennials aged 25-35 interested in fitness and wellness. ' +
      'We want to target TikTok with a fun, energetic tone. ' +
      'Our main marketing goal is to increase app installs. ' +
      'Our brand uses blue and green colors with a modern, friendly feel. ' +
      'The key benefit is personalized AI coaching that adapts to your progress.'
    );
    await page.getByRole('button', { name: 'Send' }).click();

    // Wait for the Confirm button - keep checking until it appears
    const confirmButton = page.getByRole('button', { name: /Confirm.*Generate Ad Scripts/i });

    // Additional follow-up messages if AI asks more questions
    const followUpMessages = [
      'Our brand guidelines include modern, minimalist design with blue (#3B82F6) as primary color. ' +
      'The tone should be motivational and empowering. We want to highlight the AI coaching feature.',
      'Yes, that all looks correct. Please proceed with creating the ad scripts.',
      'Perfect, let\'s move forward with the creative brief as shown.'
    ];

    let followUpIndex = 0;
    const maxAttempts = 4;

    while (followUpIndex < maxAttempts) {
      // Wait for either confirm button or textarea to be enabled
      try {
        await expect(confirmButton).toBeVisible({ timeout: 60000 });
        break; // Found the button, exit loop
      } catch {
        // Button not found, check if we can send more messages
        const isTextareaEnabled = await textarea.isEnabled().catch(() => false);
        if (isTextareaEnabled && followUpIndex < followUpMessages.length) {
          await textarea.fill(followUpMessages[followUpIndex]);
          await page.getByRole('button', { name: 'Send' }).click();
          followUpIndex++;
          // Wait a bit for response
          await page.waitForTimeout(2000);
        } else {
          // Wait a bit more for the button
          await page.waitForTimeout(5000);
          followUpIndex++;
        }
      }
    }

    // Final wait for the Confirm button
    await expect(confirmButton).toBeVisible({ timeout: 60000 });

    // Click confirm to start scenario generation
    await confirmButton.click();

    // Wait for scenarios to load - look for the grid header
    const gridHeader = page.getByRole('heading', { name: 'Choose Your Ad Script' });
    await expect(gridHeader).toBeVisible({ timeout: 180000 });

    // Select the first scenario card
    const firstCard = page.locator('.rounded-xl.border-2.cursor-pointer').first();
    await firstCard.click();

    // Click Continue to confirm selection
    const continueButton = page.getByRole('button', { name: /Continue with/i });
    await expect(continueButton).toBeVisible();
    await continueButton.click();

    return page;
  }

  test('should start production prompt generation after scenario selection', async ({ page }) => {
    // Get to production stage
    await getToProductionStage(page);

    // Verify the scenario cards are hidden (no longer in selection stage)
    await expect(page.getByRole('heading', { name: 'Choose Your Ad Script' })).toBeHidden({ timeout: 10000 });

    // Look for Carmen's message about creating the production prompt
    const carmenMessage = page.getByText(/creating your production-ready AI video prompt/i);
    await expect(carmenMessage).toBeVisible({ timeout: 30000 });
  });

  test('should display production prompt text (Carmen output)', async ({ page }) => {
    // Get to production stage
    await getToProductionStage(page);

    // Wait for the production prompt header to appear
    const productionPromptHeader = page.getByRole('heading', { name: 'Your Production Prompts' });
    await expect(productionPromptHeader).toBeVisible({ timeout: 180000 });

    // Verify the production prompt textarea is visible with content
    const productionPromptTextarea = page.locator('#production-prompt');
    await expect(productionPromptTextarea).toBeVisible();

    // Verify the textarea has content (non-empty)
    const promptValue = await productionPromptTextarea.inputValue();
    expect(promptValue.length).toBeGreaterThan(0);

    // Verify character count is displayed
    const charCountBadge = page.locator('span').filter({ hasText: /\/1700$/ });
    await expect(charCountBadge).toBeVisible();

    // Verify the negative prompt textarea is visible
    const negativePromptTextarea = page.locator('#negative-prompt');
    await expect(negativePromptTextarea).toBeVisible();

    // Verify Copy to Clipboard button exists
    await expect(page.getByRole('button', { name: /Copy to Clipboard/i })).toBeVisible();

    // Verify Download as .txt button exists
    await expect(page.getByRole('button', { name: /Download as \.txt/i })).toBeVisible();
  });

  test('should show Generate Video button when production prompt is ready', async ({ page }) => {
    // Get to production stage
    await getToProductionStage(page);

    // Wait for the production prompt header to appear
    const productionPromptHeader = page.getByRole('heading', { name: 'Your Production Prompts' });
    await expect(productionPromptHeader).toBeVisible({ timeout: 180000 });

    // Verify Generate Video button is visible
    const generateVideoButton = page.getByRole('button', { name: /Generate Video/i });
    await expect(generateVideoButton).toBeVisible();

    // Verify the button is enabled
    await expect(generateVideoButton).toBeEnabled();

    // Verify "Generate AI Video" section header
    const videoSectionHeader = page.getByRole('heading', { name: 'Generate AI Video' });
    await expect(videoSectionHeader).toBeVisible();

    // Verify Reference Images section is visible (optional upload)
    await expect(page.getByText('Reference Images (Optional)')).toBeVisible();

    // Verify Next Steps section is visible
    await expect(page.getByRole('heading', { name: 'Next Steps' })).toBeVisible();

    // Take screenshot for evidence
    await page.screenshot({
      path: path.join(testEvidencePath, '06-production-prompt.png'),
      fullPage: true
    });
  });
});
