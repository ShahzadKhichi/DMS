# Project Progress

Updated: 2026-11-29

## Project summary

SecureVault DMS is a full-stack document management app. The frontend is React, TypeScript, Tailwind CSS, and Framer Motion. The backend is TypeScript, Express, TypeORM, PostgreSQL, and Redis.

## Implemented

- Reorganized the backend into config, controllers, entities, infrastructure, middleware, migrations, routes, services, types, and validators.
- Added registration by email OTP and session-based authentication with access and refresh tokens.
- Added password recovery by email OTP, OTP verification that sets a short-lived, single-use HttpOnly reset cookie, and a separate frontend new-password route. Redis stores only the token hash; the raw reset token is never exposed to frontend JavaScript.
- Added document upload, download, rename, delete, integrity checks, permissions, sharing and revocation.
- Added audit history, audit-chain verification, administrator functions, rate limits, and idempotent request handling.
- Built a consistent Forest & Lime UI with responsive pages, Tailwind styling, Framer Motion transitions, and page-specific Storyset illustrations.
- Gave each login, registration, signup-OTP, recovery-request, and recovery-OTP stage its own left-panel message, color treatment, and illustration while keeping the password-reset screen visually distinct.
- Adjusted the landing headline for medium-width layouts and improved the minimum responsive viewport.
- Expanded the public landing page with responsive navigation, feature and security explanations, workflow steps, calls to action, and a full footer.
- Added smooth in-page scrolling with reduced-motion support.
- Added fail-fast production configuration checks for development secrets, credentials, SMTP, database password, and HTTPS origins; reverse-proxy trust now defaults to zero hops and is configurable.
- Kept access tokens in memory, clear legacy local-storage tokens, and restore browser sessions using the HttpOnly refresh cookie.
- Validate the request Origin across authentication endpoints to block cross-origin form submissions and login-CSRF attempts.
- Added mobile workspace scope navigation and replaced misleading storage/security UI claims with accurate at-rest encryption labels.
- Moved frontend tests under `frontend/src/test/`, separate from page source.
- Added full-stack Docker Compose services for the Nginx frontend, non-root Node API, PostgreSQL, and Redis with readiness checks and persistent data volumes.
- Added root, backend, and frontend setup/documentation guides.

## Validation status

- Frontend tests passed: 8 test files, 14 tests. All tests are under `frontend/src/test/`.
- Frontend TypeScript validation and Vite production build passed.
- Backend production build and typecheck passed.
- Backend unit tests passed: 8 suites, 38 tests.
- Docker Compose built and started all four services; PostgreSQL, Redis, API readiness, and Nginx health checks passed. The frontend and proxied API health endpoints responded successfully.
- Backend auth integration tests ran against the Compose services: 3 passed; 2 hit the shared per-IP auth rate limit in the Jest suite and returned `429` where the tests expected validation/login responses.

## Local development

See [README.md](./README.md), [backend/README.md](./backend/README.md), and [frontend/README.md](./frontend/README.md). Never commit `.env` files or real SMTP credentials.

## Earlier delivery

Commits `812018d` and `534244c` delivered the preceding application completion and themed frontend to `origin/main`. This progress file records subsequent security and UI follow-up work.
