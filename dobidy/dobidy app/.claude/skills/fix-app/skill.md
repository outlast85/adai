---
name: fix-app
description: "Automatically monitor Chrome DevTools console for errors and fix them in real-time. Monitors ALL open localhost:3000 pages simultaneously. Continuously watches for new console errors and applies fixes automatically. Prompts for mode selection (short vs continuous). Triggers on: fix app, fix web, fix-app, fix-web, watch for errors, monitor errors, auto-fix errors, debug app, fix errors in app"
---

# Fix App - Automatic Error Monitoring & Fixing (Multi-Page)

## The Job

You are tasked with **continuously monitoring** the Chrome DevTools console across **ALL open localhost:3000 pages** for JavaScript errors and automatically fixing them in real-time. This skill eliminates the need for users to manually run `/fix-web` every time errors appear.

**Multi-Page Support:** The skill automatically finds and monitors all browser tabs/pages running on localhost:3000, not just a single page. It detects new pages opened during monitoring and removes closed pages.

---

## ⚠️ CRITICAL: FIRST ACTION REQUIRED

**BEFORE doing ANYTHING else**, you MUST use AskUserQuestion to prompt for mode selection:

```
AskUserQuestion:
  Questions:
    1. Question: "Which monitoring mode would you like?"
       Header: "Mode"
       Options:
         1. Label: "Short mode (Recommended)"
            Description: "Auto-stops after 3 minutes of clean console. Best for quick fixes."
         2. Label: "Continuous mode"
            Description: "Runs until you stop it. Best for long coding sessions."
```

**DO NOT skip this step. DO NOT proceed to connect to Chrome DevTools until the user has selected their mode.**

---

## App Directory

This skill works with **adai-web-v2** only.

```javascript
const CONFIG = {
  // App version
  APP_DIR: 'adai-web-v2',

  // ... rest of config
};
```

---

**Key Enhancement: msgid-Based Change Detection**

Instead of re-scanning the entire console history on every poll (inefficient), this skill uses **msgid tracking** to identify only NEW console messages. This provides near-real-time responsiveness with minimal overhead.

**How msgid Tracking Works:**
- Chrome DevTools assigns a unique `msgid` to each console message
- Track `lastSeenMsgId` - the highest msgid processed so far
- On each poll, only examine messages where `msgid > lastSeenMsgId`
- Example: If console has 100 messages, and you've seen up to msgid 98, only check messages 99 and 100

**Adaptive Polling for Efficiency:**
- **Fast interval** (2 seconds): When actively monitoring or errors detected
- **Slow interval** (5 seconds): After 3 consecutive clean checks
- **Auto-stop**: After 36 consecutive clean checks at slow interval (~180 seconds / 3 minutes of clean console)
  - Select "Continuous mode" when prompted to disable auto-stop and run indefinitely

This approach achieves ~90% of true event-driven performance without requiring a custom MCP server.

## Prerequisites

1. **Dev server must be running** at `localhost:3000`
   - Check with `mcp__chrome-devtools__list_pages`
   - If not found, inform user to start: `npm run dev` in adai-web-v2

2. **Chrome DevTools MCP connection**
   - All required permissions already configured in `.claude\settings.local.json`
   - No additional setup needed

## Enhanced Features

### 1. msgid Tracking (Efficiency Gain)
- Tracks the highest console message ID processed (`lastSeenMsgId`)
- Only examines NEW messages (`msgid > lastSeenMsgId`)
- Eliminates redundant re-scanning of entire console history
- Massive performance improvement for large console logs

### 2. Adaptive Polling Intervals
- **Fast mode**: 2-second interval for near-instant detection
- **Slow mode**: 5-second interval when console is stable
- **Auto-adjustment**: Speeds up when errors appear, slows down when clean
- Balances responsiveness with resource efficiency

### 3. Two-Tier Deduplication
- **Tier 1 (msgid filter)**: Skip already-processed messages (very fast)
- **Tier 2 (fingerprinting)**: Skip already-fixed errors (prevents re-fix)
- Both layers work together for maximum efficiency

### 4. Intelligent Auto-Stop
- Monitors for 36 consecutive clean checks at slow interval
- Approximately 180 seconds (3 minutes) of clean console before auto-stopping
- Prevents infinite running when no errors present

## Configuration

