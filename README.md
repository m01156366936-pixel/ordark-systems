# ORDARK Systems — starter implementation

A Cloudflare Pages + Workers + D1 starter for the ORDARK marketing website and admin-managed products/demos.

## Included
- Responsive marketing website using the supplied Teal / Amber / Navy identity direction.
- Product catalogue loaded from D1 (sample cards are shown until products exist).
- Admin login backed by PBKDF2 password hashing and opaque server-side sessions.
- Product CRUD and demo CRUD (create, edit, delete).
- Public product and active demo listing.
- HTTPS-only demo URLs; external demos open in a new tab.
- Basic security headers, origin allow-listing, CSRF double-submit validation, and audit log records.
- Product deletion cascades its demo records. Browser confirmation is required before delete.

## Important limitations / production checklist
This is a runnable foundation, not a completed audited enterprise deployment.
- Configure `APP_ORIGIN` to the exact production origin.
- Configure a real D1 database ID in `wrangler.toml`.
- Configure Cloudflare rate limiting rules for `/api/admin/login` and `/api/admin/setup` (the starter does not implement a distributed limiter itself).
- Add Turnstile to login and public lead forms before production.
- Add a real WhatsApp number and consent/privacy copy.
- Meta Pixel / CAPI and GA4 are not wired yet; add IDs as environment variables and implement consent-aware events.
- For embed demos, the external host must explicitly allow framing. Default is safer external-tab mode.
- Add backup/restore and a soft-delete retention workflow before relying on this for business-critical records.
- The CSP is intentionally restrictive. If you add analytics, fonts, or external images, explicitly allow only the required origins.
- Use a custom domain only after DNS and SSL are configured. Cloudflare provides a `workers.dev` address for initial testing.

## Local development
1. Install Node.js 20+.
2. `npm install`
3. `npm run dev` for the frontend preview.
4. For full API development, configure D1 with Wrangler and run `npm run cf:dev`.

## Cloudflare setup
1. `npx wrangler login`
2. `npm run db:create` and copy the returned database ID into `wrangler.toml`.
3. `npm run db:migrate`
4. Set `APP_ORIGIN` in `wrangler.toml`, then set the one-time secret: `npx wrangler secret put ADMIN_SETUP_TOKEN`.
5. `npm run cf:deploy`

## Initialize the first administrator
After deploy, make one POST request to `/api/admin/setup` with:
- Header `Content-Type: application/json`
- Header `x-setup-token: <ADMIN_SETUP_TOKEN>`
- JSON body `{"email":"admin@yourdomain.com","password":"use-a-long-unique-password-14-chars-minimum"}`

The endpoint permanently disables further setup once the first admin exists. Keep the setup token secret and rotate/remove it after initialization.

## API routes
- `GET /api/products`
- `POST /api/admin/login`
- `POST /api/admin/logout`
- `GET|POST /api/admin/products`
- `PUT|DELETE /api/admin/products/:id`
- `GET|POST /api/admin/demos`
- `PUT|DELETE /api/admin/demos/:id`

## Demo management behavior
Each demo belongs to one product. You can add, edit, activate/deactivate and delete demos from the admin panel. Removing a demo does not remove its product. Removing a product cascades its demo records. Demo content should run on a separate origin or isolated sandbox, use synthetic data only, and never connect to production customer data.
