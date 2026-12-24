# Rivet

A minimal, dependable, browser-based HTTP workspace for developers.

Build HTTP requests, inspect responses, organize private API collections locally, debug APIs, and explore public REST APIs directly from your browser—with no backend proxy, no mock responses, and no account required.

Built with React 19, TypeScript, TanStack Router, Vite, and Tailwind CSS v4.

- **Repository:** [github.com/hytek-org/rivet](https://github.com/hytek-org/rivet)

---

## Features

- **Real Browser HTTP Engine:** Executes genuine requests via the native Fetch API (`window.fetch`) and `AbortController`. Never fabricates or mocks responses.
- **HTTP Methods:** Supports `GET`, `POST`, `PUT`, `PATCH`, and `DELETE` with method-appropriate body handling.
- **Query Parameters:** Add, edit, duplicate, remove, and toggle parameters with `URLSearchParams.append()` encoding. Preserves duplicate keys and existing URL parameters with bidirectional URL sync.
- **Headers & Restricted Header Detection:** Manage custom request headers with autocomplete and inline warnings for browser-forbidden headers (`Accept-Charset`, `Accept-Encoding`, `Access-Control-Request-*`, `Connection`, `Content-Length`, `Cookie`, `Cookie2`, `Date`, `DNT`, `Expect`, `Host`, `Keep-Alive`, `Origin`, `Referer`, `Set-Cookie`, `Set-Cookie2`, `TE`, `Trailer`, `Transfer-Encoding`, `Upgrade`, `Via`, `Sec-*`, `Proxy-*`).
- **JSON & Raw Body Editor:** Supports `none`, `json`, and `text` modes with real-time JSON syntax validation (line/column error reporting), one-click 2-space formatting, sample payloads, and automatic `Content-Type: application/json; charset=utf-8` when not overridden.
- **Authentication:** Supports **Bearer Token** and **Basic Auth** (with UTF-8-safe Base64 encoding). Overrides any manual `Authorization` header while active, masks secrets by default, and never persists Playground credentials.
- **Cancellation, Timeouts & Redacted cURL:** Selectable request timeouts (`10s`, `30s`, `60s`, `120s`) with in-flight cancellation via `AbortController`. Copy cURL commands with restricted headers skipped and sensitive values replaced with `<redacted>`.
- **Response Inspection:**
  - Status badge, latency (`performance.now()`), and payload size (transparent about decoded UTF-8 bytes vs. wire transfer size).
  - Interactive `JsonViewer` with expand/collapse all, text search (up to 250 matches), JSONPath copy, wrap toggle, and line numbers in Raw view.
  - Render safeguard truncating display payloads above `200,000` characters while keeping clipboard copy intact.
  - Proper handling for `204/205/304` empty responses, binary content types (`arrayBuffer()` byte summary), and invalid JSON declared as `application/json`.
  - Filterable response headers and copy actions with safe clipboard error handling.
- **Honest Error Classification:** Distinguishes `invalid_url`, `invalid_header`, `abort`, `timeout`, `mixed_content` (`https://` → `http://`), offline state, and opaque browser Fetch rejections (`network`), explaining honestly that browsers do not expose whether the underlying cause was CORS, DNS, or TLS.
- **Private Local Collections (`/collections`):**
  - Organize APIs into collections and nested folders stored locally in IndexedDB (`rivet_collections_db`)—never uploaded to Rivet servers.
  - Reusable environments with `{{variable}}` substitution at execution time, masked secret variables, and unresolved-variable warnings.
  - **Import:** Rivet Collection JSON, Postman Collection v2.1 JSON, OpenAPI 3.x JSON, OpenAPI 3.x YAML, and cURL commands with preview and duplicate handling (`skip`, `keep_both`, `replace`).
  - **Export:** Single requests, folders, collections, selected collections, or full workspace as Rivet JSON, Postman v2.1 JSON, OpenAPI 3.x JSON, or cURL (with downloadable ZIP bundling for multi-collection/workspace exports and credential redaction by default).
  - Collapsible and resizable sidebar workspace.
- **Public API Explorer (`/explore`):** Searchable, category- and auth-filtered static catalogue (`src/lib/catalogue/registry.json`) with persisted Cards/List view (`rivet_explore_view`) that opens directly in the Playground with sample params and bodies.
- **Privacy-First Local History (`/history`):** Bounded `localStorage` history (max 50 entries under `rivet_request_history`) with automatic redaction of URL userinfo, sensitive query/OAuth fragment params, sensitive headers, and secret-like JSON body keys. Plain `text` bodies are omitted, failed entries store only a generic `Request failed` marker, and stored entries are validated and re-sanitized on load.
- **Keyboard-First Workflow:**
  - `⌘K` / `Ctrl+K` — Open command palette
  - `⌘↵` / `Ctrl+↵` — Send request (Playground / Collections)
  - `↑` / `↓` / `↵` — Navigate command palette results
  - `Esc` — Close dialogs, menus, and drawers
- **Light & Dark Themes:** Canvas light (`#F5F5F3`) and Graphite dark (`#17191D`) themes with a pre-hydration bootstrap script to avoid theme flash.

---

## Getting Started

### Prerequisites

- Node.js 24+ (for native TypeScript test execution via `node --test`)
- npm or pnpm

### Installation

```bash
git clone https://github.com/hytek-org/rivet.git
cd rivet
npm install
```

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Vite dev server on `http://localhost:3000` |
| `npm run build` | Build production bundle into `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run validate:catalogue` | Validate `src/lib/catalogue/registry.json` offline |
| `npm test` | Run unit & integration tests (`tests/rivet.test.ts` & `tests/collections.test.ts`) |
| `npm run lint` | Run ESLint across the repository |
| `npm run check` | Check formatting with Prettier |
| `npm run format` | Format files with Prettier and fix lint issues |
| `npm run generate-routes` | Regenerate TanStack Router `routeTree.gen.ts` |

---

## Project Structure

```text
rivet/
├── .github/
│   ├── ISSUE_TEMPLATE/               # Bug report, feature request, question, config
│   ├── workflows/
│   │   ├── ci.yml                    # Typecheck, catalogue validation, lint, test, build
│   │   └── deploy-pages.yml          # Verified GitHub Pages deployment
│   ├── dependabot.yml                # Automated dependency updates
│   └── PULL_REQUEST_TEMPLATE.md      # Pull request checklist
├── scripts/
│   └── validate-catalogue.mjs        # Offline static registry validator
├── src/
│   ├── components/
│   │   ├── collections/
│   │   │   ├── CollectionTree.tsx    # Searchable sidebar tree & actions
│   │   │   ├── EnvironmentModal.tsx  # Local environments & {{vars}} editor
│   │   │   ├── ExportModal.tsx       # Multi-format & ZIP export with redaction
│   │   │   └── ImportModal.tsx       # Preview & transactional multi-format import
│   │   ├── history/
│   │   │   └── HistoryPanel.tsx      # Slide-over history drawer in Playground
│   │   ├── home/
│   │   │   └── RequestWorkspacePreview.tsx # Hero workspace preview
│   │   ├── layout/
│   │   │   ├── AppHeader.tsx         # Navigation, search trigger, theme toggle
│   │   │   ├── AppLayout.tsx         # App shell, footer, global ⌘K shortcut
│   │   │   └── brand/RivetLogo.tsx   # Theme-aware geometric brand mark
│   │   ├── marketing/
│   │   │   ├── HowItWorks.tsx        # Workflow step walkthrough
│   │   │   ├── LiveRequestDemo.tsx   # Live interactive request section
│   │   │   └── NetworkCanvas.tsx     # Hero optical contour canvas
│   │   ├── request/
│   │   │   ├── RequestBuilder.tsx    # Method, URL, timeout, send/cancel, cURL, tabs
│   │   │   ├── QueryEditor.tsx       # Query param table and live preview
│   │   │   ├── HeadersEditor.tsx     # Header table with restricted warnings
│   │   │   ├── BodyEditor.tsx        # JSON/text body editor and validation
│   │   │   └── AuthEditor.tsx        # Bearer and Basic auth controls
│   │   ├── response/
│   │   │   ├── ResponseViewer.tsx    # Status, latency, size, body/headers/metadata
│   │   │   ├── ResponseHeaders.tsx   # Searchable response header table
│   │   │   └── ResponseMetadata.tsx  # Execution details and runtime notes
│   │   └── ui/
│   │       ├── Badge.tsx             # Token-based method and status badges
│   │       ├── Button.tsx            # Accessible button variants
│   │       ├── CommandPalette.tsx    # Keyboard-accessible quick search (⌘K)
│   │       └── JsonViewer.tsx        # Tree/raw JSON viewer with search & JSONPath
│   ├── lib/
│   │   ├── catalogue/
│   │   │   ├── catalogue.schema.json # Machine-readable registry schema
│   │   │   ├── endpoints.ts          # Registry exports & types
│   │   │   └── registry.json         # Static public API directory
│   │   ├── collections/
│   │   │   ├── exporters.ts          # Rivet, Postman v2.1, OpenAPI, cURL exporters
│   │   │   ├── importers.ts          # Rivet, Postman v2.1, OpenAPI JSON/YAML, cURL importers
│   │   │   ├── storage.ts            # IndexedDB persistence (rivet_collections_db)
│   │   │   ├── types.ts              # Collection, folder, request, env types
│   │   │   ├── variables.ts          # {{variable}} substitution engine
│   │   │   └── zip.ts                # Client-side ZIP archive builder
│   │   ├── history/
│   │   │   ├── storage.ts            # Sanitized localStorage persistence
│   │   │   └── types.ts              # History entry types
│   │   ├── http/
│   │   │   ├── client.ts             # Core Fetch engine, URL/auth/JSON helpers
│   │   │   ├── errors.ts             # Honest Fetch error classification
│   │   │   ├── restrictedHeaders.ts  # WHATWG Fetch forbidden headers
│   │   │   └── types.ts              # Request, response, and error types
│   │   ├── theme/useTheme.ts         # Light/dark theme hook
│   │   └── utils.ts                  # cn, formatBytes, copyToClipboard
│   ├── routes/
│   │   ├── __root.tsx                # Root layout route & 404 Not Found page
│   │   ├── index.tsx                 # Homepage
│   │   ├── playground.tsx            # Interactive HTTP workspace
│   │   ├── collections.tsx           # Private local API collections workbench
│   │   ├── explore.tsx               # Public API directory (Cards/List view)
│   │   ├── history.tsx               # Request history canvas inspector
│   │   └── docs.tsx                  # Technical documentation
│   ├── main.tsx                      # Application entry point
│   ├── router.tsx                    # TanStack Router setup (basepath-aware)
│   ├── routeTree.gen.ts              # Generated route tree
│   └── styles.css                    # Tailwind CSS v4 tokens and base styles
├── tests/
│   ├── collections.test.ts           # Collections storage, import/export, vars tests
│   └── rivet.test.ts                 # HTTP engine, errors, and history tests
├── CONTRIBUTING.md                   # Contribution & catalogue guidelines
├── CODE_OF_CONDUCT.md                # Community standards
├── SECURITY.md                       # Vulnerability disclosure policy
├── SUPPORT.md                        # Help & troubleshooting guide
└── vite.config.ts                    # Vite config with dynamic base path support
```

---

## Browser Limitations

Because Rivet runs entirely in your browser:

1. **CORS:** Remote APIs must send appropriate `Access-Control-Allow-Origin` headers for browser JavaScript to read responses.
2. **Forbidden Headers:** Headers managed by the user agent (`Host`, `Cookie`, `Set-Cookie`, `Origin`, `Referer`, `Content-Length`, `Sec-*`, `Proxy-*`, etc.) cannot be set via `fetch`.
3. **Mixed Content:** When served over `https://`, browsers block unencrypted `http://` requests.
4. **Opaque Network Errors:** Browsers do not expose whether a rejected `fetch()` failed due to CORS, DNS, TLS, or network loss.

---

## Contributing & Community

- **Contributing:** See [CONTRIBUTING.md](./CONTRIBUTING.md) for local setup, PR standards, and adding public APIs to the catalogue.
- **Security:** Report vulnerabilities privately via [SECURITY.md](./SECURITY.md).
- **Support:** See [SUPPORT.md](./SUPPORT.md) for troubleshooting and questions.
- **Code of Conduct:** See [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md).

If Rivet is useful to you, consider giving it a **star on GitHub**!

---

## License

See [LICENSE](./LICENSE).
