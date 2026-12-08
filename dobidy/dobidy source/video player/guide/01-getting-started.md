# Getting Started with api.video VOD Integration

This guide covers everything you need to set up api.video Video-on-Demand integration from scratch.

## Prerequisites

### Required Software

- **Node.js**: Version 14.x or higher
- **npm**: Version 6.x or higher (comes with Node.js)
- **Git**: For version control

### Required Accounts

1. **api.video Account** - Video hosting platform
2. **AI Video Generator Account** - Runway ML, Kling AI, or similar

## Step 1: Create api.video Account

### Registration Options

api.video offers multiple registration methods:

1. **Google Account** - Quick OAuth sign-in
2. **GitHub Account** - OAuth via GitHub
3. **Email & Password** - Traditional registration

### Account Setup

1. Visit [api.video Dashboard](https://dashboard.api.video)
2. Click "Sign Up" and choose your registration method
3. Verify your email address (if using email registration)
4. Complete your profile information

## Step 2: Obtain API Key

### Retrieving Your API Key

1. Log into [api.video Dashboard](https://dashboard.api.video)
2. Navigate to **Settings** or **API Keys** section
3. Copy your API key (starts with your account ID)
4. Store this key securely - never commit to version control

### API Key Types

api.video provides two types of API keys:

- **Production Key** - For live, production environments
- **Sandbox Key** - For development and testing

**Important**: Always use sandbox keys during development.

## Step 3: Environment Configuration

### Create Environment File

Create a `.env` file in your project root:

```bash
# api.video Configuration
API_VIDEO_KEY=your_api_video_key_here

# AI Video Generator Configuration
VIDEO_GENERATOR_API_KEY=your_video_generator_key_here
VIDEO_GENERATOR_ENDPOINT=https://api.example.com/v1

# Optional: Database Configuration
DATABASE_URL=postgresql://user:password@localhost:5432/adai

# Optional: Security
JWT_SECRET=your_jwt_secret_here

# Optional: Server Configuration
PORT=3000
TEMP_DIR=C:\temp
```

### Environment Variables Explained

| Variable | Required | Description |
|----------|----------|-------------|
| `API_VIDEO_KEY` | Yes | Your api.video API key |
| `VIDEO_GENERATOR_API_KEY` | Yes | API key for your video generator service |
| `VIDEO_GENERATOR_ENDPOINT` | Yes | Base URL for video generator API |
| `DATABASE_URL` | No | Database connection string (if using database) |
| `JWT_SECRET` | No | Secret for JWT token generation |
| `PORT` | No | Server port (defaults to 3000) |
| `TEMP_DIR` | No | Directory for temporary file storage |

### Security Best Practices

1. **Never commit `.env` files** to version control
2. Add `.env` to your `.gitignore` file:
   ```
   # Environment variables
   .env
   .env.local
   .env.production
   ```
3. Use different API keys for development and production
4. Rotate API keys periodically
5. Limit API key permissions to only what's needed

## Step 4: Install Dependencies

### Backend Dependencies

Install required npm packages:

```bash
npm install express cors axios form-data dotenv uuid express-rate-limit helmet
```

### Dependency Breakdown

| Package | Purpose |
|---------|---------|
| `express` | Web server framework |
| `cors` | Cross-Origin Resource Sharing middleware |
| `axios` | HTTP client for API requests |
| `form-data` | Multipart form data for file uploads |
| `dotenv` | Load environment variables from .env |
| `uuid` | Generate unique identifiers |
| `express-rate-limit` | Rate limiting middleware |
| `helmet` | Security middleware |

### Optional: Official api.video SDK

While our implementation uses direct REST API calls, you can also use the official SDK:

```bash
npm install @api.video/nodejs-client
```

The official SDK provides:
- Type definitions for TypeScript
- Simplified API methods
- Built-in error handling
- Automatic pagination

## Step 5: Project Structure

### Recommended Directory Structure

```
video-player/
├── ai made/
│   ├── backend-api.js          # Backend server
│   └── VideoPlayerApp.jsx      # Frontend React component
├── guide/                      # Documentation (this folder)
│   ├── README.md
│   ├── 01-getting-started.md
│   ├── 02-core-concepts.md
│   ├── 03-implementation-guide.md
│   ├── 04-code-examples.md
│   └── 05-quick-reference.md
├── .env                        # Environment variables (not in git)
├── .env.example                # Template for environment variables
├── .gitignore                  # Git ignore file
└── package.json                # Node.js dependencies
```

## Step 6: Verify Installation

### Create Test Script

Create `test-setup.js` to verify your configuration:

```javascript
require('dotenv').config();

const axios = require('axios');

async function testApiVideoConnection() {
  try {
    const response = await axios.get(
      'https://ws.api.video/videos',
      {
        headers: {
          'Authorization': `Bearer ${process.env.API_VIDEO_KEY}`
        }
      }
    );
    console.log('✓ api.video connection successful');
    console.log(`  Found ${response.data.data?.length || 0} videos`);
    return true;
  } catch (error) {
    console.error('✗ api.video connection failed:', error.message);
    return false;
  }
}

async function testEnvironmentVariables() {
  const required = ['API_VIDEO_KEY', 'VIDEO_GENERATOR_API_KEY', 'VIDEO_GENERATOR_ENDPOINT'];
  const missing = required.filter(key => !process.env[key]);

  if (missing.length > 0) {
    console.error('✗ Missing required environment variables:', missing.join(', '));
    return false;
  }

  console.log('✓ All required environment variables present');
  return true;
}

async function runTests() {
  console.log('Testing api.video integration setup...\n');

  const envTest = await testEnvironmentVariables();
  const apiTest = await testApiVideoConnection();

  console.log('\n' + (envTest && apiTest ? '✓ Setup complete!' : '✗ Setup incomplete'));
  process.exit(envTest && apiTest ? 0 : 1);
}

runTests();
```

### Run Test

```bash
node test-setup.js
```

Expected output:
```
Testing api.video integration setup...

✓ All required environment variables present
✓ api.video connection successful
  Found 0 videos

✓ Setup complete!
```

## Step 7: Start Development Server

### Start Backend Server

```bash
node "C:\Users\g2a4l\adai\adai source\video player\ai made\backend-api.js"
```

Expected output:
```
Video API server running on port 3000
```

### Verify Server

Test the server is running:

```bash
curl http://localhost:3000/api/videos
```

## Common Setup Issues

### Issue: "Missing required environment variables"

**Solution**: Ensure your `.env` file exists and contains all required variables. Check for typos in variable names.

### Issue: "api.video connection failed: 401 Unauthorized"

**Solution**:
- Verify your API key is correct
- Ensure there are no extra spaces in the `.env` file
- Check that you're using the correct API key (production vs sandbox)

### Issue: "ENOENT: no such file or directory"

**Solution**:
- Ensure the `TEMP_DIR` environment variable points to an existing directory
- Create the directory if it doesn't exist
- Use absolute paths in environment variables

### Issue: "Port already in use"

**Solution**:
- Change the `PORT` environment variable to an unused port
- Or kill the process using the current port:
  ```bash
  # Windows
  netstat -ano | findstr :3000
  taskkill /PID <PID> /F
  ```

## Next Steps

Now that your environment is set up:

1. Read [Core Concepts](./02-core-concepts.md) to understand the architecture
2. Review [Implementation Guide](./03-implementation-guide.md) to understand the code
3. Check [Code Examples](./04-code-examples.md) for practical implementations
4. Reference [Quick Reference](./05-quick-reference.md) when building features

## Additional Resources

- [api.video API Reference](https://docs.api.video/reference/api/Videos)
- [Express.js Getting Started](https://expressjs.com/en/starter/installing.html)
- [dotenv Documentation](https://github.com/motdotla/dotenv)
- [Node.js Best Practices](https://github.com/goldbergyoni/nodebestpractices)

---

**Need Help?** See the [Quick Reference](./05-quick-reference.md) troubleshooting section.
