# ShopSphere API

The backend uses Express, MongoDB, bcrypt password hashing, a server-managed JWT cookie, and a simulated demo payment flow. No payment gateway is connected.

## Local setup

1. Install Node.js 22 or later and run a local MongoDB service for development, or use a managed MongoDB deployment.
2. From `backend`, run `npm install`.
3. Copy `.env.example` to `.env`. Set a private MongoDB URI and a random `JWT_SECRET` of at least 32 characters.
4. Start the API with `npm run dev`.
5. In another terminal, run `npm run dev` from `frontend`. Vite proxies `/api` requests to `http://127.0.0.1:3001`.

The server refuses to start without MongoDB and JWT configuration. No payment-provider credentials are required.

The checked-in development example points to `mongodb://127.0.0.1:27017/shopsphere`. Local MongoDB persists across application restarts on that machine, but it is not shared with a hosted application, another computer, or a different MongoDB URI. Configure the exact same `MONGODB_URI` in every backend environment that must access the same customer and order records. For production, use MongoDB Atlas or another persistent remote MongoDB deployment; the server rejects a loopback MongoDB URI when `NODE_ENV=production`. Never share or commit the URI.

The customer collection stores normalized unique email addresses and bcrypt hashes. Login reads the existing customer record and never creates one. Order creation requires the authenticated customer, snapshots their account name/email plus validated delivery information, and writes to the existing `shoporders` collection. Existing order and customer records are not deleted by startup.

## MongoDB product catalogue

The storefront reads its live product data from the `products` MongoDB collection; `frontend/src/data/storeData.js` is no longer used as the runtime product source. Public product endpoints are `GET /api/products` (search, price/category/multi-brand/rating/stock filters, sorting, and bounded pagination), `GET /api/products/:productId`, `/api/products/categories`, and `/api/products/brands` (searchable registered brands, optional logo URL, and active-product counts). Product records retain their existing fields and IDs, with persistent `brandName` and `brandId` fields added for brand selection. The additive seed command backfills those fields without replacing product or order data.

The customer Brand Directory is available at `/brands`; product listings can be filtered by one or several brands. Brand detail pages and product recommendations use the Mongo-backed catalogue API. Owners manage brand names, descriptions, featured status, and optional HTTPS logo URLs at `/admin/brands`; only logos the operator has permission to use should be added. Brand archival is soft and is blocked while active products still reference the brand. Owner brand performance reports product views and collected units/revenue, excluding simulated demo payments.

The owner manages product listings at `/admin/products`; the protected product APIs are under `/api/admin/catalogue`. New products must reference an active brand. Product deletion is a soft archive so historical orders and reviews remain intact. Stock is atomically reserved when an order is created and restored if a demo payment fails.

After MongoDB and the backend environment are configured, initialize the additive sample catalogue from the `backend` folder:

```powershell
npm run catalogue:seed
```

The seed command only inserts missing IDs and does not overwrite existing products, accounts, reviews, or orders. It adds 120 initial sample listings across the requested 12 categories plus compatible entries for the original product IDs. Sample listings use category images from Unsplash and provisional sample prices/stock; they are not verified supplier offers or live inventory. No discounts are assigned to those samples, no sample review/rating totals are asserted, and brand names do not imply official partnerships or authorized reseller status. Verify the exact SKU, supplier, image rights, stock, price history, warranty, and applicable consumer disclosures before using any entry in a live store. Original prices saved by an owner determine displayed discount percentages; do not enter a crossed-out price without substantiation.

The owner inventory page supports create, edit, stock/price management, activation, and soft deletion. Product IDs used in carts and previous orders remain stable. Authenticated owner-only product analytics use consented activity events and collected-order data.

Owner campaigns can be created, edited, paused/activated, and given expiry dates and a global usage limit. Only active, unexpired campaigns with available uses are redeemable; coupon use is reserved atomically during order creation and released when a demo payment fails. Campaign records do not send marketing messages. Offer labels such as referral, free delivery, or wishlist price drop are descriptive management categories only; no referral payouts, delivery-charge changes, customer notifications, or product-price automation are claimed by these labels.

Signed-in customer account APIs:

- `GET /api/auth/profile` and `PATCH /api/auth/profile` read/update name, phone, and delivery address. Email remains the normalized sign-in identifier.
- `POST /api/auth/change-password` requires the current password and hashes the replacement with bcrypt.
- `GET /api/auth/store-state` and `PUT /api/auth/store-state` read/save validated account cart, wishlist, and recently viewed catalogue IDs.
- `GET /api/auth/activity` returns retained cart/order events only when those account events were recorded under the customer's analytics consent.
- `GET /api/orders?page=1&pageSize=25` returns the authenticated customer's persisted order history with pagination; order detail and invoice data use the stored order snapshot.

