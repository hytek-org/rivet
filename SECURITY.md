# Security Policy

## Supported Versions

| Version | Supported |
| --- | --- |
| 1.x | :white_check_mark: |
| < 1.0 | :x: |

## Reporting a Vulnerability

If you discover a security vulnerability in Rivet, please **do not** open a public GitHub issue.

Instead, report it privately via [GitHub Security Advisories](https://github.com/hytek-org/rivet/security/advisories/new) with:

- A clear description of the vulnerability and its potential impact.
- Steps to reproduce or a minimal proof of concept.
- Affected browser, OS, or version details (if relevant).

## What to Expect

- We aim to acknowledge reports within **3 business days**.
- Validated vulnerabilities will be prioritized for a fix in the next `1.x` release and coordinated before public disclosure.

## Security Architecture Notes

- Rivet runs entirely in the browser and has no backend proxy.
- Authentication credentials (Bearer tokens, Basic Auth) are sent directly to your target endpoint and are never stored in `localStorage`.
- Sensitive headers (`Authorization`, `Proxy-Authorization`, `Cookie`, `Set-Cookie`, `X-API-Key`, `X-Auth-Token`, `X-Access-Token`, `X-CSRF-Token`, etc.) are stripped from saved request history.
