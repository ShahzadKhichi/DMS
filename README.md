# SecureVault DMS

SecureVault is a document-management application with a React and Tailwind CSS frontend and a TypeScript/Express backend. It provides authenticated document storage, controlled sharing, integrity checks, audit history, and administrative workflows.

## Features

- Email OTP verification during account registration.
- Email OTP password recovery with a separate OTP verification and new-password step.
- Authenticated document upload, download, rename, delete, and integrity verification.
- Viewer/editor sharing with revocation.
- Audit history for document activity and administrative audit-chain verification.
- Role-aware administration, rate limits, refresh-token sessions, and request idempotency.
- Forest & Lime themed responsive UI, Framer Motion effects, and Storyset illustrations.

## Repository layout

```text
backend/     Express API, TypeORM entities and migrations, services, and tests
frontend/    React, TypeScript, Tailwind CSS, UI pages, and frontend tests
docker-compose.yml  Local PostgreSQL and Redis services
PROGRESS.md  Project implementation and verification summary
```

## Requirements

- Node.js 20 or newer and npm.
- Docker with the Compose plugin, or accessible PostgreSQL 16 and Redis 7 services.

## Local development

1. Start the supporting services from the repository root:

   ```sh
   docker compose up -d
   ```

2. Configure backend environment variables:

   ```sh
   cp backend/.env.example backend/.env
   ```

   Generate and set a unique `JWT_SECRET`, a random 32-byte base64 `MASTER_KEY_BASE64`, a strong administrator password, and valid SMTP credentials. Production mode also requires an HTTPS `CORS_ORIGIN`. Never commit `backend/.env` or real credentials.

3. Install dependencies and start the API and frontend in separate terminals:

   ```sh
   npm --prefix backend ci
   npm --prefix backend run dev
   ```

   ```sh
   npm --prefix frontend ci
   npm --prefix frontend run dev
   ```

   The API listens on port `4000`; Vite serves the frontend on port `5173` and proxies API requests to the backend.

## Validation

```sh
npm --prefix backend run typecheck
npm --prefix backend test
npm --prefix frontend test
npm --prefix frontend run build
```

Backend integration tests need PostgreSQL and Redis running with the test environment configuration.

See [backend/README.md](./backend/README.md) and [frontend/README.md](./frontend/README.md) for service-specific setup. The current delivery and verification notes are in [PROGRESS.md](./PROGRESS.md).
