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

For frontend/backend hot reload in containers, start the development overlay instead:

```sh
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build -d
docker compose -f docker-compose.yml -f docker-compose.dev.yml logs -f frontend
```

Vite runs on the published frontend port with HMR, proxies API and Socket.IO requests to the backend service, and watches bind-mounted `frontend/src` and `frontend/public`. Frontend dependencies live in a named volume. The overlay is for development; the base Compose file continues to serve the production-built SPA with Nginx.

## Pages and behavior

- `/` — public landing page with responsive navigation, feature sections, Storyset artwork, smooth anchor scrolling, and signup/sign-in links.
- `/login` — sign-in and email-based account recovery.
- `/signup` — account registration and email OTP verification.
- `/reset-password` — new-password form after a valid recovery OTP has been verified.
- `/dashboard` — private workspace; visitors without a session are redirected to sign in.
- `/admin` — administrator console; members are redirected to the workspace.
- `/credits` — Storyset artwork attribution.

Authenticated users are routed to `/dashboard` from the home, sign-in, and signup URLs. The account control opens a profile menu; sign-out is an explicit action. Recovery verifies the emailed code before navigating to the new-password page. The API sets the short-lived reset authorization as an HttpOnly, SameSite=Strict cookie; the browser JavaScript never receives or stores the raw token.

Access tokens are held in memory only. On page reload, the frontend requests a fresh access token through the HttpOnly refresh cookie, instead of persisting bearer credentials in `localStorage`. Protected API calls attach the bearer token, retry once after refresh, and clear the client session if the refresh session is rejected. Backend middleware independently authorizes every protected request.

## Tests

Frontend tests live separately from page source under `src/test/`:

```text
src/test/
├── setup.ts
├── ProtectedRoute.test.tsx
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
