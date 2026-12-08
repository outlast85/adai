---
name: mock-mode
description: "Toggle video generation demo mode on/off. Use when you want to switch between real Kling AI video generation and mock demo videos."
---

# Mock Mode Toggle Skill

Toggle demo mode for video generation between real Kling AI and mock sample videos.

---

## The Job

1. Read current `.env.local` to check mock mode state
2. Toggle both `USE_MOCK_VIDEOS` and `NEXT_PUBLIC_USE_MOCK_VIDEOS`
3. Report the new state to user
4. Remind to restart dev server

---

## Execution

### Step 1: Read Current State
Read `C:\Users\g2a4l\adai\ai app\adai-web-v2\.env.local` and find the current values of:
- `USE_MOCK_VIDEOS`
- `NEXT_PUBLIC_USE_MOCK_VIDEOS`

### Step 2: Toggle Values
Use the Edit tool to change both values:
- If currently `true` -> change to `false` (enable real video generation)
- If currently `false` -> change to `true` (enable demo mode)

### Step 3: Report Result
Tell the user:
- **If turned OFF:** "Mock mode disabled. Real Kling AI video generation is now active."
- **If turned ON:** "Mock mode enabled. Using sample demo videos."

Add reminder: "Restart the dev server (`npm run dev`) for changes to take effect."

---

## Notes
- Both env vars must stay in sync
- Requires dev server restart to take effect
