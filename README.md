# 0 Regrets storefront

Next.js 15 storefront and COD commerce dashboard for 0 Regrets.

## Run locally

Use Node.js 22 or newer. Run `npm ci`, copy `.env.example` to `.env.local`, set a unique `ADMIN_BOOTSTRAP_TOKEN` of at least 32 characters, then run `npm run dev`. Open `/admin` to create the first owner account. The bootstrap route closes after that account is created.

Run `npm run build` for a production build and `npm run test:commerce` for checkout, stock, role, and email queue tests.

## Deploying

This application uses SQLite through `node:sqlite` for orders, inventory, the product catalog, staff accounts, and the email queue. Deploy it only to a persistent Node.js host with a durable `STORE_DATA_DIR`, a single application instance, database backups, HTTPS, and rate limiting. Do not deploy the checkout to ephemeral or serverless storage; orders and stock would be lost or diverge.

Set `NEXT_PUBLIC_SITE_URL=https://0-regrets.com` at build and runtime. Search crawling stays blocked until this exact domain is configured. Configure `EMAIL_API_KEY`, `EMAIL_FROM`, and `EMAIL_WORKER_SECRET`, then schedule authenticated `POST /api/jobs/emails` to process order emails. Verify delivery before taking live orders. Set `ORDER_NOTIFICATION_EMAILS` for staff alerts.

The store currently offers cash on delivery only. Shipping is Rs. 299 and free when the subtotal after discounts is above Rs. 4,999. The published shipping and exchange pages contain the current customer terms. Confirm physical stock before opening checkout to customers.

Never commit `.env.local` or `.store-data`. Keep the SQLite database and WAL files together when backing up, or use a SQLite-aware backup method.