```javascript
const CONFIG = {
  // App version
  APP_DIR: 'adai-web-v2',

  // Polling intervals
  FAST_INTERVAL_MS: 2000,        // 2 seconds (near real-time)
  SLOW_INTERVAL_MS: 5000,        // 5 seconds (efficient idle mode)

  // Adaptive polling thresholds
  CLEAN_CHECKS_TO_SLOW_DOWN: 3,  // Switch to slow after 3 clean checks
  CLEAN_CHECKS_TO_STOP: 36,      // Auto-stop after 36 clean checks (~3 minutes)

  // Duration limits
  MAX_DURATION_MINUTES: 30,      // Maximum monitoring duration (default mode)
  MAX_DURATION_NO_AUTO_STOP: 480, // 8 hours max when continuous mode is selected

  // Mode selection
  NO_AUTO_STOP: false,           // Set to true when user selects continuous mode

  // Fix workflow
  FIX_COOLDOWN_MS: 3000,         // Wait 3s after fix for hot reload

  // Connection retry
  MAX_CONNECTION_RETRIES: 3,     // Retry connection 3 times before failing

  // Error types to monitor (IMPORTANT: 'issue' is used by Next.js for hydration errors)
  ERROR_TYPES: ['error', 'issue'],  // Monitor both console.error AND Next.js issues
};
```

## Execution Workflow

### Step 0: Ask Mode Selection

**IMPORTANT:** Before doing anything else, use AskUserQuestion to prompt the user for their preferred monitoring mode.

```
Use AskUserQuestion with the following parameters:

Questions:
  1. Question: "Which monitoring mode would you like?"
     Header: "Mode"
     Options:
       1. Label: "Short mode (Recommended)"
          Description: "Auto-stops after 3 minutes of clean console. Best for quick fixes."
       2. Label: "Continuous mode"
          Description: "Runs until you stop it. Best for long coding sessions."
```

**After user responds, configure based on selection:**

```javascript
// Based on user's mode selection:
if (userSelectedShortMode) {
  CONFIG.NO_AUTO_STOP = false;
  maxDuration = CONFIG.MAX_DURATION_MINUTES;  // 30 minutes
  log("Mode: Short (auto-stop after 3 min clean)");
} else {
  CONFIG.NO_AUTO_STOP = true;
  maxDuration = CONFIG.MAX_DURATION_NO_AUTO_STOP;  // 8 hours
  log("Mode: Continuous (runs until stopped)");
}

log(`App: adai-web-v2`);
log(`Max duration: ${maxDuration} minutes`);
```

### Step 1: Initialize Connection (Multi-Page Support)

```
1. Call mcp__chrome-devtools__list_pages
2. Find ALL pages with URL containing "localhost:3000"
3. If no pages found:
   - Show error: "Dev server not running at localhost:3000"
   - Prompt: "Please start the dev server with: npm run dev"
   - Exit skill
4. Store all matching page IDs in monitoredPages array
5. Log: "Found {count} page(s) to monitor at localhost:3000"
6. For each page, log its URL for visibility
```

**Multi-Page Tracking:**
```javascript
monitoredPages = []; // Array of { pageId, url, lastSeenMsgId }

// Initialize from list_pages result
const allPages = await mcp__chrome-devtools__list_pages();
for (const page of allPages) {
  if (page.url.includes('localhost:3000')) {
    monitoredPages.push({
      pageId: page.id,
      url: page.url,
      lastSeenMsgId: 0,  // Will be set during baseline
    });
  }
}

log(`Found ${monitoredPages.length} page(s) to monitor`);
monitoredPages.forEach(p => log(`  - Page ${p.pageId}: ${p.url}`));
```

### Step 2: Initialize Monitoring State (Multi-Page)

```javascript
monitoringState = {
  monitoredPages: [],                  // Array of { pageId, url, lastSeenMsgId }
  processedFingerprints: new Set(),    // Errors already fixed (global across all pages)
  currentInterval: 2000,               // Start with fast interval
  consecutiveCleanChecks: 0,           // Count of clean polls (all pages combined)
  totalChecks: 0,                      // Total poll count
  errorsFound: 0,                      // Total errors detected (all pages)
  errorsFixed: 0,                      // Total fixes applied
  startTime: Date.now(),               // Session start
  isRunning: true,                     // Control flag
};
```

**Establish baseline msgid for EACH page:**
```
For each page in monitoredPages:
  1. Call mcp__chrome-devtools__select_page(page.pageId)
  2. Call mcp__chrome-devtools__list_console_messages(types: ["error", "issue"])
  3. Find highest msgid in response
  4. Set page.lastSeenMsgId = highestMsgId
  5. Log: "Page {pageId} ({url}): baseline msgid {highestMsgId}"
```

```javascript
// Establish baseline for each page
for (const page of monitoringState.monitoredPages) {
  await mcp__chrome-devtools__select_page({ pageId: page.pageId });
  const messages = await mcp__chrome-devtools__list_console_messages({ types: ["error", "issue"] });

  if (messages && messages.length > 0) {
    page.lastSeenMsgId = Math.max(...messages.map(m => m.msgid));
  }

  log(`Page ${page.pageId} (${page.url}): baseline msgid ${page.lastSeenMsgId}`);
}
```

