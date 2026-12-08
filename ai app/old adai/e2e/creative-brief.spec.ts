import { test, expect } from '@playwright/test';
import path from 'path';

// Resolve the test-evidence path relative to project root
const testEvidencePath = path.join(__dirname, '..', 'test-evidence');

// Extend timeout for these tests as they involve multiple AI responses
test.describe('Creative Brief Review', () => {
  // Set longer timeout for this test suite since it involves AI conversation
  test.setTimeout(180000); // 3 minutes

  // Helper to conduct discovery conversation and reach brief-review stage
  async function conductDiscovery(page: import('@playwright/test').Page) {
    await page.goto('/');

    // Wait for the app to load
    await expect(page.getByRole('heading', { name: 'ADAI' })).toBeVisible();

    // Wait for initial assistant message - may take longer on first load
    const textarea = page.getByPlaceholder('Type your message...');
    await expect(textarea).toBeEnabled({ timeout: 60000 });

    // Send comprehensive discovery message with all required info
    // Combining into a single message to speed up the flow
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
  }

  test('should display Creative Brief section after sufficient discovery', async ({ page }) => {
    // Conduct discovery conversation
    await conductDiscovery(page);

    // Wait for the brief-review stage - look for the Confirm button which only appears in brief-review
    // The button text is "✓ Confirm & Generate Ad Scripts"
    const confirmButton = page.getByRole('button', { name: /Confirm.*Generate Ad Scripts/i });
    await expect(confirmButton).toBeVisible({ timeout: 120000 });

    // Verify we're in the Creative Brief stage by checking the sidebar
    // The Creative Brief stage should be active (index 1 in STAGES array)
    await expect(page.getByText('Creative Brief')).toBeVisible();
    await expect(page.getByText('Review & confirm')).toBeVisible();

    // Take screenshot for evidence
    await page.screenshot({
      path: path.join(testEvidencePath, '03-creative-brief.png'),
      fullPage: true
    });
  });

  test('should display brand name, product, and target audience in collected info', async ({ page }) => {
    // Conduct discovery conversation
    await conductDiscovery(page);

    // Wait for the brief-review stage
    const confirmButton = page.getByRole('button', { name: /Confirm.*Generate Ad Scripts/i });
    await expect(confirmButton).toBeVisible({ timeout: 120000 });

    // Verify the Collected Info section exists
    await expect(page.getByText('Collected Info')).toBeVisible();

    // Check for brand name field in the sidebar
    // The sidebar shows "Brand:" label with the value
    await expect(page.getByText('Brand:')).toBeVisible();

    // Check for product field
    await expect(page.getByText('Product:')).toBeVisible();

    // Check for audience field
    await expect(page.getByText('Audience:')).toBeVisible();
  });

  test('should allow user to approve the brief', async ({ page }) => {
    // Conduct discovery conversation
    await conductDiscovery(page);

    // Wait for the brief-review stage
    const confirmButton = page.getByRole('button', { name: /Confirm.*Generate Ad Scripts/i });
    await expect(confirmButton).toBeVisible({ timeout: 120000 });

    // Verify the Confirm button is clickable and enabled
    await expect(confirmButton).toBeEnabled();

    // Also verify the Make Changes button exists as an alternative action
    const makeChangesButton = page.getByRole('button', { name: /Make Changes/i });
    await expect(makeChangesButton).toBeVisible();
    await expect(makeChangesButton).toBeEnabled();

    // Click the confirm button to approve the brief
    // This should trigger transition to scenario generation
    await confirmButton.click();

    // After clicking, we should see the loading state or progress to next stage
    // The button area should show a loading indicator or the stage should change
    // Wait for either the loading indicator or the Ideation stage becoming active
    await expect(
      page.getByText('Generating... ~30 seconds').or(
        page.locator('text=Ideation')
      )
    ).toBeVisible({ timeout: 10000 });
  });
});
