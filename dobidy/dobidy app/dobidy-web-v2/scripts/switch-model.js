#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports */

/**
 * CLI tool to switch AI models for ADAI agents
 *
 * Interactive mode (recommended):
 *   npm run switch-model
 *
 * Direct mode:
 *   npm run switch-model <model-name>
 *   npm run switch-model <agent> <model-name>
 *
 * Examples:
 *   npm run switch-model              # Interactive prompt
 *   npm run switch-model gpt-4o-mini  # All agents to mini
 *   npm run switch-model abil gpt-4o  # Just Abil to gpt-4o
 */

const fs = require('fs');
const path = require('path');
const readline = require('readline');

// Valid OpenAI models
const VALID_MODELS = [
  'gpt-5.2',
  'gpt-4o',
  'gpt-4o-mini',
  'gpt-4-turbo',
  'gpt-4-turbo-preview',
  'gpt-4',
  'gpt-3.5-turbo',
  'o1-preview',
  'o1-mini',
];

// Preset configurations
const PRESETS = {
  cheap: {
    model: 'gpt-4o-mini',
    label: '💰 Cheap Testing',
    description: 'gpt-4o-mini - Fast and economical for development',
  },
  quality: {
    model: 'gpt-5.2',
    label: '⭐ Quality Testing',
    description: 'gpt-5.2 - Highest quality model available',
  },
};

// Path to the config file
const CONFIG_PATH = path.join(__dirname, '../src/lib/config/ai-models.ts');

/**
 * Read the current configuration
 */
function readConfig() {
  if (!fs.existsSync(CONFIG_PATH)) {
    console.error('❌ Config file not found:', CONFIG_PATH);
    process.exit(1);
  }
  return fs.readFileSync(CONFIG_PATH, 'utf8');
}

/**
 * Write the updated configuration
 */
function writeConfig(content) {
  fs.writeFileSync(CONFIG_PATH, content, 'utf8');
}

/**
 * Extract current model configuration
 */
function extractCurrentModels(content) {
  const abilMatch = content.match(/abil:\s*'([^']+)'/);
  const bisliMatch = content.match(/bisli:\s*'([^']+)'/);
  const carmenMatch = content.match(/carmen:\s*'([^']+)'/);

  return {
    abil: abilMatch ? abilMatch[1] : 'unknown',
    bisli: bisliMatch ? bisliMatch[1] : 'unknown',
    carmen: carmenMatch ? carmenMatch[1] : 'unknown',
  };
}

/**
 * Update all agents to use the same model
 */
function updateAllAgents(content, newModel) {
  let updated = content;
  updated = updated.replace(/abil:\s*'[^']+',/, `abil: '${newModel}',`);
  updated = updated.replace(/bisli:\s*'[^']+',/, `bisli: '${newModel}',`);
  updated = updated.replace(/carmen:\s*'[^']+',/, `carmen: '${newModel}',`);
  return updated;
}

/**
 * Update a specific agent's model
 */
function updateSingleAgent(content, agent, newModel) {
  const regex = new RegExp(`${agent}:\\s*'[^']+'`, 'g');
  return content.replace(regex, `${agent}: '${newModel}'`);
}

/**
 * Apply model update and show results
 */
function applyModelUpdate(newModel, description = null) {
  const content = readConfig();
  const current = extractCurrentModels(content);

  console.log('\n🔄 Switching all agents to:', newModel);
  if (description) {
    console.log(`   ${description}`);
  }
  console.log('\nPrevious configuration:');
  console.log(`  Abil:   ${current.abil}`);
  console.log(`  Bisli:  ${current.bisli}`);
  console.log(`  Carmen: ${current.carmen}`);

  const updated = updateAllAgents(content, newModel);
  writeConfig(updated);

  console.log('\n✅ All agents (Abil, Bisli, Carmen) updated to:', newModel);
  console.log('\n⚠️  Restart the development server for changes to take effect.');
}

/**
 * Interactive mode - prompt user to choose preset
 */
