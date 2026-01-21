import { test, expect } from '@playwright/test';
import path from 'path';

// Resolve the test-evidence path relative to project root
const testEvidencePath = path.join(__dirname, '..', 'test-evidence');

// Extend timeout for these tests as they involve multiple AI responses
test.describe('Scenario Generation', () => {
  // Set longer timeout for this test suite since it involves AI conversation + scenario generation
  test.setTimeout(300000); // 5 minutes

  // Helper to conduct discovery conversation and confirm brief
  async function conductDiscoveryAndConfirmBrief(page: import('@playwright/test').Page) {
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

    return confirmButton;
  }

  test('should show loading state during scenario generation', async ({ page }) => {
    // Conduct discovery and get to brief-review
    const confirmButton = await conductDiscoveryAndConfirmBrief(page);

    // Click confirm to start scenario generation
    await confirmButton.click();

    // Verify loading state appears with "Generating... ~30 seconds" text
    const loadingIndicator = page.getByText('Generating... ~30 seconds');
    await expect(loadingIndicator).toBeVisible({ timeout: 10000 });

    // The loading indicator should be in a blue container
    const loadingContainer = page.locator('.bg-blue-50').filter({ hasText: 'Generating' });
    await expect(loadingContainer).toBeVisible();

    // Verify the spinner is present (animated spinner element)
    const spinner = page.locator('.animate-spin');
    await expect(spinner).toBeVisible();
  });

  test('should display 3 scenario cards with title, description, and word count', async ({ page }) => {
    // Conduct discovery and confirm brief
    const confirmButton = await conductDiscoveryAndConfirmBrief(page);

    // Click confirm to start scenario generation
    await confirmButton.click();

    // Wait for scenarios to load - look for the grid header
    const gridHeader = page.getByRole('heading', { name: 'Choose Your Ad Script' });
    await expect(gridHeader).toBeVisible({ timeout: 180000 });

    // Verify "3 options" text appears
    await expect(page.getByText('3 options')).toBeVisible();

    // Verify 3 scenario cards are displayed
    // Each card has "Ad Script #X" badge
    await expect(page.getByText('Ad Script #1')).toBeVisible();
    await expect(page.getByText('Ad Script #2')).toBeVisible();
    await expect(page.getByText('Ad Script #3')).toBeVisible();

    // Verify each card has a title (h3 elements in the cards)
    const cardTitles = page.locator('.rounded-xl h3');
    await expect(cardTitles).toHaveCount(3);

    // Verify Hook section exists in cards
    const hookLabels = page.locator('text=Hook').filter({ hasText: 'Hook' });
    await expect(hookLabels.first()).toBeVisible();

    // Verify CTA section exists
    const ctaLabels = page.locator('text=Call-to-Action');
    await expect(ctaLabels.first()).toBeVisible();

    // Expand one script to verify word count badge
    const showScriptButton = page.getByRole('button', { name: /Show Full Script/i }).first();
    await showScriptButton.click();

    // Word count should be visible after expanding
    // Look for either "Good length" or "Review length" badge which appears with word count
    const wordCountBadge = page.locator('text=words').first();
    await expect(wordCountBadge).toBeVisible();

    // Take screenshot for evidence
    await page.screenshot({
      path: path.join(testEvidencePath, '04-scenario-generation.png'),
      fullPage: true
    });
  });

  test('should display scenario cards in a grid layout', async ({ page }) => {
    // Conduct discovery and confirm brief
    const confirmButton = await conductDiscoveryAndConfirmBrief(page);

    // Click confirm to start scenario generation
    await confirmButton.click();

    // Wait for scenarios to load
    await expect(page.getByRole('heading', { name: 'Choose Your Ad Script' })).toBeVisible({ timeout: 180000 });

    // Verify the grid container exists with proper layout classes
    const grid = page.locator('.grid.grid-cols-1.lg\\:grid-cols-3');
    await expect(grid).toBeVisible();

    // Verify cards are clickable (cursor-pointer class)
    const cards = page.locator('.rounded-xl.border-2.cursor-pointer');
    await expect(cards).toHaveCount(3);

    // Verify the "None of these work?" link is present for requesting revisions
    await expect(page.getByText('None of these work?')).toBeVisible();
  });
});
