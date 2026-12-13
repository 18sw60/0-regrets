# 0 Regrets storefront

Next.js 15 storefront and COD commerce dashboard for 0 Regrets.

## Run locally

Use Node.js 22 or newer. Run `npm ci`, install and authenticate the Netlify CLI, link this repository to the Netlify site, then run `netlify dev`. Netlify Database provides a local Postgres instance and applies the checked-in migrations. Set a unique `ADMIN_BOOTSTRAP_TOKEN` of at least 32 characters in the Netlify environment, then open `/admin` to create the first owner account. The bootstrap route closes after that account is created.

Run `npm run build` to verify a production build before deploying.

## Deploying to Netlify

The storefront, checkout, admin tools, inventory, reviews, and email outbox use Netlify Database (Postgres). Schema changes live in `netlify/database/migrations/` and Netlify applies them before a production deployment is published. Netlify’s Next.js runtime runs server-rendered pages and route handlers; keep database-backed routes dynamic so schema reads happen at runtime.

Set `NEXT_PUBLIC_SITE_URL=https://0-regrets.com` and a private `ADMIN_BOOTSTRAP_TOKEN` (32+ random characters) in Netlify environment variables. The database URL is supplied by Netlify Database; do not add it manually. Search crawling stays blocked until the production domain is configured. Configure `EMAIL_API_KEY`, `EMAIL_FROM`, and `EMAIL_WORKER_SECRET`, then schedule authenticated `POST /api/jobs/emails` to process order emails. Verify delivery before taking live orders. Set `ORDER_NOTIFICATION_EMAILS` for staff alerts.

The store currently offers cash on delivery only. Shipping is Rs. 299 and free when the subtotal after discounts is above Rs. 4,999. The published shipping and exchange pages contain the current customer terms. Confirm physical stock before opening checkout to customers.

Never commit `.env.local`, database credentials, or admin bootstrap secrets. Netlify Database owns the production data and applies the versioned SQL migrations during deploys.
