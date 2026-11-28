# AKURO backend setup

The backend uses Vercel Node.js Functions and Supabase Auth/Postgres. New signups always receive the `buyer` role. Role changes are trusted-admin operations; the registration endpoint never accepts a role.

## 1. Create the Supabase database

1. Create a Supabase project.
2. Apply `supabase/migrations/20261128000000_initial_schema.sql` using the Supabase SQL Editor, or link the project with the Supabase CLI and run `supabase db push`.
3. In **Authentication → URL Configuration**, set the Site URL to the deployed site origin and add `<SITE_URL>/public/login.html` to the allowed redirect URLs.
4. Enable email/password sign-in. Keep email confirmation enabled for production.

The migration creates profiles, products, orders, order items, row-level security policies, and an atomic order-creation function. Auth users get a profile with the `buyer` role through a database trigger.

## 2. Configure Vercel

Add these environment variables to the Vercel project for Production, Preview, and Development as needed:

| Variable | Value |
| --- | --- |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_ANON_KEY` | Supabase publishable/anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase secret service-role key |
| `SITE_URL` | Canonical site origin, e.g. `https://akuro.example` |

Never put `SUPABASE_SERVICE_ROLE_KEY` in browser code or a `NEXT_PUBLIC_*` variable. Do not commit `.env` files. `.env.example` contains placeholders only.

Deploy the project to Vercel; files under `api/` are deployed as serverless functions. For local development, create `.env.local` from `.env.example`, fill in the Supabase values, install dependencies with `npm install`, then run `npm start`. This runs `npx vercel dev` so the `/api` functions work locally.

## 3. Assign the first admin

Create and confirm the intended admin user through the register page. Then run this query in the Supabase SQL Editor, replacing the email:

```sql
update public.profiles
set role = 'admin'
where id = (
  select id from auth.users where email = 'admin@example.com'
);
```

Verify that exactly one profile was updated. Do not add a role selector to registration or grant clients permission to update `profiles.role`. All other signups remain buyers.

## API

All JSON request bodies use `Content-Type: application/json`.

| Method and path | Access | Purpose |
| --- | --- | --- |
| `POST /api/auth/register` | Public | Create buyer account; requires `name`, `email`, `password` |
| `POST /api/auth/login` | Public | Sign in with `email` and `password` |
| `POST /api/auth/refresh` | Public | Refresh the current session |
| `POST /api/auth/logout` | Signed in | Revoke session and sign out |
| `GET /api/auth/me` | Signed in | Return current profile and role |
| `GET /api/products` | Public | List active products |
| `GET /api/orders` | Signed in | List the buyer's orders; admins can list all |
| `POST /api/orders` | Signed in | Create an order from `{ "items": [{ "productId": "<uuid>", "quantity": 1 }] }` |
| `GET/POST/PUT/DELETE /api/admin/products` | Admin | Manage products |
| `GET/PATCH /api/admin/orders` | Admin | List orders or update a status |

Order totals are calculated inside Postgres from active product prices, never from browser-submitted prices. Orders start with `pending`; payment processing and shipping integrations are not included.

Admin product creation accepts `name`, `category`, `price` (integer IDR), and `image` (an `images/...` path or HTTPS URL); `active`, `featured`, and `slug` are optional. `PUT` and `DELETE` requests include the product `id`. Admin order status values are `pending`, `confirmed`, `fulfilled`, and `cancelled`.

## Session and role safeguards

The browser keeps Supabase access/refresh tokens in `sessionStorage` for the current tab only. Protected functions verify access tokens with Supabase and read the authoritative role from `profiles`; admin functions reject buyers before using the service-role client. Database RLS prevents users from reading other profiles/orders or writing role/product/order records directly.

Run `npm test` for backend input-validation tests.