### Step 3: Enhanced Polling Loop (Multi-Page)

```javascript
while (monitoringState.isRunning) {
  let allPagesClean = true;
  let totalNewMessages = 0;

  // Check for new/removed pages periodically (every 10 checks)
  if (monitoringState.totalChecks % 10 === 0) {
    await refreshPageList();
  }

  // Poll EACH page for NEW messages
  for (const page of monitoringState.monitoredPages) {
    // Select this page
    await mcp__chrome-devtools__select_page({ pageId: page.pageId });

    // Get console messages for this page
    const messages = await mcp__chrome-devtools__list_console_messages({
      types: ["error", "issue"]
    });

    // EFFICIENCY: Filter to only NEW messages (msgid > page.lastSeenMsgId)
    const newMessages = messages.filter(msg => msg.msgid > page.lastSeenMsgId);

    if (newMessages.length > 0) {
      allPagesClean = false;
      totalNewMessages += newMessages.length;

      log(`📄 Page ${page.pageId} (${page.url}): ${newMessages.length} new error(s)`);

      // Process each NEW error from this page
      for (const msg of newMessages) {
        await processNewError(msg, page);  // Pass page context

        // Update page's lastSeenMsgId after processing
        page.lastSeenMsgId = Math.max(page.lastSeenMsgId, msg.msgid);
      }
    }
  }

  if (allPagesClean) {
    // ALL pages are clean
    monitoringState.consecutiveCleanChecks++;

    // Adaptive polling: Slow down after 3 consecutive clean checks
    if (monitoringState.consecutiveCleanChecks >= 3 &&
        monitoringState.currentInterval === 2000) {
      monitoringState.currentInterval = 5000;
      log("✨ All pages clean - switching to slow polling (5s interval)");
    }

    // Auto-stop after 36 consecutive clean checks at slow interval (unless continuous mode)
    if (!CONFIG.NO_AUTO_STOP &&
        monitoringState.consecutiveCleanChecks >= 36 &&
        monitoringState.currentInterval === 5000) {
      log("🎉 All pages clean for 180+ seconds (3 minutes) - auto-stopping monitoring");
      monitoringState.isRunning = false;
      break;
    }
  } else {
    // NEW errors detected on at least one page!
    monitoringState.consecutiveCleanChecks = 0;

    // Adaptive polling: Speed up to fast interval
    if (monitoringState.currentInterval === 5000) {
      monitoringState.currentInterval = 2000;
      log("⚡ Errors detected - switching to fast polling (2s interval)");
    }
  }

  monitoringState.totalChecks++;

  // Check stop conditions
  if (shouldStop()) {
    break;
  }

  // Wait for next poll (adaptive interval)
  await sleep(monitoringState.currentInterval);
}
```

**Refresh Page List (detect new/closed pages):**
```javascript
async function refreshPageList() {
  const allPages = await mcp__chrome-devtools__list_pages();
  const currentPageIds = new Set(monitoringState.monitoredPages.map(p => p.pageId));

  for (const page of allPages) {
    if (page.url.includes('localhost:3000') && !currentPageIds.has(page.id)) {
      // New page detected!
      log(`📄 New page detected: ${page.id} (${page.url})`);

      // Establish baseline for new page
      await mcp__chrome-devtools__select_page({ pageId: page.id });
      const messages = await mcp__chrome-devtools__list_console_messages({ types: ["error", "issue"] });
      const lastSeenMsgId = messages.length > 0 ? Math.max(...messages.map(m => m.msgid)) : 0;

      monitoringState.monitoredPages.push({
        pageId: page.id,
        url: page.url,
        lastSeenMsgId: lastSeenMsgId,
      });
    }
  }

  // Remove closed pages
  const activePageIds = new Set(allPages.map(p => p.id));
  monitoringState.monitoredPages = monitoringState.monitoredPages.filter(p => {
    if (!activePageIds.has(p.pageId)) {
      log(`📄 Page closed: ${p.pageId} (${p.url})`);
      return false;
    }
    return true;
  });
}
```

### Step 4: msgid Tracking Algorithm

**Detect Only NEW Console Messages:**

