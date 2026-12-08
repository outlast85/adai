import { test, expect } from '@playwright/test';
import path from 'path';

// Resolve the test-evidence path relative to project root
const testEvidencePath = path.join(__dirname, '..', 'test-evidence');

// Extend timeout for these tests as they involve multiple AI responses
test.describe('Scenario Selection', () => {
  // Set longer timeout for this test suite since it involves AI conversation + scenario generation
  test.setTimeout(300000); // 5 minutes

  // Helper to conduct discovery conversation, confirm brief, and wait for scenarios
  async function getToScenarioSelection(page: import('@playwright/test').Page) {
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
    const sendButton = page.getByRole('button', { name: 'Send' });
    await expect(sendButton).toBeEnabled({ timeout: 10000 });
    await sendButton.click();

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
        const isSendEnabled = await sendButton.isEnabled().catch(() => false);
        if (isTextareaEnabled && isSendEnabled && followUpIndex < followUpMessages.length) {
          await textarea.fill(followUpMessages[followUpIndex]);
          await sendButton.click();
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

    return gridHeader;
  }

  test('should allow user to click a scenario card to select it', async ({ page }) => {
    // Get to scenario selection stage
    await getToScenarioSelection(page);

    // Verify scenarios are displayed
    await expect(page.getByText('Ad Script #1')).toBeVisible();
    await expect(page.getByText('Ad Script #2')).toBeVisible();
    await expect(page.getByText('Ad Script #3')).toBeVisible();

    // Get the first scenario card
    const firstCard = page.locator('.rounded-xl.border-2.cursor-pointer').first();
    await expect(firstCard).toBeVisible();

    // Click to select the first card
    await firstCard.click();

    // Verify the card is now selected - should have border-blue-500 class
    await expect(firstCard).toHaveClass(/border-blue-500/);

    // Verify the "Selected" indicator appears in the card
    await expect(page.getByText('Selected')).toBeVisible();
  });

  test('should show visual highlight when scenario is selected', async ({ page }) => {
    // Get to scenario selection stage
    await getToScenarioSelection(page);

    // Get the second scenario card
    const secondCard = page.locator('.rounded-xl.border-2.cursor-pointer').nth(1);
    await expect(secondCard).toBeVisible();

    // Before selection - card should have default styling (border-gray-200)
    await expect(secondCard).toHaveClass(/border-gray-200/);

    // Click to select
    await secondCard.click();

    // After selection - card should have:
    // 1. Blue border (border-blue-500)
    await expect(secondCard).toHaveClass(/border-blue-500/);

    // 2. Blue background (bg-blue-50)
    await expect(secondCard).toHaveClass(/bg-blue-50/);

    // 3. Ring styling (ring-2 ring-blue-200)
    await expect(secondCard).toHaveClass(/ring-2/);

    // 4. Shadow (shadow-lg)
    await expect(secondCard).toHaveClass(/shadow-lg/);

    // Verify the "Continue with" button appears with the selected scenario title
    const continueButton = page.getByRole('button', { name: /Continue with/i });
    await expect(continueButton).toBeVisible();

    // Take screenshot for evidence
    await page.screenshot({
      path: path.join(testEvidencePath, '05-scenario-selection.png'),
      fullPage: true
    });
  });

  test('should transition to production stage when selection is confirmed', async ({ page }) => {
    // Get to scenario selection stage
    await getToScenarioSelection(page);

    // Select the first scenario card
    const firstCard = page.locator('.rounded-xl.border-2.cursor-pointer').first();
    await firstCard.click();

    // Verify the Continue button appears
    const continueButton = page.getByRole('button', { name: /Continue with/i });
    await expect(continueButton).toBeVisible();

    // Click Continue to confirm selection
    await continueButton.click();

    // Verify transition to production stage:
    // 1. The scenario cards should be hidden (production-generation stage)
    await expect(page.getByRole('heading', { name: 'Choose Your Ad Script' })).toBeHidden({ timeout: 10000 });

    // 2. Look for Carmen's message about creating the production prompt
    const carmenMessage = page.getByText(/creating your production-ready AI video prompt/i);
    await expect(carmenMessage).toBeVisible({ timeout: 30000 });

    // 3. Eventually the production prompt should appear (complete stage)
    // Look for the "Your Production Prompts" heading which indicates complete stage
    const productionPromptHeader = page.getByRole('heading', { name: 'Your Production Prompts' });
    await expect(productionPromptHeader).toBeVisible({ timeout: 180000 });

    // Verify Generate Video button is visible
    const generateVideoButton = page.getByRole('button', { name: /Generate Video/i });
    await expect(generateVideoButton).toBeVisible();
  });
});