## Separate owner access

1. Copy `.env.example` to `.env` and set `OWNER_NAME`, `OWNER_EMAIL`, and a unique `OWNER_PASSWORD` of at least 12 characters. Keep `.env` private and never commit or share it.
2. From `backend`, run `npm run owner:setup`. This one-time setup hashes the password with bcrypt and creates an Owner record; it refuses to overwrite an existing owner.
3. Remove or blank `OWNER_PASSWORD` in `.env` after setup. These environment values are only bootstrap credentials; regular owner login uses the stored hash.
4. Start the API and open `/admin/login` in the frontend.

Owner login uses its own HTTP-only cookie and JWT purpose, distinct from customer login. Every `/api/admin/*` request validates that owner session against the Owner collection. Customer accounts, including legacy accounts with an `admin` role, do not grant owner access. There is no public owner registration route.

To rotate an existing owner's password, set `OWNER_EMAIL` and a new 12–128 character `OWNER_PASSWORD` in the private backend `.env`, run `npm run owner:reset-password`, then remove or blank `OWNER_PASSWORD`. This operator-only command changes the bcrypt hash for that existing owner and never prints credentials.

To recover only missing order name/email snapshots where an authenticated order customer account still exists, run `npm run orders:backfill` from `backend`. It never invents contact information, overwrites populated fields, or deletes orders. The existing ShopOrder collection and all historical records remain in place.

## Customer activity and privacy

- Activity capture is off until the visitor opts in. Anonymous events require a signed, HTTP-only, same-site consent cookie tied to a random browser session ID.
- Account-linked event tracking requires a second, explicit account preference. Guest events remain anonymous and are not linked to an account after sign-in.
- Events cover page visits, product views/clicks/likes, searches, category views, wishlist/cart actions, checkout starts, consented cart abandonment, and verified non-demo purchases. Consented account events store the server-resolved customer name/email and catalogue product name; anonymous events never include account details. Passwords, tokens, phone/address fields, and payment credentials are not event properties.
- Activity documents expire after 180 days through a MongoDB TTL index. Transaction/order records follow separate retention requirements.
- The owner dashboard polls its protected recent-activity endpoint every 15 seconds. Anonymous traffic remains labelled anonymous; the dashboard never links it to later accounts.
- Visit/view/engagement charts use consented activity only. Financial revenue, customer spending, reviews, and collected product units exclude simulated demo payments; COD is included after an administrator records collection.
- Customers can submit one review per product only after a verified paid purchase. Reviews are stored separately from optional activity tracking; `product_reviewed` activity is recorded only when account analytics consent is enabled.
- The owner console's Customer Feedback page filters actual persisted reviews by product and rating. Demo catalogue ratings are labelled separately and are not reported as customer-submitted reviews.
- Campaign records and coupons do not send email or other messages. Any marketing delivery requires a separate authorized provider and customer marketing consent.
- Owner report exports are protected by the persisted Owner check and omit payment credentials and delivery contact details.

The privacy page is an implementation disclosure, not a substitute for legal review of the final policy, consent wording, retention, or applicable privacy obligations.

Signed-in cart, wishlist, and recently viewed catalogue product IDs are synchronized to that customer's MongoDB document so they follow the authenticated account across browsers connected to the same database. Analytics event history remains separately consent-based and expires according to the retention policy above.

## Demo payment and COD

- Checkout offers Online Payment (Demo) and Cash on Delivery (COD). No provider SDK, credentials, or real money transfer is involved.
- The backend validates catalogue products, stock, quantities, coupon eligibility, delivery fields, and totals using server-side data.
- Demo orders begin in `created`. The authenticated owner of the order can submit one simulated success or failure. Only success transitions the order to `paid` and generates a server-side `DEMO-...` transaction ID. Failed results remain failed; retries require a new idempotency key and order.
- COD orders are stored immediately with `paymentMethod: cod` and `paymentStatus: pending`. An admin can update fulfilment status and mark COD payment collected from `/admin/orders`.
- Customer order history shows payment method/status and downloadable HTML invoices. Customers can print an invoice from the browser to save a PDF.
- Rewards are credited at most once after a successful demo payment or when an administrator records COD collection. Demo transactions are not payment evidence and must not represent real settlements.

## Tests

Run `npm test` for demo payment state transitions, order quote calculations, role enforcement, consent enforcement, segmentation, CSV safety, and API access checks. Database-backed order-flow checks require the local MongoDB service.

## Configuration

### Production deployment