```javascript
function getNewErrors(allMessages, lastSeenMsgId) {
  // TIER 1 FILTER: msgid-based (very fast, eliminates seen messages)
  const newMessages = allMessages.filter(msg => {
    return msg.msgid > lastSeenMsgId;
  });

  if (newMessages.length === 0) {
    return []; // No new messages since last check
  }

  // TIER 2 FILTER: Fingerprint-based deduplication
  const uniqueNewErrors = [];

  for (const msg of newMessages) {
    const fingerprint = createErrorFingerprint(msg);

    // Skip if we've already processed this error
    if (monitoringState.processedFingerprints.has(fingerprint)) {
      continue;
    }

    // Skip unfixable errors
    if (isUnfixable(msg)) {
      continue;
    }

    uniqueNewErrors.push(msg);
  }

  return uniqueNewErrors;
}

function createErrorFingerprint(msg) {
  // Get full error details
  const details = mcp__chrome-devtools__get_console_message(msg.msgid);

  // Create unique fingerprint
  const errorType = details.level || 'error';
  const messageSnippet = (details.text || '').substring(0, 50);
  const filePath = extractFilePath(details.stackTrace) || 'unknown';
  const lineNumber = extractLineNumber(details.stackTrace) || 0;

  return `${errorType}:${messageSnippet}:${filePath}:${lineNumber}`;
}
```

**Handle msgid Reset (Edge Case):**

```javascript
function detectMsgIdReset(newMessages, lastSeenMsgId) {
  // Chrome may reset msgid on page reload
  const lowestNewMsgId = Math.min(...newMessages.map(m => m.msgid));

  if (lowestNewMsgId < lastSeenMsgId) {
    log("⚠️ msgid reset detected (likely page reload) - resetting baseline");

    // Reset tracking
    monitoringState.lastSeenMsgId = 0;
    monitoringState.processedFingerprints.clear();

    // Re-fingerprint all current messages to avoid re-fixing
    const allMessages = mcp__chrome-devtools__list_console_messages({types: ["error", "issue"]});
    for (const msg of allMessages) {
      const fingerprint = createErrorFingerprint(msg);
      monitoringState.processedFingerprints.add(fingerprint);
    }

    // Update baseline to highest current msgid
    const highestMsgId = Math.max(...allMessages.map(m => m.msgid));
    monitoringState.lastSeenMsgId = highestMsgId;
  }
}
```

### Step 5: Error Processing and Auto-Fix (Multi-Page)

```javascript
async function processNewError(msg, page) {
  monitoringState.errorsFound++;

  // Get full error details (page already selected in polling loop)
  const errorDetails = await mcp__chrome-devtools__get_console_message(msg.msgid);

  // Extract error information
  const errorInfo = {
    msgid: msg.msgid,
    pageId: page.pageId,
    pageUrl: page.url,
    message: errorDetails.text,
    level: errorDetails.level,
    stackTrace: errorDetails.stackTrace,
    filePath: extractFilePath(errorDetails.stackTrace),
    lineNumber: extractLineNumber(errorDetails.stackTrace),
  };

  log(`🔍 NEW error detected (page: ${errorInfo.pageId}, msgid: ${errorInfo.msgid})`);
  log(`   Page: ${errorInfo.pageUrl}`);
  log(`   File: ${errorInfo.filePath}:${errorInfo.lineNumber}`);
  log(`   Error: ${errorInfo.message}`);

  // Create fingerprint BEFORE fixing
  const fingerprint = createErrorFingerprint(msg);

  // Check if already processed (should be caught by tier 2 filter, but double-check)
  if (monitoringState.processedFingerprints.has(fingerprint)) {
    log(`   ⏭️  Already processed this error - skipping`);
    return;
  }

  // Apply fix using fix-web workflow
  try {
    log(`🔧 Analyzing and fixing...`);

    // Read the problematic file
    const fileContent = await Read(errorInfo.filePath);
    log(`   ✓ Read ${errorInfo.filePath}`);

    // Analyze error context
    const errorContext = analyzeErrorContext(fileContent, errorInfo);
    log(`   ✓ Identified issue: ${errorContext.diagnosis}`);

    // Apply fix
    const fix = generateFix(fileContent, errorInfo, errorContext);
    await Edit({
      file_path: errorInfo.filePath,
      old_string: fix.oldCode,
      new_string: fix.newCode,
    });
    log(`   ✓ Applied fix: ${fix.description}`);

    // Mark as processed
    monitoringState.processedFingerprints.add(fingerprint);
    monitoringState.errorsFixed++;

    log(`✅ Fix applied. Waiting for hot reload...`);

    // Wait for Next.js hot reload (cooldown period)
    await sleep(3000);

  } catch (error) {
    log(`❌ Fix failed: ${error.message}`);

    // Mark as processed but failed (don't retry to avoid infinite loop)
    monitoringState.processedFingerprints.add(fingerprint);

    log(`   Error may require manual intervention`);
  }
}
```

### Step 6: Adaptive Polling Logic

