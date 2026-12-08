# api.video VOD Integration Guide

Complete documentation for integrating api.video Video-on-Demand (VOD) services into the ADAI video generation platform.

## Table of Contents

1. [Overview](#overview)
2. [Quick Start](#quick-start)
3. [Documentation Files](#documentation-files)
4. [Integration Architecture](#integration-architecture)
5. [Getting Started](#getting-started)

## Overview

This guide documents the integration between ADAI's AI video generation system and api.video's VOD hosting platform. The system follows a three-stage workflow:

1. **Generate** - AI generates video from text prompt
2. **Download** - Video downloaded to temporary storage
3. **Publish** - Video uploaded to api.video for hosting and playback

## Quick Start

### Prerequisites

- Node.js 14+ installed
- api.video account with API key
- AI video generator API access

### Installation

```bash
npm install express cors axios form-data @api.video/nodejs-client
```

### Basic Setup

1. Get your API key from [api.video Dashboard](https://dashboard.api.video)
2. Create a `.env` file with required credentials
3. Start the backend server
4. Launch the frontend application

See [01-getting-started.md](./01-getting-started.md) for detailed setup instructions.

## Documentation Files

This guide is organized into the following sections:

### Core Documentation

- **[01-getting-started.md](./01-getting-started.md)** - Account setup, API authentication, environment configuration
- **[02-core-concepts.md](./02-core-concepts.md)** - Video lifecycle, API architecture, key concepts
- **[03-implementation-guide.md](./03-implementation-guide.md)** - Backend and frontend implementation details
- **[04-code-examples.md](./04-code-examples.md)** - Practical code examples from our implementation
- **[05-quick-reference.md](./05-quick-reference.md)** - Quick reference for common operations and troubleshooting

## Integration Architecture

```
┌─────────────┐
│   Client    │
│  (Browser)  │
└──────┬──────┘
       │
       │ HTTP Requests
       ▼
┌─────────────────────┐
│   Express Backend   │
│                     │
│  ┌──────────────┐  │
│  │ Video Gen    │  │◄─── AI Video Generator API
│  │ Service      │  │
│  └──────────────┘  │
│                     │
│  ┌──────────────┐  │
│  │ api.video    │  │◄─── api.video REST API
│  │ Service      │  │
│  └──────────────┘  │
└─────────────────────┘
```

## Getting Started

For first-time users:

1. Read [Core Concepts](./02-core-concepts.md) to understand the system architecture
2. Follow [Getting Started](./01-getting-started.md) to set up your environment
3. Review [Implementation Guide](./03-implementation-guide.md) to understand the codebase
4. Reference [Code Examples](./04-code-examples.md) when implementing features
5. Use [Quick Reference](./05-quick-reference.md) for troubleshooting

## Key Features

### Video Upload

- Direct file upload to api.video
- Metadata support (title, description, custom fields)
- Public and private video options
- Automatic encoding and transcoding

### Video Management

- Retrieve video status and metadata
- Generate delegated tokens for private videos
- Delete videos from api.video
- HLS and MP4 playback URLs

### Frontend Player

- Custom React video player
- HLS streaming support via hls.js
- Progress tracking and seeking
- Volume controls and playback state management

## Support

For issues specific to:

- **api.video**: Refer to [api.video documentation](https://docs.api.video)
- **This implementation**: See [Quick Reference](./05-quick-reference.md) troubleshooting section
- **ADAI system**: Contact the ADAI development team

## Related Resources

- [api.video Official Documentation](https://docs.api.video)
- [api.video Node.js SDK](https://github.com/apivideo/api.video-nodejs-client)
- [HLS.js Documentation](https://github.com/video-dev/hls.js)
- [Express.js Documentation](https://expressjs.com)

---

**Last Updated**: 2026-01-16
**Version**: 1.0
**Maintainer**: ADAI Development Team
