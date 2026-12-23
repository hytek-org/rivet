# Rivet

A minimal, dependable, browser-based HTTP workspace for developers.

Build HTTP requests, inspect responses, debug APIs, and explore public REST APIs directly from your browser—with no backend proxy, no mock responses, and no account required.

Built with React 19, TypeScript, TanStack Router, Vite, and Tailwind CSS v4.

- **Repository:** [github.com/hytek-org/rivet](https://github.com/hytek-org/rivet)

---

## Features

- **Real Browser HTTP Engine:** Executes genuine requests via the native Fetch API (`window.fetch`) and `AbortController`. Never fabricates or mocks responses.
- **HTTP Methods:** Supports `GET`, `POST`, `PUT`, `PATCH`, and `DELETE` with method-appropriate body handling.
- **Query Parameters:** Add, edit, remove, and toggle parameters with `URLSearchParams` encoding. Preserves duplicate keys and existing URL parameters.
- **Headers & Restricted Header Detection:** Manage custom request headers with autocomplete and inline warnings for browser-forbidden headers (`Host`, `Cookie`, `Set-Cookie`, `Origin`, `Referer`, `Content-Length`, `Sec-*`, `Proxy-*`, etc.).
- **JSON & Raw Body Editor:** Real-time JSON syntax validation with line/column error reporting, one-click formatting, sample payloads, and automatic `Content-Type: application/json; charset=utf-8` when not overridden.
- **Authentication:** Supports **Bearer Token** and **Basic Auth** (with UTF-8-safe Base64 encoding). Warns if an active Auth configuration overrides a manual `Authorization` header. Credentials are never persisted.
- **Cancellation & Timeouts:** Selectable request timeouts (`10s`, `30s`, `60s`, `120s`) with in-flight cancellation via `AbortController`. Cancelled requests are clearly distinguished from timeouts and network errors.
- **Response Inspection:**
  - Status badge, latency (`performance.now()`), and payload size (transparent about decoded UTF-8 bytes vs. wire transfer size).
  - Pretty-printed JSON and raw text views, with a render safeguard for very large payloads.
  - Proper handling for `204/205/304` empty responses, binary content types, and invalid JSON declared as `application/json`.
  - Filterable response headers and copy actions with safe clipboard error handling.
- **Honest Error Classification:** Distinguishes invalid URLs, invalid headers, aborts, timeouts, offline state, mixed content (`https://` → `http://`), and opaque browser Fetch rejections (explaining that browsers do not expose whether the underlying cause was CORS, DNS, or TLS).
- **Public API Explorer:** Searchable, category-filtered catalogue of CORS-enabled public APIs that open directly in the Playground with sample params and bodies.
- **Privacy-First Local History:** Bounded `localStorage` history (max 50 entries) with sensitive headers stripped (`Authorization`, `Proxy-Authorization`, `Cookie`, `Set-Cookie`, `X-API-Key`, `X-Auth-Token`, `X-Access-Token`, `X-CSRF-Token`, etc.) and runtime validation on load.
- **Keyboard-First Workflow:**
  - `⌘K` / `Ctrl+K` — Open command palette
  - `⌘↵` / `Ctrl+↵` — Send request in Playground
  - `Esc` — Close dialogs and drawers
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
| `npm test` | Run unit & integration tests (`node --test tests/rivet.test.ts`) |
| `npm run lint` | Run ESLint across the repository |
| `npm run check` | Check formatting with Prettier |
| `npm run format` | Format files with Prettier and fix lint issues |
| `npm run generate-routes` | Regenerate TanStack Router `routeTree.gen.ts` |

---

## Project Structure

```text
rivet/
├── src/
│   ├── components/
│   │   ├── history/
│   │   │   └── HistoryPanel.tsx      # Slide-over history drawer in Playground
│   │   ├── layout/
│   │   │   ├── AppHeader.tsx         # Navigation, search trigger, theme toggle
│   │   │   ├── AppLayout.tsx         # App shell, footer, global ⌘K shortcut
│   │   │   └── brand/RivetLogo.tsx   # Theme-aware geometric brand mark
│   │   ├── request/
│   │   │   ├── RequestBuilder.tsx    # Method, URL, timeout, send/cancel, tabs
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
│   │       └── CommandPalette.tsx    # Keyboard-accessible quick search (⌘K)
│   ├── lib/
│   │   ├── catalogue/endpoints.ts    # Curated public CORS-enabled APIs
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
│   │   ├── __root.tsx                # Root layout route
│   │   ├── index.tsx                 # Homepage
│   │   ├── playground.tsx            # Interactive HTTP workspace
│   │   ├── explore.tsx               # Public API directory
│   │   ├── history.tsx               # Request history manager
│   │   └── docs.tsx                  # Technical documentation
│   └── styles.css                    # Tailwind CSS v4 tokens and base styles
└── tests/
    └── rivet.test.ts                 # Unit & integration tests (node:test)
```

---

## Browser Limitations

Because Rivet runs entirely in your browser:

1. **CORS:** Remote APIs must send appropriate `Access-Control-Allow-Origin` headers for browser JavaScript to read responses.
2. **Forbidden Headers:** Headers managed by the user agent (`Host`, `Cookie`, `Set-Cookie`, `Origin`, `Referer`, `Content-Length`, `Sec-*`, `Proxy-*`, etc.) cannot be set via `fetch`.
3. **Mixed Content:** When served over `https://`, browsers block unencrypted `http://` requests.
4. **Opaque Network Errors:** Browsers do not expose whether a rejected `fetch()` failed due to CORS, DNS, TLS, or network loss.

---

## Contributing

Issues and pull requests are welcome at [github.com/hytek-org/rivet](https://github.com/hytek-org/rivet).

If Rivet is useful to you, consider giving it a **star on GitHub**!

---

## License

See [LICENSE](./LICENSE).
