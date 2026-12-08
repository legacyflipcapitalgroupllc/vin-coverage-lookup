# VIN Coverage Lookup

One VIN. Every coverage product. One answer.

A working prototype of a unified coverage record: every warranty and
protection product sold at the F&I desk — service contract, tire & wheel,
GAP, dent, key, appearance, prepaid maintenance, windshield — captured in
one record at purchase, readable by any store in a single VIN lookup, no
matter who issued each product.

Built by Tony.

## How it works

- Static front end (`index.html`, `styles.css`, `app.js`) — no build step.
- Data lives in Supabase (Postgres). The app reads `vehicles` and
  `coverages` through Supabase's REST API with the public anon key.
  Row-level security allows public `SELECT` only.
- Until Supabase credentials are filled in, the app falls back to the
  identical sample dataset in `sample-data.js`, so the page works as-is.
- Coverage status (active / expiring soon / expired) is computed from
  `expiration_date` at read time, never stored stale.

## Database setup (Supabase)

1. Create a free project at [supabase.com](https://supabase.com).
2. Dashboard → SQL Editor → New query: paste `schema.sql`, Run.
3. New query again: paste `seed.sql`, Run. (12 sample vehicles,
   69 coverage rows.)
4. Dashboard → Settings → API: copy the Project URL and the `anon`
   public key.
5. Paste both into the `SUPABASE_CONFIG` block at the top of `app.js`.
   The anon key is safe to ship in front-end code — RLS limits it to
   read-only. Never put the `service_role` key in this repo.

## Deploy (Vercel)

Static site, no build command, output directory = repo root.

1. [vercel.com](https://vercel.com) → Add New → Project → import this
   GitHub repo.
2. Framework preset: Other. Build command: none. Output directory: `.`
3. Deploy. You get a `*.vercel.app` URL.

## Run locally

```sh
python3 -m http.server 8000
# open http://localhost:8000
```

## Data model

- `vehicles` — vin (PK), year, make, model, trim, color,
  odometer_miles, sold_by, owner_name
- `coverages` — vin (FK), product_type, issuer, status, start_date,
  expiration_date, mileage_limit, deductible, contract_number (unique)

All vehicles, owners, stores, and contract numbers are sample data.
Issuer names illustrate how products from different administrators sit in
one record. No real policies are shown.
