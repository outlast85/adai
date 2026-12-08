#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports */

const { spawn } = require('child_process');
const http = require('http');

let nextProcess = null;
let ngrokProcess = null;
let detectedPort = null;

function log(prefix, message) {
  const lines = message.toString().split('\n');
  for (const line of lines) {
    if (line.trim()) {
      console.log(`${prefix} ${line}`);
    }
  }
}

function waitForApp(port, maxAttempts = 30) {
  return new Promise((resolve, reject) => {
    let attempts = 0;

    const check = () => {
      attempts++;
      const req = http.get(`http://localhost:${port}`, () => {
        resolve(true);
      });

      req.on('error', () => {
        if (attempts >= maxAttempts) {
          reject(new Error(`App did not respond after ${maxAttempts} attempts`));
        } else {
          setTimeout(check, 1000);
        }
      });

      req.setTimeout(2000, () => {
        req.destroy();
        if (attempts >= maxAttempts) {
          reject(new Error(`App did not respond after ${maxAttempts} attempts`));
        } else {
          setTimeout(check, 1000);
        }
      });
    };

    check();
  });
}

function startNgrok(port) {
  console.log(`\n[ngrok] Starting tunnel on port ${port}...`);

  ngrokProcess = spawn('ngrok', ['http', port.toString()], {
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: true
  });

  ngrokProcess.stdout.on('data', (data) => {
    log('[ngrok]', data);
  });

  ngrokProcess.stderr.on('data', (data) => {
    log('[ngrok]', data);
  });

  ngrokProcess.on('error', (err) => {
    console.error('[ngrok] Failed to start:', err.message);
    console.error('[ngrok] Make sure ngrok is installed and in your PATH');
  });

  ngrokProcess.on('close', (code) => {
    if (code !== null && code !== 0) {
      console.log(`[ngrok] Process exited with code ${code}`);
    }
    ngrokProcess = null;
  });

  // Give ngrok a moment to start, then show how to get the URL
  setTimeout(() => {
    console.log('\n[ngrok] Tunnel started! View URL at: http://127.0.0.1:4040');
    console.log('[ngrok] Or run: curl -s http://127.0.0.1:4040/api/tunnels | findstr public_url\n');
  }, 2000);
}

async function startNextAndNgrok() {
  console.log('[dev] Starting Next.js development server...\n');

  // Start Next.js
  nextProcess = spawn('npm', ['run', 'dev'], {
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: true,
    cwd: process.cwd()
  });

  nextProcess.stdout.on('data', async (data) => {
    const output = data.toString();
    process.stdout.write(output);

    // Detect port from Next.js output
    // Next.js prints: "- Local: http://localhost:3000"
    if (!detectedPort) {
      const match = output.match(/localhost:(\d+)/);
      if (match) {
        detectedPort = parseInt(match[1], 10);
        console.log(`\n[dev] Detected Next.js on port ${detectedPort}`);
        console.log('[dev] Waiting for app to be ready...');

        try {
          await waitForApp(detectedPort);
          console.log('[dev] App is ready!\n');
          startNgrok(detectedPort);
        } catch (err) {
          console.error('[dev] Error:', err.message);
        }
      }
    }
  });

  nextProcess.stderr.on('data', (data) => {
    process.stderr.write(data);
  });

  nextProcess.on('error', (err) => {
    console.error('[dev] Failed to start Next.js:', err.message);
    process.exit(1);
  });

  nextProcess.on('close', (code) => {
    console.log(`[dev] Next.js exited with code ${code}`);
    cleanup();
    process.exit(code || 0);
  });
}

function cleanup() {
  if (ngrokProcess) {
    console.log('\n[dev] Stopping ngrok...');
    ngrokProcess.kill();
    ngrokProcess = null;
  }
  if (nextProcess) {
    console.log('[dev] Stopping Next.js...');
    nextProcess.kill();
    nextProcess = null;
  }
}

// Handle cleanup on exit
process.on('SIGINT', () => {
  console.log('\n[dev] Received SIGINT, shutting down...');
  cleanup();
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n[dev] Received SIGTERM, shutting down...');
  cleanup();
  process.exit(0);
});

process.on('exit', cleanup);

// Start everything
startNextAndNgrok();