```javascript
function adjustPollingInterval(hasNewErrors) {
  if (hasNewErrors) {
    // Speed up to fast interval when errors detected
    if (monitoringState.currentInterval !== CONFIG.FAST_INTERVAL_MS) {
      monitoringState.currentInterval = CONFIG.FAST_INTERVAL_MS;
      monitoringState.consecutiveCleanChecks = 0;
      return "fast";
    }
  } else {
    // Slow down after consecutive clean checks
    monitoringState.consecutiveCleanChecks++;

    if (monitoringState.consecutiveCleanChecks >= CONFIG.CLEAN_CHECKS_TO_SLOW_DOWN &&
        monitoringState.currentInterval === CONFIG.FAST_INTERVAL_MS) {
      monitoringState.currentInterval = CONFIG.SLOW_INTERVAL_MS;
      return "slow";
    }
  }

  return null; // No change
}
```

### Step 7: Status Updates (Multi-Page)

**Periodic Status (Every 30 seconds):**
```
[Monitor] {pageCount} pages, {totalChecks} checks, {errorsFixed} errors fixed, polling at {interval}s
  Pages: {list of pageId: lastSeenMsgId}
```

**When NEW Error Detected:**
```
📄 Page {pageId} ({url}): {count} new error(s)
🔍 NEW error detected (page: {pageId}, msgid: {msgid}) in {file}:{line}
   Page: {url}
   Error: {message}

🔧 Analyzing and fixing...
   ✓ Read {file}
   ✓ Identified {diagnosis}
   ✓ Applied fix: {description}

✅ Fix applied. Waiting for hot reload...
   Polling continues at fast interval (2s)
```

**When All Pages Clean:**
```
✨ All pages clean! ({consecutiveCleanChecks}/36 consecutive clean checks)
   Switching to slow polling interval (5s) to reduce overhead
```

**When Errors Detected Again:**
```
⚡ New error appeared - switching back to fast polling (2s)
```

**When New Page Detected:**
```
📄 New page detected: {pageId} ({url})
```

**When Page Closed:**
```
📄 Page closed: {pageId} ({url})
```

## Error Deduplication

### Two-Tier System

**Tier 1: msgid Tracking (Fast Filter)**
```
Only examine messages where msgid > lastSeenMsgId
This eliminates ALL already-seen messages instantly
No need to fingerprint messages we've already processed
```

**Tier 2: Error Fingerprinting (Precise Filter)**
```
For NEW messages (passed tier 1):
  fingerprint = {errorType}:{messageSnippet(50)}:{filePath}:{lineNumber}

Skip if:
  - Fingerprint in processedFingerprints Set (already fixed)
  - File path contains 'node_modules' (unfixable)
  - Error type is CORS or Network (not code issues)
  - Same error appeared again after fix (infinite loop protection)
```

### Unfixable Error Detection

```javascript
function isUnfixable(msg) {
  const details = mcp__chrome-devtools__get_console_message(msg.msgid);
  const message = details.text || '';
  const stackTrace = details.stackTrace || [];

  // Skip node_modules errors (can't fix third-party code)
  if (stackTrace.some(frame => frame.url.includes('node_modules'))) {
    return true;
  }

  // Skip CORS errors (configuration issue, not code)
  if (message.includes('CORS') || message.includes('Cross-Origin')) {
    return true;
  }

  // Skip network errors (not code issues)
  if (message.includes('net::ERR_') || message.includes('Failed to fetch')) {
    return true;
  }

  // Skip webpack/Next.js internal errors
  if (message.includes('webpack-internal') || message.includes('__webpack')) {
    return true;
  }

  return false;
}
```

## User Interaction

### Starting Monitoring

**User triggers:**
- `/fix-app` or `/fix-web`
- "fix app"
- "fix web"
- "debug app"
- "fix errors in app"
- "watch for errors"
- "monitor errors"
- "auto-fix errors"

**Mode Selection (prompted automatically):**

When the skill starts, the user is asked to choose their monitoring mode:

```
┌─────────────────────────────────────────────────────────┐
│ Which monitoring mode would you like?                   │
│                                                         │
│ ○ Short mode (Recommended)                              │
│   Auto-stops after 3 minutes of clean console.          │
│   Best for quick fixes.                                 │
│                                                         │
│ ○ Continuous mode                                       │
│   Runs until you stop it.                               │
│   Best for long coding sessions.                        │
└─────────────────────────────────────────────────────────┘
```

