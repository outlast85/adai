# AI Model Switching Guide

This guide explains how to easily switch OpenAI models for ADAI's three agents: **Abil**, **Bisli**, and **Carmen**.

## Quick Start

### Interactive Mode (Recommended)
```bash
npm run switch-model
```
You'll be prompted to choose:
- **💰 Cheap Testing** - gpt-4o-mini (fast and economical)
- **⭐ Quality Testing** - gpt-4o (best balance)

This updates **all three agents** (Abil, Bisli, Carmen) at once.

### View Current Models
```bash
npm run models
```

### Direct Switch (All Agents)
```bash
npm run switch-model gpt-4o-mini    # All agents to mini
```

### Switch Individual Agent
```bash
npm run switch-model abil gpt-4o-mini
npm run switch-model bisli o1-preview
npm run switch-model carmen gpt-4o
```

## Quick Shortcuts

For common model switches, use these shortcuts:

```bash
npm run model:4o          # Switch all to gpt-4o
npm run model:4o-mini     # Switch all to gpt-4o-mini
npm run model:o1          # Switch all to o1-preview
npm run model:o1-mini     # Switch all to o1-mini
```

## Available Models

- **gpt-4o** (default) - Best balance of quality and speed
- **gpt-4o-mini** - Faster, lower cost
- **gpt-4-turbo** - Previous generation
- **gpt-4-turbo-preview** - Earlier preview version
- **gpt-4** - Original GPT-4
- **gpt-3.5-turbo** - Fastest, most economical
- **o1-preview** - Advanced reasoning (slower, more expensive)
- **o1-mini** - Faster reasoning model

## The Three Agents

### Abil (Creative Strategist)
- **Role**: Conducts discovery conversations with clients
- **File**: `src/services/chat-service.ts`
- **Default**: `gpt-4o`
- **Best for**: Client-facing conversations, empathy, flexibility

### Bisli (Idea Generator)
- **Role**: Generates 3 video ad scenarios
- **File**: `src/services/scenario-service.ts`
- **Default**: `gpt-4o`
- **Best for**: Creative generation, following word count constraints

### Carmen (Production Creator)
- **Role**: Creates cinematic production prompts
- **File**: `src/services/production-service.ts`
- **Default**: `gpt-4o`
- **Best for**: Precise constraint following (character limits)

## Architecture

### Centralized Configuration
All model settings are managed in a single file:
- **File**: `src/lib/config/ai-models.ts`
- **Exports**: `AI_MODELS` object with model names for each agent
- **Function**: `getAgentModel(agent)` - Returns current model for an agent

### CLI Tool
The switching tool is a Node.js script:
- **File**: `scripts/switch-model.js`
- **Actions**:
  - Shows current models
  - Updates all agents at once
  - Updates individual agents
  - Validates model names

## Interactive Mode Details

When you run `npm run switch-model` with no arguments, you get an interactive menu:

```
🤖 ADAI Model Switcher - Interactive Mode

📊 Current configuration:
  Abil:   gpt-4o
  Bisli:  gpt-4o
  Carmen: gpt-4o

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Choose a preset to apply to ALL agents:

  1) 💰 Cheap Testing
     → gpt-4o-mini (fast, economical for development)

  2) ⭐ Quality Testing
     → gpt-4o (best balance of quality and speed)

  3) Show available models
  4) Cancel

Enter your choice (1-4):
```

**Option 1** - Sets all agents to `gpt-4o-mini` for economical testing
**Option 2** - Sets all agents to `gpt-4o` for quality testing
**Option 3** - Shows list of all available models
**Option 4** - Cancels without making changes

## Examples

### Testing with Cheaper Models
```bash
# Switch all to mini for development
npm run model:4o-mini

# Switch just Abil to mini, keep others on 4o
npm run switch-model abil gpt-4o-mini
```

### Using Reasoning Models
```bash
# Use o1-preview for Carmen (production prompts)
npm run switch-model carmen o1-preview

# Use o1-mini for all agents
npm run model:o1-mini
```

### Reset to Defaults
```bash
npm run model:4o
```

## Important Notes

1. **Server Restart Required**: After switching models, you must restart your development server for changes to take effect:
   ```bash
   # Stop the server (Ctrl+C)
   npm run dev  # Start again
   ```

2. **Git Changes**: The model configuration file (`src/lib/config/ai-models.ts`) will show as modified in git. You can:
   - Commit the change to share with team
   - Discard to keep local-only
   - Add to `.gitignore` for local experimentation

3. **Cost Considerations**:
   - `gpt-4o-mini` is significantly cheaper than `gpt-4o`
   - `o1-preview` is more expensive and slower
   - Use mini models for development/testing

4. **Quality Trade-offs**:
   - Cheaper models may not follow instructions as precisely
   - Reasoning models (o1) are better for complex logic but slower
   - Test thoroughly after switching models

## Troubleshooting

### Changes Not Taking Effect
- Make sure you restarted the development server
- Check that the config file was actually updated: `npm run models`
- Clear Next.js cache: `rm -rf .next` (or `rmdir /s .next` on Windows)

### Invalid Model Error
- Check spelling of model name
- Run `npm run switch-model` with no arguments to see available models
- Some models may not be available depending on your OpenAI account

### Model Not Available
If you get an OpenAI API error about model availability:
- Check your OpenAI account has access to that model
- Some models (like o1) require special access
- Fall back to `gpt-4o` or `gpt-4o-mini`

## Advanced Usage

### Direct Script Execution
```bash
node scripts/switch-model.js --show
node scripts/switch-model.js gpt-4o-mini
node scripts/switch-model.js abil o1-preview
```

### Programmatic Access
```typescript
import { getAgentModel, AI_MODELS } from '@/lib/config/ai-models';

const abilModel = getAgentModel('abil');
console.log('Abil is using:', abilModel);

// Check all models
console.log('Current config:', AI_MODELS);
```

## Future Enhancements

Potential improvements to consider:
- Environment variable overrides
- Per-user model preferences (stored in database)
- A/B testing different models
- Model performance metrics tracking
- Hot-reload without server restart
- Web UI for model selection
