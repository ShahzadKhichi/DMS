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
docker-compose.yml  Full-stack frontend, API, PostgreSQL, and Redis services
PROGRESS.md  Project implementation and verification summary
```

## Requirements

- Docker Engine with the Compose plugin for the containerized stack.
- Node.js 20 or newer and npm for running the frontend/backend directly.

## Run the full stack with Docker Compose

From the repository root, create the local Compose settings and backend secrets:

```sh
cp .env.example .env
cp backend/.env.example backend/.env
```

Fill in `JWT_SECRET`, `MASTER_KEY_BASE64`, administrator details, and working SMTP credentials in `backend/.env`. The root `.env` configures the Compose ports and local database. Then build and start all services:

```sh
docker compose up --build -d
docker compose ps
```

Open [http://localhost:8080](http://localhost:8080). The frontend container serves the production-built SPA and proxies `/api` and `/socket.io` to the backend. PostgreSQL and Redis are available on loopback ports `5432` and `6379`; the API is only exposed inside the Compose network.

Useful commands:

```sh
docker compose logs -f backend
docker compose down
```

`docker compose down` preserves the named database, Redis, and document-storage volumes. Keep both `.env` files out of version control. The checked-in database password is for local development only; production deployments must configure unique secrets, use an HTTPS `CORS_ORIGIN`, and terminate TLS at a trusted proxy.

## Run services locally for development

Start only the supporting data services:

```sh
docker compose up -d postgres redis
```

Set the backend `DATABASE_URL` and `REDIS_URL` to their host ports (`localhost:5432` and `localhost:6379`), then run the API and Vite frontend in separate terminals:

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

See [backend/README.md](./backend/README.md) and [frontend/README.md](./frontend/README.md) for service-specific setup. The current delivery and verification notes are in [PROGRESS.md](./PROGRESS.md).
