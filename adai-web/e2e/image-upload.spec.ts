import { test, expect } from '@playwright/test';
import path from 'path';

// Resolve paths relative to project root
const testEvidencePath = path.join(__dirname, '..', 'test-evidence');
const fixturesPath = path.join(__dirname, 'fixtures');

// Extend timeout for these tests as they involve multiple AI responses
test.describe('Image Upload', () => {
  // Set longer timeout for this test suite since it involves full flow through production
  test.setTimeout(300000); // 5 minutes

  // Helper to get to production stage where image upload is available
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

    // Select the first scenario card
    const firstCard = page.locator('.rounded-xl.border-2.cursor-pointer').first();
    await firstCard.click();

    // Click Continue to confirm selection
    const continueButton = page.getByRole('button', { name: /Continue with/i });
    await expect(continueButton).toBeVisible();
    await continueButton.click();

    // Wait for production prompt header to appear
    const productionPromptHeader = page.getByRole('heading', { name: 'Your Production Prompts' });
    await expect(productionPromptHeader).toBeVisible({ timeout: 180000 });

    return page;
  }

  test('should accept image upload from file input', async ({ page }) => {
    // Get to production stage where image upload is available
    await getToProductionStage(page);

    // Verify the Reference Images section is visible
    await expect(page.getByText('Reference Images (Optional)')).toBeVisible();

    // Find the file input (hidden input of type file)
    const fileInput = page.locator('input[type="file"][accept*="image"]');
    await expect(fileInput).toBeAttached();

    // Upload the test image
    const testImagePath = path.join(fixturesPath, 'test-image.jpg');
    await fileInput.setInputFiles(testImagePath);

    // Verify the crop interface appears by checking for the crop heading
    const cropHeading = page.getByText('Crop Image');
    await expect(cropHeading).toBeVisible({ timeout: 10000 });
  });

  test('should show crop interface with aspect ratio buttons after upload', async ({ page }) => {
    // Get to production stage
    await getToProductionStage(page);

    // Upload the test image
    const fileInput = page.locator('input[type="file"][accept*="image"]');
    const testImagePath = path.join(fixturesPath, 'test-image.jpg');
    await fileInput.setInputFiles(testImagePath);

    // Verify crop interface appears
    const cropHeading = page.getByText('Crop Image');
    await expect(cropHeading).toBeVisible({ timeout: 10000 });

    // Verify aspect ratio buttons are visible
    const freeButton = page.getByRole('button', { name: 'Free' });
    const oneToOneButton = page.getByRole('button', { name: '1:1' });
    const sixteenNineButton = page.getByRole('button', { name: '16:9' });
    const nineSixteenButton = page.getByRole('button', { name: '9:16' });

    await expect(freeButton).toBeVisible();
    await expect(oneToOneButton).toBeVisible();
    await expect(sixteenNineButton).toBeVisible();
    await expect(nineSixteenButton).toBeVisible();

    // Verify the image is visible in the crop area
    const cropImage = page.locator('.ReactCrop img');
    await expect(cropImage).toBeVisible();
  });

  test('should save cropped image when Apply Crop is clicked', async ({ page }) => {
    // Get to production stage
    await getToProductionStage(page);

    // Upload the test image
    const fileInput = page.locator('input[type="file"][accept*="image"]');
    const testImagePath = path.join(fixturesPath, 'test-image.jpg');
    await fileInput.setInputFiles(testImagePath);

    // Verify crop interface appears
    const cropHeading = page.getByText('Crop Image');
    await expect(cropHeading).toBeVisible({ timeout: 10000 });

    // Click Apply Crop button
    const applyCropButton = page.getByRole('button', { name: 'Apply Crop' });
    await expect(applyCropButton).toBeVisible();
    await applyCropButton.click();

    // After applying crop, the crop interface should disappear
    await expect(cropHeading).toBeHidden({ timeout: 5000 });

    // The uploaded image should now be visible in the images grid
    // Look for the image preview (a small thumbnail with filename overlay)
    const imagePreview = page.locator('img[alt="test-image.jpg"]');
    await expect(imagePreview).toBeVisible();
  });

  test('should allow role selection (reference, first_frame, end_frame)', async ({ page }) => {
    // Get to production stage
    await getToProductionStage(page);

    // Upload the test image
    const fileInput = page.locator('input[type="file"][accept*="image"]');
    const testImagePath = path.join(fixturesPath, 'test-image.jpg');
    await fileInput.setInputFiles(testImagePath);

    // Wait for crop interface and click Apply Crop (or Skip)
    const applyCropButton = page.getByRole('button', { name: 'Apply Crop' });
    await expect(applyCropButton).toBeVisible({ timeout: 10000 });
    await applyCropButton.click();

    // After applying crop, wait for the role buttons to appear
    // Role buttons are: Reference, First Frame, End Frame
    const referenceButton = page.getByRole('button', { name: 'Reference' });
    const firstFrameButton = page.getByRole('button', { name: 'First Frame' });
    const endFrameButton = page.getByRole('button', { name: 'End Frame' });

    await expect(referenceButton).toBeVisible();
    await expect(firstFrameButton).toBeVisible();
    await expect(endFrameButton).toBeVisible();

    // By default, the image should have 'Reference' role selected (indicated by purple bg)
    await expect(referenceButton).toHaveClass(/bg-purple-600/);

    // Click First Frame to change role
    await firstFrameButton.click();

    // Now First Frame should be selected
    await expect(firstFrameButton).toHaveClass(/bg-purple-600/);
    await expect(referenceButton).not.toHaveClass(/bg-purple-600/);

    // End Frame should now be enabled (since first_frame is set)
    await expect(endFrameButton).not.toHaveClass(/opacity-50/);
  });

  test('should show image counter 1/4 after first upload', async ({ page }) => {
    // Get to production stage
    await getToProductionStage(page);

    // Upload the test image
    const fileInput = page.locator('input[type="file"][accept*="image"]');
    const testImagePath = path.join(fixturesPath, 'test-image.jpg');
    await fileInput.setInputFiles(testImagePath);

    // Wait for crop interface and click Apply Crop
    const applyCropButton = page.getByRole('button', { name: 'Apply Crop' });
    await expect(applyCropButton).toBeVisible({ timeout: 10000 });
    await applyCropButton.click();

    // After applying crop, the upload zone should show "Add another image (1/4)"
    const imageCounter = page.getByText(/Add another image \(1\/4\)/);
    await expect(imageCounter).toBeVisible();

    // Take screenshot for evidence
    await page.screenshot({
      path: path.join(testEvidencePath, '07-image-upload.png'),
      fullPage: true
    });
  });
});
