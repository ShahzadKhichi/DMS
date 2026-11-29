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
- Added animated, accessible FAQ disclosures and clearer navigation to the landing page.
- Added smooth in-page scrolling with reduced-motion support.
- Added fail-fast production configuration checks for development secrets, credentials, SMTP, database password, and HTTPS origins; reverse-proxy trust now defaults to zero hops and is configurable.
- Kept access tokens in memory, clear legacy local-storage tokens, and restore browser sessions using the HttpOnly refresh cookie.
- Validate the request Origin across authentication endpoints to block cross-origin form submissions and login-CSRF attempts.
- Added mobile workspace scope navigation and replaced misleading storage/security UI claims with accurate at-rest encryption labels.
- Moved frontend tests under `frontend/src/test/`, separate from page source.
- Added full-stack Docker Compose services for the Nginx frontend, non-root Node API, PostgreSQL, and Redis with readiness checks and persistent data volumes.
- Added a Compose development overlay with frontend/backend source bind mounts, isolated dependency volumes, Vite HMR, and `tsx watch`.
- Added explicit authenticated and admin-only frontend routes; successful sign-in and signup verification replace the auth URL with `/dashboard`, while guest access to private routes redirects to sign in.
- Changed the account avatar into a keyboard-accessible profile menu with explicit sign-out actions and error feedback.
- Centralized authenticated fetch/retry handling so protected downloads also refresh expired tokens; rejected refresh sessions clear the frontend user state.
- Added backend integration assertions for unauthenticated document/admin requests and kept admin/document authorization enforced server-side.
- Enlarged the authentication and password-recovery illustrations on desktop and mobile, and changed both OTP stages to a six-slot input that supports paste, numeric keyboards, and one-time-code autofill.
- Moved registration and password-reset OTP email delivery out of request handlers and onto a Redis-backed BullMQ queue. The background worker retries SMTP failures; queue payloads encrypt OTPs with the configured master key.
- Added a branded responsive HTML OTP email with a plain-text alternative, expiration and anti-phishing guidance, and focused tests for templates, encrypted payloads, and non-blocking delivery.
- Added a frontend auth integration test confirming a successful sign-in replaces `/login` with `/dashboard`; the dashboard profile control opens its menu and signs out only from the explicit action.
- Added root, backend, and frontend setup/documentation guides.

## Validation status

- Frontend tests passed: 10 test files, 25 tests. All tests are under `frontend/src/test/`.
- Frontend TypeScript validation and Vite production build passed.
- Backend production build and typecheck passed.
- Backend tests passed: 17 suites, 61 unit/integration/security tests. Integration verifies that registration returns while the email worker is blocked in delivery and that queue failure removes the pending registration challenge.
- The backend test command exits successfully but Jest reports an open-handle warning after completion.
- The authentication rate limit remains 30 attempts per 15 minutes outside tests; the Jest environment uses a higher per-IP limit to keep multi-flow integration tests isolated from one another.
- Production and development Compose configurations validate. The development stack is running with all four services healthy; API readiness works through Vite, source bind mounts are present, and a live browser check confirmed frontend HMR. The backend runs `tsx watch` against its bind-mounted source.
- Browser flow checks confirmed sign-in lands at `/dashboard`, the account control opens without signing out, explicit sign-out returns to `/login`, and mobile FAQ navigation/scrolling works without horizontal overflow.

## Local development

See [README.md](./README.md), [backend/README.md](./backend/README.md), and [frontend/README.md](./frontend/README.md). Never commit `.env` files or real SMTP credentials.

## Earlier delivery

Commits `812018d` and `534244c` delivered the preceding application completion and themed frontend to `origin/main`. This progress file records subsequent security and UI follow-up work.
