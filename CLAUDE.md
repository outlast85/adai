# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is **ADAI** - an AI-powered video advertising production system. The project consists of:
1. A **web application** (Next.js 16, React 19) that provides the user interface
2. Agent-based backend powered by OpenAI's GPT models
3. Video generation integration with Kling AI (text-to-video and image+text-to-video)

The system guides clients through the entire video ad creation process: from initial discovery through to production-ready AI video generation (with optional image uploads) and playback.

## Active Project

**The active codebase is in `ai app/adai-web-v2/`**

See `ai app/adai-web-v2/CLAUDE.md` for detailed development instructions, architecture, and commands.

## Repository Structure

```
adai/
├── ai app/
│   ├── adai-web-v2/       # Active web application (Next.js 16, React 19)
│   │   └── CLAUDE.md      # Detailed project documentation
│   ├── old adai/          # Legacy codebase (deprecated)
│   ├── scripts/           # Utility scripts
│   └── tasks/             # Task definitions
└── CLAUDE.md              # This file
```

## Quick Start

```bash
cd "ai app/adai-web-v2"
npm install
npm run dev              # Start dev server at http://localhost:3000
```

## Environment Variables

Required in `ai app/adai-web-v2/.env.local`:
```
OPENAI_API_KEY=          # OpenAI API key
KLING_ACCESS_KEY=        # Kling AI Access Key (JWT auth)
KLING_SECRET_KEY=        # Kling AI Secret Key (JWT auth)
KLING_API_ENDPOINT=      # Default: https://api.klingai.com/v1
```
