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
      'Our main marketing goal is to increase app installs.'
    );
    await page.getByRole('button', { name: 'Send' }).click();

    // Wait for the AI to process and respond
    await expect(textarea).toBeEnabled({ timeout: 90000 });

    // Check if we're already at brief-review (sometimes one message is enough)
    const confirmButton = page.getByRole('button', { name: /Confirm.*Generate Ad Scripts/i });

    // If not at brief-review yet, send a follow-up message
    const isAtBriefReview = await confirmButton.isVisible().catch(() => false);
    if (!isAtBriefReview) {
      // Send additional context if needed
      await textarea.fill(
        'The unique selling point is our AI-powered personalized workout plans. ' +
        'The value proposition is that users can achieve their fitness goals faster with smart tracking.'
      );
      await page.getByRole('button', { name: 'Send' }).click();
      await expect(textarea).toBeEnabled({ timeout: 90000 });
    }

    // Wait for the Confirm button to appear
    await expect(confirmButton).toBeVisible({ timeout: 120000 });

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
    // Look for the production prompt display component indicators
    const productionPromptHeader = page.getByText(/Production Prompt|Your AI Video Prompt|Generate Video/i);
    await expect(productionPromptHeader).toBeVisible({ timeout: 180000 });
  });
});
