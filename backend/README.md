# SecureVault Backend

The backend is a TypeScript REST API built with Express, TypeORM, PostgreSQL, and Redis. It owns authentication, document operations, permissions, audit records, and administrative endpoints.

## Requirements

- Node.js 20 or newer and npm.
- PostgreSQL 16 and Redis 7.
- SMTP credentials to deliver registration and password-recovery OTPs.

From the repository root, start the default PostgreSQL and Redis containers with `docker compose up -d`.

## Configuration

Create a local environment file and edit it for your environment:

```sh
cp .env.example .env
```

Important values:

| Variable | Purpose |
| --- | --- |
| `PORT` | API listen port; defaults to `4000`. |
| `DATABASE_URL` | PostgreSQL connection string. |
| `REDIS_URL` | Redis connection string, used for OTP challenges and session state. |
| `JWT_SECRET` | Secret used for access tokens and OTP hashing; use a unique value of at least 32 characters. |
| `MASTER_KEY_BASE64` | Base64-encoded 32-byte key-encryption key. |
| `STORAGE_DIR` | Local encrypted document storage location. |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_USER`, `MAIL_PASS`, `MAIL_FROM` | SMTP delivery configuration. Use an app-specific SMTP password. |
| `ADMIN_EMAIL`, `ADMIN_USERNAME`, `ADMIN_PASSWORD` | Initial administrator account settings. Change the sample password. |

Keep `.env` and all real secrets out of version control.

## Install and run

From the repository root:

```sh
npm --prefix backend ci
npm --prefix backend run dev
```

The development server applies database migrations and ensures the bootstrap administrator exists at startup. The API defaults to `http://localhost:4000`; health checks are available at `/api/health` and `/api/health/ready`.

## API workflows

- `POST /api/auth/register` starts registration and emails an OTP.
- `POST /api/auth/register/verify` verifies the OTP and creates a session.
- `POST /api/auth/password/forgot` requests a password-recovery OTP without disclosing whether the email is registered.
- `POST /api/auth/password/verify` validates the OTP and returns a short-lived reset token.
- `POST /api/auth/password/reset` consumes the reset token and sets the new password.

The reset token is single-use, short-lived, and independent from the OTP. Do not log or persist the raw token outside the current reset flow.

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
