# ShopSphere frontend

React + Vite storefront. The Vercel deployment can run independently from the Railway API using the explicit local Demo Mode.

## Local development

1. Install Node.js 22 or later.
2. From `frontend`, run `npm ci`.
3. Copy `.env.example` to `.env` if you need to change the defaults.
4. Run `npm run dev`. By default, Vite proxies `/api` to `http://127.0.0.1:3001`; start the backend separately for live API mode.
5. To preview the standalone demo, set `VITE_DEMO_MODE=true` in the frontend environment and restart Vite.

## Vercel internship demo

1. Import the repository in Vercel and set the project **Root Directory** to `frontend`.
2. Use `npm ci` as the install command, `npm run build` as the build command, and `dist` as the output directory.
3. Add the build-time environment variable `VITE_DEMO_MODE=true`, then deploy or redeploy.
4. Open the Vercel URL and test product browsing, search/filters, cart, checkout, and `/orders`.

Demo Mode uses the bundled sample catalogue and browser `localStorage`; it does not call Railway or MongoDB for products, carts, or orders. Demo checkout needs no account and processes no payment. Orders created in Demo Mode are stored only in that browser. Clearing site storage or changing browsers removes access to them. The order page's illustrative example is explicitly not an actual order or customer record.

## GitHub Pages

The GitHub repository is `ShopSphere`, so GitHub Pages must serve assets from `/ShopSphere/`. The Vite config uses that base only when `GITHUB_PAGES=true`; otherwise it keeps `/` so Vercel and local builds continue to work.

For a GitHub Actions deployment, set `GITHUB_PAGES` to the string `true` for the build step, then publish `frontend/dist` to Pages. To build locally in PowerShell:

```powershell
$env:GITHUB_PAGES = "true"
npm run build
```

The expected project-site URL is `https://ghotekardivya2006-sketch.github.io/ShopSphere/`. Clear `GITHUB_PAGES` or set it to `false` when building for Vercel.

The repository workflow at `.github/workflows/deploy.yml` performs this build on pushes to `main` and on manual runs, creates a Pages fallback for React Router routes, then deploys only `frontend/dist`. It enables `VITE_DEMO_MODE=true` so the static site works without deploying the backend; demo orders remain browser-local and are not saved to MongoDB. React Router uses Vite's `BASE_URL`, so route links and asset paths work beneath `/ShopSphere/`. In repository settings, open **Pages** and choose **GitHub Actions** as the build and deployment source.

To use a separately hosted live API instead of Demo Mode, change the workflow's `VITE_DEMO_MODE` value to `false` and provide `VITE_API_BASE_URL` as a GitHub Actions variable for the external API origin. The workflow still deploys only the frontend; do not put database credentials or JWT secrets in frontend build variables.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `VITE_DEMO_MODE` | Set to `true` for the standalone demo; otherwise leave `false` or unset | Selects browser-only demonstration behavior at Vite build time. |
| `VITE_API_BASE_URL` | Live API mode only when API is on another origin | Public Railway API origin, e.g. `https://your-service.up.railway.app`; do not append `/api`. This is not a secret. |
| `SHOPSPHERE_API_ORIGIN` | Optional, local development only | Vite proxy target; defaults to `http://127.0.0.1:3001`. Not included in production bundles. |
| `GITHUB_PAGES` | Set to `true` for GitHub Pages builds | Sets Vite's public base path to `/ShopSphere/`; does not change runtime application behavior. |

Never put `MONGODB_URI`, `JWT_SECRET`, owner credentials, or other server secrets in Vercel `VITE_` variables. Those belong only in the Railway backend environment.

## Live Railway API mode

To use the real API instead of the standalone demo:

1. Set `VITE_DEMO_MODE=false` and `VITE_API_BASE_URL` to the Railway backend's public origin in Vercel.
2. Configure Railway with `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `FRONTEND_ORIGIN` set to the exact Vercel origin, and the host-provided `PORT`.
3. Redeploy the frontend after changing its build variables and redeploy the backend after changing Railway variables.
4. Verify the backend health endpoint and test catalog loading, customer authentication, and order persistence before presenting live account functionality.

The backend uses secure HTTP-only authentication cookies. Verify cross-origin cookie behavior with the exact Railway and Vercel domains before relying on live authentication; separate provider domains may not satisfy the existing strict SameSite cookie policy. Do not weaken cookie settings as a deployment workaround. The standalone Demo Mode avoids this dependency and makes no claim that local orders were written to MongoDB.

## Checks

From `frontend`, run `npm run lint`, `npm run build`, and `node --test src/data/catalogueFiltering.test.js`.
