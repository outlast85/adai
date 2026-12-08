---
name: switch-ai
description: "Switch AI models for Abil, Bisli, and Carmen agents. Interactive menu lets you choose between cheap testing (gpt-4o-mini) or quality testing (gpt-5.2). Use when you want to change which AI model the agents use."
---

# Switch AI Model Skill

Interactively switch the AI models used by all three ADAI agents (Abil, Bisli, Carmen).

---

## The Job

Launch the interactive model switcher that lets you choose between:
- **💰 Cheap Testing** - gpt-4o-mini (fast, economical for development)
- **⭐ Quality Testing** - gpt-5.2 (highest quality available)

This updates all three agents at once.

---

## Execution

Run the interactive model switcher:

```bash
cd "C:\Users\g2a4l\adai\ai app\adai-web-v2" && npm run switch-model
```

**The script will:**
1. Show current model configuration
2. Present options:
   - Option 1: Cheap Testing (gpt-4o-mini)
   - Option 2: Quality Testing (gpt-5.2)
   - Option 3: Show all available models
   - Option 4: Cancel
3. Wait for user input (1-4)
4. Update all three agents to selected model
5. Remind user to restart dev server

---

## User Interaction

**After the menu appears, tell the user:**

"Please enter your choice:
- Type **1** for Cheap Testing (gpt-4o-mini) - saves money during development
- Type **2** for Quality Testing (gpt-5.2) - best quality for final testing
- Type **3** to see all available models
- Type **4** to cancel"

**After model switch completes:**

Remind the user: "⚠️ **Remember to restart your development server** for the changes to take effect!"

---

## What Gets Changed

All three agents are updated together:
- **Abil** (Creative Strategist) - Discovery conversations
- **Bisli** (Idea Generator) - Scenario generation
- **Carmen** (Production Creator) - Production prompts

The changes are saved to: `adai-web-v2/src/lib/config/ai-models.ts`

---

## Quick Reference

| Command | What it does |
|---------|--------------|
| Option 1 | All agents → gpt-4o-mini (cheap) |
| Option 2 | All agents → gpt-5.2 (quality) |
| Option 3 | Show all available models |
| Option 4 | Cancel without changes |

---

## Notes

- Changes persist across sessions
- Dev server restart required for changes to take effect
- You can also use direct commands:
  - `npm run model:4o-mini` - Cheap testing
  - `npm run model:5.2` - Quality testing
  - `npm run models` - Show current setup