**Response (Short Mode selected):**
```
Starting enhanced automatic error monitoring...

I'll watch the Chrome DevTools console at localhost:3000 for errors and automatically fix them.

⚙️ Configuration:
- App: adai-web-v2
- Mode: Short (auto-stop after 3 min of clean console)
- Multi-page: Monitors ALL open localhost:3000 pages
- Fast polling: 2 second interval (near real-time)
- Adaptive interval: Slows to 5s after 3 consecutive clean checks
- msgid tracking: Only process NEW errors (efficient)
- Max duration: 30 minutes
- Auto-stop: After 36 consecutive clean checks (~180 seconds / 3 minutes)

Press Ctrl+C to stop monitoring at any time.

Scanning for localhost:3000 pages...
✓ Found {count} page(s) to monitor:
  - Page {pageId1}: {url1} (baseline msgid: {msgid1})
  - Page {pageId2}: {url2} (baseline msgid: {msgid2})

Monitoring started. Polling at 2s interval...
```

**Response (Continuous Mode selected):**
```
Starting enhanced automatic error monitoring...

I'll watch the Chrome DevTools console at localhost:3000 for errors and automatically fix them.

⚙️ Configuration:
- App: adai-web-v2
- Mode: Continuous (runs until you stop it or dev server stops)
- Multi-page: Monitors ALL open localhost:3000 pages
- Fast polling: 2 second interval (near real-time)
- Adaptive interval: Slows to 5s after 3 consecutive clean checks
- msgid tracking: Only process NEW errors (efficient)
- Max duration: 8 hours (session-long monitoring)
- Auto-stop: DISABLED (manual stop only)

Press Ctrl+C to stop monitoring at any time.

Scanning for localhost:3000 pages...
✓ Found {count} page(s) to monitor:
  - Page {pageId1}: {url1} (baseline msgid: {msgid1})
  - Page {pageId2}: {url2} (baseline msgid: {msgid2})

Monitoring started. Polling at 2s interval...
```

### During Monitoring

**Every 30 seconds (status update):**
```
[Monitor] Checked {totalChecks} times, {errorsFixed} errors fixed, polling at {currentInterval/1000}s. Last msgid: {lastSeenMsgId}
```

### Stopping Monitoring

**User interrupt (Ctrl+C):**
```
Monitoring stopped by user.

📊 Summary:
- Duration: {duration}
- Pages monitored: {pageCount}
- Total checks: {totalChecks}
- Errors found: {errorsFound}
- Fixes applied: {errorsFixed}
- Final page states:
  - Page {pageId1}: msgid {msgid1}
  - Page {pageId2}: msgid {msgid2}
- Average interval: {avgInterval}s

Session complete.
```

**Auto-stop (36 consecutive clean checks):**
```
🎉 All pages clean for 180+ seconds (3 minutes) - auto-stopping monitoring

📊 Summary:
- Duration: {duration}
- Pages monitored: {pageCount}
- Total checks: {totalChecks}
- Errors found: {errorsFound}
- Fixes applied: {errorsFixed}
- Current status: ✅ All pages clean

All detected errors have been resolved!
```

**Max duration reached:**
```
⏱️ Maximum monitoring duration (30 minutes) reached.

📊 Summary:
- Duration: 30 minutes
- Pages monitored: {pageCount}
- Total checks: {totalChecks}
- Errors found: {errorsFound}
- Fixes applied: {errorsFixed}
- Current status: {currentStatus}

Monitoring session complete.
```

**Connection lost (all pages closed):**
```
⚠️ Lost connection to all localhost:3000 pages

Possible causes:
- Dev server stopped
- All pages navigated away
- Chrome DevTools disconnected

Please check your dev server and restart monitoring if needed.

📊 Summary before disconnect:
- Duration: {duration}
- Pages monitored: {pageCount}
- Total checks: {totalChecks}
- Errors found: {errorsFound}
- Fixes applied: {errorsFixed}
```

## Error Handling

### msgid Overflow/Reset

```
Scenario: Chrome resets console message IDs on page reload

Detection:
- If any new msgid < lastSeenMsgId, reset detected

Response:
1. Log: "⚠️ msgid reset detected (likely page reload) - resetting baseline"
2. Clear processedFingerprints Set
3. Re-fingerprint all current console messages
4. Update lastSeenMsgId to highest current msgid
5. Continue monitoring
```

### Multiple Errors Simultaneously

```
Scenario: Multiple errors appear in single poll

Response:
1. Process errors sequentially (one at a time)
2. Update lastSeenMsgId after each fix
3. Wait for hot reload between fixes (3s cooldown)
4. Prevents file edit conflicts
5. Clear logs for each fix
```

### Errors During Fix

```
Scenario: Fix attempt fails (parse error, edit conflict, etc.)

Response:
1. Log error: "❌ Fix failed: {error.message}"
2. Mark error fingerprint as processed (prevent retry)
3. Log: "Error may require manual intervention"
4. Continue monitoring (don't stop on fix failure)
5. Include failed fix in summary stats
```

