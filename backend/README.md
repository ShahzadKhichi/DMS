# SecureVault Backend

The backend is a TypeScript REST API built with Express, TypeORM, PostgreSQL, and Redis. It owns authentication, document operations, permissions, audit records, and administrative endpoints.

## Requirements

- Node.js 20 or newer and npm.
- PostgreSQL 16 and Redis 7.
- SMTP credentials to deliver registration and password-recovery OTPs.
- Redis and BullMQ for background delivery of OTP emails with retries; API requests enqueue mail instead of waiting for SMTP.

For host-based backend development, start PostgreSQL and Redis from the repository root with `docker compose up -d postgres redis`.

## Containerized stack

The root Compose file builds the API image and runs it with PostgreSQL and Redis. The API waits for both data services to become healthy, applies migrations at startup, and stores encrypted documents in a persistent named volume. It is not published directly to the host; the frontend's Nginx container proxies API and Socket.IO requests to it.

Create `backend/.env` from `.env.example` and configure the required keys, administrator password, and SMTP credentials, then start the entire stack from the repository root:

```sh
docker compose up --build -d
docker compose logs -f backend
```

The API health endpoints are available through the frontend at `/api/health` and `/api/health/ready`. For local API development outside Docker, start only the backing services with `docker compose up -d postgres redis`.

For containerized hot reload, use the development overlay from the repository root:

```sh
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build -d
docker compose -f docker-compose.yml -f docker-compose.dev.yml logs -f backend
```

The overlay bind-mounts `backend/src` and runs `tsx watch`; dependencies remain in a named volume. Stop it with the same `-f` options so Compose targets the same services.

## Configuration

Create a local environment file and edit it for your environment:

```sh
cp .env.example .env
```

Important values:

| Variable | Purpose |
| --- | --- |
| `PORT` | API listen port; defaults to `4000`. |
| `TRUST_PROXY_HOPS` | Number of trusted reverse-proxy hops. Defaults to `0`; set this only to the actual proxy count when the API is reachable exclusively through those proxies. |
| `DATABASE_URL` | PostgreSQL connection string. |
| `REDIS_URL` | Redis connection string, used for OTP challenges, session state, and BullMQ email jobs. |
| `JWT_SECRET` | Secret used for access tokens and OTP hashing; use a unique value of at least 32 characters. |
| `MASTER_KEY_BASE64` | Base64-encoded 32-byte key-encryption key. |
| `STORAGE_DIR` | Local encrypted document storage location. |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_USER`, `MAIL_PASS`, `MAIL_FROM` | SMTP delivery configuration. Use an app-specific SMTP password. |
| `ADMIN_EMAIL`, `ADMIN_USERNAME`, `ADMIN_PASSWORD` | Initial administrator account settings. Use a unique production account and password. |

Generate keys, then fill in the blank secret fields in `.env`:

```sh
openssl rand -hex 32
openssl rand -base64 32
```

Production startup rejects the published development keys/passwords, the sample database password, non-HTTPS browser origins, and missing SMTP credentials. Set `CORS_ORIGIN` to the exact HTTPS frontend origin. Keep `.env` and all real secrets out of version control.

## Install and run

From the repository root:

```sh
npm --prefix backend ci
npm --prefix backend run dev
```

The development server applies database migrations and ensures the bootstrap administrator exists at startup. The API defaults to `http://localhost:4000`; health checks are available at `/api/health` and `/api/health/ready`.

When deploying behind a reverse proxy, set `TRUST_PROXY_HOPS` to the exact number of trusted hops. The Compose stack uses one internal Nginx proxy and does not publish the backend port. Do not expose the API directly while trusting forwarded client IP headers.

## API workflows

- `POST /api/auth/register` starts registration and queues an OTP email for the background BullMQ worker.
- `POST /api/auth/register/verify` verifies the OTP and creates a session.
- `POST /api/auth/password/forgot` queues a password-recovery OTP without disclosing whether the email is registered.
- `POST /api/auth/password/verify` validates the OTP and sets a short-lived reset cookie.
- `POST /api/auth/password/reset` consumes that cookie and sets the new password.

The reset token is single-use, short-lived, independent from the OTP, and delivered only through an HttpOnly, SameSite=Strict cookie. Redis stores its hash; the raw token is not returned in JSON or exposed to frontend JavaScript.

OTP messages are delivered by the asynchronous `auth-email` BullMQ worker. Jobs retry transient SMTP failures and store the OTP encrypted with the configured master key. Emails include branded HTML and plain-text alternatives; SMTP delivery never runs inside the registration or password-reset HTTP request.

Authentication endpoints check the browser `Origin` against `CORS_ORIGIN`, blocking cross-origin form submissions and login-CSRF attempts that could otherwise exploit same-site cookies from a sibling subdomain. Non-browser clients without an `Origin` header may still use the API.

Document and user APIs require a valid bearer access token. Administrative endpoints also require an administrator role, and document services enforce ownership or effective share permissions for each operation. Frontend route guards improve navigation but do not replace these API checks.

## Commands

```sh
npm run dev            # Watch the API
npm run build          # Compile production JavaScript
npm start              # Run the compiled server
npm run migrate        # Apply migrations
npm run seed           # Ensure the bootstrap administrator exists
npm run typecheck      # Type-check source and tests
npm test               # Run the backend Jest suite
npm run test:unit      # Run unit tests
npm run test:integration # Run integration and security tests
```

Run npm commands from `backend/`, or prefix them with `npm --prefix backend`.

Integration tests expect their configured PostgreSQL and Redis instances to be available.