async function interactiveMode() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const content = readConfig();
  const current = extractCurrentModels(content);

  console.log('🤖 ADAI Model Switcher - Interactive Mode\n');
  console.log('📊 Current configuration:');
  console.log(`  Abil:   ${current.abil}`);
  console.log(`  Bisli:  ${current.bisli}`);
  console.log(`  Carmen: ${current.carmen}`);
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('\nChoose a preset to apply to ALL agents:\n');
  console.log('  1) 💰 Cheap Testing');
  console.log('     → gpt-4o-mini (fast, economical for development)\n');
  console.log('  2) ⭐ Quality Testing');
  console.log('     → gpt-5.2 (highest quality model available)\n');
  console.log('  3) Show available models');
  console.log('  4) Cancel\n');

  return new Promise((resolve) => {
    rl.question('Enter your choice (1-4): ', (answer) => {
      rl.close();

      const choice = answer.trim();

      if (choice === '1') {
        applyModelUpdate(PRESETS.cheap.model, PRESETS.cheap.description);
        resolve();
      } else if (choice === '2') {
        applyModelUpdate(PRESETS.quality.model, PRESETS.quality.description);
        resolve();
      } else if (choice === '3') {
        console.log('\n📋 Available models:');
        VALID_MODELS.forEach((model) => console.log(`  - ${model}`));
        console.log('\nTo use a specific model, run:');
        console.log('  npm run switch-model <model-name>');
        resolve();
      } else if (choice === '4') {
        console.log('\n❌ Cancelled. No changes made.');
        resolve();
      } else {
        console.log('\n❌ Invalid choice. No changes made.');
        resolve();
      }
    });
  });
}

/**
 * Main function
 */
async function main() {
  const args = process.argv.slice(2);

  // Interactive mode - no arguments
  if (args.length === 0) {
    await interactiveMode();
    process.exit(0);
  }

  // Handle --show flag
  if (args[0] === '--show') {
    const content = readConfig();
    const current = extractCurrentModels(content);
    console.log('📊 Current AI Models:\n');
    console.log(`  Abil (Creative Strategist):    ${current.abil}`);
    console.log(`  Bisli (Idea Generator):        ${current.bisli}`);
    console.log(`  Carmen (Production Creator):   ${current.carmen}`);
    process.exit(0);
  }

  let content = readConfig();
  const current = extractCurrentModels(content);

  // Case 1: Single argument - update all agents
  if (args.length === 1) {
    const newModel = args[0];

    if (!VALID_MODELS.includes(newModel)) {
      console.error(`❌ Invalid model: ${newModel}`);
      console.log('\nAvailable models:');
      VALID_MODELS.forEach((model) => console.log(`  - ${model}`));
      process.exit(1);
    }

    applyModelUpdate(newModel);
    process.exit(0);
  }

  // Case 2: Two arguments - update specific agent
  if (args.length === 2) {
    const agent = args[0].toLowerCase();
    const newModel = args[1];

    if (!['abil', 'bisli', 'carmen'].includes(agent)) {
      console.error(`❌ Invalid agent: ${agent}`);
      console.log('\nValid agents: abil, bisli, carmen');
      process.exit(1);
    }

    if (!VALID_MODELS.includes(newModel)) {
      console.error(`❌ Invalid model: ${newModel}`);
      console.log('\nAvailable models:');
      VALID_MODELS.forEach((model) => console.log(`  - ${model}`));
      process.exit(1);
    }

    console.log(`🔄 Switching ${agent} to: ${newModel}`);
    console.log(`\nPrevious: ${current[agent]}`);

    content = updateSingleAgent(content, agent, newModel);
    writeConfig(content);

    const updated = extractCurrentModels(content);
    console.log(`\n✅ ${agent} updated to: ${newModel}`);
    console.log('\n📊 Current configuration:');
    console.log(`  Abil:   ${updated.abil}`);
    console.log(`  Bisli:  ${updated.bisli}`);
    console.log(`  Carmen: ${updated.carmen}`);
    console.log('\n⚠️  Restart the development server for changes to take effect.');
    process.exit(0);
  }

  console.error('❌ Invalid arguments. Run without arguments for interactive mode.');
  process.exit(1);
}

main();