No hosting-provider configuration or container files are included. Deploy the `backend` as a persistent Node.js service and `frontend` as a static Vite site, or serve both through one HTTPS origin with `/api` reverse-proxied to the backend.

Backend environment variables:

| Variable | Required | Production use |
| --- | --- | --- |
| `PORT` | Hosting dependent | The port supplied by the backend host; defaults to `3001`. |
| `NODE_ENV` | Yes | Set to `production`. |
| `FRONTEND_ORIGIN` | Yes | Comma-separated, exact HTTPS origin(s) allowed to call the API with credentials; do not use `*`. |
| `MONGODB_URI` | Yes | Persistent MongoDB Atlas/managed-cluster URI. Use the same database URI across backend instances and deployments that must share accounts and orders. |
| `JWT_SECRET` | Yes | A randomly generated secret of at least 32 characters. Keep it private and stable across backend instances. |
| `OWNER_NAME` | Initial setup only | Owner account name for `npm run owner:setup`. |
| `OWNER_EMAIL` | Initial setup only | Owner sign-in email for setup or password reset. |
| `OWNER_PASSWORD` | Initial setup only | Unique 12–128 character bootstrap password; remove it from runtime configuration after setup/reset. |

Frontend build variables:

| Variable | Use |
| --- | --- |
| `VITE_API_BASE_URL` | Optional API origin, e.g. `https://api.example.com`; set at build time when the frontend cannot use a same-origin `/api` reverse proxy. It must not contain credentials or secrets. |
| `SHOPSPHERE_API_ORIGIN` | Optional Vite development proxy target; defaults to `http://127.0.0.1:3001` and is not included in production bundles. |

Copy `backend/.env.example` and `frontend/.env.example` as references; provider dashboards should hold production values. Build the frontend with `npm ci` and `npm run build` in `frontend` (publish `frontend/dist`); install and start the API with `npm ci` and `npm start` in `backend`. If frontend and API use different origins, keep them on the same HTTPS site (for example, sibling subdomains) or use a same-origin reverse proxy: session cookies are `HttpOnly`, `Secure` in production, and `SameSite=Strict`. Set `FRONTEND_ORIGIN` to the frontend's exact origin.

### Deploying on Render

The backend startup error means Render does not have a production MongoDB URI configured. Do not copy the development `127.0.0.1` URI to Render; it refers to the Render container itself, not your computer or a persistent database.

1. Create a MongoDB Atlas cluster and database user. In Atlas Network Access, allow the backend service's outbound IP addresses if available. If you temporarily use `0.0.0.0/0`, use a strong unique database password and restrict access as soon as possible.
2. In Render, open the backend Web Service, select **Environment**, and add `MONGODB_URI` with the Atlas connection string for the `shopsphere` database. URL-encode special characters in the database username/password. Keep this value private.
3. Ensure the backend Web Service uses **Root Directory** `backend`, **Build Command** `npm ci`, and **Start Command** `npm start`. Add `NODE_ENV=production`, `JWT_SECRET` (a randomly generated secret with at least 32 characters), and `FRONTEND_ORIGIN` (the exact HTTPS origin of the deployed frontend, with no path or trailing slash). Preserve any existing `PORT` provided by Render.
4. Create a Render Static Site for `frontend` with **Root Directory** `frontend`, **Build Command** `npm ci && npm run build`, and **Publish Directory** `dist`. Set build-time `VITE_API_BASE_URL` to the backend service origin, such as `https://your-api.onrender.com`, with no `/api` suffix. Redeploy after setting or changing environment variables.
5. Confirm `https://your-api.onrender.com/api/health` reports `{"status":"ok","database":"connected"}`, then test registration, login, and an order on the deployed frontend. Do not use real customer data until the deployment and database backups are verified.

Do not set `MONGODB_URI` to `mongodb://127.0.0.1:27017/...` on Render. Do not place Atlas credentials in frontend `VITE_` variables, source files, screenshots, or chat. Render service environment variables are configured in the service dashboard and are not read from your local `.env` file.

Before launch, configure MongoDB network access, TLS, backups and restore testing; provision the owner account; verify the deployed health endpoint and CORS/cookie behavior; and configure host monitoring, log retention, privacy retention, and operational order/payment reconciliation. The local MongoDB URI in the example is for development only; the backend rejects loopback MongoDB URIs in production.

**Payments are not production-integrated:** checkout supports cash on delivery and simulated demo outcomes only. The demo option transfers no money. Connect and test a real payment provider, verified server-side webhooks, refunds, and reconciliation before accepting online payments.

Never share `.env` values in chat, logs, screenshots, or source control. Production readiness still requires a provider-specific deployment, security, privacy, and operational review.
