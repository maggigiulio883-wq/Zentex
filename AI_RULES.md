# AI Rules for Zentex

## Tech Stack (5‑10 bullet points)

- **Electron** – Core framework for the desktop application ( Electron ^45.5.0 ).
- **Node.js** – Runtime for background scripts and package management.
- **@anthropic-ai/sdk** – Official SDK for interacting with Anthropic LLM models.
- **electron‑updater** – Handles automatic app updates ( electron-updater ^6.8.11 ).
- **@playwright/test** – End‑to‑end testing framework ( @playwright/test ^1.65.1 ).
- **@axe-core/playwright** – Accessibility testing within Playwright suites ( ^4.14.1 ).
- **electron‑builder** – Packaging and distribution tool ( ^26.18.0 ).

## Library Usage Rules

| Category | What to Use | When / Why |
|----------|-------------|------------|
| **AI model calls** | `@anthropic-ai/sdk` only | All LLM interactions must go through this SDK; never call raw HTTP endpoints or other AI providers from the renderer. |
| **Auto‑updates** | `electron-updater` | Delegate update checking and installation to this library; do not implement custom update logic or use other update mechanisms. |
| **Testing** | `@playwright/test` for E2E tests; `@axe-core/playwright` for accessibility checks | Place test files under `tests/` and keep all UI automation in Playwright specs. Use axe‑core only within a Playwright test context. |
| **Packaging / Distribution** | `electron-builder` (configured in `package.json`) | All build commands (`npm run dist`) must use electron‑builder; do not eject or replace with other tools. |
| **General dependencies** | Add only when a clear need is demonstrated and no existing library satisfies it | Before adding a new npm package, verify that an existing dependency cannot be extended; keep the `dependencies` section minimal. |
| **Native OS interactions** | Use Electron APIs (`ipcRenderer`, `nodeIntegration`, etc.) | Prefer Electron built‑in modules for file system, protocols, or system calls; avoid random Node.js packages that expose unnecessary surface area. |
| **Version management** | Lock versions via `package.json` and `package-lock.json` | Do not manually edit versions; rely on `npm install` and the lockfile to keep reproducible builds. |
| **Dev dependencies** | Keep test‑related packages (`@playwright/test`, `@axe-core/playwright`) in `devDependencies` | Production bundles should not include test code; these are installed only in development / CI environments. |

---

**Enforcement:** Any pull request that introduces a new runtime dependency must include a justification comment in the PR description linking to the rule it satisfies. Violations will be flagged in code review.
