# Production Deployment Guide

## 🚀 Deployment Options

### Option 1: Docker Deployment (Recommended)

#### 1. Create Dockerfile

```dockerfile
# Dockerfile
FROM node:18-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./
COPY prisma ./prisma/

# Install dependencies
RUN npm ci --only=production
RUN npx prisma generate

# Copy app files
COPY . .

# Expose port
EXPOSE 3000

# Start app
CMD ["npm", "start"]
```

#### 2. Create docker-compose.yml

```yaml
version: '3.8'

services:
  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - DATABASE_URL=${DATABASE_URL}
      - API_VIDEO_KEY=${API_VIDEO_KEY}
      - VIDEO_GENERATOR_API_KEY=${VIDEO_GENERATOR_API_KEY}
      - VIDEO_GENERATOR_ENDPOINT=${VIDEO_GENERATOR_ENDPOINT}
    depends_on:
      - db
    restart: unless-stopped

  db:
    image: postgres:15-alpine
    environment:
      - POSTGRES_DB=video_app
      - POSTGRES_USER=video_user
      - POSTGRES_PASSWORD=${DB_PASSWORD}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    restart: unless-stopped

  redis:
    image: redis:7-alpine
    restart: unless-stopped

volumes:
  postgres_data:
```

#### 3. Deploy

```bash
# Build and start
docker-compose up -d

# Run migrations
docker-compose exec app npx prisma migrate deploy

# View logs
docker-compose logs -f app
```

---

### Option 2: Vercel Deployment (Serverless)

#### 1. Install Vercel CLI

```bash
npm install -g vercel
```

#### 2. Create vercel.json

```json
{
  "version": 2,
  "builds": [
    {
      "src": "backend-api.js",
      "use": "@vercel/node"
    }
  ],
  "routes": [
    {
      "src": "/api/(.*)",
      "dest": "backend-api.js"
    }
  ],
  "env": {
    "NODE_ENV": "production"
  }
}
```

#### 3. Deploy

```bash
# Login to Vercel
vercel login

# Deploy
vercel --prod

# Add environment variables in Vercel dashboard
```

**Note:** Vercel has serverless function limitations (10s timeout). For long video generation jobs, use webhooks instead of polling.

---

### Option 3: AWS Deployment

#### Using AWS Elastic Beanstalk

1. **Install EB CLI:**
```bash
pip install awsebcli
```

2. **Initialize:**
```bash
eb init -p node.js video-generator-app
```

3. **Create environment:**
```bash
eb create production-env
```

4. **Set environment variables:**
```bash
eb setenv API_VIDEO_KEY=your_key \
  VIDEO_GENERATOR_API_KEY=your_key \
  DATABASE_URL=your_db_url
```

5. **Deploy:**
```bash
eb deploy
```

#### Using AWS ECS (Fargate)

1. **Build and push Docker image:**
```bash
aws ecr create-repository --repository-name video-generator-app

docker build -t video-generator-app .
docker tag video-generator-app:latest AWS_ACCOUNT.dkr.ecr.REGION.amazonaws.com/video-generator-app:latest

aws ecr get-login-password --region REGION | docker login --username AWS --password-stdin AWS_ACCOUNT.dkr.ecr.REGION.amazonaws.com

docker push AWS_ACCOUNT.dkr.ecr.REGION.amazonaws.com/video-generator-app:latest
```

2. **Create ECS task definition and service** (use AWS Console or CloudFormation)

---

### Option 4: DigitalOcean App Platform

1. **Create digitalocean.yaml:**

```yaml
name: video-generator-app
services:
  - name: api
    github:
      repo: your-username/video-generator-app
      branch: main
    build_command: npm install && npx prisma generate
    run_command: npm start
    envs:
      - key: API_VIDEO_KEY
        value: ${API_VIDEO_KEY}
      - key: VIDEO_GENERATOR_API_KEY
        value: ${VIDEO_GENERATOR_API_KEY}
      - key: DATABASE_URL
        value: ${DATABASE_URL}
    http_port: 3000

databases:
  - name: video-db
    engine: PG
    version: "15"
```

2. **Deploy via DigitalOcean dashboard or CLI**

---

## 🔧 Production Configuration

### 1. Database Setup

#### PostgreSQL (Production-ready)

```bash
# Create database
createdb video_app_production

# Run migrations
DATABASE_URL="postgresql://user:password@host:5432/video_app_production" \
  npx prisma migrate deploy
```

#### Connection Pooling (Recommended)

Use PgBouncer or Prisma's connection pooling:

```javascript
// In your Prisma schema
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
  directUrl = env("DIRECT_DATABASE_URL") // for migrations
}
```

### 2. Environment Variables

**Production .env:**
```env
NODE_ENV=production
PORT=3000

# Database (use connection pooling URL)
DATABASE_URL=postgresql://user:password@host:5432/video_app?pgbouncer=true
DIRECT_DATABASE_URL=postgresql://user:password@host:5432/video_app

# API Keys
API_VIDEO_KEY=prod_api_video_key
VIDEO_GENERATOR_API_KEY=prod_generator_key
VIDEO_GENERATOR_ENDPOINT=https://api.production-provider.com/v1

# Security
WEBHOOK_SECRET=strong_random_secret_here
JWT_SECRET=another_strong_secret_here
CORS_ORIGIN=https://your-frontend-domain.com

# Monitoring
SENTRY_DSN=your_sentry_dsn_here
LOG_LEVEL=info
```

### 3. Add Production Middleware

