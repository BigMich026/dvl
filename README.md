# DVL Express Delivery Tracker

Monorepo with three independent deployables:

- `api/` — Express + Prisma + PostgreSQL JSON API
- `customer/` — Angular 21 public tracking site
- `admin/` — Angular 21 operations console

## Local development

```bash
# API (port 4000)
cd api
npm install
npm run prisma:generate
npm run prisma:migrate
npm run seed
npm run dev

# Customer (port 4200)
cd customer
npm install
npm run dev

# Admin (port 4201)
cd admin
npm install
npm run dev
```

Copy `api/.env.example` to `api/.env` and fill in the values before running the API.

## Deploying the API (Railway)

1. Create a Railway project from this repository and add a **PostgreSQL** database.
2. On the API service, set the **Root Directory** to `api` (Railway uses `api/railway.json`).
3. Add the environment variables below in the service's **Variables** tab.
4. Deploy. The health check is `GET /api/health`.
5. Run migrations against the Railway database (from `api/` with `DATABASE_URL` set to the Railway URL):
   ```bash
   npx prisma migrate deploy
   ```
6. Create the first admin account (set `SEED_ADMIN_EMAIL` and a strong `SEED_ADMIN_PASSWORD` first):
   ```bash
   npm run seed
   ```
   Save the printed TOTP secret/URI — it is needed for admin login and is not shown again.
7. Copy the public Railway domain from the service's **Settings → Networking → Public Networking** (generate a domain if needed).

### Required API environment variables

| Variable | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `PORT` | Do not set manually on Railway — Railway injects it and the API reads it (local default is `4000`) |
| `DATABASE_URL` | From the Railway PostgreSQL service |
| `JWT_SECRET` | Long random string (`openssl rand -hex 32`) |
| `TOTP_ENCRYPTION_KEY` | 64 hex characters (`openssl rand -hex 32`) |
| `CORS_ORIGINS` | Comma-separated exact frontend origins, no trailing slash (e.g. `https://customer.example.com,https://admin.example.com`) |
| `MJ_APIKEY_PUBLIC` | Mailjet public key (contact form) |
| `MJ_APIKEY_PRIVATE` | Mailjet private key (contact form) |
| `CONTACT_TO_EMAIL` | `support@dvlexpress.services` |
| `CONTACT_FROM_EMAIL` | `support@dvlexpress.services` |
| `JWT_EXPIRES_IN` | `8h` (optional) |
| `RATE_LIMIT_WINDOW_MS` / `RATE_LIMIT_MAX` | `900000` / `5` (optional) |
| `INVITE_TTL_HOURS` | `24` (optional) |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | Only needed for `npm run seed` |

Note: in production, CORS only allows the exact origins listed in `CORS_ORIGINS`.

## Deploying the Angular apps

Before building, set the API URL in both:

- `customer/src/environments/environment.prod.ts`
- `admin/src/environments/environment.prod.ts`

Build each app:

```bash
npm --prefix customer run build
npm --prefix admin run build
```

Deploy `customer/dist/customer/browser` and `admin/dist/admin/browser` as static SPAs with a rewrite-all fallback to `index.html` so client routes work on refresh.

When moving from the temporary Railway domain to the custom domain later: update both `environment.prod.ts` files, add the new frontend origins to `CORS_ORIGINS`, and redeploy.