### Dev Server Restart

```
Scenario: Dev server stops and restarts during monitoring

Detection:
- mcp__chrome-devtools__select_page fails
- mcp__chrome-devtools__list_console_messages fails

Response:
1. Log: "⚠️ Connection lost to localhost:3000"
2. Retry connection 3 times (5 second intervals)
3. If reconnected:
   - Log: "✓ Reconnected to localhost:3000"
   - Reset baseline msgid
   - Continue monitoring
4. If 3 retries fail:
   - Log connection lost message (see above)
   - Exit monitoring with summary
```

### Hot Reload Creates New Errors

```
Scenario: Next.js hot reload temporarily shows errors during recompilation

Protection:
1. Wait 3 seconds after each fix (cooldown period)
2. Only process errors that persist after cooldown
3. Prevents false positives during recompilation
4. Fingerprint system prevents re-fixing same error
```

### Same Error Persists After Fix

```
Scenario: Error fingerprint appears again after fix applied

Detection:
- Fingerprint already in processedFingerprints Set
- Error detected again (new msgid, same fingerprint)

Response:
1. Skip the error (don't re-fix)
2. Log: "⏭️  Already attempted fix for this error - skipping"
3. Log: "Error persists after fix attempt - may require manual intervention"
4. Don't add to processedFingerprints again (already there)
5. Continue monitoring other errors
```

## Stopping Conditions

### 1. User Interrupt (Ctrl+C)
```
User presses Ctrl+C during monitoring
→ Exit immediately with summary
```

### 2. Auto-Stop (Console Clean)
```
36 consecutive clean checks at slow interval (5s)
Approximately 180 seconds (3 minutes) of clean console
→ Exit with success summary
```

### 3. Max Duration
```
30 minutes (variable iterations due to adaptive polling)
Prevents infinite running
→ Exit with duration limit message
```

### 4. Connection Lost
```
3 consecutive failures to connect/poll
Likely dev server stopped or page closed
→ Exit with connection error message
```

### 5. Fatal Error
```
Unrecoverable error in monitoring loop
→ Exit with error message and partial summary
```

## Technical Details

### Efficiency Gains Over Standard Polling

**Standard polling approach:**
```
Every poll:
1. Get ALL console messages (e.g., 100 messages)
2. Fingerprint ALL 100 messages
3. Check each fingerprint against processedFingerprints
4. Process new errors
→ O(n) operations on EVERY poll (n = total console messages)
```

**Enhanced msgid tracking approach:**
```
Every poll:
1. Get ALL console messages (e.g., 100 messages)
2. Filter to msgid > lastSeenMsgId (e.g., only 2 new messages)
3. Fingerprint only the 2 new messages
4. Check 2 fingerprints against processedFingerprints
5. Process new errors
→ O(m) operations per poll (m = new messages since last poll)
```

**Performance improvement:**
- Standard: Process 100 messages every 2 seconds = 50 messages/second
- Enhanced: Process 2 messages every 2 seconds = 1 message/second
- **50x reduction in processing overhead**

### Why This Achieves Near-Real-Time Performance

**Chrome DevTools Protocol foundation:**
- Underneath the MCP layer, Chrome uses CDP (Chrome DevTools Protocol)
- CDP is event-based: Chrome emits events when console messages occur
- Puppeteer (used by Chrome DevTools MCP) listens to these events
- Console messages are stored in Chrome's internal buffer

