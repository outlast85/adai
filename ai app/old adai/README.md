# ADAI - AI-Powered Video Advertising Production System

An AI-powered video advertising production system built with Next.js 16, React 19, and OpenAI. The system guides clients through the entire video ad creation process: from initial discovery through to production-ready AI video generation and playback.

## Getting Started

### Prerequisites

- Node.js (LTS version)
- npm

### Environment Setup

Copy `.env.local.example` to `.env.local` and fill in your keys:

```bash
cp .env.local.example .env.local
```

Required environment variables:
- `OPENAI_API_KEY` - OpenAI API for chat/agents
- `KLING_API_KEY` - Kling AI for video generation
- `KLING_API_ENDPOINT` - Default: https://api.klingai.com/v1

### Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

### Production Build

```bash
npm run build
npm start
```

## Testing

The project uses [Vitest](https://vitest.dev/) with [@testing-library/react](https://testing-library.com/docs/react-testing-library/intro/) for testing.

### Running Tests

```bash
# Run all tests in watch mode
npm test

# Run tests once (no watch mode)
npm test -- --run

# Run tests with coverage report
npm run test:coverage

# Run a specific test file
npm test src/orchestration/__tests__/stage-machine.test.ts
```

### Test Structure

Tests are organized in `__tests__` directories adjacent to their source files:

```
src/
├── orchestration/__tests__/
│   ├── stage-machine.test.ts        # State machine transitions
│   ├── brief-parser.test.ts         # Creative brief extraction
│   └── conversation-orchestrator.test.ts  # Central orchestrator
├── services/__tests__/
│   ├── chat-service.test.ts         # Chat streaming
│   └── scenario-service.test.ts     # Scenario generation
├── components/
│   ├── chat/__tests__/
│   │   └── ChatContainer.test.tsx   # Chat UI component
│   └── scenarios/__tests__/
│       └── ScenarioCard.test.tsx    # Scenario card component
└── lib/schemas/__tests__/
    └── index.test.ts                # Zod schema validation
```

### Test Utilities

- **`src/test/setup.ts`** - Global test setup with mocks for OpenAI, fetch, browser APIs
- **`src/test/mocks/openai.ts`** - OpenAI response fixtures and mock utilities

### Writing Tests

When writing new tests:

1. Create a `__tests__` directory adjacent to the source file
2. Name test files with `.test.ts` or `.test.tsx` extension
3. Import test utilities from `@testing-library/react` for component tests
4. Mock external dependencies (OpenAI, fetch) using `vi.mock()`

Example test:
```typescript
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

describe('MyComponent', () => {
  it('renders correctly', () => {
    render(<MyComponent />);
    expect(screen.getByText('Hello')).toBeInTheDocument();
  });
});
```

### Coverage Requirements

The project targets >80% test coverage on:
- Orchestration layer (`src/orchestration/`)
- Service layer (`src/services/`)

Run `npm run test:coverage` to generate a coverage report.

## Project Structure

See [CLAUDE.md](../CLAUDE.md) for detailed architecture documentation including:
- Layered architecture overview
- State machine flow
- Service layer documentation
- API routes reference

## Data Storage

### Video Job Storage

Video jobs are persisted to `.data/video-jobs.json`:
- **Location**: `.data/video-jobs.json` (created automatically)
- **Purpose**: Survives server restarts
- **TTL**: Jobs auto-cleaned after 24 hours
- **Note**: The `.data/` directory is in `.gitignore` and not committed

## Learn More

- [Next.js Documentation](https://nextjs.org/docs)
- [Vitest Documentation](https://vitest.dev/)
- [Testing Library Documentation](https://testing-library.com/)