```javascript
// backend-api.js additions

const helmet = require('helmet');
const compression = require('compression');
const morgan = require('morgan');

// Security headers
app.use(helmet());

// Compression
app.use(compression());

// Logging
app.use(morgan('combined'));

// CORS
app.use(cors({
  origin: process.env.CORS_ORIGIN,
  credentials: true
}));

// Request size limits
app.use(express.json({ limit: '10mb' }));
```

### 4. Process Management (PM2)

```bash
npm install -g pm2

# Start with PM2
pm2 start backend-api.js -i max --name video-api

# Save process list
pm2 save

# Auto-restart on reboot
pm2 startup
```

**ecosystem.config.js:**
```javascript
module.exports = {
  apps: [{
    name: 'video-api',
    script: './backend-api.js',
    instances: 'max',
    exec_mode: 'cluster',
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    },
    error_file: './logs/err.log',
    out_file: './logs/out.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z'
  }]
};
```

---

## 📊 Monitoring & Logging

### 1. Set Up Sentry (Error Tracking)

```bash
npm install @sentry/node
```

```javascript
// In backend-api.js
const Sentry = require('@sentry/node');

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: 1.0
});

// Error handler
app.use(Sentry.Handlers.errorHandler());
```

### 2. Set Up Winston (Logging)

```bash
npm install winston
```

```javascript
const winston = require('winston');

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.json(),
  transports: [
    new winston.transports.File({ filename: 'error.log', level: 'error' }),
    new winston.transports.File({ filename: 'combined.log' })
  ]
});

if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: winston.format.simple()
  }));
}
```

### 3. Health Check Endpoint

```javascript
// Add to backend-api.js
app.get('/health', async (req, res) => {
  try {
    // Check database
    await prisma.$queryRaw`SELECT 1`;
    
    // Check api.video
    const apiVideoStatus = await apiVideoService.getVideo('test');
    
    res.json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      services: {
        database: 'up',
        apiVideo: 'up'
      }
    });
  } catch (error) {
    res.status(503).json({
      status: 'unhealthy',
      error: error.message
    });
  }
});
```

---

## 🔒 Security Checklist

- [ ] Use HTTPS only (SSL/TLS certificates)
- [ ] Set secure HTTP headers (helmet.js)
- [ ] Implement rate limiting
- [ ] Validate all user inputs
- [ ] Use prepared statements (Prisma does this)
- [ ] Store API keys in environment variables
- [ ] Implement proper authentication (JWT)
- [ ] Add CSRF protection
- [ ] Use secure session management
- [ ] Keep dependencies updated
- [ ] Enable database backups
- [ ] Set up monitoring and alerts
- [ ] Implement proper logging (no sensitive data)
- [ ] Use secrets management (AWS Secrets Manager, Vault)

---

## 📈 Performance Optimization

### 1. Caching Strategy

```javascript
const redis = require('redis');
const client = redis.createClient();

// Cache video metadata
app.get('/api/videos/:id', async (req, res) => {
  const cached = await client.get(`video:${req.params.id}`);
  
  if (cached) {
    return res.json(JSON.parse(cached));
  }
  
  const video = await getVideoFromDB(req.params.id);
  await client.setEx(`video:${req.params.id}`, 3600, JSON.stringify(video));
  
  res.json(video);
});
```

### 2. Database Indexing

Already included in Prisma schema, but verify:
```sql
-- Check indexes
SELECT * FROM pg_indexes WHERE tablename = 'video_jobs';

-- Add custom indexes if needed
CREATE INDEX idx_video_jobs_user_status ON video_jobs(user_id, status);
```

### 3. CDN Configuration

Configure api.video's CDN or use Cloudflare:

```javascript
// Cloudflare proxy for thumbnails and static assets
// Set DNS to proxy through Cloudflare for better caching
```

---

## 🔄 CI/CD Pipeline

### GitHub Actions Example

**.github/workflows/deploy.yml:**

```yaml
name: Deploy to Production

on:
  push:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
      - run: npm ci
      - run: npm test

  deploy:
    needs: test
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Deploy to production
        env:
          API_VIDEO_KEY: ${{ secrets.API_VIDEO_KEY }}
          VIDEO_GENERATOR_API_KEY: ${{ secrets.VIDEO_GENERATOR_API_KEY }}
          DATABASE_URL: ${{ secrets.DATABASE_URL }}
        run: |
          # Your deployment script
          npm run deploy
```

---

## 📱 Frontend Production Build

### 1. Build for Production

```bash
npm run build
```

### 2. Serve Static Files

**Option A: Using Express**
```javascript
// Serve React app
app.use(express.static('build'));

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'build', 'index.html'));
});
```

**Option B: Using Nginx**
```nginx
server {
    listen 80;
    server_name yourdomain.com;
    
    root /var/www/video-app/build;
    index index.html;
    
    location / {
        try_files $uri $uri/ /index.html;
    }
    
    location /api {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

---

## 🎯 Post-Deployment

### 1. Run Database Migrations
```bash
npx prisma migrate deploy
```

### 2. Verify Health Check
```bash
curl https://your-domain.com/health
```

### 3. Monitor Logs
```bash
pm2 logs
# or
docker-compose logs -f
```

### 4. Set Up Alerts

Configure alerts for:
- API errors (>5% error rate)
- Database connection failures
- High response times (>2s)
- Failed video generations
- Disk space warnings

---

## 🆘 Rollback Plan

```bash
# PM2
pm2 save
pm2 restart video-api@previous

# Docker
docker-compose down
docker-compose up -d --build video-api:previous

# Git
git revert HEAD
git push origin main
```

---

This guide should get you production-ready! Adjust based on your specific infrastructure needs.
