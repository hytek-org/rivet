# Contributing to Rivet

Thanks for your interest in contributing to Rivet.

## Getting Started

1. Fork and clone the repository:
   ```bash
   git clone https://github.com/hytek-org/rivet.git
   cd rivet
   npm install
   ```
2. Start the dev server:
   ```bash
   npm run dev
   ```
3. Create a feature or fix branch from `main`.

## Making Changes

- Keep changes focused, minimal, and consistent with existing patterns.
- Reuse design tokens from `src/styles.css` rather than hardcoding colors.
- Do not mock or fabricate HTTP responses in production code; Rivet executes real browser `fetch` requests.
- Never persist credentials, tokens, or secrets in `localStorage` or logs.
- Add or update unit tests in `tests/rivet.test.ts` for logic changes in `src/lib/`.

## Verification Before Opening a PR

Run these checks locally:

```bash
npx tsc --noEmit
npm test
npm run lint
npm run build
```

## Pull Requests

- Use a clear, descriptive title.
- Explain what changed and why.
- Include screenshots for UI changes (light and dark mode when relevant).
- Link any related issue.

## Code of Conduct

Please follow our [Code of Conduct](./CODE_OF_CONDUCT.md) in all interactions.
