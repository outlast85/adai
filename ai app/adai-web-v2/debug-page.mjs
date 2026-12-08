import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  // Collect all console messages and errors
  const logs = [];
  page.on('console', msg => {
    logs.push(`[${msg.type()}] ${msg.text()}`);
  });
  page.on('pageerror', err => {
    logs.push(`[PAGE_ERROR] ${err.message}`);
  });

  console.log('Navigating to http://localhost:3000/step/1...');
  await page.goto('http://localhost:3000/step/1', { waitUntil: 'networkidle', timeout: 30000 });

  // Wait a bit for hydration
  await page.waitForTimeout(3000);

  // Check if buttons are clickable
  const buttons = await page.$$('button');
  console.log(`\nFound ${buttons.length} buttons on page`);

  for (const btn of buttons) {
    const text = await btn.textContent();
    const disabled = await btn.getAttribute('disabled');
    const visible = await btn.isVisible();
    console.log(`  Button: "${text?.trim()}" | disabled=${disabled} | visible=${visible}`);
  }

  // Try clicking a quick-select button
  const quickBtn = await page.$('button:has-text("Promote a Product")');
  if (quickBtn) {
    console.log('\nTrying to click "Promote a Product"...');
    try {
      await quickBtn.click({ timeout: 5000 });
      await page.waitForTimeout(2000);
      console.log('Click succeeded!');
    } catch (e) {
      console.log(`Click failed: ${e.message}`);
    }
  } else {
    console.log('\nCould not find "Promote a Product" button');
  }

  // Print console logs
  console.log(`\n--- Browser Console (${logs.length} messages) ---`);
  for (const log of logs) {
    console.log(log);
  }

  // Check for the debug error div
  const errorDiv = await page.$('#__debug_errors');
  if (errorDiv) {
    const errorText = await errorDiv.textContent();
    console.log(`\n--- DEBUG ERROR BAR ---\n${errorText}`);
  }

  await browser.close();
})();
