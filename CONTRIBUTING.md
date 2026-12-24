# Contributing to Rivet

Thanks for helping make Rivet a dependable, browser-native HTTP workspace. We welcome focused, well-tested contributions that improve the application, fix bugs, refine the developer experience, or expand the public API catalogue.

All contributions should follow our core engineering principles: **technical accuracy over visual illusions**, **privacy by default**, and **honest verification**.

---

## Table of Contents

- [Getting Started](#getting-started)
- [Adding an API to the Catalogue](#adding-an-api-to-the-catalogue)
- [API Verification and CORS Policy](#api-verification-and-cors-policy)
- [Making Code Changes](#making-code-changes)
- [Verification Before Opening a Pull Request](#verification-before-opening-a-pull-request)
- [Pull Request Guidelines](#pull-request-guidelines)
- [Reporting Security Issues](#reporting-security-issues)
- [Support and Questions](#support-and-questions)
- [Code of Conduct](#code-of-conduct)

---

## Getting Started

### Prerequisites

- **Node.js** 22+ (Node 24 recommended for native TypeScript stripping in `node --test`)
- **npm** (included with Node.js)
- **Git**

### Local Setup

1. Fork and clone the repository:

   ```bash
   git clone https://github.com/hytek-org/rivet.git
   cd rivet
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Start the development server:

   ```bash
   npm run dev
   ```

4. Create a dedicated feature or fix branch from `main` before making changes:

   ```bash
   git checkout -b feat/your-change-name
   ```

---

## Adding an API to the Catalogue

The public API catalogue is a static registry committed directly with the application. There is no submission backend or runtime catalogue service.

To contribute an API, add an endpoint definition to:

```text
src/lib/catalogue/registry.json
```

Then open a pull request with your validation output included.

### Catalogue Contribution Guidelines

- **Check for duplicates first:** Verify that no duplicate or equivalent `id` or `method` + `url` pair already exists in `registry.json`.
- **Match the existing structure:** Use a unique lowercase kebab-case `id` (minimum 3 characters).
- **Provide accurate metadata:** Include a concise `name` (2–80 characters), clear `description` (20–240 characters), supported `category`, HTTP `method`, HTTPS `url`, unique `tags` (up to 24 characters each), and `auth` requirement.
- **Link authoritative sources:** Add `websiteUrl` and `docsUrl` when official provider links are available.
- **Provide safe examples:** Include helpful `sampleParams` or `sampleBody` values when they improve the initial request experience. Do not include `sampleBody` on `GET` requests.
- **Never include secrets:** Do not commit real API keys, tokens, personal information, credentials, or secret-like parameter/body field names.
- **Be conservative with verification:** Leave `corsSupport` as `"unknown"` and `verification.status` as `"not-checked"` unless a maintainer has tested the endpoint directly from a browser and recorded the ISO-8601 `checkedAt` timestamp and verification `note`.
- **Validate locally:** Run the catalogue validator and include its output in your pull request description:

  ```bash
  npm run validate:catalogue
  ```

### Catalogue Fields

| Field | Required | Purpose |
| :--- | :--- | :--- |
| `id` | Yes | Stable, unique lowercase kebab-case identifier used to load an example. |
| `name` | Yes | Human-readable endpoint name (2–80 characters). |
| `description` | Yes | Concise explanation of the endpoint (20–240 characters). |
| `category` | Yes | Discovery category (`development`, `weather`, `social`, `commerce`, or `reference`). |
| `tags` | Yes | Non-empty array of unique search and filtering keywords (up to 24 characters each). |
| `method` | Yes | HTTP request method (`GET`, `POST`, `PUT`, `PATCH`, or `DELETE`). |
| `url` | Yes | Valid HTTPS endpoint URL without embedded credentials. |
| `auth` | Yes | Authentication requirement (`none`, `api-key`, `bearer`, `basic`, or `unknown`). Never include actual secrets. |
| `websiteUrl` | No | Official provider website (HTTPS URL). |
| `docsUrl` | No | Official API documentation (HTTPS URL). |
| `sampleParams` | No | Safe example query parameters (`key`, `value`, and `enabled` only). |
| `sampleBody` | No | Safe example JSON request body string (max 20,000 characters; not allowed for `GET`). |
| `corsSupport` | Yes | `"unknown"` unless explicitly browser-tested (`"browser-tested"`). |
| `verification` | Yes | Verification object containing `status` (`"not-checked"` or `"browser-tested"`), optional ISO-8601 `checkedAt`, and optional `note` (up to 240 characters). |

See [`src/lib/catalogue/catalogue.schema.json`](./src/lib/catalogue/catalogue.schema.json) for the machine-readable schema.

---

## API Verification and CORS Policy

A catalogue entry describes an endpoint—it does **not** guarantee uptime, availability, or browser compatibility.

- **Do not rely on CLI checks for CORS status:** Do not mark an API as `browser-tested` based solely on `curl`, server-side requests, or link checks.
- **Test in a real browser:** Browser CORS behavior must be verified directly from a browser before setting `corsSupport: "browser-tested"`.
- **Record metadata:** Include the ISO-8601 `checkedAt` date-time and a concise `note` describing the test when a maintainer records browser verification.
- **Treat results as point-in-time:** Providers can change CORS headers, rate limits, or policies at any time.

> **Why the validator stays offline:** `npm run validate:catalogue` checks local schema integrity, uniqueness, HTTPS formatting, and secret patterns only. It deliberately makes **no external network requests** during CI because third-party APIs can experience downtime, rate limits, or breaking changes independently of Rivet.

---

## Making Code Changes

When contributing to Rivet's application code:

- **Keep changes focused:** Submit minimal, coherent diffs that match existing repository patterns and conventions.
- **Preserve native browser execution:** Rivet uses the native browser `fetch` API directly. Do not introduce backend proxies, mock adapters, or fabricated HTTP responses in production code.
- **Protect user privacy:** Never persist credentials, bearer tokens, basic auth passwords, or secrets in `localStorage`, history, URLs, logs, screenshots, test fixtures, or pull requests.
- **Use semantic design tokens:** Consume CSS variables from [`src/styles.css`](./src/styles.css) instead of hardcoding colors.
- **Build for accessibility:** Prefer semantic HTML, native controls, visible focus states, and full keyboard operability.
- **Be conservative with dependencies:** Avoid adding new packages unless they solve a real problem that cannot be handled cleanly with the existing stack.
- **Add automated tests:** Write or update unit tests in `tests/` (`tests/rivet.test.ts` and `tests/collections.test.ts`) for logic and behavior changes in `src/lib/`.

---

## Verification Before Opening a Pull Request

Run all applicable checks locally before submitting your pull request:

```bash
npx tsc --noEmit
npm run validate:catalogue
npm test
npm run lint
npm run build
```

For **UI or styling changes**:

- Include screenshots showing the updated interface.
- Include both **light** and **dark** themes when relevant.
- Note the viewport sizes tested (for example, desktop, tablet, and mobile).

---

## Pull Request Guidelines

When opening a pull request:

- Use a clear, descriptive title summarizing the change.
- Explain **what** changed, **why** it is needed, and the implementation approach.
- Include the exact verification steps you ran and their results.
- Link any related GitHub issues.
- Attach screenshots for UI changes.
- For **catalogue contributions**, explain why the endpoint is useful, include `npm run validate:catalogue` output, and explicitly state whether browser CORS behavior was tested.
- Keep pull requests scoped to a single concern—avoid bundling unrelated refactors or formatting changes.

---

## Reporting Security Issues

Do **not** open a public issue or pull request for security vulnerabilities. Please review [`SECURITY.md`](./SECURITY.md) for responsible disclosure instructions and supported versions.

---

## Support and Questions

For usage help, troubleshooting, or general discussion, see [`SUPPORT.md`](./SUPPORT.md) or open a question issue using the repository issue templates.

---

## Code of Conduct

We expect all contributors and maintainers to foster a welcoming, respectful, and collaborative environment. Please read and follow our [Code of Conduct](./CODE_OF_CONDUCT.md) in all project interactions.

Thank you for contributing to Rivet!