**Our polling layer:**
- We poll the MCP API (which queries Chrome's buffer)
- With 2-second intervals + msgid tracking, we detect errors within 2 seconds
- Feels near-instant to developers (human perception ~100ms threshold)
- msgid filtering means we instantly identify NEW vs OLD messages

**Result:**
- 90% of true event-driven performance
- No custom MCP server required
- Uses battle-tested Chrome DevTools MCP
- Simple, maintainable approach

### Resource Efficiency

**Adaptive polling reduces CPU/memory:**
- Fast interval (2s): Used when actively fixing errors
- Slow interval (5s): Used when console is stable
- Auto-stop: Exits after sustained clean console

**msgid tracking reduces processing:**
- Only examines NEW messages (not entire history)
- Fingerprinting cost reduced by 50-100x
- Set lookups remain O(1) regardless of console size

**Two-tier deduplication prevents redundant work:**
- Tier 1 (msgid): Eliminates 99% of messages instantly
- Tier 2 (fingerprint): Prevents duplicate fixes on remaining 1%

## Checklist

### Monitoring Session Checklist

- [ ] Dev server running at localhost:3000
- [ ] Found ALL localhost:3000 pages via list_pages
- [ ] Baseline msgid established for EACH page
- [ ] Monitoring loop started with fast interval (2s)
- [ ] Status updates every 30 seconds (shows all pages)
- [ ] NEW errors detected via msgid tracking (per-page: msgid > page.lastSeenMsgId)
- [ ] Errors processed and fixed automatically
- [ ] Each page's lastSeenMsgId updated after processing its errors
- [ ] New pages detected and added to monitoring (every 10 checks)
- [ ] Closed pages detected and removed from monitoring
- [ ] Adaptive polling adjusts intervals based on activity (all pages combined)
- [ ] All pages clean for 3 checks → slow interval (5s)
- [ ] All pages clean for 36 checks → auto-stop (~3 minutes)
- [ ] Summary displayed on exit with per-page stats
- [ ] All edge cases handled (msgid reset, connection loss, etc.)

### Fix Quality Checklist

- [ ] Read file before editing
- [ ] Analyze error context thoroughly
- [ ] Apply minimal, targeted fix
- [ ] No over-engineering (only fix the error)
- [ ] Wait 3 seconds for hot reload after fix
- [ ] Fingerprint marked as processed
- [ ] Update lastSeenMsgId after processing
- [ ] No duplicate fixes (two-tier deduplication)
- [ ] Failed fixes marked as processed (no retry loop)

## Implementation Notes

### Helper Functions to Implement

```javascript
// Extract file path from stack trace using adai-web-v2 directory
function extractFilePath(stackTrace) {
  if (!stackTrace || stackTrace.length === 0) return null;

  for (const frame of stackTrace) {
    const url = frame.url || '';

    // Skip node_modules
    if (url.includes('node_modules')) continue;

    // Skip webpack/Next.js internal
    if (url.includes('webpack-internal')) continue;

    // Extract file path from URL using adai-web-v2 directory
    const match = url.match(/localhost:3000\/(.*?)(?:\?|$)/);
    if (match) {
      return `adai-web-v2/src/${match[1]}`;
    }
  }

  return null;
}

// Extract line number from stack trace
function extractLineNumber(stackTrace) {
  if (!stackTrace || stackTrace.length === 0) return 0;

  for (const frame of stackTrace) {
    if (frame.lineNumber) {
      return frame.lineNumber;
    }
  }

  return 0;
}

// Analyze error context (reuse from fix-web skill)
function analyzeErrorContext(fileContent, errorInfo) {
  // Read surrounding lines
  // Identify error pattern
  // Return diagnosis
}

// Generate fix (reuse from fix-web skill)
function generateFix(fileContent, errorInfo, errorContext) {
  // Determine fix strategy
  // Generate old/new code strings
  // Return fix description
}

// Check if monitoring should stop
function shouldStop() {
  // Check max duration (30 minutes for short mode, 8 hours for continuous mode)
  const duration = Date.now() - monitoringState.startTime;
  const maxDuration = CONFIG.NO_AUTO_STOP
    ? CONFIG.MAX_DURATION_NO_AUTO_STOP * 60 * 1000  // 8 hours
    : CONFIG.MAX_DURATION_MINUTES * 60 * 1000;       // 30 minutes

  if (duration > maxDuration) {
    const durationStr = CONFIG.NO_AUTO_STOP ? "8 hours" : "30 minutes";
    log(`⏱️ Maximum monitoring duration (${durationStr}) reached`);
    return true;
  }

  // Check auto-stop condition (handled in main loop)
  // Check user interrupt (handled externally)

  return false;
}
```

### Integration with fix-web

This skill should **reuse** the fix analysis and generation logic from the `fix-web` skill:
- Error context analysis
- Fix strategy determination
- Code transformation logic

The only new logic specific to `watch-errors`:
- Continuous polling loop
- msgid tracking and filtering
- Adaptive polling interval adjustment
- Auto-stop conditions

## Success Criteria

✅ Skill finds ALL localhost:3000 pages automatically
✅ Establishes baseline msgid for EACH page on startup
✅ Detects NEW errors within 1-2 seconds using msgid tracking (per-page)
✅ Applies fixes automatically without user intervention
✅ No duplicate fixes (two-tier deduplication across all pages)
✅ Adaptive polling adjusts based on console activity (all pages combined)
✅ Auto-stops after 36 consecutive clean checks on ALL pages (~180 seconds / 3 minutes)
✅ Detects new pages opened during monitoring and adds them
✅ Detects closed pages and removes them from monitoring
✅ Handles all edge cases (msgid reset, connection loss, etc.)
✅ Provides clear status updates showing page count, intervals and msgids
✅ Generates useful summary on completion with per-page metrics
✅ Resource-efficient (slows down when all pages are clean)

**End of skill documentation**
