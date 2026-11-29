# SecureVault Frontend

The frontend is a React 18 and TypeScript single-page application. Tailwind CSS provides styling, React Router handles navigation, and Framer Motion provides transitions and illustration motion.

## Requirements

- Node.js 20 or newer and npm.
- The backend API running on `http://localhost:4000` for authenticated features.

## Install and run

From the repository root:

```sh
npm --prefix frontend ci
npm --prefix frontend run dev
```

Vite serves the app at `http://localhost:5173` by default and proxies `/api` and `/socket.io` to the backend on port `4000`.

## Containerized frontend

The root Compose stack builds the frontend for production and serves it with Nginx at [http://localhost:8080](http://localhost:8080). Nginx also provides SPA route fallback and forwards `/api` and `/socket.io` traffic to the backend container:

```sh
docker compose up --build -d
docker compose logs -f frontend
```

The frontend and API are exposed as one same-origin application; the backend port is not published to the host.

## Pages and behavior

- `/` — public landing page with responsive navigation, feature sections, Storyset artwork, smooth anchor scrolling, and signup/sign-in links.
- `/login` — sign-in and email-based account recovery.
- `/signup` — account registration and email OTP verification.
- `/reset-password` — new-password form after a valid recovery OTP has been verified.
- `/credits` — Storyset artwork attribution.

Recovery verifies the emailed code before navigating to the new-password page. The API sets the short-lived reset authorization as an HttpOnly, SameSite=Strict cookie; the browser JavaScript never receives or stores the raw token.

Access tokens are held in memory only. On page reload, the frontend requests a fresh access token through the HttpOnly refresh cookie, instead of persisting bearer credentials in `localStorage`.

## Tests

Frontend tests live separately from page source under `src/test/`:

```text
src/test/
├── setup.ts
├── api/
├── context/
└── pages/
    ├── AuthPage.test.tsx
    ├── DashboardPage.test.tsx
    ├── ResetPasswordPage.test.tsx
    └── ...
```

Run the frontend suite and production typecheck/build from the repository root:

```sh
npm --prefix frontend test
npm --prefix frontend run build
```

The production build runs TypeScript validation before Vite creates `dist/`.
