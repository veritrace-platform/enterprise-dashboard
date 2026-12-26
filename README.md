# VeriTrace Enterprise Dashboard

The web application in which a company runs its cold chain: products and lots, inventory, shipments and their
handovers, live temperatures, early warnings, shelf life, and recalls.

Documentation of the whole platform lives in [veritrace](https://github.com/veritrace-platform/veritrace); the screens
of this application are specified in
[enterprise-dashboard.md](https://github.com/veritrace-platform/veritrace/blob/main/docs/frontend/enterprise-dashboard.md).

## What it does

| Area | Routes under `/[locale]` | Content |
| --- | --- | --- |
| Overview | `/` | Shipments by status, open early warnings, forecast quality, open breaches, recent recalls |
| Shipments | `/shipments`, `/shipments/new`, `/shipments/[id]`, `/shipments/[id]/label` | Creation, carrier and driver assignment, pickup codes, SSCC label, journey map, event history with its hash chain |
| Cold chain | on `/shipments/[id]` | Live temperature chart with the forecast line, thermal exposure, estimated expiration date |
| Alerts | `/alerts` | Breaches, early warnings, shelf-life alerts, recalls |
| Catalog and stock | `/catalog/products`, `/catalog/locations`, `/lots`, `/inventory` | Products with storage range and shelf-life factor (Q10), facilities with a geo-fence, lots, balances |
| Administration | `/users`, `/settings`, `/settings/tenant` | Accounts and roles, profile and password, company |

The interface is complete in Vietnamese (default) and English.

## Tech stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 with Radix primitives, TanStack Query,
`openapi-typescript` and `openapi-fetch`, Zod, next-intl, iron-session, Apache ECharts, Leaflet, bwip-js, Biome,
Vitest, and Playwright.

## Getting started

Requirements: Node.js 24 (`.nvmrc`), pnpm through Corepack, and a running backend. In
[platform-infrastructure](https://github.com/veritrace-platform/platform-infrastructure), `make up-apps` starts the
backend and `make seed` creates demonstration data.

```bash
pnpm install
cp .env.example .env.local   # set SESSION_SECRET: openssl rand -base64 32
pnpm dev --port 3001
```

Open <http://localhost:8001>. That is the gateway, which puts the application, the API, and the notification socket on
one origin; opening port 3001 directly leaves the live notifications out.

| Variable | Purpose |
| --- | --- |
| `API_BASE_URL` | Gateway address for calls made by the Next.js server |
| `SESSION_SECRET` | Encrypts the session cookie; at least 32 random bytes |
| `NEXT_PUBLIC_WS_URL` | Optional; the notification socket when it is not on the same origin |

## Scripts

| Command | Purpose |
| --- | --- |
| `pnpm dev`, `pnpm build`, `pnpm start` | Development server, production build, and serving that build |
| `pnpm lint`, `pnpm lint:fix`, `pnpm typecheck` | Biome and the TypeScript compiler |
| `pnpm test` | Unit tests |
| `pnpm test:e2e` | Browser tests on the production build; run `pnpm build` first |
| `pnpm api:generate` | Regenerate the API types from the sibling checkouts of the backend services |

## Structure

```text
src/
  app/[locale]/   Routes
  app/bff/        Session endpoints: they keep the refresh token in an encrypted, HttpOnly cookie
  app/api/v1/     Proxy to the gateway for direct access to the dev server
  components/     App shell and shared UI
  features/       One folder per area; cold-chain/ holds the chart, forecasts, and shelf life
  lib/            API client, session, GS1 checks, notification socket
  messages/       Translations: vi.json, en.json
tests/            Unit tests
e2e/              Browser tests with a stand-in gateway and a fake API; they need no backend
```

## Conventions

- Types come from the OpenAPI documents. Do not write API types by hand.
- Every text goes into both catalogs. `tests/messages.test.ts` fails when they differ or when a component contains
  Vietnamese text.
- Notifications tell the application what changed; the lists are then read again from the API.
- CI runs lint, types, unit tests, the production build, and the browser tests on every pull request.

## Related application

Drivers and dock staff use [driver-mobile-pwa](https://github.com/veritrace-platform/driver-mobile-pwa).
